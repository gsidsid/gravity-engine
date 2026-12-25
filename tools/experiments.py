"""Private orbital experiments. Cargo owns freshness and the native binary owns evaluation."""

import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile

from tools.commands import elapsed, emit, read, call, digest, REPRO, parsed, revision

DEFAULT = Path("examples/experiment")
PACKAGE = "gravity-experiment"
TARGET = "gravity-experiment"


def metadata():
    return parsed(["cargo", "metadata", "--locked", "--no-deps", "--format-version=1"])


def closure(meta, package):
    packages = {p["name"]: p for p in meta["packages"]}
    pending = [package]
    result = {}
    while pending:
        key = pending.pop()
        if key in result:
            continue
        config = packages[key]
        result[key] = Path(config["manifest_path"]).parent.relative_to(Path.cwd())
        pending.extend(
            dep["name"]
            for dep in config["dependencies"]
            if dep.get("path") and dep.get("kind") != "dev"
        )
    return sorted(result.values())


def atomic_json(path, value):
    path.parent.mkdir(exist_ok=True, parents=True)
    fd, temp = tempfile.mkstemp(dir=path.parent)
    try:
        with os.fdopen(fd, "w") as f:
            json.dump(value, f, indent=2, allow_nan=False)
            f.write("\n")
        os.replace(temp, path)
    finally:
        Path(temp).unlink(missing_ok=True)


def digest_file(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def run(args):
    op = args.op
    blueprint = Path(args.blueprint or "examples/workshop/shipyard.json")
    source = args.input or str(
        DEFAULT / ("matrix.json" if op == "sweep" else "voyage.json")
    )
    if op == "describe" and (
        args.input is not None
        or args.blueprint
        or args.driver
        or args.stop
        or args.cut
        or args.seed
    ):
        raise ValueError("describe takes a profile and an optional output directory")
    against = getattr(args, "against", None)
    if against is not None and op != "replay-diff":
        raise ValueError("--against applies only to replay-diff")
    if against == source == "-":
        raise ValueError("only one side can come from stdin")
    meta = metadata()
    roots = [*closure(meta, PACKAGE), "tools/experiments.py", blueprint]
    roots += [path for path in (source, against) if path not in (None, "-")]
    rev = revision(roots)
    inputs = read(source)
    if against is not None:
        inputs = {"left": inputs, "right": read(against)}
    before = elapsed()
    call(
        "cargo",
        "build",
        "--locked",
        "--release",
        "--quiet",
        "-p",
        PACKAGE,
        "--bin",
        TARGET,
        "--features",
        "orbital",
    )
    compiled = elapsed()
    binary = Path(meta["target_directory"]) / "release" / TARGET
    artifact = digest_file(binary)
    if op == "describe":
        report = dict(
            status="ok",
            profile="orbital",
            package=PACKAGE,
            schema=parsed([binary, "--schema"]),
            example=inputs,
            scope="trusted-local",
            projections="Only the named observer. Treat cuts, input and hashes as private.",
            editable=dict(
                commands="RFC 6902 replace", hardware="./gravity workshop schema"
            ),
            ticks_hz=60,
            calendar="--cut and --stop use exact relative microseconds.",
            operations=["run-scenario", "snapshot", "restore", "replay-diff", "sweep"],
            matrix=str(DEFAULT / "matrix.json"),
        )
    else:
        job = dict(
            operation=op,
            input=inputs,
            rules=artifact,
            cut_us=args.cut,
            stop_us=args.stop,
            driver=args.driver,
            seed=args.seed,
        )
        result = subprocess.run(
            [binary, blueprint],
            input=json.dumps(job, allow_nan=False),
            capture_output=True,
            text=True,
            timeout=3605,
        )
        if result.returncode:
            raise ValueError(
                result.stderr.strip()[:3000]
                or f"orbital runner exited {result.returncode}"
            )
        report = json.loads(result.stdout)
    finished = elapsed()
    if revision(roots) != rev or digest_file(binary) != artifact:
        raise ValueError("superseded experiment, sources or executable changed")
    report.update(
        revision=rev,
        artifact=artifact,
        request=digest(json.dumps(inputs, sort_keys=True, allow_nan=False).encode()),
        blueprint=str(blueprint),
        reproduce=REPRO,
        profile="orbital",
        timing_ms=dict(
            selection=before,
            cargo=round(compiled - before, 3),
            execution=round(finished - compiled, 3),
            total=elapsed(),
        ),
    )
    if args.output:
        directory = Path(args.output)
        atomic_json(directory / "result.json", report)
        if op == "snapshot" and not report["failures"]:
            cuts = [item["cut"] for item in report["results"]]
            atomic_json(directory / "cut.json", cuts[0] if len(cuts) == 1 else cuts)
    return emit(report, 0 if report["status"] == "ok" else 1)
