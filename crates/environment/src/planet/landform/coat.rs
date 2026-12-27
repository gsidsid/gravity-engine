//! What lies on a world without weather: stains that came from outside or
//! froze out of thin gas, and bright lanes where ice split and rose.
use super::{Grad, V, dot, hue, mix, mul, noise, ramp, shown, spread, tangent, turn};
use serde::{Deserialize, Serialize};

/// Dust or tar on one side, at one pole or in a belt.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Stain {
    /// The middle of the stained side, or the axis of a belt.
    pub axis: V,
    /// Sine of the angle above the horizon of that axis where it begins, -1 to 1.
    /// For a belt, the sine of half its width.
    pub edge: f64,
    pub belt: bool,
    /// How bright and how red it is, both 0 to 1.
    pub pale: f64,
    pub iron: f64,
    /// Its colour, on a body with [`super::Hues`].
    #[serde(default)]
    pub hue: Option<V>,
    /// Share of the ground that it covers inside.
    pub cover: f64,
    /// 0 for a soft clean edge, 1 for one that breaks up into patches.
    pub ragged: f64,
    /// How thick it lies. Dust only tints the ground. A thick layer buries all
    /// craters and dimples that are shallower.
    #[serde(default)]
    pub thick_m: f64,
}

impl Stain {
    pub(super) fn validate(&self) -> bool {
        (dot(self.axis, self.axis) - 1.).abs() < 1e-6
            && (-1. ..=1.).contains(&self.edge)
            && self.hue.as_ref().is_none_or(hue::valid)
            && (0. ..=1e5).contains(&self.thick_m)
            && [self.pale, self.iron, self.cover, self.ragged]
                .iter()
                .all(|v| (0. ..=1.).contains(v))
    }

    /// How much of it lies at a place.
    pub(super) fn at(&self, seed: u32, radius_m: f64, field: V, n: V, spacing: f64) -> f64 {
        let s = dot(n, self.axis);
        let inside = if self.belt {
            self.edge - s.abs()
        } else {
            s - self.edge
        };
        let soft = 0.2 - 0.14 * self.ragged;
        let mut long = 0.7 * radius_m;
        let mut high = 0.22 + 0.33 * self.ragged;
        let less = 0.45 + 0.27 * self.ragged;
        // Patches reach no further than all octaves together.
        if inside < -soft - high / (1. - less) {
            return 0.;
        }
        let mut fray = 0.;
        for octave in 0..6_u32 {
            let seen = shown(0.5 * long, spacing);
            if seen == 0. {
                break;
            }
            let k = 1. / long;
            fray += high * seen * noise(seed ^ mix(0x57a1 + octave), mul(field, k)).v;
            long *= 0.42;
            high *= less;
        }
        self.cover * ramp(inside + fray, -soft, soft)
    }
}

/// Lanes of younger, brighter ice with grooves along them, which cut older land
/// into pieces: Ganymede.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Lanes {
    pub width_m: f64,
    /// Height of the ridges in a lane over its grooves.
    pub groove_m: f64,
    /// Ridges side by side in a lane.
    pub ridges: f64,
    /// How bright the lanes are, 0 to 1.
    pub pale: f64,
}

/// Most lanes on a body.
const MOST: usize = 48;
/// Lanes for each width that the radius holds.
const DENSE: f64 = 3.;

/// What lanes do to a place.
pub(super) struct Laned {
    pub ridges: Grad,
    /// Share of lane.
    pub share: Grad,
    /// How much brighter than other lanes, -1 to 1.
    pub tone: f64,
}

impl Lanes {
    pub(super) fn validate(&self) -> bool {
        (100. ..=1e7).contains(&self.width_m)
            && (0. ..=0.1 * self.width_m).contains(&self.groove_m)
            && (1. ..=100.).contains(&self.ridges)
            && (0. ..=1.).contains(&self.pale)
    }

    /// Torn bands of all widths at all angles. An older one ends where a
    /// younger one crosses it, so the land between them is cut into blocks.
    pub(super) fn at(&self, seed: u32, radius_m: f64, field: V, n: V, spacing: f64) -> Laned {
        let mut ridges = Grad::default();
        let mut free = Grad::default().shift(1.);
        let mut tone = 0.;
        let part = |salt: u32, long: f64, high: f64| {
            let w = noise(seed ^ mix(salt), mul(field, 1. / long));
            Grad {
                v: high * w.v,
                g: tangent(n, mul(w.g, high / long)),
            }
        };
        // Two patterns of weak ice. Each lane follows its own share of both, so
        // no two bend alike.
        let bends = |salt: u32| {
            part(salt, 0.8 * radius_m, 0.2 * radius_m)
                .plus(part(salt + 1, 0.3 * radius_m, 0.07 * radius_m))
                .plus(part(salt + 2, 0.7 * self.width_m, 0.12 * self.width_m))
        };
        let (one, two) = (bends(0x1a4e), bends(0x1a5e));
        // Lanes swell to wide plains, thin out and break off, with torn edges.
        let mut torn = Grad::default();
        for (octave, high) in (0_u32..).zip([1.1, 0.75, 0.5, 0.3, 0.16]) {
            let long = 2.6 * self.width_m * [1., 0.4, 0.17, 0.07, 0.03][octave as usize];
            let seen = shown(0.5 * long, spacing);
            if seen == 0. {
                break;
            }
            torn = torn.plus(part(0x1a7e + octave, long, high * seen));
        }
        // Ridges wander, fork and die out: they slip against each other, and
        // whole patches of a lane are smooth.
        let long = self.width_m / self.ridges;
        let seen = shown(0.5 * long, spacing);
        let (slip, rough) = if seen > 0. {
            (
                part(0x1a91, 11. * long, 2.6)
                    .plus(part(0x1a92, 4. * long, 1.1))
                    .plus(part(0x1a93, 1.6 * long, 0.35)),
                part(0x1a94, 7. * long, 1.).fade(-0.4, 0.05),
            )
        } else {
            Default::default()
        };
        let count = ((DENSE * radius_m / self.width_m) as usize).clamp(3, MOST);
        let mut off = [Grad::default(); MOST];
        for i in 0..count {
            let h = mix(seed ^ mix(0x1a6e + i as u32));
            let [shift, wide, bright] = spread(mix(h ^ 0x51));
            let [lean, other, side] = spread(mix(h ^ 0x52));
            let axis = spread(h);
            let axis = mul(axis, 1. / dot(axis, axis).sqrt().max(1e-3));
            off[i] = Grad {
                v: radius_m * (dot(n, axis) - 0.4 * shift),
                g: tangent(n, axis),
            }
            .plus(one.scale(lean))
            .plus(two.scale(other));
            // Few are wide.
            let half = 0.5 * self.width_m * (0.35 + 1.3 * wide * wide);
            let far = off[i]
                .soft_abs(0.1 * half)
                .scale(1. / half)
                .plus(torn.scale(if side < 0. { -1.3 } else { 1.3 }))
                .shift(0.1);
            if far.v >= 1.1 || free.v <= 0. {
                continue;
            }
            let mut inside = far.fade(0.8, 1.1).scale(-1.).shift(1.);
            for (k, back) in [(h >> 7) as usize % 4, 4 + (h >> 13) as usize % 5]
                .into_iter()
                .enumerate()
            {
                if back < i {
                    let side = if (h >> (17 + k)) & 1 == 0 { 1. } else { -1. };
                    let past = off[i - 1 - back].scale(side / half);
                    inside = inside.times(past.fade(0., 0.15));
                }
            }
            if inside.v <= 0. {
                continue;
            }
            let on = inside.times(free);
            if seen > 0. {
                // Two sets of ridges of different width, so no two are alike.
                let mut wave = Grad::default();
                for (tight, high) in [(1., 0.8), (0.37, 0.6)] {
                    let phase = off[i].scale(tight / long).plus(slip.scale(tight));
                    let [cos, sin] = turn(phase.v);
                    wave = wave.plus(Grad {
                        v: high * cos,
                        g: mul(phase.g, -high * std::f64::consts::TAU * sin),
                    });
                }
                let wave = wave.times(rough);
                ridges = ridges.plus(wave.scale(self.groove_m * seen).times(on));
                tone += on.v * 1.6 * seen * wave.v;
            }
            tone += on.v * 0.5 * bright;
            free = free.times(inside.scale(-1.).shift(1.));
        }
        Laned {
            ridges,
            share: free.scale(-1.).shift(1.),
            tone,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Rare patches lie far from the edge. A cut that is too near would end
    /// them at a straight line.
    #[test]
    fn patches_of_a_ragged_stain_are_not_cut_off() {
        let stain = Stain {
            axis: [0., 0., 1.],
            edge: 0.1,
            belt: false,
            pale: 0.1,
            iron: 0.5,
            hue: None,
            cover: 1.,
            ragged: 1.,
            thick_m: 0.,
        };
        // Few worlds have one so far out, so look at many.
        let far = (0..400_000_u32).filter(|i| {
            let (s, c) = (f64::from(*i) * 2.399_963).sin_cos();
            let z = -0.66 - 0.04 * f64::from(*i) / 400_000.;
            let r = (1. - z * z).sqrt();
            let n = [r * c, r * s, z];
            stain.at(i % 200, 1.5e6, mul(n, 1.5e6), n, 1.) > 0.02
        });

        assert!(far.count() > 0);
    }

    /// The slope that comes with a height is that of the heights.
    #[test]
    fn slopes_of_lanes_fit_the_heights() {
        let lanes = Lanes {
            width_m: 20_000.,
            groove_m: 150.,
            ridges: 8.,
            pale: 0.8,
        };
        assert!(lanes.validate());
        let mut inside = 0;
        for i in 0..5000 {
            let a = f64::from(i) * 1e-3;
            let r = 1e6;
            let at = |s: f64| {
                let p = [r * a.cos(), r * a.sin(), s];
                let n = mul(p, 1. / dot(p, p).sqrt());
                lanes.at(7, r, mul(n, r), n, 1.)
            };
            let (a, m, b) = (at(-0.5), at(0.), at(0.5));
            inside += usize::from(m.share.v > 0.5);
            assert!(
                (b.ridges.v - a.ridges.v - m.ridges.g[2]).abs() < 0.05,
                "{i}"
            );
        }
        assert!((400..4000).contains(&inside), "{inside}");
    }
}
