"""Planted bad packages and files. Nothing here uses the network or Cargo."""

import contextlib
from hashlib import sha256
import io
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest import mock

from tools import supply_chain as sc

INDEX = "registry+https://github.com/rust-lang/crates.io-index"
IMAGE = b"\x89PNG\0image"


def crate(name="good", version="1.0.0", licence="MIT", source=INDEX, checksum="c1"):
    return dict(name=name, version=version, licence=licence, source=source, checksum=checksum)


class Project:
    """A small published project with one crate, one npm package and one image."""

    def __init__(self, root):
        self.root = Path(root)
        self.crates = [crate()]
        self.npm = {
            "node_modules/@scope/tool": dict(
                version="2.0.0",
                resolved=sc.NPM + "@scope/tool/-/tool-2.0.0.tgz",
                integrity="sha512-a",
                license="ISC",
                dev=True,
            )
        }
        self.policy = json.loads((sc.ROOT / sc.POLICY).read_text()) | dict(exceptions=[])
        self.assets = [
            dict(
                files={"art/*.png": sha256(IMAGE).hexdigest()},
                origin="Somewhere",
                terms="Free",
                third_party=True,
                credit="credits.txt",
            )
        ]
        self.yanked, self.deprecated, self.vulnerable = set(), {}, {}
        self.records = {}
        self.unbuilt = set()
        self.asked = []
        self.fresh = True
        self.write("art/a.png", IMAGE)
        self.write("credits.txt", b"Somewhere")
        subprocess.run(["git", "init", "-q", str(self.root)], check=True)

    def write(self, name, data):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)

    def metadata(self, root=None, offline=False):
        packages = [
            dict(
                name="secret-game",
                version="0.1.0",
                id="own",
                source=None,
                license=None,
                repository=None,
            )
        ]
        packages += [
            dict(
                name=c["name"], version=c["version"], id=c["name"], source=c["source"],
                license=c["licence"], repository=None,
            )
            for c in self.crates
        ]  # fmt: skip
        return dict(packages=packages, workspace_members=["own"])

    def built(self, root, offline):
        return {(c["name"], c["version"]) for c in self.crates} - self.unbuilt

    def get(self, url, body=None):
        self.asked.append(url + json.dumps(body))
        if url.startswith(sc.CRATES):
            return b"\n".join(
                json.dumps(
                    dict(vers=c["version"], cksum="c1", yanked=c["name"] in self.yanked)
                ).encode()
                for c in self.crates
                if url == sc.CRATES + sc.crate_path(c["name"])
            )
        if url.startswith(sc.NPM):
            row = dict(
                dist=dict(integrity="sha512-a"), deprecated=self.deprecated.get("@scope/tool")
            )
            return json.dumps(row).encode() if url == sc.NPM + "@scope%2Ftool/2.0.0" else None
        if url.endswith("querybatch"):
            answers = [
                dict(vulns=[dict(id=i) for i in self.vulnerable.get(q["package"]["name"], [])])
                for q in body["queries"]
            ]
            return json.dumps(dict(results=answers)).encode()
        return json.dumps(self.records.get(url.rpartition("/")[2], dict(summary="Broken"))).encode()

    def audit(self, **options):
        lock = '[[package]]\nname = "secret-game"\nversion = "0.1.0"\n'
        for c in self.crates:
            lock += f'[[package]]\nname = "{c["name"]}"\nversion = "{c["version"]}"\n'
            lock += "".join(f'{k} = "{c[k]}"\n' for k in ("source", "checksum") if c[k])
        self.write("Cargo.lock", lock.encode())
        npm = dict(lockfileVersion=3, packages={"": dict(name="secret-web")} | self.npm)
        self.write("web/package-lock.json", json.dumps(npm).encode())
        self.write(sc.POLICY, json.dumps(self.policy).encode())
        self.write(sc.ASSETS, json.dumps(self.assets).encode())
        if self.fresh:
            self.write(sc.INVENTORY, sc.inventory(self.metadata()).encode())
        return sc.audit(
            self.root, metadata=self.metadata, built=self.built, get=self.get, **options
        )


class SupplyChain(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.p = Project(folder.name)

    def fails(self, text, **options):
        report = self.p.audit(**options)
        self.assertEqual(report["status"], "invalid")
        self.assertEqual(len(report["errors"]), 1, report["errors"])
        self.assertIn(text, report["errors"][0])

    def passes(self, **options):
        report = self.p.audit(**options)
        self.assertEqual((report["status"], report["errors"]), ("ok", []))
        return report

    def test_a_clean_project_passes_and_keeps_its_own_names_private(self):
        report = self.passes()
        self.assertEqual(report["packages"], dict(cargo=1, npm=1))
        self.assertEqual(report["assets"], 1)
        self.assertTrue(self.p.asked)
        self.assertNotIn("secret", " ".join(self.p.asked))

    def test_licences(self):
        for licence, message in [
            ("GPL-3.0-only", "is under GPL-3.0-only"),
            ("MIT AND GPL-3.0-only", "is under MIT AND"),
            (None, "states no licence"),
            ("MIT OR", "malformed licence"),
        ]:
            with self.subTest(licence):
                self.p.crates = [crate(licence=licence)]
                self.fails("licence: cargo good 1.0.0 " + message, offline=True)

    def test_licence_expressions(self):
        allowed = {"MIT", "Zlib", "Apache-2.0 WITH LLVM-exception"}
        for text, want in {
            "MIT": True,
            "GPL-3.0-only OR MIT": True,
            "GPL-3.0-only/MIT": True,
            "GPL-3.0-only AND MIT": False,
            "GPL-3.0-only AND Zlib OR MIT": True,
            "GPL-3.0-only AND (Zlib OR MIT)": False,
            "Apache-2.0 WITH LLVM-exception": True,
            "Apache-2.0": False,
            "MIT WITH LLVM-exception": False,
        }.items():
            self.assertEqual(sc.permitted(text, allowed), want, text)
        for text in ("", "(MIT", "MIT)", "MIT Zlib", "AND MIT", "MIT WITH", "MIT OR OR Zlib"):
            with self.assertRaises(ValueError, msg=text):
                sc.permitted(text, allowed)

    def test_an_unknown_source_fails_and_its_name_is_not_sent(self):
        for source in (
            "registry+https://crates.example/index",
            "git+https://git.example/x#1",
            None,
        ):
            with self.subTest(source):
                self.p.crates = [crate(), crate("hidden-dep", source=source)]
                self.fails("source: cargo hidden-dep 1.0.0 comes from")
                self.assertNotIn("hidden-dep", " ".join(self.p.asked))
        self.p.crates = [crate()]
        for resolved in ("https://registry.npmjs.org.example/tool.tgz", None):
            with self.subTest(resolved):
                self.p.npm["node_modules/@scope/tool"]["resolved"] = resolved
                self.fails("source: npm @scope/tool 2.0.0 comes from")

    def test_a_missing_or_different_checksum_fails(self):
        self.p.crates = [crate(checksum=None)]
        self.fails("has no checksum")
        self.p.crates = [crate(checksum="c2")]
        self.fails("has a different checksum in the registry")

    def test_withdrawn_versions_fail(self):
        self.p.yanked = {"good"}
        self.fails("withdrawn: cargo good 1.0.0 was yanked")
        self.passes(offline=True)
        self.p.yanked = set()
        self.p.deprecated = {"@scope/tool": "use another"}
        self.fails("withdrawn: npm @scope/tool 2.0.0 is deprecated: use another")
        self.p.npm["node_modules/@scope/tool"]["version"] = "2.0.1"
        self.fails("is not in the registry")

    def test_known_vulnerabilities_fail(self):
        self.p.vulnerable = {"good": ["RUSTSEC-1", "GHSA-1"]}
        self.p.records = {"RUSTSEC-1": dict(summary="Bad", aliases=["GHSA-1"])}
        self.fails("advisory: cargo good 1.0.0 RUSTSEC-1 Bad")
        self.assertEqual(self.p.audit(offline=True)["registries"], "not checked")
        self.p.records["RUSTSEC-1"]["withdrawn"] = "2026-01-01T00:00:00Z"
        self.fails("GHSA-1 Broken")

    def test_later_pages_of_advisories_are_read(self):
        def get(url, body=None):
            if not url.endswith("querybatch"):
                return b'{"summary": "Late"}'
            token = body["queries"][0].get("page_token")
            return json.dumps(
                dict(results=[dict(vulns=[dict(id="X")]) if token else dict(next_page_token="t")])
            ).encode()

        self.assertEqual(sc.advisories([crate() | dict(kind="cargo")], get), {0: {"X": "Late"}})

    def test_an_unfinished_lookup_is_not_a_pass(self):
        for reply in (b"{}", b'{"results": []}', None):
            with self.assertRaises(sc.Unavailable):
                sc.advisories([crate() | dict(kind="cargo")], lambda url, body=None, r=reply: r)
        with self.assertRaises(sc.Unavailable):
            sc.fetch("https://elsewhere.example/x")
        output = io.StringIO()
        with (
            mock.patch.object(sc, "audit", side_effect=sc.Unavailable("no network")),
            contextlib.redirect_stdout(output),
        ):
            self.assertEqual(sc.main([]), 2)
        self.assertIn("no network", output.getvalue())

    def exception(self, **changes):
        return dict(
            rule="advisory", kind="cargo", package="good", finding="RUSTSEC-1", owner="me",
            reason="Not reachable",
        ) | changes  # fmt: skip

    def test_an_exception_covers_only_what_it_names(self):
        self.p.vulnerable = {"good": ["RUSTSEC-1"]}
        self.p.policy["exceptions"] = [self.exception()]
        self.assertEqual(self.passes()["exceptions"][0]["reason"], "Not reachable")
        self.p.vulnerable = {"good": ["RUSTSEC-1", "RUSTSEC-2"]}
        self.fails("RUSTSEC-2")
        self.p.vulnerable = {"good": ["RUSTSEC-1"]}
        self.p.policy["exceptions"][0]["version"] = "1.0.0"
        self.passes()
        self.p.crates = [crate(version="1.0.1")]
        self.assertIn("good 1.0.1 RUSTSEC-1", self.p.audit()["errors"][0])
        self.p.crates = [crate()]
        self.p.vulnerable = {"good": ["RUSTSEC-1", "RUSTSEC-10"]}
        self.fails("RUSTSEC-10")
        self.p.vulnerable = {}
        self.fails("exception for good no longer matches anything")
        self.passes(offline=True)

    def test_an_exception_needs_an_owner_and_a_reason(self):
        for field in ("owner", "reason"):
            self.p.policy["exceptions"] = [self.exception(**{field: " "})]
            self.fails(f"exception for good needs {field}")

    def test_an_exception_ends_when_its_condition_does(self):
        self.p.vulnerable = {"good": ["RUSTSEC-1"]}
        self.p.policy["exceptions"] = [self.exception(not_built=True)]
        self.p.unbuilt = {("good", "1.0.0")}
        self.passes()
        self.p.unbuilt = set()
        self.assertIn("advisory: cargo good 1.0.0 RUSTSEC-1 Broken", self.p.audit()["errors"][0])
        self.p.vulnerable = {}
        tool = self.p.npm["node_modules/@scope/tool"]
        tool["license"] = "MPL-2.0"
        self.p.policy["exceptions"] = [
            self.exception(
                rule="licence", kind="npm", package="@scope/*", finding="is under MPL-2.0",
                dev_only=True,
            )
        ]  # fmt: skip
        self.passes()
        for longer in ("MPL-2.0 AND GPL-3.0-only", "MPL-2.0-no-copyleft-exception"):
            tool["license"] = longer
            self.assertIn(f"npm @scope/tool 2.0.0 is under {longer}", self.p.audit()["errors"][0])
        tool["license"] = "MPL-2.0"
        del tool["dev"]
        self.assertIn("licence: npm @scope/tool", self.p.audit()["errors"][0])

    def test_assets(self):
        self.p.write("art/b.glb", b"model")
        self.fails("art/b.glb has no stated origin")
        self.p.assets.append(
            dict(files={"art/b.glb": None}, origin="Us", terms="Ours", third_party=False)
        )
        self.passes()
        self.p.assets[1].update(third_party=True, credit="credits.txt")
        self.fails("art/b.glb needs a SHA-256")
        self.p.assets.pop()
        (self.p.root / "art/b.glb").unlink()
        self.p.write("art/a.png", IMAGE + b"2")
        self.fails("art/a.png changed since")
        self.p.write("art/a.png", IMAGE)
        self.p.assets[0]["files"]["art/gone.mp3"] = "0"
        self.fails("art/gone.mp3 is listed but")
        del self.p.assets[0]["files"]["art/gone.mp3"]
        self.p.assets[0]["terms"] = ""
        self.fails("needs terms")
        self.p.assets[0].update(terms="Free", credit="missing.txt")
        self.fails("missing.txt is named as a credit")

    def test_a_hidden_binary_is_found_and_an_ignored_one_is_not(self):
        self.p.write("notes.txt", b"a" * 9000 + b"\0")
        self.fails("notes.txt has no stated origin")
        self.p.write(".gitignore", b"notes.txt\n")
        self.passes()

    def test_a_stale_inventory_fails(self):
        self.p.fresh = False
        self.p.write(sc.INVENTORY, b"[]")
        self.fails("is out of date")
        self.passes(write=True)

    def test_an_unread_lockfile_fails(self):
        self.p.write("plugin/yarn.lock", b"")
        self.fails("plugin/yarn.lock is a lockfile this check does not read")


if __name__ == "__main__":
    unittest.main()
