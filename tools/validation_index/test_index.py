"""The index must show bad, missing and unsupported evidence instead of passing over it."""

from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
import json
from pathlib import Path
import shutil
import tempfile
import unittest

from tools.validation_index import index

LIMIT = {"source": "check.py", "pattern": r"error < {number}"}


def entry(**changes):
    return {
        "id": "a",
        "group": "thermal",
        "title": "Heating",
        "packages": ["G15"],
        "comparison": "independent",
        "reference": "other program",
        "report": "r.json",
        "record": "output",
        "samples": {"path": "runs/*", "each": True, "of": "runs"},
        "measurements": [
            {
                "quantity": "skin",
                "unit": "K",
                "limit": LIMIT,
                "select": {"path": "runs/*/skin_k", "at_least": 2},
            }
        ],
    } | changes


ROW = entry()["measurements"][0]


class Case(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name) / "checkout"
        self.root.mkdir()
        self.write("check.py", "assert error < 1e-3\n")
        self.write(
            "r.json", '{"runs": {"60": {"skin_k": 1e-5}, "120": {"skin_k": -2e-5}}}'
        )

    def write(self, name, text):
        (self.root / name).write_text(text)

    def build(self, experiments=None, gaps=(), left_out=(), watch=None):
        data = {
            "version": 1,
            "gaps": list(gaps),
            "left_out": list(left_out),
            "watch": watch or {},
            "experiments": [entry()] if experiments is None else experiments,
        }
        self.write("sources.json", json.dumps(data))
        return index.build(self.root, self.root / "sources.json")

    def one(self, **changes):
        report = self.build([entry(**changes)])
        return report, report["experiments"][0]["measurements"][0]

    def refused(self, reason, **changes):
        report, row = self.one(**changes)
        self.assertEqual(row["status"], "unreadable")
        self.assertRegex(row["problem"], reason)
        self.assertFalse(report["ok"])

    def cli(self, *args):
        out, err = StringIO(), StringIO()
        with redirect_stdout(out), redirect_stderr(err):
            code = index.main(["--root", str(self.root), *map(str, args)])
        return code, out.getvalue(), err.getvalue()


class Evidence(Case):
    def test_largest_magnitude_sample_size_and_paths_are_kept(self):
        report, row = self.one()
        self.assertEqual(
            (row["status"], row["maximum"], row["values"]), ("within", 2e-5, 2)
        )
        self.assertEqual(row["limit"]["value"], 1e-3)
        self.assertEqual(row["limit"]["source"], "check.py")
        e = report["experiments"][0]
        self.assertEqual(
            (e["samples"], e["report"], e["revision"]), (2, "r.json", None)
        )
        self.assertTrue(report["ok"])

    def test_excessive_result_fails(self):
        self.write(
            "r.json", '{"runs": {"60": {"skin_k": 1e-5}, "120": {"skin_k": 0.5}}}'
        )
        report, row = self.one()
        self.assertEqual((row["status"], row["maximum"]), ("exceeds", 0.5))
        self.assertFalse(report["ok"])
        code, out, _ = self.cli("--sources", self.root / "sources.json")
        self.assertEqual(code, 1)
        self.assertIn("EXCEEDS", out)

    def test_a_value_on_the_limit_follows_the_original_comparison(self):
        self.write(
            "r.json", '{"runs": {"60": {"skin_k": 0.001}, "120": {"skin_k": 0}}}'
        )
        self.assertEqual(self.one()[1]["status"], "exceeds")
        row = entry()["measurements"][0] | {"limit": LIMIT | {"inclusive": True}}
        self.assertEqual(self.one(measurements=[row])[1]["status"], "within")

    def test_missing_and_malformed_reports(self):
        for text, reason in [
            ('{"runs": {"60": {"skin_k": 1e-5}', "not valid JSON"),
            ("", "not valid JSON"),
            ("[" * 200_000, "not valid JSON"),
            ('{"runs": {}}', "nothing to read"),
            ('{"other": 1}', "runs is missing"),
            (
                '{"runs": {"60": {"skin_k": 1}, "120": {}}}',
                "nothing to read under runs/120",
            ),
            (
                '{"runs": {"60": {"skin_k": 1}, "120": {"core_k": 1}}}',
                "120/skin_k is missing",
            ),
            ('{"runs": {"60": {"skin_k": 1e-5}}}', "1 of 2 expected"),
            ('{"runs": {"60": {"skin_k": NaN}, "120": {"skin_k": 1}}}', "nonfinite"),
            ('{"runs": {"60": {"skin_k": 1e999}, "120": {"skin_k": 1}}}', "nonfinite"),
            (
                '{"runs": {"60": {"skin_k": "1"}, "120": {"skin_k": 1}}}',
                "expected a number",
            ),
            (
                '{"runs": {"60": {"skin_k": true}, "120": {"skin_k": 1}}}',
                "expected a number",
            ),
            (
                '{"runs": {"60": {"skin_k": null}, "120": {"skin_k": 1}}}',
                "expected a number",
            ),
            (
                '{"runs": {"60": {"skin_k": 9, "skin_k": 0}, "120": {"skin_k": 0}}}',
                "duplicate",
            ),
        ]:
            with self.subTest(text[:60]):
                self.write("r.json", text)
                self.refused(reason)
        (self.root / "r.json").write_bytes(b"\xff\xfe")
        self.refused("not UTF-8")
        (self.root / "r.json").unlink()
        self.refused("No such file")

    def test_reports_outside_the_checkout_are_refused(self):
        outside = self.root.parent / "r.json"
        outside.write_text((self.root / "r.json").read_text())
        self.refused("outside", report="../r.json")
        (self.root / "link.json").symlink_to(outside)
        self.refused("outside", report="link.json")

    def test_a_truncated_log_is_not_a_smaller_sample(self):
        row = {
            "quantity": "p",
            "unit": "m",
            "limit": LIMIT,
            "select": {"pattern": r"Errors {number} m", "at_least": 2},
        }
        log = dict(
            report="log",
            samples={"pattern": r"(\d+) cases", "of": "cases"},
            measurements=[row],
        )
        self.write("log", "24 cases\nErrors 1e-6 m\nErrors 3e-6 m\n")
        report, seen = self.one(**log)
        self.assertEqual((seen["status"], seen["maximum"]), ("within", 3e-6))
        self.assertEqual(report["experiments"][0]["samples"], 24)
        for text, reason in [
            ("24 cases\nErrors 1e-6 m\n", "1 of 2 expected"),
            ("Errors 1e-6 m\nErrors 3e-6 m\n", "no match"),
            ("0 cases\nErrors 1e-6 m\nErrors 3e-6 m\n", "sample size 0"),
            ("24 cases\nErrors nan m\nErrors 3e-6 m\n", "'nan m'"),
            ("24 cases\nErrors 1e999 m\nErrors 3e-6 m\n", "nonfinite"),
            ("24 cases\nErrors many m\nErrors 3e-6 m\n", "'many m'"),
        ]:
            with self.subTest(text):
                self.write("log", text)
                self.refused(reason, **log)


class Limits(Case):
    def test_a_moved_or_disputed_limit_is_not_guessed(self):
        for text, reason in [
            ("assert error <= bound\n", "no match"),
            ("assert error < bound\n", "'bound'"),
            ("error < 1e-3\nerror < 1e-2\n", "several limits"),
            ("error < 0\n", "limit of 0"),
        ]:
            with self.subTest(text):
                self.write("check.py", text)
                self.refused(reason)
                # The recorded error is still shown.
                self.assertEqual(self.one()[1]["maximum"], 2e-5)

    def test_a_limit_is_read_whole_or_not_at_all(self):
        for text, value in [
            ("1E-8", 1e-8),
            ("1e-8", 1e-8),
            ("1.5e+2", 150),
            ("5.", 5),
            (".5 and other < 2", 0.5),
            ("2)", 2),
            ("2, (key, value)", 2),
            ("2  # in metres", 2),
            ("2  # or * less", 2),
            ("2;", 2),
        ]:
            with self.subTest(text):
                self.write("check.py", f"assert error < {text}\nassert True\n")
                self.assertEqual(self.one()[1]["limit"]["value"], value)
        for text in (
            "1_0e-9",
            "1e-3 * 1e-5",
            "1e-3*1e-5",
            "1e-3) * 1e-5",
            "1e-3 / 10",
            "1e-3 - x",
            "1e-3 if fast else 1",
            "1e-3 or loose",
            "1e-3 is True",
            "1e-3 not in x",
            "(1e-3",
            "0x10",
            "1e-3f64",
            "1.2.3",
            "1e",
            "1e-3  # note\n    * 1e-5",
            "1e-3 \\\n    * 1e-5",
            "1e-3 \\\n    or loose",
            "LIMIT",
        ):
            with self.subTest(text):
                self.write("check.py", f"assert (error < {text}\n)\n")
                self.refused("where a plain number is expected")
                # A second, readable copy of the limit does not hide the first.
                self.write("check.py", f"error < {text}\nerror < 1e-3\n")
                self.refused("where a plain number is expected")

    def test_a_limit_can_require_equality(self):
        equal = {"source": "check.py", "equality": r"assert seen == ceil\(known\*10\)"}
        row = {
            "quantity": "onset",
            "unit": "us",
            "limit": equal,
            "select": {
                "path": "runs/*/seen",
                "exact": {"path": "runs/*/known", "scale": 10},
            },
        }
        self.write("check.py", "assert seen == ceil(known*10)\n")
        self.write("r.json", '{"runs": {"60": {"seen": 13, "known": 1.21}}}')
        self.assertEqual(self.one(measurements=[row])[1]["status"], "within")
        self.write("r.json", '{"runs": {"60": {"seen": 14, "known": 1.21}}}')
        seen = self.one(measurements=[row])[1]
        self.assertEqual((seen["status"], seen["maximum"]), ("exceeds", 1))
        self.write("check.py", "assert seen <= known\n")
        self.refused("no match", measurements=[row])

    def test_unknown_limit_and_internal_checks_are_not_passes(self):
        row = entry()["measurements"][0] | {"limit": None}
        report, seen = self.one(measurements=[row])
        self.assertEqual((seen["status"], seen["limit"]), ("no-limit", None))
        self.assertTrue(report["ok"])
        self.assertEqual(self.one(comparison="internal")[1]["status"], "no-comparison")
        self.write("check.py", "error < 1e-9\n")
        self.assertEqual(self.one(comparison="internal")[1]["status"], "exceeds")

    def test_unknown_sample_size_is_shown(self):
        self.one(samples={"of": "frames"})
        _, out, _ = self.cli("--sources", self.root / "sources.json")
        self.assertIn("samples unknown (frames)", out)


class LeftOut(Case):
    REASON = {"report": "r.json", "figures": "Core", "reason": "no truth"}

    def setUp(self):
        super().setUp()
        run = '{"skin_k": 1e-5, "core_error_k": 9, "speed": 3}'
        self.write("r.json", f'{{"runs": {{"60": {run}, "120": {run}}}}}')

    def status(self, **kwargs):
        report = self.build(**kwargs)
        return report["ok"], [(o["status"], o["problem"]) for o in report["left_out"]]

    def test_an_error_nobody_mentions_fails(self):
        ok, found = self.status()
        self.assertFalse(ok)
        self.assertEqual(
            found, [("unlisted", "runs/120/core_error_k, runs/60/core_error_k")]
        )
        _, out, _ = self.cli("--sources", self.root / "sources.json")
        self.assertIn("UNLISTED runs/120/core_error_k", out)

    def test_an_error_need_not_be_a_number_to_be_noticed(self):
        for value in ('"9.0"', "null", "[1, 2]", "true"):
            with self.subTest(value):
                run = f'{{"skin_k": 1e-5, "core_error_k": {value}}}'
                self.write("r.json", f'{{"runs": {{"60": {run}, "120": {run}}}}}')
                ok, found = self.status()
                self.assertFalse(ok)
                self.assertEqual(found[0][0], "unlisted")

    def test_a_stated_reason_is_shown_and_accepted(self):
        listed = [self.REASON | {"paths": ["runs/*/core_error_k"]}]
        self.assertEqual(self.status(left_out=listed), (True, [("left-out", None)]))
        code, out, _ = self.cli("--sources", self.root / "sources.json")
        self.assertEqual(code, 0)
        self.assertIn("Core: no truth", out)
        # Names that do not say "error" can be watched too.
        ok, found = self.status(left_out=listed, watch={"r.json": ["runs/*/*"]})
        self.assertFalse(ok)
        self.assertEqual(found[1], ("unlisted", "runs/120/speed, runs/60/speed"))

    def test_a_stale_or_unexplained_entry_fails(self):
        both = self.REASON | {"paths": ["runs/**", "gone/*"]}
        self.assertEqual(
            self.status(left_out=[both]),
            (False, [("unreadable", "gone/* is not in the report")]),
        )
        for bad in ({"reason": ""}, {"report": "other.json"}):
            with self.assertRaises(index.Unreadable):
                self.build(left_out=[self.REASON | bad])


class Gaps(Case):
    def gap(self, **changes):
        return {
            "id": "g",
            "group": "impulse",
            "title": "Landing",
            "packages": ["G10"],
            "missing": "a reference",
            "related": ["check.py"],
            "measurements": [{"quantity": "impulse", "unit": "N s", "limit": LIMIT}],
        } | changes

    def test_source_files_never_count_as_a_comparison(self):
        report = self.build(gaps=[self.gap()])
        row = report["gaps"][0]["measurements"][0]
        self.assertEqual((row["status"], row["maximum"]), ("no-comparison", None))
        self.assertEqual(row["limit"]["value"], 1e-3)
        self.assertEqual(report["counts"]["within"], 1)
        args = ("--sources", self.root / "sources.json")
        self.assertEqual(self.cli(*args)[0], 0)
        self.assertEqual(self.cli(*args, "--require-known")[0], 1)
        self.assertEqual(self.cli(*args, "--require-known", "--group", "thermal")[0], 0)

    def test_stale_pointer_fails(self):
        report = self.build(gaps=[self.gap(related=["gone.rs"])])
        self.assertEqual(report["gaps"][0]["measurements"][0]["status"], "unreadable")
        self.assertFalse(report["ok"])


class Sources(Case):
    def test_unusable_index_is_an_error(self):
        for experiments in (
            [entry(), entry()],
            [entry(group="other")],
            [entry(comparison="certified")],
            [entry(measurements=[])],
            [entry(measurements=[ROW | {"limit": LIMIT | {"pattern": "< (.*)"}}])],
            [entry(measurements=[ROW | {"select": {"pattern": "at {number}"}}])],
            [{"id": "a"}],
        ):
            with self.assertRaises(index.Unreadable):
                self.build(experiments)
        self.write("sources.json", "{")
        code, out, err = self.cli("--sources", self.root / "sources.json")
        self.assertEqual((code, out), (2, ""))
        self.assertIn("index unusable", err)
        # Nothing to show is not success either.
        self.assertFalse(self.build([])["ok"])


class Recorded(Case):
    """The real index, on copies of the real reports."""

    def setUp(self):
        super().setUp()
        data = json.loads(index.SOURCES.read_text())
        names = {e["report"] for e in data["experiments"]}
        for e in data["experiments"] + data["gaps"]:
            names |= {m["limit"]["source"] for m in e["measurements"] if m["limit"]}
            names |= set(e.get("related", []))
        for name in names:
            (self.root / name).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(index.ROOT / name, self.root / name)

    def test_every_group_has_outside_evidence_and_every_figure_is_readable(self):
        report = index.build(self.root)
        self.assertEqual(report["counts"]["unreadable"], 0)
        for group in index.GROUPS:
            self.assertTrue(
                any(
                    m["status"] == "within"
                    for e in report["experiments"]
                    if e["group"] == group
                    for m in e["measurements"]
                ),
                group,
            )
        code, out, _ = self.cli("--json")
        self.assertEqual(json.loads(out), report)
        self.assertEqual(code, 0 if report["ok"] else 1)

    def test_any_indexed_error_can_exceed_its_limit(self):
        """Raise each shown JSON figure in turn. None may be ignored."""
        data = json.loads(index.SOURCES.read_text())
        raised = 0
        for e in data["experiments"]:
            for m in e["measurements"]:
                if "path" not in m["select"] or not m["limit"]:
                    continue
                files = index.Files(self.root)
                report = files.json(e["report"])
                *parents, last = m["select"]["path"].split("/")
                index.follow(report, parents)[-1][last] = 1e6
                files.cache[e["report"]] = json.dumps(report).encode()
                with self.subTest(f"{e['id']} {m['quantity']}"):
                    self.assertEqual(index.measure(files, e, m)["status"], "exceeds")
                raised += 1
        self.assertGreater(raised, 40)

    def test_one_bad_run_in_a_real_report_is_caught(self):
        path = self.root / "evidence/surface/independent.json"
        data = json.loads(path.read_text())
        data["entries"]["bare"]["computed"]["120"]["errors"]["skin_k"] = 0.5
        path.write_text(json.dumps(data))
        rows = [
            m
            for e in index.build(self.root)["experiments"]
            if e["id"] == "entry"
            for m in e["measurements"]
        ]
        self.assertEqual(
            [m["quantity"] for m in rows if m["status"] == "exceeds"],
            ["skin temperature"],
        )
        self.assertEqual(self.cli()[0], 1)


if __name__ == "__main__":
    unittest.main()
