"""Compare the compiled Rust providers to independent SciPy trajectories and finite burns."""
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
import scipy
from scipy.integrate import solve_ivp

root = Path(__file__).resolve().parents[2]
orbital = root / "examples/orbital"
sys.path.insert(0, str(orbital / "reference"))
import solve  # noqa: E402


def adapter(name, batch):
    result = subprocess.run(
        [root / "target/debug" / name],
        input=json.dumps(batch), text=True, check=True, capture_output=True, timeout=20
    )
    return json.loads(result.stdout)


def gravity(_, state):
    r = state[:3]
    return np.r_[state[3:], -solve.MU * r / np.linalg.norm(r) ** 3]


rng = np.random.default_rng(358)
batch = []
for i in range(24):
    r = rng.uniform(180000.0, 340000.0)
    v = [0.95, 1.18, np.sqrt(2)-1e-8, np.sqrt(2), np.sqrt(2)+1e-8, 1.73][i % 6]
    q, _ = np.linalg.qr(rng.normal(size=(3, 3)))
    batch.append(dict(r=(r*q[:, 0]).tolist(), v=(v*np.sqrt(solve.MU/r)*q[:, 1]).tolist()))
error = []
for initial, actual in zip(batch, adapter("examples/coast", batch), strict=True):
    truth = solve_ivp(
        gravity, [0, 3600], initial["r"]+initial["v"], method="DOP853",
        rtol=1e-13, atol=1e-12
    )
    assert truth.success
    delta = np.array(actual["r"]+actual["v"]) - truth.y[:, -1]
    error.append([np.linalg.norm(delta[:3]), np.linalg.norm(delta[3:])])

position_m, velocity_m_s = np.max(error, axis=0)
print(f"Python {sys.version.split()[0]}, NumPy {np.__version__}, SciPy {scipy.__version__}")
print(f"{len(batch)} one-hour coasts, seed 358. Max errors {position_m:.6g} m and {velocity_m_s:.6g} m/s")
assert position_m < 1e-3 and velocity_m_s < 1e-6
sc = json.loads((orbital / "contracts/nacre-kite.json").read_text())
env = json.loads((orbital / "contracts/arm-plan.json").read_text())
plan = []
for burn in env["arm_plan"]["burns"]:
    axis = burn["thrust_axis"]
    plan.extend([int(burn["duration_us"])*1e-6, np.arctan2(axis["y"], axis["x"])])
solve.T = (int(sc["stop_us"])-int(sc["release_us"]))*1e-6
for drums in (2, 3):
    sc["drum_count"] = drums
    dry = sc["hull_kg"]+drums*sc["drum_mass_kg"]
    truth = solve.fly(plan, start_mass=dry+int(sc["propellant_mg"])*1e-6)
    rates = [60, 120, 240, 1]
    trials = [dict(id=f"{hz}", scenario=sc, envelope=env, burn_hz=hz) for hz in rates]
    for hz, actual in zip(rates, adapter("gravity-flight", trials), strict=True):
        assert actual["status"] == "SCHEDULED" and actual["id"] == f"{hz}"
        position_m = np.linalg.norm(actual["r_m"] - np.r_[truth[:2], 0.])
        velocity_m_s = np.linalg.norm(actual["v_m_s"] - np.r_[truth[2:4], 0.])
        fuel_kg = abs(int(actual["propellant_mg"])*1e-6 + dry - truth[4])
        if hz == 1:
            # Far too coarse on purpose. It shows that the rate reaches the solver.
            print(f"{drums} drums at 1 Hz, as a control: {position_m:.6g} m and {velocity_m_s:.6g} m/s")
            assert position_m > 2 * finest_m
            continue
        print(f"{drums} drums, two burns at {hz} Hz. Errors {position_m:.6g} m, {velocity_m_s:.6g} m/s and {fuel_kg:.6g} kg")
        assert position_m < 1e-3 and velocity_m_s < 1e-6 and fuel_kg < 1e-7
        finest_m = position_m
print("PASS")
