"""Static repository checks in memory and in an unindexed, temporary checkout."""

from pathlib import Path
import subprocess
import tempfile
import unittest

from tools import repository as audit


class RepositoryTests(unittest.TestCase):
    def setUp(self):
        self.modules = {"demo": dict(path="crates/demo", implemented=True, issue=None)}
        self.recipes = [
            audit.suite.Recipe("native-demo", "native", ("demo",), ("G01",), ("probe",))
        ]
        self.packages = [dict(id=key) for key in sorted(audit.WORK)]
        self.mapping = [dict(p, modules=["demo"]) for p in self.packages]
        self.sections = {key: ["1.1"] for key in audit.WORK}
        self.owners = {"crates/demo"}

    def errors(self):
        return audit.check_modules(
            self.modules,
            self.recipes,
            self.packages,
            self.mapping,
            self.sections,
            self.owners,
        )

    def test_all_required_links(self):
        self.assertEqual(self.errors(), [])
        self.modules["new"] = dict(
            path="apps/new", implemented=False, issue="missing import"
        )
        self.assertCountEqual(
            self.errors(),
            [
                "new: no implementation found",
                "new: missing import",
                "new: no work package",
                "new: no verification recipe",
                "docs/README.md: missing link to apps/new",
            ],
        )

    def test_incomplete_and_duplicate_package_ids(self):
        self.packages[0]["id"] = "G02"
        self.mapping.pop()
        self.mapping[1]["modules"] = []
        self.sections.pop("G21")
        errors = self.errors()
        for key in ("G01", "G02", "G21", "G26"):
            self.assertTrue(any(key in err for err in errors), errors)
        self.assertIn("G02: no modules mapped", errors)

    def test_deleted_module(self):
        self.modules.clear()
        self.assertIn("demo: unknown module in checks or work map", self.errors())

    def test_checkout_links_ignore_generated_content_and_code(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            subprocess.run(["git", "init", "-q", str(root)], check=True)

            def put(key, value):
                page = root / key
                page.parent.mkdir(exist_ok=True, parents=True)
                page.write_text(value)

            put(".gitignore", ".local/\n*.log\nnode_modules/\n")
            for folder in (
                ".local",
                "apps/web/node_modules",
                "evidence/progress",
                "examples/debrief/expected",
            ):
                put(folder + "/ignored.md", "[private](not-a-path)")
            put("crates/demo/Cargo.toml", "")
            put("docs/my file.md", "")
            put(
                "docs/README.md",
                """[demo](../crates/demo#src) [fixture](my%20file.md "title")
[external](https://example.org) [ignored](../evidence/result.log) [section](#demo)
![missing](missing.png) [bad](../../outside.md)
[ref]: <my file.md>
```md
[example](example.md)
```
`[sample](sample.md)`
""",
            )
            errors, owners, count = audit.check_links(root)
            self.assertEqual(count, 3)
            self.assertIn("crates/demo", owners)
            self.assertCountEqual(
                errors,
                [
                    "docs/README.md:3 missing: missing.png",
                    "docs/README.md:3 outside checkout: ../../outside.md",
                ],
            )
            self.assertFalse((root / ".git/index").exists())


if __name__ == "__main__":
    unittest.main()
