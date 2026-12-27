//! What air is made of, how much it warms the ground, and what can be liquid.
use gravity_environment::medium::Substance;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Clone, Copy, Debug, Eq, PartialEq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Gas {
    Hydrogen,
    Helium,
    Methane,
    Ammonia,
    WaterVapour,
    Nitrogen,
    Oxygen,
    Argon,
    CarbonDioxide,
    SulfurDioxide,
    HydrogenSulfide,
    CarbonMonoxide,
    Chlorine,
    /// Above molten ground.
    Sodium,
}
impl Gas {
    /// What it is as a liquid or as ice, for gases that become either here.
    pub(super) fn freezes(self) -> Option<Substance> {
        Some(match self {
            Gas::Methane => Substance::METHANE,
            Gas::Ammonia => Substance::AMMONIA,
            Gas::WaterVapour => Substance::WATER,
            Gas::Nitrogen | Gas::CarbonMonoxide => Substance::NITROGEN,
            Gas::CarbonDioxide => Substance::CARBON_DIOXIDE,
            _ => return None,
        })
    }
    /// Mass in kg/mol and ratio of heat capacities.
    pub fn nature(self) -> (f64, f64) {
        match self {
            Gas::Hydrogen => (0.002_016, 1.41),
            Gas::Helium => (0.004_003, 1.667),
            Gas::Methane => (0.016_04, 1.31),
            Gas::Ammonia => (0.017_03, 1.31),
            Gas::WaterVapour => (0.018_02, 1.33),
            Gas::Nitrogen => (0.028_01, 1.4),
            Gas::Oxygen => (0.032, 1.4),
            Gas::Argon => (0.039_95, 1.667),
            Gas::CarbonDioxide => (0.044_01, 1.3),
            Gas::SulfurDioxide => (0.064_07, 1.26),
            Gas::HydrogenSulfide => (0.034_08, 1.32),
            Gas::CarbonMonoxide => (0.028_01, 1.4),
            Gas::Chlorine => (0.070_9, 1.34),
            Gas::Sodium => (0.022_99, 1.667),
        }
    }
}

/// What a body was born with more of than its neighbours. It changes what its
/// air, its seas and its ground are made of.
#[derive(Clone, Copy, Debug, Eq, PartialEq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Stock {
    /// More carbon than oxygen: tar, graphite and carbon monoxide.
    Carbon,
    /// Heavy enough to keep the hydrogen of its birth.
    Hydrogen,
    /// Volcanoes that never stopped.
    Sulfur,
    /// Salt that lightning and sunlight broke up.
    Chlorine,
    /// Built from comets.
    Ammonia,
    /// Seas that boiled and stayed as vapour.
    Steam,
}
impl Stock {
    /// Pressure on a body like the Earth, and the gases of thick air.
    pub(super) fn air(self, cold_k: f64) -> (f64, &'static [(Gas, f64)]) {
        use Gas::*;
        match self {
            Self::Carbon if cold_k > 320. => (
                2e6,
                &[(CarbonMonoxide, 0.6), (CarbonDioxide, 0.3), (Nitrogen, 0.1)],
            ),
            Self::Carbon => (
                2e5,
                &[
                    (Nitrogen, 0.62),
                    (CarbonMonoxide, 0.3),
                    (Methane, 0.06),
                    (Hydrogen, 0.02),
                ],
            ),
            Self::Hydrogen => (
                1e6,
                &[
                    (Hydrogen, 0.84),
                    (Helium, 0.13),
                    (Methane, 0.02),
                    (Ammonia, 0.01),
                ],
            ),
            Self::Sulfur => (
                3e5,
                &[
                    (CarbonDioxide, 0.6),
                    (SulfurDioxide, 0.25),
                    (Nitrogen, 0.12),
                    (HydrogenSulfide, 0.03),
                ],
            ),
            Self::Chlorine => (
                1.2e5,
                &[(Nitrogen, 0.8), (Chlorine, 0.12), (CarbonDioxide, 0.08)],
            ),
            Self::Ammonia => (3e5, &[(Nitrogen, 0.76), (Ammonia, 0.2), (Methane, 0.04)]),
            Self::Steam => (
                4e6,
                &[(WaterVapour, 0.9), (CarbonDioxide, 0.08), (Nitrogen, 0.02)],
            ),
        }
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Liquid {
    Water,
    Methane,
    Nitrogen,
    /// What sunlight makes of methane. It stays liquid where methane boils.
    Ethane,
    Ammonia,
    CarbonDioxide,
    Sulfur,
    Rock,
}
impl Liquid {
    /// Triple point in K and Pa, and latent heat over the gas constant in K.
    fn nature(self) -> (f64, f64, f64) {
        match self {
            Liquid::Water => (273.15, 611.2, 5200.),
            Liquid::Methane => (90.69, 11_690., 1020.),
            Liquid::Nitrogen => (63.15, 12_520., 690.),
            Liquid::Rock => (1400., 1e-3, 45_000.),
            other => {
                let s = other.substance();
                (s.melt_k, s.triple_pa, s.evaporation_j_kg / s.gas_constant)
            }
        }
    }
    pub fn substance(self) -> Substance {
        match self {
            Liquid::Water => Substance::WATER,
            Liquid::Methane => Substance::METHANE,
            Liquid::Nitrogen => Substance::NITROGEN,
            Liquid::Ethane => Substance::ETHANE,
            Liquid::Ammonia => Substance::AMMONIA,
            Liquid::CarbonDioxide => Substance::CARBON_DIOXIDE,
            Liquid::Sulfur => Substance::SULFUR,
            Liquid::Rock => Substance::ROCK,
        }
    }
    pub fn vapour_pa(self, k: f64) -> f64 {
        let (melts, pa, heat) = self.nature();
        // Ice also gives up its heat of melting: about an eighth more.
        let heat = if k < melts { 1.13 * heat } else { heat };
        pa * (heat * (1. / melts - 1. / k)).exp()
    }
    pub fn stays(self, k: f64, pressure_pa: f64) -> bool {
        let (melts, pa, _) = self.nature();
        // Salt keeps seas open somewhat below freezing, and ethane does so in
        // methane.
        k > 0.97 * melts && pressure_pa > pa && self.vapour_pa(k) < pressure_pa
    }
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Air {
    pub pressure_pa: f64,
    pub density_kg_m3: f64,
    /// Shares by volume, with a sum of 1.
    pub gases: BTreeMap<Gas, f64>,
    pub molar_kg: f64,
    pub heat_ratio: f64,
    pub sound_m_s: f64,
    /// Height over which it thins to 1/e.
    pub scale_height_m: f64,
    /// Fall of temperature with height in rising dry air.
    pub lapse_k_per_km: f64,
    /// About a millionth of the density at the ground.
    pub top_m: f64,
}

/// Mean molar mass and heat ratio.
fn blend(gases: &BTreeMap<Gas, f64>) -> (f64, f64) {
    let (mut molar, mut heat) = (0., 0.);
    for (gas, share) in gases {
        let (m, ratio) = gas.nature();
        molar += share * m;
        heat += share * ratio / (ratio - 1.);
    }
    (molar, heat / (heat - 1.))
}

impl Air {
    pub(super) fn of(
        pressure_pa: f64,
        gases: BTreeMap<Gas, f64>,
        kelvin: f64,
        gravity: f64,
    ) -> Self {
        let (molar_kg, heat_ratio) = blend(&gases);
        let r = 8.314_46 / molar_kg;
        let scale_height_m = r * kelvin / gravity;
        Self {
            pressure_pa,
            density_kg_m3: pressure_pa / (r * kelvin),
            gases,
            molar_kg,
            heat_ratio,
            sound_m_s: (heat_ratio * r * kelvin).sqrt(),
            scale_height_m,
            lapse_k_per_km: 1000. * gravity * (heat_ratio - 1.) / (heat_ratio * r),
            top_m: 14. * scale_height_m,
        }
    }
}

/// Infrared depth of carbon dioxide and methane. The curve for carbon dioxide
/// goes through Mars and Venus, that for methane through Titan.
fn depth(pressure_pa: f64, gases: &BTreeMap<Gas, f64>, gravity: f64) -> f64 {
    let column = pressure_pa / gravity;
    let (molar, _) = blend(gases);
    let mass = |gas: Gas| gases.get(&gas).copied().unwrap_or(0.) * gas.nature().0 / molar * column;
    let share = |gas: Gas| gases.get(&gas).copied().unwrap_or(0.);
    // Molecules of hydrogen that collide swallow warmth, with the square of
    // their pressure: 40 bar keep water liquid at 10 au (Pierrehumbert and
    // Gaidos, 2011).
    let hydrogen_bar = 1e-5 * pressure_pa * share(Gas::Hydrogen);
    // Vapour and ammonia close most of the windows that carbon dioxide leaves.
    let strong = mass(Gas::WaterVapour) + mass(Gas::Ammonia) + 0.3 * mass(Gas::SulfurDioxide);
    0.13 * (mass(Gas::CarbonDioxide) / 171.).powf(0.806)
        + 0.009 * mass(Gas::Methane).sqrt()
        + 0.085 * hydrogen_bar * hydrogen_bar
        + 0.02 * strong.sqrt()
}
/// Vapour above a sea holds more heat the warmer it is.
fn damp(kelvin: f64, sea: f64) -> f64 {
    0.8 * sea.min(0.7) / 0.7 * (0.02 * (kelvin - 288.)).exp().min(2.)
}
fn warmed(bare_k: f64, depth: f64) -> f64 {
    bare_k * (1. + 0.75 * depth).powf(0.25)
}

/// Mean temperature of the ground under this air. `sea` is the share of the
/// ground under water.
pub(super) fn ground_k(
    bare_k: f64,
    pressure_pa: f64,
    gases: &BTreeMap<Gas, f64>,
    gravity: f64,
    sea: f64,
) -> f64 {
    if pressure_pa <= 0. {
        return bare_k;
    }
    let dry = depth(pressure_pa, gases, gravity);
    let mut k = warmed(bare_k, dry);
    for _ in 0..60 {
        k = warmed(bare_k, dry + damp(k, sea));
    }
    k
}

/// Rain washes carbon dioxide out of warm air and volcanoes put it back, which
/// holds a planet with seas near one temperature. The pressure of carbon dioxide
/// that does so, at most 7 bar.
pub(super) fn thermostat_pa(bare_k: f64, goal_k: f64, gravity: f64, sea: f64) -> f64 {
    let need = ((goal_k / bare_k).powi(4) - 1.) / 0.75 - damp(goal_k, sea);
    let column = 171. * (need.max(0.) / 0.13).powf(1. / 0.806);
    (column * gravity).clamp(30., 7e5)
}
