"""Fly the session program through its Python client.

Set GRAVITY_SESSION to a built program to skip cargo.
"""

import json
import os
import subprocess
import sys
import unittest

from tools.session import ROOT, Session, SessionClosed, SessionError, build

FREE = ROOT / "examples/session/free-flight.json"


class PythonSession(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.binary = os.environ.get("GRAVITY_SESSION") or build()

    def open(self, scenario=FREE, **options):
        world = Session(scenario, binary=self.binary, **options)
        self.addCleanup(world.close)
        return world

    def test_guide_flight(self):
        """The flight in docs/agent-session.md, word for word."""
        guide = (ROOT / "docs/agent-session.md").read_text()
        code = guide.split("```python\n", 1)[1].split("```", 1)[0]
        env = dict(os.environ, PYTHONPATH=str(ROOT))
        code = code.replace(
            'Session("examples/session/free-flight.json")',
            f'Session("examples/session/free-flight.json", binary={self.binary!r})',
        )
        result = subprocess.run(
            [sys.executable, "-c", code],
            cwd=ROOT,
            env=env,
            capture_output=True,
            text=True,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        shown = guide.split("```text\n", 1)[1].split("```", 1)[0]
        self.assertEqual(result.stdout, shown)

    def test_errors_keep_the_world_and_a_dict_opens_it(self):
        scenario = dict(json.loads(FREE.read_text()), stop_tick=30)
        world = self.open(scenario)
        before = world.observe()
        with self.assertRaises(SessionError) as caught:
            world.step(ticks=31)
        self.assertEqual(caught.exception.code, "out_of_range")
        # An argument JSON cannot carry never reaches the program.
        with self.assertRaises(ValueError):
            world.act({"id": "x", "rtt_us": float("nan")})
        self.assertEqual(world.observe(), before)
        self.assertEqual(world.step(to_us=500_000)["tick"], 30)

    def test_branches_saves_and_closing(self):
        world = self.open()
        world.save("start")
        world.fork("other")
        world.step(ticks=5, branch="other")
        self.assertIsNone(world.compare("main", "other")["first_difference"])
        self.assertEqual(world.restore("start", branch="other")["tick"], 0)
        world.drop(branch="other", save="start")
        with self.assertRaises(ValueError):
            world.drop()
        self.assertEqual([b["name"] for b in world.describe()["branches"]], ["main"])
        self.assertEqual(world.close(), 0)
        with self.assertRaises(SessionClosed):
            world.observe()

    def test_a_program_that_cannot_start_is_reported(self):
        world = Session(ROOT / "missing.json", binary=self.binary)
        self.addCleanup(world.close)
        with self.assertRaises(SessionClosed):
            world.describe()

    def test_matches_the_run_scenario_command(self):
        """Needs cargo, because ./gravity checks that its own program is fresh."""
        if os.environ.get("GRAVITY_SESSION"):
            self.skipTest("run without GRAVITY_SESSION to compare with ./gravity")
        voyage = ROOT / "examples/experiment/voyage.json"
        run = subprocess.run(
            ["./gravity", "run-scenario", "--profile", "orbital", str(voyage)],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=True,
        )
        expected = json.loads(run.stdout)["results"][0]
        world = self.open(voyage, rules=expected["signature"]["rules"])
        seen = world.step(to_tick=120)
        self.assertEqual(seen["proof"], expected["proof"])
        self.assertEqual(seen["observation"], expected["final"])
        for key, value in expected["readings"].items():
            self.assertEqual(seen[key], value)


if __name__ == "__main__":
    unittest.main()
