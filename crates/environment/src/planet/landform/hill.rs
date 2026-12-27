//! Single hills on worn land.
//!
//! When slopes have worn back for long enough, the ranges are gone and only lumps
//! of the hardest rock stand on the plain, each for itself. A lump has a long
//! hollow foot of what fell from it, and a steep head. Where a hard bed lies on
//! top, the head ends level. No two have the same outline, size or height.
use super::{Grad, V, add, cross, dot, hash, mix, mul, noise, shown, spread};

/// Size of the cells that hold one hill at most, in metres.
const CELL_M: f64 = 7_000.;

/// One hill.
struct Hill {
    centre: V,
    /// From its middle to the end of its foot, in metres.
    reach_m: f64,
    high_m: f64,
    /// The way that it is long, and how much shorter it is across.
    along: V,
    slim: f64,
    /// Where the head begins and where it is full, as shares of the reach.
    head: [f64; 2],
    /// 0 for a piece of high land with an edge around it, 1 for a peak.
    peak: f64,
    /// Where a hard bed cuts it off, as a share of its height.
    bed: f64,
    own: u32,
}

/// The hill of a cell, if the ground passes through it and holds one.
/// `groups` tells how many a place has, 0 to 1.
fn hill(seed: u32, radius_m: f64, c: [i64; 3], groups: &dyn Fn(V) -> f64) -> Option<Hill> {
    let own = hash(seed ^ mix(0x6b1f), c[0], c[1], c[2]);
    let by = spread(own);
    let at: V = std::array::from_fn(|a| (c[a] as f64 + 0.5 + 0.45 * by[a]) * CELL_M);
    let long = dot(at, at).sqrt();
    if (long - radius_m).abs() > 0.5 * CELL_M {
        return None;
    }
    let centre = mul(at, radius_m / long);
    let [luck, size, tall] = spread(mix(own)).map(|x| 0.5 + 0.5 * x);
    if luck > 0.1 + 0.6 * groups(centre) {
        return None;
    }
    let [turn, slim, bed] = spread(mix(own ^ 0x35a1));
    // Many are small and few are large.
    let reach_m = 700. + 2_900. * size * size;
    let n = mul(centre, 1. / radius_m);
    let side = if n[0].abs() < 0.7 {
        [1., 0., 0.]
    } else {
        [0., 1., 0.]
    };
    let a = cross(n, side);
    let b = cross(n, a);
    let along = add(mul(a, turn), mul(b, 1.01 - turn.abs()));
    let [peak, ..] = spread(mix(own ^ 0x71c3));
    let peak = (0.7 + 2.5 * peak).clamp(0., 1.);
    let steep = (0.24 + 0.1 * tall) * (1. - 0.25 * peak);
    Some(Hill {
        centre,
        reach_m,
        high_m: reach_m * (0.1 + 0.13 * tall) * (1. + 0.45 * peak),
        along: mul(along, 1. / dot(along, along).sqrt()),
        slim: 1.45 + 0.45 * slim,
        head: [steep + 0.14, steep - 0.2],
        peak,
        bed: 0.95 + 0.4 * bed,
        own,
    })
}

impl Hill {
    fn at(&self, field: V, spacing: f64) -> Grad {
        let d = add(field, mul(self.centre, -1.));
        let reach = 1.35 * self.reach_m;
        if dot(d, d) > reach * reach {
            return Grad::default();
        }
        let one = 1. / self.reach_m;
        let wave = |k: f64, salt: u32| {
            let q = noise(self.own ^ mix(salt), mul(d, k * one));
            Grad {
                v: q.v,
                g: mul(q.g, k * one),
            }
        };
        // Distance from its middle, longer across than along.
        let less = 1. - self.slim;
        let bent = add(
            mul(d, self.slim),
            mul(self.along, dot(d, self.along) * less),
        );
        let r = (dot(bent, bent) * one * one + 1e-4).sqrt();
        let back = add(
            mul(bent, self.slim),
            mul(self.along, dot(bent, self.along) * less),
        );
        let round = Grad {
            v: r,
            g: mul(back, one * one / r),
        };
        // Its outline bulges and runs into spurs. The foot is smoother.
        let bulge = wave(1.9, 1).scale(0.2);
        let spurs = wave(5.3, 2)
            .scale(0.17)
            .plus(wave(13., 3).scale(0.07 * shown(0.05 * self.reach_m, spacing)));
        let foot = round.plus(bulge.times(round.shift(0.35)));
        let far = foot.plus(spurs.times(round.shift(0.35)));
        let gap = foot.scale(-1.).shift(1.).soft_floor(0.02);
        let foot = gap.times(gap).scale(0.45);
        let head = far.fade(self.head[0], self.head[1].max(0.));
        // The top of a peak is where its flanks meet, and that of a piece of high
        // land still climbs a little.
        let cone = far
            .scale(-1. / (self.head[0] + 0.05))
            .shift(1.)
            .soft_floor(0.06);
        let top = far.scale(-1.6).shift(1.).soft_floor(0.05);
        let flat = head.times(top.scale(0.35).shift(0.5));
        let high = foot
            .plus(flat.scale(1. - self.peak))
            .plus(cone.scale(0.8 * self.peak));
        // It ends at its hard bed, which leans a little and is worn.
        let dip = wave(0.7, 4).scale(0.25).plus(wave(9., 5).scale(0.05));
        let over = high.plus(dip).shift(-self.bed).soft_floor(0.03);
        high.plus(over.scale(-1.))
            .scale(self.high_m * shown(self.reach_m, spacing))
    }
}

/// Height of the hills at a place, in metres.
pub(super) fn hills(
    seed: u32,
    radius_m: f64,
    field: V,
    spacing: f64,
    groups: &dyn Fn(V) -> f64,
) -> Grad {
    let c = field.map(|x| (x / CELL_M).floor() as i64);
    let mut all = Grad::default();
    for i in -1..=1 {
        for j in -1..=1 {
            for k in -1..=1 {
                if let Some(h) = hill(seed, radius_m, [c[0] + i, c[1] + j, c[2] + k], groups) {
                    all = all.plus(h.at(field, spacing));
                }
            }
        }
    }
    let n = mul(field, 1. / dot(field, field).sqrt());
    Grad {
        v: all.v,
        g: super::tangent(n, all.g),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const R: f64 = 1e6;
    fn spot(x: f64, y: f64) -> V {
        let at = [R, x, y];
        mul(at, R / dot(at, at).sqrt())
    }

    #[test]
    fn hills_are_rare_and_each_has_its_own_outline() {
        let mut all = vec![];
        // `hash` gives many cells the number of their mirror image, on the other
        // side of the planet.
        for j in 0..80 {
            for k in -40..40 {
                for i in 141..144 {
                    all.extend(hill(7, R, [i, j, k], &|_| 0.2));
                }
            }
        }
        // One in more than a hundred square kilometres.
        assert!((100..700).contains(&all.len()), "{}", all.len());
        let outlines: std::collections::HashSet<_> = all.iter().map(|h| h.own).collect();
        assert_eq!(outlines.len(), all.len());
        let peaks = all.iter().filter(|h| h.peak > 0.5).count();
        assert!(peaks > all.len() / 3 && peaks < all.len());
    }

    #[test]
    fn slopes_are_exact_and_no_foot_ends_in_a_step() {
        let high = |x: f64| hills(7, R, spot(x, 0.7 * x), 0., &|_| 1.);
        let (mut most, mut before) = (0_f64, high(0.).v);
        for i in 1..40_000 {
            let x = f64::from(i);
            let here = high(x);
            assert!((here.v - before).abs() < 4., "{} m at {i}", here.v - before);
            before = here.v;
            most = most.max(here.v);
            if i % 50 == 0 && here.v > 0. {
                let at = spot(x, 0.7 * x);
                let go = |by: f64| hills(7, R, add(at, [0., by, 0.]), 0., &|_| 1.).v;
                let found = (go(0.01) - go(-0.01)) / 0.02;
                assert!(
                    (found - here.g[1]).abs() < 0.01,
                    "{found} {} at {i}",
                    here.g[1]
                );
            }
        }
        assert!(most > 100., "{most}");
    }
}
