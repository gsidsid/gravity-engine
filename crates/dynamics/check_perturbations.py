"""Independent reference for docs/perturbations.md.

This file does not call the engine. It uses its own force formulas, SciPy's integrator and
apparent disc angles for shadows, where the engine uses cones. Without arguments it recomputes
the reference and compares it with the committed file. `--write` replaces that file. The Rust
test `matches_the_scipy_reference` compares the engine with it.
"""
import json
from pathlib import Path
import sys

import numpy as np
import scipy
from scipy.integrate import solve_ivp
from scipy.optimize import brentq

OUT = Path(__file__).resolve().parent / "tests/perturbations.json"
MU, R, J2 = 3.986004418e14, 6378137.0, 1.08262668e-3
SUN_MU, SUN_R, LUMINOSITY = 1.32712440018e20, 6.957e8, 3.828e26
MOON_MU, MOON_R, LIGHT = 4.9028e12, 1737400.0, 299792458.0
SUN = dict(start_m=[1.1e11, 0.9e11, 0.39e11], normal=[-0.39, 0.0, 1.1], rate_rad_s=1.991e-7)
MOON = dict(start_m=[-3.0e8, 2.2e8, 1.0e8], normal=[0.1, -0.2, 0.74], rate_rad_s=2.6617e-6)
POLE = np.array([0.05, -0.1, 1.0])
NODES, WEIGHTS = np.polynomial.legendre.leggauss(200)


def circle(c):
    start, n = np.array(c["start_m"]), np.array(c["normal"])
    ahead = np.cross(n / np.linalg.norm(n), start)
    return lambda t: start*np.cos(c["rate_rad_s"]*t) + ahead*np.sin(c["rate_rad_s"]*t)


sun, moon = circle(SUN), circle(MOON)


def j2_potential_gradient(r):
    """Written in Cartesian components of the body frame, then rotated back."""
    z = POLE / np.linalg.norm(POLE)
    x = np.cross([0.0, 1.0, 0.0], z)
    x /= np.linalg.norm(x)
    frame = np.array([x, np.cross(z, x), z])
    q = frame @ r
    d = np.linalg.norm(r)
    k = -1.5*J2*MU*R**2/d**5
    s = 5*q[2]**2/d**2
    return frame.T @ (k*q*np.array([1-s, 1-s, 3-s]))


def third(mu, source, r):
    d = source - r
    return mu*(d/np.linalg.norm(d)**3 - source/np.linalg.norm(source)**3)


def angles(sun_m, sun_r, body_m, body_r, r):
    s, b = sun_m - r, body_m - r
    chord = np.linalg.norm(s/np.linalg.norm(s) - b/np.linalg.norm(b))
    return (np.arcsin(sun_r/np.linalg.norm(s)), np.arcsin(body_r/np.linalg.norm(b)),
            2*np.arcsin(chord/2))


def fraction(a, b, c):
    """Sum rings about the center of the sun, each partly behind the body."""
    if c >= a + b:
        return 1.0
    if b >= a + c:
        return 0.0
    total = 0.0
    cuts = sorted({0.0, a, min(a, abs(b-c)), min(a, b+c)})
    for low, high in zip(cuts, cuts[1:]):
        # A sine substitution removes the square-root ends of the integrand.
        half, mid = (high-low)/2, (high+low)/2
        u = np.pi/2*NODES
        ring = mid + half*np.sin(u)
        # Half-angle form. The law of cosines subtracts numbers that are nearly equal here.
        square = np.sin((b+ring-c)/2)*np.sin((b-ring+c)/2) / (np.sin(ring)*np.sin(c))
        hidden = 2*np.arcsin(np.sqrt(np.clip(square, 0, 1))) / np.pi
        total += np.sum(WEIGHTS*np.pi/2*np.cos(u)*half*np.sin(ring)*hidden)
    return 1 - total/(2*np.sin(a/2)**2)


def light(t, r):
    return fraction(*angles(sun(t), SUN_R, np.zeros(3), R, r))


def run(case, forces, y, stop):
    ratio = case["area_m2"]*case["coefficient"]/case["mass_kg"]

    def rate(t, y):
        r = y[:3]
        a = -MU*r/np.linalg.norm(r)**3
        if "j2" in forces:
            a = a + j2_potential_gradient(r)
        if "third" in forces:
            a = a + third(SUN_MU, sun(t), r) + third(MOON_MU, moon(t), r)
        if "light" in forces:
            d = r - sun(t)
            n = np.linalg.norm(d)
            a = a + light(t, r)*LUMINOSITY/(4*np.pi*n**2*LIGHT)*ratio*d/n
        return np.r_[y[3:], a]
    exact = dict(method="DOP853", rtol=1e-13, atol=1e-9, max_step=60.0)
    times = [0.0, stop]
    if "light" in forces:
        # The force has a kink at each contact. A first run finds them and a second one
        # never steps across.
        def edge(sign):
            def f(t, y):
                a, b, c = angles(sun(t), SUN_R, np.zeros(3), R, y[:3])
                return c + sign*a - b
            return f
        rough = solve_ivp(rate, times, y, events=[edge(-1), edge(1)], **exact)
        assert rough.success
        times = [0.0, *sorted(np.concatenate(rough.t_events)), stop]
    for low, high in zip(times, times[1:]):
        out = solve_ivp(rate, [low, high], y, **exact)
        assert out.success
        y = out.y[:, -1]
    return y


def edges(r0, v0, stop):
    """Contacts on a circular orbit, from the two disc conditions."""
    radius, rate = np.linalg.norm(r0), np.linalg.norm(v0)/np.linalg.norm(r0)

    def at(t):
        return r0*np.cos(rate*t) + v0/rate*np.sin(rate*t)

    def outer(t):
        a, b, c = angles(sun(t), SUN_R, np.zeros(3), R, at(t))
        return c - a - b

    def inner(t):
        a, b, c = angles(sun(t), SUN_R, np.zeros(3), R, at(t))
        return c + a - b
    found = []
    grid = np.arange(0, stop+1, 5.0)
    for name, f in (("penumbra", outer), ("umbra", inner)):
        values = [f(t) for t in grid]
        for t, u, a, b in zip(grid, grid[1:], values, values[1:]):
            if a*b < 0:
                found.append(dict(t_s=brentq(f, t, u, xtol=1e-11, rtol=1e-14), edge=name, into=bool(b < 0)))
    assert abs(np.linalg.norm(at(1000.0)) - radius) < 1e-6
    return sorted(found, key=lambda e: e["t_s"])


def build():
    low = [[6.9e6, 1.0e5, -2.0e5], [-150.0, 5200.0, 5400.0]]
    high = [[3.0e7, -2.5e7, 1.2e7], [2100.0, 2000.0, 1100.0]]
    craft = dict(area_m2=40.0, coefficient=1.3, mass_kg=200.0)
    orbits = []
    for start, stop in ((low, 21600.0), (high, 172800.0)):
        for forces in (["j2"], ["third"], ["light"], ["j2", "third", "light"]):
            end = run(craft, forces, np.array(sum(start, [])), stop)
            orbits.append(dict(r_m=start[0], v_m_s=start[1], stop_s=stop, forces=forces,
                               end_m=end[:3].tolist(), end_m_s=end[3:].tolist()))
    # The parts of the disc hidden at many places, with sizes and gaps of every kind.
    rng = np.random.default_rng(87)
    discs = []
    while len(discs) < 200:
        sun_r, body_r = 10**rng.uniform(5, 9), 10**rng.uniform(5, 8)
        sun_m = np.array([-10**rng.uniform(9.5, 11.5), 0.0, 0.0])
        behind = body_r*10**rng.uniform(0.02, 3)
        a = np.arcsin(sun_r/(behind-sun_m[0]))
        b = np.arcsin(body_r/np.hypot(behind, body_r*0.01))
        small = min(a, b)
        c = max(0.0, rng.uniform(abs(a-b) - 0.4*small, a + b + 0.1*small))
        r = np.array([behind, behind*np.tan(min(c, 1.4)), 0.0])
        if np.linalg.norm(r) <= body_r*1.0001:
            continue
        found = angles(sun_m, sun_r, np.zeros(3), body_r, r)
        discs.append(dict(sun_m=sun_m.tolist(), sun_radius_m=sun_r, radius_m=body_r,
                          r_m=r.tolist(), fraction=fraction(*found)))
    speed = np.sqrt(MU/6.9e6)
    axis = np.array([0.2, -0.3, 0.9])
    axis /= np.linalg.norm(axis)
    first = np.cross(axis, [1.0, 0.0, 0.0])
    first /= np.linalg.norm(first)
    r0, v0 = 6.9e6*first, speed*np.cross(axis, first)
    return dict(
        body=dict(mu_m3_s2=MU, radius_m=R, j2=J2, pole=POLE.tolist()),
        sun=dict(mu_m3_s2=SUN_MU, radius_m=SUN_R, luminosity_w=LUMINOSITY, path=SUN),
        moon=dict(mu_m3_s2=MOON_MU, path=MOON), craft=craft, orbits=orbits, discs=discs,
        contacts=dict(r_m=r0.tolist(), v_m_s=v0.tolist(), stop_s=20000.0,
                      edges=edges(r0, v0, 20000.0)))


def gap(a, b):
    """Largest difference between two trees of the same shape."""
    if isinstance(a, dict):
        assert a.keys() == b.keys()
        return max(gap(a[k], b[k]) for k in a)
    if isinstance(a, list):
        assert len(a) == len(b)
        return max((gap(x, y) for x, y in zip(a, b)), default=0.0)
    if isinstance(a, (str, bool)):
        assert a == b
        return 0.0
    return abs(a - b)


def check(name, worst, bound):
    print(f"{name}: largest difference {worst:.3g}, allowed {bound:g}")
    assert worst <= bound


def check_discs(fresh, kept):
    """Places in relative terms, then the shares at the kept places.

    The places reach 1e11 m and come from powers of ten, which NumPy versions round differently.
    """
    lengths = ("sun_m", "sun_radius_m", "radius_m", "r_m")
    assert len(fresh) == len(kept)
    assert all(a.keys() == b.keys() == {*lengths, "fraction"} for a, b in zip(fresh, kept))
    check("disc places, relative", max(
        np.linalg.norm(np.subtract(a[k], b[k])) / np.linalg.norm(b[k])
        for a, b in zip(fresh, kept) for k in lengths), 1e-12)
    check("disc shares", max(
        abs(d["fraction"] - fraction(*angles(
            np.array(d["sun_m"]), d["sun_radius_m"], np.zeros(3), d["radius_m"], np.array(d["r_m"]))))
        for d in kept), 1e-11)


fresh = build()
print(f"Python {sys.version.split()[0]}, NumPy {np.__version__}, SciPy {scipy.__version__}")
if sys.argv[1:] == ["--write"]:
    OUT.write_text(json.dumps(fresh, indent=1) + "\n")
    print("wrote", OUT.name)
else:
    kept = json.loads(OUT.read_text())
    for part, bound in (("body", 0), ("sun", 0), ("moon", 0), ("craft", 0),
                        ("orbits", 1e-3), ("contacts", 1e-6)):
        check(part, gap(fresh[part], kept[part]), bound)
    check_discs(fresh["discs"], kept["discs"])
    print("PASS")
