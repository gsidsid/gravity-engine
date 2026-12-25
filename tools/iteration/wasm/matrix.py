"""Isolate worktrees, run the edit matrix and preserve every observation."""

import asyncio
from datetime import datetime, timezone
import gzip
from contextlib import contextmanager
import json
import os
from pathlib import Path
import platform
import shutil
import subprocess
import sys
import tempfile
from time import perf_counter
import uuid

from volume import volume
from .plan import (
    BASE,
    BINDGEN,
    BUDGET_MS,
    CARGO,
    CELLS,
    Edit,
    EXPECTED_UNITS,
    HERE,
    LOCAL,
    ORIGINAL,
    ROOT,
    RUNTIME,
    SOURCE,
    TEMPLATE,
    TIMER,
    WORKER,
    digest,
    edit,
    encode,
    need,
    ordered,
    source_identity,
    summarize,
    trace,
    workspace,
)
from .probe import Browser, build, command, millis, one_shot, package, sanitized, trial, versions

MIB = 1024**2


def check_read(event, args):
    if event in ("open", "os.listdir", "os.scandir") and _blocked and isinstance(args[0], (str, bytes)):
        name = os.path.abspath(os.fsdecode(args[0]))
        if any(name == p or name.startswith(p + os.sep) for p in _blocked):
            raise RuntimeError("Unexpected access to unrelated indexed data")


_blocked = set()


@contextmanager
def guard(works):
    _blocked.update(str(p / "unrelated") for p in works)
    try:
        yield
    finally:
        _blocked.clear()


def clone(seed, work):
    start = perf_counter()
    if platform.system() == "Darwin":
        subprocess.run(["nice", "-n", "12", "cp", "-cRp", seed, work], check=True)
        mode = "cp -cRp"
    elif platform.system() == "Linux":
        subprocess.run(["nice", "-n", "12", "cp", "--reflink=auto", "-a", seed, work], check=True)
        mode = "cp --reflink=auto -a"
    else:
        shutil.copytree(seed, work)
        mode = "copytree"
    return {"command": mode, "ms": millis(start)}


def available():
    return shutil.disk_usage(LOCAL).free


def mark():
    return {"load": list(os.getloadavg()), "free_bytes": available()}


class Recording:
    def __init__(self, out, header):
        self.out = out
        self.start = perf_counter()
        self.header = header
        self.rows = []
        self.events = []
        self.header.update(
            format=1,
            passed=False,
            started=datetime.now(timezone.utc).isoformat(),
            output=out.name,
            initial=mark(),
            cells=[],
            controls=[],
        )
        self.emit("start", run=out.name)

    def emit(self, kind, **data):
        entry = dict(type=kind, at_ms=millis(self.start), **data)
        self.events.append(entry)
        print(encode(entry).decode(), flush=True)
        with (self.out / "events.ndjson").open("ab") as f:
            f.write(encode(entry) + b"\n")

    def save(self, row):
        self.rows.append(row)
        with (self.out / "trials.ndjson").open("ab") as f:
            f.write(encode(row) + b"\n")

    def finish(self):
        self.header.update(duration_ms=millis(self.start), final=mark())
        self.emit("complete", passed=self.header["passed"], duration_ms=self.header["duration_ms"])
        for key, records in [("events", self.events), ("trials", self.rows)]:
            file = self.out / (key + ".ndjson")
            if not file.is_file():
                continue
            raw = gzip.compress(file.read_bytes(), mtime=0)
            target = self.out / (key + ".ndjson.gz")
            target.write_bytes(raw)
            self.header[key] = dict(
                name=target.name, bytes=len(raw), rows=len(records), sha256=digest(raw)
            )
            file.unlink()
        temp = self.out / "partial.json"
        temp.write_text(json.dumps(self.header, indent=2) + "\n")
        temp.replace(self.out / "summary.json")


async def gather(*jobs):
    # Finish all in-flight work before deleting a scratch tree.
    replies = await asyncio.gather(*jobs, return_exceptions=True)
    for value in replies:
        if isinstance(value, BaseException):
            raise value
    return replies


def identifier(report, browser):
    return digest(
        encode(
            [
                report["source"]["sha256"],
                report["machine"],
                report["config"],
                report["cold"]["cargo"]["graph"],
                {k: browser[k] for k in ("channel", "browser", "playwright")},
            ]
        )
    )


async def cold(work, case):
    start = perf_counter()
    if case.actual:
        (work / TIMER).write_bytes(case.source())
    build_result = await build(work, cold=True)
    need(
        set(EXPECTED_UNITS + ["gravity_runtime"]) <= set(build_result["rebuilt"]),
        "Missing cold build units",
    )
    folder, bindings = await package(work, uuid.uuid4().hex)
    try:
        ordinary = await one_shot(work, folder, trace(case.actual))
        need(ordinary["wasm_sha256"] == bindings["binary"], "Ordinary path used a different artifact")
    finally:
        shutil.rmtree(folder)
    incremental = sorted(
        {
            p.name.split("-")[0]
            for p in (work / "target/wasm32-unknown-unknown/debug/incremental").glob("gravity_*")
        }
    )
    need(
        "gravity_timers" in incremental and "gravity_worker" in incremental,
        "The development build lacks incremental state",
    )
    result = dict(
        incremental=incremental,
        cargo=build_result,
        bindgen=bindings,
        ordinary=ordinary,
        index=case.index,
        source=case.revision(),
        ms=millis(start),
    )
    result["identical"] = await build(work)
    need(not result["identical"]["rebuilt"], "A no-change build recompiled code")
    return result


async def consumer(work, response):
    source = HERE / "legacy.mjs"
    shutil.copyfile(source, work / "legacy.test.mjs")
    payload = dict(requested=BASE, observed=response["actual"]["rows"][0])
    (work / "legacy-result.json").write_bytes(encode(payload))
    stats, stdout, _ = await command(["node", "--test", "--test-reporter=tap", "legacy.test.mjs"], work)
    label = "legacy consumer assumes zero actuator latency"
    need(b"# tests 1" in stdout and label.encode() in stdout, "Legacy test did not run")
    stats.update(test=label, assertion=b"ERR_ASSERTION" in stdout)
    return stats


async def controls(work, run, graph):
    # This is outside the warm timing distribution. Exercise actual Cargo,
    # the ordinary framework's strict deserializer and a downstream contract.
    result = {}
    delayed = edit(4)

    async def check(name, case=delayed, **opts):
        row = await run(0, case, control=name, **opts)
        need(row["correct"], "Bad control " + name)
        result[name] = row
        return row

    passed = await check("new-rule")
    need(passed["reply"]["valid"], "The new local contract failed")
    result["downstream_failure"] = await consumer(work, passed["reply"])
    need(
        result["downstream_failure"]["exit"] != 0 and result["downstream_failure"]["assertion"],
        "The legacy test did not catch the changed rule",
    )
    original = Edit(0, "pass", 0, 0)
    restored = await check("old-rule", original)
    result["downstream_restore"] = await consumer(work, restored["reply"])
    need(result["downstream_restore"]["exit"] == 0, "The old contract did not recover")

    invalid = ORIGINAL.replace(SOURCE, TEMPLATE % (b"add", b'"wrong type"'))
    (work / TIMER).write_bytes(invalid)
    result["compile_failure"] = await build(work, reject="E0308")
    await check("compile-repair")
    path = work / WORKER
    path.rename(path.with_suffix(".missing"))
    try:
        result["missing_source"] = await build(work, reject="lib.rs")
    finally:
        path.with_suffix(".missing").rename(path)
    await check("rename-repair")
    raw = dict(BASE)
    del raw["cut_us"]
    await check("wire-schema", scenario=raw)
    await check("wire-repair")

    path = work / RUNTIME
    before = path.read_bytes()
    need(before.count(b"cut.schema != 1") == 1, "Checkpoint schema changed")
    path.write_bytes(before.replace(b"cut.schema != 1", b"cut.schema != 2"))
    try:
        failure = await check("checkpoint-schema")
        need("gravity_runtime" in failure["cargo"]["rebuilt"], "Changed runtime was reused")
    finally:
        path.write_bytes(before)
    fixed = await check("checkpoint-repair")
    need(
        failure["source"] == fixed["source"] and failure["revision"] != fixed["revision"],
        "Transitive revision went unnoticed",
    )
    switched = await check("feature-switch", feature="serde_json/raw_value")
    need(
        switched["cargo"]["graph"] != graph and "serde_json" in switched["cargo"]["rebuilt"],
        "Feature switch didn't reach Cargo",
    )
    reset = await check("feature-restore")
    need(reset["cargo"]["graph"] == graph, "Original dependency graph was not restored")
    return result


async def cell(
    record, tree, seed, width, factor, reverse, count, *, restart=False, checks=False, case=None
):
    start = perf_counter()
    code = "restart" if restart else f"{width}w-{factor}x"
    out = {
        "code": code,
        "width": width,
        "factor": factor,
        "reverse": reverse,
        "start": mark(),
        "lanes": [],
    }
    base = tree / code
    base.mkdir()
    record.emit("setup", cell=code, workers=width, factor=factor)
    works = [base / f"lane-{i}" for i in range(width)]
    plans = []
    for i, work in enumerate(works):
        if restart:
            # All copies and the entire disposable Cargo target are gone.
            # Keep only the exact Rust sources captured at the beginning.
            shutil.rmtree(seed / "target")
            seed.rename(work)
            out["cold"] = await cold(work, edit(5))
            provision = {"command": "fresh source with empty target", "ms": out["cold"]["ms"]}
        else:
            provision = clone(seed, work)
        population = volume(work, factor)
        out["lanes"].append(dict(lane=i, clone=provision, volume=population))
        if case:
            plans.append([edit(case)])
        elif restart:
            plans.append([edit(n) for n in (6, 5, 4, 3, 2, 1)])
        else:
            plans.append(ordered(count, i, reverse))

    async with Browser(base, width) as host:
        out["browser"] = host.ready
        graph = record.header["cold"]["cargo"]["graph"]
        identity = identifier(record.header, host.ready)
        out["identity"] = identity

        async def run(i, step, **opts):
            need(available() > record.header["reserve_bytes"], "Low free space, stopping before save")
            return await trial(
                works[i],
                i,
                step,
                host,
                identity,
                cell=code,
                origin=record.start,
                graph=graph,
                emit=record.emit,
                **opts,
            )

        # Only controller saves are synchronized. Different Cargo targets,
        # workers and loopback listeners remain independent during each edit.
        warm = await gather(
            *(run(i, Edit(0, "pass", 70 + i, 70 + i), control="warm") for i in range(width))
        )
        for lane, row in zip(out["lanes"], warm):
            need(row["correct"] and row["cargo"]["graph"] == graph, "Warm worker mismatch")
            lane["warmup"] = row
        out.update(setup_ms=millis(start), before=mark())
        timed = perf_counter()
        measured = []
        for wave, steps in enumerate(zip(*plans, strict=True)):
            with guard(works):
                answers = await gather(*(run(i, step) for i, step in enumerate(steps)))
            if width > 1:
                need(
                    max(r["start_ms"] for r in answers)
                    < min(r["start_ms"] + r["total_ms"] for r in answers),
                    "Independent edits did not overlap",
                )
            for row in answers:
                row["wave"] = wave
                measured.append(row)
                record.save(row)
        out.update(measured_ms=millis(timed), after=mark(), summary=summarize(measured))
        for lane in out["lanes"]:
            group = [r for r in measured if r["lane"] == lane["lane"]]
            lane["summary"] = summarize(group)
            need(
                len({r["bindgen"]["binary"] for r in group}) == len(group),
                "Repeated executable after a distinct edit",
            )
        record.emit("cell", cell=code, summary=out["summary"])
        if not restart and not case:
            held = await gather(
                *(run(i, Edit(0, "pass", 61, 61), control="cancel", hold=True) for i in range(width))
            )
            fresh = await gather(
                *(
                    run(i, Edit(0, "pass", 62, 62), control="supersede", release=True)
                    for i in range(width)
                )
            )
            for lane, old, new in zip(out["lanes"], held, fresh):
                stale = new["reply"]["rejected"]
                need(
                    old["correct"]
                    and new["correct"]
                    and stale["tag"] == old["reply"]["ready"]
                    and stale["actual"] == trace(61),
                    "Cancelled response was not identified",
                )
                lane.update(cancel=old, supersede=new)
        if checks:
            record.emit("faults", cell=code)
            record.header["controls"] = await controls(works[0], run, graph)
    out["elapsed_ms"] = millis(start)
    shutil.rmtree(base)
    return out


def assess(header, rows):
    problems = []
    cells = {(c["width"], c["factor"]): c for c in header["cells"]}
    for (width, factor), cell in cells.items():
        result = cell["summary"]
        p95 = result["total_ms"]["p95"]
        if p95 > BUDGET_MS:
            problems.append(f"{cell['code']} exceeded {BUDGET_MS} ms p95")
        if result["wrong_answers"]:
            problems.append(f"{cell['code']} had an unexpected verdict or rebuild")
        if factor and (width, 0) in cells:
            limit = cells[width, 0]["summary"]["total_ms"]["p95"] * 1.25 + 50
            cell["growth_limit_ms"] = round(limit, 4)
            if p95 > limit:
                problems.append(f"{cell['code']} exceeded growth target")
    if "restart" in header:
        fresh = [r for r in rows if r["cell"] == "restart"]
        baseline = {r["source"]: r for r in rows if r["cell"] != "restart"}
        for trial in fresh:
            old = baseline[trial["source"]]
            if not (
                trial["correct"]
                and old["correct"]
                and trial["revision"] == old["revision"]
                and trial["reply"]["actual"] == old["reply"]["actual"]
                and trial["reply"]["valid"] == old["reply"]["valid"]
            ):
                problems.append("Uncached restart mismatch")
        header["restart"]["comparisons"] = len(fresh)
    return problems


async def execute(args):
    LOCAL.mkdir(parents=True, exist_ok=True)
    sys.addaudithook(check_read)
    selected = [
        (w, f)
        for w, f in CELLS
        if (args.workers is None or w == args.workers) and (args.factor is None or args.factor == f)
    ]
    if args.preview or args.case:
        selected = [(1, 0)]
    mode = (
        "preview"
        if args.preview
        else ("case" if args.case else ("matrix" if len(selected) == 6 else "subset"))
    )
    count = 6 if args.preview else (1 if args.case else 50)
    reserve = args.reserve_mib * MIB
    # APFS can clone the fixed 200 MiB target. Fall back to reserving room
    # for four complete copies on systems without this capability.
    extra = 450 if platform.system() == "Darwin" or mode in ("preview", "case") else 1152
    need(available() > reserve + extra * MIB, f"Need {args.reserve_mib+extra} MiB free for this run")
    source = source_identity()
    base = (
        (ROOT / "evidence/iteration/wasm" if mode == "matrix" else LOCAL) if not args.out else args.out
    )
    base.mkdir(parents=True, exist_ok=True)
    output = Path(tempfile.mkdtemp(dir=base, prefix="wasm-" + mode + "-" + source["sha256"][:12] + "-"))
    config = dict(
        build=CARGO,
        bindgen=["wasm-bindgen", *BINDGEN],
        debug=0,
        incremental=True,
        default_features=True,
        jobs=1,
        nice=12,
        rayon=1,
        request=BASE,
        reference="tools/timer.mjs",
        budget_ms=BUDGET_MS,
    )
    record = Recording(
        output,
        dict(
            source=source,
            mode=mode,
            config=config,
            edits_per_lane=count,
            requested_case=args.case,
            reserve_bytes=reserve,
        ),
    )
    report = record.header
    try:
        tools = perf_counter()
        report["machine"] = versions()
        report["version_ms"] = millis(tools)
        with tempfile.TemporaryDirectory(dir=LOCAL, prefix="wasm-build-") as tmp:
            tree = Path(tmp)
            seed = tree / "seed"
            start = perf_counter()
            report["workspace"] = workspace(seed, source["inputs"])
            report["workspace"]["ms"] = millis(start)
            record.emit("cold", inputs=report["workspace"])
            report["cold"] = await cold(seed, Edit(0, "pass", 0, 0))
            report["cold"]["after"] = mark()
            record.emit(
                "built", ms=report["cold"]["ms"], wasm_bytes=report["cold"]["bindgen"]["wasm_bytes"]
            )
            restart = mode == "matrix" or args.restart
            for i, (width, factor) in enumerate(selected):
                current = await cell(
                    record,
                    tree,
                    seed,
                    width,
                    factor,
                    bool(i % 2),
                    count,
                    case=args.case,
                    checks=not restart and i == len(selected) - 1 and not args.case,
                )
                report["cells"].append(current)
                record.emit("released", cell=current["code"], free_bytes=available())
            if restart:
                report["restart"] = await cell(
                    record, tree, seed, 1, 0, True, 6, restart=True, checks=True
                )
            report["problems"] = assess(report, record.rows)
            if source_identity() != source:
                report["problems"].append("Measured source is no longer current")
            report["passed"] = not report["problems"]
            if args.case:
                report["single_verdict"] = record.rows[0]["reply"]["valid"]
    except BaseException as exc:
        report["error"] = sanitized(exc)
        record.emit("error", message=report["error"])
        raise
    finally:
        record.finish()
    return report["passed"] and report.get("single_verdict", True)
