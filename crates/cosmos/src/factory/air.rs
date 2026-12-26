//! What air is made of, how much it warms the ground, and what can be liquid.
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
    /// Above molten ground.
    Sodium,
}
impl Gas {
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
            Gas::Sodium => (0.022_99, 1.667),
        }
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Liquid {
    Water,
    Methane,
    Nitrogen,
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
    0.13 * (mass(Gas::CarbonDioxide) / 171.).powf(0.806) + 0.009 * mass(Gas::Methane).sqrt()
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
