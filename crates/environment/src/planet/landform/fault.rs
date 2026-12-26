//! Where the crust was pulled apart or pushed together: canyons, cracks and
//! ridges.
//!
//! They follow the lines on which a smooth field is zero, so they bend, never
//! end in a dead stop and can be found from any place alone. A second, wider
//! field says in which regions the crust gave way. A line narrows and gets
//! shallow towards the edge of its region.
use super::{Grad, V, add, dot, mix, mul, noise, ramp, spread};
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Faults {
    /// Depth of a canyon or crack in metres. Below zero it is a ridge.
    pub depth_m: f64,
    /// From rim to rim.
    pub width_m: f64,
    /// Typical distance between lines.
    pub spacing_m: f64,
    /// Share of the world where the crust gave way.
    pub share: f64,
    /// 0 is a clean crack, 1 a canyon whose walls have slid and washed back.
    pub ragged: f64,
    /// How much darker, or below zero brighter, its floor is, -1 to 1.
    pub dark: f64,
    /// Grey to rust red, for what lies on that floor.
    pub iron: f64,
}

impl Faults {
    pub(super) fn validate(&self) -> bool {
        (-20_000. ..=20_000.).contains(&self.depth_m)
            && (20. ..=1e6).contains(&self.width_m)
            && (2. * self.width_m..=1e8).contains(&self.spacing_m)
            && (0. ..=1.).contains(&self.share)
            && (0. ..=1.).contains(&self.ragged)
            && (-1. ..=1.).contains(&self.dark)
            && (0. ..=1.).contains(&self.iron)
    }

    /// Height that the lines add at a place, and how much of it is floor.
    pub(super) fn cut(&self, seed: u32, field: V, spacing: f64) -> (Grad, f64) {
        let seen = ramp(self.width_m / spacing.max(1e-3), 1., 3.);
        if seen == 0. {
            return (Grad::default(), 0.);
        }
        let one = 1. / self.spacing_m;
        // The noise lies between -0.6 and 0.6 for most places.
        let level = 0.55 - 1.1 * self.share;
        let broke = noise(seed ^ mix(0x91f3), mul(field, 0.29 * one)).v;
        let open = ramp(broke, level - 0.03, level + 0.22);
        if open == 0. {
            return (Grad::default(), 0.);
        }
        // Pulled in one direction, the crust breaks across it. The field is
        // stretched along that line, so few of the lines close to a ring.
        let a = spread(mix(seed ^ 0x77e1));
        let a = mul(a, 1. / dot(a, a).sqrt().max(1e-3));
        let along = |v: V| add(v, mul(a, -0.88 * dot(v, a)));
        let mut line = noise(seed ^ mix(0x3b07), mul(along(field), one));
        line.g = along(line.g);
        // Distance to the line, from the value and its slope.
        let flat = 0.35;
        let steep = (dot(line.g, line.g) + flat * flat).sqrt();
        let far = line.v.abs() / steep * self.spacing_m;
        if far > 1.4 * self.width_m {
            return (Grad::default(), 0.);
        }
        // It is wider in some stretches than in others.
        let wide = noise(seed ^ mix(0x1d35), mul(field, 0.4 / self.width_m)).v;
        let half = 0.5 * self.width_m * (0.25 + 0.75 * open) * (1. + 0.8 * self.ragged * wide);
        let away = mul(line.g, line.v.signum() / steep);
        let mut x = Grad {
            v: far / half,
            g: mul(away, 1. / half),
        };
        // Slides bite alcoves into the walls and leave spurs between them.
        let mut long = 0.9 * self.width_m;
        for octave in 0..4_u32 {
            if long < 4. * spacing || self.ragged == 0. {
                break;
            }
            let bite = noise(seed ^ mix(0xc41 + octave), mul(field, 1. / long));
            let deep = 0.42 * self.ragged * long / self.width_m;
            x.v += deep * bite.v;
            x.g = add(x.g, mul(bite.g, deep / long));
            long *= 0.42;
        }
        let deep = self.depth_m * open * seen;
        // A canyon has a level floor and steep walls, a ridge a round back.
        let low = if self.depth_m > 0. { 0.45 } else { 0. };
        let wall = x.fade(low, 1.);
        let inside = 1. - wall.v;
        (
            Grad {
                v: -deep * inside,
                g: mul(wall.g, deep),
            },
            inside * open * seen,
        )
    }
}
