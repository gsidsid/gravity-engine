"""The runner must reject obsolete checks even if a pass for that name once existed."""

from contextlib import redirect_stdout
import hashlib
from io import StringIO
import json
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from tools.validation import suite as s

RECIPES = list(s.recipes())


class Tests(unittest.TestCase):
    def test_inventory_and_db_isolation(self):
        self.assertEqual(len({r.name for r in RECIPES}), len(RECIPES))
        self.assertFalse(s.plan([])["unmapped"])
        for r in RECIPES:
            argv = r.args()
            self.assertEqual(
                r.digest,
                hashlib.sha256(
                    json.dumps(argv[argv.index("--") + 1 :]).encode()
                ).hexdigest(),
            )
            if r.tier == "database":
                self.assertEqual(
                    r.command[:3], ("apps/host/disposable.sh", "cargo", "test")
                )
                self.assertIn("--ignored", r.command)
                self.assertIn("--test-threads=1", r.command)
            if r.tier == "native":
                self.assertNotIn("--ignored", r.command)

    def test_every_ignored_test_file_has_a_recipe(self):
        """Cargo reports ignored tests as a pass, so a forgotten file looks fine."""
        named = {
            (r.modules[0], name)
            for r in RECIPES
            if r.tier in ("database", "long")
            for flag, name in zip(r.command, r.command[1:])
            if flag == "--test"
        }
        found = set()
        for top in ("crates", "apps"):
            for path in (s.ROOT / top).glob("*/tests/**/*.rs"):
                if "#[ignore" in path.read_text():
                    package = path.relative_to(s.ROOT / top).parts[0]
                    folder = path.relative_to(s.ROOT / top / package / "tests")
                    if len(folder.parts) > 1:  # included by the target of that package
                        self.assertIn(package, {p for p, _ in named}, path)
                    else:
                        found.add((package, path.stem))
            for path in (s.ROOT / top).glob("*/src/**/*.rs"):
                self.assertNotIn("#[ignore", path.read_text(), path)
        self.assertEqual(found, named)

    def test_filters_fail_closed(self):
        self.assertEqual(
            [r.name for r in s.select(RECIPES, ["cosmos"], ["native"], [])],
            ["native-cosmos"],
        )
        for args in [
            (["not-a-module"], [], []),
            (["store"], ["native"], []),
            ([], ["unknown"], []),
            ([], [], ["typo"]),
            ([], [], ["native-runtime", "typo"]),
        ]:
            self.assertRaises(ValueError, s.select, RECIPES, *args)

    def test_never_resume_on_a_bad_or_stale_receipt(self):
        for recipe in s.select(
            RECIPES, [], [], ["native-runtime", "client-web", "database-store"]
        ):
            valid = dict(
                name=recipe.name,
                current=True,
                result="passed",
                modules=recipe.modules,
                gates=recipe.gates,
                path="unused",
            )
            payload = dict(
                exit_code=0, passed=1, failed=0, command_sha256=recipe.digest
            )

            def result(meta=None, stats=None):
                with patch.object(
                    s.coverage, "data", return_value=payload | (stats or {})
                ):
                    return s.status(recipe, {recipe.name: valid | (meta or {})})

            self.assertEqual(result(), "current")
            self.assertEqual(s.status(recipe, {}), "pending")
            self.assertEqual(result(dict(current=False)), "changed")
            for field in ["modules", "gates"]:
                self.assertEqual(result({field: []}), "scope")
            for state in ["changed", "failed", "empty"]:
                self.assertEqual(result(dict(result=state)), state)
            self.assertEqual(result(stats=dict(command_sha256="replaced")), "command")
            for values in [dict(passed=0), dict(passed=True), dict(passed=None)]:
                self.assertEqual(result(stats=values), "empty")
            for values in [dict(exit_code=1), dict(failed=1)]:
                self.assertEqual(result(stats=values), "failed")

    def test_freshest_receipt_beats_a_prior_pass(self):
        r = RECIPES[0]
        row = dict(
            name=r.name,
            modules=r.modules,
            gates=r.gates,
            current=True,
            path="new",
            result="failed",
        )
        with patch.object(s.coverage, "inventory", return_value={}), patch.object(
            s.desk,
            "receipts",
            return_value=[row, dict(row, path="old", result="passed")],
        ), patch.object(s.coverage, "data", return_value=dict(command_sha256=r.digest)):
            state = s.plan([r])
        self.assertEqual(state["pending"], [r.name])
        self.assertEqual(state["checks"][0]["receipt"], "new")
        self.assertEqual(state["checks"][0]["status"], "failed")

    def test_stop_resume_and_late_change(self):
        key = RECIPES[0].name
        absent = dict(pending=[key], unmapped=[])
        ok = dict(pending=[], unmapped=[])
        for flag, first, last, code, expected, count in [
            ([], ok, ok, 0, 0, 0),
            ([], absent, ok, 0, 0, 1),
            (["--fresh"], ok, ok, 0, 0, 1),
            ([], ok, absent, 0, 1, 0),
            (["--stop"], absent, absent, 1, 1, 1),
            ([], absent, ok, 1, 1, 1),
            ([], absent, dict(ok, unmapped=["new"]), 0, 1, 1),
        ]:
            with patch.object(
                sys, "argv", ["suite.py", "--name", key, "--run", *flag]
            ), patch.object(s, "plan", side_effect=[first, last]), patch.object(
                s.subprocess, "run", return_value=SimpleNamespace(returncode=code)
            ) as run, redirect_stdout(
                StringIO()
            ) as out:
                self.assertEqual(s.main(), expected)
                self.assertEqual(run.call_count, count)
                self.assertEqual(
                    json.loads(out.getvalue().splitlines()[-1])["executed"], count
                )


if __name__ == "__main__":
    unittest.main()
