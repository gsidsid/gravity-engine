"""No Cargo invocation, even for the CLI status checks."""

import contextlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from . import main


class ProfileTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(contextlib.chdir(self.enterContext(tempfile.TemporaryDirectory())))
        self.spec = Path("profiles/demo.toml")
        for folder in ("profiles", "docs", "examples", "crates/demo/src"):
            Path(folder).mkdir(parents=True)
        self.spec.write_text(
            """version=1
summary="Demo profile"
package="gravity-demo"
kind="bin"
target="gravity-demo"
features=[]
fixture="examples/input.json"
docs="docs/demo.md"
request="gravity_demo::Input"
report="gravity_demo::Report"
edit=["time"]
observe=["log"]
units=["us"]
events="log"
"""
        )
        Path("crates/demo/Cargo.toml").write_text('[package]\nname="gravity-demo"')
        Path("crates/demo/src/main.rs").write_text("fn main() {}")
        Path("examples/input.json").write_text('{"time":1}')
        self.doc = Path("docs/demo.md")
        self.doc.write_text(
            "[example](../examples/input.json)\n./gravity run-scenario --profile demo examples/input.json"
        )
        self.meta = {
            "packages": [
                dict(
                    name="gravity-demo",
                    features={},
                    manifest_path=str(Path("crates/demo/Cargo.toml").resolve()),
                    targets=[
                        dict(
                            kind=["bin"],
                            name="gravity-demo",
                            src_path=str(Path("crates/demo/src/main.rs").resolve()),
                        )
                    ],
                )
            ]
        }

    def report(self, expected):
        output = io.StringIO()
        with patch("tools.profile_audit.metadata", return_value=self.meta), contextlib.redirect_stdout(
            output
        ):
            self.assertEqual(main(), expected)
        return json.loads(output.getvalue())

    def test_valid_and_no_doc_execution(self):
        self.doc.write_text(self.doc.read_text() + '\npython3 -c \'open("danger", "w")\'\n')
        result = self.report(0)
        self.assertEqual(result["status"], "ok")
        self.assertEqual(result["local_links"], 1)
        self.assertEqual(result["profiles"][0]["profile"], "demo")
        self.assertFalse(Path("danger").exists())

    def test_missing_fixture_and_restore(self):
        fixture = Path("examples/input.json")
        fixture.unlink()
        self.assertIn("missing fixture", self.report(1)["errors"][0]["error"])
        fixture.write_text('{"time":2}')
        self.assertEqual(self.report(0)["errors"], [])

    def test_wrong_cargo_target(self):
        self.spec.write_text(self.spec.read_text().replace('target="gravity-demo"', 'target="wrong"'))
        self.assertIn("target", self.report(1)["errors"][0]["error"])

    def test_link_typo(self):
        self.doc.write_text("[sample](../examples/typo.json)")
        self.assertIn("typo.json", self.report(1)["errors"][0]["error"])

    def test_missing_docs(self):
        self.doc.unlink()
        self.assertIn("docs/demo.md", self.report(1)["errors"][0]["error"])

    def test_broken_commands(self):
        self.doc.write_text(
            "cargo run -p gravity-demo --bin missing\n./gravity describe --module missing\n./gravity run-scenario --profile missing"
        )
        self.assertEqual(len(self.report(1)["errors"]), 3)

    def test_broken_source(self):
        Path("crates/demo/src/main.rs").unlink()
        self.assertIn("main.rs", self.report(1)["errors"][0]["error"])
