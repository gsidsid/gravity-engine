//! What lies on a world without weather: stains that came from outside or
//! froze out of thin gas, and bright lanes where ice split and rose.
use super::{Grad, V, dot, mix, mul, noise, ramp, shown, tangent, turn};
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
    /// Share of the ground that it covers inside.
    pub cover: f64,
    /// 0 for a soft clean edge, 1 for one that breaks up into patches.
    pub ragged: f64,
}

impl Stain {
    pub(super) fn validate(&self) -> bool {
        (dot(self.axis, self.axis) - 1.).abs() < 1e-6
            && (-1. ..=1.).contains(&self.edge)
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

/// Distance of the lanes of one family against their width.
const APART: f64 = 6.;
const FAMILIES: u32 = 3;

impl Lanes {
    pub(super) fn validate(&self) -> bool {
        (100. ..=1e7).contains(&self.width_m)
            && (0. ..=0.1 * self.width_m).contains(&self.groove_m)
            && (1. ..=100.).contains(&self.ridges)
            && (0. ..=1.).contains(&self.pale)
    }

    /// Ridges, and the share of lane at a place with its slope.
    pub(super) fn at(&self, seed: u32, field: V, n: V, spacing: f64) -> (Grad, Grad) {
        let mut ridges = Grad::default();
        let mut free = Grad::default().shift(1.);
        let long = APART * self.width_m;
        // Half a lane in units of the noise, whose slope is near one.
        let half = 0.5 / APART;
        let seen = shown(0.5 * self.width_m / self.ridges, spacing);
        for family in 0..FAMILIES {
            let part = |salt: u32, k: f64, high: f64| {
                let w = noise(seed ^ mix(salt + family), mul(field, k / long));
                Grad {
                    v: high * w.v,
                    g: tangent(n, mul(w.g, high * k / long)),
                }
            };
            let line = part(0x1a4e, 1., 1.)
                .plus(part(0x1a5e, 3.1, 0.07))
                .plus(part(0x1a6e, 11., 0.012));
            // They swell, thin out and end.
            let ends = part(0x1a7e, 0.3, 1.8).shift(0.35);
            let off = line.scale(line.v.signum() / half).plus(ends);
            if off.v >= 1.3 {
                continue;
            }
            let inside = off.fade(0.9, 1.3).scale(-1.).shift(1.);
            if seen > 0. {
                let k = 0.5 * self.ridges / half;
                let [cos, sin] = turn(k * line.v);
                let high = 0.5 * self.groove_m * seen;
                let wave = Grad {
                    v: 2. * high * cos,
                    g: mul(line.g, -2. * high * std::f64::consts::TAU * k * sin),
                };
                // The younger family breaks off where the older one runs.
                ridges = ridges.plus(wave.times(inside).times(free));
            }
            free = free.times(inside.scale(-1.).shift(1.));
        }
        (ridges, free.scale(-1.).shift(1.))
    }
}

#[cfg(test)]
mod tests {
    use super::{super::add, *};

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
            cover: 1.,
            ragged: 1.,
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
            let r = 3e5;
            let up = [a.cos(), a.sin(), 0.];
            let at = |s: f64| lanes.at(7, add(mul(up, r), [0., 0., s]), up, 1.);
            let ((a, _), (m, share), (b, _)) = (at(-0.5), at(0.), at(0.5));
            inside += usize::from(share.v > 0.5);
            assert!((b.v - a.v - m.g[2]).abs() < 0.05, "{i}");
        }
        assert!((400..4000).contains(&inside), "{inside}");
    }
}
