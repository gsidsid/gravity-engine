//! Pieces of a world with one origin each. A piece has its own height, age and
//! relief, and its colour follows from them: ground of another colour is mostly
//! ground of another kind.
use super::{Grad, V, add, dot, mix, mul, noise, ramp, shown, spread, tangent};
use serde::{Deserialize, Serialize};

/// The widest old impacts. Lava or ice later filled the low ground they left,
/// so dark plains are round, or several round ones together.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Basins {
    pub count: u32,
    /// From rim to rim, for the widest and the narrowest.
    pub largest_m: f64,
    pub smallest_m: f64,
    pub depth_m: f64,
    /// 0 spreads them over the whole world. At 1 they gather on one side,
    /// where the crust is thin.
    pub gather: f64,
}

const MOST: usize = 12;

/// What the basins do to one place.
#[derive(Clone, Copy, Debug, Default)]
pub(super) struct Bowl {
    pub by: Grad,
    /// 1 on a floor, 0 outside.
    pub inside: Grad,
}

fn unit(v: V) -> V {
    mul(v, 1. / dot(v, v).sqrt().max(1e-9))
}

impl Basins {
    pub(super) fn validate(&self, radius_m: f64) -> bool {
        self.count as usize <= MOST
            && (1. ..=self.largest_m).contains(&self.smallest_m)
            && self.largest_m <= 1.5 * radius_m
            && (0. ..=0.1 * radius_m).contains(&self.depth_m)
            && (0. ..=1.).contains(&self.gather)
    }

    pub(super) fn at(&self, seed: u32, radius_m: f64, field: V, n: V, spacing: f64) -> Bowl {
        let seed = seed ^ mix(0xba51);
        let side = unit(spread(mix(seed ^ 0x51de)));
        let mut out = Bowl::default();
        let mut free = Grad { v: 1., g: [0.; 3] };
        for i in 0..self.count {
            let h = mix(seed ^ mix(0xb0 + i));
            let own = unit(spread(h));
            let on = unit(add(
                mul(own, 1.02 - 0.55 * self.gather),
                mul(side, 0.8 * self.gather),
            ));
            let k = f64::from(mix(h ^ 0x77) >> 16) / 65_536.;
            let k = if i == 0 { 1. } else { 0.85 * k };
            let r = 0.5 * (self.smallest_m + (self.largest_m - self.smallest_m) * k);
            let d = add(field, mul(on, -radius_m));
            let far = dot(d, d).sqrt().max(1e-6);
            if far > 2.1 * r {
                continue;
            }
            let mut t = Grad {
                v: far / r,
                g: mul(d, 1. / (far * r)),
            };
            // Later impacts have bitten into the rim.
            for (octave, long, high) in [
                (0, 0.9, 0.42),
                (1, 0.37, 0.24),
                (2, 0.15, 0.11),
                (3, 0.06, 0.05),
            ] {
                let seen = shown(0.5 * long * r, spacing);
                let wave = noise(h ^ mix(octave), mul(field, 1. / (long * r)));
                t = t.plus(Grad {
                    v: high * seen * wave.v,
                    g: mul(wave.g, high * seen / (long * r)),
                });
            }
            let floor = t.fade(0.4, 1.02).scale(-1.).shift(1.);
            let rim = t.fade(0.82, 1.02).plus(t.fade(1.02, 1.5).scale(-1.));
            // A wider basin is deeper, but not by much.
            let deep = self.depth_m * (0.6 + 0.4 * r / (0.5 * self.largest_m));
            // Where two meet, the later one does not dig twice as deep.
            out.by = out.by.plus(floor.times(free).scale(-deep));
            out.by = out.by.plus(rim.times(free).scale(0.22 * deep));
            free = free.times(floor.scale(-1.).shift(1.));
        }
        out.inside = free.scale(-1.).shift(1.);
        out.by.g = tangent(n, out.by.g);
        out
    }
}

/// One side of a world whose ground was made anew: lava, meltwater or mud
/// flowed over it and froze. It lies lower and is smooth, and only later
/// impacts mark it.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Renewed {
    /// The middle of that side.
    pub axis: V,
    /// Sine of the angle above the horizon of that axis where it begins.
    pub edge: f64,
    pub drop_m: f64,
    /// How far its shore strays from a circle, 0 to 1.
    pub ragged: f64,
    /// Share of the old relief that still shows through.
    pub left: f64,
    /// How much brighter it is than the old land, -1 to 1.
    pub pale: f64,
}

impl Renewed {
    pub(super) fn validate(&self, radius_m: f64) -> bool {
        (dot(self.axis, self.axis) - 1.).abs() < 1e-6
            && (-1. ..=1.).contains(&self.edge)
            && (-1. ..=1.).contains(&self.pale)
            && (0. ..=0.1 * radius_m).contains(&self.drop_m)
            && [self.ragged, self.left]
                .iter()
                .all(|v| (0. ..=1.).contains(v))
    }

    /// How much of the ground at a place is new.
    pub(super) fn at(&self, seed: u32, radius_m: f64, field: V, n: V, spacing: f64) -> Grad {
        let seed = seed ^ mix(0x4e3d);
        let s = dot(n, self.axis) - self.edge;
        if s.abs() > 0.05 + 0.8 * self.ragged {
            return Grad {
                v: ramp(s, -0.01, 0.01),
                g: [0.; 3],
            };
        }
        let mut s = Grad {
            v: s,
            g: mul(tangent(n, self.axis), 1. / radius_m),
        };
        let (mut long, mut high) = (0.8 * radius_m, 0.5 * self.ragged);
        for octave in 0..6_u32 {
            let seen = shown(0.5 * long, spacing);
            if seen == 0. {
                break;
            }
            let wave = noise(seed ^ mix(octave), mul(field, 1. / long));
            s = s.plus(Grad {
                v: high * seen * wave.v,
                g: mul(wave.g, high * seen / long),
            });
            long *= 0.42;
            high *= 0.5;
        }
        let mut new = s.fade(-0.035, 0.035);
        new.g = tangent(n, new.g);
        new
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The slope that comes with a height is that of the heights, and a side
    /// that far from its shore is cut short shows no step.
    #[test]
    fn slopes_of_units_fit_the_heights() {
        let basins = Basins {
            count: 9,
            largest_m: 700_000.,
            smallest_m: 200_000.,
            depth_m: 4000.,
            gather: 0.5,
        };
        let side = Renewed {
            axis: [0., 0.6, 0.8],
            edge: 0.1,
            drop_m: 3000.,
            ragged: 0.4,
            left: 0.2,
            pale: 0.,
        };
        let r = 1e6;
        assert!(basins.validate(r) && side.validate(r));
        let (mut floor, mut new) = (0, 0);
        for i in 0..6000_u32 {
            let a = f64::from(i) * 1e-3;
            let at = |s: f64| {
                let p = [r * a.cos(), r * a.sin(), s];
                let n = unit(p);
                let field = mul(n, r);
                let bowl = basins.at(i / 1000, r, field, n, 1.);
                let part = side.at(3, r, field, n, 1.);
                (
                    bowl.by.plus(part.scale(-side.drop_m)),
                    bowl.inside.v,
                    part.v,
                )
            };
            let (a, m, b) = (at(-2.), at(0.), at(2.));
            floor += usize::from(m.1 > 0.5);
            new += usize::from(m.2 > 0.9);
            let off = b.0.v - a.0.v - 4. * m.0.g[2];
            assert!(off.abs() < 0.2, "{i}: {off} m");
        }
        assert!((150..4000).contains(&floor), "{floor}");
        assert!((1000..5000).contains(&new), "{new}");
    }
}
