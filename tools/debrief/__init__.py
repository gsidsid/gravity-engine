"""Summarize a saved orbital experiment report without running the engine.

Reads the JSON written by `./gravity run-scenario`, `sweep`, `replay-diff`,
`snapshot` and `restore` with `--profile orbital`. See docs/debrief.md.
"""

import hashlib
import json
import math
import re
import shlex

FORMAT = "gravity.debrief@1"
READS = "gravity.experiment.orbital@1"
LIMIT = 64 * 1024 * 1024
STATUSES = {"ok", "failed", "inconclusive", "invalid", "divergent"}
OPERATIONS = {"run-scenario", "sweep", "replay-diff", "snapshot", "restore"}
ENDED = {"FINISHED", "INTERRUPTED"}
NEVER_LIT = {"SKIPPED", "CANCELLED"}
BURN_EVENTS = {"IGNITED"} | ENDED | NEVER_LIT

EARLY = {"steps": "step budget", "wall": "wall time budget", "trace": "trace budget"}


class Unreadable(ValueError):
    """`kind` is truncated, incompatible or inconsistent."""

    def __init__(self, kind, message):
        super().__init__(message)
        self.kind = kind


def fail(where, message):
    raise Unreadable("inconsistent", f"{where}: {message}")


def parse(raw):
    if len(raw) > LIMIT:
        raise Unreadable("incompatible", f"report exceeds {LIMIT} bytes")

    def unique(items):
        table = dict(items)
        if len(table) != len(items):
            raise Unreadable("inconsistent", "duplicate JSON key")
        return table

    def constant(name):
        raise Unreadable("inconsistent", f"{name} is not a JSON number")

    def number(kind):
        def convert(digits):
            # int() refuses thousands of digits, float() turns 1e999 into infinity.
            try:
                value = kind(digits)
            except ValueError:
                value = math.inf
            if value in (math.inf, -math.inf):
                raise Unreadable("inconsistent", "a number is too large to read")
            return value

        return convert

    try:
        text = raw.decode("utf-8")
        report = json.loads(
            text,
            object_pairs_hook=unique,
            parse_constant=constant,
            parse_int=number(int),
            parse_float=number(float),
        )
    except (UnicodeDecodeError, json.JSONDecodeError, RecursionError) as error:
        raise Unreadable(
            "truncated", f"not a complete JSON document: {error}"
        ) from None
    if re.search(r"\\u[dD][89a-fA-F]", text):
        try:  # A pair of escapes is one character. Half a pair is not text.
            json.dumps(report, ensure_ascii=False).encode("utf-8")
        except UnicodeEncodeError:
            raise Unreadable("inconsistent", "text has half a character") from None
    return report


def field(table, key, kind, where):
    """A required field. Python treats True as an int, JSON does not."""
    value = table.get(key) if isinstance(table, dict) else None
    if not isinstance(value, kind) or (kind is int and isinstance(value, bool)):
        fail(where, f"{key} is missing or not {kind.__name__}")
    return value


def micros(table, key, where):
    """Instants are decimal strings. A JSON number may already be rounded."""
    value = field(table, key, str, where)
    if not re.fullmatch(r"0|-?[1-9][0-9]{0,18}", value):
        fail(where, f"{key} is not a decimal microsecond string")
    return int(value)


def count(table, key, where):
    value = field(table, key, int, where)
    if value < 0:
        fail(where, f"{key} is negative")
    return value


def instant(table, epoch, where):
    """The offset, checked against the absolute instant."""
    offset = micros(table, "offset_us", where)
    if micros(table, "at_us", where) - offset != epoch:
        fail(where, "at_us and offset_us imply different epochs")
    return offset


def burns(events, epoch, running, where):
    """Pair ignition and end records in event order. Only observed facts.

    The runner records every burn of the observer's one vessel from tick 0, and
    the vessel runs one burn at a time. Anything else means a lost event.
    """
    rows, lit = [], {}
    for i, event in enumerate(events):
        place = f"{where}.readings.events[{i}]"
        name = field(event, "name", str, place)
        offset = instant(event, epoch, place)
        if name not in BURN_EVENTS:
            continue
        record = field(event, "record", dict, place)
        if (
            record.get("state") != name
            or micros(record, "at_us", place) != epoch + offset
        ):
            fail(place, "burn record disagrees with its event")
        key = (field(record, "plan", str, place), field(record, "burn", str, place))
        if name == "IGNITED":
            if lit:
                fail(place, "a burn started before the last one ended")
            row = dict(
                plan=key[0], burn=key[1], state="BURNING", ignited_us=str(offset)
            )
            lit[key] = row
            rows.append(row)
            continue
        if name in ENDED:
            row = lit.pop(key, None)
            if row is None:
                fail(place, "a burn ended without starting")
            row["ended_us"] = str(offset)
            row["duration_us"] = str(offset - int(row["ignited_us"]))
        else:
            row = dict(plan=key[0], burn=key[1], state=name, decided_us=str(offset))
            rows.append(row)
        row["state"] = name
        row["spent_mg"] = count(record, "spent_mg", place)
        if record.get("reason"):
            row["reason"] = field(record, "reason", str, place)
    if lit and not running:
        fail(where, "a burn never ended, but the engine is off")
    return rows


def side(value, epoch, where):
    if value is None:
        return None  # This run had already ended.
    field(value, "proof", dict, where)
    out = dict(
        events=[
            field(e, "name", str, where) for e in field(value, "events", list, where)
        ],
        receipts=[
            dict(id=field(r, "id", str, where), code=field(r, "code", str, where))
            for r in field(value, "receipts", list, where)
        ],
        offset_us=str(micros(value["proof"], "at_us", where) - epoch),
    )
    if isinstance(value.get("reading"), dict):
        out["spent_mg"] = count(value["reading"], "spent_mg", where)
    return out


def difference(value, epoch, where):
    """None means compared and equal. An absent field means never compared."""
    if value is None:
        return None
    out = dict(reason=field(value, "reason", str, where))
    if "tick" not in value:  # Readings differ although every proof matches.
        return dict(out, after_tick=count(value, "from", where))
    out["tick"] = count(value, "tick", where)
    for name in ("left", "right"):
        if name not in value:
            fail(where, f"{name} is missing")
        out[name] = side(value[name], epoch, f"{where}.{name}")
    known = {out[n]["offset_us"] for n in ("left", "right") if out[n]}
    if len(known) == 1:
        out["offset_us"] = known.pop()
    return out


def horizon(row, final, epoch, shortened, where):
    stop = field(row, "stop", str, where)
    tick = count(final, "tick", where)
    saved = row.get("cut")
    out = dict(
        complete=stop == "target" and saved is None,
        stop=stop,
        reached_tick=tick,
        reached_us=str(instant(final, epoch, where)),
    )
    if saved is not None:  # A snapshot pauses here and keeps its whole case.
        case = field(field(saved, "data", dict, where), "case", dict, where)
        out["requested_tick"] = count(case, "stop_tick", where)
        return out
    case = row.get("input")
    declared = case.get("stop_tick") if isinstance(case, dict) else None
    if type(declared) is int:
        out["case_tick"] = declared
    if stop == "target":
        out["requested_tick"] = tick
    elif type(declared) is int and not shortened:
        if declared <= tick:
            fail(where, "run stopped early at or after its declared horizon")
        out["requested_tick"] = declared
    return out


def summarize(row, shortened, where):
    if not isinstance(row, dict):
        fail(where, "expected an object")
    status = field(row, "status", str, where)
    if status not in STATUSES:
        raise Unreadable("incompatible", f"{where}: unknown status {status!r}")
    if "error" in row:
        given = row.get("input")
        out = dict(status=status, error=field(row, "error", str, where))
        if isinstance(given, dict) and isinstance(given.get("id"), str):
            out["id"] = given["id"]
        out["omitted"] = ["final", "readings", "stop", "checks"]
        return out

    final = field(row, "final", dict, where)
    end = f"{where}.final"
    epoch = micros(final, "at_us", end) - micros(final, "offset_us", end)
    proof = field(row, "proof", dict, where)
    if (proof.get("tick"), proof.get("at_us")) != (
        final.get("tick"),
        final.get("at_us"),
    ):
        fail(where, "final reading and proof are from different instants")
    readings = field(row, "readings", dict, where)
    running = field(final, "burning", bool, end)
    fired = burns(field(readings, "events", list, where), epoch, running, where)
    spent = count(final, "spent_mg", end)
    recorded = sum(b.get("spent_mg", 0) for b in fired)
    if recorded > spent:
        fail(where, "burns used more propellant than the vessel spent")
    out = dict(
        id=field(row, "id", str, where),
        status=status,
        epoch_us=str(epoch),
        horizon=horizon(row, final, epoch, shortened, end),
        burns=fired,
        propellant=dict(
            spent_mg=spent,
            ended_burns_mg=recorded,
            other_mg=spent - recorded,
            left_mg=count(final, "fuel_mg", end),
        ),
        commands=[
            dict(
                id=field(r, "id", str, where),
                code=field(r, "code", str, where),
                offset_us=str(micros(r, "at_us", where) - epoch),
            )
            for r in field(readings, "receipts", list, where)
        ],
    )
    omitted = [k for k in ("requested_tick",) if k not in out["horizon"]]
    checks = field(row, "checks", list, where)
    passed = [field(c, "pass", bool, where) for c in checks]
    judged = "ok" if all(passed) else "failed"
    if row["stop"] != "target":
        judged = "inconclusive"
    if status not in (judged, "divergent"):
        fail(where, f"status {status} contradicts its checks or stop reason")
    # Snapshots and unfinished runs carry an empty list because nothing was judged.
    if not out["horizon"]["complete"]:
        omitted.append("checks")
    else:
        out["checks"] = dict(
            passed=sum(passed),
            failed=[
                dict(expect=c.get("expect"), actual=c.get("actual"))
                for c in checks
                if not c["pass"]
            ],
        )
    for key, kind in (
        ("baseline_id", str),
        ("cut_tick", int),
        ("paired_complete", bool),
    ):
        if key in row:
            out[key] = field(row, key, kind, where)
    if "first_difference" in row:
        out["first_difference"] = difference(
            row["first_difference"], epoch, f"{where}.first_difference"
        )
    else:
        omitted.append("first_difference")
    out["omitted"] = omitted
    return out


def debrief(raw):
    """Turn saved report bytes into a versioned summary, or raise Unreadable."""
    report = parse(raw)
    if not isinstance(report, dict) or report.get("version") != READS:
        found = report.get("version") if isinstance(report, dict) else None
        raise Unreadable("incompatible", f"expected version {READS!r}, found {found!r}")
    results = field(report, "results", list, "report")
    if count(report, "count", "report") != len(results) or not results:
        fail("report", "count does not match the saved results")
    out = dict(
        format=FORMAT,
        source=dict(version=READS, sha256=hashlib.sha256(raw).hexdigest()),
        status=field(report, "status", str, "report"),
    )
    if out["status"] not in ("ok", "failed"):
        raise Unreadable("incompatible", f"unknown status {out['status']!r}")
    omitted = [k for k in ("reproduce", "revision", "artifact") if k not in report]
    for key in ("reproduce", "revision", "artifact"):
        if key in report:
            out["source"][key] = field(report, key, str, "report")
    try:
        words = shlex.split(report.get("reproduce", ""))
    except ValueError:
        words = []
    # --stop replaces the case's own horizon, which the saved input still shows.
    shortened = any(w == "--stop" or w.startswith("--stop=") for w in words)
    if len(words) > 1 and words[1] in OPERATIONS:
        out["operation"] = words[1]
    else:
        omitted.append("operation")
    out["missions"] = [
        summarize(row, shortened, f"results[{i}]") for i, row in enumerate(results)
    ]
    bad = sum(m["status"] != "ok" for m in out["missions"])
    if count(report, "failures", "report") != bad or (out["status"] == "ok") != (
        bad == 0
    ):
        fail("report", "status or failures does not match the saved results")
    out["omitted"] = omitted
    return out


def units(value, digits, suffix):
    """Exact decimal shift. Never goes through a float."""
    value = int(value)
    sign, text = "-" * (value < 0), str(abs(value)).rjust(digits + 1, "0")
    fraction = text[-digits:].rstrip("0")
    return f"{sign}{text[:-digits]}{'.' + fraction if fraction else ''} {suffix}"


def seconds(us):
    return units(us, 6, "s")


def kilograms(mg):
    return units(mg, 6, "kg")


def plain(value):
    """Report text is data. Keep it on one line and out of Markdown syntax.

    Control characters are spelled out so they cannot drive a terminal.
    """
    text = " ".join(str(value).split())
    text = "".join(c if c.isprintable() else ascii(c)[1:-1] for c in text)
    return re.sub(r"([\\`*_\[\]<>|#])", r"\\\1", text)


def cell(row, key, form):
    return form(row[key]) if key in row else "—"


def happened(name, value):
    if value is None:
        return f"- {name}: already ended"
    seen = [plain(e) for e in value["events"]]
    seen += [f"{plain(r['id'])} {plain(r['code'])}" for r in value["receipts"]]
    return f"- {name}: {', '.join(seen) or 'nothing the observer could see'}"


def mission(m):
    lines = [f"## {plain(m.get('id', 'Unnamed case'))}: {m['status']}", ""]
    if "error" in m:
        return lines + [f"No flight data. {plain(m['error'])}", ""]
    h = m["horizon"]
    reached = f"tick {h['reached_tick']}, {seconds(h['reached_us'])}"
    if h["complete"]:
        lines.append(f"Reached its horizon at {reached}.")
        if h.get("case_tick", h["reached_tick"]) != h["reached_tick"]:
            lines.append(
                f"The saved case declares tick {h['case_tick']}, this run was shortened."
            )
    elif h["stop"] == "target":
        lines.append(f"Snapshot at {reached}. Horizon: tick {h['requested_tick']}.")
    else:
        why = plain(EARLY.get(h["stop"], h["stop"]))
        goal = (
            f"tick {h['requested_tick']}" if "requested_tick" in h else "not recorded"
        )
        lines.append(f"Stopped early ({why}) at {reached}. Horizon: {goal}.")
    lines += [f"Epoch {m['epoch_us']} µs.", ""]
    if m["burns"]:
        lines += [
            "| Plan | Burn | Result | Start | End | Lasted | Used |",
            "| --- | --- | --- | --- | --- | --- | --- |",
        ]
        for b in m["burns"]:
            end = b.get("ended_us", b.get("decided_us"))
            result = b["state"]
            if b.get("reason", result) != result:
                result += f", {plain(b['reason'])}"
            cells = [
                plain(b["plan"]),
                plain(b["burn"]),
                result,
                cell(b, "ignited_us", seconds),
                seconds(end) if end is not None else "—",
                cell(b, "duration_us", seconds),
                cell(b, "spent_mg", kilograms),
            ]
            lines.append(f"| {' | '.join(cells)} |")
    else:
        lines.append("No planned burns were recorded.")
    p = m["propellant"]
    used = (
        f"Propellant used {kilograms(p['spent_mg'])}, left {kilograms(p['left_mg'])}."
    )
    if p["other_mg"]:
        used += f" {kilograms(p['other_mg'])} is not covered by an ended burn."
    lines += ["", used]
    if "checks" in m:
        failed = m["checks"]["failed"]
        total = m["checks"]["passed"] + len(failed)
        lines.append(
            f"Checks: {m['checks']['passed']} of {total} passed."
            if total
            else "Checks: none declared."
        )
        for c in failed:
            want = plain(json.dumps(c["expect"], sort_keys=True))
            lines.append(f"- Failed: {want}, actual {plain(json.dumps(c['actual']))}")
    else:
        lines.append("Checks: not evaluated.")
    if "first_difference" in m:
        d = m["first_difference"]
        against = (
            plain(m["baseline_id"]) if "baseline_id" in m else "the uninterrupted run"
        )
        if d is None:
            until = (
                ""
                if m.get("paired_complete", True)
                else " before one of them stopped early"
            )
            lines.append(f"No difference from {against}{until}.")
        elif "tick" not in d:
            lines.append(
                f"Readings differ from {against} after tick {d['after_tick']}, proofs match."
            )
        else:
            at = f", {seconds(d['offset_us'])}" if "offset_us" in d else ""
            lines += [
                f"First difference from {against} at tick {d['tick']}{at} ({plain(d['reason'])}).",
                "",
                happened("Baseline" if "baseline_id" in m else "Original", d["left"]),
                happened("This run", d["right"]),
            ]
    return lines + [""]


def markdown(summary):
    good = sum(m["status"] == "ok" for m in summary["missions"])
    lines = [
        "# Mission debrief",
        "",
        f"{good} of {len(summary['missions'])} cases ok. Report {summary['source']['sha256'][:12]}.",
        "",
    ]
    for m in summary["missions"]:
        lines += mission(m)
    return "\n".join(lines)
