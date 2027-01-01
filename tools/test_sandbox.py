"""Local preview routing and startup. No downloads or GPU required."""

import argparse
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from urllib.request import urlopen

from tools import sandbox
from tools.preview import play


class SandboxTest(unittest.TestCase):
    def arguments(self, *flags):
        parser = argparse.ArgumentParser()
        sandbox.register(parser.add_subparsers())
        return parser.parse_args(["sandbox", *flags])

    def test_desktop_and_webgpu_serve_the_same_local_renderer(self):
        for flags in [("--webgpu", "--open"), ("--desktop",), ("--webgpu", "--desktop")]:
            with patch("tools.commands.deps"), patch("tools.commands.call") as command, \
                    patch.object(play, "serve") as serve:
                sandbox.run(self.arguments(*flags, "--port", "5191"))
                self.assertEqual(command.call_args_list[0].args, ("tools/wasm.sh",))
                self.assertEqual(command.call_args.args, ("npm", "run", "build", "--prefix", "apps/web"))
                serve.assert_called_once_with(Path("apps/web/dist"), 5191, "--desktop" in flags, "--open" in flags)

    def test_regular_launch_is_unchanged(self):
        with patch("tools.commands.deps") as deps, patch("subprocess.run") as run:
            sandbox.run(self.arguments("--open"))
        deps.assert_called_once_with()
        self.assertEqual(run.call_args.args[0][-2:], ["--open", "/sandbox.html"])
        self.assertEqual(run.call_args.kwargs["cwd"], Path("apps/web"))

    def test_preview_is_release_only(self):
        for flags in [("--webgpu", "--dev"), ("--desktop", "--port", "65536")]:
            with self.assertRaises(ValueError):
                sandbox.run(self.arguments(*flags))

    def test_failed_local_build_cannot_serve_a_stale_release(self):
        with patch("tools.commands.deps"), patch.object(play, "serve") as serve, \
                patch("tools.commands.call", side_effect=subprocess.CalledProcessError(1, ["tools/wasm.sh"])):
            with self.assertRaises(subprocess.CalledProcessError):
                sandbox.run(self.arguments("--webgpu"))
            serve.assert_not_called()

    def test_upgrade_from_webgl_installs_renderer_dependencies_before_building(self):
        with patch("tools.commands.deps"), patch("tools.commands.call") as command, \
                patch.object(Path, "is_dir", return_value=True), patch.object(Path, "is_file", return_value=False), \
                patch.object(play, "serve"):
            sandbox.run(self.arguments("--webgpu"))
        self.assertEqual(command.call_args_list[0].args, ("npm", "ci", "--prefix", "apps/web", "--no-audit", "--no-fund"))
        self.assertEqual(command.call_args_list[1].args, ("tools/wasm.sh",))

    def test_checkout_server_is_offline_and_loopback_only(self):
        with TemporaryDirectory() as folder:
            site = Path(folder) / "apps/web/dist"
            site.mkdir(parents=True)
            (site / "sandbox.html").write_text("flight")
            (site / "worker.wasm").write_bytes(b"worker")

            def check(address):
                self.assertTrue(address.startswith("http://127.0.0.1:"))
                with urlopen(address, timeout=3) as response:
                    self.assertEqual(response.read(), b"flight")
                with urlopen(address.replace("sandbox.html", "worker.wasm"), timeout=3) as response:
                    self.assertEqual(response.headers.get_content_type(), "application/wasm")

            with patch("subprocess.run") as process, patch.object(play, "desktop", side_effect=check):
                play.serve(site, 0, True, False)
                process.assert_not_called()


if __name__ == "__main__":
    unittest.main()
