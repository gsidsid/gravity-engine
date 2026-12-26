//! Craters, for worlds where nothing wears them away faster than they fall.
//!
//! Each size has a lattice. A cell holds one crater or none, so a place only
//! asks the cells around it and needs no list of impacts.
use super::{Grad, V, add, dot, hash, mix, mul, shown, spread};
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Impacts {
    /// Share of cells with a crater, 0 to 1. Old ground has more.
    pub share: f64,
    /// Rim to rim, in metres. Thick air burns the small ones up.
    pub largest_m: f64,
    pub smallest_m: f64,
    /// Wider craters slump: flat floors, less depth, a central peak. The
    /// width falls with gravity, near 15 km on the Moon and 3 km on Earth.
    pub simple_m: f64,
}

/// Craters of one lattice are 0.6 to 1 times its size, and this share of a
/// cell. Their blankets then never reach past the neighbouring cells.
const FILL: f64 = 0.45;
/// Reach of a blanket in crater radii.
const BLANKET: f64 = 2.2;
/// Halvings from the largest size.
const SIZES: u32 = 14;

impl Impacts {
    pub(super) fn validate(&self, radius_m: f64) -> bool {
        (0. ..=1.).contains(&self.share)
            && (1. ..=1e7).contains(&self.smallest_m)
            && (self.smallest_m..=radius_m * 0.5).contains(&self.largest_m)
            && (1. ..=1e9).contains(&self.simple_m)
    }

    /// Depth of a fresh crater below the ground around it.
    pub fn depth(&self, width: f64) -> f64 {
        // A wide crater deepens only with the fourth root of its width.
        let slump = (width / self.simple_m).max(1.);
        0.17 * width / slump * slump.sqrt().sqrt()
    }

    /// Height that the impacts add or take at a place on the sphere, and how
    /// near it is to a rim (1) or a floor (-1).
    /// `even` runs a floor into its wall without an edge.
    pub(super) fn dig(
        &self,
        seed: u32,
        radius_m: f64,
        field: V,
        spacing: f64,
        even: bool,
    ) -> (Grad, f64) {
        let mut out = Grad::default();
        let mut crest = 0.;
        for octave in 0..SIZES {
            let size = self.largest_m / f64::from(1_u32 << octave);
            let seen = shown(0.6 * size, spacing);
            if size < self.smallest_m || seen == 0. {
                break;
            }
            let cell = size / FILL;
            let c = field.map(|x| (x / cell).floor() as i64);
            for at in 0..27_i64 {
                let id = [c[0] + at % 3 - 1, c[1] + at / 3 % 3 - 1, c[2] + at / 9 - 1];
                let h = hash(seed ^ mix(0x3c1d + octave), id[0], id[1], id[2]);
                let more = mix(h ^ 0x5bd1_e995);
                let part = |shift: u32| f64::from((more >> shift) & 1023) * (1. / 1023.);
                if part(0) >= self.share {
                    continue;
                }
                let o = spread(h);
                let inside: V = std::array::from_fn(|a| (id[a] as f64 + 0.5 + 0.5 * o[a]) * cell);
                // Lift the centre to the surface. A cell whose centre is far
                // from it belongs to no crater.
                let on = mul(inside, radius_m / dot(inside, inside).sqrt().max(1e-9));
                let gap = add(on, mul(inside, -1.));
                if dot(gap, gap) > 0.25 * cell * cell {
                    continue;
                }
                let width = size * (0.6 + 0.4 * part(10));
                let r = 0.5 * width;
                let d = add(field, mul(on, -1.));
                let q = dot(d, d);
                if q >= BLANKET * BLANKET * r * r {
                    continue;
                }
                // Later impacts and creeping dust soften the old ones.
                let young = 1. - part(20);
                let fresh = 0.2 + 0.8 * young * young;
                let (v, slope, rim) = self.profile(q.sqrt() / r, width, fresh, even);
                let far = q.sqrt().max(1e-6);
                out.v += v * seen;
                out.g = add(out.g, mul(d, slope / (r * far) * seen));
                crest += rim * seen;
            }
        }
        (out, crest.clamp(-1., 1.))
    }

    /// Height and its slope at `t` radii from the centre.
    fn profile(&self, t: f64, width: f64, fresh: f64, even: bool) -> (f64, f64, f64) {
        let depth = self.depth(width) * fresh;
        let rim = 0.21 * depth;
        // Share of the radius that is flat floor.
        let floor = 0.65 * (1. - (self.simple_m / width).min(1.).sqrt());
        let wall = (depth + rim) / (1. - floor * floor);
        let bowl = if t > floor && even && floor > 0. {
            // The same rim, but the slope starts at zero.
            let up = t * t - floor * floor;
            let foot = 0.3 * floor * floor;
            let wall = wall * (1. + foot / (1. - floor * floor));
            let k = 1. / (up + foot);
            (
                wall * up * up * k - depth,
                2. * wall * t * up * (up + 2. * foot) * k * k,
            )
        } else if t > floor {
            (wall * (t * t - floor * floor) - depth, 2. * wall * t)
        } else {
            (-depth, 0.)
        };
        let e = ((BLANKET - t) * (1. / (BLANKET - 1.))).max(0.);
        let cast = (rim * e * e * e, -3. / (BLANKET - 1.) * rim * e * e);
        // The lower of both, with the meeting line rounded.
        let gap = bowl.0 - cast.0;
        let round = 0.4 * rim * e;
        let root = (gap * gap + round * round).sqrt().max(1e-9);
        let (a, b) = (0.5 * (1. - gap / root), 0.5 * (1. + gap / root));
        let mut v = 0.5 * (bowl.0 + cast.0 - root);
        let mut slope = a * bowl.1 + b * cast.1;
        if floor > 0.2 && t < 0.25 {
            // The rebound leaves a peak.
            let s = 1. - 16. * t * t;
            v += 0.6 * floor * depth * s * s;
            slope -= 0.6 * floor * depth * 64. * t * s;
        }
        let near = if v > 0. { v / rim } else { v / depth };
        (v, slope, near.clamp(-1., 1.))
    }
}
