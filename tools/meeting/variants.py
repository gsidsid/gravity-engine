"""Variants of the ground that test where a step comes from: python3 variants.py round|level"""
import sys
if sys.argv[1] == "round":
    # The floor of a wide crater runs into its wall without a corner.
    p = "crates/environment/src/planet/landform/impact.rs"
    old = "            (wall * (t * t - floor * floor) - depth, 2. * wall * t)\n"
    new = """            let u = t * t - floor * floor;
            let c = 0.3 * floor * floor;
            let s = 1. - floor * floor;
            let wall = wall * (s + c) / s;
            let k = 1. / (u + c).max(1e-12);
            (wall * u * u * k - depth, 2. * wall * t * u * (u + 2. * c) * k * k)
"""
else:
    # Dunes do not feel the slope below them.
    p = "crates/environment/src/planet/landform.rs"
    old = "let under = tangent(base.n, land.g);"
    new = "let under = [0.; 3];"
s = open(p).read()
assert s.count(old) == 1
open(p, "w").write(s.replace(old, new))
