"""Build, test, run and remove a generated module in a temporary workspace copy.

Usage: python3 -m tools.scaffold.verify [NAME]

Needs Cargo and takes minutes on a cold build. With PostgreSQL's initdb on the path it
also runs the module in the multiplayer server. It never changes this checkout. It
builds into this checkout's target directory to reuse compiled dependencies.
"""

import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time

from tools import scaffold


def snapshot(root):
    """Every path with its kind, mode and bytes, apart from Git's own folder."""
    seen = {}
    for base, folders, files in os.walk(root):
        folders[:] = [d for d in folders if d not in (".git", "__pycache__")]
        for name in [*folders, *files]:
            path = Path(base) / name
            raw = path.read_bytes() if path.is_file() else None
            seen[str(path.relative_to(root))] = (path.lstat().st_mode, raw)
    return seen


def copy(root, to):
    listed = subprocess.check_output(
        ["git", "ls-files", "-coz", "--exclude-standard"], cwd=root
    )
    for name in filter(None, listed.decode().split("\0")):
        if (root / name).is_file():
            (to / name).parent.mkdir(parents=True, exist_ok=True)
            # New times, so that Cargo never mistakes an older build for this one.
            shutil.copy(root / name, to / name)
    subprocess.run(["git", "init", "-q"], cwd=to, check=True)


def separate_builds(folder, root):
    """Keep the copy's engine crates apart from this checkout's.

    Cargo names outputs by path within a workspace, so two copies would overwrite
    each other and could leave a stale library that looks fresh. A different
    profile setting gives other names. Third-party builds are still shared.
    """
    names = []
    for group in scaffold.GROUPS:
        for manifest in sorted((root / group).glob("*/Cargo.toml")):
            names.append(scaffold.toml(manifest.read_text())["package"]["name"])
    config = "".join(
        f'[profile.{profile}.package."{name}"]\ncodegen-units = 15\n'
        for profile in ("dev", "release")
        for name in names
    )
    (folder / ".cargo").mkdir()
    (folder / ".cargo/config.toml").write_text(config)


def host(root, name):
    """Add the module to the multiplayer server, as docs/hosted-worlds.md describes."""
    edits = {
        "crates/hosted/Cargo.toml": (
            "[dependencies]\n",
            f'[dependencies]\ngravity-{name}={{path="../{name}"}}\n',
        ),
        "crates/hosted/src/main.rs": (
            "app.add_plugins(depot::Install);",
            f"app.add_plugins(gravity_{name.replace('-', '_')}::Install);",
        ),
    }
    before = {path: (root / path).read_bytes() for path in (*edits, "Cargo.lock")}
    for path, (old, new) in edits.items():
        text = before[path].decode()
        assert text.count(old) == 1, path
        (root / path).write_text(text.replace(old, new))
    return before


def main():
    asked = sys.argv[1:]
    if len(asked) > 1 or any(word.startswith("-") for word in asked):
        print(__doc__.strip())
        sys.exit(0 if asked in (["-h"], ["--help"]) else 2)
    name = asked[0] if asked else "scaffold-check"
    package = f"gravity-{name}"
    target = Path(os.environ.get("CARGO_TARGET_DIR", scaffold.ROOT / "target"))
    env = dict(
        os.environ,
        CARGO_TARGET_DIR=str(target.resolve()),
        CARGO_NET_OFFLINE="true",
        CARGO_BUILD_JOBS="2",
        PYTHONDONTWRITEBYTECODE="1",
    )

    with tempfile.TemporaryDirectory(prefix="gravity-scaffold-") as folder:
        folder = Path(folder).resolve()
        root = folder / "workspace"
        root.mkdir()
        copy(scaffold.ROOT, root)
        separate_builds(folder, root)

        def run(label, *command):
            start = time.monotonic()
            result = subprocess.run(
                ["nice", *command], cwd=root, env=env, capture_output=True, text=True
            )
            spent = time.monotonic() - start
            print(
                f"{'ok  ' if result.returncode == 0 else 'FAIL'} {spent:6.1f} s  {label}",
                flush=True,
            )
            if result.returncode:
                sys.exit((result.stdout + result.stderr)[-6000:])
            return result.stdout

        python = sys.executable
        tool = (python, "-m", "tools.scaffold")
        run("repository audit before", python, "tools/repository.py")
        before = snapshot(root)
        run("dry run", *tool, "new", name)
        if snapshot(root) != before:
            sys.exit("the dry run changed the workspace")
        run("create", *tool, "new", name, "--write")

        run("repository audit", python, "tools/repository.py")
        run("profile audit", python, "-m", "tools.profile_audit")
        run("recipe tests", python, "-m", "unittest", "tools.validation.test_suite")
        run("rustfmt", "cargo", "fmt", "-p", package, "--", "--check")
        build = ("--locked", "-p", package)
        run(
            "Clippy", "cargo", "clippy", *build, "--all-targets", "--", "-D", "warnings"
        )
        shown = run("module tests", "cargo", "test", "--release", *build)
        print(
            "\n".join(
                r for r in shown.splitlines() if r.startswith(("test ", "test result"))
            )
        )
        run(
            "documented check",
            "./gravity",
            "check",
            "-p",
            name,
            "--target-test",
            "scenario",
        )
        described = json.loads(
            run("describe", "./gravity", "describe", "--profile", name)
        )
        assert described["registrations"][name]["package"] == package
        report = json.loads(
            run("run profile", "./gravity", "run-scenario", "--profile", name)
        )
        assert (report["status"], report["event_count"]) == ("ok", 2), report
        kinds = [fact["kind"] for fact in report["result"]["facts"]]
        assert kinds == ["TAKEN", "SHORT"], kinds

        if shutil.which("initdb"):
            before_host = host(root, name)
            env["GRAVITY_GENERATED"] = name
            run(
                "two pilots in the multiplayer server",
                "apps/host/disposable.sh",
                *("cargo", "test", "--release", "-p", "gravity-hosted"),
                *("--test", "online", "a_generated_module", "--", "--ignored"),
            )
            for path, raw in before_host.items():
                (root / path).write_bytes(raw)
        else:
            print("skip the multiplayer server, PostgreSQL's initdb is not on the path")

        # Take only this package's own outputs out of the shared target directory.
        for profile in ("dev", "release"):
            run(
                f"clean {profile}",
                "cargo",
                "clean",
                "--profile",
                profile,
                "-p",
                package,
            )
        run("remove", *tool, "remove", name, "--write")
        after = snapshot(root)
        changed = sorted(
            k for k in before.keys() | after.keys() if before.get(k) != after.get(k)
        )
        if changed:
            sys.exit(f"removal left differences: {changed}")
        print(f"ok   removal restored all {len(before)} paths exactly")


if __name__ == "__main__":
    main()
