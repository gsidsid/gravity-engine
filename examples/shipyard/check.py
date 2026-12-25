"""Check the shipyard catalog against the real workshop inspector.

    python3 examples/shipyard/check.py          masses, thrust, capacities, held manifests
    python3 examples/shipyard/check.py --fly    also burn every ship's engines in the coupled world

Every ship figure is worked out three ways: published in manifest.json, summed here from the
authored parts, and reported by the inspector. All three must agree. Nothing is built or changed.
"""

from collections import Counter
from pathlib import Path
import argparse, copy, hashlib, json, math, subprocess, sys, tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
INSPECTOR = ROOT / "target/release/gravity-workshop"
RUNNER = ROOT / "target/release/gravity-experiment"
BURN_S = 10
IDLE_ORBITS = 10
CLEAR_M = 40  # No ship may come this near another. Hulls reach 16 m and 5 m from center.


def need(ok, message):
    if not ok:
        raise SystemExit(f"FAILED {message}")


def near(a, b, scale=1.0):
    return abs(a - b) <= 1e-9 * max(abs(a), abs(b), scale)


def read(name):
    return json.loads((HERE / name).read_text())


def binary(path, build):
    need(path.is_file(), f"{path.relative_to(ROOT)} is missing. Build it with: {build}")
    return hashlib.sha256(path.read_bytes()).hexdigest()


def workshop(*args):
    """Return (report, None) or (None, refusal)."""
    done = subprocess.run([INSPECTOR, *map(str, args)], capture_output=True, text=True, check=False)
    if done.returncode == 0:
        return json.loads(done.stdout), None
    need(done.returncode == 2, f"inspector crashed: {done.stderr.strip()}")
    return None, json.loads(done.stderr)["error"]


def accepted(*args):
    report, refusal = workshop(*args)
    need(report is not None, f"{args[0]} refused: {refusal}")
    return report


def edited(document, patch):
    """Apply replace operations without the inspector, for drafts it must refuse."""
    document = copy.deepcopy(document)
    for edit in patch:
        need(edit["op"] == "replace", "only replace operations are supported")
        *parents, last = edit["path"].split("/")[1:]
        node = document
        for key in parents:
            node = node[int(key) if isinstance(node, list) else key]
        last = int(last) if isinstance(node, list) else last
        need(last in node if isinstance(node, dict) else last < len(node), edit["path"])
        node[last] = edit["value"]
    return document


def authored(document, ship):
    """Sum a ship's figures from its parts alone."""
    parts = {p["kind"]: p for p in document["parts"]}
    assembly = next(a for a in document["assemblies"] if a["id"] == ship["assembly"])
    crew = [i for i in document["instances"] if i["actor"] == ship["actor"]]
    need(len(crew) == 1 and crew[0]["assembly"] == ship["assembly"], "ship has no instance")
    fitted = [parts[m["kind"]] for m in assembly["members"]]
    motors = [p for p in fitted if p.get("motor")]
    cargo = Counter()
    for m in assembly["members"]:
        # A pod is authored with its load. Whatever hangs from a cargo mount counts as cargo.
        part, socket = parts[m["kind"]], (m.get("mount") or {}).get("socket")
        if any(c["id"] == socket and c["interface"] == "cargo" for c in part["connectors"]):
            cargo[m["kind"]] += part["mass_kg"]
    return {
        "dry_kg": math.fsum(p["mass_kg"] for p in fitted),
        "thrust_n": math.fsum(
            p["motor"]["flow_mg_s"] / 1e6 * p["motor"]["exhaust_m_s"] for p in motors
        ),
        "capacity_mg": sum(p.get("tank_mg", 0) for p in fitted),
        "engines": dict(Counter(p["kind"] for p in motors)),
        "tanks": dict(Counter(p["kind"] for p in fitted if p.get("tank_mg"))),
        "held": {
            "propellant_mg": crew[0]["fuel_mg"],
            "battery_mj": sum(p.get("battery_mj", 0) for p in fitted),
            "cargo_kg": dict(cargo),
        },
        "exhaust_m_s": motors[0]["motor"]["exhaust_m_s"],
        "flow_mg_s": sum(p["motor"]["flow_mg_s"] for p in motors),
        "members": {str(m["id"]): parts[m["kind"]] for m in assembly["members"]},
    }


def check_ship(name, published, document, report):
    ours = authored(document, published)
    seen = report["inspection"][str(published["assembly"])]
    for key, reported in (
        ("dry_kg", seen["dry_kg"]),
        ("thrust_n", seen["max_thrust_n"]),
        ("capacity_mg", seen["capacity_mg"]),
    ):
        figures = published[key], ours[key], reported
        need(
            len(set(figures)) == 1
            if key == "capacity_mg"
            else near(figures[0], figures[1]) and near(figures[1], figures[2]),
            f"{name} {key}: published {figures[0]}, authored {figures[1]}, inspected {figures[2]}",
        )
    for key in ("engines", "tanks", "held"):
        need(published[key] == ours[key], f"{name} {key}: {published[key]} != {ours[key]}")
    held = ours["held"]["propellant_mg"]
    need(0 < held <= seen["capacity_mg"], f"{name} holds more propellant than its tanks")
    need(
        {k: v["mass_kg"] for k, v in seen["members"].items()}
        == {k: p["mass_kg"] for k, p in ours["members"].items()},
        f"{name} member masses",
    )
    # Thrust along +Y passes through the center of mass only if the layout is balanced.
    need(abs(seen["center_m"][0]) + abs(seen["center_m"][2]) < 1e-6, f"{name} is unbalanced")
    wet = ours["dry_kg"] + held / 1e6
    return {
        "dry_kg": ours["dry_kg"],
        "thrust_n": ours["thrust_n"],
        "capacity_mg": ours["capacity_mg"],
        "held": ours["held"],
        "loaded_kg": wet,
        "delta_v_as_loaded_m_s": round(ours["exhaust_m_s"] * math.log(wet / ours["dry_kg"]), 1),
        "acceleration_as_loaded_m_s2": round(ours["thrust_n"] / wet, 3),
    }


def dot(a, b):
    return math.fsum(p * q for p, q in zip(a, b))


def coast(mu, r0, v0, t):
    """Two-body state after t seconds on a bound orbit, from Kepler's equation."""
    r, rv = math.hypot(*r0), dot(r0, v0)
    a = 1 / (2 / r - dot(v0, v0) / mu)
    need(a > 0, "a ship starts on an escape path")
    n = math.sqrt(mu / a**3)
    ec, es = 1 - r / a, rv / math.sqrt(mu * a)
    # Solve for the change in eccentric anomaly.
    x = n * t
    for _ in range(50):
        step = (x - ec * math.sin(x) + es * (1 - math.cos(x)) - n * t) / (
            1 - ec * math.cos(x) + es * math.sin(x)
        )
        x -= step
        if abs(step) < 1e-13 * max(1, abs(x)):
            break
    c, s = math.cos(x), math.sin(x)
    f, g = 1 - a / r * (1 - c), t - (x - s) / n
    now = a * (1 - ec * c + es * s)
    df, dg = -math.sqrt(mu * a) / (now * r) * s, 1 - a / now * (1 - c)
    return (
        [f * p + g * q for p, q in zip(r0, v0)],
        [df * p + dg * q for p, q in zip(r0, v0)],
    )


def idle(document):
    """Closest any two ships come if nobody touches the controls. Returns meters."""
    e, step = document["environment"], 10
    mu, origin, drift = e["mu_m3_s2"], e["origin_m"], e["origin_velocity_m_s"]
    ships = [
        (
            [p + q for p, q in zip(origin, i["offset_m"])],
            [p + q for p, q in zip(drift, i["delta_m_s"])],
        )
        for i in document["instances"]
    ]
    orbit = math.tau * math.sqrt(math.hypot(*origin) ** 3 / mu)
    nearest = math.inf
    for k in range(int(IDLE_ORBITS * orbit / step) + 1):
        now = [coast(mu, r, v, k * step) for r, v in ships]
        for i, (ra, va) in enumerate(now):
            for rb, vb in now[:i]:
                gap = [p - q for p, q in zip(ra, rb)]
                rate = [p - q for p, q in zip(va, vb)]
                # Closest point of the nearly straight relative path until the next sample.
                speed = dot(rate, rate)
                wait = -dot(gap, rate) / speed if speed else 0
                wait = min(max(wait, 0), step)
                nearest = min(nearest, math.hypot(*(p + q * wait for p, q in zip(gap, rate))))
    need(nearest >= CLEAR_M, f"idle ships drift within {nearest:.1f} m of each other")
    return round(nearest, 1)


def fly(name, published, document, catalog, physics, rules):
    """One full-throttle burn in the engine. The live world must hold the authored manifest."""
    ours = authored(document, published)
    actor = published["actor"]
    spent = ours["flow_mg_s"] * BURN_S
    stop = 60 * (BURN_S + 1)  # 60 ticks a second. The burn starts at half a second.
    leg = {
        "id": "push", "offset_us": "500000", "duration_us": str(BURN_S * 1_000_000),
        "reserve_mg": spent, "power": {"axis": [0, 1, 0], "throttle_ppm": 1_000_000},
    }  # fmt: skip
    case = {
        "schema": 1, "profile": "orbital", "id": "shakedown", "seed": "1", "observer": actor,
        "driver": "virtual", "budget": {"steps": 2000, "wall_ms": 20000},
        "stop_tick": stop, "samples": [0, *range(30, stop, 6), stop],
        "commands": [
            {"tick": 1, "actor": actor, "id": "pilot", "action": {"kind": "claim"}},
            {"tick": 3, "actor": actor, "id": "arm", "grant": "pilot",
             "action": {"kind": "arm", "plan": "shakedown", "legs": [leg]}},
        ],
    }  # fmt: skip
    job = {"operation": "run-scenario", "input": case, "rules": rules}
    done = subprocess.run(
        [RUNNER, catalog],
        input=json.dumps(job),
        capture_output=True,
        text=True,
        timeout=60,
        check=False,
    )
    need(done.returncode == 0, f"{name} flight: {done.stderr.strip()}")
    result = json.loads(done.stdout)["results"][0]
    need(result["status"] == "ok", f"{name} flight: {result}")
    need(result["signature"]["content"] == physics, f"{name} flew a different catalog")
    samples = result["readings"]["samples"]
    start, end = samples[0], samples[-1]
    others = len(document["instances"]) - 1
    need(
        all(len(s["contacts"]) == others for s in samples),
        f"{name} pilot sees {min(len(s['contacts']) for s in samples)} of {others} other ships",
    )
    nearest = min(math.hypot(*c["relative_m"]) for s in samples for c in s["contacts"])
    need(nearest >= CLEAR_M, f"{name} comes within {nearest:.1f} m of another ship")
    held = ours["held"]["propellant_mg"]
    need(start["fuel_mg"] == held, f"{name} left with {start['fuel_mg']} mg, manifest {held}")
    need(near(start["mass_kg"], ours["dry_kg"] + held / 1e6), f"{name} loaded mass in flight")
    need(end["spent_mg"] == spent and end["fuel_mg"] == held - spent, f"{name} propellant used")
    need(near(end["mass_kg"], ours["dry_kg"] + (held - spent) / 1e6), f"{name} mass after burn")
    need(not end["failed"], f"{name} failed in flight")
    return {
        "burn_s": BURN_S,
        "spent_mg": end["spent_mg"],
        "mass_after_kg": end["mass_kg"],
        "nearest_ship_m": round(nearest, 1),
    }


def main():
    options = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    options.add_argument("--fly", action="store_true", help="also burn every ship's engines")
    options.add_argument("--catalog", type=Path, default=HERE / "catalog.json")
    args = options.parse_args()
    ships = read("manifest.json")
    tool = binary(INSPECTOR, "cargo build --locked --release -p gravity-workshop")
    source = json.loads(args.catalog.read_text())
    report = accepted("inspect", args.catalog)
    out = {"inspector_sha256": tool, "physics": report["physics"], "ships": {}}
    for name, ship in ships["ships"].items():
        out["ships"][name] = check_ship(name, ship, source, report)

    out["idle_nearest_m"] = idle(source)

    with tempfile.TemporaryDirectory() as temp:
        draft = Path(temp) / "draft.json"

        def inspect(document):
            draft.write_text(json.dumps(document))
            return workshop("inspect", draft)

        # Data-only tuning goes through the engine's own revision rules.
        tuned = accepted("revise", args.catalog, HERE / "tuning.json")
        after, refusal = inspect(tuned)
        need(after is not None, f"tuned catalog refused: {refusal}")
        out["tuned"] = {}
        for name, ship in ships["ships"].items():
            ship = ship | ships["tuned"].get(name, {})
            figures = check_ship(f"tuned {name}", ship, tuned, after)
            if name in ships["tuned"]:
                out["tuned"][name] = figures
            else:
                key = str(ship["assembly"])
                need(
                    after["inspection"][key] == report["inspection"][key],
                    f"tuning changed {name}",
                )

        # The freighter's engine on the survey ship's tank. Only the connector type is wrong.
        wrong = edited(source, read("refused.json"))
        built, refusal = inspect(wrong)
        need(built is None, "an incompatible connector was accepted")
        need("mismatched socket" in refusal, f"refused for another reason: {refusal}")
        out["refused_connector"] = refusal
        for part in wrong["parts"]:
            for connector in part["connectors"]:
                if connector["interface"] == "truss":
                    connector["interface"] = "ring"
        built, refusal = inspect(wrong)
        need(built is not None, f"the same design with matching connectors failed: {refusal}")

        over = copy.deepcopy(source)
        crew = next(i for i in over["instances"] if i["actor"] == 1)
        crew["fuel_mg"] = ships["ships"]["survey"]["capacity_mg"]
        built, refusal = inspect(over)
        need(built is not None, f"exactly full tanks were refused: {refusal}")
        crew["fuel_mg"] += 1
        built, refusal = inspect(over)
        need(built is None, "a ship was loaded one milligram past its tank capacity")
        out["refused_overfill"] = refusal

        # The packed content manifests must reopen as the same physical design.
        packed = accepted("pack", args.catalog, Path(temp) / "packed")
        again = accepted("inspect", packed["restricted"])
        need(again["physics"] == report["physics"], "packed catalog changed the design")
        need(again["inspection"] == report["inspection"], "packed catalog changed a ship")
        listed = set(json.loads(Path(packed["restricted"]).read_text())["entries"])
        wanted = {"field", "genesis"} | {f"part.{p['kind']}" for p in source["parts"]}
        wanted |= {f"assembly.{a['id']}" for a in source["assemblies"]}
        need(listed == wanted, f"packed manifest lists {sorted(listed ^ wanted)} unexpectedly")
        out["packed_entries"] = len(listed)

    if args.fly:
        rules = binary(
            RUNNER, "cargo build --locked --release -p gravity-experiment --features orbital"
        )
        out["runner_sha256"] = rules
        out["flights"] = {
            name: fly(name, ship, source, args.catalog, report["physics"], rules)
            for name, ship in ships["ships"].items()
        }
    print(json.dumps({"status": "ok", **out}, indent=2))


if __name__ == "__main__":
    sys.exit(main())
