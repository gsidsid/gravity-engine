"""Check artifact lookup without building packages or starting a world."""

import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

ROOT = Path(__file__).resolve().parents[1]


class TargetPaths(unittest.TestCase):
    def test_cli_artifacts_share_cargo_output(self):
        # Import in fresh processes because the launcher resolves paths at startup.
        probe = """
from tools import commands, world, workshop
import json
print(json.dumps([commands.RUN, str(world.BINARY), str(workshop.RUST)]))
"""
        with TemporaryDirectory(prefix="gravity output ") as temp:
            for primary, fallback, expected in [
                (None, None, "target"),
                ("", "alternative dir", "alternative dir"),
                ("relative dir", "other", "relative dir"),
                (temp, "other", temp),
            ]:
                with self.subTest(primary=primary, fallback=fallback):
                    env = os.environ.copy()
                    for key, value in (
                        ("CARGO_TARGET_DIR", primary),
                        ("CARGO_BUILD_TARGET_DIR", fallback),
                    ):
                        if value is None:
                            env.pop(key, None)
                        else:
                            env[key] = value
                    paths = json.loads(
                        subprocess.check_output(
                            [sys.executable, "-c", probe], cwd=ROOT, env=env
                        )
                    )
                    target = (ROOT / expected).resolve()
                    self.assertEqual(
                        list(map(Path, paths)),
                        [
                            target / "debug/scenario",
                            target / "release/gravity-universe",
                            target / "release/gravity-workshop",
                        ],
                    )


if __name__ == "__main__":
    unittest.main()
