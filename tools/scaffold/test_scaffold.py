"""Generator checks that need no build. `tools.scaffold.verify` runs Cargo."""

import io
import json
import os
from pathlib import Path
import shutil
import signal
import subprocess
import sys
import tempfile
import tomllib
import unittest
from contextlib import redirect_stderr, redirect_stdout
from unittest import mock

from tools import scaffold
from tools.scaffold import __main__ as cli
from tools.scaffold.verify import snapshot

SUMMARY = "Meters fuel at a depot."
SHARED = [
    scaffold.LOCK,
    scaffold.INDEX,
    scaffold.GATES,
    scaffold.INPUTS,
    scaffold.RECIPES,
]


class Scaffold(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Read once. Someone may save one of these files while the tests run.
        paths = [scaffold.ROOT / path for path in [*SHARED, "Cargo.toml"]]
        for group in scaffold.GROUPS:
            paths += (scaffold.ROOT / group).glob("*/Cargo.toml")
        cls.live = {p.relative_to(scaffold.ROOT): p.read_bytes() for p in paths}

    def put(self, path, raw):
        (self.root / path).parent.mkdir(parents=True, exist_ok=True)
        (self.root / path).write_bytes(raw)

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name).resolve()
        for path, raw in self.live.items():
            self.put(path, raw)
        for folder in ("examples/orbital", "profiles"):
            (self.root / folder).mkdir(parents=True)
        self.before = snapshot(self.root)

    def unchanged(self):
        after = snapshot(self.root)
        paths = self.before.keys() | after.keys()
        self.assertEqual(
            [p for p in sorted(paths) if self.before.get(p) != after.get(p)], []
        )

    def create(self, name="fuel-depot", **kwargs):
        return scaffold.create(self.root, name, SUMMARY, **kwargs)

    def run_cli(self, *args):
        out, err = io.StringIO(), io.StringIO()
        with mock.patch.object(scaffold, "ROOT", self.root):
            with redirect_stdout(out), redirect_stderr(err):
                code = cli.main(list(args))
        return code, out.getvalue(), err.getvalue()

    def test_a_dry_run_is_the_default_and_writes_nothing(self):
        code, out, _ = self.run_cli("new", "fuel-depot")
        self.assertEqual(code, 0)
        self.assertIn('+name = "gravity-fuel-depot"', out)
        self.assertIn("Nothing was written", out)
        self.unchanged()
        self.create()
        self.before = snapshot(self.root)
        code, out, _ = self.run_cli("remove", "fuel-depot")
        self.assertEqual(code, 0)
        self.assertIn('-name = "gravity-fuel-depot"', out)
        self.unchanged()

    def test_the_written_plan_is_the_one_that_was_shown(self):
        code, shown, _ = self.run_cli("new", "fuel-depot", "--json")
        plan = json.loads(shown)
        self.assertEqual((code, plan["written"]), (0, False))
        texts = {p: (self.root / p).read_text() for p in plan["entries"]}
        code, done, _ = self.run_cli("new", "fuel-depot", "--write", "--json")
        done = json.loads(done)
        self.assertEqual((code, done["written"]), (0, True))
        for key in ("files", "entries", "patch"):
            self.assertEqual(plan[key], done[key])
        for path, sha in plan["files"].items():
            self.assertEqual(scaffold.digest((self.root / path).read_bytes()), sha)
        for path, added in plan["entries"].items():
            now = (self.root / path).read_text()
            self.assertEqual(now.replace(added, "", 1), texts[path])

    def test_registrations_are_well_formed(self):
        # Names that sort first, between and last among the locked packages.
        for name in ("aa", "fuel-depot", "zz"):
            self.create(name, gate="G14")
        lock = tomllib.loads((self.root / scaffold.LOCK).read_text())["package"]
        order = [(p["name"], p["version"]) for p in lock]
        self.assertEqual([n for n, _ in order], sorted(n for n, _ in order))
        rows = json.loads((self.root / scaffold.GATES).read_text())
        [row] = [r for r in rows if "fuel-depot" in r["modules"]]
        self.assertEqual(row["id"], "G14")
        for path in (scaffold.INPUTS, scaffold.RECIPES):
            compile((self.root / path).read_text(), str(path), "exec")
        index = (self.root / scaffold.INDEX).read_text()
        self.assertIn(f"[fuel-depot](../crates/fuel-depot): {SUMMARY}", index)
        # Any order of removal gives back the original.
        for name in ("fuel-depot", "zz", "aa"):
            scaffold.remove(self.root, name)
        self.unchanged()

    def test_bad_names_and_options_are_refused(self):
        bad = ["", "a", "A", "Fuel", "2fuel", "fuel_depot", "-fuel", "fuel-", "a--b"]
        bad += ["../fuel", "/tmp/fuel", "fuel/depot", "fuel depot", "fuél", "fuel\n"]
        bad += ["x" * 33, "a.b", "target", "dist", "timers", "readme"]
        for name in bad:
            with self.subTest(name), self.assertRaises(scaffold.Refused):
                self.create(name)
        for summary in ("short", "x" * 121, "two\nlines here", 'a "quoted" word'):
            with self.subTest(summary), self.assertRaises(scaffold.Refused):
                scaffold.create(self.root, "fuel-depot", summary)
        with self.assertRaisesRegex(scaffold.Refused, "unknown work package"):
            self.create(gate="G99")
        self.unchanged()
        self.assertEqual(self.run_cli("new", "../fuel", "--write")[0], 2)
        self.assertEqual(self.run_cli("remove", "../fuel", "--write")[0], 2)
        self.unchanged()

    def test_names_in_use_are_refused(self):
        (self.root / "docs/Harbor.md").write_text("a guide")
        (self.root / "profiles/ferry.toml").write_text("")
        (self.root / "crates/half-made").mkdir()
        self.before = snapshot(self.root)
        # A crate, an app, a program inside another package, an example, a guide
        # in other letter case, a profile and an unfinished folder.
        names = ["flight", "host", "view", "orbital", "harbor", "ferry", "half-made"]
        for name in names:
            with self.subTest(name), self.assertRaises(scaffold.Refused):
                self.create(name)
        self.unchanged()
        self.create()
        self.before = snapshot(self.root)
        with self.assertRaisesRegex(scaffold.Refused, "already used"):
            self.create()
        self.unchanged()

    def test_links_out_of_the_workspace_are_refused(self):
        with tempfile.TemporaryDirectory() as outside:
            for folder in ("profiles", "examples", "docs", ".local"):
                here, kept = self.root / folder, self.root / "kept"
                if here.exists():
                    here.rename(kept)
                    shutil.copytree(kept, outside, dirs_exist_ok=True)
                here.symlink_to(outside)
                there = snapshot(Path(outside))
                with self.subTest(folder), self.assertRaisesRegex(
                    scaffold.Refused, "is a link"
                ):
                    self.create()
                self.assertEqual(snapshot(Path(outside)), there)
                here.unlink()
                if kept.exists():
                    kept.rename(here)
        self.unchanged()

    def steps(self, action):
        seen = []
        with mock.patch.object(scaffold, "checkpoint", seen.append):
            action()
        return seen

    def test_a_failure_at_any_step_leaves_nothing(self):
        steps = self.steps(self.create)
        scaffold.remove(self.root, "fuel-depot")
        self.unchanged()
        self.assertEqual(len(steps), 10)
        for step in steps:
            for error in (OSError("disk full"), KeyboardInterrupt()):

                def fail(at, step=step, error=error):
                    if at == step and fail.armed:
                        fail.armed = False
                        raise error

                fail.armed = True
                with self.subTest(step), mock.patch.object(
                    scaffold, "checkpoint", fail
                ):
                    with self.assertRaises(type(error)):
                        self.create()
                self.assertFalse(fail.armed)
                self.unchanged()

    def child(self, action, step, number):
        """Run the tool in its own process and signal it at one step."""
        code = f"""
import os, signal, sys
from pathlib import Path
from tools import scaffold
from tools.scaffold.__main__ import main
scaffold.ROOT = Path({str(self.root)!r})
def checkpoint(at):
    if at == {step!r}:
        scaffold.checkpoint = lambda at: None
        os.kill(os.getpid(), {int(number)})
scaffold.checkpoint = checkpoint
sys.exit(main([{action!r}, "fuel-depot", "--write"]))
"""
        return subprocess.run(
            [sys.executable, "-B", "-c", code], cwd=scaffold.ROOT, capture_output=True
        )

    def test_a_signal_undoes_the_run(self):
        steps = self.steps(self.create)
        scaffold.remove(self.root, "fuel-depot")
        for step in (steps[0], steps[5], steps[-1]):
            for number in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
                with self.subTest(step, number=number):
                    done = self.child("new", step, number)
                    self.assertEqual(done.returncode, 130, done.stderr)
                    self.assertIn(b"Nothing was left behind", done.stderr)
                    self.unchanged()

    def test_the_next_run_undoes_a_killed_one(self):
        steps = self.steps(self.create)
        scaffold.remove(self.root, "fuel-depot")
        for step in steps:
            with self.subTest(step):
                done = self.child("new", step, signal.SIGKILL)
                self.assertEqual(done.returncode, -signal.SIGKILL)
                self.assertEqual(scaffold.pending(self.root), "fuel-depot")
                # Even a refused request cleans up first.
                with self.assertRaises(scaffold.Refused):
                    scaffold.remove(self.root, "never-made")
                self.unchanged()
        # A dry run says what happened, and the same request simply works.
        self.child("new", steps[6], signal.SIGKILL)
        code, _, err = self.run_cli("new", "fuel-depot")
        self.assertEqual(code, 2)
        self.assertIn("A run for fuel-depot is unfinished", err)
        code, out, _ = self.run_cli("new", "fuel-depot", "--write")
        self.assertEqual(code, 0)
        self.assertIn("First undid an unfinished run for fuel-depot", out)
        scaffold.remove(self.root, "fuel-depot")
        self.unchanged()
        self.child("new", steps[6], signal.SIGKILL)
        self.assertEqual(self.create()["recovered"], "fuel-depot")
        scaffold.remove(self.root, "fuel-depot")
        self.unchanged()

    def test_a_killed_removal_is_finished_by_the_next_run(self):
        self.create()
        steps = self.steps(lambda: scaffold.remove(self.root, "fuel-depot"))
        self.unchanged()
        self.assertEqual(len(steps), 9)
        for step in steps:
            with self.subTest(step):
                self.create()
                self.child("remove", step, signal.SIGKILL)
                code, out, err = self.run_cli("remove", "fuel-depot", "--write")
                self.assertEqual((code, err), (0, ""))
                self.assertIn("Removed 8 files", out)
                self.unchanged()

    def test_other_work_is_never_overwritten_or_removed(self):
        # Someone else makes the same path, or saves a shared file, mid-run.
        def meanwhile(change, step):
            def act(at):
                if at == step:
                    change()

            return mock.patch.object(scaffold, "checkpoint", act)

        theirs = self.root / "examples/fuel-depot"
        with meanwhile(theirs.mkdir, "place examples/fuel-depot"):
            with self.assertRaisesRegex(scaffold.Refused, "appeared during the run"):
                self.create()
        self.assertTrue(theirs.is_dir())
        theirs.rmdir()
        self.unchanged()

        shared = self.root / scaffold.INDEX
        edited = shared.read_text() + "\nA line from another worker.\n"
        with meanwhile(lambda: shared.write_text(edited), "replace docs/README.md"):
            with self.assertRaisesRegex(scaffold.Refused, "changed during the run"):
                self.create()
        self.assertEqual(shared.read_text(), edited)
        shared.write_bytes(self.live[scaffold.INDEX])
        self.unchanged()

    def test_later_edits_elsewhere_survive_a_removal(self):
        self.create()
        shared = self.root / scaffold.INDEX
        original = self.live[scaffold.INDEX].decode()
        shared.write_text(shared.read_text() + "\nLater work.\n")
        scaffold.remove(self.root, "fuel-depot")
        self.assertEqual(shared.read_text(), original + "\nLater work.\n")

    def test_a_module_with_work_in_it_is_not_removed(self):
        crate = self.root / "crates/fuel-depot"

        def edit(path, old="", new="// mine\n"):
            path = self.root / path
            path.write_text(path.read_text().replace(old, new, 1))

        changes = {
            "changed crates/fuel-depot/src/lib.rs": lambda: edit(crate / "src/lib.rs"),
            "added crates/fuel-depot/src/more.rs": lambda: (
                crate / "src/more.rs"
            ).write_text(""),
            "added crates/fuel-depot/data": (crate / "data").mkdir,
            "missing docs/fuel-depot.md": (self.root / "docs/fuel-depot.md").unlink,
            "changed entry in tools/coverage/coverage_sources.py": lambda: edit(
                scaffold.INPUTS, '"examples/fuel-depot",', '"examples/other",'
            ),
        }
        for problem, change in changes.items():
            with self.subTest(problem):
                self.create()
                change()
                held = snapshot(self.root)
                with self.assertRaisesRegex(scaffold.Refused, problem):
                    scaffold.remove(self.root, "fuel-depot")
                self.assertEqual(snapshot(self.root), held)
                for unit in scaffold.units("fuel-depot"):
                    path = self.root / unit
                    (
                        shutil.rmtree(path)
                        if path.is_dir()
                        else path.unlink(missing_ok=True)
                    )
                for path in SHARED:
                    self.put(path, self.live[path])
                self.unchanged()
        with self.assertRaisesRegex(scaffold.Refused, "not a generated module"):
            scaffold.remove(self.root, "flight")

    def test_a_module_that_others_depend_on_is_not_removed(self):
        self.create()
        manifest = self.root / "crates/berthing/Cargo.toml"
        original = manifest.read_text()
        path = '{ path = "../fuel-depot" }'
        for text in (
            f"[dependencies.gravity-fuel-depot]\npath = '../fuel-depot'",
            f"[build-dependencies]\ngravity-fuel-depot = {path}",
            f"[target.'cfg(unix)'.dev-dependencies]\ndepot = {path}",
            "[target.x.dependencies]\nd = { package = 'gravity-fuel-depot', version = '0' }",
        ):
            with self.subTest(text):
                manifest.write_text(f"[package]\nname = 'gravity-berthing'\n{text}\n")
                held = snapshot(self.root)
                code, _, err = self.run_cli("remove", "fuel-depot", "--write")
                self.assertEqual(code, 2)
                self.assertIn(
                    "crates/berthing/Cargo.toml depends on gravity-fuel-depot", err
                )
                self.assertEqual(self.run_cli("remove", "fuel-depot")[0], 2)
                self.assertEqual(snapshot(self.root), held)
        manifest.write_text(original)
        # The workspace can name it for every member, and so can a nested package.
        shared = self.root / "Cargo.toml"
        nested = self.root / "examples/orbital/Cargo.toml"
        workspace = shared.read_text()
        entry = 'gravity-fuel-depot = { path = "crates/fuel-depot" }\n'
        opening = "[workspace.dependencies]\n"
        self.assertIn(opening, workspace)
        shared.write_text(workspace.replace(opening, opening + entry))
        nested.write_text("[dependencies]\nx = { path = '../../crates/fuel-depot' }\n")
        with self.assertRaises(scaffold.Refused) as refused:
            scaffold.remove(self.root, "fuel-depot")
        for path in ("  Cargo.toml", "  examples/orbital/Cargo.toml"):
            self.assertIn(f"{path} depends on", str(refused.exception))
        shared.write_text(workspace)
        nested.unlink()
        scaffold.remove(self.root, "fuel-depot")
        self.unchanged()

    def test_only_one_run_writes_at_a_time(self):
        with scaffold.workspace_lock(self.root) as journal:
            with self.assertRaisesRegex(scaffold.Refused, "another scaffold run"):
                self.create()
            journal.finish()
        self.unchanged()

    def test_an_empty_module_list_is_not_confused_with_the_next(self):
        here = self.root / scaffold.GATES
        rows = json.loads(here.read_text())
        rows[3]["modules"] = []
        here.write_text(json.dumps(rows, indent=2) + "\n")
        self.before = snapshot(self.root)
        with self.assertRaisesRegex(scaffold.Refused, "expected layout"):
            self.create(gate=rows[3]["id"])
        self.unchanged()

    def test_a_changed_layout_is_refused(self):
        for path, marker in {
            scaffold.INDEX: "| Capability |",
            scaffold.RECIPES: "NATIVE = {",
            scaffold.INPUTS: "EXTRAS = {",
            scaffold.GATES: '"modules": [',
        }.items():
            with self.subTest(path):
                here = self.root / path
                source = here.read_text()
                here.write_text(
                    source.replace(marker, marker[:-1] + " " + marker[-1].lower() + " ")
                )
                self.before = snapshot(self.root)
                with self.assertRaisesRegex(scaffold.Refused, "expected layout|cannot"):
                    self.create()
                self.unchanged()
                here.write_text(source)

    @unittest.skipUnless(shutil.which("rustfmt"), "rustfmt is not installed")
    def test_every_name_length_is_already_formatted(self):
        for name in ("aa", "zz", "a-b-c", "x" * scaffold.LONGEST):
            files = scaffold.contents(name, SUMMARY)
            for path, raw in files.items():
                self.assertNotRegex(raw.decode(), r"@[A-Z]+@")
                if path.endswith(".rs"):
                    result = subprocess.run(
                        ["rustfmt", "--edition", "2024", "--check"],
                        input=raw,
                        capture_output=True,
                    )
                    with self.subTest(path):
                        self.assertEqual((result.returncode, result.stdout), (0, b""))


if __name__ == "__main__":
    unittest.main()
