"""Bounded read-only adapters. The only .local inputs permitted are five benchmark records."""

from coverage_sources import ROOT, OUT, read, data, utc, digest, inventory, SLUG
from datetime import datetime, timezone
from pathlib import Path
import json, re, time, math, shlex

HERE = Path(__file__).resolve().parent
TRIALS = [
    ("live-1", "Trial 1", 1800),
    ("live-2", "Trial 2", 1800),
    ("live-3", "Trial 3", 1800),
    ("churn", "Reconnects", 14400),
    ("overnight", "Overnight", 30600),
]
HEXDIGEST = re.compile(r"^[a-fA-F0-9]{64}$")


def valid_hash(value):
    return isinstance(value, str) and HEXDIGEST.fullmatch(value)


def number(value, default=0):
    return (
        value
        if type(value) in (int, float) and 0 <= value < 1e15 and math.isfinite(value)
        else default
    )


def records(path):
    try:
        raw = read(path, 8 * 1024 * 1024)
    except (OSError, ValueError):
        return []
    rows = []
    for line in raw.splitlines()[-4096:]:
        if line.startswith(b"{") and len(line) < 32768:
            try:
                row = json.loads(line)
                if isinstance(row, dict):
                    rows.append(row)
            except (ValueError, RecursionError):
                pass
    return rows


def public_record(name):
    """Use only fixed evidence names. No arbitrary log paths or world discovery."""
    path = ROOT / "evidence/world" / name
    try:
        if not path.is_file() or any(
            p.is_symlink() for p in path.parents if p.is_relative_to(ROOT)
        ):
            return {}
        result = json.loads(read(path, 512 * 1024))
        return result if isinstance(result, dict) else {}
    except (OSError, ValueError, RecursionError):
        return {}


def pacing(summary, stats=(), startup=None):
    """Completed summaries are authoritative. During a run only count observed holds."""
    pace = summary.get("pacing", {})
    mode = summary.get("workload", startup or {}).get("recover_stalls")
    holds = number(pace.get("holds"), None)
    held = number(pace.get("held_s"), None)
    if not summary:
        walls = [
            number(r["hold"].get("wall_us"), None)
            for r in stats
            if isinstance(r.get("hold"), dict)
        ]
        if walls:
            holds = len(walls)
            if None not in walls:
                held = round(sum(walls) / 1e6, 6)
    uninterrupted = None
    if holds or held or pace.get("uninterrupted") is False:
        uninterrupted = False
    elif holds == held == 0 and pace.get("uninterrupted") is True:
        uninterrupted = True
    return dict(
        recover_stalls=mode if type(mode) is bool else (True if holds else None),
        holds=holds,
        held_s=held,
        uninterrupted=uninterrupted,
    )


def stopped_attempts():
    """Bounded allowlist. Attempts are never added to the five planned intervals."""
    results = []
    letters = "abcdefghijklmnopqrstuvwxyz"
    for key, title, _ in TRIALS:
        prefix = key.removeprefix("live-")
        seen = set()
        for suffix in ("", *letters, *("-" + letter for letter in letters)):
            name = f"paused-{prefix}{suffix}.json"
            row = public_record(name)
            if row.get("status") != "paused":
                continue
            try:
                dt = datetime.fromisoformat(row["started"])
                if dt.tzinfo is None or dt in seen:
                    continue
                started = dt.astimezone(timezone.utc).isoformat(timespec="microseconds")
                seen.add(dt)
            except (ValueError, KeyError, TypeError, OverflowError):
                continue
            samples = row.get("samples")
            last = (
                samples[-1]
                if isinstance(samples, list) and samples
                else row.get("last_full_sample")
            )
            stop = number(row.get("stop_tick"), None)
            reason = row.get("stop_reason")
            if not stop and isinstance(reason, str):
                match = re.search(
                    r"safe frontier lag exceeded at tick ([0-9]{1,14})\b", reason
                )
                if match:
                    stop = int(match[1])
            pace = row.get("pacing")
            results.append(
                dict(
                    id=key,
                    title=title,
                    started=started,
                    path=f"evidence/world/{name}",
                    source=row["source"] if valid_hash(row.get("source")) else None,
                    stop_tick=stop,
                    sample_tick=(
                        number(last.get("tick"), None)
                        if isinstance(last, dict)
                        else None
                    ),
                    pacing=pacing({"pacing": pace if isinstance(pace, dict) else {}}),
                )
            )
    return sorted(results, key=lambda r: r["started"], reverse=True)


def benchmark(key, label, seconds):
    # Curated numeric fields only. Never serialize server records, tokens, paths or logs.
    if key not in {k for k, _, _ in TRIALS}:
        raise ValueError("unknown load interval")
    d = ROOT / ".local" / key
    if d.is_symlink() or d.parent.is_symlink():
        raise ValueError()
    summary = data(d / "summary.json", {})
    stats = [] if summary else records(d / "server.ndjson")
    started = [] if summary else records(d.with_suffix(".log"))
    # A new local attempt takes precedence over an older packaged result.
    if (
        not summary
        and not stats
        and not d.with_suffix(".log").exists()
        and not (d / "provenance.json").exists()
    ):
        summary = public_record(f"{key}.json") or public_record(f"{key}/summary.json")
    item = measurement(key, label, seconds, summary, stats, started)
    if not summary:
        prov = data(d / "provenance.json", {})
        source = prov.get("source")
        if valid_hash(source):
            item["source"] = source
        if stats:
            age = time.time() - (d / "server.ndjson").stat().st_mtime
            if age > (
                max(1800, item["seconds"]) if item["status"] == "replaying" else 180
            ):
                item["status"] = "stale"
        if d.with_suffix(".log").is_file():
            log = read(d.with_suffix(".log"))
            if b"Traceback (most recent call last)" in log or b"RuntimeError:" in log:
                item["status"] = "failed"
    return item


def measurement(key, label, seconds, summary, stats=(), started=()):
    aggregate = summary.get("aggregate") or next(
        (r["aggregate"] for r in stats if "aggregate" in r), {}
    )
    samples = [r for r in stats if "simulation_us" in r]
    db = summary.get("database", {})
    last = samples[-1] if samples else {}
    point = aggregate or last
    workload = summary.get("workload", {})
    startup = next((r for r in reversed(started) if "ticks" in r), {})
    target = number(startup.get("ticks"))
    warm = number(workload.get("warm", startup.get("warm")), 30)
    duration = (
        number(workload.get("seconds")) or max(0, target // 60 - warm - 2) or seconds
    )
    elapsed = max(
        0,
        number(point.get("through", last.get("tick", 0))) / 60
        - (number(aggregate.get("after"), warm * 60) / 60),
    )
    source = summary.get("provenance", startup).get("source")
    phase = "replaying" if aggregate else "live" if stats else "planned"
    verified = summary.get("verified", {}).get("history", {})
    sim = point.get("simulation_us", {})
    lag = point.get("lag_us", {})
    full = bool(aggregate) and sim.get("n") == duration * 60 and elapsed == duration
    sim_us, lag_us = number(sim.get("p99"), None), number(lag.get("p99"), None)
    peak_us = number(lag.get("max"), None)
    met = None
    if (
        full
        and lag.get("n") == sim.get("n")
        and sim_us is not None
        and lag_us is not None
    ):
        met = sim_us < 12000 and lag_us < 100000
        # Legacy reports lack a pacing section. Never assert a pass from a
        # flag alone or in the face of contradictory full-window measurements.
        if summary.get("pacing", {}).get("p99_target_met", met) is not met:
            met = None
    if summary:
        phase = (
            "verified"
            if full
            and duration == seconds
            and number(verified.get("tick")) >= number(aggregate.get("through")) > 0
            and verified.get("tick") == verified.get("replayed") == db.get("tick")
            and number(verified.get("actions"), None) is not None
            and number(verified.get("events"), None) is not None
            and verified.get("actions") == db.get("commands")
            and verified.get("events") == db.get("events") == db.get("deliveries")
            and db.get("queued") == 0
            and db.get("fsync") == db.get("commit") == "on"
            else "failed"
        )
    initial = stats[0] if stats else {}
    return dict(
        id=key,
        title=label,
        status=phase,
        seconds=duration,
        planned_seconds=seconds,
        elapsed=min(duration, int(elapsed)),
        actors=number(workload.get("actors", initial.get("actors"))),
        tick=number(db.get("tick", last.get("tick"))),
        source=source if valid_hash(source) else None,
        ms=sim_us / 1000 if sim_us is not None else None,
        lag=lag_us / 1000 if lag_us is not None else None,
        peak=peak_us / 1000 if peak_us is not None else None,
        complete=full,
        p99_target_met=met,
        pacing=pacing(summary, stats, startup),
        verified=number(verified.get("replayed")),
        events=number(verified.get("events")),
        joins=number(summary.get("counters", {}).get("joins")),
        samples=number(sim.get("n")),
        profile=(
            workload.get("profile")
            if workload.get("profile") in ("mixed", "physical")
            else None
        ),
    )


def load_progress():
    errors = (
        ValueError,
        OSError,
        KeyError,
        AttributeError,
        TypeError,
        OverflowError,
        RecursionError,
    )
    attempts = stopped_attempts()
    trials = []
    for key, name, seconds in TRIALS:
        try:
            trial = benchmark(key, name, seconds)
            if trial["status"] == "planned" and any(a["id"] == key for a in attempts):
                trial["status"] = "stopped"
        except errors:
            trial = dict(
                id=key, title=name, status="unavailable", seconds=seconds, elapsed=0
            )
        trials.append(trial)
    # This short, injected-stall check is supplementary. It never fills a trial slot.
    probe = None
    summary = public_record("stall-recovery.json")
    if summary:
        try:
            seconds = number(summary["workload"]["seconds"])
            if seconds:
                probe = measurement(
                    "stall-recovery", "Stall recovery", seconds, summary
                )
        except errors:
            pass
    return dict(trials=trials, attempts=attempts, probe=probe)


def receipts(modules):
    history = []
    for path in sorted(
        (OUT / "checks").glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True
    )[:2048]:
        value = data(path)
        if not value or not isinstance(value, dict):
            continue
        if (
            not SLUG.fullmatch(value.get("name", ""))
            or value.get("format") != 1
            or value.get("result") not in ("passed", "failed", "empty", "changed")
        ):
            continue
        scopes = value.get("modules")
        if (
            not isinstance(scopes, dict)
            or not scopes
            or not all(valid_hash(v) and SLUG.fullmatch(k) for k, v in scopes.items())
        ):
            continue
        current = not value.get("changed") and all(
            modules.get(k, {}).get("revision") == v and not modules[k]["issue"]
            for k, v in scopes.items()
        )
        item = {
            k: value[k]
            for k in (
                "name",
                "modules",
                "gates",
                "finished",
                "elapsed_ms",
                "passed",
                "ignored",
                "failed",
                "result",
            )
            if k in value
        }
        item["path"] = str(path.relative_to(ROOT))
        item["current"] = current
        if not isinstance(item.get("gates"), list) or not all(
            isinstance(gate, str) for gate in item["gates"]
        ):
            item["gates"] = []
        history.append(item)
    return history


def build_evidence(refs):
    result = []
    for raw in refs:
        key = (
            ("apps/web/artifacts/" + raw[1:])
            if raw.startswith("@")
            else "evidence/" + raw
        )
        path = ROOT / key
        if path.is_symlink() or ROOT not in path.resolve().parents:
            continue
        items = sorted(path.glob("*"))[:30] if key.endswith("/") else [path]
        for item in items:
            if (
                item.suffix not in (".txt", ".md", ".json", ".log", ".png", ".ndjson")
                or item.is_symlink()
                or not item.is_file()
            ):
                continue
            meta = item.stat()
            if 0 < meta.st_size <= 32 * 1024 * 1024:
                result.append(str(item.relative_to(ROOT)))
    return result


def status(checks, attachments, implemented):
    recent = {}
    for c in checks:
        recent.setdefault(c["name"], c)
    current = [c for c in recent.values() if c["current"]]
    if any(c["result"] in ("failed", "empty") for c in current):
        return "failed"
    if any(c["result"] == "passed" for c in current):
        return "passed"
    if checks:
        return "stale"
    if attachments:
        return "recorded"
    return "source" if implemented else "open"


def verification(modules, checks):
    # The CLI imports this reader too. Share its verdicts without a second
    # inventory, a second history scan, or any calls to the command runner.
    from tools.validation import suite

    latest = {}
    for item in checks:
        latest.setdefault(item["name"], item)
    rows = []
    unmapped = set(modules)
    for recipe in suite.recipes():
        unmapped.difference_update(recipe.modules)
        receipt = latest.get(recipe.name, {})
        rows.append(
            dict(
                name=recipe.name,
                tier=recipe.tier,
                modules=list(recipe.modules),
                gates=list(recipe.gates),
                status=suite.status(recipe, latest),
                command=shlex.join(recipe.command),
                rerun=shlex.join(
                    [
                        "python3",
                        "tools/validation/suite.py",
                        "--name",
                        recipe.name,
                        "--run",
                        "--fresh",
                    ]
                ),
                # Keep a small summary even when the receipt is beyond the
                # 500-entry browser history. Never copy raw output or arguments.
                receipt=(
                    {
                        k: receipt[k]
                        for k in (
                            "path",
                            "finished",
                            "result",
                            "passed",
                            "failed",
                            "ignored",
                        )
                        if k in receipt
                    }
                    if receipt
                    else None
                ),
            )
        )
    return dict(checks=rows, unmapped=sorted(unmapped))


def report():
    modules = inventory()
    packages = data("work/packages.json")
    catalog = {
        entry["id"]: entry
        for entry in json.loads((HERE / "coverage_map.json").read_text())
    }
    checks = receipts(modules)
    for gate in packages:
        desc = catalog[gate["id"]]
        ids = [key for key in desc["modules"] if key in modules]
        gate.update(
            short=desc["title"],
            modules=ids,
            review=desc["next"],
            attachments=build_evidence(desc["evidence"]),
        )
        linked = [c for c in checks if gate["id"] in c.get("gates", [])]
        gate["state"] = status(
            linked, gate["attachments"], any(modules[key]["implemented"] for key in ids)
        )
    for key, m in modules.items():
        m["gates"] = [gate["id"] for gate in packages if key in gate["modules"]]
        linked = [c for c in checks if key in c["modules"]]
        m["state"] = status(linked, [], m["implemented"])
    revision = digest(
        json.dumps(
            {k: v["revision"] for k, v in modules.items()}, sort_keys=True
        ).encode()
    )
    return dict(
        format=1,
        updated=utc(),
        revision=revision,
        modules=modules,
        packages=packages,
        checks=checks[:500],
        verification=verification(modules, checks),
        **load_progress(),
    )
