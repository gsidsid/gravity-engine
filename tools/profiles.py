"""Rebuild selected roots and inspect resolved edges, without relying on declarations alone."""

import json, subprocess, math
from commands import read, parsed, call, revision, ROOT, KIT, WORKER, TARGET_DIR
from time import perf_counter

start = perf_counter()
roots = [
    "crates",
    "apps/lab",
    "apps/host",
    "apps/worker",
    "architecture/compositions.json",
    "tools/profiles.py",
]
rev = revision(roots)


def check(ok, msg):
    if not ok:
        raise ValueError(msg)


reports = {}
for profile in read("architecture/compositions.json")["profiles"]:
    name = profile["id"]
    package, features = {
        "timers": ("timers", None),
        "trajectory-viewer": ("worker", "trajectory"),
        "mechanism": ("lab", "mechanism"),
        "coupled-field": ("lab", "coupled-field"),
        "shared-apparatus": ("host", None),
        "integrated": ("lab", "integrated"),
    }[name]
    selection = ["--locked", "-p", "gravity-" + package, "--no-default-features"]
    if features:
        selection += ["--features", features]
    before = perf_counter()
    tree = subprocess.check_output(
        [
            "cargo",
            "tree",
            *selection,
            "--edges",
            "normal",
            "--prefix",
            "none",
            "--format",
            "{p}",
        ],
        text=True,
    )
    names = {row.split()[0] for row in tree.splitlines()}
    forbidden = set()
    for cap in profile["exclude"]:
        forbidden |= {"gravity-" + cap}
        forbidden |= {
            "store": {"sqlx"},
            "authority": {"gravity-host", "axum"},
            "contact": {"rapier3d-f64"},
            "wire": {"prost"},
            "spatial": {"nalgebra"},
            "browser": {"gravity-worker"},
        }.get(cap, set())
    check(not names & forbidden, f"{name} brought in {names&forbidden}")
    call("cargo", "build", *selection)
    if package == "lab":
        result = parsed([TARGET_DIR / "debug/gravity-lab"])
        check(
            result["profile"] == name
            and result["stage"]["restored"]
            and result["assembly"]["groups_after_split"] == 2,
            name,
        )
        if name != "mechanism":
            check(result["field"]["core_k"] > 300, name)
        if name == "integrated":
            check(result["observations"]["samples"] == 20, name)
    elif package == "timers":
        result = parsed([*KIT, TARGET_DIR / "debug/gravity-timers"])
    elif package == "worker":
        call("tools/wasm.sh", "trajectory", ".local/viewer")
        import os

        fixture = read("apps/web/content/orbit.json")
        data = {**fixture["plan"], "at_us": fixture["at_us"], "samples": 32}
        frame = parsed(
            [*WORKER, "orbit"],
            data,
            env=dict(os.environ, GRAVITY_PKG=str(ROOT / ".local/viewer")),
        )
        native = parsed([TARGET_DIR / "debug/gravity-view"], data)
        check(len(frame["path_m"]) == 33 and frame["radius_m"] > 6371000, name)
        error = max(
            math.dist(p, q)
            for p, q in zip(frame.pop("path_m"), native["path_m"], strict=True)
        )
        check(
            error < 1e-3
            and math.dist(native["velocity_m_s"], frame["velocity_m_s"]) < 1e-6,
            "native/worker disagreement",
        )
        frame["max_path_delta_m"] = error
        result = frame
    else:
        result = {"build": "native", "interaction": "./gravity test-integration"}
    reports[name] = dict(
        packages=sorted(n for n in names if n.startswith("gravity-")),
        excluded=sorted(forbidden),
        elapsed_ms=1000 * (perf_counter() - before),
        result=result,
    )
check(rev == revision(roots), "superseded")
print(
    json.dumps(
        dict(
            revision=rev,
            profiles=reports,
            elapsed_ms=1000 * (perf_counter() - start),
            scope="native and worker capability checks; UI and SQL tested separately",
        ),
        indent=2,
    )
)
