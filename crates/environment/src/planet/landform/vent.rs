//! Lakes of lava in sunken floors, with rings of what they threw out.
use super::{Grad, V, add, dot, hash, mix, mul, noise, ramp, spread};

/// What the vents do to one place.
#[derive(Clone, Copy, Debug, Default)]
pub(super) struct Fumes {
    pub by: Grad,
    /// How much this is a lake.
    pub lake: f64,
    /// How long ago that lake froze over, 0 to 1.
    pub cold: f64,
    /// Red fallout around the largest, and white frost.
    pub red: f64,
    pub frost: f64,
}

const SIZES: u32 = 5;
/// Reach of the fallout as a share of a cell.
const REACH: f64 = 0.45;

/// `share` of the places for a vent have one.
pub(super) fn vents(share: f64, seed: u32, radius_m: f64, field: V, spacing: f64) -> Fumes {
    let mut out = Fumes::default();
    let mut cell = 0.8 * radius_m;
    for size in 0..SIZES {
        if REACH * cell < 2. * spacing {
            break;
        }
        let c = field.map(|x| (x / cell).floor() as i64);
        for at in 0..27_i64 {
            let id = [c[0] + at % 3 - 1, c[1] + at / 3 % 3 - 1, c[2] + at / 9 - 1];
            let h = hash(seed ^ mix(0x4e17 + size), id[0], id[1], id[2]);
            let more = mix(h ^ 0x5bd1_e995);
            let part = |shift: u32| f64::from((more >> shift) & 1023) * (1. / 1023.);
            if part(0) >= share {
                continue;
            }
            let o = spread(h);
            let inside: V = std::array::from_fn(|a| (id[a] as f64 + 0.5 + 0.5 * o[a]) * cell);
            let far = dot(inside, inside).sqrt().max(1e-9);
            if (far - radius_m).abs() > 0.5 * cell {
                continue;
            }
            let d = add(field, mul(inside, -radius_m / far));
            let q = dot(d, d);
            if q >= REACH * REACH * cell * cell {
                continue;
            }
            let far = q.sqrt().max(1e-6);
            // They are 41 km wide on average on Io, and 200 km at most.
            let wide = part(10) * part(10);
            let r = cell
                * if size == 0 {
                    0.012 + 0.035 * wide
                } else {
                    0.02 + 0.03 * wide
                };
            // Walls slid in pieces, so the outline has bays and corners.
            let a = noise(more, mul(d, 1. / r));
            let b = noise(more ^ 0x51, mul(d, 3. / r));
            let t = Grad {
                v: far / r + 0.7 * a.v + 0.22 * b.v,
                g: add(
                    mul(d, 1. / (far * r)),
                    add(mul(a.g, 0.7 / r), mul(b.g, 0.66 / r)),
                ),
            };
            let seen = ramp(r / spacing.max(1e-3), 0.5, 2.);
            let wall = t.fade(0.88, 1.12);
            let deep = (0.05 * r).min(400.) * seen;
            out.by = out.by.plus(Grad {
                v: deep * (wall.v - 1.),
                g: mul(wall.g, deep),
            });
            let lake = (1. - wall.v) * seen;
            if lake > out.lake {
                // Most have a crust, and frost lies on some.
                (out.lake, out.cold) = (lake, part(20));
            }
            // Plumes rise in an umbrella and come down in a ring.
            let reach = far / (REACH * cell);
            let streak = noise(more ^ 0x77, mul(d, 6. / far)).v;
            let edge = reach * (1. + 0.12 * streak + 0.1 * a.v);
            let ring = ramp(edge, 0.35, 0.6) * (1. - ramp(edge, 0.62, 0.95));
            let near = (1. - ramp(edge, 0.05, 0.6)) * (1. + 0.5 * streak);
            if size == 0 && part(20) < 0.45 {
                out.red = out.red.max(ring);
                out.frost = out.frost.max(0.3 * near);
            } else {
                out.frost = out.frost.max(near * part(20)).min(1.);
            }
        }
        cell *= 0.4;
    }
    out
}
