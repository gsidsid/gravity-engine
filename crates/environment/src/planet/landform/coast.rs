//! Coasts of a whole globe: cliffs, skerries, tidal flats and dunes besides the
//! beaches of `shore.rs`.
//!
//! What a coast becomes follows from two slow fields of place: how hard its
//! rock is and how much of the swell reaches it. Hard ground in the open is cut
//! into cliffs with a bench of rock at the foot. Behind headlands, where the
//! water is quiet, mud and sand settle almost level, and the tide drains through
//! creeks. Between them lie beaches, and the wind piles their dry sand into
//! dunes. Everything is a change of the height above the liquid, so the forms
//! follow the shore by themselves and any tile can be sampled alone.
use super::shore::{Shores, Strand};
use super::{V, mul, ramp, value};

/// Highest cliff, in metres.
const CLIFF_M: f64 = 42.;
/// Height above the liquid beyond which nothing changes.
const FAR_M: f64 = 19. + 2.6 * CLIFF_M;
/// The same for the rock of a point.
const POINT_M: f64 = 45.;
/// Below this slope a spur cannot stand out of the water.
const POINT_SLOPE: f64 = 0.15;

/// How the land lies where it meets the liquid, before the waves came.
#[derive(Clone, Copy, Debug, Default)]
pub struct Lie {
    /// Slope of the whole coast, not that of one valley floor or one side of a
    /// dune.
    pub fall: f64,
    /// Slope of the land around, as a rise over a run.
    pub steep: f64,
    /// Above 0 on a spur, below 0 in a bend or a valley, as a slope.
    pub crest: f64,
}
impl Lie {
    /// How far to each side the land is looked at, and the size of the forms
    /// that this leaves out, in metres.
    pub const REACH_M: f64 = 90.;
    pub const COARSE_M: f64 = 30.;

    /// Add a share of another place.
    pub fn add(&mut self, other: Self, share: f64) {
        self.fall += share * other.fall;
        self.steep += share * other.steep;
        self.crest += share * other.crest;
    }
    /// Learn slope and crest from the height here and at `REACH_M` to the east,
    /// west, north and south.
    pub fn look(&mut self, here: f64, around: [f64; 4]) {
        self.measure(around, false, || here);
    }
    pub(in crate::planet) fn measure(
        &mut self,
        [e, w, n, s]: [f64; 4],
        direct: bool,
        here: impl FnOnce() -> f64,
    ) {
        self.steep = (e - w).hypot(n - s) / (2. * Self::REACH_M);
        // A gentle corner can still contribute to a steep interpolated slope.
        // Only a direct reading may leave the central height out.
        self.crest = if direct && self.steep <= POINT_SLOPE {
            0.
        } else {
            (here() - 0.25 * (e + w + n + s)) / Self::REACH_M
        };
    }
}

/// The slow fields at one place.
struct Coast {
    /// 1 where a spur runs out into the liquid and the waves keep it bare.
    point: f64,
    cliff_m: f64,
    /// How far the land rises inland over the width of the cliff.
    wide_m: f64,
    /// Height of the bench of rock at the foot of a cliff.
    foot_m: f64,
    /// Height of a rock that stands in the water.
    skerry_m: f64,
    /// How far ribs of hard rock stand forward of the gullies between them.
    rib_m: f64,
    /// Height of the heap of fallen rock against the cliff.
    heap_m: f64,
    bay: f64,
    quiet: f64,
    creek_m: f64,
    /// Bars of sand and the pools between them.
    bar_m: f64,
    dunes_m: [f64; 2],
}

fn bump(x: f64) -> f64 {
    let open = (1. - x * x).max(0.);
    open * open
}

fn cliff(seed: u32, field: V) -> f64 {
    let hard = value(seed ^ 0x2b7d_90c1, mul(field, 1. / 5200.))
        + 0.35 * value(seed ^ 0x6e02_1fb3, mul(field, 1. / 1100.));
    ramp(hard, 0.05, 0.22)
}

impl Coast {
    fn at(shores: &Shores, seed: u32, field: V, above: f64, lie: Lie) -> Self {
        let fall = lie.fall;
        let of = |salt: u32, metres: f64| value(seed ^ salt, mul(field, 1. / metres));
        let cliff = cliff(seed, field);
        // Waves bend towards the points and strip them to the rock. What they
        // break off comes to rest as sand in the bends between. Only sample
        // fine structure where its full contribution is not already zero.
        let steep = ramp(lie.steep, POINT_SLOPE, 0.45);
        let low = 1. - ramp(above, 0.4 * POINT_M, POINT_M);
        let point = if steep > 0. && low > 0. {
            let uneven = 0.05 * of(0x3fa8_61c5, 43.);
            steep * ramp(lie.crest + uneven, -0.02, 0.05) * low
        } else {
            0.
        };
        let gentle = 1. - ramp(fall, 0.08, 0.2);
        let quiet = if cliff < 1. && gentle > 0. && point < 1. {
            // Where the land is almost level, waves are spent before they arrive.
            let spent = 1. - ramp(fall, 0.018, 0.034);
            let calm = of(0x4a91_c36d, 6400.) + 0.25 * of(0x0f5e_88d7, 1500.);
            ramp(calm, 0.06, 0.2).max(spent) * (1. - cliff) * gentle * (1. - point)
        } else {
            0.
        };
        let bay = if cliff < 1. && point < 1. {
            let wide = of(0x51c3_a7e9, 1300.) + 0.45 * of(0x1d0f_62b5, 310.);
            ramp(wide + 2. * shores.beach - 1., -0.3, 0.35) * (1. - cliff) * (1. - point)
        } else {
            0.
        };
        // Rock that waves cut, high on hard ground and low on every point.
        let cut = cliff.max(0.3 * point);
        let broken = cliff.max(0.7 * point);
        // Gullies cut the edge of a cliff back, and hard ribs stand forward.
        let (ragged, tall, rock, heap_m) = if broken > 0. {
            let ragged = of(0x7c44_01e9, 170.) + 0.6 * of(0x13d8_b52f, 47.);
            let tall = 0.55 + 0.9 * of(0x59ab_37f1, 900.);
            let rock = of(0x3390_e7ad, 58.) + 0.3 * of(0x68f1_2c0b, 19.);
            // Falls are kilometres and lifetimes apart, and lie as fans.
            let fans = of(0x1f7a_c953, 130.) + 0.5 * of(0x44b6_9e21, 34.);
            (ragged, tall, rock, 7. * broken * ramp(fans, 0., 0.45))
        } else {
            (0., 0., 0., 0.)
        };
        let (bar_m, creek_m) = if quiet > 0. {
            let bar = 0.55 * of(0x0b8e_f217, 83.) + 0.4 * of(0x70d2_4a6b, 27.);
            let bed = 1. - of(0x25e6_9d13, 260.).abs() / 0.045;
            (quiet * bar, 1.3 * quiet * ramp(bed, 0., 1.))
        } else {
            (0., 0.)
        };
        // Steep land has no room for dunes.
        let dunes = 7. * bay * (1. - quiet) * (1. - ramp(fall, 0.05, 0.14));
        let row = if dunes > 0. {
            of(0x41d7_6b99, 70.) + 0.5 * of(0x5cc2_0e35, 26.)
        } else {
            0.
        };
        Self {
            point,
            cliff_m: CLIFF_M * cut * tall.clamp(0.25, 1.),
            // No cliff is steeper than the mesh of 8 m can draw.
            wide_m: 2.4 + 12. * lie.steep.min(1.),
            foot_m: 0.6 + 3.4 * ramp(ragged, -0.45, 0.45),
            skerry_m: 15. * broken * ramp(rock, 0.17, 0.42),
            rib_m: if point > 0. {
                9. * point * (ragged + 0.35 * of(0x2ee9_a70d, 16.)).clamp(-0.6, 0.8)
            } else {
                0.
            },
            heap_m,
            bay,
            quiet,
            bar_m,
            creek_m,
            dunes_m: [
                dunes * ramp(row, -0.3, 0.3),
                0.8 * dunes * ramp(-row, -0.25, 0.35),
            ],
        }
    }

    /// Height over the liquid of land that stood `above` it.
    fn form(&self, shores: &Shores, above: f64) -> f64 {
        let above = above + self.rib_m * bump(above / shores.depth_m);
        let level = |share: f64, up: f64, down: f64| {
            let far = above / if above > 0. { up } else { down };
            let open = (1. - far * far).max(0.);
            share * open * open
        };
        // Beaches and flats: the same bend, wider and more level where it is quiet.
        let flat = level(0.72 * self.bay, shores.reach_m, shores.depth_m) * (1. - self.quiet)
            + level(0.95, 20., shores.depth_m) * self.quiet;
        let mut h = above * (1. - flat);
        if self.quiet > 0. {
            let near = bump(h / 1.6);
            h += (self.bar_m - self.creek_m) * near;
        }
        for (k, dune) in self.dunes_m.into_iter().enumerate() {
            h += dune * bump((h - 4.6 - 3.8 * k as f64) / 2.1);
        }
        if self.cliff_m > 0. {
            let top = self.foot_m + self.wide_m;
            h += self.heap_m * bump((above - self.foot_m) / 3.2);
            h += self.cliff_m
                * ramp(above, self.foot_m, top)
                * (1. - ramp(above, top, top + 2.6 * CLIFF_M));
            h += self.skerry_m * ramp(above, -7., -3.) * (1. - ramp(above, self.foot_m - 0.6, top));
        }
        h
    }
}

impl Shores {
    /// Share of the 90 m cross-section that a mesh can resolve. Keep it all
    /// at contact and across the tide line, where a spur can break the water.
    /// Farther inland a coarse mesh keeps the cliff, using the slope the
    /// terrain already knows for its width. The broad fall never changes.
    pub(in crate::planet) fn section(&self, seed: u32, field: V, height: f64, spacing: f64) -> f64 {
        if spacing <= Lie::COARSE_M || self.depth_m > 14. {
            return 1.;
        }
        let above = height - self.level_m;
        if above < -9. {
            // Below the skerries, taper the ribs down to the deep bed.
            return ramp(above, -11.5, -9.);
        }
        if spacing <= 64. {
            // Above the spurs, only hard rock depends on the width. Include
            // the two 20 cm offsets used to measure the grade.
            return if above <= POINT_M + 0.2 || cliff(seed, field) > 0. {
                1.
            } else {
                0.
            };
        }
        let far = ramp(spacing, 64., 352.);
        1. - ramp(above, POINT_M - 33. * far, POINT_M + 15. - 38. * far)
    }

    /// Whether the sea shapes land at this height.
    pub fn reaches(&self, height_m: f64) -> bool {
        (-self.depth_m..FAR_M).contains(&(height_m - self.level_m))
    }
    /// The land at `field` that stood at `height_m` before the waves and the
    /// wind came.
    pub fn carve(&self, seed: u32, field: V, height_m: f64, lie: Lie) -> Strand {
        let above = height_m - self.level_m;
        if !self.reaches(height_m) {
            return Strand {
                height_m,
                slope: 1.,
                sand: 0.,
                loose: 0.,
                flat: 0.,
            };
        }
        let c = Coast::at(self, seed, field, above, lie);
        let h = c.form(self, above);
        let grade = (c.form(self, above + 0.2) - c.form(self, above - 0.2)) / 0.4;
        let patch = value(seed ^ 0x77b1_04cd, mul(field, 1. / 23.));
        let sand = if above > 0. {
            // Dunes are half bare and half held by grass.
            let dune = ramp(c.dunes_m[0].max(c.dunes_m[1]), 1., 3.);
            let beach = 1. - ramp(h + 0.9 * patch, 3.8, 6.5);
            let held = dune * (0.3 + 0.6 * ramp(patch, -0.15, 0.25));
            let back = 1. - ramp(above + 4. * patch, 9., 15.);
            // Plants of the salt marsh take the flats that few tides reach.
            let shoal = 1. - ramp(h + 0.7 * patch, 0.35, 0.8);
            beach.max(held * back) * (1. - c.quiet) + shoal * c.quiet
        } else {
            1.
        };
        Strand {
            height_m: self.level_m + h,
            // Rocks in the water are steep, whatever the bed was like.
            slope: grade.abs().max(if h > 0. && above < 0. { 6. } else { 0. }),
            sand: sand * ramp(c.bay.max(c.quiet) + 0.25 * patch, 0.2, 0.65),
            // Stones cover the fans, and lie scattered on the rest of the bench.
            loose: ramp(c.cliff_m, 4., 14.).max(c.point)
                * bump((above - c.foot_m + 0.4) / 2.9)
                * (0.35 + 0.65 * ramp(c.heap_m, 0.3, 2.5)),
            flat: c.quiet,
        }
    }

    /// Water that the tide leaves on level ground at `height_m`: 0 where it
    /// leaves none, 1 where it stands ankle deep. The ground stays wet between
    /// two tides, and its hollows full.
    pub fn ebb(&self, seed: u32, field: V, height_m: f64) -> f64 {
        let h = height_m - self.level_m;
        if !(-0.6..1.5).contains(&h) {
            return 0.;
        }
        let of = |salt: u32, metres: f64| value(seed ^ salt, mul(field, 1. / metres));
        let hollow = of(0x2ee9_a70d, 38.) - 0.25 * of(0x0b8e_f217, 83.);
        ramp(h, -0.6, 0.) * (1. - ramp(h, 0.9, 1.5)) * (0.25 + 0.75 * ramp(hollow, -0.1, 0.4))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const SEA: Shores = Shores {
        level_m: 12.,
        reach_m: 24.,
        depth_m: 14.,
        beach: 0.62,
    };
    const LOW: Lie = Lie {
        fall: 0.03,
        steep: 0.03,
        crest: 0.,
    };
    fn places() -> impl Iterator<Item = V> {
        (0..600).map(|i| [f64::from(i) * 397.3, 6.1e6, f64::from(i) * -141.7])
    }

    #[test]
    fn the_cross_section_keeps_every_skerry_and_the_near_cliffs() {
        let (mut rock, mut plain) = (0, 0);
        for field in places() {
            let section = |above, step| SEA.section(7, field, SEA.level_m + above, step);
            for step in [0.25, 8., 16., Lie::COARSE_M] {
                for above in [-12., -5., 13., 80.] {
                    assert_eq!(section(above, step), 1.);
                }
            }
            for step in [32., 64., 128., 256., 512., 2048.] {
                assert_eq!(section(-12., step), 0.);
                assert!((0.01..0.99).contains(&section(-10., step)));
                for above in [-9., -7., -3., 0., 4., 12.] {
                    assert_eq!(section(above, step), 1.);
                }
            }
            if section(60., 64.) == 1. {
                rock += 1;
            } else {
                plain += 1;
                // Above a soft shore the cliff width changes nothing.
                let at = |steep| SEA.carve(7, field, SEA.level_m + 60., Lie { steep, ..LOW });
                assert_eq!(at(0.).height_m, at(1.).height_m);
                assert_eq!(at(0.).slope, at(1.).slope);
            }
        }
        assert!(rock > 0 && plain > 0);
    }

    #[test]
    fn only_a_gentle_direct_slope_can_skip_its_centre() {
        let mut corner = Lie::default();
        let mut direct = Lie::default();
        for rise in [0., 2. * Lie::REACH_M * POINT_SLOPE, 70.] {
            let around = [rise, 0., 0., 0.];
            corner.look(46., around);
            direct.measure(around, true, || {
                assert!(corner.steep > POINT_SLOPE);
                46.
            });
            assert_ne!(corner.crest, 0.);
            assert_eq!(corner.steep, direct.steep);
            for field in places() {
                let profile = |lie| {
                    let s = SEA.carve(7, field, 13.3, lie);
                    [s.height_m, s.slope, s.sand, s.flat, s.loose].map(f64::to_bits)
                };
                assert_eq!(profile(corner), profile(direct));
            }
        }
    }

    #[test]
    fn heights_have_no_step_and_far_land_stays() {
        for field in places() {
            let at = |h: f64| SEA.carve(7, field, h, LOW).height_m;
            let mut last = at(-3.);
            for step in 1..=2600 {
                let next = at(-3. + f64::from(step) * 0.05);
                // The steepest cliff rises by 42 m where the land rose by 2.4.
                assert!((next - last).abs() < 1.6, "{last} to {next}");
                last = next;
            }
            assert_eq!(at(140.), 140.);
            assert_eq!(at(-4.), -4.);
        }
    }

    #[test]
    fn a_level_coast_has_more_tidal_flats() {
        let flats = |fall: f64| {
            places()
                .filter(|&f| SEA.carve(7, f, 14., Lie { fall, ..LOW }).flat > 0.5)
                .count()
        };
        let (level, sloping, steep) = (flats(0.01), flats(0.05), flats(0.25));
        assert!(
            level > 2 * sloping && sloping > steep,
            "{level} {sloping} {steep}"
        );
        assert_eq!(steep, 0);
    }

    #[test]
    fn spurs_end_in_rock_and_bends_hold_the_sand() {
        let sand = |crest: f64| {
            let lie = Lie {
                fall: 0.1,
                steep: 0.5,
                crest,
            };
            places()
                .filter(|&f| SEA.carve(7, f, 14., lie).sand > 0.5)
                .count()
        };
        let (spur, gully) = (sand(0.15), sand(-0.15));
        assert!(spur < 6 && gully > 100, "{spur} {gully} of 600");
    }

    #[test]
    fn a_globe_has_every_kind_of_coast() {
        let (mut cliff, mut flat, mut beach, mut dune) = (0, 0, 0, 0);
        for field in places() {
            let at = |h: f64| SEA.carve(7, field, 12. + h, LOW);
            cliff += i32::from(at(6.).height_m > 27.);
            flat += i32::from(at(6.).height_m < 13.5 && at(6.).height_m > 11.);
            beach += i32::from(at(1.5).sand > 0.6);
            dune += i32::from(
                (0..40).any(|k| at(4. + 0.4 * f64::from(k)).slope > 2.) && at(1.5).sand > 0.6,
            );
        }
        let all = [cliff, flat, beach, dune];
        assert!(all.iter().all(|&n| n > 40), "{all:?} of 600");
        println!("{all:?}");
    }
}
