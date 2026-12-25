"""Focused local checks and conservative impact previews for the Cargo workspace."""

import os
from pathlib import Path
import re
import sys
from shlex import join
import subprocess
from collections import deque
from tools.commands import elapsed, emit, revision, REPRO
from tools.experiments import metadata
from tools.coverage.coverage_sources import EXTRAS

# Shared verification code and contracts. Full module discovery is reserved
# for explicit impact previews and whole-workspace checks.
COMMON = [
    "tools/checks.py",
    "tools/experiments.py",
    "tools/coverage/coverage_sources.py",
]


def owners(meta, packages):
    local = {p["name"]: p for p in meta["packages"]}
    pending = list(packages)
    roots = set(COMMON)
    selected = set()
    while pending:
        key = pending.pop()
        if key in selected:
            continue
        if key not in local:
            raise ValueError(f"unknown workspace package {key}")
        selected.add(key)
        pkg = local[key]
        root = Path(pkg["manifest_path"]).parent.relative_to(Path.cwd())
        roots.add(str(root))
        roots.update(EXTRAS.get(root.name, []))
        for target in pkg["targets"]:
            entry = Path(target["src_path"]).relative_to(Path.cwd())
            if not entry.is_relative_to(root):
                roots.add(str(entry.parent))
        pending.extend(
            d["name"]
            for d in pkg["dependencies"]
            if d.get("path") and (key in packages or d.get("kind") != "dev")
        )
    return sorted(roots), sorted(selected)


def affected(args):
    from tools.catalog import module_info, profiles

    meta = metadata()
    modules = module_info(meta)
    mapping = profiles(meta)
    direct = {}
    global_inputs = []
    for x in args.affected:
        path = Path(os.path.abspath(x))
        if not path.is_relative_to(Path.cwd()):
            raise ValueError(f"expected a workspace path, got {x}")
        here = path.relative_to(Path.cwd())
        labels = set()

        def touches(root):
            root = Path(root)
            return here.is_relative_to(root) or root.is_relative_to(here)

        for k, m in modules.items():
            if touches(m["path"]) or any(touches(base) for base in EXTRAS.get(k, [])):
                labels.add(k)
            for t in m.get("targets", []):
                if touches(t["entry"]):
                    labels.add(k)
            for spec in mapping.values():
                if spec["package"] != m["package"]:
                    continue
                if touches(spec["fixture"]) or (
                    spec.get("descriptor") and touches(spec["descriptor"])
                ):
                    labels.add(k)
        if not labels:
            global_inputs.append(str(here))
        direct[str(here)] = sorted(labels)
    selected = set().union(*(set(v) for v in direct.values()))
    closure = (
        set(modules)
        if global_inputs
        else {target for key in selected for target in modules[key]["affected"]}
    )
    upstream = {
        m: sorted(selected.intersection(modules[m]["closure"])) for m in sorted(closure)
    }
    commands = {
        k: modules[k].get("check", "npm run build --prefix apps/web")
        for k in sorted(selected)
    }
    downstream = [
        name
        for name, spec in mapping.items()
        if spec["package"] in {modules[k]["package"] for k in closure}
    ]
    return emit(
        dict(
            status="planned",
            scope="impact-only",
            executed=0,
            owners=direct,
            unclassified=global_inputs,
            fallback="workspace" if global_inputs else None,
            affected=sorted(closure),
            because=upstream,
            checks=commands,
            profiles=sorted(downstream),
            revisions={key: modules[key]["revision"] for key in sorted(closure)},
            elapsed_ms=elapsed(),
        )
    )


def options(parser):
    parser.add_argument(
        "input", nargs="?", help="test name substring, empty matches fail"
    )
    parser.add_argument(
        "-p", "--package", help="owning workspace package, with or without gravity-"
    )
    parser.add_argument(
        "--affected",
        nargs="+",
        metavar="PATH",
        help="explain owners and downstream tests, including deleted files",
    )
    parser.add_argument("--exact", action="store_true", help="match the full test name")
    parser.add_argument(
        "--release", action="store_true", help="use optimized native binaries"
    )
    parser.add_argument(
        "--database",
        action="store_true",
        help="include ignored integration tests in a fresh disposable PostgreSQL cluster",
    )
    parser.add_argument(
        "--target-test", help="select one Cargo integration test binary"
    )
    parser.add_argument("--lib", action="store_true")
    parser.add_argument("--features", help="enable a comma-separated feature list")
    parser.add_argument("--all-features", action="store_true")
    parser.add_argument("--no-default-features", action="store_true")


def run(args):
    if args.affected:
        if any(
            (
                args.input,
                args.package,
                args.database,
                args.features,
                args.exact,
                args.target_test,
                args.release,
                args.lib,
                args.all_features,
                args.no_default_features,
            )
        ):
            raise ValueError("--affected is a preview and takes only workspace paths")
        return affected(args)
    package = args.package
    pattern = args.input
    if (
        any(
            (
                args.features,
                args.target_test,
                args.exact,
                args.lib,
                args.no_default_features,
            )
        )
        and not package
    ):
        raise ValueError("select a package with -p for a targeted check")
    if args.all_features and (args.features or args.no_default_features):
        raise ValueError("--all-features conflicts with other feature selections")
    if args.lib and args.target_test:
        raise ValueError("choose --lib or --target-test")
    if args.exact and not pattern:
        raise ValueError("expected a test name with --exact")
    if (
        not package
        and not pattern
        and args.op == "check"
        and not args.database
        and not args.all_features
    ):
        package, pattern = "gravity-runtime", "exact_cadence"
    if package and not package.startswith("gravity-"):
        package = "gravity-" + package
    if pattern is not None and (not pattern.strip() or pattern.startswith("-")):
        raise ValueError("expected a literal test name")
    meta = metadata()
    packages = [package] if package else [p["name"] for p in meta["packages"]]
    roots, depend = owners(meta, packages)
    if args.database:
        roots.append("apps/host/disposable.sh")
    rev = revision(roots)
    cmd = (["apps/host/disposable.sh"] if args.database else []) + [
        "cargo",
        "test",
        "--locked",
    ]
    cmd += ["-p", package] if package else ["--workspace"]
    if args.release:
        cmd.append("--release")
    if args.lib:
        cmd.append("--lib")
    if args.target_test:
        cmd += ["--test", args.target_test]
    if args.no_default_features:
        cmd.append("--no-default-features")
    if args.features:
        cmd += ["--features", args.features]
    if args.all_features or not package:
        cmd.append("--all-features")
    if pattern:
        cmd.append(pattern)
    cmd += ["--", "--format", "pretty"]
    if args.exact:
        cmd.append("--exact")
    if args.database:
        cmd += ["--include-ignored", "--test-threads=1"]
    tests = []
    failures = []
    ignored = []
    trace = deque(maxlen=48)
    target = None
    used = []
    first = None
    start = elapsed()
    proc = subprocess.Popen(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        errors="replace",
    )
    try:
        for line in proc.stdout:
            clean = line.rstrip()
            trace.append(clean)
            match = re.match(r"test (.+?) \.\.\. (ok|FAILED|ignored)\b", clean)
            if match:
                name, verdict = match.groups()
                if verdict != "ignored":
                    tests.append(name)
                    used.append(dict(target=target, name=name, outcome=verdict))
                else:
                    ignored.append(name)
                if verdict == "FAILED":
                    failures.append(name)
            if found := re.match(r"\s*(?:Running|Doc-tests) (.+?)(?: \(.*\))?$", clean):
                target = found[1]
            if first is None and (
                failures or re.match(r"^(?:error[:\[]|thread '.*' panicked)", clean)
            ):
                first = dict(message=clean[:1600], elapsed_ms=elapsed())
            if not match or (match and match[2] == "FAILED"):
                print(clean, file=sys.stderr, flush=True)
        rc = proc.wait()
    except BaseException:
        proc.terminate()
        proc.wait()
        raise
    finally:
        proc.stdout.close()
    verified = elapsed()
    stale = rev != revision(roots)
    failure = None
    if stale:
        failure = "revision changed"
    elif rc or failures:
        failure = "\n".join(trace)[-2600:] or "build failed"
    elif not tests:
        failure = "empty filter"
    return emit(
        dict(
            status="superseded" if stale else "failed" if failure else "ok",
            coverage="focused" if (package or pattern) else "workspace-native",
            revision=rev,
            command=join(cmd),
            reproduce=REPRO,
            packages=packages,
            dependency_closure=depend,
            tests=tests,
            executed=used,
            failed=failures,
            ignored=ignored,
            count=len(tests),
            timing_ms=dict(
                select=start,
                build_and_test=round(verified - start, 3),
                verify=round(elapsed() - verified, 3),
            ),
            elapsed_ms=elapsed(),
            first_failure=first,
            failure=failure,
        ),
        1 if failure else 0,
    )
