"""Scoped edit benchmarks. No writes to the working tree or its build cache."""

import json, math, os, resource, shutil, subprocess as sp, sys, tempfile, time
from pathlib import Path
from commands import revision, TIMER, read, ROOT, TARGET_DIR


def ms():
    return time.perf_counter_ns() / 1e6


def stats(samples, goal):
    ordered = sorted(samples)
    return dict(
        n=len(samples),
        p50=ordered[math.ceil(0.5 * len(samples)) - 1],
        p95=ordered[math.ceil(0.95 * len(samples)) - 1],
        p99=ordered[math.ceil(0.99 * len(samples)) - 1],
        maximum=ordered[-1],
        goal_ms=goal,
        misses=sum(t > goal for t in samples),
        trials_ms=samples,
    )


def process(cmd, data=None, cwd=ROOT, good=True, env=None):
    if cmd[0] == "cargo" and cwd != ROOT:
        env = dict(env or os.environ, CARGO_TARGET_DIR=str(cwd / "target"))
    p = sp.run(
        cmd, input=data, cwd=cwd, env=env, timeout=150, text=True, capture_output=True
    )
    if (p.returncode == 0) != good:
        raise RuntimeError((cmd, p.stdout[-1200:], p.stderr[-1200:]))
    return p.stdout


def scalar(i, folder, ten=False):
    trial = dict(pair[0], loss_units=3000 + 10 * i, id=f"sample-{i}")
    start = ms()
    raw = json.dumps([trial] * (10 if ten else 1))
    definition = folder / "edited.json"
    definition.write_text(raw)
    frames = json.loads(process([binary], definition.read_text(), cwd=folder))
    assert len(frames) == (10 if ten else 1)
    for row in frames:
        assert (
            row["id"] == trial["id"]
            and row["events"][-1] == [str(20700 - i), "interrupt"]
            and row["remaining_units"] == 0
        )
    return ms() - start


def padding(root, factor):
    start = ms()
    pad = root / "unrelated"
    pad.mkdir(exist_ok=True)
    for key, n in [
        ("definitions", 10000),
        ("assets", 1000),
        ("groups", 100),
        ("dormant", 5000),
    ]:
        (pad / (key + ".json")).write_text(
            json.dumps(
                [dict(id=i, path=f"{key}/{i}", version=1) for i in range(n * factor)]
            )
        )
    return dict(
        setup_ms=ms() - start, bytes=sum(p.stat().st_size for p in pad.iterdir())
    )


def edit_loop(copy, worker=False):
    # The scratch package is a copy of the real dependency closure including Cargo.lock.
    # Inject a previously unknown probe and exercise the public input validation path.
    src = copy / "crates/timers/src/lib.rs"
    original = src.read_text()
    path = copy / "crates/timers/tests/added.rs"
    code = """use gravity_timers::Request;
    #[test] fn new_bound(){
        let mut r:Request=serde_json::from_str(r#"%s"#).unwrap();
        r.initial_units=10000;
        assert_eq!(r.run().is_ok(),true,"changed validation boundary");
    }""" % json.dumps(
        pair[0]
    )
    path.write_text(code)
    cmd = [
        "cargo",
        "test",
        "--locked",
        "-p",
        "gravity-timers",
        "--test",
        "added",
        "new_bound",
    ]
    start = ms()
    process(cmd, cwd=copy)
    result["test_cold_ms"] = ms() - start
    needle = "if self.id.is_empty()"
    assert needle in original
    times = []
    for i in range(50):
        expect = i % 5 != 1
        limit = 10000 + i if expect else 9999 - i
        start = ms()
        src.write_text(
            original.replace(
                needle, f"if self.initial_units > {limit} || self.id.is_empty()"
            )
        )
        output = process(cmd, cwd=copy, good=expect)
        assert (
            "test new_bound ... ok" if expect else "changed validation boundary"
        ) in output
        times.append(ms() - start)
    result["rust_function"] = stats(times, 3000)
    if worker:
        result["worker_edit_ms"] = []
        for i in range(51):
            limit = 10000 + i * 10
            start = ms()
            src.write_text(
                original.replace(
                    needle, f"if self.initial_units > {limit} || self.id.is_empty()"
                )
            )
            env = dict(os.environ, GRAVITY_PKG=str(copy / "pkg"))
            process(
                [
                    "cargo",
                    "build",
                    "--locked",
                    "-p",
                    "gravity-worker",
                    "--target",
                    "wasm32-unknown-unknown",
                ],
                cwd=copy,
            )
            build = ms()
            local = next(
                Path(".local").glob("wasm-bindgen-0.2.105-*/wasm-bindgen"), None
            )
            process(
                [
                    local.resolve() if local else "wasm-bindgen",
                    "--target",
                    "web",
                    "--out-name",
                    "gravity",
                    "--out-dir",
                    "pkg",
                    "target/wasm32-unknown-unknown/debug/gravity_worker.wasm",
                ],
                cwd=copy,
            )
            bind = ms()
            row = dict(pair[0], initial_units=limit)
            output = json.loads(
                process(
                    ["node", "apps/web/scripts/worker.mjs", "timer"],
                    json.dumps([row]),
                    env=env,
                )
            )
            assert output[0]["events"][-1] == [str(19500 + limit // 10), "interrupt"]
            result["worker_edit_ms"].append(
                dict(
                    build=build - start,
                    bind=bind - build,
                    browser=ms() - bind,
                    total=ms() - start,
                )
            )
        result["worker"] = stats(
            [s["total"] for s in result["worker_edit_ms"][1:]], 8000
        )
    src.write_text(original)


if __name__ == "__main__":
    edit = sys.argv[1] == "bench-edit"
    closure = (
        TIMER
        + ["architecture/edits.json", "tools/bench.py"]
        + (["apps/worker", "apps/web/scripts/worker.mjs"] if edit else [])
    )
    ref = revision(closure)
    pair = read("architecture/edits.json")
    process(
        [
            "cargo",
            "build",
            "--locked",
            "-p",
            "gravity-timers",
            "--bin",
            "gravity-timers",
        ]
    )
    binary = TARGET_DIR / "debug/gravity-timers"
    result = dict(
        revision=ref,
        rust=process(["rustc", "--version"]).strip(),
        command="./gravity " + sys.argv[1],
        scope="fresh native timer process, edit + readback + checks, padded index off the critical path; Rust edits run separately on an isolated copy",
    )
    Path(".local").mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=".local") as tmp:
        copy = Path(tmp).resolve()
        result["first_ms"] = scalar(0, copy)
        for scale in [0, 1, 10] if edit else [0]:
            if scale:
                result[f"pad_{scale}"] = padding(copy, scale)
            result[f"scalar_{scale}"] = stats(
                [scalar(i + 1, copy) for i in range(50)], 500
            )
            result[f"batch10_{scale}"] = stats(
                [scalar(i + 1, copy, True) for i in range(50)], 1000
            )
        if edit:
            for p in [
                "Cargo.toml",
                "Cargo.lock",
                ".cargo",
                "crates",
                "apps/host",
                "apps/lab",
                "apps/worker",
                "apps/universe",
                "examples",
            ]:
                if Path(p).is_dir():
                    shutil.copytree(
                        p,
                        copy / p,
                        ignore=shutil.ignore_patterns(
                            "node_modules", "target", ".local", "artifacts"
                        ),
                    )
                else:
                    shutil.copy(p, copy / p)
            edit_loop(copy, True)
        assert revision(closure) == ref, "superseded source"
    result["max_rss_children"] = resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss
    result["within_budget"] = all(
        v["p95"] <= v["goal_ms"]
        for v in result.values()
        if isinstance(v, dict) and "goal_ms" in v
    )
    if edit:
        result["padding_ok"] = all(
            result[f"{key}_{scale}"]["p95"] <= result[f"{key}_0"]["p95"] * 1.25 + 50
            for key in ["scalar", "batch10"]
            for scale in [1, 10]
        )
    print(json.dumps(result, indent=2))
    if not result["within_budget"] or not result.get("padding_ok", True):
        sys.exit(1)
