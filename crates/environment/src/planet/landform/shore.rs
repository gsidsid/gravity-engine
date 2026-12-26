//! Beaches and rocky headlands along standing liquid.
//!
//! Waves wear the land down where they break and spread what they take as sand,
//! until the slope is so gentle that they spend themselves on it. Hard ground
//! holds out between the bays. The height of the land above the liquid is bent
//! towards its level here, so a beach follows every bay and island by itself
//! and any tile can still be sampled alone.
use super::{V, mul, noise, ramp};
use serde::{Deserialize, Serialize};

/// A liquid that stands at one level and has waves.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Shores {
    /// Mean height of its surface, in metres.
    pub level_m: f64,
    /// Height above it that the largest waves of a storm work on.
    pub reach_m: f64,
    /// Depth below it to which they move the bed.
    pub depth_m: f64,
    /// Share of the shore that is beach, 0 to 1.
    pub beach: f64,
}

/// What the waves left of a place.
#[derive(Clone, Copy, Debug)]
pub struct Strand {
    pub height_m: f64,
    /// Slope there, as a share of what it was before.
    pub slope: f64,
    /// Share of the ground under sand.
    pub sand: f64,
    /// Share of the ground under rock that fell from a cliff.
    pub loose: f64,
    /// Water that the tide leaves behind, 0 where it leaves none and 1 where
    /// it stands ankle deep.
    pub ebb: f64,
}

impl Shores {
    pub(super) fn validate(&self) -> bool {
        (0. ..=1e4).contains(&self.level_m)
            && (0.5..=100.).contains(&self.reach_m)
            && (0.5..=100.).contains(&self.depth_m)
            && (0. ..=1.).contains(&self.beach)
    }

    /// The land at `field` that stood at `height_m` before the waves came.
    pub fn wear(&self, seed: u32, field: V, height_m: f64) -> Strand {
        let above = height_m - self.level_m;
        let far = above
            / if above > 0. {
                self.reach_m
            } else {
                self.depth_m
            };
        let square = far * far;
        if square >= 1. {
            return Strand {
                height_m,
                slope: 1.,
                sand: 0.,
                loose: 0.,
                ebb: 0.,
            };
        }
        // Bays of about a kilometre, with small coves between the rocks.
        let wide = noise(seed ^ 0x51c3_a7e9, mul(field, 1. / 1300.)).v;
        let cove = noise(seed ^ 0x1d0f_62b5, mul(field, 1. / 310.)).v;
        let bay = ramp(wide + 0.45 * cove + 2. * self.beach - 1., -0.3, 0.35);
        // Full at the edge of the liquid, gone at the end of the reach. The
        // height still only rises inland, by up to 1.7 times as much at the
        // back of the beach, where the waves of storms cut a bank.
        let open = 1. - square;
        let flat = 0.7 * bay;
        let patch = noise(seed ^ 0x77b1_04cd, mul(field, 1. / 23.)).v;
        let worn = above * (1. - flat * open * open);
        let sand = if above > 0. {
            // Sand thins out into the plants in tongues, not along a line.
            1. - ramp(worn + 0.9 * patch, 0.16 * self.reach_m, 0.27 * self.reach_m)
        } else {
            1.
        };
        Strand {
            height_m: self.level_m + worn,
            slope: 1. - flat * open * (1. - 5. * square),
            sand: sand * ramp(bay + 0.25 * patch, 0.2, 0.65),
            loose: 0.,
            ebb: 0.,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const SEA: Shores = Shores {
        level_m: 12.,
        reach_m: 24.,
        depth_m: 14.,
        beach: 0.6,
    };

    #[test]
    fn land_rises_from_the_water_everywhere_and_far_land_stays() {
        for place in 0..400 {
            let field = [f64::from(place) * 97.3, 6.1e6, f64::from(place) * -41.7];
            let mut last = f64::NEG_INFINITY;
            for step in 0..=600 {
                let height = f64::from(step) * 0.1;
                let s = SEA.wear(7, field, height);
                assert!(s.height_m > last, "folds at {height}");
                assert!((0. ..=1.).contains(&s.sand));
                // No shore moves: water and land stay what they were.
                assert_eq!(s.height_m > SEA.level_m, height > SEA.level_m);
                let up = SEA.wear(7, field, height + 1e-5).height_m;
                let down = SEA.wear(7, field, height - 1e-5).height_m;
                assert!(((up - down) / 2e-5 - s.slope).abs() < 1e-3);
                if height >= 36. {
                    assert_eq!((s.height_m, s.sand), (height, 0.));
                }
                last = s.height_m;
            }
        }
    }

    #[test]
    fn a_coast_has_both_beaches_and_rock() {
        let sandy = (0..4000)
            .filter(|&i| SEA.wear(7, [f64::from(i) * 61., 6.2e6, 3.4e5], 12.4).sand > 0.5)
            .count();
        assert!((1600..3400).contains(&sandy), "{sandy} of 4000 are sand");
    }
}
