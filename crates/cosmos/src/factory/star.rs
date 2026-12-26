//! The star step: mass and age give brightness, size, colour and stage.
use super::{SUN_M, StarSettings};
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Stage {
    /// Too light to burn hydrogen. It cools for ever.
    BrownDwarf,
    /// Burns hydrogen in its core, as the Sun does.
    MainSequence,
    /// Swells and brightens as its core runs out.
    Subgiant,
    Giant,
    /// The hot core left by a star of up to 8 suns.
    WhiteDwarf,
    NeutronStar,
    BlackHole,
}

/// Colour class, from blue `O` to the brown dwarfs `L`, `T` and `Y`.
#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize, Deserialize)]
pub enum StarClass {
    O,
    B,
    A,
    F,
    G,
    K,
    M,
    L,
    T,
    Y,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Star {
    pub stage: Stage,
    pub class: StarClass,
    /// Mass today. A white dwarf has shed most of its star.
    pub mass_sun: f64,
    pub age_gy: f64,
    /// Years of steady burning, in billions.
    pub burns_gy: f64,
    pub radius_sun: f64,
    pub luminosity_sun: f64,
    pub surface_k: f64,
    /// Distances between which water can stay liquid, from recent Venus to early
    /// Mars (Kopparapu and others, 2014).
    pub water_au: [f64; 2],
    /// Beyond this, ice was solid while the planets formed.
    pub frost_au: f64,
    /// Brightness in its long youth, which decides how much air it strips.
    pub young_luminosity_sun: f64,
}

/// Main sequence, halfway through life.
fn luminosity(m: f64) -> f64 {
    match m {
        m if m < 0.43 => 0.23 * m.powf(2.3),
        m if m < 2. => m.powi(4),
        m if m < 55. => 1.4 * m.powf(3.5),
        m => 32_000. * m,
    }
}

impl Star {
    pub fn of(set: &StarSettings) -> Result<Self, String> {
        let m = set.mass_sun;
        if !(0.013..=150.).contains(&m) || !(0.001..=14.).contains(&set.age_gy) {
            return Err("star: mass must be 0.013 to 150 suns and age 0.001 to 14 Gy".into());
        }
        let age = set.age_gy;
        let steady = luminosity(m);
        let burns_gy = 10. * m / steady;
        let spent = age / burns_gy;
        let stage = set.stage.unwrap_or(match spent {
            _ if m < 0.075 => Stage::BrownDwarf,
            t if t < 1. => Stage::MainSequence,
            t if t < 1.08 => Stage::Subgiant,
            t if t < 1.2 => Stage::Giant,
            _ if m < 8. => Stage::WhiteDwarf,
            _ if m < 25. => Stage::NeutronStar,
            _ => Stage::BlackHole,
        });
        // The young Sun had 0.7 of its light of today, at 0.457 of its life.
        let grown = |t: f64| 1. / (1. + 0.4 * (1. - t / 0.457));
        let dwarf_m = if m < 0.43 {
            m.powf(0.8)
        } else {
            m.powf(if m < 1. { 0.9 } else { 0.6 })
        };
        let young_luminosity_sun = steady;
        let mut mass_sun = m;
        let (mut l, mut r) = match stage {
            Stage::MainSequence => {
                let l = steady * grown(spent.min(1.));
                (l, dwarf_m * (l / steady).powf(0.3))
            }
            Stage::Subgiant => (3. * steady, 2.3 * dwarf_m),
            Stage::Giant => (150. * steady, 20. * dwarf_m),
            Stage::BrownDwarf => {
                // Cools as it ages (Burrows and others, 2001).
                let l = 1e-5 * (m / 0.05).powf(2.64) * (age / 5.).powf(-1.3) * 2.;
                (l, 0.1)
            }
            Stage::WhiteDwarf => {
                mass_sun = (0.109 * m + 0.394).min(1.35);
                let cooled = (age - 1.2 * burns_gy).max(0.01);
                (
                    1e-3 * mass_sun * cooled.powf(-1.4),
                    0.0126 * mass_sun.powf(-1. / 3.),
                )
            }
            Stage::NeutronStar => {
                mass_sun = 1.4;
                (1e-5, 12_000. / SUN_M)
            }
            Stage::BlackHole => {
                mass_sun = 0.3 * m;
                (0., 2953. * mass_sun / SUN_M)
            }
        };
        match (set.luminosity_sun, set.radius_sun) {
            (Some(a), Some(b)) if (0. ..=1e7).contains(&a) && (1e-6..=2000.).contains(&b) => {
                (l, r) = (a, b);
            }
            (None, None) => {}
            _ => return Err("star: set both brightness and radius, in range, or neither".into()),
        }
        let surface_k = 5772. * (l / (r * r)).powf(0.25);
        let edge = |seff: [f64; 5]| {
            let t = surface_k.clamp(2600., 7200.) - 5780.;
            let s = seff[0] + t * (seff[1] + t * (seff[2] + t * (seff[3] + t * seff[4])));
            (l / s).sqrt()
        };
        Ok(Self {
            stage,
            class: match surface_k {
                k if k >= 30_000. => StarClass::O,
                k if k >= 10_000. => StarClass::B,
                k if k >= 7500. => StarClass::A,
                k if k >= 6000. => StarClass::F,
                k if k >= 5200. => StarClass::G,
                k if k >= 3700. => StarClass::K,
                k if k >= 2400. => StarClass::M,
                k if k >= 1300. => StarClass::L,
                k if k >= 600. => StarClass::T,
                _ => StarClass::Y,
            },
            mass_sun,
            age_gy: age,
            burns_gy,
            radius_sun: r,
            luminosity_sun: l,
            surface_k,
            water_au: [
                edge([1.776, 2.136e-4, 2.533e-8, -1.332e-11, -3.097e-15]),
                edge([0.320, 5.547e-5, 1.526e-9, -2.874e-12, -5.011e-16]),
            ],
            frost_au: 2.7 * young_luminosity_sun.sqrt(),
            young_luminosity_sun,
        })
    }

    /// Light at a distance, in units of sunlight at the Earth.
    pub fn light(&self, au: f64) -> f64 {
        self.luminosity_sun / (au * au)
    }
}
