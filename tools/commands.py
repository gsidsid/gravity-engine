import argparse, hashlib, json, os, re, signal, subprocess, sys, time
from itertools import takewhile
from pathlib import Path
from shlex import join

START = time.perf_counter()
ROOT = Path.cwd()
TIMER = ["crates/runtime", "crates/timers"]
TARGET_DIR = Path(
    os.environ.get("CARGO_TARGET_DIR")
    or os.environ.get("CARGO_BUILD_TARGET_DIR")
    or "target"
).resolve()
RUN = str(TARGET_DIR / "debug/scenario")
KIT = ["node", "tools/kit.mjs", "verify", "--"]
WORKER = ["node", "apps/web/scripts/worker.mjs"]
FLIGHT = ["node", "examples/orbital/tools/verify.mjs", "--"]
REPRO = join(["./gravity", *sys.argv[1:]])
PROFILE = {
    "timers": "gravity-timers",
    "orbital": "gravity-experiment",
    "mechanism": "gravity-lab",
    "trajectory-viewer": "gravity-worker",
    "coupled-field": "gravity-lab",
    "shared-apparatus": "gravity-host",
    "integrated": "gravity-lab",
}

# Profiles that ship with the engine and have no file in profiles/.
ABOUT = {
    "timers": "The smallest example: exact timed use of a stock, with save, replay and sweep.",
    "orbital": "Fly, save, compare and sweep a private orbital world.",
    "mechanism": "Couple a welded assembly, contact and a resource network.",
    "trajectory-viewer": "Predict one trajectory in native code and WebAssembly.",
    "coupled-field": "Add a thermal field to the mechanism.",
    "shared-apparatus": "Share one apparatus between two clients over a local server.",
    "integrated": "Add observation and forecast to the coupled field.",
}


def elapsed():
    return round((time.perf_counter() - START) * 1000, 3)


def emit(value, code=0):
    print(json.dumps(value, separators=(",", ":"), allow_nan=False))
    if code:
        raise SystemExit(code)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def revision(roots):
    # Only walk owning packages. Include untracked sources and all resolver inputs.
    h = hashlib.sha256()
    files = [
        Path(p)
        for p in [
            "Cargo.toml",
            "Cargo.lock",
            ".cargo/config.toml",
            "gravity",
            "tools/commands.py",
        ]
    ]
    for base in roots:
        p = Path(base)
        if p.is_file():
            files.append(p)
        else:
            for parent, children, names in os.walk(p):
                children[:] = [
                    d
                    for d in children
                    if d not in {"node_modules", "dist", "pkg", "target", ".local"}
                ]
                files.extend(
                    Path(parent) / n
                    for n in names
                    if n.endswith(
                        (
                            ".rs",
                            ".py",
                            ".sh",
                            ".md",
                            ".js",
                            ".txt",
                            ".wgsl",
                            ".toml",
                            ".proto",
                            ".sql",
                            ".ts",
                            ".tsx",
                            ".css",
                            ".json",
                            ".mjs",
                            ".glb",
                        )
                    )
                )
    for p in sorted(set(files)):
        h.update(os.fsencode(p) + b"\0" + hashlib.sha256(p.read_bytes()).digest())
    for key in (
        "RUSTFLAGS",
        "RUSTC",
        "CARGO_BUILD_TARGET",
        "RUSTUP_TOOLCHAIN",
        "CARGO_ENCODED_RUSTFLAGS",
        "RUSTC_WRAPPER",
        "CARGO_PROFILE_RELEASE_OPT_LEVEL",
    ):
        h.update(os.environ.get(key, "").encode() + b"\0")
    return h.hexdigest()


def call(*args, **options):
    return subprocess.run(args, check=True, **options)


def parsed(args, data=None, **kwargs):
    result = call(
        *args,
        input=json.dumps(data) if data is not None else None,
        text=True,
        stdout=subprocess.PIPE,
        **kwargs,
    )
    return json.loads(result.stdout)


def read(name):
    if name == "-":
        raw = sys.stdin.buffer.read(4194305)
    else:
        with open(name, "rb") as f:
            raw = f.read(4194305)
    if len(raw) > 4194304:
        raise ValueError("input exceeds 4 MiB")

    def unique(items):
        obj = dict(items)
        if len(items) != len(obj):
            raise ValueError("duplicate JSON key")
        return obj

    return json.loads(raw, object_pairs_hook=unique)


def first(a, b):
    for i in range(max(len(a["events"]), len(b["events"]))):
        x, y = (r["events"][i] if i < len(r["events"]) else None for r in (a, b))
        if x != y:
            return dict(
                field="events",
                index=i,
                left=x,
                right=y,
                units="offset_us",
                rule="gravity.timers@1",
            )
    for field in ("remaining_units", "mode", "at_us"):
        if a[field] != b[field]:
            return dict(field=field, left=a[field], right=b[field], tolerance=0)
    return None


def trial(data, fields, args):
    template = read("architecture/edits.json")[0]
    template["cut_us"] = None
    if not isinstance(data, dict):
        raise ValueError("expected object")
    if "schema" not in data:
        data = dict(schema=1, profile="timers", request=data, id=data.get("id"))
    extras = set(data) - set(
        "schema id profile fixture seed backend scope edits stop observe compare request driver cancel_us".split()
    )
    if extras:
        raise ValueError(f"unknown fields {sorted(extras)}")
    if (
        data.get("schema") != 1
        or data.get("profile") != "timers"
        or data.get("backend", "native") != "native"
        or data.get("scope", "isolated-test") != "isolated-test"
    ):
        raise ValueError("expected timers@1, native, isolated-test")
    if data.get("fixture", "actuator/loss-during@1") != "actuator/loss-during@1":
        raise ValueError("unknown fixture")
    if data.get("compare") not in (None, "unmodified"):
        raise ValueError("unsupported comparison")
    req = {**data.get("request", template), "id": data["id"]}
    stop = data.get("stop", {})
    if set(stop) - {"offset_us", "max_events", "wall_ms", "event"}:
        raise ValueError("unsupported stop parameter")
    answer = dict(
        request=req,
        seed=args.seed or data.get("seed", "0"),
        at_us=args.stop or stop.get("offset_us", req["stop_us"]),
        max_events=stop.get("max_events", 64),
        wall_ms=stop.get("wall_ms", 500),
        stop_on=stop.get("event"),
        driver=args.driver or data.get("driver", "virtual"),
        cancel_us=data.get("cancel_us"),
        snapshot=args.op == "snapshot",
    )
    if answer["stop_on"] not in (
        None,
        "start",
        "finish",
        "cancel",
        "loss",
        "interrupt",
        "skip",
    ):
        raise ValueError("unsupported event")
    observations = data.get("observe", ["store.units", "actuator.mode"])
    for key in observations:
        if key not in fields or fields[key]["writable"]:
            raise ValueError(f"unknown observation {key}")
    base = (
        {**answer, "request": req.copy(), "snapshot": False}
        if data.get("compare")
        else None
    )
    mapping = {
        "/actuator/units_per_us": "units_per_us",
        "/store/initial_units": "initial_units",
        "/loss/at_us": "loss_us",
        "/loss/units": "loss_units",
    }
    for edit in data.get("edits", []):
        key = edit["path"]
        if (
            set(edit) != {"path", "value"}
            or key not in fields
            or not fields[key]["writable"]
        ):
            raise ValueError(f"{key} is not writable")
        value = edit["value"]
        if key != "/loss/at_us":
            if type(value) is not int or not (
                int(key == "/actuator/units_per_us") <= value <= 2**53 - 1
            ):
                raise ValueError(
                    f"{key} expected {fields[key]['range']} {fields[key]['units']}, got {value!r}"
                )
        elif value is not None and (
            not isinstance(value, str) or not re.fullmatch("[1-9][0-9]{0,18}", value)
        ):
            raise ValueError(
                f"{key} expected decimal microseconds or null, got {value!r}"
            )
        req[mapping[key]] = value
    return answer, base, observations


def outline():
    """One line for each profile and module, short enough to read in full."""
    from tools import catalog

    meta = catalog.metadata()

    def about(module):
        folder = ROOT / module["path"]
        for name in ("src/lib.rs", "src/main.rs"):
            source = folder / name
            lines = source.read_text().splitlines() if source.is_file() else []
            text = " ".join(
                x[3:].strip() for x in takewhile(lambda x: x.startswith("//!"), lines)
            )
            if text:
                first, *more = text.split(". ")
                # A short first sentence says too little on its own.
                while more and len(first) < 60:
                    first += ". " + more.pop(0)
                return first.rstrip(".") + "."
        # The web client is not a Rust package. Its README opens with a summary.
        text = (folder / "README.md").read_text().split("\n\n")[1]
        return " ".join(text.split())

    return emit(
        dict(
            status="ok",
            profiles={
                k: v.get("summary") or ABOUT[k]
                for k, v in catalog.profiles(meta).items()
            },
            modules={k: about(m) for k, m in catalog.module_info(meta).items()},
            next=[
                "./gravity describe --profile NAME",
                "./gravity describe --module NAME",
                "./gravity describe --all",
                "docs/README.md",
            ],
        )
    )


def scenarios(args):
    op = args.op
    from tools import catalog

    if args.against is not None and (op != "replay-diff" or args.profile != "orbital"):
        raise ValueError("--against applies only to replay-diff --profile orbital")
    if op == "describe" and not any(
        value not in (None, False) for key, value in vars(args).items() if key != "op"
    ):
        return outline()
    if op == "describe" and args.profile not in ("timers", "orbital"):
        return catalog.describe(args)
    if args.profile in catalog.names():
        return catalog.run(args)
    if args.profile == "orbital":
        from tools.experiments import run

        return run(args)
    if args.blueprint is not None:
        raise ValueError("--blueprint requires --profile orbital")
    if args.profile and args.profile != "timers":
        if op != "run-scenario" or args.profile == "shared-apparatus":
            raise ValueError(
                f"profile {args.profile} has no {op}, use ./gravity dev for shared sessions, ./gravity run-scenario for local physics, or timers for replay"
            )
        seed = args.seed or "17"
        if args.driver or args.stop or args.cut:
            raise ValueError(
                "physical probes have fixed clocks; use --profile timers for configurable boundaries"
            )
        if args.profile == "trajectory-viewer":
            src = args.input or "apps/web/content/orbit.json"
            data = read(src)
            if "plan" in data:
                data = {**data["plan"], "at_us": data["at_us"], "samples": 128}
            cmd = [
                "cargo",
                "run",
                "--locked",
                "-q",
                "-p",
                "gravity-worker",
                "--features",
                "trajectory",
                "--bin",
                "gravity-view",
            ]
        else:
            if args.input:
                raise ValueError("mechanical profiles are compiled fixtures")
            cmd = [
                "cargo",
                "run",
                "--locked",
                "-q",
                "-p",
                "gravity-lab",
                "--features",
                args.profile,
                "--",
                seed,
            ]
            data = None
        roots = ["crates", "apps/lab", "apps/host", "apps/worker"]
        rev = revision(roots)
        row = parsed(cmd, data)
        if rev != revision(roots):
            raise ValueError("superseded result")
        report = dict(
            status="ok",
            scope="isolated-test",
            profile=args.profile,
            revision=rev,
            seed=seed,
            elapsed_ms=elapsed(),
            reproduce=REPRO,
            result=row,
        )
        if args.output:
            folder = Path(args.output)
            folder.mkdir(parents=True, exist_ok=True)
            (folder / "result.json").write_text(json.dumps(report, indent=2))
        return emit(report)
    source = args.input or (
        "architecture/edits.json" if op == "sweep" else "scenarios/loss-during.json"
    )
    roots = TIMER + ["architecture/edits.json"] + ([source] if source != "-" else [])
    rev = revision(roots)
    inp = read(source)
    before = elapsed()
    call(
        "cargo", "build", "--locked", "-q", "-p", "gravity-timers", "--bin", "scenario"
    )
    compiled = elapsed()
    artifact = digest(Path(RUN).read_bytes())
    desc = parsed([RUN, "describe"])
    if op == "describe":
        return emit(
            dict(
                revision=rev,
                profiles=PROFILE,
                scenario=desc,
                example=inp,
                other_commands=["test", "capture", "test-integration", "flight", "dev"],
            )
        )
    fields = {f["path"]: f for m in desc["modules"] for f in m["fields"]}
    inputs = inp if isinstance(inp, list) else [inp]
    if not 1 <= len(inputs) <= 2048:
        raise ValueError("expected 1..2048 inputs")
    jobs = []
    selected = []
    for item in inputs:
        if op == "restore":
            obj = item["cut"] if "cut" in item else item
            job, _, obs = trial(read("architecture/edits.json")[0], fields, args)
            job.update(restore=obj, seed=obj["seed"])
            job["request"]["id"] = "restored"
            base = None
        else:
            job, base, obs = trial(item, fields, args)
        if op == "replay-diff":
            offset = args.cut or job["request"].get("cut_us") or "20499"
            if int(offset) > int(job["at_us"]):
                raise ValueError("cut after stop")
            prefix = parsed([RUN], [dict(job, at_us=offset, snapshot=True)])[0]
            if "error" in prefix:
                raise ValueError(prefix["error"])
            base = job
            job = dict(job, restore=prefix["cut"], cancel_us=None)
        if op == "snapshot" and args.cut:
            job["at_us"] = args.cut
        if base:
            jobs.append(base)
        selected.append((len(jobs), bool(base), obs))
        jobs.append(job)
    launch = elapsed()
    results = parsed([RUN], jobs, timeout=35)
    finished = elapsed()
    if rev != revision(roots) or artifact != digest(Path(RUN).read_bytes()):
        raise ValueError("superseded result, source or binary changed")
    rows = []
    failures = 0
    for i, compare, obs in selected:
        r = results[i]
        original = results[i - 1] if compare else None
        if "error" in r or (compare and "error" in original):
            error = r.get("error") or original["error"]
            failures += 1
            rows.append(
                dict(
                    status=(
                        "inconclusive"
                        if "budget" in error or "timeout" in error
                        else "invalid"
                    ),
                    input=jobs[i],
                    error=error,
                )
            )
            continue
        row = r["result"]
        metrics = {"store.units": row["remaining_units"], "actuator.mode": row["mode"]}
        r.update(
            status="ok",
            measurements={
                key: {"value": metrics[key], "units": fields[key]["units"]}
                for key in obs
            },
        )
        if compare or (op == "sweep" and rows and "result" in rows[0]):
            left = original if compare else rows[0]
            r["first_difference"] = first(left["result"], row)
            if op == "replay-diff" and (
                r["first_difference"] or r["facts"] != left["facts"]
            ):
                r["status"] = "divergent"
                failures += 1
        rows.append(r)
    report = dict(
        status="failed" if failures else "ok",
        scope="isolated-test",
        backend="native",
        revision=rev,
        artifact=artifact,
        request=digest(json.dumps(inp, sort_keys=True).encode()),
        reproduce=REPRO,
        count=len(rows),
        failures=failures,
        results=rows,
        warnings=[],
        timing_ms=dict(
            selection=before,
            cargo=compiled - before,
            setup=launch - compiled,
            execution=finished - launch,
            report=elapsed() - finished,
            total=elapsed(),
        ),
    )
    if args.output:
        out = Path(args.output)
        out.mkdir(parents=True, exist_ok=True)
        (out / "result.json").write_text(json.dumps(report, indent=2))
        if op == "snapshot" and not failures:
            if len(rows) != 1:
                raise ValueError("snapshot output expects one trial")
            (out / "cut.json").write_text(json.dumps(rows[0]["cut"], indent=2))
    emit(report, 1 if failures else 0)


def deps():
    for folder in ["apps/host", "apps/web"]:
        if not Path(folder, "node_modules").is_dir():
            call("npm", "ci", "--prefix", folder, "--no-audit", "--no-fund")


def flight():
    deps()
    call(
        "cargo",
        "build",
        "--locked",
        "-p",
        "gravity-dynamics",
        "--features",
        "flight",
        "--bin",
        "gravity-flight",
    )
    call(*FLIGHT, str(TARGET_DIR / "debug/gravity-flight"))
    call("tools/wasm.sh", "flight", ".local/flight")
    call(
        *FLIGHT,
        *WORKER,
        "flight",
        env=dict(os.environ, GRAVITY_PKG=str(ROOT / ".local/flight")),
    )


def dev(args):
    deps()
    call("cargo", "build", "--locked", "-p", "gravity-host")
    call("tools/wasm.sh")
    seed = args.seed or "17"
    print(
        f"Gravity local session, seed {seed}. Stop with Ctrl+C to remove the disposable database.\n"
        "http://127.0.0.1:5173/\nhttp://127.0.0.1:5173/?online=alpha\nhttp://127.0.0.1:5173/?online=beta\nws://127.0.0.1:8765/ws",
        flush=True,
    )
    processes = []
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(143))
    try:
        for cmd in (
            [
                "apps/host/disposable.sh",
                str(TARGET_DIR / "debug/gravity-host"),
                "--seed",
                seed,
            ],
            [
                "./node_modules/.bin/vite",
                "--host",
                "127.0.0.1",
                "--port",
                "5173",
                "--strictPort",
            ],
        ):
            processes.append(
                subprocess.Popen(
                    cmd,
                    start_new_session=True,
                    cwd=ROOT if not processes else ROOT / "apps/web",
                )
            )
        while all(p.poll() is None for p in processes):
            time.sleep(0.2)
        raise RuntimeError("local process exited")
    except KeyboardInterrupt:
        pass
    finally:
        for p in processes:
            if p.poll() is None:
                p.terminate()
                p.wait(timeout=15)


def main():
    from tools import catalog, checks

    parser = argparse.ArgumentParser(
        description="Gravity Engine · local development tools"
    )
    sub = parser.add_subparsers(dest="op", required=True)
    for op in [
        "describe",
        "run-scenario",
        "sweep",
        "snapshot",
        "restore",
        "replay-diff",
    ]:
        p = sub.add_parser(op)
        p.add_argument(
            "input",
            nargs=None if op == "restore" else "?",
            help="JSON path, or - for stdin",
        )
        p.add_argument("--seed")
        selection = p.add_mutually_exclusive_group()
        selection.add_argument(
            "--profile", choices=sorted(set(PROFILE) | catalog.names())
        )
        if op == "describe":
            selection.add_argument(
                "--module",
                help="show package, path dependencies, consumers and test command",
            )
            selection.add_argument(
                "--all", action="store_true", help="every module and profile in full"
            )
        p.add_argument(
            "--blueprint", help="orbital workshop source or restricted manifest"
        )
        p.add_argument("--driver", choices=("paced", "virtual"))
        p.add_argument("--stop", help="epoch-relative microseconds")
        p.add_argument(
            "--cut", help="epoch-relative microseconds for snapshot or replay-diff"
        )
        p.add_argument(
            "--against", help="second orbital flight or saved report for replay-diff"
        )
        p.add_argument("--output", help="output directory")
    for op in ["test", "check"]:
        checks.options(sub.add_parser(op))
    from tools import desk, world, workshop, tasks, sandbox

    sandbox.register(sub)
    world.register(sub)
    desk.register(sub)
    tasks.register(sub)
    workshop.register(sub)
    p = sub.add_parser(
        "session", help="fly a private world with one JSON request per line"
    )
    p.add_argument("scenario")
    p.add_argument("--blueprint", help="orbital workshop source")
    p.add_argument("--rules", help="identity to record instead of the program hash")
    sub.add_parser("dev").add_argument("--seed")
    for op in [
        "bench",
        "bench-edit",
        "test-integration",
        "build",
        "doctor",
        "worker",
        "capture",
        "pack",
        "flight",
        "verify",
        "profiles",
    ]:
        sub.add_parser(op)
    args = parser.parse_args()
    op = args.op
    try:
        if op in ("desk", "requirements"):
            desk.run(args)
        elif op == "tasks":
            tasks.run(args, desk.Tree())
        elif op == "workshop":
            workshop.run(args)
        elif op == "sandbox":
            sandbox.run(args)
        elif op == "world":
            world.run(args)
        elif op == "session":
            command = [sys.executable, "tools/session.py", args.scenario]
            for name in ("blueprint", "rules"):
                if value := getattr(args, name):
                    command += ["--" + name, value]
            sys.exit(subprocess.run(command).returncode)
        elif op in {"test", "check"}:
            checks.run(args)
        elif op == "doctor":
            call("node", "tools/doctor.mjs")
        elif op == "dev":
            dev(args)
        elif op == "test-integration":
            deps()
            call("tools/integration.sh")
        elif op == "build":
            deps()
            call("cargo", "build", "--locked", "--workspace", "--all-features")
            call("tools/wasm.sh")
            call("npm", "run", "build", "--prefix", "apps/web")
        elif op in {"capture", "pack"}:
            deps()
            if op == "capture":
                call("tools/wasm.sh")
            call("npm", "run", op, "--prefix", "apps/web")
        elif op == "worker":
            call("tools/wasm.sh")
        elif op == "flight":
            flight()
        elif op == "verify":
            deps()
            call("cargo", "build", "--locked", "-p", "gravity-timers")
            call(*KIT, str(TARGET_DIR / "debug/gravity-timers"))
            call("tools/wasm.sh")
            call(*KIT, *WORKER, "timer")
            call(*WORKER, "probe")
            flight()
        elif op in ("bench", "bench-edit"):
            if op == "bench-edit":
                deps()
            call(sys.executable, "tools/bench.py", op)
        elif op == "profiles":
            deps()
            call(sys.executable, "tools/profiles.py")
        else:
            scenarios(args)
    except (
        ValueError,
        KeyError,
        TypeError,
        RuntimeError,
        OSError,
        subprocess.SubprocessError,
    ) as error:
        emit(
            dict(
                status="error", error=str(error), reproduce=REPRO, elapsed_ms=elapsed()
            ),
            2,
        )
