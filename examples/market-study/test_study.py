"""Run with: python3 -m unittest discover -s examples/market-study"""

import copy
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import study as lab

STUDY = json.loads((lab.HERE / "study.json").read_text())


def plan(name=None, **change):
    case = next((c["set"] for c in STUDY["cases"] if c["name"] == name), {})
    return STUDY["base"] | case | change


def simulate(name=None, runner=lab.RUNNER, **change):
    return lab.simulate(STUDY, plan(name, **change), runner)


@unittest.skipUnless(
    lab.RUNNER.is_file() or os.environ.get("GRAVITY_REQUIRE_RUNNER"),
    f"build first: {lab.BUILD}",
)
class Study(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = {r["name"]: r for r in lab.study_rows(STUDY, lab.RUNNER)}

    def test_base_case_matches_hand_arithmetic(self):
        row = self.rows["base"]
        leg = row["legs"][0]
        self.assertEqual(leg["buy_fills"], [[4, 900_000], [6, 1_000_000]])
        self.assertEqual(leg["sale_fills"], [[8, 1_500_000], [2, 1_350_000]])
        # 900 kg dry, 8 kg fuel and 50 kg alloy at 900 per kg plus the base.
        self.assertEqual(row["tariff_micro"], 1_000_000 + 958 * 900)
        self.assertEqual(row["fuel_micro"], 8 * 100_000)
        self.assertEqual(row["net_micro"], 14_700_000 - 9_600_000 - 1_862_200 - 800_000)
        self.assertEqual(row["break_even"], {
            "sale_price_micro": 1_226_220,  # 12,262,200 of cost over 10 lots
            "tariff_base_micro": 3_437_800,
            "fuel_price_micro": 404_725,
        })

    def test_every_case_has_the_intended_ending(self):
        stopped = {n: (r["stopped_at"], [x["code"] for x in r["refusals"]])
                   for n, r in self.rows.items() if r["status"] == "infeasible"}
        self.assertEqual(stopped, {
            "cargo-over-lane-limit": ("out-launch", ["Capacity"]),
            "cargo-short-of-fuel": ("out-launch", ["Fuel"]),
            "cargo-over-hold": ("out-load", ["Capacity"]),
            "no-asks-at-limit": ("out-buy", []),
            "self-trade": ("out-sell", ["SelfTrade"]),
            "contract-missed-launch": ("out-launch", ["Deadline"]),
        })
        for name in stopped:
            self.assertIsNone(self.rows[name]["break_even"])
        losses = {n for n, r in self.rows.items()
                  if r["status"] == "completed" and r["net_micro"] < 0}
        self.assertEqual(losses, {"tariff-loss", "cargo-light", "fuel-loss", "thin-asks",
                                  "thin-bids", "no-bids", "contract-late"})

    def test_self_trade_sells_nothing(self):
        row, unsold = self.rows["self-trade"], self.rows["no-bids"]
        self.assertEqual(row["legs"][0]["sale_fills"], [])
        self.assertEqual(row["legs"][0]["unsold_lots"], 10)
        # Bids were available, yet the outcome is the same as having none.
        self.assertEqual(row["net_micro"], unsold["net_micro"])

    def test_contract_outcomes_differ_by_reward_and_collateral(self):
        kept, late = self.rows["contract-delivered"], self.rows["contract-late"]
        self.assertEqual((kept["contract"], late["contract"]), ("delivered", "defaulted"))
        self.assertEqual(late["refusals"], [{"step": "out-deliver", "code": "Stale"}])
        self.assertEqual(kept["tariff_micro"], late["tariff_micro"])
        self.assertEqual(kept["net_micro"] - late["net_micro"], 3_000_000 + 4_000_000)

    def test_rows_repeat_exactly(self):
        for name in ("base", "self-trade", "contract-late", "return-loaded"):
            again = simulate(name)
            self.assertEqual(again, {k: self.rows[name][k] for k in again})

    def test_low_credit_leaves_values_unavailable_and_keeps_the_table(self):
        def rows(actor, credit, **change):
            poor = copy.deepcopy(STUDY)
            poor["profile"]["participants"][actor]["credit_micro"] = credit
            poor["cases"] = [{"name": "poor", "set": change}, {"name": "after", "set": change}]
            first, after = lab.study_rows(poor, lab.RUNNER)
            self.assertEqual(first["break_even"], after["break_even"])
            self.assertEqual(first["net_micro"], simulate(**change)["net_micro"])
            return first

        # The haul costs 12,262,200 up front. A tariff or fuel price that uses up
        # the profit brings that to 14,700,000, more than this carrier has. The
        # dearer fuel is refused earlier, since a buy order reserves its full limit.
        row = rows("1", 13_000_000)
        launch = {"step": "out-launch", "code": "Funds"}
        buy = {"step": "out-buy", "code": "Funds"}
        self.assertEqual(row["break_even"], {
            "sale_price_micro": 1_226_220, "tariff_base_micro": None, "fuel_price_micro": None,
            "unavailable": {"tariff_base_micro": launch, "fuel_price_micro": buy}})
        flat = lab.flatten(row)
        self.assertEqual(flat["break_even_sale_price_micro"], 1_226_220)
        self.assertEqual(flat["break_even_tariff_base_micro"], "unavailable out-launch:Funds")
        self.assertEqual(list(flat), list(lab.flatten(self.rows["base"])))
        # The carrier's credit is enough exactly when it covers that cost.
        self.assertEqual(rows("1", 14_700_000)["break_even"]["tariff_base_micro"], 3_437_800)
        self.assertIn("unavailable", rows("1", 14_699_999)["break_even"])
        # Here the buyer cannot reserve the credit for the break-even bid.
        row = rows("3", 10_000_000, bids=[[10, 1_000_000]])
        self.assertEqual(row["break_even"]["unavailable"], {
            "sale_price_micro": {"step": "out-buyer-0", "code": "Funds"}})
        self.assertEqual(row["break_even"]["tariff_base_micro"], None)

    def test_other_refusals_in_a_rerun_still_stop_the_study(self):
        refused = {"stopped_at": "out-launch",
                   "refusals": [{"step": "out-launch", "code": "Capacity"}]}
        with patch.object(lab, "simulate", return_value=refused):
            with self.assertRaisesRegex(lab.StudyError, "out-launch was refused: Capacity"):
                lab.break_even(STUDY, plan(), self.rows["base"], lab.RUNNER)

    def test_credit_moved_between_supplier_and_buyer_is_refused(self):
        for step in (1, -1):
            edit = f"r['available_micro']['2'] += {step}; r['available_micro']['3'] -= {step}"
            runner = self.stand_in(edit)
            for name in ("base", "return-loaded", "no-asks-at-limit",
                         "contract-delivered", "contract-late", "contract-missed-launch"):
                with self.subTest(name, step=step), self.assertRaisesRegex(
                        lab.StudyError, "supplier balance moved"):
                    simulate(name, runner=runner)
        # Credit taken from the port operator instead leaves the supplier correct.
        runner = self.stand_in("r['available_micro']['3'] += 1; r['available_micro']['4'] -= 1")
        with self.assertRaisesRegex(lab.StudyError, "buyer balance moved"):
            simulate(runner=runner)

    def test_altered_receipts_fail_settlement(self):
        # Each stand-in runs the real example, then changes its report.
        edits = {
            "carrier balance": "r['available_micro']['1'] += 1",
            "credits were created": "r['available_micro']['4'] += 1",
            "order is still open": "r['audit']['active_orders'] = 1",
            "refusal count": "r['audit']['rejected'] += 1",
            "default count": "r['audit']['defaults'] += 1",
            "without one delivery": "r['audit']['deliveries'] += 1",
        }
        for reason, edit in edits.items():
            with self.subTest(reason), self.assertRaisesRegex(lab.StudyError, reason):
                simulate(runner=self.stand_in(edit))
        dearer = ("[f.update(lot_price_micro=f['lot_price_micro'] + 1) for d in r['decisions'] "
                  "if d['id'] == 'out-sell' for f in d['result']['Ok']['Order']['fills']]")
        with self.assertRaisesRegex(lab.StudyError, "receipts say"):
            simulate(runner=self.stand_in(dearer))
        charged = ("[r['available_micro'].update({'1': 5}) for d in r['decisions'] "
                   "if 'Err' in d['result']]")
        with self.assertRaisesRegex(lab.StudyError, "refusal changed available_micro"):
            simulate("self-trade", runner=self.stand_in(charged))

    def stand_in(self, edit):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        path = Path(folder.name) / "runner"
        path.write_text(
            f"#!{sys.executable}\nimport json, subprocess, sys\n"
            f"p = subprocess.run([{str(lab.RUNNER)!r}, *sys.argv[1:]], capture_output=True)\n"
            "sys.stderr.buffer.write(p.stderr)\n"
            "if p.returncode: sys.exit(p.returncode)\n"
            f"r = json.loads(p.stdout)\n{edit}\nprint(json.dumps(r))\n")
        path.chmod(0o755)
        return path

    def test_runner_rejects_a_false_expectation_and_bad_input(self):
        run = lab.Run(lab.RUNNER, int(STUDY["epoch_us"]), STUDY["profile"])
        launch = {"Launch": {"ship": "101", "to": "20", "max_price_micro": 1, "sponsor": None}}
        step = {"Command": {"actor": 1, "id": "x", "action": launch, "expect": "Capacity"}}
        with self.assertRaisesRegex(lab.StudyError, "received Err\\(Fuel\\)"):
            run.extend(step)
        self.assertEqual(run.document["steps"], [])
        broken = copy.deepcopy(STUDY)
        broken["cases"] = [{"name": "typo", "set": {"tarif": 1}}]
        with self.assertRaisesRegex(lab.StudyError, "typo: unknown setting"):
            lab.study_rows(broken, lab.RUNNER)
        broken["cases"] = [{"name": "free-fuel", "set": {"fuel_price_micro": 0}}]
        with self.assertRaisesRegex(lab.StudyError, "free-fuel"):
            lab.study_rows(broken, lab.RUNNER)


if __name__ == "__main__":
    unittest.main()
