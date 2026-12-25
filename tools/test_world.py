"""Exercise the real named-world CLI under a temporary parent directory."""

from pathlib import Path
import json
import os
import secrets
import signal
import subprocess as sp
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
# Inject only the world root. All command parsing, process and cluster handling
# are the ordinary paths, and no real named world is addressed by this test.
CLI = [
    sys.executable,
    "-c",
    """from tools import world, commands
from pathlib import Path
import os
world.WORLDS=Path(os.environ['GRAVITY_TEST_WORLDS'])
commands.main()
""",
]


def main():
    os.chdir(ROOT)
    with tempfile.TemporaryDirectory(dir=ROOT / ".local", prefix="world-test-") as base:
        path = Path(base)
        env = {
            **os.environ,
            "GRAVITY_TEST_WORLDS": str(path / "slots"),
            # A busy machine may pause a world for a moment.
            "GRAVITY_TEST_STALL_MS": "5000",
        }

        def run(*args, fail=False):
            cmd = [*CLI, "world", *map(str, args)]
            proc = sp.run(cmd, env=env, stdout=sp.PIPE, text=True, timeout=300)
            if (proc.returncode == 0) == fail:
                raise AssertionError(
                    ("unexpected status", args, proc.returncode, proc.stdout)
                )
            return [
                json.loads(line)
                for line in proc.stdout.splitlines()
                if line.startswith("{")
            ]

        source = ROOT / "examples/workshop/shipyard.json"
        package = json.loads(
            sp.check_output(
                [
                    sys.executable,
                    "gravity",
                    "workshop",
                    "pack",
                    str(source),
                    str(path / "catalog"),
                ]
            )
        )
        start = run(
            "editor", "--blueprint", package["restricted"], "--port", 0, "--stop-at", 10
        )[0]
        assert (
            start["balance"]["members"] == 6 and start["content"] == package["physics"]
        )
        run("editor", "--blueprint", source, "--port", 0, "--stop-at", 12, fail=True)
        run("editor", "--port", 0, "--stop-at", 13)
        catalog_dump = path / "design.dump"
        run("editor", "--backup", catalog_dump)
        run("second", "--restore", catalog_dump)
        # Statistics only speed up the check. A good archive must restore when
        # the tool that gathers them fails or cannot be started.
        fails = path / "fails"
        fails.mkdir()
        (fails / "vacuumdb").write_text("#!/bin/sh\nexit 1\n")
        (fails / "vacuumdb").chmod(0o700)
        # Stand in for each folder that has the tool with one that lacks it.
        without = []
        for n, folder in enumerate(map(Path, os.environ["PATH"].split(os.pathsep))):
            if (folder / "vacuumdb").exists():
                mirror = path / f"without{n}"
                mirror.mkdir()
                for program in folder.iterdir():
                    if program.name != "vacuumdb":
                        (mirror / program.name).symlink_to(program.absolute())
                folder = mirror
            without.append(str(folder))
        for slot, search in (
            ("tool-fails", [str(fails), os.environ["PATH"]]),
            ("tool-missing", without),
        ):
            proc = sp.run(
                [*CLI, "world", slot, "--restore", str(catalog_dump)],
                env={**env, "PATH": os.pathsep.join(search)},
                stdout=sp.PIPE,
                stderr=sp.PIPE,
                text=True,
                timeout=300,
            )
            assert proc.returncode == 0 and '"verified": true' in proc.stdout, proc
            assert "No statistics" in proc.stderr, proc
            assert (path / "slots" / slot).is_dir()
        run("second", "--port", 0, "--stop-at", 20)
        trial = run("second", "--verify")[0]
        assert (
            trial["history"]["replayed"] == 20
            and run("editor", "--verify")[0]["history"]["tick"] == 13
        )
        meta = Path(str(catalog_dump) + ".json")
        broken = json.loads(meta.read_text())
        broken["blueprint"]["parts"][0]["mass_kg"] += 80
        meta.write_text(json.dumps(broken))
        run("mismatch", "--restore", catalog_dump, fail=True)
        assert not (path / "slots/mismatch").exists()

        archive = path / "world.dump"
        keys = path / "keys.json"
        keys.write_text(
            json.dumps({1: secrets.token_hex(32), 2: secrets.token_hex(32)})
        )
        cmd = [*CLI, "world", "origin", "--port", "0", "--keys", str(keys)]
        with sp.Popen(cmd, env=env, stdout=sp.PIPE, text=True) as writer:
            try:
                ready = json.loads(writer.stdout.readline())
                assert (
                    ready["balance"]["active"] == 2
                    and ready["balance"]["members"] == 64
                )
                before = run("origin", "--status")[0]
                run(
                    "origin", "--port", "0", "--stop-at", "1", "--keys", keys, fail=True
                )
                run("origin", "--backup", archive)
                run("origin", "--backup", archive, fail=True)
                after = run("origin", "--inspect")[0]
                assert (
                    int(before["tick"]) <= after["history"]["tick"]
                    and after["history"]["fence"] == before["fence"]
                )
            finally:
                writer.send_signal(signal.SIGINT)
                code = writer.wait(timeout=15)
                assert code == 0
        run("origin", "--port", 0, "--stop-at", 1, fail=True)
        run("origin", "--restore", archive, fail=True)
        copy = run("recovery", "--restore", archive)
        read = run("recovery", "--verify")[-1]
        tick = read["history"]["tick"]
        assert int(before["tick"]) <= tick <= after["history"]["tick"]
        assert read["history"]["replayed"] == tick
        run("recovery", "--stop-at", tick + 15, "--port", 0, fail=True)
        run("recovery", "--stop-at", tick + 15, "--port", 0, "--keys", keys)
        run(
            "recovery",
            "--profile",
            "fleet",
            "--port",
            0,
            "--keys",
            keys,
            "--stop-at",
            tick + 17,
            fail=True,
        )
        run("recovery", "--port", 0, "--keys", keys, "--stop-at", tick + 15, fail=True)
        final = run("recovery", "--verify")[0]
        assert (
            final["history"]["tick"] == tick + 15
            and final["history"]["replayed"] == tick + 15
        )
        assert (
            run("origin", "--status")[0]["tick"] != str(tick + 15)
            or run("origin", "--status")[0]["fence"] == 1
        )
        assert not any(
            key in Path(str(archive) + ".json").read_text()
            for key in json.loads(keys.read_text()).values()
        )
        with archive.open("ab") as f:
            f.write(b"bad suffix")
        run("invalid", "--restore", archive, fail=True)
        assert not (path / "slots/invalid").exists()
        print(
            json.dumps(
                dict(
                    profile=ready["content"],
                    initial=before,
                    authored=trial,
                    recovered=read["history"],
                    resumed=final,
                    checks=[
                        "authored replay",
                        "genesis mismatch rejected",
                        "live backup",
                        "single writer",
                        "key enforcement",
                        "restore isolated",
                        "restore without statistics",
                        "replay",
                        "no stale advance",
                        "corrupt archive rejected",
                    ],
                )
            )
        )


if __name__ == "__main__":
    (ROOT / ".local").mkdir(mode=0o700, exist_ok=True)
    main()
