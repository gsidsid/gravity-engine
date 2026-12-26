"""Independent reference for docs/irregular-bodies.md.

This file does not call the engine. Gravity comes from ESA's `polyhedral-gravity` package,
which evaluates Tsoulis's line integrals where the engine uses Werner and Scheeres and a
harmonic series. SciPy integrates the orbits. Without arguments it recomputes the reference
and compares it with the committed file. `--write` replaces that file. The Rust test
`matches_the_independent_reference` compares the engine with it.

    pip install numpy scipy polyhedral-gravity
"""
import json
from pathlib import Path
import sys

import numpy as np
from polyhedral_gravity import GravityEvaluable, Polyhedron, PolyhedronIntegrity
from scipy.integrate import solve_ivp
from scipy.spatial.transform import Rotation

OUT = Path(__file__).resolve().parent / "tests/irregular.json"
G, DENSITY = 6.6743e-11, 2200.0
LOBES = [((1500.0, 100.0, 0.0), 1700.0), ((-1300.0, -200.0, 150.0), 1450.0)]
STEADY = dict(spin_rad_s=[0.0, 0.0, 0.0], precession_rad_s=[2e-5, -3e-5, 1.4e-4])
TUMBLE = dict(spin_rad_s=[9e-5, 0.0, 2e-5], precession_rad_s=[0.0, 5e-5, 1.1e-4])


def split(points, triangles):
    points, middle, out = list(points), {}, []

    def mid(i, j):
        key = (min(i, j), max(i, j))
        if key not in middle:
            p = points[i] + points[j]
            points.append(p/np.linalg.norm(p))
            middle[key] = len(points) - 1
        return middle[key]
    for a, b, c in triangles:
        ab, bc, ca = mid(a, b), mid(b, c), mid(c, a)
        out += [(a, ab, ca), (b, bc, ab), (c, ca, bc), (ab, bc, ca)]
    return np.array(points), out


def two_lobes():
    """The outline of two overlapping balls seen from a point in the neck."""
    points = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], float)
    triangles = [(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)]
    for _ in range(3):
        points, triangles = split(points, triangles)
    radii = []
    for u in points:
        far = [np.dot(u, c) + np.sqrt(max(np.dot(u, c)**2 - np.dot(c, c) + r*r, 0.0))
               if np.dot(u, c)**2 - np.dot(c, c) + r*r >= 0 else 0.0 for c, r in LOBES]
        radii.append(max(far))
    return np.round(points*np.array(radii)[:, None], 3), triangles


def main():
    points, triangles = two_lobes()
    a, b, c = (points[[t[k] for t in triangles]] for k in range(3))
    six = np.einsum("ij,ij->i", a, np.cross(b, c))
    # Every face looks away from the inner point, so the winding is outward. The package's
    # own check casts rays along the axes and miscounts on this mesh's symmetric corners.
    assert (six > 0).all()
    volume = six.sum()/6
    center = ((a+b+c)*six[:, None]).sum(0)/(24*volume)
    mu = G*DENSITY*volume
    body = GravityEvaluable(Polyhedron(
        (points-center, triangles), density=DENSITY, integrity_check=PolyhedronIntegrity.DISABLE))
    scale = 6.6743e-11/G

    def field(r):
        potential, pull, _ = body(r, parallel=False)
        return potential*scale, np.array(pull)*scale

    # The package may define either sign. Attraction points inward.
    probe = np.array([9000.0, 0.0, 0.0])
    sign = -np.sign(field(probe)[1][0])
    rng = np.random.default_rng(196)
    samples = []
    outer = np.linalg.norm(points-center, axis=1).max()
    for distance in np.concatenate([np.geomspace(0.05, 30, 60), np.linspace(1.9, 2.4, 12)]):
        u = rng.normal(size=3)
        r = u/np.linalg.norm(u)*distance*outer
        potential, pull = field(r)
        samples.append(dict(r_m=r.tolist(), potential_m2_s2=abs(potential), pull_m_s2=(sign*pull).tolist()))

    orbits = []
    circular = lambda r: np.sqrt(mu/r)
    for name, spin, r, v, seconds in [
        ("far", STEADY, [12000.0, 0, 0], [0, circular(12000.0)*0.8, circular(12000.0)*0.6], 200000.0),
        ("low", STEADY, [0, 5200.0, 0], [circular(5200.0), 0, 0.1], 40000.0),
        ("tumbling", TUMBLE, [0, 0, 6500.0], [0.3, circular(6500.0), 0], 60000.0),
        ("flyby", TUMBLE, [-40000.0, 4200.0, 300.0], [18.0, 0, 0], 4500.0),
        ("drop", STEADY, [0, 300.0, 4000.0], [0, 0, 0], 900.0),
    ]:
        def rate(t, y):
            q = Rotation.from_rotvec(np.array(spin["precession_rad_s"])*t) * Rotation.from_rotvec(
                np.array(spin["spin_rad_s"])*t)
            return np.concatenate([y[3:], q.apply(sign*field(q.inv().apply(y[:3]))[1])])
        # Equal weight to position and velocity, whatever their units.
        out = solve_ivp(rate, (0, seconds), np.array(r+v, float), method="DOP853", rtol=3e-13,
                        atol=[1e-8]*3+[1e-11]*3, t_eval=np.linspace(0, seconds, 5)[1:])
        assert out.success
        orbits.append(dict(name=name, **spin, r_m=r, v_m_s=v,
                           points=[dict(t_s=t, r_m=y[:3].tolist(), v_m_s=y[3:].tolist()) for t, y in zip(out.t, out.y.T)]))
    data = dict(mu_m3_s2=mu, volume_m3=volume, center_m=center.tolist(),
                mesh=dict(vertices_m=points.tolist(), triangles=[list(map(int, t)) for t in triangles]),
                samples=samples, orbits=orbits)
    if "--write" in sys.argv:
        OUT.write_text(json.dumps(data, separators=(",", ":"))+"\n")
        return
    old = json.loads(OUT.read_text())
    worst = max(np.linalg.norm(np.subtract(p["r_m"], q["r_m"])) for x, y in zip(old["orbits"], data["orbits"])
                for p, q in zip(x["points"], y["points"]))
    pull = max(np.linalg.norm(np.subtract(p["pull_m_s2"], q["pull_m_s2"]))/np.linalg.norm(p["pull_m_s2"])
               for p, q in zip(old["samples"], data["samples"]))
    print(f"positions within {worst:.2e} m, pull within {pull:.2e}")
    assert old["mesh"] == data["mesh"] and worst < 1e-4 and pull < 1e-9


if __name__ == "__main__":
    main()
