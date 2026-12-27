//! What a body without thick air is made of, as colours.
//!
//! The materials are measured on photos in natural colour where there are any
//! (Moon, Io, Europa, Ganymede, Iapetus, Titania, Pluto). Which of them a body
//! has, and how strong, follows from its warmth, its giant and its age.
use super::{
    Body, Gas, Kind, Made, Stock, chance,
    ground::{Crust, cracked},
};
use gravity_environment::planet::{Hues, brightness};
use rand::Rng;

pub(super) type Hue = [f64; 3];

/// Linear red, green and blue with a brightness of 1.
const fn hue(red: f64, blue: f64) -> Hue {
    let k = 1. / (0.3 * red + 0.59 + 0.11 * blue);
    [k * red, k, k * blue]
}

/// Highland dust and two kinds of lava: the one with titanium is bluish.
const DUST: Hue = hue(1.09, 0.85);
const DUST_FRESH: Hue = hue(1.03, 0.92);
const LAVA_BLUE: Hue = hue(0.95, 1.04);
const LAVA_BROWN: Hue = hue(1.18, 0.76);
/// Coarse clean ice drinks red light. Ice under old dust looks like cream.
pub(super) const ICE: Hue = hue(0.97, 1.03);
const ICE_COARSE: Hue = hue(0.70, 1.28);
const ICE_OLD: Hue = hue(1.20, 0.78);
/// Clay and carbon that radiation cooks near a giant or a star.
const BROWN: Hue = hue(1.85, 0.42);
const RUSSET: Hue = hue(1.95, 0.44);
const SOOT: Hue = hue(1.10, 0.92);
const SOOT_VIOLET: Hue = hue(1.18, 0.90);
/// Salt from a buried sea after years of radiation.
const SALT_RED: Hue = hue(2.3, 0.40);
const SALT_YELLOW: Hue = hue(1.30, 0.55);
/// Red tar that sunlight makes from methane, thin and thick.
pub(super) const TAR_THIN: Hue = hue(1.55, 0.55);
const TAR: Hue = hue(2.1, 0.46);
/// Sulfur: as it froze, cooled fast from hot vents, and spoiled by iron.
const SULFUR: Hue = hue(1.06, 0.13);
const SULFUR_RED: Hue = hue(2.1, 0.12);
const SULFUR_GREEN: Hue = hue(0.92, 0.16);
const SULFUR_FROST: Hue = hue(1.05, 0.66);
const RUST: Hue = hue(2.1, 0.40);
const OCHRE: Hue = hue(1.75, 0.42);
/// Coarse ice that rose through cracks from below: Enceladus.
pub(super) const VEIN: Hue = hue(0.62, 1.16);
/// The thin skin of a sea of lava.
pub(super) const CRUST: Hue = hue(1.6, 0.8);
/// Sulfur that broke down where nothing covers it.
pub(super) const SULFUR_POLE: Hue = hue(1.75, 0.22);
const OLIVINE: Hue = hue(0.92, 0.55);
const VIOLET: Hue = hue(1.55, 1.25);
/// Leaves under a red, a yellow and a white star.
const LEAF_DARK: Hue = hue(1.5, 1.1);
const LEAF: Hue = hue(0.72, 0.42);
const LEAF_GOLD: Hue = hue(1.6, 0.25);
/// Rock that glows.
const MELT: Hue = hue(5.5, 0.06);

fn blend(a: Hue, b: Hue, k: f64) -> Hue {
    let mixed: Hue = std::array::from_fn(|i| a[i] + (b[i] - a[i]) * k);
    let whole = brightness(mixed);
    mixed.map(|v| v / whole)
}

/// 0 below `low`, 1 above `high`.
fn ramp(v: f64, low: f64, high: f64) -> f64 {
    ((v - low) / (high - low)).clamp(0., 1.)
}

/// Colours of what came from outside or welled up.
pub(super) struct Marks {
    /// Tar in a belt or at the poles.
    pub tar: Hue,
    /// Dust from other moons.
    pub dust: Hue,
    /// Salt in cracks, and thinner with sulfur on the side that trails.
    pub salt: Hue,
    pub sulfur: Hue,
    pub melt: Hue,
}

impl Made {
    pub(super) fn marks(&self, body: &Body) -> Marks {
        let mut dice = chance(self.settings.seed, body.id, "marks");
        let mut near = |a, b| blend(a, b, dice.gen_range(0.0..0.6));
        Marks {
            tar: near(TAR, RUSSET),
            dust: near(BROWN, RUSSET),
            salt: near(SALT_RED, BROWN),
            sulfur: near(blend(SALT_RED, ICE_OLD, 0.2), SALT_YELLOW),
            melt: MELT,
        }
    }

    pub(super) fn hues(&self, body: &Body, crust: Crust) -> Hues {
        let mut dice = chance(self.settings.seed, body.id, "hue");
        // No two bodies got quite the same mixture.
        let mut near = |a: Hue, b: Hue, k: f64| {
            let k = k + dice.gen_range(-0.18..0.18);
            blend(a, b, k.clamp(0., 1.))
        };
        if body.kind == Kind::Ice || cracked(body) {
            // Methane is ice only far from the star. Closer in, radiation has clay
            // and carbon to work on, and the more of it lies there the redder.
            let methane = ramp(-body.mean_k, -62., -42.);
            let warm = ramp(body.mean_k, 62., 100.);
            let mut dirt = 1. - ramp(body.albedo, 0.25, 0.8);
            if self.dusted(body) {
                // Some of what falls on one side gets everywhere.
                dirt = dirt.max(0.7);
            }
            let young = 1. - body.craters.clamp(0., 1.);
            // Where it is cold, ice keeps its colour for longer.
            let worn = if self.dusted(body) { 1. } else { warm };
            // Without a layer that hides it, old tar shows everywhere.
            let frost = if body.air.is_some() { 1. } else { 0.12 };
            // Where nothing new came up, only grey clay is left on top.
            let brown = warm * (1. - 0.45 * body.craters.clamp(0., 1.).powi(3));
            let old = near(SOOT, BROWN, 0.06 + 0.94 * brown);
            let other = near(SOOT_VIOLET, RUSSET, 0.05 + 0.6 * brown);
            let clean = near(ICE, ICE_COARSE, (0.9 * warm * young).max(0.2));
            let clean = blend(clean, ICE_OLD, 0.8 * dirt * (0.3 + 0.7 * worn));
            let cream = blend(ICE, ICE_COARSE, 0.4 * warm * young);
            let cream = near(cream, ICE_OLD, 0.12 + 0.9 * dirt * (0.25 + 0.75 * worn));
            // Dark patches on a clean moon hold little dirt.
            let weak = 0.2 + 0.8 * dirt;
            let tan = methane * frost;
            // Where the ground moves, new nitrogen frost covers the tar.
            let tan = if cracked(body) { 0.35 * tan } else { tan };
            // Under thick air with methane tar rains from the sky: Titan.
            let gases = body.air.as_ref().filter(|a| a.pressure_pa > 5000.);
            let smoke = gases.map_or(0., |a| a.gases.get(&Gas::Methane).copied().unwrap_or(0.));
            let tan = tan.max(ramp(smoke, 0., 0.02));
            return Hues {
                dark: [
                    blend(blend(ICE, old, weak), TAR, tan),
                    blend(blend(ICE_COARSE, other, weak), RUSSET, tan),
                ],
                bright: [blend(cream, TAR_THIN, tan), blend(clean, ICE_OLD, tan)],
                fresh: blend(ICE, ICE_OLD, tan),
                ice: blend(ICE, TAR_THIN, 0.8 * tan),
                fallout: SOOT,
            };
        }
        let rock = Hues {
            dark: [
                near(LAVA_BLUE, LAVA_BROWN, 0.1),
                near(LAVA_BLUE, LAVA_BROWN, 0.9),
            ],
            bright: [near(DUST, DUST_FRESH, 0.4), near(DUST, LAVA_BROWN, 0.2)],
            fresh: DUST_FRESH,
            ice: ICE,
            fallout: SOOT,
        };
        let air = body.air.as_ref().map_or(0., |a| a.pressure_pa);
        if body.life {
            // Plants take the light that their star gives most of. Under a red
            // star little is left, and they are nearly black.
            let star = self.star.surface_k;
            let leaf = blend(
                blend(LEAF_DARK, LEAF, ramp(star, 3300., 5200.)),
                LEAF_GOLD,
                ramp(star, 6300., 7600.),
            );
            return Hues {
                dark: [near(leaf, SOOT, 0.2), near(leaf, OCHRE, 0.25)],
                bright: [near(OCHRE, DUST, 0.5), near(OCHRE, leaf, 0.4)],
                ..rock
            };
        }
        match crust {
            // Without oxygen nothing rusts. Green and black rock stays as it was.
            Crust::Dust if body.stock == Some(Stock::Hydrogen) => Hues {
                dark: [near(LAVA_BLUE, SOOT, 0.3), near(OLIVINE, LAVA_BLUE, 0.4)],
                bright: [near(DUST, OLIVINE, 0.6), near(DUST_FRESH, ICE, 0.4)],
                fresh: OLIVINE,
                ..rock
            },
            // Ammonia and sunlight make violet and pink tar.
            Crust::Dust if body.stock == Some(Stock::Ammonia) => Hues {
                dark: [near(VIOLET, SOOT, 0.4), near(VIOLET, RUSSET, 0.4)],
                bright: [near(ICE_OLD, VIOLET, 0.3), near(DUST_FRESH, ICE, 0.4)],
                fresh: ICE,
                ..rock
            },
            // Steam turns rock to pale clay.
            Crust::Dust if body.stock == Some(Stock::Steam) => Hues {
                dark: [near(LAVA_BLUE, SOOT, 0.3), near(RUST, SOOT, 0.5)],
                bright: [near(DUST_FRESH, ICE_OLD, 0.5), near(DUST, OCHRE, 0.3)],
                ..rock
            },
            Crust::Dust if body.stock == Some(Stock::Sulfur) => Hues {
                dark: [
                    near(LAVA_BROWN, SULFUR_RED, 0.4),
                    near(SOOT, LAVA_BLUE, 0.3),
                ],
                bright: [near(SULFUR_FROST, SULFUR, 0.4), near(OCHRE, SULFUR, 0.4)],
                fresh: SULFUR,
                ..rock
            },
            Crust::Dust if air > 100. => Hues {
                // Air and a little water rust what the wind carries.
                dark: [near(LAVA_BROWN, RUST, 0.25), near(LAVA_BROWN, RUST, 0.75)],
                bright: [near(OCHRE, RUST, 0.6), near(OCHRE, DUST, 0.2)],
                fresh: OCHRE,
                ..rock
            },
            // Almost no iron in its rock leaves it grey.
            Crust::Dust if body.kind == Kind::Iron => Hues {
                dark: [near(LAVA_BLUE, SOOT, 0.2), near(SOOT, LAVA_BROWN, 0.4)],
                bright: [near(DUST_FRESH, DUST, 0.2), near(DUST, LAVA_BROWN, 0.1)],
                fresh: ICE,
                ..rock
            },
            Crust::Dust => rock,
            Crust::Sulfur => Hues {
                dark: [
                    near(SULFUR_RED, SULFUR, 0.35),
                    near(SULFUR_GREEN, SULFUR, 0.2),
                ],
                bright: [
                    near(SULFUR, SULFUR_FROST, 0.1),
                    near(SULFUR_FROST, SULFUR, 0.1),
                ],
                fresh: SULFUR_FROST,
                ice: SULFUR_FROST,
                fallout: SULFUR_RED,
            },
            Crust::Salt => Hues {
                dark: [near(RUST, OCHRE, 0.2), near(SOOT_VIOLET, RUST, 0.4)],
                bright: [near(OCHRE, SALT_YELLOW, 0.4), near(RUST, SALT_YELLOW, 0.3)],
                fresh: SALT_YELLOW,
                ice: near(ICE_OLD, SALT_YELLOW, 0.3),
                fallout: SOOT,
            },
            // Fresh lava is blue-black, hot gas rusts the old, and olivine from
            // deep below is green.
            Crust::Basalt => Hues {
                dark: [near(LAVA_BLUE, SOOT, 0.2), near(LAVA_BROWN, RUST, 0.6)],
                bright: [near(DUST, hue(0.96, 0.52), 0.8), near(DUST, OCHRE, 0.4)],
                fresh: hue(0.96, 0.6),
                ..rock
            },
            // Graphite, tar and hard bluish carbides.
            Crust::Carbon => Hues {
                dark: [near(SOOT, LAVA_BLUE, 0.6), near(BROWN, SOOT, 0.4)],
                bright: [near(hue(0.82, 1.12), ICE, 0.3), near(DUST, LAVA_BROWN, 0.5)],
                fresh: hue(0.82, 1.12),
                ..rock
            },
            Crust::Molten => Hues {
                dark: [near(RUSSET, SOOT_VIOLET, 0.6), near(SOOT, LAVA_BLUE, 0.5)],
                bright: [near(OCHRE, DUST, 0.4), near(SOOT, DUST, 0.5)],
                ..rock
            },
        }
    }
}
