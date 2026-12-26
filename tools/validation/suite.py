"""Read a repeatable suite plan or run missing checks on the engine desk."""

from __future__ import annotations

import argparse
from dataclasses import dataclass
from hashlib import sha256
import json
import os
from pathlib import Path
import shlex
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools/coverage"))
import coverage_sources as coverage
import coverage_report as desk

# A tag means this run exercises a contract. Release acceptance is separate.
NATIVE = {
    "runtime": "G04,G05,G06",
    "timers": "G02,G05",
    "authority": "G05,G06",
    "composition": "G04,G06",
    "hosted": "G04,G05",
    "spatial": "G08",
    "dynamics": "G08,G09",
    "flight": "G09",
    "contact": "G10",
    "assembly": "G13",
    "networks": "G14",
    "environment": "G15",
    "aero": "G15",
    "mechanisms": "G10,G13,G14,G15",
    "processes": "G21",
    "conversion": "G14",
    "regions": "G22",
    "content": "G16",
    "fleet": "G20",
    "coupling": "G10,G11,G13",
    "effects": "G10",
    "interception": "G10",
    "guidance": "G23",
    "avionics": "G23",
    "cosmos": "G22",
    "travel": "G09,G11",
    "forecast": "G12",
    "experiment": "G06,G12",
    "workshop": "G13,G16",
    "exchange": "G21",
    "berthing": "G20,G21",
    "custody": "G24",
    "transport": "G19",
    "foresight": "G19",
    "host": "G19",
    "worker": "G02,G12",
}
# Integration executables are separate to ensure --ignored never swallows ordinary tests.
DB = {
    "store": ("checkpoints,store,connect,conflicts,passages,placement,upgrade", "G18"),
    "cosmos": ("postgres", "G22"),
    "exchange": ("authority", "G21"),
    "berthing": ("corridor", "G20,G21"),
    "custody": ("handoff,upgrade", "G24"),
    "host": ("online,worlds", "G19"),
    "transport": ("operator,slow_step,stall", "G19"),
    "hosted": ("online", "G18,G19"),
    "universe": ("mesh,multiplayer,operator,two_domains,regions,planner,crowded_tick,upgrade_drill,reopen,pace", "G18,G19,G20"),
}

# Tests that take minutes without optimization. They need no database.
LONG = {
    "coupling": ("replay", "G10,G11,G13"),
}


@dataclass(frozen=True)
class Recipe:
    name: str
    tier: str
    modules: tuple[str, ...]
    gates: tuple[str, ...]
    command: tuple[str, ...]

    @property
    def digest(self):
        return sha256(json.dumps(self.command).encode()).hexdigest()

    def args(self):
        return [
            "python3",
            "tools/coverage/dashboard.py",
            "check",
            "--name",
            self.name,
            "--module",
            ",".join(self.modules),
            "--gates",
            ",".join(self.gates),
            "--",
            *self.command,
        ]


def recipes():
    def cargo(key, optimized=False):
        return (
            "cargo",
            "test",
            "--locked",
            # A live authority runs against a real 60 Hz clock, including in tests.
            *(
                ("--release",)
                if optimized or key in ("universe", "transport", "hosted")
                else ()
            ),
            "-p",
            "gravity-" + key,
            "--all-features",
        )

    for key, gates in NATIVE.items():
        yield Recipe(
            f"native-{key}",
            "native",
            (key,),
            tuple(gates.split(",")),
            cargo(key) + ("--", "--test-threads=1"),
        )
    for key, (targets, gates) in DB.items():
        yield Recipe(
            f"database-{key}",
            "database",
            (key,),
            tuple(gates.split(",")),
            (
                "apps/host/disposable.sh",
                *cargo(key),
                *(arg for name in targets.split(",") for arg in ("--test", name)),
                "--",
                "--ignored",
                "--test-threads=1",
                "--nocapture",
            ),
        )
    for key, (target, gates) in LONG.items():
        yield Recipe(
            f"long-{key}",
            "long",
            (key,),
            tuple(gates.split(",")),
            cargo(key, True)
            + ("--test", target, "--", "--ignored", "--test-threads=1", "--nocapture"),
        )
    yield Recipe(
        "client-web",
        "client",
        ("web",),
        ("G16", "G17"),
        ("npm", "test", "--prefix", "apps/web"),
    )
    yield Recipe(
        "composition-lab",
        "client",
        ("lab",),
        ("G04", "G07"),
        (
            "cargo",
            "run",
            "--release",
            "--locked",
            "-p",
            "gravity-lab",
            "--features",
            "integrated",
            "--",
            "17",
        ),
    )
    yield Recipe(
        "client-sdk",
        "client",
        ("worker", "host", "transport", "universe", "web"),
        ("G12", "G19", "G20"),
        ("tools/sdk.sh",),
    )


def select(all_recipes, modules, tiers, names):
    all_recipes = list(all_recipes)
    for wanted, available, label in [
        (modules, {k for r in all_recipes for k in r.modules}, "module"),
        (names, {r.name for r in all_recipes}, "name"),
        (tiers, {r.tier for r in all_recipes}, "tier"),
    ]:
        unknown = set(wanted) - available
        if unknown:
            raise ValueError(f"unknown {label} {sorted(unknown)}")
    chosen = [
        r
        for r in all_recipes
        if (not modules or set(r.modules).intersection(modules))
        and (not tiers or r.tier in tiers)
        and (not names or r.name in names)
    ]
    if not chosen:
        raise ValueError("no checks match the intersection")
    return chosen


def status(recipe, latest):
    item = latest.get(recipe.name)
    if item is None:
        return "pending"
    if not item["current"]:
        return "changed"
    if sorted(item["modules"]) != sorted(recipe.modules) or sorted(
        item.get("gates", [])
    ) != sorted(recipe.gates):
        return "scope"
    path = ROOT / item["path"]
    raw = coverage.data(path, {})
    if not isinstance(raw, dict) or raw.get("command_sha256") != recipe.digest:
        return "command"
    if item["result"] != "passed":
        return item["result"]
    if raw.get("exit_code") != 0 or raw.get("failed") != 0:
        return "failed"
    if "test" in recipe.command and (
        type(raw.get("passed")) is not int or raw["passed"] < 1
    ):
        return "empty"
    return "current"


def plan(checks):
    modules = coverage.inventory()
    unknown = sorted(set(modules) - {key for r in recipes() for key in r.modules})
    latest = {}
    for row in desk.receipts(modules):
        latest.setdefault(row["name"], row)
    records = []
    for r in checks:
        state = status(r, latest)
        records.append(
            dict(
                name=r.name,
                tier=r.tier,
                modules=list(r.modules),
                gates=list(r.gates),
                status=state,
                command=r.args(),
                receipt=latest.get(r.name, {}).get("path"),
            )
        )
    return dict(
        unmapped=unknown,
        checks=records,
        pending=[row["name"] for row in records if row["status"] != "current"],
    )


def announce(event, **kw):
    print(json.dumps(dict(event=event, **kw), separators=(",", ":")), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for flag in ["module", "tier", "name"]:
        parser.add_argument("--" + flag, action="append", default=[])
    parser.add_argument("--json", action="store_true", help="Print the plan as JSON")
    parser.add_argument(
        "--run",
        action="store_true",
        help="Run selected missing or stale checks, serially",
    )
    parser.add_argument(
        "--fresh",
        action="store_true",
        help="Repeat even if current. Cargo can reuse build artifacts.",
    )
    parser.add_argument(
        "--stop", action="store_true", help="Stop after the first unsuccessful check"
    )
    parser.add_argument(
        "--require-current",
        action="store_true",
        help="Fail a read-only plan with pending checks",
    )
    args = parser.parse_args()
    if (
        args.fresh
        and not args.run
        or args.json
        and args.run
        or args.stop
        and not args.run
    ):
        parser.error(
            "use --fresh or --stop only with --run, and --json only when planning"
        )
    os.chdir(ROOT)
    checks = select(recipes(), args.module, args.tier, args.name)
    initial = plan(checks)
    if not args.run:
        if args.json:
            print(json.dumps(initial, indent=2))
        else:
            for r, row in zip(checks, initial["checks"]):
                print(f"{r.name:<25} {row['status']:<9} {shlex.join(row['command'])}")
            print(
                f"{len(initial['pending'])}/{len(checks)} pending. Unmapped modules {initial['unmapped']}."
            )
        return int(
            args.require_current and bool(initial["pending"] or initial["unmapped"])
        )
    before = time.monotonic()
    remaining = [r for r in checks if args.fresh or r.name in initial["pending"]]
    failed = []
    executed = 0
    announce(
        "selected",
        checks=[r.name for r in checks],
        pending=[r.name for r in remaining],
        unmapped=initial["unmapped"],
    )
    # Two jobs suit a shared machine. Set the variable to use more.
    env = {"CARGO_BUILD_JOBS": "2", **os.environ}
    for i, r in enumerate(remaining):
        announce(
            "started",
            name=r.name,
            command=r.args(),
            remaining=[x.name for x in remaining[i + 1 :]],
        )
        code = subprocess.run(r.args(), env=env).returncode
        executed += 1
        announce(
            "finished",
            name=r.name,
            exit_code=code,
            elapsed_s=round(time.monotonic() - before, 3),
        )
        if code:
            failed.append(r.name)
            if args.stop:
                break
    final = plan(checks)
    announce(
        "summary",
        elapsed_s=round(time.monotonic() - before, 3),
        unsuccessful=failed,
        pending=final["pending"],
        unmapped=final["unmapped"],
        selected=len(checks),
        executed=executed,
    )
    return int(bool(failed or final["pending"] or final["unmapped"]))


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ValueError, OSError) as exc:
        sys.exit(str(exc))
