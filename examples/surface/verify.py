"""Independent planar, unpowered entry and cross-cadence checks.

The reference evaluates the authored model in reduced coordinates and locates
hybrid events in continuous time using SciPy DOP853. No Rust outputs enter its
initial state or event decisions. The tested executable runs unchanged.
"""
from __future__ import annotations

import copy
import json
import math
import platform
from pathlib import Path
import subprocess

import numpy as np
import scipy
from scipy.integrate import solve_ivp

HERE = Path(__file__).resolve().parent
BINARY = HERE.parents[1] / "target/release/gravity-surface"


def run(sc: dict, hz: int = 60) -> dict:
    experiment = copy.deepcopy(sc)
    experiment["model"]["cadence_hz"] = hz
    experiment["trace_every_ticks"] = 0
    result = subprocess.run(
        [BINARY, "-"], check=True, text=True, capture_output=True, timeout=30,
        input=json.dumps(experiment, allow_nan=False)
    )
    return json.loads(result.stdout)


def reference(sc: dict) -> dict:
    """Planar SI entry. Solve separate sensible, ablation and cooling arcs."""
    model, initial = sc["model"], sc["initial"]
    p, craft = model["planet"], model["craft"]
    assert sc["segments"][0]["control"] == {} and len(sc["segments"]) == 1
    assert initial["spin_rad_s"] == [0, 0, 0]
    assert initial["attitude_xyzw"][:2] == [0, 0]
    assert len(craft["cells"]) == 1
    cell, = craft["cells"]
    face = cell["facet"]
    assert face["offset_m"] == [0, 0, 0] and face["normal"] == [1, 0, 0]
    assert all(k["lift_slope"] == 0 for k in face["curve"])
    outer = cell.get("coating")
    turn = 2 * math.atan2(*initial["attitude_xyzw"][2:])
    heading = (math.cos(turn), math.sin(turn))
    mass = sum(k["dry_kg"] for k in craft["members"]) + initial["fuel_mg"] * 1e-6
    speed = p["omega_rad_s"][2]
    layers = p["air"]["layers"]
    assert all("wind_m_s" not in k for k in layers)
    height, density, sound = (np.array([k[name] for k in layers]) for name in
                              ("height_m", "density_kg_m3", "sound_m_s"))
    logs = np.log(density[:-1])
    mach, drag = (np.array([k[name] for k in face["curve"]]) for name in ("mach", "drag"))
    mu, radius = p["mu_m3_s2"], p["radius_m"]
    coating_mass = outer["mass_kg"] if outer else 0.
    skin_cap, core_cap = cell["skin_j_k"], cell["core_j_k"]
    sink4 = p["radiation_sink_k"] ** 4
    sigma = 5.670374419e-8 * cell["radiating_m2"]

    def loads(y):
        x, z, u, v, skin, core, film, *_ = y
        r = math.hypot(x, z)
        h = r - radius
        if h <= height[-2]:
            rho = math.exp(np.interp(h, height[:-1], logs))
        else:
            fade = max(0., (height[-1] - h) / (height[-1] - height[-2]))
            rho = density[-2] * fade ** 2
        air_u, air_v = u + speed * z, v - speed * x
        w = math.hypot(air_u, air_v)
        area = face["area_m2"] * max(0., (air_u * heading[0] + air_v * heading[1]) / w)
        cd = np.interp(w / np.interp(h, height, sound), mach, drag)
        d = 0.5 * w * rho * area * cd / (mass + film)
        q = face["heat_coefficient"] * w ** 3 * area * math.sqrt(rho / face["nose_radius_m"])
        conduct = cell["conductance_w_k"] * (skin - core)
        emission = sigma * (skin**4 - sink4)
        return (-mu*x/r**3 - d*air_u, -mu*z/r**3 - d*air_v,
                q - conduct - emission, conduct, q, emission)

    def rhs(_, y):
        gx, gz, net, transfer, power, emission = loads(y)
        frozen = mode == "ablating"
        return (y[2], y[3], gx, gz, 0. if frozen else net / skin_cap,
                transfer / core_cap, -net / outer["latent_j_kg"] if frozen else 0.,
                power, emission)

    def activate(_, y):
        return y[4] - outer["activation_k"]

    def exhaust(_, y):
        return y[6]

    def cool(_, y):
        return loads(y)[2]

    def failure(_, y):
        return y[4] - cell["skin_limit_k"]

    activate.direction = failure.direction = 1
    exhaust.direction = cool.direction = -1
    activate.terminal = exhaust.terminal = cool.terminal = True
    mode, t, times = "warming", 0., {}
    stop = int(sc["segments"][0]["duration_us"]) / 1e6
    y = np.array(initial["position_m"][:2] + initial["velocity_m_s"][:2]
                 + [initial["temperature_k"]]*2 + [coating_mass, 0., 0.])
    peak = y[4]
    for _ in range(4):
        events = [failure]
        if outer and mode == "warming":
            events += [activate]
        elif mode == "ablating":
            events += [exhaust, cool]
        sol = solve_ivp(rhs, (t, stop), y, method="DOP853", rtol=1e-12, atol=1e-11,
                        events=events, max_step=0.08, dense_output=True)
        assert sol.success, sol.message
        peak = max(peak, np.max(sol.sol(np.linspace(t, sol.t[-1], 20001))[4]))
        t, y = sol.t[-1], sol.y[:, -1]
        if len(sol.t_events[0]):
            times["thermal_limit"] = sol.t_events[0][0]
        if sol.status == 0:
            break
        if mode == "warming":
            times["ablation_began"] = t
            mode = "ablating"
        else:
            if len(sol.t_events[1]):
                times["coating_exhausted"] = t
            mode = "cooling"
    assert abs(stop - t) < 1e-10
    return {"state": y.tolist(), "peak_skin_k": float(peak), "events_s": times}


def compare(sc: dict, expected: dict, hz: int) -> dict:
    result = run(sc, hz)
    sim = result["final_state"]
    x = expected["state"]
    assert np.max(np.abs([sim["position_m"][2], sim["velocity_m_s"][2]])) < 1e-10
    times = {
        next(iter(row["effect"])): (int(row["at_us"]) - int(sc["model"]["epoch_us"])) * 1e-6
        for row in result["events"] if isinstance(row["effect"], dict)
    }
    assert times.keys() == expected["events_s"].keys(), (times, expected["events_s"])
    cell, = sim["cells"]
    errors = {
        "position_m": math.dist(sim["position_m"][:2], x[:2]),
        "velocity_m_s": math.dist(sim["velocity_m_s"][:2], x[2:4]),
        "skin_k": abs(cell["skin_k"] - x[4]),
        "peak_skin_k": abs(result["maximum"]["skin_k"] - expected["peak_skin_k"]),
        "core_k": abs(cell["core_k"] - x[5]),
        "remaining_kg": abs(cell["coating_kg"] - x[6]),
        "heat_relative": abs(result["balance"]["flux"]["aerodynamic_j"] / x[7] - 1),
        "event_us": max(abs(times[k] - v)*1e6 for k, v in expected["events_s"].items()),
        "energy_residual_j": abs(result["balance"]["heat_residual_j"]),
    }
    limits = dict(position_m=0.1, velocity_m_s=0.001, skin_k=0.005, peak_skin_k=0.005,
                  core_k=0.001, remaining_kg=1e-4, heat_relative=1e-5, event_us=5.,
                  energy_residual_j=0.001)
    for key, limit in limits.items():
        assert errors[key] <= limit, (hz, key, limit, errors)
    return {"errors": errors, "event_times_s": times, "maximum": result["maximum"],
            "heat_j": result["balance"]["flux"]["aerodynamic_j"]}


def main():
    sc = json.loads((HERE / "entry.json").read_text())
    bare = json.loads((HERE / "entry-bare.json").read_text())
    thin = copy.deepcopy(sc)
    thin["model"]["craft"]["cells"][0]["coating"]["mass_kg"] = 2.
    data = {"machine": platform.machine(), "python": platform.python_version(),
            "numpy": np.__version__, "scipy": scipy.__version__, "entries": {}}
    for name, trial in (("coated", sc), ("bare", bare), ("thin", thin)):
        truth = reference(trial)
        cases = {hz: compare(trial, truth, hz) for hz in (60, 120, 240)}
        for low, high in [(60, 120), (120, 240)]:
            assert abs(cases[low]["heat_j"] / cases[high]["heat_j"] - 1) <= 1e-4
            for k in ("skin_k", "core_k"):
                assert abs(cases[low]["maximum"][k] / cases[high]["maximum"][k] - 1) <= 1e-4
        data["entries"][name] = {"reference": truth, "computed": cases}
    print(json.dumps(data, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
