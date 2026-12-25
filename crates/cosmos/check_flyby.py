"""Validate translated Rust frame transitions against direct inertial SciPy integration."""
import json
import platform
import sys

import numpy as np
import scipy
from scipy.integrate import solve_ivp


def reference(case):
    masses, orbits = {}, {}
    for row in case["rails"]:
        index, mu, orbit = row["id"], row["mu"], row["orbit"]
        if orbit:
            parent = orbit["parent"]
            radius = orbit["radius_m"]
            node, inclination = orbit["node_rad"], orbit["inclination_rad"]
            sin_n, cos_n = np.sin(node), np.cos(node)
            x = radius * np.array([cos_n, sin_n, 0.])
            y = radius * np.array([-sin_n*np.cos(inclination), cos_n*np.cos(inclination), np.sin(inclination)])
            orbits[index] = (parent, x, y, orbit["phase_rad"], np.sqrt(masses[parent]/radius**3))
        masses[index] = mu

    anchor = np.array(case["start"]["r_m"])

    def gradient(t, state):
        positions = {1: np.zeros(3)}
        for i, (parent, x, y, phase, omega) in orbits.items():
            angle = phase + omega*t
            positions[i] = positions[parent] + x*np.cos(angle) + y*np.sin(angle)
        acceleration = np.zeros(3)
        for i, center in positions.items():
            delta = (center-anchor)-state[:3]
            acceleration += masses[i]*delta/np.linalg.norm(delta)**3
        return np.r_[state[3:], acceleration]

    state0 = [0., 0., 0., *case["start"]["v_m_s"]]
    duration = int(case["elapsed_us"]) / 1_000_000
    truth = solve_ivp(gradient, [0, duration], state0, method="DOP853",
                      rtol=1e-13, atol=1e-12, max_step=duration/32)
    assert truth.success
    end = case["end"]
    error = np.r_[np.array(end["r_m"])-anchor, end["v_m_s"]] - truth.y[:, -1]
    return [np.linalg.norm(error[:3]), np.linalg.norm(error[3:])]


cases = [json.loads(line) for line in sys.stdin]
assert len(cases) == 24 and all(case["switches"] == [[10, 11], [11, 10]] for case in cases)
errors = np.array([reference(case) for case in cases])
position, velocity = np.max(errors, axis=0)
print(f"Python {platform.python_version()}, NumPy {np.__version__}, SciPy {scipy.__version__}")
print(f"{len(cases)} flybys, {len(cases)*2} frame switches, max {max(c['steps'] for c in cases)} advancement steps")
print(f"Max absolute errors {position:.9g} m, {velocity:.9g} m/s")
assert position < 1e-3 and velocity < 1e-6
print("PASS")
