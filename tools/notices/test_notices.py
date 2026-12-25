"""Planted missing notices. Nothing here runs Cargo or reads the installed toolchain."""

import contextlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest import mock

from tools import notices

LONG = "Permission is granted to anyone. " * 10
TREE = """gravity-worker v0.1.0 (/work/apps/worker)
one v1.0.0
gravity-aero v0.1.0 (/work/crates/aero)
two v2.0.0+build
one v1.0.0 (*)

"""
# The paths that the linked parts of the Rust 1.90.0 library leave in a program.
LIBRARY = (
    "addr2line-0.25.0 adler2-2.0.1 cfg-if-1.0.1 gimli-0.32.0 hashbrown-0.15.4 libc-0.2.174"
    " memchr-2.7.5 miniz_oxide-0.8.9 object-0.37.1 rustc-demangle-0.1.25"
).split()
PAGE = """<p><b>File/Directory:</b> <code>.</code></p>
<p><b>License:</b> MIT</p>
<p><b>Copyright:</b> The Rust Project</p>
<h2>Out-of-tree</h2>
<h3>📦 cfg-if-1.0.1</h3><p><b>License:</b> MIT</p>
<summary><code>LICENSE</code></summary> <pre>Alex &#38; others</pre>
<h3>📦 cc-1.2.0</h3><p><b>License:</b> MIT</p>
<summary><code>LICENSE</code></summary> <pre>Build only</pre>
"""


class Notices(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)

    def problem(self, text, call, *args):
        with self.assertRaises(notices.Problem) as e:
            call(*args)
        self.assertIn(text, str(e.exception))

    def test_features_come_from_the_build_scripts(self):
        for bundle, expected in (("web", "trajectory"), ("sdk", "predictive")):
            script = (notices.ROOT / notices.BUNDLES[bundle][2]).read_text()
            self.assertIn(expected, notices.features_of(bundle, script).split(","))
            self.problem("no longer states", notices.features_of, bundle, "cargo build")
            self.problem("no longer states", notices.features_of, bundle, script * 2)

    def test_only_linked_external_crates_are_listed(self):
        self.assertEqual(
            notices.linked(TREE, Path("/work")), [("one", "1.0.0"), ("two", "2.0.0+build")]
        )
        for line in (
            "macro v1.0.0 (proc-macro)",
            "fork v1.0.0 (https://git.example/fork#1)",
            "near v1.0.0 (/work-elsewhere/near)",
        ):
            self.problem("not a crates.io package", notices.linked, TREE + line, Path("/work"))

    def test_every_notice_in_a_crate_is_found(self):
        for name, text in {
            "LICENSE-MIT": "a\r\nb  \r\n\r\n",
            "NOTICE": "n",
            "src/vendored/COPYING.md": "c",
            "LICENSES/Apache-2.0.txt": "d",
            "README.md": "no",
            "src/license.rs": "no",
        }.items():
            path = self.root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(text.encode())
        self.assertEqual(
            notices.crate_notices(self.root),
            [
                ("LICENSE-MIT", "a\nb"),
                ("NOTICE", "n"),
                ("LICENSES/Apache-2.0.txt", "d"),
                ("src/vendored/COPYING.md", "c"),
            ],
        )

    def test_notices_inside_source_comments_are_found(self):
        terms = "Copyright (c) 2005 A Person\n\nRedistribution and use in source and binary forms"
        slashes = "".join(f"// {line}".rstrip() + "\n" for line in terms.splitlines())
        for name, text in {
            "src/a.rs": slashes + "fn a() {}\n// Redistribute the load\n",
            "src/b.rs": "fn b() {}\n/*\n * " + terms.replace("\n", "\n * ") + "\n */\n",
            "src/c.rs": "/// Permission to use, copy and modify is freely granted\n",
            "src/d.js": "/* This is public domain software */",
            "src/e.rs": "// Copyright 2014 The Project. See the COPYRIGHT\n// file. Licensed under MIT\n",
            "src/f.rs": "/* copyright Some Body. */ // A copyright notice\n",
            "src/g.rs": 'let s = "Copyright 1999 Not Acomment";\n',
            "tests/h.rs": slashes.replace("A Person", "A Tester"),
        }.items():
            path = self.root / name
            path.parent.mkdir(exist_ok=True)
            path.write_text(text)
        texts, holders = notices.source_notices(self.root)
        self.assertEqual([f for f, _ in texts], ["src/a.rs", "src/c.rs", "src/d.js"])
        self.assertEqual(texts[0][1], terms)
        self.assertEqual(holders, ["Copyright 2014 The Project", "copyright Some Body"])

    def texts(self, elected, licence="MIT OR Apache-2.0"):
        return notices.with_texts(
            "one", "1.0.0", licence, self.root, elected, {"Apache-2.0": "Apache text"}
        )

    def test_a_crate_without_a_licence_text_fails_by_name(self):
        self.problem("one 1.0.0 ships no licence text", self.texts, {})
        (self.root / "LICENSE").write_text("MIT OR Apache-2.0")
        self.problem("one 1.0.0 ships no licence text", self.texts, {})
        (self.root / "LICENSE").write_text(LONG)
        self.assertEqual(self.texts({})[1], "MIT OR Apache-2.0")

    def test_an_entry_covers_a_missing_text_only_while_it_fits(self):
        entry = {"one": dict(licence="Apache-2.0", reason="Ships none")}
        texts, licence = self.texts(entry)
        self.assertEqual(texts, [("Apache-2.0.txt", "Apache text")])
        self.assertIn("used here under Apache-2.0", licence)
        self.problem("does not match", self.texts, entry, "MIT")
        self.problem("does not match", self.texts, entry, "MIT AND Apache-2.0")
        self.problem("does not match", self.texts, {"one": dict(licence="MIT", reason=" ")})
        (self.root / "LICENSE").write_text(LONG)
        self.problem("now ships a licence", self.texts, entry)

    def library(self, rlibs, unlinked=()):
        return notices.standard_library(
            PAGE, {"MIT": "MIT text"}, set(rlibs), dict.fromkeys(unlinked, "why")
        )

    def test_the_standard_library_is_covered(self):
        rust, part = self.library(["std", "core", "cfg_if"])
        self.assertEqual(rust["holders"], ["Copyright The Rust Project"])
        self.assertEqual(rust["texts"], [("MIT.txt", "MIT text")])
        self.assertEqual(part["name"], "cfg-if 1.0.1 (inside the standard library)")
        self.assertEqual(part["texts"], [("LICENSE", "Alex & others")])
        self.problem("does not cover new-part", self.library, ["cfg_if", "new_part"])
        self.assertEqual(len(self.library(["cfg_if", "new_part"], ["new-part"])), 2)
        self.problem("gone is in", self.library, ["cfg_if"], ["gone"])
        self.problem("new layout", notices.standard_library, "<html>", {}, set(), {})

    def native(
        self, target="x86_64-unknown-linux-gnu", release="rustc 1.90.0", rlibs=(), **changes
    ):
        choice = dict(version="1.0.0", offered="MIT OR Apache-2.0", reason="Left out")
        native = dict(
            release="1.90.0",
            targets=["x86_64-unknown-linux-gnu"],
            on_page=["cfg-if"],
            elected={
                "apache": choice | dict(licence="Apache-2.0"),
                "mit-one": choice | dict(licence="MIT"),
            },
            not_linked={"getopts": "Tests only"},
        )
        texts = {"mit-one": [("LICENSE-APACHE", "no"), ("LICENSE-MIT", "Copyright Someone")]}
        return notices.native_library(
            target, release, set(rlibs), dict(native=native | changes), PAGE,
            {"MIT": "Bare MIT", "Apache-2.0": "Apache text"}, lambda name: texts.get(name, []),
        )  # fmt: skip

    def test_the_library_of_a_linux_program_is_the_same_on_every_machine(self):
        parts = self.native()
        self.assertEqual(
            [p["name"].split(" (")[0] for p in parts[1:]],
            ["cfg-if 1.0.1", "apache 1.0.0", "mit-one 1.0.0"],
        )
        self.assertEqual(parts[2]["texts"], [("Apache-2.0.txt", "Apache text")])
        self.assertEqual(parts[3]["texts"], [("LICENSE-MIT", "Copyright Someone")])
        self.assertIn("used here under MIT", parts[3]["licence"])
        installed = ["std", "cfg_if", "apache", "mit_one", "getopts"]
        self.assertEqual(self.native(rlibs=installed), parts)
        with self.assertRaisesRegex(notices.Problem, "differ on extra"):
            self.native(rlibs=[*installed, "extra"])
        with self.assertRaisesRegex(notices.Problem, "differ on apache"):
            self.native(rlibs=[r for r in installed if r != "apache"])

    def test_the_library_crates_have_the_names_a_program_shows(self):
        entries = json.loads((notices.ROOT / notices.ENTRIES).read_text())
        page = PAGE.partition("<h3>")[0] + "".join(
            f"<h3>📦 {n}</h3><p><b>License:</b> MIT</p>"
            "<summary><code>LICENSE</code></summary> <pre>text</pre>"
            for n in LIBRARY
            if n.rpartition("-")[0] in entries["native"]["on_page"]
        )
        installed = {n.rpartition("-")[0].replace("-", "_") for n in LIBRARY}
        installed |= {n.replace("-", "_") for n in entries["native"]["not_linked"]}
        parts = notices.native_library(
            "x86_64-unknown-linux-gnu", "rustc 1.90.0", installed, entries, page,
            {"Apache-2.0": "Apache text"}, lambda name: [("LICENSE-MIT", name)],
        )  # fmt: skip
        text = notices.render(parts, "f", "rustc 1.90.0")
        binary = self.root / "server"
        for name in LIBRARY:
            binary.write_bytes(f"\0/rust/deps/{name}/src/lib.rs".encode())
            self.assertEqual(notices.check_binary(binary, "n", text), 1)
        self.assertEqual(len(parts), len(LIBRARY) + 1)

    def test_a_linux_library_nobody_described_is_refused(self):
        entry = dict(version="1.0.0", offered="MIT", licence="MIT", reason="Left out")
        for text, changes in {
            "is not one of": dict(target="x86_64-unknown-linux-musl"),
            "describes the library of rustc 1.90.0": dict(release="rustc 1.91.0"),
            "does not cover missing": dict(on_page=["missing"]),
            "does not match": dict(elected={"x": entry | dict(licence="Apache-2.0")}),
            "x is under MIT": dict(elected={"x": entry | dict(reason="")}),
            "no MIT text for x": dict(elected={"x": entry}),
        }.items():
            with self.assertRaisesRegex(notices.Problem, text):
                self.native(**changes)

    def run_program(self, *args, made=("one 1.0.0\n", 1, "rustc 1.90.0")):
        output = io.StringIO()
        fake = dict(side_effect=made) if isinstance(made, Exception) else dict(return_value=made)
        with (
            mock.patch.object(notices, "generate_program", **fake) as call,
            contextlib.redirect_stdout(output),
            contextlib.redirect_stderr(io.StringIO()),
        ):
            code = notices.main(["--package", "server", *args])
        return code, json.loads(output.getvalue()), call.call_args

    def test_one_command_writes_the_notices_of_a_program(self):
        path, binary = self.root / "n.txt", self.root / "server"
        args = ["--features", "a,b", "--target", "t", "--output", str(path)]
        code, report, call = self.run_program(*args)
        self.assertEqual((code, report["crates"]), (0, {str(path): 1}))
        self.assertEqual(call.args[1:], ("server", "a,b", "t"))
        self.assertEqual(path.read_text(), "one 1.0.0\n")
        self.assertEqual(self.run_program(*args, made=notices.Problem("one has none"))[0], 1)
        self.assertFalse(path.exists(), "an earlier file must not outlive a failure")
        self.assertEqual(self.run_program(*args, "--binary", str(binary))[0], 2)
        binary.write_bytes(b"/index.crates.io-1f/two-2.0.0/src")
        code, report, _ = self.run_program(*args, "--binary", str(binary))
        self.assertIn("contains two 2.0.0", report["error"])
        self.assertFalse(path.exists())
        binary.write_bytes(b"/index.crates.io-1f/one-1.0.0/src")
        self.assertEqual(self.run_program(*args, "--binary", str(binary))[1]["seen_in_binary"], 1)
        missing = ["--target", "t", "--output", str(self.root / "no/n.txt")]
        self.assertEqual(self.run_program(*missing)[0], 2)

    def test_incomplete_or_mixed_options_are_refused(self):
        for args in (
            ["--package", "p", "--target", "t"],
            ["--package", "p", "--output", "o"],
            ["--package", "p", "--target", "t", "--output", "o", "--write"],
            ["--target", "t"],
            ["--binary", "b"],
        ):
            with self.assertRaises(SystemExit), contextlib.redirect_stderr(io.StringIO()):
                notices.main(args)

    def test_each_text_appears_once_and_names_its_users(self):
        parts = [
            dict(name=f"{n} 1.0.0", licence="MIT", holders=[], texts=[("LICENSE", t)])
            for n, t in [("one", "same  text"), ("two", "same\ntext"), ("three", "other")]
        ]
        text = notices.render(parts, "f", "rustc 1")
        self.assertEqual(text.count("same"), 1)
        self.assertIn("[1] LICENSE\nUsed by: one 1.0.0, two 1.0.0\n", text)
        self.assertIn("three 1.0.0\n  Licence: MIT\n  Texts: [2]", text)

    def test_crates_are_read_from_a_built_file(self):
        data = (
            b"\0/index.crates.io-1949cf/two-words-2.0.1+b/src/lib.rs"
            b"\0/rust/deps/dlmalloc-0.2.10/src/x.rs"
        )
        self.assertEqual(notices.seen(data), {"two-words 2.0.1+b", "dlmalloc 0.2.10"})

    def run_main(self, texts, *args):
        made = {b: (t, 1) for b, t in zip(notices.BUNDLES, texts, strict=True)}
        output = io.StringIO()
        with (
            mock.patch.object(notices, "ROOT", self.root),
            mock.patch.object(notices, "generate", return_value=(made, "rustc 1.90.0")),
            contextlib.redirect_stdout(output),
        ):
            code = notices.main(list(args))
        return code, json.loads(output.getvalue())

    def test_check_and_write(self):
        paths = [self.root / b[1] for b in notices.BUNDLES.values()]
        for path in paths:
            path.parent.mkdir(parents=True)
        web, sdk = texts = [f"Compiler: rustc 1.90.0\n\n{n} 1.0.0\n" for n in ("one", "two")]
        self.assertEqual(self.run_main(texts)[0], 1)
        self.assertEqual(self.run_main(texts, "--write")[0], 0)
        self.assertEqual([p.read_text() for p in paths], texts)
        self.assertEqual(self.run_main(texts)[0], 0)
        for k, path in enumerate(paths):
            changed = [t + "new 2.0.0\n" * (i == k) for i, t in enumerate(texts)]
            code, report = self.run_main(changed)
            self.assertEqual(code, 1)
            self.assertIn(
                f"{notices.BUNDLES[('web', 'sdk')[k]][1]} is out of date", report["error"]
            )
            path.write_text(texts[k].replace("1.90.0", "1.89.0"))
            self.assertIn("made with rustc 1.89.0", self.run_main(texts)[1]["error"])
            path.write_text(texts[k])

    def test_built_files_are_compared_with_their_own_notices(self):
        wasm = self.root / "x.wasm"
        for path, text in zip(
            notices.BUNDLES.values(), ("one 1.0.0\n", "two 2.0.0\n"), strict=True
        ):
            (self.root / path[1]).parent.mkdir(parents=True)
            (self.root / path[1]).write_text(text)
        texts = ["one 1.0.0\n", "two 2.0.0\n"]
        for option, own, other in (
            ("--wasm", "one-1.0.0", "two-2.0.0"),
            ("--sdk-wasm", "two-2.0.0", "one-1.0.0"),
        ):
            wasm.unlink(missing_ok=True)
            self.assertEqual(self.run_main(texts, option, str(wasm))[0], 2)
            wasm.write_bytes(f"/index.crates.io-1f/{own}/src".encode())
            code, report = self.run_main(texts, option, str(wasm))
            self.assertEqual((code, list(report["seen_in_wasm"].values())), (0, [1]))
            wasm.write_bytes(f"/index.crates.io-1f/{other}/src".encode())
            report = self.run_main(texts, option, str(wasm))[1]
            self.assertIn(f"contains {other.replace('-', ' ')}", report["error"])
            wasm.write_bytes(b"stripped")
            self.assertIn(
                "shows no crate names", self.run_main(texts, option, str(wasm))[1]["error"]
            )

    def test_an_unfinished_run_is_not_a_pass(self):
        with (
            mock.patch.object(notices, "generate", side_effect=notices.Unavailable("no cargo")),
            contextlib.redirect_stdout(io.StringIO()),
        ):
            self.assertEqual(notices.main([]), 2)


if __name__ == "__main__":
    unittest.main()
