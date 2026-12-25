"""Read-only reconstruction of the full measured result, without WebAssembly."""

import gzip
import json

from .matrix import assess, identifier
from .plan import (
    BASE,
    BINDGEN,
    BUDGET_MS,
    CARGO,
    CELLS,
    EXPECTED_UNITS,
    HERE,
    LIBRARIES,
    ROOT,
    TEST,
    TIMER,
    digest,
    edit,
    encode,
    need,
    ordered,
    source_identity,
    summarize,
    trace,
)
from .probe import revision


def decode(directory, report, key):
    entry = report[key]
    need(entry["name"] == key + ".ndjson.gz", "Unexpected archive name")
    raw = (directory / entry["name"]).read_bytes()
    need(digest(raw) == entry["sha256"] and len(raw) == entry["bytes"], "Damaged archive " + key)
    rows = [json.loads(line) for line in gzip.decompress(raw).splitlines()]
    need(len(rows) == entry["rows"], "Missing rows in " + key)
    return rows


def check_trace(row, case, context, graph):
    need(row["test"] == TEST and row["discovered"] == row["executed"] == 1, "Wrong case or no execution")
    need(row["correct"] and row["index"] == case.index and row["role"] == case.role, "Mismatched edit")
    files = {p: case.source() if p == TIMER else (ROOT / p).read_bytes() for p in LIBRARIES}
    raw = encode([BASE])
    rev = revision(context, files, raw)
    need(row["revision"] == rev and row["source"] == case.revision(), "Unmatched source revision")
    cargo = row["cargo"]
    binding = row["bindgen"]
    need(
        cargo["exit"] == binding["exit"] == 0
        and cargo["rebuilt"] == EXPECTED_UNITS
        and cargo["graph"] == graph
        and cargo["fresh"] == cargo["units"] - 2
        and cargo["feature"] is None
        and not cargo["errors"],
        "Unexpected Cargo graph",
    )
    need(
        cargo["ms"] == row["cargo_ms"]
        and binding["ms"] == row["bindgen_ms"]
        and row["total_ms"] >= row["first_ms"] >= row["cargo_ms"] + row["bindgen_ms"] - 0.01,
        "Inconsistent timing",
    )
    reply = row["reply"]
    tag = reply["tag"]
    need(
        tag["revision"] == rev
        and tag["input"] == digest(raw)
        and tag["ticket"] == row["ticket"]
        and tag["binary"] == binding["binary"]
        and tag["binding"] == binding["binding"],
        "Stale worker tag",
    )
    need(
        reply["actual"] == trace(case.actual)
        and reply["expected"] == trace(case.shift)
        and reply["valid"] == (case.role != "failure")
        and not reply["legacy_valid"]
        and reply["legacy"] == trace(0),
        "Unexpected worker observation",
    )
    need(
        reply["http_requests"] == 3
        and reply["heap_bytes"] > 0
        and reply["http_bytes"]
        == binding["wasm_bytes"] + binding["js_bytes"] + (HERE / "worker.mjs").stat().st_size,
        "Missing generated worker inputs",
    )
    need(
        row["io"]["source_write_bytes"] == len(files[TIMER])
        and row["io"]["source_read_bytes"] == 2 * sum(map(len, files.values())),
        "Source byte mismatch",
    )


def check_controls(c, graph):
    need(
        c["compile_failure"]["exit"]
        and any(e["code"] == "E0308" for e in c["compile_failure"]["errors"]),
        "Wrong compile failure",
    )
    need(
        c["missing_source"]["exit"] and c["missing_source"]["rejected"] == "lib.rs",
        "Missing library was accepted",
    )
    need(
        c["downstream_failure"]["exit"]
        and c["downstream_failure"]["assertion"]
        and not c["downstream_restore"]["exit"],
        "Legacy test was not exercised",
    )
    need(
        "missing field `cut_us`" in c["wire-schema"]["reply"]["actual"]["error"],
        "Wire schema mismatch was accepted",
    )
    fail = c["checkpoint-schema"]
    fixed = c["checkpoint-repair"]
    need(
        fail["source"] == fixed["source"]
        and fail["revision"] != fixed["revision"]
        and "incompatible checkpoint" in fail["reply"]["actual"]["error"]
        and "gravity_runtime" in fail["cargo"]["rebuilt"],
        "Transitive change was missed",
    )
    need(
        c["feature-switch"]["cargo"]["graph"] != graph
        and c["feature-switch"]["cargo"]["feature"] == "serde_json/raw_value"
        and c["feature-restore"]["cargo"]["graph"] == graph,
        "Feature selection was ignored",
    )
    for name in (
        "new-rule",
        "compile-repair",
        "rename-repair",
        "wire-repair",
        "checkpoint-repair",
        "feature-switch",
        "feature-restore",
        "old-rule",
    ):
        result = c[name]["reply"]
        need(
            result["valid"] and result["actual"] == trace(0 if name == "old-rule" else 4),
            "Control did not recover " + name,
        )


def verify(directory):
    header = json.loads((directory / "summary.json").read_bytes())
    need(
        header["format"] == 1 and header["mode"] == "matrix" and header["edits_per_lane"] == 50,
        "Expected a full six-cell matrix",
    )
    need(source_identity() == header["source"], "Measured source has changed")
    config = header["config"]
    need(
        config["request"] == BASE
        and config["budget_ms"] == BUDGET_MS
        and config["build"] == CARGO
        and config["bindgen"] == ["wasm-bindgen", *BINDGEN],
        "Wrong build or input",
    )
    need([(c["width"], c["factor"]) for c in header["cells"]] == list(CELLS), "Incomplete matrix")
    rows = decode(directory, header, "trials")
    events = decode(directory, header, "events")
    receipts = [e for e in events if e["type"] == "verdict" and not e["control"]]
    need(len(rows) == len(receipts) == 606 and events[-1]["type"] == "complete", "Missing verdicts")
    need(
        len({r["ticket"] for r in rows}) == len({r["reply"]["tag"]["generation"] for r in rows}) == 606,
        "A request or worker generation was reused",
    )
    by_ticket = {r["ticket"]: r for r in rows}
    need(
        set(by_ticket) == {e["ticket"] for e in receipts},
        "Receipt set does not match the observed edits",
    )
    for e in receipts:
        r = by_ticket[e["ticket"]]
        need(
            all(
                e[k] == r[k]
                for k in ("cell", "lane", "role", "index", "revision", "first_ms", "correct")
            )
            and e["valid"] == r["reply"]["valid"],
            "Published verdict does not match observation",
        )
    graph = header["cold"]["cargo"]["graph"]
    for cold, shift in ((header["cold"], 0), (header["restart"]["cold"], -5)):
        need(
            cold["cargo"]["graph"] == graph
            and cold["cargo"]["fresh"] == 0
            and not cold["identical"]["rebuilt"]
            and cold["ordinary"]["actual"] == trace(shift)["rows"]
            and cold["ordinary"]["wasm_sha256"] == cold["bindgen"]["binary"],
            "Cold or no-change reference mismatch",
        )
    check_controls(header["controls"], graph)
    for i, c in enumerate([*header["cells"], header["restart"]]):
        fresh = i == 6
        width, factor = c["width"], c["factor"]
        need(c["code"] == ("restart" if fresh else f"{width}w-{factor}x"), "Wrong matrix label")
        identity = identifier(header, c["browser"])
        need(
            identity == c["identity"] and len(set(c["browser"]["ports"])) == len(c["lanes"]) == width,
            "Browser identity or lane mismatch",
        )
        subset = [r for r in rows if r["cell"] == c["code"]]
        count = 6 if fresh else 50
        need(
            len(subset) == count * width and c["summary"] == summarize(subset),
            "Wrong combined statistics",
        )
        for wave in range(count):
            group = [r for r in subset if r["wave"] == wave]
            need(
                len(group) == width
                and max(r["start_ms"] for r in group)
                < min(r["start_ms"] + r["total_ms"] for r in group),
                "Missing concurrent edits",
            )
        for index, lane in enumerate(c["lanes"]):
            pop = lane["volume"]
            need(
                (pop["definitions"], pop["asset_references"], pop["test_groups"], pop["dormant_objects"])
                == tuple(factor * x for x in (10000, 1000, 100, 5000)),
                "Missing scaled inputs",
            )
            if not fresh:
                old = lane["cancel"]["reply"]
                new = lane["supersede"]["reply"]
                stale = new["rejected"]
                need(
                    old["cancelled"] == ["cancelled"]
                    and old["ready"] == stale["tag"]
                    and stale["actual"] == trace(61)
                    and new["actual"] == trace(62)
                    and {"revision", "generation", "ticket"} <= set(stale["mismatches"]),
                    "Missing obsolete reply",
                )
            plan = [edit(n) for n in (6, 5, 4, 3, 2, 1)] if fresh else ordered(count, index, bool(i % 2))
            group = [r for r in subset if r["lane"] == index]
            need(
                lane["lane"] == index
                and len(group) == len({r["bindgen"]["binary"] for r in group}) == count
                and lane["summary"] == summarize(group),
                "Missing independent worker artifacts",
            )
            for row, case in zip(group, plan, strict=True):
                check_trace(row, case, identity, graph)
    need(header["restart"]["comparisons"] == 6, "Wrong clean restart count")
    limits = [c.get("growth_limit_ms") for c in header["cells"]]
    problems = assess(header, rows)
    need(limits == [c.get("growth_limit_ms") for c in header["cells"]], "Growth thresholds changed")
    need(
        header["problems"] == problems
        and header["passed"] == events[-1]["passed"] == bool(not problems),
        "Incorrect acceptance verdict",
    )
    # A correctly recorded performance miss remains a failed timing check.
    # Show the verified sample count even when a target was missed.
    print(
        json.dumps(
            dict(
                checked=600,
                expected_failures=60,
                repairs=60,
                lanes=12,
                stale_rejections=12,
                fresh_comparisons=6,
                source=header["source"]["sha256"],
                per_edit_misses=sum(c["summary"]["misses"] for c in header["cells"]),
                targets_passed=not problems,
                issues=problems,
            )
        )
    )
    need(not problems, "Measured issues " + str(problems))
