//! Long cliffs, also on level land: faults and the edges of tables.
//!
//! A scarp only lifts the land along a line. Gullies then cut the raised edge
//! like any other slope, and hard beds turn what is left into faces, with
//! rubble slopes on the soft ones. So a cliff has another outline at every
//! height, and none is a wall pulled up from its foot.
//!
//! One height per place cannot stand upright. Truly vertical or hanging rock
//! is left to solid pieces beside the ground.
use super::{Grad, Land, V, dot, mix, mul, noise, ramp};
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Scarps {
    /// Greatest height. It changes along the cliff.
    pub height_m: f64,
    /// Typical distance between cliffs.
    pub spacing_m: f64,
}

/// Width of the raised edge for each metre of height, before water and beds.
const RUN: f64 = 1.45;

/// Half the width of a rounded upper edge, as a share of that.
const EDGE: f64 = 0.08;

impl Scarps {
    pub(super) fn validate(&self) -> bool {
        (20. ..=50_000.).contains(&self.height_m)
            && (6. * self.height_m..=1e7).contains(&self.spacing_m)
    }

    /// Metres of lift, and how much of a face this place is, 0 to 1.
    /// `even` rounds the upper edge a little, so that the slope has no jump.
    pub(super) fn lift(&self, land: &Land, field: V, even: bool) -> (Grad, f64) {
        let wave = |salt: u32, length: f64| {
            let mut q = noise(land.seed ^ mix(0x7a31 + salt), mul(field, 1. / length));
            q.g = mul(q.g, 1. / length);
            q
        };
        // Bays and headlands. The edge is where this is zero.
        let line = wave(0, self.spacing_m)
            .plus(wave(1, self.spacing_m / 3.7).scale(0.24))
            .plus(wave(2, self.spacing_m / 11.).scale(0.06));
        // Value over slope is the distance from the edge. Where the noise is
        // nearly level the edge leans back and ends.
        let steep = dot(line.g, line.g).sqrt().max(0.5 / self.spacing_m);
        let run = RUN * self.height_m;
        let t = line.scale(1. / (steep * run)).shift(0.5);
        if t.v <= 0. {
            return Default::default();
        }
        // Rubble makes the foot hollow. Hard rock on top keeps a sharp edge.
        let up = if even && (1. - EDGE..1. + EDGE).contains(&t.v) {
            let past = t.v - (1. - EDGE);
            let t = Grad {
                v: t.v - past * past / (4. * EDGE),
                g: mul(t.g, 1. - past / (2. * EDGE)),
            };
            t.times(t).times(t.scale(-0.5).shift(1.5))
        } else if t.v < 1. {
            t.times(t).times(t.scale(-0.5).shift(1.5))
        } else {
            Grad { v: 1., g: [0.; 3] }
        };
        let face = ramp(up.v, 0., 0.12) * (1. - ramp(t.v, 1., 1.25));
        let high = wave(3, self.spacing_m * 0.6)
            .scale(0.45)
            .shift(0.72)
            .scale(self.height_m);
        (up.times(high), face)
    }
}
