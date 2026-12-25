"""Debriefs of real saved reports, and of the same reports after damage."""

import copy
import json
import os
from pathlib import Path
import subprocess
import sys
import unittest

from tools.debrief import FORMAT, Unreadable, debrief, kilograms, markdown, seconds

REPORTS = Path("examples/debrief/reports")
EXPECTED = Path("examples/debrief/expected")
EPOCH = 9_007_199_254_740_993  # 2**53 + 1, which a float cannot hold.


def raw(name):
    return (REPORTS / f"{name}.json").read_bytes()


def saved(name):
    return json.loads(raw(name))


def read(value):
    return debrief(json.dumps(value).encode())


def command(*args, **kwargs):
    return subprocess.run(
        [sys.executable, "-m", "tools.debrief", *args], capture_output=True, **kwargs
    )


class Debrief(unittest.TestCase):
    def refused(self, kind, value, reason):
        with self.assertRaises(Unreadable) as caught:
            debrief(value if isinstance(value, bytes) else json.dumps(value).encode())
        self.assertEqual(caught.exception.kind, kind)
        self.assertIn(reason, str(caught.exception))

    def test_successful_run(self):
        out = debrief(raw("voyage"))
        self.assertEqual((out["format"], out["status"]), (FORMAT, "ok"))
        self.assertEqual(out["operation"], "run-scenario")
        self.assertEqual(out["omitted"], [])
        [m] = out["missions"]
        self.assertEqual(m["epoch_us"], str(EPOCH))
        self.assertNotEqual(int(float(m["epoch_us"])), EPOCH)
        self.assertEqual(
            m["burns"],
            [
                dict(
                    plan="drift",
                    burn="push",
                    state="FINISHED",
                    ignited_us="500123",
                    ended_us="1400123",
                    duration_us="900000",
                    spent_mg=1_620_000,
                )
            ],
        )
        self.assertEqual(
            m["propellant"],
            dict(
                spent_mg=1_620_000,
                ended_burns_mg=1_620_000,
                other_mg=0,
                left_mg=958_380_000,
            ),
        )
        self.assertEqual(m["horizon"]["requested_tick"], 120)
        self.assertTrue(m["horizon"]["complete"])
        self.assertEqual(m["checks"], dict(passed=6, failed=[]))
        # A single run was never compared, which is not the same as no difference.
        self.assertNotIn("first_difference", m)
        self.assertIn("first_difference", m["omitted"])

    def test_cancellation_reports_actual_use_not_the_plan(self):
        [m] = debrief(raw("cancelled"))["missions"]
        push, trim = m["burns"]
        self.assertEqual((push["state"], push["reason"]), ("INTERRUPTED", "CANCELLED"))
        self.assertEqual((push["ignited_us"], push["ended_us"]), ("500123", "750000"))
        self.assertEqual(push["duration_us"], "249877")  # 600000 was planned.
        # The planned full burn uses 1.62 kg in 0.9 s.
        self.assertEqual(push["spent_mg"], 249_877 * 1_620_000 // 900_000)
        self.assertEqual(
            trim,
            dict(
                plan="drift",
                burn="trim",
                state="CANCELLED",
                decided_us="750000",
                spent_mg=0,
                reason="CANCELLED",
            ),
        )
        self.assertEqual(m["propellant"]["other_mg"], 0)
        self.assertEqual(m["commands"][-1]["code"], "CANCELLED")

    def test_saved_divergence(self):
        out = debrief(raw("sweep"))
        base, cut, repaint = out["missions"]
        self.assertNotIn("first_difference", base)
        d = cut["first_difference"]
        self.assertEqual(
            (d["tick"], d["offset_us"], d["reason"]), (48, "800000", "input")
        )
        self.assertEqual(d["left"]["events"], ["RELEASED"])
        self.assertEqual(d["right"]["events"], ["FEED_CLOSED", "INTERRUPTED"])
        self.assertEqual(cut["burns"][0]["reason"], "FEED_LOST")
        # Compared and equal is an explicit null.
        self.assertIsNone(repaint["first_difference"])
        self.assertNotIn("first_difference", repaint["omitted"])
        self.assertIn("No difference from voyage.", markdown(out))

    def test_replay_without_and_with_a_difference(self):
        report = saved("replay")
        [m] = read(report)["missions"]
        self.assertIsNone(m["first_difference"])
        self.assertEqual(m["cut_tick"], 48)
        # The engine replays exactly, so a divergent replay has to be made up. It
        # borrows the real difference from the sweep.
        row = report["results"][0]
        row["first_difference"] = saved("sweep")["results"][1]["first_difference"]
        row["first_difference"]["right"] = None
        row["status"], report["status"], report["failures"] = "divergent", "failed", 1
        out = read(report)
        self.assertEqual(out["missions"][0]["first_difference"]["tick"], 48)
        self.assertIsNone(out["missions"][0]["first_difference"]["right"])
        self.assertIn("This run: already ended", markdown(out))
        row["first_difference"] = {"reason": "observation", "from": 48}
        self.assertIn("after tick 48, proofs match", markdown(read(report)))

    def test_early_stop_failed_check_and_rejected_case(self):
        out = debrief(raw("unfinished"))
        limited, misread, malformed = out["missions"]
        self.assertEqual(
            [m["status"] for m in out["missions"]],
            ["inconclusive", "failed", "invalid"],
        )
        self.assertEqual(limited["horizon"]["stop"], "steps")
        self.assertEqual(limited["horizon"]["reached_tick"], 60)
        self.assertEqual(limited["horizon"]["requested_tick"], 120)
        # Still burning: no end, length or amount is guessed.
        self.assertEqual(
            limited["burns"],
            [dict(plan="drift", burn="push", state="BURNING", ignited_us="500123")],
        )
        self.assertGreater(limited["propellant"]["other_mg"], 0)
        self.assertNotIn("checks", limited)
        self.assertIn("checks", limited["omitted"])
        self.assertEqual(misread["checks"]["passed"], 0)
        self.assertEqual(misread["checks"]["failed"][0]["actual"], 1_620_000)
        self.assertEqual(malformed["id"], "malformed")
        self.assertIn("teleport", malformed["error"])
        for key in ("burns", "propellant", "horizon", "epoch_us"):
            self.assertNotIn(key, malformed)
        self.assertIn("final", malformed["omitted"])

    def test_shortened_horizon_is_not_read_from_the_saved_case(self):
        report = saved("unfinished")
        report["reproduce"] += " --stop 1500000"
        limited, misread, _ = read(report)["missions"]
        self.assertNotIn("requested_tick", limited["horizon"])
        self.assertIn("requested_tick", limited["omitted"])
        self.assertEqual(misread["horizon"]["requested_tick"], 120)

    def test_every_truncation_is_refused(self):
        whole = raw("voyage").rstrip()
        for end in [*range(0, len(whole), 97), len(whole) - 1]:
            self.refused("truncated", whole[:end], "not a complete JSON document")

    def test_missing_rows_are_refused(self):
        report = saved("unfinished")
        report["failures"] = 2
        self.refused("inconsistent", report, "status or failures")
        report = saved("sweep")
        report["results"].pop()
        self.refused("inconsistent", report, "count does not match")
        report["count"] = 0
        report["results"] = []
        self.refused("inconsistent", report, "count does not match")

    def test_incompatible_reports_are_refused(self):
        for version in ("gravity.experiment.orbital@2", None, 1):
            report = saved("voyage")
            report["version"] = version
            self.refused("incompatible", report, "expected version")
        self.refused("incompatible", b'{"status":"ok","results":[]}', "found None")
        self.refused("incompatible", b"[]", "expected version")
        report = saved("voyage")
        report["results"][0]["status"] = "paused"
        self.refused("incompatible", report, "unknown status")
        report = saved("unfinished")
        report["status"] = "weird"
        self.refused("incompatible", report, "unknown status")

    def test_damaged_values_are_refused(self):
        def edit(change):
            report = copy.deepcopy(clean)
            change(report["results"][0])
            return report

        clean = saved("voyage")
        burn = next(
            i
            for i, e in enumerate(clean["results"][0]["readings"]["events"])
            if e["name"] == "FINISHED"
        )

        def event(row):
            return row["readings"]["events"][burn]

        cases = [
            # A tool that stored instants as numbers has already lost the last digit.
            (lambda r: r["final"].update(at_us=EPOCH + 2_000_000), "at_us is missing"),
            (
                lambda r: r["final"].update(at_us="9.007e15"),
                "not a decimal microsecond",
            ),
            (lambda r: event(r).update(at_us=str(EPOCH - 1)), "different epochs"),
            (lambda r: event(r)["record"].update(at_us=str(EPOCH)), "disagrees"),
            (lambda r: event(r)["record"].update(spent_mg=-1), "negative"),
            (lambda r: event(r)["record"].update(spent_mg=True), "not int"),
            (
                lambda r: event(r)["record"].update(spent_mg=1_620_001),
                "more propellant",
            ),
            (lambda r: r["proof"].update(tick=119), "different instants"),
            (lambda r: r.pop("final"), "final is missing"),
            (lambda r: r["readings"].pop("events"), "events is missing"),
            (lambda r: r["final"].pop("burning"), "burning is missing"),
            (lambda r: r.update(status="failed"), "contradicts its checks"),
            (lambda r: r["checks"][0].update({"pass": False}), "contradicts its"),
            (lambda r: r.update(stop="steps"), "contradicts its checks or stop"),
        ]
        for change, reason in cases:
            with self.subTest(reason):
                self.refused("inconsistent", edit(change), reason)
        self.refused("inconsistent", b'{"version":1,"version":2}', "duplicate")
        self.refused("inconsistent", b'{"version":NaN}', "NaN")

    def test_lost_burn_events_are_refused(self):
        def edit(name, change, burning=False):
            report = saved("voyage")
            row = report["results"][0]
            events = row["readings"]["events"]
            change(events, next(e for e in events if e["name"] == name))
            row["final"]["burning"] = burning
            return report

        def unrecorded(events, event):
            event.pop("record")

        for name in ("IGNITED", "FINISHED"):
            self.refused("inconsistent", edit(name, unrecorded), "record is missing")
        self.refused("inconsistent", edit("IGNITED", list.remove), "without starting")
        self.refused("inconsistent", edit("FINISHED", list.remove), "never ended")
        # With the engine on at the end, the same events describe an open burn.
        [m] = read(edit("FINISHED", list.remove, burning=True))["missions"]
        self.assertEqual(m["burns"][0]["state"], "BURNING")

        def relit(events, event):
            other = copy.deepcopy(event)
            other["record"]["burn"] = "next"
            events[events.index(event)] = other

        report = edit("FINISHED", relit, burning=True)
        self.refused("inconsistent", report, "without starting")
        events = report["results"][0]["readings"]["events"]
        for part in (events[-1], events[-1]["record"]):
            part["name" if "name" in part else "state"] = "IGNITED"
        self.refused("inconsistent", report, "before the last one ended")

    def test_text_and_numbers_python_cannot_print_are_refused(self):
        whole = raw("unfinished")
        actual = b'"actual": 1620000.0'
        self.assertEqual(whole.count(actual), 1)
        for number in (b"1e999", b"-1e999", b"9" * 5000, b"-" + b"9" * 5000):
            damaged = whole.replace(actual, b'"actual": ' + number)
            self.refused("inconsistent", damaged, "too large")
            for form in ("markdown", "json"):
                shown = command("-", "--format", form, input=damaged)
                self.assertEqual((shown.returncode, shown.stdout), (2, b""))
                self.assertEqual(json.loads(shown.stderr)["kind"], "inconsistent")
        report = saved("voyage")
        for half in ("\ud800", "\udc00", "\udc00\ud800"):
            report["results"][0]["id"] = half
            self.refused("inconsistent", report, "half a character")
        # An escaped pair is an ordinary character, and a backslash is not an escape.
        for name in ("\U0001f680", "\\ud800"):
            report["results"][0]["id"] = name
            self.assertEqual(read(report)["missions"][0]["id"], name)

    def test_output_does_not_depend_on_the_terminal_encoding(self):
        path = str(REPORTS / "cancelled.json")
        env = dict(os.environ, PYTHONIOENCODING="ascii")
        shown = command(path, env=env)
        self.assertEqual(shown.returncode, 0, shown.stderr)
        self.assertEqual(shown.stdout, (EXPECTED / "cancelled.md").read_bytes())

    def test_large_integers_and_units_stay_exact(self):
        report = saved("voyage")
        big = 2**63 + 1
        report["results"][0]["final"]["fuel_mg"] = big
        out = read(report)
        self.assertEqual(out["missions"][0]["propellant"]["left_mg"], big)
        self.assertIn("9223372036854.775809 kg", markdown(out))
        self.assertEqual(seconds("0"), "0 s")
        self.assertEqual(seconds("-1"), "-0.000001 s")
        self.assertEqual(kilograms(1_000_000), "1 kg")

    def test_report_text_cannot_add_markdown(self):
        report = saved("unfinished")
        report["results"][2]["error"] = "bad\n# Heading | <b>x</b> [a](b)"
        text = markdown(read(report))
        self.assertNotIn("\n# Heading", text)
        report["results"][2]["error"] = "a\x1b[31mb\u202ec"
        self.assertIn(r"a\\x1b\[31mb\\u202ec", markdown(read(report)))
        self.assertIn(r"bad \# Heading \| \<b\>x\</b\> \[a\](b)", text)

    def test_published_examples_are_current(self):
        for name in ("cancelled", "sweep"):
            out = debrief(raw(name))
            text = json.dumps(out, indent=2, ensure_ascii=False) + "\n"
            self.assertEqual((EXPECTED / f"{name}.json").read_text(), text)
            self.assertEqual((EXPECTED / f"{name}.md").read_text(), markdown(out))

    def test_command_line(self):
        path = REPORTS / "cancelled.json"
        shown = command(str(path))
        self.assertEqual(shown.returncode, 0, shown.stderr)
        self.assertEqual(shown.stdout, (EXPECTED / "cancelled.md").read_bytes())
        piped = command("-", "--format", "json", input=path.read_bytes())
        self.assertEqual(piped.stdout, (EXPECTED / "cancelled.json").read_bytes())
        # A mission that failed is still a readable report.
        self.assertEqual(command(str(REPORTS / "unfinished.json")).returncode, 0)
        broken = command("-", input=path.read_bytes()[:500])
        self.assertEqual((broken.returncode, broken.stdout), (2, b""))
        problem = json.loads(broken.stderr)
        self.assertEqual((problem["format"], problem["kind"]), (FORMAT, "truncated"))
        missing = command("no-such-report.json")
        self.assertEqual(missing.returncode, 2)
        self.assertEqual(json.loads(missing.stderr)["kind"], "unavailable")


if __name__ == "__main__":
    unittest.main()
