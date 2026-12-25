"""Live, durable authority benchmark. This process only targets disposable.sh."""

import argparse
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import platform
import shutil
import signal
import statistics
import subprocess as sp
import sys
import time
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SQL = """SELECT json_build_object(
 'tick',tick,'checkpoint',checkpoint,'wal', (SELECT wal_bytes::bigint FROM pg_stat_wal),
 'db', pg_database_size(current_database()), 'checkpoints', (SELECT count(*) FROM gravity.cuts WHERE state IS NOT NULL),
 'archive',pg_total_relation_size('gravity.packed'),'journal',pg_total_relation_size('gravity.history'),
 'spans',(SELECT count(*) FROM gravity.packed),
 'commands',(SELECT count(*) FROM gravity.outcomes),'events',(SELECT count(*) FROM gravity.mail),
 'deliveries',(SELECT count(*) FROM gravity.deliveries WHERE consumer='recorder'),
 'staged',(SELECT count(*) FROM gravity.history),
 'queued',(SELECT count(*) FROM gravity.mail m LEFT JOIN gravity.deliveries d USING(universe,domain,actor,seq) WHERE d.seq IS NULL),
 'connections',(SELECT count(*) FROM pg_stat_activity WHERE datname=current_database()),
 'fsync',current_setting('fsync'),'commit',current_setting('synchronous_commit'))
FROM gravity.frontier WHERE universe='load' AND domain='main'"""


def check(ok, message):
    if not ok:
        raise RuntimeError(message)


def clock():
    return dt.datetime.now(dt.timezone.utc).isoformat()


def database():
    return json.loads(
        sp.check_output(["psql", "-XAt", "-v", "ON_ERROR_STOP=1", "-c", SQL])
    )


def save(path, data):
    path.write_text(json.dumps(data, indent=2, sort_keys=True) + "\n")


def jsonlines(path):
    return [json.loads(line) for line in path.read_text().splitlines() if line.strip()]


def process_status(host, clients):
    result = {}
    for line in sp.check_output(
        ["ps", "-p", f"{host.pid},{clients.pid}", "-o", "pid=,rss=,%cpu="], text=True
    ).splitlines():
        pid, rss, cpu = line.split()
        result["host" if int(pid) == host.pid else "clients"] = {
            "rss_kib": int(rss),
            "cpu_percent": float(cpu),
        }
    return result


def quantiles(values):
    if not values:
        return None
    values = sorted(values)

    def rank(p):
        return values[(len(values) * p + 99) // 100 - 1]

    return dict(
        min=values[0],
        p50=rank(50),
        p95=rank(95),
        p99=rank(99),
        max=values[-1],
        mean=round(statistics.mean(values), 3),
    )


def digest(paths):
    h = hashlib.sha256()
    for path in sorted(paths):
        h.update(path.relative_to(ROOT).as_posix().encode() + b"\0")
        h.update(hashlib.sha256(path.read_bytes()).digest())
    return h.hexdigest()


def build(where, repeat):
    if repeat:
        prov = json.loads((repeat / "provenance.json").read_text())
        for name in ["gravity-universe", "gravity-load"]:
            binary = repeat / name
            check(
                hashlib.sha256(binary.read_bytes()).hexdigest()
                == prov["binaries"][name],
                "pinned build changed",
            )
            shutil.copy2(binary, where / name)
        save(where / "provenance.json", prov)
        return prov

    meta = json.loads(
        sp.check_output(
            ["cargo", "metadata", "--locked", "--format-version=1", "--no-deps"]
        )
    )
    packages = {p["name"]: p for p in meta["packages"]}
    inputs = {
        ROOT / "Cargo.toml",
        ROOT / "Cargo.lock",
        ROOT / ".cargo/config.toml",
        ROOT / "examples/orbital/contracts/flight.v1.proto",
    }
    pending = ["gravity-universe"]
    seen = set()
    while pending:
        name = pending.pop()
        if name in seen:
            continue
        seen.add(name)
        p = packages[name]
        pending.extend(
            d["name"]
            for d in p["dependencies"]
            if d.get("path") and d.get("kind") != "dev"
        )
        base = Path(p["manifest_path"]).parent
        inputs.update(
            path
            for path in base.rglob("*")
            if path.is_file()
            and path.suffix in (".rs", ".toml", ".sql", ".proto")
            and path.relative_to(base).parts[0] not in ("tests", "examples", "benches")
        )
    source = digest(inputs)
    # Preserve the exact local Rust build and embedded SQL, independent of later
    # workspace changes. Exclude targets, local state and credentials.
    archive = where / "source.zip"
    with zipfile.ZipFile(archive, "x", compression=zipfile.ZIP_DEFLATED) as z:
        extras = {ROOT / "tools/load.py", ROOT / "apps/host/disposable.sh"}
        for base in (
            ROOT / "crates",
            *(ROOT / "apps" / app for app in ("host", "worker", "universe", "lab")),
        ):
            for path in base.rglob("*"):
                if (
                    path.is_file()
                    and not path.is_symlink()
                    and not (
                        {"node_modules", "target", "dist", "pkg"} & set(path.parts)
                    )
                    and path.suffix in {".rs", ".proto", ".toml", ".sql"}
                ):
                    extras.add(path)
        for path in sorted(inputs | extras):
            z.write(path, path.relative_to(ROOT))
    with zipfile.ZipFile(archive) as frozen:
        check(
            all(
                frozen.read(str(p.relative_to(ROOT))) == p.read_bytes() for p in inputs
            ),
            "source changed during freeze",
        )
    sp.run(
        [
            "cargo",
            "build",
            "--locked",
            "--release",
            "-p",
            "gravity-universe",
            "--bins",
            "--features",
            "physical",
        ],
        check=True,
    )
    check(source == digest(inputs), "source changed during build")
    prov = {
        "source": source,
        "source_files": len(inputs),
        "inputs": sorted(str(p.relative_to(ROOT)) for p in inputs),
        "source_archive": hashlib.sha256(archive.read_bytes()).hexdigest(),
        "compiler": sp.check_output(["rustc", "-V"], text=True).strip(),
        "os": platform.platform(),
        "cores": os.cpu_count(),
        "postgres": sp.check_output(["postgres", "-V"], text=True).strip(),
        "binaries": {},
    }
    for name in ["gravity-universe", "gravity-load"]:
        path = where / name
        shutil.copy2(Path(meta["target_directory"]) / "release" / name, path)
        prov["binaries"][name] = hashlib.sha256(path.read_bytes()).hexdigest()
    save(where / "provenance.json", prov)
    return prov


def main(a):
    os.chdir(ROOT)
    os.umask(0o077)
    socket = os.environ.get("GRAVITY_PG_DIR", "")
    check(
        socket.startswith("/tmp/gravity.")
        and os.environ.get("PGHOST") == socket
        and (Path(socket) / "data").is_dir(),
        "start via apps/host/disposable.sh",
    )
    check(
        a.seconds >= 5
        and a.warm >= 3
        and a.sample >= 1
        and (a.churn == 0 or a.churn >= 10)
        and 1 <= a.actors <= 128
        and (
            not a.block_once_ms
            or (
                a.recover_stalls
                and 600 <= a.block_once_ms <= 1300
                and a.seconds > a.sample * 2 + 2
                and not a.churn
            )
        ),
        "invalid load options",
    )
    out = a.output.resolve()
    out.mkdir(mode=0o700, parents=True, exist_ok=False)
    prov = build(out, a.repeat)
    warm = a.warm * 60
    end = warm + a.seconds * 60
    stop = end + 120
    h = [
        str(out / "gravity-universe"),
        "--world",
        "load",
        "--profile",
        a.profile,
        "--actors",
        str(a.actors),
    ]
    args = h + [
        "--port",
        "0",
        "--stop-at",
        str(stop),
        "--metrics",
        str(a.sample * 60),
        "--measure",
        str(warm),
        str(end),
    ]
    if a.recover_stalls:
        args.append("--recover-stalls")
    timings = []
    hold_us = 0
    log_pos = 0
    fault_at = None
    began = clock()
    origin = time.monotonic()
    host = clients = None
    server_file = out / "server.ndjson"
    detail = out / "clients.ndjson"

    def interrupted(*_):
        raise KeyboardInterrupt

    signal.signal(signal.SIGTERM, interrupted)
    signal.signal(signal.SIGHUP, interrupted)
    with (out / "stderr.log").open("w") as errors, server_file.open(
        "w"
    ) as metrics, detail.open("w") as pilots, (out / "memory.ndjson").open(
        "w"
    ) as sampling:
        try:
            host = sp.Popen(args, stdout=metrics, stderr=errors)
            with server_file.open() as info:
                for _ in range(200):
                    if line := info.readline():
                        ready = json.loads(line)
                        break
                    check(host.poll() is None, "startup failed")
                    time.sleep(0.05)
                else:
                    raise RuntimeError("host startup timeout")
            check(ready["tick"] == 0, "requires a fresh disposable cluster")
            pilots_cmd = [
                str(out / "gravity-load"),
                str(ready["port"]),
                "load",
                str(end),
                str(a.churn * 60),
                str(a.actors),
                a.profile,
            ]
            clients = sp.Popen(pilots_cmd, stdout=pilots, stderr=errors)
            start = time.monotonic()
            print(
                json.dumps(
                    dict(
                        start=began,
                        host=host.pid,
                        clients=clients.pid,
                        ticks=stop,
                        recover_stalls=a.recover_stalls,
                        warm=a.warm,
                        source=prov["source"],
                    )
                ),
                flush=True,
            )
            while clients.poll() is None:
                check(host.poll() is None, "writer stopped early")
                status = process_status(host, clients)
                value = database()
                free = shutil.disk_usage(out).free
                row = dict(
                    seconds=round(time.monotonic() - start, 2),
                    free=free,
                    db=value,
                    **status,
                )
                print(json.dumps(row), file=sampling, flush=True)
                timings.append(row)
                # Charge every real stall to the report. A committed hold
                # keeps simulation deadlines aligned by rebasing all clients.
                if a.recover_stalls:
                    with server_file.open("rb") as f:
                        f.seek(log_pos)
                        while raw := f.readline():
                            if not raw.endswith(b"\n"):
                                break
                            log_pos = f.tell()
                            point = json.loads(raw)
                            hold_us += point.get("hold", {}).get("wall_us", 0)
                if a.block_once_ms and fault_at is None and value["tick"] >= warm:
                    fault_at = value["tick"]
                    host.send_signal(signal.SIGSTOP)
                    try:
                        time.sleep(a.block_once_ms / 1000)
                    finally:
                        host.send_signal(signal.SIGCONT)
                check(free >= a.reserve_mib * 1024 * 1024, "preserve free disk space")
                check(
                    value["tick"]
                    >= max(0, (time.monotonic() - start - 4 - hold_us / 1e6) * 60),
                    "live authority behind real time",
                )
                try:
                    clients.wait(timeout=a.sample)
                except sp.TimeoutExpired:
                    pass
            check(clients.returncode == 0, "client failed")
            check(host.wait(timeout=15) == 0, "host failed")
            wall = time.monotonic() - origin
        finally:
            for process in [clients, host]:
                if process and process.poll() is None:
                    process.terminate()
                    try:
                        process.wait(timeout=5)
                    except sp.TimeoutExpired:
                        process.kill()
                        process.wait()
        final = database()
        view = json.loads(sp.check_output(h + ["--inspect"], stderr=errors))
        save(out / "inspect.json", view)
        print(
            json.dumps(dict(stopped=clock(), tick=final["tick"], replaying=True)),
            flush=True,
        )
        then = time.monotonic()
        verified = json.loads(sp.check_output(h + ["--verify"], stderr=errors))
        elapsed = time.monotonic() - then
    reports = jsonlines(server_file)
    stats = [r for r in reports if "simulation_us" in r]
    aggregate = next(r["aggregate"] for r in reports if "aggregate" in r)
    pilots = jsonlines(detail)
    holds = [r["hold"] for r in reports if "hold" in r]
    scheduled_s = stop / 60
    wall_held = sum(r["wall_us"] for r in holds) / 1e6
    check(
        all(
            r["world"] == "load"
            and r["domain"] == "main"
            and 500000 <= r["wall_us"] < 2000000
            for r in holds
        ),
        "invalid hold record",
    )
    check(
        abs(wall - scheduled_s - wall_held) < 4,
        "wall progress differs from recorded mapping",
    )
    if a.block_once_ms:
        check(
            fault_at is not None
            and any(fault_at < r["tick"] <= fault_at + 30 for r in holds),
            "missing hold at injected fault",
        )
        check(
            all(c.get("holds", 0) > 0 for c in pilots), "a pilot did not see the hold"
        )
    check(
        len(pilots) == a.actors
        and all(c["first_tick"] < warm and c["last_tick"] >= end for c in pilots),
        "incomplete observation window",
    )
    check(
        aggregate["simulation_us"]["n"] == a.seconds * 60
        and sum(r["simulation_us"]["n"] for r in stats) == stop,
        "missing timings",
    )
    check(
        final["tick"] == stop == verified["history"]["replayed"]
        and final["commands"] == verified["history"]["actions"]
        and view["history"]["digest"] == verified["history"]["digest"]
        and view["balance"] == verified["balance"],
        "replay disagrees",
    )
    check(
        final["events"] == final["deliveries"] == verified["history"]["events"]
        and not final["queued"]
        and final["fsync"] == final["commit"] == "on",
        "ledger or durability",
    )
    check(
        final["spans"] == stop // 1800
        and final["staged"] == stop % 1800
        and final["checkpoints"] == min(3, 1 + stop // 1800),
        "checkpoint rotation",
    )
    counters = {
        k: sum(r[k] for r in stats)
        for k in (
            "events",
            "frames",
            "keyframes",
            "sent_events",
            "event_bytes",
            "joins",
            "closed",
            "rejected",
            "omitted",
            "commands",
            "retries",
            "samples",
            "packed",
            "delivered",
            "bytes",
        )
    }
    check(
        counters["joins"] == sum(c["sessions"] for c in pilots)
        and not counters["rejected"],
        "connection or queue failure",
    )
    if not a.churn:
        check(aggregate["sessions"]["min"] == a.actors, "lost a session")
    observers = {
        k: quantiles([c[k] for c in pilots])
        for k in (
            "active_frames",
            "sessions",
            "controls",
            "observed",
            "snapshots",
            "gaps",
            "watchdogs",
            "peak_tick_gap",
            "peak_pause_us",
            "peak_join_us",
            "spent_mg",
        )
    }
    observers["down_kib_s"] = quantiles(
        [round(c["down"] * 1000 / c["elapsed_ms"] / 1024, 3) for c in pilots]
    )
    footprint = {
        p: {
            k: quantiles([v[p][k] for v in timings if p in v])
            for k in ("rss_kib", "cpu_percent")
        }
        for p in ("host", "clients")
    }
    bounded = {
        k: quantiles([r["bounded"][k] for r in stats])
        for k in stats[0].get("bounded", {})
    }
    if bounded:
        check(
            bounded["leases"]["max"] <= a.actors
            and bounded["recent_events"]["max"] <= 64 * a.actors,
            "unexpected lease or history growth",
        )
    for name in ["host", "clients"]:
        samples = [v[name]["rss_kib"] for v in timings if name in v]
        q = max(1, len(samples) // 4)
        footprint[name]["first_quarter_rss_kib"] = quantiles(samples[:q])
        footprint[name]["last_quarter_rss_kib"] = quantiles(samples[-q:])
    summary = {
        "started": began,
        "bounded": bounded,
        "finished": clock(),
        "live_wall_s": round(wall, 3),
        "pacing": {
            "expected_simulation_s": scheduled_s,
            "holds": len(holds),
            "held_s": round(wall_held, 6),
            "hold_us": quantiles([r["wall_us"] for r in holds]),
            "observer_holds": quantiles([c.get("holds", 0) for c in pilots]),
            "injected_at": fault_at,
            "wall_minus_universe_s": round(wall - scheduled_s, 6),
            "uninterrupted": not holds,
            "p99_target_met": aggregate["lag_us"]["p99"] < 100000
            and aggregate["simulation_us"]["p99"] < 12000,
        },
        "provenance": prov,
        "workload": {k: v for k, v in vars(a).items() if k not in ("output", "repeat")},
        "initial": ready["balance"],
        "aggregate": aggregate,
        "counters": counters,
        "observers": observers,
        "footprint": footprint,
        "peak_pending": max(r["max_pending"] for r in stats),
        "database": final,
        "wal_bytes_delta": final["wal"] - timings[0]["db"]["wal"],
        "verify_seconds": round(elapsed, 3),
        "replay_hz": round(stop / elapsed, 2),
        "verified": verified,
        "evidence_sha256": {
            name: hashlib.sha256((out / name).read_bytes()).hexdigest()
            for name in ["server.ndjson", "clients.ndjson", "memory.ndjson"]
        },
    }
    save(out / "summary.json", summary)
    print(
        json.dumps(
            dict(
                metrics=aggregate,
                down=observers["down_kib_s"],
                verified=verified["history"]["tick"],
                replay_hz=summary["replay_hz"],
            )
        ),
        flush=True,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "output", type=Path, help="new output directory, normally .local/load-N"
    )
    parser.add_argument(
        "--repeat", type=Path, help="reuse a trusted local build from this benchmark"
    )
    parser.add_argument("--seconds", type=int, default=1800)
    parser.add_argument("--warm", type=int, default=30)
    parser.add_argument("--sample", type=int, default=30)
    parser.add_argument(
        "--churn",
        type=int,
        default=0,
        help="reconnect period per client in seconds, staggered",
    )
    parser.add_argument("--actors", type=int, default=32)
    parser.add_argument("--profile", choices=["mixed", "physical"], default="mixed")
    parser.add_argument(
        "--recover-stalls",
        action="store_true",
        help="Allow a recorded, single-domain hold at the safety threshold.",
    )
    parser.add_argument(
        "--block-once-ms",
        type=int,
        default=0,
        help="Inject one process stop only into this benchmark's disposable writer.",
    )
    parser.add_argument("--reserve-mib", type=int, default=512)
    main(parser.parse_args())
