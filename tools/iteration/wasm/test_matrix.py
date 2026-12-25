"""Fast, read-only checks. These never claim a WASM measurement."""

import json
from pathlib import Path
import subprocess
import unittest
from unittest.mock import patch

from .matrix import assess, check_read, guard
from .plan import (
    BASE,
    CELLS,
    LOCAL,
    ROOT,
    LIBRARIES,
    TIMER,
    edit,
    encode,
    ordered,
    source_identity,
    trace,
)
from .probe import environment, revision, selected


class ProbeContract(unittest.TestCase):
    def test_measured_cases_are_distinct_balanced_and_repaired(self):
        original = ordered(50, 0, False)
        for i, (width, _) in enumerate(CELLS):
            for lane in range(width):
                edits = ordered(50, lane, bool(i % 2))
                self.assertCountEqual(edits, original)
                self.assertEqual(len({e.revision() for e in edits}), 50)
                self.assertEqual(len({encode(trace(e.actual)) for e in edits}), 50)
                self.assertEqual(sum(e.role == "failure" for e in edits), 5)
                for j, e in enumerate(edits):
                    if e.role == "failure":
                        self.assertEqual(edits[j + 1].role, "repair")
                        self.assertEqual(edits[j + 1].actual, e.shift)
                        self.assertNotEqual(e.source(), edits[j + 1].source())

    def test_event_formula_matches_independent_reference_on_both_sides_of_checkpoint(self):
        shifts = [0, 61, 62, 70, 71, 72] + [edit(n).actual for n in range(1, 51)]
        cases = [dict(BASE, start_us=str(int(BASE["start_us"]) + delta)) for delta in shifts]
        js = """import {simulate} from './tools/timer.mjs'
              import {readFileSync} from 'node:fs'
              console.log(JSON.stringify(JSON.parse(readFileSync(0)).map(simulate)))"""
        rows = json.loads(
            subprocess.check_output(
                ["node", "--input-type=module", "-e", js], cwd=ROOT, input=encode(cases)
            )
        )
        for shift, row in zip(shifts, rows, strict=True):
            self.assertEqual(trace(shift), {"rows": [row]})
        self.assertEqual(trace(5)["rows"][0]["events"][-1], ["20505", "interrupt"])
        self.assertEqual(trace(-5)["rows"][0]["events"][-1], ["20495", "interrupt"])

    def test_transitive_effects_commands_and_features_change_identity(self):
        files = {p: (ROOT / p).read_bytes() for p in LIBRARIES}
        context = source_identity()["sha256"]
        raw = encode([BASE])
        variants = {
            revision(context, files, raw),
            revision(context, files, raw, "serde_json/raw_value"),
            revision(context, files, b"[]"),
            revision("new-toolchain", files, raw),
        }
        for p in files:
            variants.add(revision(context, files | {p: files[p] + b" "}, raw))
        self.assertEqual(len(variants), 4 + len(files))

    def test_padded_reads_and_wrong_dependency_lists_are_rejected(self):
        with guard([ROOT]):
            for op in ("open", "os.scandir", "os.listdir"):
                with self.assertRaises(RuntimeError):
                    check_read(op, (str(ROOT / "unrelated/catalog.sqlite"),))
            check_read("open", (str(ROOT / TIMER),))
        with patch.object(Path, "read_bytes", return_value=b"output.wasm: /another/lane.rs"):
            with self.assertRaises(ValueError):
                selected(ROOT)

    def test_limits_are_applied_to_the_matching_lane_width(self):
        def cell(width, factor, p95):
            return dict(
                width=width,
                factor=factor,
                code=f"{width}w-{factor}x",
                summary=dict(total_ms=dict(p95=p95), wrong_answers=0),
            )

        report = dict(
            cells=[
                cell(1, 0, 100),
                cell(3, 0, 1000),
                cell(1, 1, 176),
                cell(3, 1, 1300),
                cell(3, 10, 8100),
            ]
        )
        errors = assess(report, [])
        self.assertEqual(len(errors), 3)
        self.assertIn("1w-1x exceeded growth target", errors)
        self.assertFalse(any("3w-1x" in error for error in errors))

    def test_target_cannot_point_at_the_integrator_build(self):
        with self.assertRaises(ValueError):
            environment(ROOT)
        where = LOCAL / "wasm-contract-example"
        self.assertEqual(environment(where)["CARGO_TARGET_DIR"], str(where / "target"))
