"""One offline Cargo build, web binding generation and dedicated browser worker."""

import asyncio
import contextlib
import json
import os
import platform
from pathlib import Path
import re
import shlex
import shutil
import signal
import subprocess
from time import perf_counter
import uuid

from .plan import (
    BASE,
    BINDGEN,
    CARGO,
    EXPECTED_UNITS,
    HERE,
    LIBRARIES,
    LINK,
    LOCAL,
    ROOT,
    TEST,
    TIMER,
    digest,
    encode,
    need,
    trace,
)


def millis(start):
    return round((perf_counter() - start) * 1000, 3)


def environment(work):
    need(work.resolve().is_relative_to(LOCAL.resolve()), "Expected private iteration workspace")
    env = os.environ.copy()
    for name in list(env):
        if name in (
            "CARGO_INCREMENTAL",
            "RUSTFLAGS",
            "CARGO_ENCODED_RUSTFLAGS",
            "RUSTC_WRAPPER",
            "RUSTC_WORKSPACE_WRAPPER",
        ) or name.startswith("CARGO_PROFILE_"):
            del env[name]
    env.update(
        CARGO_TARGET_DIR=str(work / "target"),
        CARGO_BUILD_JOBS="1",
        CARGO_NET_OFFLINE="true",
        RAYON_NUM_THREADS="1",
        CARGO_TERM_COLOR="never",
    )
    return env


def bindgen():
    tools = sorted((ROOT / ".local").glob("wasm-bindgen-0.2.105-*/wasm-bindgen"))
    return str(tools[-1]) if tools else "wasm-bindgen"


def versions():
    def read(*cmd):
        return subprocess.check_output(cmd, cwd=ROOT, text=True).strip()

    versions = {
        "rustc": read("rustc", "-vV"),
        "cargo": read("cargo", "--version"),
        "bindgen": read(bindgen(), "--version"),
        "node": read("node", "-v"),
        "platform": platform.system() + " " + platform.release(),
        "arch": platform.machine(),
        "python": platform.python_version(),
        "cpus": os.cpu_count(),
    }
    need(versions["bindgen"] == "wasm-bindgen 0.2.105", "Need wasm-bindgen 0.2.105")
    if platform.system() == "Darwin":
        versions.update(
            cpu=read("sysctl", "-n", "machdep.cpu.brand_string"),
            memory_bytes=int(read("sysctl", "-n", "hw.memsize")),
        )
    return versions


def sanitized(message):
    return str(message).replace(str(ROOT), "<project>").replace(str(Path.home()), "<home>")[:1200]


async def stop(proc):
    if proc.returncode is not None:
        return
    with contextlib.suppress(ProcessLookupError):
        os.killpg(proc.pid, signal.SIGTERM)
    try:
        await asyncio.wait_for(proc.wait(), 3)
    except TimeoutError:
        with contextlib.suppress(ProcessLookupError):
            os.killpg(proc.pid, signal.SIGKILL)
        await proc.wait()


async def command(cmd, work, *, timeout=120, raw=b"", extra=None):
    start = perf_counter()
    timer = []
    mac = platform.system() == "Darwin"
    if Path("/usr/bin/time").exists():
        timer = ["/usr/bin/time", "-l" if mac else "-v"]
    proc = await asyncio.create_subprocess_exec(
        *timer,
        "nice",
        "-n",
        "12",
        *cmd,
        cwd=work,
        env=environment(work) | {"LC_ALL": "C"} | (extra or {}),
        stdin=asyncio.subprocess.PIPE,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
        start_new_session=True,
    )
    try:
        stdout, err = await asyncio.wait_for(proc.communicate(raw), timeout)
    except BaseException:
        await stop(proc)
        raise
    stderr = err.decode(errors="replace")
    detail = {
        "ms": millis(start),
        "exit": proc.returncode,
        "stdout_bytes": len(stdout),
        "stderr_bytes": len(err),
        "rss_bytes": 0,
        "lock_reports": stderr.count("Blocking waiting for file lock"),
    }
    if mac:
        match = re.search(r"(\d+)\s+maximum resident set size", stderr)
        cpu = re.search(r"([.\d]+) user\s+([.\d]+) sys", stderr)
        if match:
            detail["rss_bytes"] = int(match[1])
        if cpu:
            detail["cpu_ms"] = round((float(cpu[1]) + float(cpu[2])) * 1000)
        for name in ("voluntary", "involuntary"):
            count = re.search(r"(\d+)\s+" + name + " context switches", stderr)
            if count:
                detail[name + "_switches"] = int(count[1])
    else:
        match = re.search(r"Maximum resident set size \(kbytes\):\s*(\d+)", stderr)
        if match:
            detail["rss_bytes"] = 1024 * int(match[1])
    return detail, stdout, stderr


async def build(work, *, cold=False, feature=None, reject=None):
    cmd = CARGO + (["--features", feature] if feature else [])
    info, raw, stderr = await command(cmd, work, timeout=600 if cold else 120)
    units = []
    built = []
    outputs = set()
    errors = []
    for line in raw.splitlines():
        msg = json.loads(line)
        if msg["reason"] == "compiler-artifact":
            target = msg["target"]
            # Workspace package IDs include the absolute private tree path.
            # Only stable names, features, versions and flags enter the graph.
            name = target["name"]
            version = msg["package_id"].rsplit("#", 1)[-1]
            units.append((name, version, target["kind"], msg["features"], msg["profile"]))
            if not msg["fresh"]:
                built.append(name)
                outputs.update(Path(f) for f in msg["filenames"])
        if msg["reason"] == "compiler-message" and msg["message"]["level"] == "error":
            diag = msg["message"]
            errors.append(
                {"code": (diag.get("code") or {}).get("code"), "message": sanitized(diag["message"])}
            )
    info.update(
        artifact_files=len(outputs),
        artifact_bytes=sum(p.stat().st_size for p in outputs if p.is_file()),
        rebuilt=sorted(built),
        units=len(units),
        fresh=len(units) - len(built),
        graph=digest(encode(sorted(units, key=encode))),
        errors=errors,
        feature=feature,
    )
    if reject is not None:
        need(
            info["exit"] != 0 and reject in (str(errors) + stderr),
            f"Expected diagnostic {reject}, got {errors} {sanitized(stderr)}",
        )
        info["rejected"] = reject
    else:
        need(info["exit"] == 0 and not errors and units, f"Cargo failed {errors} {sanitized(stderr)}")
        info["linked_bytes"] = (work / LINK).stat().st_size
    return info


async def package(work, ticket):
    dest = work / ("out-" + ticket)
    dest.mkdir()
    run, _, err = await command([bindgen(), *BINDGEN, "--out-dir", dest, work / LINK], work)
    need(run["exit"] == 0, "Binding generation failed " + sanitized(err))
    files = {
        name: (dest / name).read_bytes()
        for name in ("gravity.js", "gravity_bg.wasm", "gravity.d.ts", "gravity_bg.wasm.d.ts")
    }
    run.update(
        bytes=sum(map(len, files.values())),
        files=len(files),
        wasm_bytes=len(files["gravity_bg.wasm"]),
        js_bytes=len(files["gravity.js"]),
        binary=digest(files["gravity_bg.wasm"]),
        binding=digest(files["gravity.js"]),
        declarations=digest(files["gravity.d.ts"] + files["gravity_bg.wasm.d.ts"]),
    )
    return dest, run


class Browser:
    """One Chrome process per cell. Each lane has its own port and context."""

    def __init__(self, base, width):
        self.base = base
        self.width = width
        self.futures = {}

    async def pump(self):
        try:
            async for line in self.proc.stdout:
                result = json.loads(line)
                waiter = self.futures[result["ticket"]]
                if "error" in result:
                    waiter.set_exception(RuntimeError(result["error"]))
                else:
                    waiter.set_result(result["result"])
        finally:
            for waiter in self.futures.values():
                if not waiter.done():
                    waiter.set_exception(RuntimeError("Worker host exited before replying"))

    async def __aenter__(self):
        start = perf_counter()
        self.proc = await asyncio.create_subprocess_exec(
            "nice",
            "-n",
            "12",
            "node",
            HERE / "browser.mjs",
            self.base,
            str(self.width),
            cwd=self.base,
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
            env=environment(self.base),
            start_new_session=True,
        )
        try:
            self.ready = json.loads(await asyncio.wait_for(self.proc.stdout.readline(), 90))
            need(len(set(self.ready["ports"])) == self.width, "Missing isolated worker listener")
            self.ready["startup_ms"] = millis(start)
            self.reader = asyncio.create_task(self.pump())
            return self
        except BaseException:
            await stop(self.proc)
            raise

    async def __aexit__(self, kind, err, traceback):
        self.proc.stdin.close()
        try:
            result = await asyncio.wait_for(self.proc.wait(), 30)
            await self.reader
            need(result == 0, "Browser exited with errors")
        finally:
            await stop(self.proc)

    async def probe(self, lane, tag, ticket, raw, shift, *, hold=False, release=False):
        future = asyncio.get_running_loop().create_future()
        self.futures[ticket] = future
        try:
            self.proc.stdin.write(
                encode(
                    dict(
                        lane=lane,
                        tag=tag,
                        ticket=ticket,
                        raw=raw.decode(),
                        shift=shift,
                        hold=hold,
                        release=release,
                    )
                )
                + b"\n"
            )
            await self.proc.stdin.drain()
            return await asyncio.wait_for(future, 60)
        finally:
            self.futures.pop(ticket, None)


def selected(work):
    dep = (work / LINK.with_suffix(".d")).read_bytes()
    names = shlex.split(dep.decode().splitlines()[0])[1:]
    deps = sorted(Path(p).relative_to(work) for p in names)
    need(deps == sorted(LIBRARIES), "Unexpected compiler input or nonlocal dependency")
    files = {p: (work / p).read_bytes() for p in deps}
    return files, len(dep)


def revision(context, files, raw, feature=None):
    return digest(
        encode([context, [(str(p), digest(files[p])) for p in LIBRARIES], digest(raw), feature])
    )


async def one_shot(work, dest, expected):
    raw = encode([BASE])
    stats, answer, stderr = await command(
        ["node", ROOT / "apps/web/scripts/worker.mjs", "timer"],
        work,
        raw=raw,
        extra={"GRAVITY_PKG": str(dest)},
    )
    need(
        stats["exit"] == 0 and json.loads(answer) == expected["rows"],
        "Ordinary browser path disagrees " + sanitized(stderr),
    )
    report = next(json.loads(line) for line in stderr.splitlines() if line.startswith("{"))
    need(report["input_sha256"] == digest(raw), "Ordinary worker input changed")
    return {**stats, **report, "actual": json.loads(answer)}


async def trial(
    work,
    lane,
    edit,
    host,
    identity,
    *,
    emit,
    cell,
    origin,
    graph,
    control=None,
    feature=None,
    hold=False,
    release=False,
    scenario=None,
):
    """Write the candidate first. No prebuilt answer, binding or worker state."""
    ticket = uuid.uuid4().hex
    step = perf_counter()
    source = edit.source()
    if not control or (work / TIMER).read_bytes() != source:
        (work / TIMER).write_bytes(source)
    save = millis(step)
    cargo = await build(work, feature=feature)
    dest, bindings = await package(work, ticket)
    try:
        files, dep_bytes = selected(work)
        raw = encode([scenario or BASE])
        req = revision(identity, files, raw, feature)
        tag = {
            "revision": req,
            "input": digest(raw),
            "binary": bindings["binary"],
            "binding": bindings["binding"],
        }
        send = perf_counter()
        normal = scenario is None and control != "checkpoint-schema"
        response = await host.probe(
            lane, tag, ticket, raw, edit.shift if normal else None, hold=hold, release=release
        )
        check = perf_counter()
        returned = response["ready" if hold else "tag"]
        need(
            all(returned[k] == v for k, v in tag.items()) and returned["ticket"] == ticket,
            "Worker signed for another input",
        )
        need(
            files[TIMER] == source
            and all((work / path).read_bytes() == data for path, data in files.items()),
            "Source changed during probe",
        )
        need(
            digest((dest / "gravity_bg.wasm").read_bytes()) == tag["binary"]
            and digest((dest / "gravity.js").read_bytes()) == tag["binding"],
            "Bindings changed during probe",
        )
        if hold:
            correct = response["cancelled"] == ["cancelled"]
        elif normal:
            correct = (
                response["actual"] == trace(edit.actual)
                and response["expected"] == trace(edit.shift)
                and response["valid"] == (edit.role != "failure")
                and response["legacy"] == trace(0)
                and response["legacy_valid"] == (edit.actual == 0)
            )
        elif control == "checkpoint-schema":
            correct = response["actual"] == {
                "error": BASE["id"] + ": incompatible checkpoint, migration required"
            }
        else:
            correct = "missing field `cut_us`" in response["actual"].get("error", "")
        row = dict(
            cell=cell,
            lane=lane,
            ticket=ticket,
            index=edit.index,
            role=edit.role,
            test=TEST,
            discovered=1,
            executed=1,
            start_ms=round((step - origin) * 1000, 3),
            control=control,
            source=digest(source),
            revision=req,
            reply=response,
            cargo=cargo,
            bindgen=bindings,
            save_ms=save,
            cargo_ms=cargo["ms"],
            bindgen_ms=bindings["ms"],
            worker_ms=round((check - send) * 1000, 3),
            correct=correct,
        )
        if control is None:
            row["correct"] &= cargo["rebuilt"] == EXPECTED_UNITS and cargo["graph"] == graph
        row["verification_ms"] = millis(check)
        row["first_ms"] = millis(step)
        receipt = {
            k: row[k]
            for k in (
                "cell",
                "lane",
                "ticket",
                "index",
                "role",
                "revision",
                "correct",
                "first_ms",
                "control",
            )
        }
        receipt["valid"] = response.get("valid")
        emit("verdict", **receipt)
        # Each change has a private receipt before the caller may reuse the
        # lane. Raw observations survive removal of these temporary files.
        payload = encode(receipt)
        (dest / "receipt.json").write_bytes(payload)
        row["io"] = dict(
            source_write_bytes=len(source),
            source_read_bytes=2 * sum(map(len, files.values())),
            depinfo_read_bytes=dep_bytes,
            linked_wasm_bytes=cargo["linked_bytes"],
            bindings_written_bytes=bindings["bytes"],
            bindings_read_bytes=bindings["bytes"] + 2 * (bindings["wasm_bytes"] + bindings["js_bytes"]),
            receipt_write_bytes=len(payload),
            direct_files=10,
            cargo_artifact_files=cargo["artifact_files"],
            cargo_artifact_bytes=cargo["artifact_bytes"],
        )
    finally:
        shutil.rmtree(dest)
    row["total_ms"] = millis(step)
    return row
