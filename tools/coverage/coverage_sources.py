"""Read-only inventory and revision-bound local checks. No background services."""

from __future__ import annotations

import datetime as dt
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "evidence/progress"
EXCLUDE = {
    "node_modules",
    "dist",
    "artifacts",
    "target",
    "pkg",
    "test-results",
    "playwright-report",
    "__pycache__",
}
SOURCE = {
    ".rs",
    ".toml",
    ".proto",
    ".sql",
    ".ts",
    ".tsx",
    ".css",
    ".html",
    ".json",
    ".mjs",
    ".mts",
    ".cjs",
    ".js",
    ".sh",
    ".py",
    ".md",
    ".glb",
    ".wasm",
    ".png",
    ".jpg",
    ".mp3",
    ".webp",
    ".ktx2",
    ".wgsl",
    ".vert",
    ".frag",
    ".glsl",
    ".lock",
    ".txt",
    ".svg",
    ".woff",
    ".woff2",
}
# Shared with tools.checks. Use workspace-relative paths only. These include
# authored profiles, runtime fixtures and validation tools outside package roots.
EXTRAS = {
    "timers": [
        "architecture/edits.json",
        "architecture/time-cases.json",
        "scenarios/loss-during.json",
        "tools/timer.mjs",
        "tools/kit.mjs",
        "tools/bench.py",
    ],
    "lab": ["architecture/compositions.json", "tools/profiles.py"],
    "worker": [
        "tools/wasm.sh",
        "apps/web/content/orbit.json",
        "examples/surface/entry.json",
        "examples/surface/entry-bare.json",
        "apps/web/scripts/worker.mjs",
    ],
    "universe": [
        "examples/orbital/contracts",
        "tools/world.py",
        "tools/test_world.py",
        "tools/load.py",
        "apps/host/disposable.sh",
    ],
    "host": [
        "examples/orbital/contracts",
        "apps/universe/proto",
        "crates/transport/proto",
        "tools/integration.sh",
        "tools/online.sh",
        "tools/sdk.sh",
        "apps/web/scripts/sdk.mjs",
    ],
    "store": ["apps/host/disposable.sh"],
    "hosted": ["apps/host/disposable.sh"],
    "processes": ["examples/commerce"],
    "berthing": ["examples/deadweight"],
    "conversion": ["examples/conversion"],
    "aero": ["examples/surface"],
    "workshop": ["examples/workshop", "tools/workshop.py"],
    "cosmos": ["examples/exploration", "examples/systems"],
    "guidance": ["examples/exploration"],
    "avionics": ["examples/avionics"],
    "interception": ["examples/interception"],
    "foresight": ["apps/universe/proto", "examples/orbital/contracts"],
    "exchange": ["examples/markets"],
    "experiment": [
        "examples/experiment",
        "examples/workshop/shipyard.json",
        "tools/experiments.py",
    ],
    "mechanisms": ["examples/mechanisms"],
    "custody": ["examples/commerce"],
    "dynamics": [
        "examples/orbital/contracts",
        "examples/orbital/reference/solve.py",
        "examples/orbital/acceptance",
        "examples/orbital/tools",
    ],
    "web": [
        "apps/host/sdk",
        "examples/orbital/contracts",
        "examples/assets",
        "examples/workshop/shipyard.json",
        "examples/surface/landing-terrain-v1.json",
        "examples/surface/entry.json",
        "examples/surface/entry-bare.json",
        "tools/wasm.sh",
        "tools/sdk.sh",
    ],
}
for key, profile in {
    "aero": "surface",
    "avionics": "avionics",
    "berthing": "berthing",
    "conversion": "conversion",
    "exchange": "markets",
    "guidance": "exploration",
    "interception": "interception",
    "mechanisms": "mechanisms",
    "processes": "commerce",
}.items():
    EXTRAS[key].extend(
        [f"profiles/{profile}.toml", "tools/catalog.py", "tools/experiments.py"]
    )

FINGERPRINT = "gravity-package-inputs-v2"
SLUG = re.compile(r"^[A-Za-z0-9_-]{1,80}$")


def utc(ts=None):
    return (
        dt.datetime.fromtimestamp(ts or time.time(), dt.timezone.utc)
        .isoformat(timespec="seconds")
        .replace("+00:00", "Z")
    )


def read(path, limit=4194304):
    p = path if path.is_absolute() else ROOT / path
    if not p.is_file() or p.is_symlink() or ROOT not in p.resolve().parents:
        raise ValueError(f"not a regular local source {path.name}")
    with p.open("rb") as f:
        raw = f.read(limit + 1)
    if len(raw) > limit:
        raise ValueError(f"oversize input {path.name}")
    return raw


def data(path, default=None):
    try:
        return json.loads(read(ROOT / path))
    except (OSError, ValueError):
        return default


def atomic(path, raw):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        temp = Path(f.name)
        try:
            f.write(raw if isinstance(raw, bytes) else raw.encode())
            f.flush()
            os.fsync(f.fileno())
        except BaseException:
            temp.unlink(missing_ok=True)
            raise
    try:
        os.replace(temp, path)
    finally:
        temp.unlink(missing_ok=True)


def dump(path, value):
    atomic(
        path,
        json.dumps(value, sort_keys=True, indent=2, allow_nan=False, ensure_ascii=False)
        + "\n",
    )


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def files(here, *, cargo=False):
    if here.is_file() and not here.is_symlink() and here.suffix in SOURCE:
        yield here
        return
    if not here.is_dir() or here.is_symlink():
        return
    for base, dirs, names in os.walk(here, followlinks=False):
        dirs[:] = [d for d in dirs if d not in EXCLUDE and not d.startswith(".")]
        if cargo:
            # Never follow symlinks. Fail the check instead of silently dropping a source.
            for name in dirs:
                p = Path(base) / name
                if p.is_symlink():
                    yield p
        for name in names:
            p = Path(base) / name
            if name.startswith("."):
                continue
            if cargo and p.suffix not in {".log", ".pyc"}:
                yield p
            elif p.suffix in SOURCE and not p.is_symlink():
                yield p


# Conservative refusal to narrow a dependency. A Rust library can consume its
# own integration tests through macros, a path attribute or a build script.
# False positives retain more inputs. They cannot manufacture a current check.
INDIRECT = re.compile(
    rb"\b(?:include\w*|concat\w*|env|option_env|rust_embed|proc_macro|read_dir|read_to_string)\b"
    rb'|\bpath\s*(?:=|/)|\btests[/\\"]|\b(?:fs|File|Path|PathBuf|glob|walkdir)\s*::'
)
# Literal imports outside a Cargo root (including fixtures with unknown suffixes)
# belong to the importer too. Generated OUT_DIR files stay under build-script scope.
IMPORT = re.compile(
    rb"(?:\binclude(?:_bytes|_str)?\s*!\s*[({\[]\s*"
    rb'(?P<manifest>concat\s*!\s*\(\s*env\s*!\s*\(\s*"CARGO_MANIFEST_DIR"\s*\)\s*,\s*)?'
    rb"|#\s*!?\s*\[\s*(?:cfg_attr\s*\([^\]]*?,\s*)?path\s*=\s*)"
    rb'(?:r#*)?"(?P<file>[^"\\\n]{1,2048})"'
)


def workspace_input(base, relative):
    """Resolve declared paths lexically, without allowing private or generated roots."""
    path = Path(os.path.abspath(base / relative))
    parts = path.relative_to(ROOT).parts
    if (
        not parts
        or any(p.startswith(".") or p in EXCLUDE for p in parts)
        or path.resolve() != path
    ):
        raise ValueError("invalid source reference")
    return path


def test_target(here, path):
    if path.suffix != ".rs" or not path.is_relative_to(here):
        return False
    parts = path.relative_to(here).parts
    return parts[0] == "tests" and (
        len(parts) == 2 or (len(parts) == 3 and parts[2] == "main.rs")
    )


def conventional_library(here, config):
    package = config.get("package", {})
    lib = config.get("lib", {})
    return (
        bool(package)
        and (here / "src/lib.rs").is_file()
        and lib.get("path", "src/lib.rs") == "src/lib.rs"
        and not lib.get("proc-macro")
        and "proc-macro" not in lib.get("crate-type", [])
        and package.get("autolib", True) is True
        and package.get("autotests", True) is True
        and not package.get("build")
        and not (here / "build.rs").exists()
        and all(
            "path" not in target
            or target["path"].startswith("src/")
            and ".." not in Path(target["path"]).parts
            for kind in ("bin", "bench", "example")
            for target in config.get(kind, [])
        )
    )


def rust_targets(here, config):
    lib = config.get("lib", {})
    if "path" in lib:
        yield workspace_input(here, lib["path"])
    for kind in ("bin", "bench", "example", "test"):
        for target in config.get(kind, []):
            if "path" in target:
                yield workspace_input(here, target["path"])
    build = config.get("package", {}).get("build")
    if isinstance(build, str):
        yield workspace_input(here, build)


def inventory():
    """Hash reviewable package files, root resolver and transitive path dependencies.

    Keep owners' tests. Downstream checks may consume a narrower Rust dependency
    stamp, never a modified historical receipt. Walk all potential lock features.
    """
    modules = {}
    by_package = {}
    for group in ("crates", "apps"):
        for here in sorted((ROOT / group).iterdir()):
            key = here.name
            if not here.is_dir() or here.is_symlink() or not SLUG.match(key):
                continue
            manifest = here / "Cargo.toml"
            config = {}
            if manifest.is_file():
                try:
                    config = tomllib.loads(read(manifest).decode())
                except (ValueError, OSError):
                    pass
                package = config.get("package", {}).get("name", f"gravity-{key}")
            elif (here / "package.json").is_file():
                config = data(here / "package.json", {})
                package = config.get("name", key)
            else:
                continue
            if key in modules:
                key = f"{group}-{key}"
            by_package[package] = key
            modules[key] = {
                "id": key,
                "kind": "app" if group == "apps" else "crate",
                "package": package,
                "path": str(here.relative_to(ROOT)),
                "cargo": manifest.is_file(),
                "config": config,
            }
    lock = {}
    try:
        for item in tomllib.loads(read(ROOT / "Cargo.lock").decode())["package"]:
            lock.setdefault(item["name"], []).append(item)
    except (OSError, ValueError, KeyError):
        lock["invalid"] = []
    cache = {}
    sizes = {}
    rust = {}

    def stamp(p):
        if p not in cache:
            raw = read(p, 64 * 1024 * 1024)
            sizes[p] = len(raw)
            if p.suffix == ".rs":
                rust[p] = (
                    bool(INDIRECT.search(raw)),
                    [match.groupdict() for match in IMPORT.finditer(raw)],
                )
            cache[p] = digest(raw)
        return (str(p.relative_to(ROOT)), cache[p])

    root = [
        stamp(ROOT / p)
        for p in (
            "Cargo.toml",
            ".cargo/config.toml",
            ".cargo/config",
            "rust-toolchain.toml",
            "rust-toolchain",
        )
        if (ROOT / p).is_file()
    ]
    workspace = {}
    if (ROOT / "Cargo.toml").is_file():
        try:
            workspace = (
                tomllib.loads(read(ROOT / "Cargo.toml").decode())
                .get("workspace", {})
                .get("dependencies", {})
            )
        except (ValueError, OSError):
            lock["invalid"] = []
    for key, m in modules.items():
        config = m.pop("config")
        here = ROOT / m["path"]
        issue = None
        required = set()
        for block in [config, *config.get("target", {}).values()]:
            for name in ("dependencies", "build-dependencies", "dev-dependencies"):
                for dep, props in block.get(name, {}).items():
                    if isinstance(props, dict) and props.get("workspace"):
                        props = workspace.get(dep, props)
                    name_in_lock = (
                        props.get("package", dep) if isinstance(props, dict) else dep
                    )
                    if (
                        m["cargo"]
                        and isinstance(props, dict)
                        and "path" in props
                        and name_in_lock not in by_package
                    ):
                        issue = "Local dependency unavailable"
                    required.add(name_in_lock)
        if key == "web":
            required.update(
                [modules[k]["package"] for k in ("host", "worker") if k in modules]
            )
        m["deps"] = sorted(by_package[d] for d in required if d in by_package)
        paths = set(files(here, cargo=m["cargo"]))
        for extra in EXTRAS.get(key, []):
            paths.update(files(ROOT / extra))
        narrow = False
        if m["cargo"]:
            try:
                narrow = conventional_library(here, config)
                paths.update(rust_targets(here, config))
            except (AttributeError, TypeError, OSError, ValueError):
                issue = "Unresolved Cargo target"
        src, tests = [], set()
        pending = list(paths)
        while pending:
            path = pending.pop()
            try:
                src.append(stamp(path))
                if m["cargo"] and path in rust:
                    uncertain, imports = rust[path]
                    if test_target(here, path):
                        tests.add(str(path.relative_to(ROOT)))
                    elif uncertain:
                        narrow = False
                    for entry in imports:
                        suffix = entry["file"].decode()
                        included = (
                            workspace_input(here, suffix.lstrip("/"))
                            if entry["manifest"]
                            else workspace_input(path.parent, suffix)
                        )
                        if included not in paths:
                            paths.add(included)
                            pending.append(included)
            except (OSError, ValueError):
                issue = "Source changed or exceeded the scan limit"
        if m["cargo"] and ("invalid" in lock or not config):
            issue = "Cargo metadata unavailable"
        m["issue"] = issue
        src.sort()
        m["source"] = digest(json.dumps(src).encode())
        if not narrow or issue:
            tests.clear()
        m["dependency_source"] = (
            digest(json.dumps([row for row in src if row[0] not in tests]).encode())
            if tests
            else m["source"]
        )
        m["standalone_tests"] = len(tests)
        m["files"] = len(src)
        m["implemented"] = any(
            p.is_relative_to(here)
            and p.suffix in {".rs", ".ts", ".tsx", ".js", ".mjs"}
            and not set(p.relative_to(ROOT).parts) & {"tests", "examples"}
            and sizes.get(p, 0) > 150
            for p in paths
        )
    for key, m in modules.items():
        reach = set()
        pending = [key]
        while pending:
            ref = pending.pop()
            if ref in reach:
                continue
            reach.add(ref)
            pending += modules[ref]["deps"]
        m["closure"] = sorted(reach)
        if any(modules[r]["issue"] for r in reach):
            m["issue"] = "Incomplete dependency scan"
        packages = set()
        pending = [modules[r]["package"] for r in reach if modules[r]["cargo"]]
        while pending:
            name = pending.pop()
            if name in packages:
                continue
            packages.add(name)
            for item in lock.get(name, []):
                pending.extend(x.split()[0] for x in item.get("dependencies", []))
        stamp_input = [
            FINGERPRINT,
            root,
            {
                r: modules[r]["source" if r == key else "dependency_source"]
                for r in sorted(reach)
            },
            {n: lock[n] for n in sorted(packages) if n in lock},
        ]
        m["revision"] = digest(json.dumps(stamp_input, sort_keys=True).encode())
    return modules


class TestCounts:
    """Bounded, line-oriented counters. Count reporter summaries, never each test line."""

    CARGO = re.compile(
        r"test result: \w+\. (\d{1,12}) passed; (\d{1,12}) failed; (\d{1,12}) ignored;"
    )
    NODE = re.compile(
        r"(?:#|ℹ\ufe0f?)\s+(tests|suites|pass|fail|cancelled|skipped|todo)\s+(\d{1,12})"
    )
    PYTHON = re.compile(r"Ran (\d{1,12}) tests? in [\d.]+s")
    STATUS = re.compile(r"(OK|FAILED|NO TESTS RAN)(?: \(([^()]*)\))?")
    OUTCOME = re.compile(
        r"(errors|failures|unexpected successes|skipped|expected failures)=(\d{1,12})"
    )

    def __init__(self):
        self.passed = self.failed = self.ignored = 0
        self.seen = self.inconsistent = self.no_unittests = False
        self.node = None
        self.python = None

    def _add(self, passed, failed, ignored):
        self.seen = True
        self.passed += passed
        self.failed += failed
        self.ignored += ignored

    def _finish_node(self):
        # A single command may run more than one suite. A TAP plan is not a
        # second summary. Failed or cancelled child tests cannot count as passes.
        if self.node is None:
            return
        counts, self.node = self.node, None
        passed = counts.get("pass", 0)
        failed = counts.get("fail", 0) + counts.get("cancelled", 0)
        ignored = counts.get("skipped", 0) + counts.get("todo", 0)
        if counts["tests"] != passed + failed + ignored:
            self.inconsistent = True
        self._add(passed, failed, ignored)

    def feed(self, raw):
        line = re.sub(r"\x1b\[[0-9;:]*m", "", raw.decode("utf8", "replace")).rstrip()
        if not line:
            return
        node = self.NODE.fullmatch(line)
        if self.node is not None and node and node[1] != "tests":
            self.node[node[1]] = int(node[2])
            return
        self._finish_node()
        if self.python is not None:
            total, self.python = self.python, None
            verdict = self.STATUS.fullmatch(line)
            if verdict:
                fields = {
                    key: int(value)
                    for key, value in self.OUTCOME.findall(verdict[2] or "")
                }
                failed = sum(
                    fields.get(k, 0)
                    for k in ("errors", "failures", "unexpected successes")
                )
                ignored = fields.get("skipped", 0) + fields.get("expected failures", 0)
                self.no_unittests |= verdict[1] == "NO TESTS RAN" and total == 0
                if (verdict[1] == "FAILED" and not failed) or (
                    verdict[1] == "NO TESTS RAN" and total
                ):
                    self.inconsistent = True
                # One unittest case may report multiple subtest failures.
                self._add(max(0, total - failed - ignored), failed, ignored)
                return
            self.inconsistent = True
        if node and node[1] == "tests":
            self.node = {"tests": int(node[2])}
        elif match := self.PYTHON.fullmatch(line):
            self.python = int(match[1])
        elif re.fullmatch(r"1\.\.0(?:\s+#.*)?", line):
            self.seen = True
        else:
            for match in self.CARGO.finditer(line):
                self._add(*map(int, match.groups()))

    def finish(self):
        self._finish_node()
        if self.python is not None:
            self.inconsistent = True


def check(args):
    keys = sorted(
        set(i.removeprefix("gravity-") for k in args.module for i in k.split(","))
    )
    gates = sorted(set(i for g in args.gates for i in g.split(",")))
    runner = (
        args.command[1:] if args.command and args.command[0] == "--" else args.command
    )
    if not runner:
        raise ValueError("provide a check command after --")
    name = args.name or "-".join(keys)
    before = inventory()
    if (
        not SLUG.fullmatch(name)
        or any(k not in before for k in keys)
        or any(not re.fullmatch(r"G(0[1-9]|1\d|2[0-6])", g) for g in gates)
    ):
        raise ValueError(
            "use a short check name, known modules, and G01–G26 package IDs"
        )
    if any(before[k]["issue"] for k in keys):
        raise ValueError("incomplete source scan")
    started = utc()
    start = time.monotonic()
    run = subprocess.Popen(
        runner, cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT
    )
    counts = TestCounts()
    log = hashlib.sha256()
    newline = True
    for raw in run.stdout:
        log.update(raw)
        sys.stdout.buffer.write(raw)
        sys.stdout.buffer.flush()
        newline = raw.endswith(b"\n")
        counts.feed(raw)
    run.stdout.close()
    if not newline:
        # Keep the final receipt on its own line without changing the log hash.
        sys.stdout.buffer.write(b"\n")
    counts.finish()
    passed, failed, ignored = counts.passed, counts.failed, counts.ignored
    rc = run.wait()
    elapsed = round((time.monotonic() - start) * 1000, 2)
    after = inventory()
    rev = {k: before[k]["revision"] for k in keys}
    stale = any(
        k not in after or after[k]["issue"] or after[k]["revision"] != v
        for k, v in rev.items()
    )
    cargo_test = "test" in runner and any(Path(t).name == "cargo" for t in runner)
    empty = (counts.seen or cargo_test) and passed + failed == 0
    # Python 3.12+ exits 5 when unittest reports NO TESTS RAN. Keep the exact
    # process code while reporting the empty run distinctly.
    process_failed = rc != 0 and not (empty and counts.no_unittests and rc == 5)
    result = (
        "failed"
        if process_failed or failed or counts.inconsistent
        else "empty" if empty else "changed" if stale else "passed"
    )
    record = dict(
        format=1,
        name=name,
        modules=rev,
        gates=gates,
        started=started,
        finished=utc(),
        elapsed_ms=elapsed,
        result=result,
        changed=stale,
        exit_code=rc,
        passed=passed,
        failed=failed,
        ignored=ignored,
        log_sha256=log.hexdigest(),
        command_sha256=digest(json.dumps(runner).encode()),
    )
    path = OUT / "checks" / f"{name}-{time.time_ns()}.json"
    dump(path, record)
    print(
        json.dumps(
            {
                "receipt": str(path.relative_to(ROOT)),
                "result": result,
                "elapsed_ms": elapsed,
                "passed": passed,
                "failed": failed,
                "ignored": ignored,
            }
        ),
        flush=True,
    )
    return rc or (0 if result == "passed" else 1)
