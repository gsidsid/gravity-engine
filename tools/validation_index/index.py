"""Read recorded physics comparisons and show each error beside its known limit.

Nothing is simulated or built. Every figure comes from a report named in sources.json, and every
limit from the check or specification that states it. A result says what a report recorded. It does
not say that current source still reproduces it.
"""

from __future__ import annotations

import argparse
from hashlib import sha256
import json
import math
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[2]
SOURCES = Path(__file__).with_name("sources.json")
MAX_BYTES = 8 << 20
GROUPS = ("trajectory", "handoff", "thermal", "impulse")
# "internal" results have no outside truth: conservation residuals, or the engine against itself.
COMPARISONS = ("independent", "analytic", "internal")
STATUSES = {
    "within": "error is inside a stated limit",
    "exceeds": "error is outside a stated limit",
    "no-limit": "compared with outside truth, but no limit is stated",
    "no-comparison": "no outside truth, or no recorded figure",
    "unreadable": "report or limit is missing, malformed or incomplete",
    "unlisted": "a recorded error that the index neither shows nor lists as left out",
}
FAILING = ("exceeds", "unreadable", "unlisted")
# {number} in a pattern stands for one whole literal in Python, Rust or plain text.
NUMBER = re.compile(r"[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?(?![\w.])")
CODE = (".py", ".rs")
# After a limit in source code, any of these would change the value or weaken the check.
CONTINUES = re.compile(
    r"(?:[\s)\\]|#[^\n]*(?:\n|$))*(?:[-+*/%@<>=!&|^~.(\[]|(?:if|or|else|as|is|in|not)\b)"
)
ERROR_NAME = re.compile("error|residual")


class Unreadable(ValueError):
    """A report or limit that cannot support a figure."""


def number(value) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise Unreadable(f"expected a number, found {value!r:.60}")
    value = float(value)
    if not math.isfinite(value):
        raise Unreadable(f"nonfinite value {value}")
    return value


def reject(token):
    raise Unreadable(f"nonfinite value {token}")


def unique(pairs):
    keys = dict(pairs)
    if len(keys) != len(pairs):
        raise Unreadable("duplicate JSON key")
    return keys


class Files:
    """Reads each named file once, from inside one checkout."""

    def __init__(self, root: Path):
        self.root = root.resolve()
        self.cache: dict[str, bytes] = {}

    def raw(self, name: str) -> bytes:
        if name not in self.cache:
            path = (self.root / name).resolve()
            if not path.is_relative_to(self.root):
                raise Unreadable(f"{name} is outside the checkout")
            try:
                if path.stat().st_size > MAX_BYTES:
                    raise Unreadable(f"{name} is larger than {MAX_BYTES} bytes")
                self.cache[name] = path.read_bytes()
            except OSError as e:
                raise Unreadable(f"{name}: {e.strerror}") from None
        return self.cache[name]

    def text(self, name: str) -> str:
        try:
            return self.raw(name).decode()
        except UnicodeDecodeError:
            raise Unreadable(f"{name} is not UTF-8") from None

    def json(self, name: str):
        try:
            return json.loads(
                self.text(name), parse_constant=reject, object_pairs_hook=unique
            )
        except (json.JSONDecodeError, RecursionError) as e:
            raise Unreadable(f"{name} is not valid JSON: {e}") from None


def follow(node, keys: list[str], trail: str = "") -> list:
    """All values at a path. `*` visits every child, and each child must have the rest."""
    if not keys:
        return [node]
    if not isinstance(node, dict) or not node:
        raise Unreadable(f"nothing to read under {trail or 'the report'}")
    key, rest = keys[0], keys[1:]
    if key != "*" and key not in node:
        raise Unreadable(f"{trail}{key} is missing")
    chosen = node if key == "*" else [key]
    return [v for k in chosen for v in follow(node[k], rest, f"{trail}{k}/")]


def literals(text: str, pattern: str, name: str) -> list[float]:
    """Every number the pattern leads to. One that cannot be read whole is never skipped."""
    before, after = pattern.split("{number}")
    found = []
    for lead in re.finditer(before, text):
        m = NUMBER.match(text, lead.end())
        end = m and re.compile(after).match(text, m.end())
        if not end or name.endswith(CODE) and CONTINUES.match(text, end.end()):
            seen = text[lead.end() :].split("\n")[0][:40]
            raise Unreadable(f"{name} has {seen!r} where a plain number is expected")
        found.append(number(float(m[0])))
    if not found:
        raise Unreadable(f"{name} has no match for {pattern!r}")
    return found


def whole(pattern: str) -> re.Pattern:
    """`a/*/b` as an expression. `*` stands for one name and `**` for any number of them."""
    parts = re.split(r"(\*+)", pattern)
    return re.compile(
        "".join({"*": "[^/]+", "**": ".+"}.get(p) or re.escape(p) for p in parts)
    )


def recorded(node, trail: str = ""):
    """The path of every value in a report. List items share the path of their list."""
    if isinstance(node, dict):
        for key, child in node.items():
            yield from recorded(child, f"{trail}/{key}" if trail else key)
    elif isinstance(node, list):
        for child in node:
            yield from recorded(child, trail)
    else:
        yield trail


def values(files: Files, report: str, select: dict) -> list[float]:
    """Figures selected by a JSON `path` or a text `pattern`, never fewer than expected."""
    if "path" in select:
        found = [
            number(v) for v in follow(files.json(report), select["path"].split("/"))
        ]
    else:
        found = literals(files.text(report), select["pattern"], report)
    if "exact" in select:
        found = [v - t for v, t in zip(found, exact(files, report, select["exact"]))]
    if len(found) < select.get("at_least", 1):
        raise Unreadable(
            f"{report} has {len(found)} of {select['at_least']} expected values"
        )
    return [v * select.get("scale", 1) for v in found]


def exact(files: Files, report: str, spec: dict) -> list[float]:
    """Known answers recorded beside the results, rounded up to whole units like the check."""
    found = follow(files.json(report), spec["path"].split("/"))
    return [math.ceil(number(v) * spec["scale"]) for v in found]


def limit(files: Files, spec: dict | None) -> dict | None:
    """The number written in the check itself. Disagreeing copies leave the limit unknown."""
    if spec is None:
        return None
    if "equality" in spec:
        if not re.search(spec["equality"], files.text(spec["source"])):
            raise Unreadable(f"{spec['source']} has no match for {spec['equality']!r}")
        return {"value": 0.0, "inclusive": True, "source": spec["source"]}
    found = set(literals(files.text(spec["source"]), spec["pattern"], spec["source"]))
    if len(found) != 1:
        raise Unreadable(f"{spec['source']} states several limits: {sorted(found)}")
    value = found.pop() * spec.get("scale", 1)
    if value <= 0:
        raise Unreadable(f"{spec['source']} states a limit of {value}")
    return {
        "value": value,
        "inclusive": spec.get("inclusive", False),
        "source": spec["source"],
    }


def blank(name: str, unit: str) -> dict:
    return dict(
        quantity=name,
        unit=unit,
        status="unreadable",
        values=None,
        maximum=None,
        limit=None,
        problem=None,
    )


def measure(files: Files, experiment: dict, m: dict) -> dict:
    row = blank(m["quantity"], m["unit"])
    problems = []
    try:
        found = [abs(v) for v in values(files, experiment["report"], m["select"])]
        row.update(values=len(found), maximum=max(found))
    except Unreadable as e:
        problems.append(str(e))
    try:
        row["limit"] = limit(files, m.get("limit"))
    except Unreadable as e:
        problems.append(str(e))
    if problems:
        return row | {"problem": ". ".join(problems)}
    bound, seen = row["limit"], row["maximum"]
    if bound and not (
        seen < bound["value"] or bound["inclusive"] and seen == bound["value"]
    ):
        row["status"] = "exceeds"
    elif experiment["comparison"] == "internal":
        row["status"] = "no-comparison"
    else:
        row["status"] = "within" if bound else "no-limit"
    return row


def sample_size(files: Files, report: str, source: dict) -> int:
    """Either a count printed by the report, or with `each` the number of results it holds."""
    if "path" in source:
        found = follow(files.json(report), source["path"].split("/"))
    else:
        found = re.findall(source["pattern"], files.text(report))
    if not found:
        raise Unreadable(f"{report} has no match for {source['pattern']!r}")
    if source.get("each"):
        count = len(found)
    else:
        count = sum(number(int(v) if isinstance(v, str) else v) for v in found)
    if count < 1 or count != int(count):
        raise Unreadable(f"sample size {count} is not a positive whole number")
    return int(count)


def assess(files: Files, e: dict) -> dict:
    """One recorded experiment, with every figure judged separately."""
    out = {
        k: e[k]
        for k in (
            "id",
            "group",
            "title",
            "packages",
            "comparison",
            "reference",
            "report",
            "record",
        )
    }
    out.update(
        scope=e.get("scope"),
        samples=None,
        sampled=e["samples"]["of"],
        sha256=None,
        revision=None,
        problem=None,
    )
    try:
        out["sha256"] = sha256(files.raw(e["report"])).hexdigest()
        if "revision" in e:
            (out["revision"],) = follow(
                files.json(e["report"]), e["revision"].split("/")
            )
        if set(e["samples"]) != {"of"}:
            out["samples"] = sample_size(files, e["report"], e["samples"])
    except Unreadable as error:
        out["problem"] = str(error)
    out["measurements"] = [measure(files, e, m) for m in e["measurements"]]
    if out["problem"]:
        for row in out["measurements"]:
            row["status"] = "unreadable"
            row["problem"] = row["problem"] or out["problem"]
    return out


def missing(files: Files, g: dict) -> dict:
    """A profile without a recorded comparison. Its limits can still be known."""
    out = {k: g[k] for k in ("id", "group", "title", "packages", "missing")}
    out["related"] = g.get("related", [])
    rows = []
    for m in g["measurements"]:
        row = blank(m["quantity"], m["unit"])
        try:
            row["limit"] = limit(files, m.get("limit"))
            row["status"] = "no-comparison"
        except Unreadable as e:
            row["problem"] = str(e)
        rows.append(row)
    for name in out["related"]:
        if not (files.root / name).exists():
            for row in rows:
                row.update(
                    status="unreadable", problem=f"related file {name} is missing"
                )
    return out | {"measurements": rows}


def left_out(files: Files, data: dict) -> list[dict]:
    """Errors in the indexed reports that no entry shows, each with the stated reason.

    Every JSON figure named an error or residual must be shown or listed. `watch` adds
    figures whose names do not say so. A list entry that matches nothing is stale.
    """
    shown: dict[str, list[str]] = {}
    for e in data["experiments"]:
        paths = [
            p
            for m in e["measurements"]
            for p in (m["select"].get("path"), m["select"].get("exact", {}).get("path"))
            if p
        ]
        shown.setdefault(e["report"], []).extend(paths)
    out = []
    for report, paths in shown.items():
        listed = [o for o in data["left_out"] if o["report"] == report]
        found: set[str] = set()
        if report.endswith(".json"):
            try:
                found = set(recorded(files.json(report)))
            except Unreadable:
                pass  # Its own figures already say so.
        watch = [whole(w) for w in data["watch"].get(report, [])]
        pending = {
            f
            for f in found
            if ERROR_NAME.search(f) or any(w.fullmatch(f) for w in watch)
        }
        covered = [whole(p) for p in paths]
        pending -= {f for f in pending if any(p.fullmatch(f) for p in covered)}
        for o in listed:
            row = {**o, "status": "left-out", "problem": None}
            for path in o.get("paths", []):
                wanted = whole(path)
                matched = {f for f in found if wanted.fullmatch(f)}
                if found and not matched:
                    row.update(
                        status="unreadable", problem=f"{path} is not in the report"
                    )
                pending -= matched
            out.append(row)
        if pending:
            names = sorted(pending)
            out.append(
                dict(
                    report=report,
                    figures=f"{len(names)} more figures",
                    paths=names,
                    reason="not in the index",
                    status="unlisted",
                    problem=", ".join(names[:3]),
                )
            )
    return out


def check_sources(data: dict) -> None:
    """Refuse an index that would hide an entry or mislabel its evidence."""
    entries = data["experiments"] + data["gaps"]
    ids = [e["id"] for e in entries]
    if data["version"] != 1 or len(set(ids)) != len(ids):
        raise Unreadable("unsupported version or repeated id")
    for e in entries:
        if e["group"] not in GROUPS or not e["packages"] or not e["measurements"]:
            raise Unreadable(
                f"{e['id']}: unknown group, or no packages or measurements"
            )
    for e in data["experiments"]:
        if e["comparison"] not in COMPARISONS or e["record"] not in (
            "output",
            "document",
        ):
            raise Unreadable(f"{e['id']}: unknown comparison or record type")
        for m in e["measurements"]:
            if ("path" in m["select"]) == ("pattern" in m["select"]):
                raise Unreadable(f"{e['id']}: select needs either a path or a pattern")
    for e in entries:
        for m in e["measurements"]:
            bound = m["limit"] if m.get("limit") else {}
            for spec, name in (
                (m.get("select", {}), e.get("report", "")),
                (bound, bound.get("source", "")),
            ):
                pattern = spec.get("pattern")
                if pattern is None:
                    continue
                after = pattern.partition("{number}")[2]
                if pattern.count("{number}") != 1 or not (after or name.endswith(CODE)):
                    raise Unreadable(
                        f"{e['id']}: a pattern needs one {{number}}, and in plain text its unit"
                    )
    reports = {e["report"] for e in data["experiments"]}
    for o in data["left_out"]:
        if o["report"] not in reports or not o["figures"] or not o["reason"]:
            raise Unreadable(
                f"left_out: {o['report']} is not indexed, or has no reason"
            )


def build(root: Path = ROOT, sources: Path = SOURCES, groups=()) -> dict:
    files = Files(root)
    try:
        data = json.loads(sources.read_text(), object_pairs_hook=unique)
        check_sources(data)
        chosen = [e for e in data["experiments"] if not groups or e["group"] in groups]
        gaps = [g for g in data["gaps"] if not groups or g["group"] in groups]
        report = {
            "experiments": [assess(files, e) for e in chosen],
            "gaps": [missing(files, g) for g in gaps],
            "left_out": [
                o
                for o in left_out(files, data)
                if o["report"] in {e["report"] for e in chosen}
            ],
        }
    except (OSError, json.JSONDecodeError, KeyError, TypeError, re.error) as e:
        raise Unreadable(f"{sources}: {type(e).__name__} {e}") from None
    rows = [
        m for e in report["experiments"] + report["gaps"] for m in e["measurements"]
    ]
    judged = rows + report["left_out"]
    counts = {s: sum(m["status"] == s for m in judged) for s in STATUSES}
    return {
        "version": 1,
        "counts": counts,
        "ok": bool(rows) and not any(counts[s] for s in FAILING),
        **report,
    }


def figure(value) -> str:
    return "unknown" if value is None else f"{value:.3g}"


def lines(entry: dict):
    for m in entry["measurements"]:
        bound = m["limit"]
        allowed = (
            "unknown"
            if bound is None
            else (f"{'<=' if bound['inclusive'] else '<'} {bound['value']:.7g}")
        )
        yield (
            f"    {m['status'].upper():<14} {m['quantity']:<28} max {figure(m['maximum']):<9} "
            f"limit {allowed:<11} {m['unit']}"
        )
        if m["problem"]:
            yield f"      {m['problem']}"
    for source in sorted(
        {m["limit"]["source"] for m in entry["measurements"] if m["limit"]}
    ):
        yield f"      limit from {source}"


def render(report: dict) -> str:
    out = [
        "Recorded physics comparisons. Nothing was run, and current source was not checked."
    ]
    for group in GROUPS:
        found = [e for e in report["experiments"] if e["group"] == group]
        gaps = [g for g in report["gaps"] if g["group"] == group]
        if not found and not gaps:
            continue
        out += ["", group.upper()]
        for e in found:
            size = "unknown" if e["samples"] is None else e["samples"]
            out += [
                f"  {e['title']} [{', '.join(e['packages'])}]",
                f"    samples {size} ({e['sampled']}), {e['comparison']}: {e['reference']}",
            ]
            if e["scope"]:
                out.append(f"    scope {e['scope']}")
            out += lines(e)
            digest = e["sha256"][:12] if e["sha256"] else "unknown"
            kind = "" if e["record"] == "output" else ", a written table"
            out.append(
                f"      evidence {e['report']} (sha256 {digest}{kind}), "
                f"tested build {str(e['revision'])[:12] if e['revision'] else 'unknown'}"
            )
        for g in gaps:
            out += [
                f"  {g['title']} [{', '.join(g['packages'])}]",
                f"    missing {g['missing']}",
            ]
            out += lines(g)
            out += [f"      related {name}" for name in g["related"]]
    if report["left_out"]:
        out += [
            "",
            "LEFT OUT of the figures above, though the same reports record them",
        ]
    for o in report["left_out"]:
        out += [f"  {o['figures']}: {o['reason']}", f"      {o['report']}"]
        if o["problem"]:
            out.append(f"      {o['status'].upper()} {o['problem']}")
    out += ["", "Figures by status"]
    out += [
        f"  {report['counts'][s]:>3} {s.upper():<14} {text}"
        for s, text in STATUSES.items()
    ]
    return "\n".join(out)


def main(argv=None) -> int:
    p = argparse.ArgumentParser(
        description="Show recorded physics errors beside their limits."
    )
    p.add_argument("--group", action="append", choices=GROUPS, default=[])
    p.add_argument("--json", action="store_true")
    p.add_argument(
        "--root", type=Path, default=ROOT, help="checkout that holds the reports"
    )
    p.add_argument(
        "--sources", type=Path, default=SOURCES, help="index of reports and limits"
    )
    p.add_argument(
        "--require-known",
        action="store_true",
        help="also fail while any figure lacks a limit or a comparison",
    )
    args = p.parse_args(argv)
    try:
        report = build(args.root, args.sources, args.group)
    except Unreadable as e:
        print(f"index unusable: {e}", file=sys.stderr)
        return 2
    print(
        json.dumps(report, indent=2, allow_nan=False) if args.json else render(report)
    )
    known = not (report["counts"]["no-limit"] or report["counts"]["no-comparison"])
    return 0 if report["ok"] and (known or not args.require_known) else 1


if __name__ == "__main__":
    raise SystemExit(main())
