"""Replay the actual controller outputs through an independent 3D reference.

Only the accepted command tape enters the reference. The rotational state is
body angular velocity, unlike the Rust integrator's inertial angular momentum.
The mass, first moment and inertia below come from box dimensions and the
parallel-axis theorem. The supplied experiment has no air, outages or contacts.
"""
from __future__ import annotations

import json
import math
from pathlib import Path
import platform
import subprocess

import numpy as np
import scipy
from scipy.integrate import solve_ivp
from scipy.spatial.transform import Rotation

HERE = Path(__file__).resolve().parent
BINARY = HERE.parents[1] / "target/release/gravity-avionics"


def run(name):
    scenario = json.loads((HERE / name).read_text())
    scenario["trace_every"] = 1
    result = subprocess.run([BINARY, "-"], input=json.dumps(scenario), text=True,
                            timeout=30, check=True, capture_output=True)
    return scenario, json.loads(result.stdout)


def box_properties(members):
    assert all(m.get("orientation_xyzw") is None and m.get("form") is None for m in members)
    mass = sum(m["dry_kg"] for m in members)
    center = sum(m["dry_kg"] * np.array(m["center_m"]) for m in members) / mass
    inertia = np.zeros((3, 3))
    for part in members:
        a = np.array(part["half_extents_m"])
        d = np.array(part["center_m"]) - center
        body = np.diag((a@a - a**2) / 3)
        inertia += part["dry_kg"] * (body + np.eye(3) * (d@d) - np.outer(d, d))
    return mass, center, inertia


def replay(sc, log):
    initial = sc["initial"]
    p, craft = sc["model"]["planet"], sc["model"]["craft"]
    assert p["air"]["layers"] == [] and not log["final_state"]["contact_solver"]
    assert all(c.get("coating") is None and c["radiating_m2"] == 0 for c in craft["cells"])
    assert all(not c["failed"] for c in log["final_state"]["cells"])
    dry, center, matrix = box_properties(craft["members"])
    assert math.dist(center, log["initial"]["center_in_datum_m"]) < 1e-12
    wheel = craft["wheel"]
    rotor = wheel["rotor_inertia_kg_m2"]
    tank = np.eye(3) * 0.4 * craft["tank_radius_m"] ** 2
    mu = p["mu_m3_s2"]
    flow = craft["engine"]["flow_mg_s"]
    q0 = initial["attitude_xyzw"]
    w0 = Rotation.from_quat(q0).inv().apply(initial["spin_rad_s"])
    # [r, v, xyzw, body rate, rotor momentum, fuel kg, electrical J,
    #  wheel work J, external rotational work J, rotational energy out J]
    y = np.r_[initial["position_m"], initial["velocity_m_s"], q0, w0, np.zeros(3),
              initial["fuel_mg"] * 1e-6, 0., 0., 0., 0.]
    init_energy = 0.5 * w0 @ (matrix + tank * y[16]) @ w0
    gimbal = np.zeros(2)
    origin = int(sc["model"]["epoch_us"])
    instant, debit = origin, 0
    checks = []

    def compare(sample):
        body = Rotation.from_quat(y[6:10])
        return (math.dist(sample["position_m"], y[:3]), math.dist(sample["velocity_m_s"], y[3:6]),
                (Rotation.from_quat(sample["attitude_xyzw"]).inv() * body).magnitude(),
                math.dist(sample["spin_rad_s"], body.apply(y[10:13])),
                math.dist(sample["wheel_body_nms"], y[13:16]))

    for pulse in log["trace"]:
        cmd = pulse["applied"]
        until = int(pulse["until_us"])
        assert int(pulse["measured"]["at_us"]) == instant < until
        elapsed = until - instant
        duration = elapsed / 1e6
        usage = cmd["throttle_ppm"] + sum(cmd["jets_ppm"])
        assert usage <= 1_000_000
        debit += usage * flow * elapsed
        fuel_rate = usage * flow * 1e-12
        thrust = cmd["throttle_ppm"] * flow * 1e-12 * craft["engine"]["exhaust_m_s"]
        torque = np.zeros(3)
        rcs = np.zeros(3)
        for jet in craft["jets"]:
            duty = cmd["jets_ppm"][jet["slot"]]
            assert 0 <= duty <= jet["flow_limit_ppm"]
            force = np.array(jet["axis"]) * duty * flow * 1e-12 * jet["exhaust_m_s"]
            rcs += force
            torque += np.cross(jet["offset_m"], force)
        if cmd["steering"] == "free":
            motor = np.zeros(3)
            draw = 0.
        else:
            motor = np.array(cmd["steering"]["manual"]) * wheel["torque_nm"]
            draw = wheel["power_mw"] * 1e-3
        end = np.array(cmd["gimbal_rad"])
        reach = np.linalg.norm(end - gimbal) / craft["gimbal_rate_rad_s"]
        assert np.linalg.norm(end) <= craft["gimbal_limit_rad"] + 1e-12

        def servo(t):
            if t >= reach:
                return end
            return gimbal + (end - gimbal)*(t / reach)

        def state_rate(t, v):
            pos, vel = v[:3], v[3:6]
            q, w, h = v[6:10], v[10:13], v[13:16]
            i = matrix + tank*v[16]
            orient = Rotation.from_quat(q)
            pitch, yaw = servo(t)
            main = thrust * Rotation.from_rotvec([0., -pitch, yaw]).apply([1., 0., 0.])
            moment = torque + np.cross(craft["thrust_offset_m"], main)
            accel = orient.apply(rcs + main) / (dry + v[16]) - mu*pos / np.linalg.norm(pos)**3
            alpha = np.linalg.solve(i, moment + motor - np.cross(w, i@w + h))
            dq = np.r_[w*q[3] + np.cross(q[:3], w), -q[:3]@w] * 0.5
            return np.r_[vel, accel, dq, alpha, -motor, -fuel_rate,
                         draw, motor@(w-h/rotor), w@moment, 0.5*fuel_rate*(w@tank@w)]

        edges = [0., duration]
        if 1e-12 < reach < duration - 1e-12:
            edges.insert(1, reach)
        for start, stop in zip(edges, edges[1:]):
            solution = solve_ivp(state_rate, (start, stop), y, method="DOP853",
                                 first_step=stop-start, rtol=2e-12, atol=1e-12)
            assert solution.success, solution.message
            y = solution.y[:, -1]
            y[6:10] /= np.linalg.norm(y[6:10])
        gimbal = servo(duration)
        instant = until
        assert np.max(np.abs(y[13:16])) <= wheel["momentum_nms"] + 1e-6
        assert y[16] >= 0.

    checks.append(compare(log["final_state"]))
    pos, vel, angle, rate, rotor_error = checks[-1]
    spin = y[10:13]
    final_energy = 0.5 * (spin@(matrix + tank*y[16])@spin + (y[13:16]@y[13:16])/rotor)
    energy_error = abs(final_energy - init_energy - y[18] - y[19] + y[20])
    errors = dict(position_m=pos, velocity_m_s=vel, attitude_rad=angle,
                  rate_rad_s=rate, rotor_nms=rotor_error, reference_energy_j=energy_error,
                  wheel_heat_j=abs(y[17]-y[18]-log["balance"]["stored_heat_change_j"]),
                  mass_kg=abs(log["final_state"]["mass_kg"]-dry-y[16]))
    limits = dict(position_m=0.005, velocity_m_s=0.0005, attitude_rad=0.0001,
                  rate_rad_s=1e-5, rotor_nms=0.0001, reference_energy_j=1e-5, wheel_heat_j=0.01,
                  mass_kg=1e-7)
    for k, v in errors.items():
        assert v < limits[k], (k, v, limits[k], errors)
    assert debit // 10**12 == log["balance"]["spent_mg"]
    return {"errors": errors, "seconds": (instant-origin)/1e6, "spent_mg": debit//10**12,
            "rotor_plus_body_initial_j": float(init_energy),
            "rotor_plus_body_final_j": float(final_energy),
            "electric_j": float(y[17]), "motor_work_j": float(y[18]),
            "external_spin_work_j": float(y[19]), "advected_spin_energy_j": float(y[20])}


def main():
    scenario, nominal = run("hold.json")
    _, failed = run("outage.json")
    assert nominal["statistics"]["final_attitude_error_rad"] < 0.0005
    assert failed["statistics"]["final_attitude_error_rad"] > 1.
    result = dict(machine=platform.machine(), python=platform.python_version(),
                  scipy=scipy.__version__, numpy=np.__version__,
                  smooth_replay=replay(scenario, nominal),
                  nominal=nominal["statistics"], outage=failed["statistics"],
                  failure_events=failed["events"])
    print(json.dumps(result, allow_nan=False, indent=2))


if __name__ == "__main__":
    main()
