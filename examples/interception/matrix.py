"""Replay a small intervention matrix through the public headless executable."""

import json
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

binary = Path(sys.argv[1] if len(sys.argv) > 1 else "target/release/gravity-interception")
fixture = json.loads(Path(__file__).with_name("engagement.json").read_text())
variants = {
    "default": {},
    "no_defense": {"point_defense": False},
    "evade": {"point_defense": False, "reacquire": False},
    "no_evasion": {"point_defense": False, "reacquire": False, "evasive_burn": False},
    "occluded": {"optical_screen": True},
    "expired": {"latency_ms": 500},
    "no_defense_work": {"defender_work": 0},
    "empty_interceptor": {"defender_fuel_mg": 0},
    "no_planning_work": {"defender_work": 0, "seeker_work": 0},
    "incomplete_sweep": {"sweep_work": 2},
}
rows = []
with TemporaryDirectory() as folder:
    for name, edits in variants.items():
        document = Path(folder) / f"{name}.json"
        document.write_text(json.dumps(fixture | edits))
        result = subprocess.run([binary, document], capture_output=True, text=True)
        row = {"name": name, "overrides": edits}
        if name == "incomplete_sweep":
            assert result.returncode and "physical sweep budget exhausted" in result.stderr
            row["error"] = result.stderr.strip()
        else:
            result.check_returncode()
            report = json.loads(result.stdout)
            row.update({key: report[key] for key in (
                "outcome", "fuel_spent_mg", "work", "replayed_cuts", "restored_cuts",
                "sealed_steps", "recording_sha256",
            )})
            row["decisions"] = [item["outcome"] for item in report["decisions"]]
            if report["contact"]:
                local = report["contact"]["local"]
                us = int(local["at_us"]) - int(fixture["epoch_us"]) + local["fractional_us"]
                row.update({
                    "elapsed_s": us / 1_000_000,
                    "component": local["member"],
                    "deposited_j": local["heat_j"],
                    "impact_speed_m_s": report["contact"]["impact_speed_m_s"],
                    "failure": report["component"]["failure"],
                })
        rows.append(row)

print(json.dumps(rows, indent=2))
