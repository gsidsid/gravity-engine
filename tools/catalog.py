"""Discover typed local profiles without installing optional targets or opening a socket."""

import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import tomllib

from tools.commands import PROFILE, REPRO, call, digest, elapsed, emit, read, revision
from tools.experiments import atomic_json, closure, digest_file, metadata

FOLDER = Path("profiles")
SLUG = re.compile(r"[a-z][a-z0-9_-]{0,63}")
DEFAULTS = {
    "timers": (
        "gravity_timers::Request",
        "scenarios/loss-during.json",
        "./gravity describe --profile timers",
    ),
    "orbital": (
        "gravity_experiment::orbital::Case",
        "examples/experiment/voyage.json",
        "./gravity describe --profile orbital",
    ),
    "trajectory-viewer": (
        "trajectory plan",
        "apps/web/content/orbit.json",
        "./gravity run-scenario --profile trajectory-viewer",
    ),
    "shared-apparatus": (
        "authenticated loopback",
        "apps/host/README.md",
        "./gravity dev",
    ),
}
SERVICES = {
    "workshop": {
        "command": "./gravity workshop schema",
        "source": "crates/workshop",
        "fixture": "examples/workshop/shipyard.json",
    },
    "universe": {
        "command": "./gravity world --help",
        "source": "apps/universe",
        "profiles": ["fleet", "physical", "mixed", "workshop"],
    },
    "desk": {
        "command": "./gravity desk --open",
        "source": "tools/desk.py",
        "queries": "./gravity requirements --help",
    },
}


def names():
    return {p.stem for p in FOLDER.glob("*.toml") if SLUG.fullmatch(p.stem)}


def native(name, meta):
    path = FOLDER / (name + ".toml")
    p = tomllib.loads(path.read_text())
    required = {
        "version",
        "summary",
        "package",
        "kind",
        "target",
        "features",
        "fixture",
        "docs",
        "request",
        "report",
        "edit",
        "observe",
        "units",
        "events",
    }
    unknown = set(p) - required - {"seed", "requires"}
    if (
        unknown
        or required - set(p)
        or p["version"] != 1
        or p["kind"] not in ("bin", "example")
    ):
        raise ValueError(
            f"bad registration in {path}, check required fields {sorted(required-set(p))} or unknown {sorted(unknown)}"
        )
    package = next(
        (pkg for pkg in meta["packages"] if pkg["name"] == p["package"]), None
    )
    if not package:
        raise ValueError(f"missing package for {name}")
    target = next(
        (
            t
            for t in package["targets"]
            if t["name"] == p["target"] and p["kind"] in t["kind"]
        ),
        None,
    )
    if not target or not SLUG.fullmatch(p["target"]):
        raise ValueError(f"unknown target for {name}")
    if set(p["features"]) - set(package["features"]) or set(
        target.get("required-features", [])
    ) - set(p["features"]):
        raise ValueError(f"incorrect feature list in {path}")
    for key in ("docs", "fixture"):
        local = Path(p[key])
        if local.is_absolute() or ".." in local.parts:
            raise ValueError("profile paths are workspace-relative")
    if not Path(p["fixture"]).is_file():
        raise ValueError(f"missing fixture for {name}")
    peer = Path(package["manifest_path"]).parent.relative_to(Path.cwd())
    return dict(
        **p,
        id=name,
        descriptor=str(path),
        module=str(peer),
        operations=["describe", "run-scenario"],
        command=f"./gravity run-scenario --profile {name}",
        scope="isolated-test",
        backend="native",
        driver="virtual",
    )


def profiles(meta):
    results = {}
    for key, package in PROFILE.items():
        description, fixture, cmd = DEFAULTS.get(
            key,
            (
                "compiled fixture with seed",
                "apps/lab/src/main.rs",
                f"./gravity run-scenario --profile {key}",
            ),
        )
        results[key] = dict(
            id=key,
            package=package,
            request=description,
            fixture=fixture,
            command=cmd,
            operations=(
                [
                    "describe",
                    "run-scenario",
                    "snapshot",
                    "restore",
                    "replay-diff",
                    "sweep",
                ]
                if key in ("timers", "orbital")
                else (
                    ["describe", "dev"]
                    if key == "shared-apparatus"
                    else ["describe", "run-scenario"]
                )
            ),
        )
    for name in sorted(names()):
        if name in results:
            raise ValueError(f"ambiguous profile {name}")
        results[name] = native(name, meta)
    return results


def module_info(meta):
    from tools.coverage.coverage_sources import inventory

    modules = inventory()
    by_name = {p["name"]: p for p in meta["packages"]}
    for key, m in modules.items():
        cargo = by_name.get(m["package"])
        m["dependents"] = sorted(
            k for k, other in modules.items() if key in other["deps"]
        )
        m["affected"] = sorted(
            k for k, other in modules.items() if key in other["closure"]
        )
        if cargo:
            m.update(
                version=cargo["version"],
                features=cargo["features"],
                targets=[
                    dict(
                        name=t["name"],
                        kind=t["kind"],
                        features=t.get("required-features", []),
                        entry=str(Path(t["src_path"]).relative_to(Path.cwd())),
                    )
                    for t in cargo["targets"]
                ],
                check=f'./gravity check -p {m["package"]}',
            )
    return modules


def describe(args):
    meta = metadata()
    if any(
        getattr(args, x, None) is not None
        for x in ("input", "stop", "cut", "seed", "driver", "blueprint")
    ):
        raise ValueError("describe accepts a profile or module and optional output")
    modules = module_info(meta)
    regs = profiles(meta)
    if args.module:
        key = args.module.removeprefix("gravity-")
        if key not in modules:
            raise ValueError(f"unknown module {args.module}")
        modules = {key: modules[key]}
        regs = {
            k: v for k, v in regs.items() if v["package"] == modules[key]["package"]
        }
    if args.profile:
        p = regs[args.profile]
        if p["fixture"].endswith(".json"):
            p["example"] = read(p["fixture"])
        regs = {args.profile: p}
        modules = {k: m for k, m in modules.items() if m["package"] == p["package"]}
    report = dict(
        status="ok",
        format=1,
        profiles={k: v["package"] for k, v in regs.items()},
        registrations=regs,
        modules=modules,
        services=SERVICES,
        support={
            "native": "Cargo",
            "browser": "apps/worker, apps/host/sdk, apps/web",
            "durable": "PostgreSQL through store",
            "features": "Inspect the selected package before enabling an optional capability.",
        },
        revision=digest(json.dumps([modules, regs], sort_keys=True).encode()),
        elapsed_ms=elapsed(),
    )
    if args.output:
        atomic_json(Path(args.output) / "result.json", report)
    return emit(report)


def run(args):
    if args.op != "run-scenario":
        raise ValueError(
            f"profile {args.profile} has no {args.op}. It provides run-scenario and describe. "
            "The timers and orbital profiles provide the rest"
        )
    if (
        args.blueprint
        or args.stop is not None
        or args.cut is not None
        or args.driver == "paced"
    ):
        raise ValueError("this model advances on the fixture's virtual schedule")
    meta = metadata()
    p = native(args.profile, meta)
    src = args.input or p["fixture"]
    deps = [
        *closure(meta, p["package"]),
        "tools/catalog.py",
        "tools/experiments.py",
        p["descriptor"],
        str(Path(p["fixture"]).parent),
    ]
    for pkg in meta["packages"]:
        folder = Path(pkg["manifest_path"]).parent.relative_to(Path.cwd())
        if folder not in deps:
            continue
        for target in pkg["targets"]:
            entry = Path(target["src_path"]).relative_to(Path.cwd())
            if entry.parts[0] == "examples":
                deps.append(str(entry.parent))
    if src != "-":
        deps.append(src)
    rev = revision(deps)
    data = read(src)
    if not isinstance(data, dict):
        raise ValueError("a local profile expects one object")
    if args.seed is not None:
        if (
            "seed" not in p
            or not re.fullmatch(r"0|[1-9][0-9]{0,9}", args.seed)
            or int(args.seed) > 2**32 - 1
        ):
            raise ValueError(
                "seed override requires a seedable profile and unsigned 32-bit integer"
            )
        data[p["seed"]] = int(args.seed)
    raw = json.dumps(
        data, separators=(",", ":"), ensure_ascii=False, allow_nan=False
    ).encode()
    if len(raw) > 4 * 1024 * 1024:
        raise ValueError("scenario too large")
    cmd = [
        "cargo",
        "build",
        "--release",
        "--locked",
        "--quiet",
        "-p",
        p["package"],
        "--" + p["kind"],
        p["target"],
    ]
    if p["features"]:
        cmd += ["--features", ",".join(p["features"])]
    before = elapsed()
    call(*cmd)
    compiled = elapsed()
    directory = Path(meta["target_directory"]) / "release"
    if p["kind"] == "example":
        directory = directory / "examples"
    binary = directory / p["target"]
    artifact = digest_file(binary)
    # The only allowed executable is the resolved Cargo target. Input JSON
    # travels as a private file, including when the operator supplies stdin.
    with tempfile.TemporaryDirectory(prefix="gravity-case-") as td:
        path = Path(td) / "input.json"
        path.write_bytes(raw)
        result = subprocess.run(
            [binary, path], stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=180
        )
    finished = elapsed()
    stale = rev != revision(deps) or artifact != digest_file(binary)
    report = dict(
        profile=p["id"],
        version=p["version"],
        scope="isolated-test",
        backend="native",
        driver="virtual",
        revision=rev,
        artifact=artifact,
        request=digest(raw),
        reproduce=REPRO,
        units=p["units"],
        timing_ms=dict(
            selection=before,
            cargo=round(compiled - before, 3),
            execution=round(finished - compiled, 3),
            total=elapsed(),
        ),
    )
    if stale:
        report.update(status="superseded", error="source or binary changed", input=data)
    elif result.returncode != 0:
        report.update(
            status="invalid",
            error=result.stderr.decode(errors="replace")[-2400:],
            input=data,
        )
    else:
        value = json.loads(result.stdout)
        if not isinstance(value, dict) or not set(p["observe"]).issubset(value):
            raise ValueError(
                f"{p['id']} output disagrees with registration {p['descriptor']}"
            )
        report.update(status="ok", result=value, result_sha256=digest(result.stdout))
        if p["events"]:
            report["event_count"] = len(value[p["events"]])
    if args.output:
        atomic_json(Path(args.output) / "result.json", report)
    return emit(report, 0 if report["status"] == "ok" else 1)
