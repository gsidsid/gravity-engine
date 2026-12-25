"""Recompute nearest-rank timing statistics from completed local checks."""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def load_runs(log, prefix, keys, expected):
    raw = (ROOT / log).read_text()
    stamp = json.loads(raw.strip().splitlines()[-1])
    if stamp["result"] != "passed":
        raise ValueError(f"invalid check in {log}")
    runs = [
        json.loads(line)
        for line in re.findall(rf"(?:^| ){prefix} ({{.*}})$", raw, re.MULTILINE)
    ]
    if [r["run"] for r in runs] != list(range(3)):
        raise ValueError(f"incomplete runs in {log}")
    for key in keys:
        for run in runs:
            if len(run[key]) != expected or any(
                type(n) is not int or n < 0 for n in run[key]
            ):
                raise ValueError(f"invalid {key} samples")

    def metrics(samples):
        ranked = sorted(samples)
        return {
            **{
                f"p{p}": ranked[(len(ranked) * p + 99) // 100 - 1]
                for p in (50, 95, 99)
            },
            "max": ranked[-1],
            "samples": len(samples),
        }

    return {
        "receipt": stamp["receipt"],
        "aggregate": {
            key: metrics([n for run in runs for n in run[key]]) for key in keys
        },
        "per_run": [{key: metrics(run[key]) for key in keys} for run in runs],
    }


if __name__ == "__main__":
    custody = load_runs("postgres.log", "timing", ("departure_us", "arrival_us"), 32)
    processes = load_runs("processes.log", "process_timing", ("start_ns", "settle_ns"), 64)
    metadata = json.loads((ROOT / "machine.json").read_text())
    result = {
        "metadata": metadata,
        **custody,
        "processes": processes,
    }
    (ROOT / "timings.json").write_text(json.dumps(result, indent=2) + "\n")
