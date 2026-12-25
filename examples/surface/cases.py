"""Replay the authored controls with and without extra mass, fuel or coating.

Run from an existing release build. Timings include process startup, JSON,
physics, reporting and I/O. The data are local diagnostics rather than an SLA.
"""
from __future__ import annotations

import hashlib
import json
from pathlib import Path
import platform
import statistics
import subprocess
import time


HERE = Path(__file__).resolve().parent
BINARY = HERE.parents[1] / "target/release/gravity-surface"


def measure(source: str, *, load_kg=0, fuel_mg=None, coating_kg=None) -> dict:
    sc = json.loads((HERE / f"{source}.json").read_text())
    craft = sc["model"]["craft"]
    craft["members"][0]["dry_kg"] += load_kg
    if fuel_mg is not None:
        sc["initial"]["fuel_mg"] = fuel_mg
    if coating_kg is not None:
        craft["cells"][0]["coating"]["mass_kg"] = coating_kg
    sc["trace_every_ticks"] = 0
    incoming = json.dumps(sc, sort_keys=True, allow_nan=False).encode()
    times = []
    first = None
    for _ in range(3):
        start = time.perf_counter_ns()
        result = subprocess.run(
            [BINARY, "-"], check=True, capture_output=True, timeout=30, input=incoming
        ).stdout
        times.append((time.perf_counter_ns() - start) * 1e-6)
        if first is None:
            first = result
        elif result != first:
            raise ValueError(f"replay bytes differ for {source}")
    data = json.loads(first)
    final = data["final_state"]
    keys = ["at_us", "altitude_m", "apoapsis_m", "periapsis_m", "mass_kg",
            "fuel_mg", "surface_speed_m_s", "connected", "impact_limit_exceeded"]
    return {"experiment_sha256": hashlib.sha256(incoming).hexdigest(),
            "report_sha256": hashlib.sha256(first).hexdigest(), "times_ms": times,
            "median_ms": statistics.median(times),
            "simulated_s": sum(int(i["duration_us"]) for i in sc["segments"]) / 1e6,
            "cadence_hz": sc["model"]["cadence_hz"], "epoch_us": sc["model"]["epoch_us"],
            "final": {k: final[k] for k in keys}, "maximum": data["maximum"],
            "balance": {k: v for k, v in data["balance"].items() if k != "flux"},
            "events": data["events"]}


def main():
    cases = {"launch": measure("launch"), "launch_150kg_extra": measure("launch", load_kg=150),
             "landing": measure("landing"), "landing_10kg_fuel": measure("landing", fuel_mg=10_000_000),
             "entry": measure("entry"), "entry_2kg_coating": measure("entry", coating_kg=2),
             "entry_bare": measure("entry-bare")}
    print(json.dumps({"machine": platform.machine(), "system": platform.system(),
                      "executor_sha256": hashlib.sha256(BINARY.read_bytes()).hexdigest(),
                      "cases": cases}, allow_nan=False, indent=2))


if __name__ == "__main__":
    main()
