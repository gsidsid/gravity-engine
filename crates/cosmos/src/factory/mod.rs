//! From a few settings to a whole star system: star, planets, moons, rings and
//! belts. See `docs/star-systems.md`.
//!
//! Everything is worked out at true size. [`Scale`] shrinks the result last, so
//! that a smaller world keeps its light, warmth, air and gravity.
mod air;
mod generate;
mod giant;
mod ground;
mod hue;
mod planet;
mod scale;
mod season;
mod sky;
mod star;
mod tides;

pub use air::{Air, Gas, Liquid, Stock};
pub use generate::Wish;
pub use planet::{Body, Climate, Kind, Limits, Place, Spin, Zone};
pub use scale::{Field, Placed, Scale};
pub use season::Seasons;
pub use star::{Stage, Star, StarClass};

use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use tides::Kin;

pub const G: f64 = 6.674_30e-11;
pub const AU_KM: f64 = 1.495_978_707e8;
pub const EARTH_KG: f64 = 5.972_2e24;
pub const EARTH_M: f64 = 6.371e6;
pub const SUN_KG: f64 = 1.988_4e30;
pub const SUN_M: f64 = 6.957e8;
/// Sunlight above the air of the Earth.
pub const SUNLIGHT_W_M2: f64 = 1361.;
const GY_S: f64 = 3.155_76e16;

/// The file that a person or [`Settings::generate`] writes. What is left out is
/// worked out from the rest.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Settings {
    pub version: u16,
    pub name: String,
    pub seed: u64,
    #[serde(default)]
    pub scale: Scale,
    pub star: StarSettings,
    #[serde(default)]
    pub planets: Vec<BodySettings>,
    #[serde(default)]
    pub belts: Vec<BeltSettings>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct StarSettings {
    pub mass_sun: f64,
    pub age_gy: f64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub stage: Option<Stage>,
    /// Both or neither.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub luminosity_sun: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub radius_sun: Option<f64>,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct OrbitSettings {
    /// Mean distance from what it circles: the star, or its planet for a moon.
    pub distance_km: f64,
    /// Used for tides, light and seasons. Bodies move on circles for now.
    #[serde(default)]
    pub eccentricity: f64,
    #[serde(default)]
    pub inclination_deg: f64,
    #[serde(default)]
    pub node_deg: f64,
    #[serde(default)]
    pub phase_deg: f64,
}

/// A planet or a moon. Only name, orbit and mass are needed.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct BodySettings {
    pub name: String,
    pub orbit: OrbitSettings,
    pub mass_earth: f64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub kind: Option<Kind>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub radius_km: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub air: Option<AirSettings>,
    /// What it has more of than usual. Air that is given wins over it.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub stock: Option<Stock>,
    /// Water as a share of the whole mass. The Earth has 0.00023.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub water: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub life: Option<bool>,
    /// Hours for one turn against the stars, at true size. Negative turns backwards.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub spin_h: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tilt_deg: Option<f64>,
    /// When a planet is closest to its star, as a share of its year from
    /// midsummer in the north. The Earth has 0.54.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub near_phase: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub albedo: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub mean_k: Option<f64>,
    /// Volcanoes and quakes, from 0 (dead) to 1. The Earth is near 0.6.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub activity: Option<f64>,
    /// A setting outside [`Limits`] is refused, unless this says why it is so.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub because: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub rings: Option<RingSettings>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub moons: Vec<BodySettings>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct AirSettings {
    /// At the ground, or at the 1 bar level of a planet without ground. 0 is no air.
    pub pressure_pa: f64,
    /// Shares by volume. They are brought to a sum of 1.
    #[serde(default)]
    pub gases: BTreeMap<Gas, f64>,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct RingSettings {
    /// In radii of the planet.
    pub inner: f64,
    pub outer: f64,
    /// 0 rock, 1 ice.
    pub ice: f64,
    /// Share of light that a ring stops at its densest.
    pub cover: f64,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct BeltSettings {
    pub name: String,
    pub inner_km: f64,
    pub outer_km: f64,
    pub mass_earth: f64,
}

/// The finished system, at true size.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Made {
    pub settings: Settings,
    pub star: Star,
    /// Each planet is followed by its moons.
    pub bodies: Vec<Body>,
}

impl Settings {
    pub fn read(text: &[u8]) -> Result<Self, String> {
        if text.len() > 1 << 20 {
            return Err("system settings are over 1 MiB".into());
        }
        serde_json::from_slice(text).map_err(|e| format!("system settings: {e}"))
    }

    pub fn make(&self) -> Result<Made, String> {
        if self.version != 1 {
            return Err(format!("unknown settings version {}", self.version));
        }
        self.scale.check()?;
        let star = Star::of(&self.star)?;
        let mut bodies: Vec<Body> = vec![];
        for (i, planet) in self.planets.iter().enumerate() {
            let around = |e| format!("{}: {e}", planet.name);
            // A long orbit gets a little more light in a year than a round one.
            let round = (1. - planet.orbit.eccentricity.powi(2))
                .max(1e-3)
                .powf(0.25);
            let place =
                Place::around_star(&star, planet.orbit.distance_km * round).map_err(around)?;
            // Its nearest point too must lie outside the star.
            let near_km = planet.orbit.distance_km * (1. - planet.orbit.eccentricity);
            Place::around_star(&star, near_km).map_err(around)?;
            let id = 100 * (i as u16 + 1);
            if i >= 60 || planet.moons.len() > 60 {
                return Err(around("more than 60 planets or moons".into()));
            }
            let made = Body::of(planet, &star, &place, (None, Kin::default()), self.seed, id)
                .map_err(around)?;
            let parent = bodies.len();
            bodies.push(made);
            for (j, moon) in planet.moons.iter().enumerate() {
                let around = |e| format!("{}: {e}", moon.name);
                if !moon.moons.is_empty() || moon.rings.is_some() {
                    return Err(around("a moon has no moons or rings".into()));
                }
                let id = id + 1 + j as u16;
                let kin = Kin::of(&planet.moons, j, &bodies[parent]);
                let made = Body::of(
                    moon,
                    &star,
                    &place,
                    (Some(&bodies[parent]), kin),
                    self.seed,
                    id,
                )
                .map_err(around)?;
                bodies.push(made);
            }
        }
        let mut names: Vec<_> = bodies.iter().map(|b| &b.name).collect();
        names.sort();
        if let Some(two) = names.windows(2).find(|w| w[0] == w[1]) {
            return Err(format!("two bodies are called {}", two[0]));
        }
        for belt in &self.belts {
            let inside = |km: f64| (1e3..=1e12).contains(&km);
            if !inside(belt.inner_km)
                || !inside(belt.outer_km)
                || belt.inner_km >= belt.outer_km
                || !(1e-9..=10.).contains(&belt.mass_earth)
            {
                return Err(format!("{}: belt outside model range", belt.name));
            }
        }
        Ok(Made {
            settings: self.clone(),
            star,
            bodies,
        })
    }
}

/// One private stream of chance per body and purpose, so that a new draw for one
/// leaves all others as they were.
fn chance(seed: u64, id: u16, purpose: &str) -> rand_chacha::ChaCha8Rng {
    use sha2::Digest;
    let digest = sha2::Sha256::new()
        .chain_update(b"gravity.cosmos.factory.1")
        .chain_update(seed.to_le_bytes())
        .chain_update(id.to_le_bytes())
        .chain_update(purpose)
        .finalize();
    rand::SeedableRng::from_seed(digest.into())
}
