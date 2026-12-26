//! Continuous cover fields for the surface renderer, scatterers and gameplay.
//! Their mixed weights are independent of the tile address and frame rate.
use super::fade;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Cover {
    pub meadow: f64,
    pub forest: f64,
    pub riparian: f64,
    pub steppe: f64,
    pub scrub: f64,
    pub desert: f64,
    pub snow: f64,
    pub stone: f64,
}

impl Cover {
    /// Wire order for texture layers or instance probability fields. The
    /// weights form a partition of unity. Explicit paving or fluid IDs take
    /// precedence over this underlying soil description.
    pub fn layers(self) -> [f64; 8] {
        [
            self.meadow,
            self.forest,
            self.riparian,
            self.steppe,
            self.scrub,
            self.desert,
            self.snow,
            self.stone,
        ]
    }

    /// The same ground with a share of it under ice and under loose stone.
    pub(super) fn under(self, ice: f64, rubble: f64) -> Self {
        let open = (1. - ice) * (1. - rubble);
        Self {
            meadow: self.meadow * open,
            forest: self.forest * open,
            riparian: self.riparian * open,
            steppe: self.steppe * open,
            scrub: self.scrub * open,
            desert: self.desert * open,
            snow: self.snow * open + ice * (1. - rubble),
            stone: self.stone * open + rubble,
        }
    }

    /// The same ground with a share of it under blown sand.
    pub(super) fn under_sand(self, sand: f64) -> Self {
        let bare = self.under(0., sand);
        Self {
            desert: bare.desert + sand,
            stone: self.stone * (1. - sand),
            ..bare
        }
    }

    /// How well plants grow at a temperature.
    pub(super) fn growing(k: f64) -> f64 {
        fade((k - 260.) / 17.) * (1. - fade((k - 314.) / 24.))
    }

    /// Share of level soil that plants hold against the wind. Thin grass is
    /// enough, so this is more than the share they cover.
    pub(super) fn held(k: f64, rain: f64) -> f64 {
        Self::growing(k) * fade((rain - 0.15) / 0.2)
    }

    /// Rock where it is steep and dust elsewhere, on a world without water.
    pub(super) fn bare(outcrop: f64) -> Self {
        let stone = fade((outcrop - 0.36) / 0.53);
        Self {
            meadow: 0.,
            forest: 0.,
            riparian: 0.,
            steppe: 0.,
            scrub: 0.,
            desert: 1. - stone,
            snow: 0.,
            stone,
        }
    }

    pub(super) fn resolve(
        k: f64,
        rain: f64,
        outcrop: f64,
        bank: f64,
        stand: f64,
        airless: bool,
    ) -> Self {
        let stone = if airless {
            1.
        } else {
            fade((outcrop - 0.36) / 0.53)
        };
        let snow = (1. - stone) * fade((281.7 - k) / 11.3) * (0.19 + 0.81 * fade(rain / 0.39));
        let soil = 1. - stone - snow;
        let growing = Self::growing(k);
        let desert = soil * (1. - fade((rain - 0.08) / 0.25)) * fade((k - 264.) / 28.);
        let usable = (soil - desert).max(0.);
        // Wet ground is a strip along the bed, not the whole valley.
        let strip = fade((bank - 0.55) / 0.4);
        let riparian = usable * strip * fade((rain - 0.26) / 0.44) * growing;
        let lowland = usable - riparian;
        let fertile = lowland * fade((rain - 0.29) / 0.28) * growing;
        // Trees need clearly more water than grass, and more of it where it is
        // warm. In between grass holds the land and woods keep to the best soil.
        let need = 1.42 + ((k - 288.) / 60.).clamp(-0.3, 0.3);
        let forest = fertile * fade((k - 267.) / 16.) * fade((stand + 1.6 * rain - need) / 0.36);
        let meadow = fertile - forest;
        let dry = lowland - fertile;
        let scrub = dry
            * fade((k - 257.) / 17.)
            * (1. - fade((rain - 0.17) / 0.36))
            * (0.42 + 0.58 * stand);
        let steppe = dry - scrub;
        Self {
            meadow,
            forest,
            riparian,
            steppe,
            scrub,
            desert,
            snow,
            stone,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Covers of level soil, over better and worse places for a tree.
    fn level(k: f64, rain: f64) -> Cover {
        let mut sum = [0.; 8];
        for i in 0..=20 {
            let stand = 0.2 + 0.03 * f64::from(i);
            let layers = Cover::resolve(k, rain, 0., 0., stand, false).layers();
            assert!((layers.iter().sum::<f64>() - 1.).abs() < 1e-9);
            for (all, one) in sum.iter_mut().zip(layers) {
                *all += one / 21.;
            }
        }
        let [meadow, forest, riparian, steppe, scrub, desert, snow, stone] = sum;
        Cover {
            meadow,
            forest,
            riparian,
            steppe,
            scrub,
            desert,
            snow,
            stone,
        }
    }

    #[test]
    fn grass_holds_land_that_is_too_dry_for_woods() {
        let plain = level(290., 0.52);
        assert!(plain.forest < 0.12 && plain.meadow > 0.6, "{plain:?}");
        let wet = level(290., 0.85);
        assert!(wet.forest > 0.6, "{wet:?}");
        // The same rain carries more wood where less of it dries up.
        assert!(level(280., 0.6).forest > 2. * level(298., 0.6).forest);
    }

    #[test]
    fn wet_ground_keeps_to_the_bed() {
        let at = |bank| Cover::resolve(288., 0.7, 0., bank, 0.4, false).riparian;
        assert!(at(1.) > 0.8 && at(0.5) == 0.);
    }
}
