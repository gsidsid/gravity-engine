//! What a planet's air is made of and what falls from it. Weather and the heat
//! and wetness of a ship read these numbers, never the name of a planet.
//!
//! `rain`, `ice` and `snow` in other modules mean whatever liquid falls and
//! whatever freezes. One substance condenses on each planet.

use crate::column::Layer;
use serde::{Deserialize, Serialize};

/// The bulk gas, as a perfect gas.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Gas {
    /// Ratio of the heat capacities at constant pressure and volume.
    pub heat_ratio: f64,
    /// At constant pressure, J/(kg K).
    pub heat_j_kg_k: f64,
    /// Constant `k` of the entry heating law `q = k sqrt(density / radius) v^3`
    /// in SI units (Sutton and Graves, NASA TR R-376, 1971). Their table III
    /// lists `K` for nine gases and many mixtures: `k = K / (2 sqrt(101325))`.
    pub entry_heating: f64,
}

impl Gas {
    pub const AIR: Self = Self {
        heat_ratio: 1.4,
        heat_j_kg_k: 1005.,
        entry_heating: 1.7415e-4,
    };
    /// `K` = 0.1112.
    pub const NITROGEN: Self = Self {
        heat_ratio: 1.4,
        heat_j_kg_k: 1039.,
        entry_heating: 1.7467e-4,
    };
    /// Heat values at 220 K and 600 Pa (NIST). `K` = 0.1210.
    pub const CARBON_DIOXIDE: Self = Self {
        heat_ratio: 1.332,
        heat_j_kg_k: 758.,
        entry_heating: 1.9007e-4,
    };

    pub fn pressure_pa(&self, density_kg_m3: f64, sound_m_s: f64) -> f64 {
        density_kg_m3 * sound_m_s * sound_m_s / self.heat_ratio
    }
}

/// A substance that rains, snows, freezes on a ship and dries.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Substance {
    /// Triple point. No liquid exists below this pressure.
    pub melt_k: f64,
    pub triple_pa: f64,
    /// J/(kg K).
    pub gas_constant: f64,
    pub evaporation_j_kg: f64,
    pub fusion_j_kg: f64,
    pub liquid_kg_m3: f64,
    pub solid_kg_m3: f64,
    pub surface_tension_n_m: f64,
    /// Vapour pressure over liquid and over solid: `triple_pa exp(a c / (b + c))`
    /// with `c` in kelvins above `melt_k`. With a constant latent heat `L` this
    /// is exact for `b = melt_k` and `a = L / (gas_constant melt_k)`.
    pub over_liquid: [f64; 2],
    pub over_solid: [f64; 2],
}

impl Substance {
    /// The vapour curves are those of Magnus.
    pub const WATER: Self = Self {
        melt_k: 273.15,
        triple_pa: 611.2,
        gas_constant: 461.5,
        evaporation_j_kg: 2_500_000.,
        fusion_j_kg: 334_000.,
        liquid_kg_m3: 1000.,
        solid_kg_m3: 900.,
        surface_tension_n_m: 0.0728,
        over_liquid: [17.62, 243.12],
        over_solid: [22.46, 272.62],
    };
    /// NIST, near the triple point. The solid density is a round value.
    pub const METHANE: Self = Self {
        melt_k: 90.67,
        triple_pa: 11_690.,
        gas_constant: 518.3,
        evaporation_j_kg: 543_000.,
        fusion_j_kg: 58_500.,
        liquid_kg_m3: 450.,
        solid_kg_m3: 490.,
        surface_tension_n_m: 0.0169,
        over_liquid: [11.55, 90.67],
        over_solid: [12.80, 90.67],
    };

    /// From round measured values, with a constant heat of evaporation. `at` is
    /// the triple point in K and Pa, `heats` those of evaporation and fusion.
    const fn of(
        at: [f64; 2],
        molar_kg: f64,
        heats: [f64; 2],
        [liquid_kg_m3, solid_kg_m3]: [f64; 2],
        surface_tension_n_m: f64,
    ) -> Self {
        let gas_constant = 8.314_46 / molar_kg;
        let steep = 1. / (gas_constant * at[0]);
        Self {
            melt_k: at[0],
            triple_pa: at[1],
            gas_constant,
            evaporation_j_kg: heats[0],
            fusion_j_kg: heats[1],
            liquid_kg_m3,
            solid_kg_m3,
            surface_tension_n_m,
            over_liquid: [steep * heats[0], at[0]],
            over_solid: [steep * (heats[0] + heats[1]), at[0]],
        }
    }
    pub const NITROGEN: Self = Self::of(
        [63.15, 12_520.],
        0.028_01,
        [215e3, 25.7e3],
        [868., 945.],
        0.012,
    );
    pub const ETHANE: Self = Self::of([90.35, 1.14], 0.030_07, [594e3, 95e3], [652., 713.], 0.032);
    pub const AMMONIA: Self = Self::of(
        [195.4, 6060.],
        0.017_03,
        [1.47e6, 332e3],
        [733., 817.],
        0.045,
    );
    pub const CARBON_DIOXIDE: Self = Self::of(
        [216.6, 518e3],
        0.044_01,
        [348e3, 196e3],
        [1178., 1512.],
        0.0167,
    );
    /// The heat fits its boiling point of 610 K.
    pub const SULFURIC_ACID: Self = Self::of(
        [283.5, 2e-3],
        0.098_08,
        [796e3, 109e3],
        [1840., 1940.],
        0.055,
    );
    /// Rings of eight atoms. The heat fits its boiling point of 718 K.
    pub const SULFUR: Self = Self::of([388.4, 2.5], 0.256_5, [291e3, 54e3], [1819., 2070.], 0.061);
    /// Potassium chloride, which makes the clouds of hot worlds.
    pub const SALT: Self = Self::of(
        [1043., 40.],
        0.074_55,
        [2.37e6, 355e3],
        [1527., 1984.],
        0.098,
    );
    /// Vapour of silicon monoxide over a sea of lava.
    pub const ROCK: Self = Self::of([1400., 1e-3], 0.044_08, [8.5e6, 4e5], [2700., 2900.], 0.35);

    /// Vapour pressure at a temperature, over the liquid or the solid.
    pub fn vapour_pa(&self, k: f64) -> f64 {
        let c = k - self.melt_k;
        let [a, b] = if c < 0. {
            self.over_solid
        } else {
            self.over_liquid
        };
        // The fit for water turns over half a kelvin above absolute zero.
        if b + c <= 0. {
            return 0.;
        }
        self.triple_pa * (a * c / (b + c)).exp()
    }

    /// Temperatures of the water model carry over in proportion to melting.
    pub(crate) fn scale(&self) -> f64 {
        self.melt_k / Self::WATER.melt_k
    }

    /// Density of the vapour at saturation, kg/m³. The curves hold from 100
    /// below to 60 above the melting point of water, and in proportion.
    pub(crate) fn saturated(&self, k: f64) -> f64 {
        let s = self.scale();
        let c = (k - self.melt_k).clamp(-100. * s, 60. * s);
        let [a, b] = if c < 0. {
            self.over_solid
        } else {
            self.over_liquid
        };
        self.triple_pa * (a * c / (b + c)).exp() / (self.gas_constant * k.max(173.15 * s))
    }

    /// Temperature at which the liquid boils under this pressure. Below the
    /// triple point it boils as soon as it melts.
    pub(crate) fn boiling_k(&self, pressure_pa: f64) -> f64 {
        let [a, b] = self.over_liquid;
        let x = (pressure_pa / self.triple_pa).ln().max(0.);
        if x < a {
            self.melt_k + b * x / (a - x)
        } else {
            f64::INFINITY
        }
    }

    /// Growth of the vapour pressure per kelvin in mild weather, over that of
    /// water.
    pub(crate) fn steepness(&self) -> f64 {
        let slope = |s: &Self| {
            let [a, b] = s.over_liquid;
            a * b / (b + 14.85 * s.scale()).powi(2)
        };
        slope(self) / slope(&Self::WATER)
    }

    pub(crate) fn validate(&self) -> bool {
        let [a, b] = self.over_liquid;
        let [c, d] = self.over_solid;
        (1. ..=5000.).contains(&self.melt_k)
            && (1e-6..=1e8).contains(&self.triple_pa)
            && (10. ..=5000.).contains(&self.gas_constant)
            && (1e3..=1e8).contains(&self.evaporation_j_kg)
            && (1e2..=1e8).contains(&self.fusion_j_kg)
            && (10. ..=3e4).contains(&self.liquid_kg_m3)
            && (10. ..=3e4).contains(&self.solid_kg_m3)
            && (1e-5..=10.).contains(&self.surface_tension_n_m)
            // The curve must stay finite down to its coldest point.
            && [a, c].iter().all(|v| (1. ..=100.).contains(v))
            && [b, d]
                .iter()
                .all(|v| (101. * self.scale()..=1e4).contains(v))
    }
}

/// Everything about the air that does not change with height or time.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Medium {
    pub gas: Gas,
    /// Without one the sky is clear and nothing rains, freezes or dries.
    pub condensate: Option<Substance>,
    /// Speed of falling rain and snow.
    pub rain_m_s: f64,
    pub snow_m_s: f64,
    /// Air of this density lifts dust in full. Thinner air lifts less.
    pub dust_air_kg_m3: f64,
    /// Temperatures at which the sky and the ground glow on a ship.
    pub around_k: [f64; 2],
}

impl Default for Medium {
    fn default() -> Self {
        Self::EARTH
    }
}

impl Medium {
    pub const EARTH: Self = Self {
        gas: Gas::AIR,
        condensate: Some(Substance::WATER),
        rain_m_s: 6.,
        snow_m_s: 1.,
        dust_air_kg_m3: 0.008,
        around_k: [230., 280.],
    };

    /// Values for another planet from its gravity and the air at its ground.
    ///
    /// The largest stable drop has a radius near `sqrt(3 tension / (2 g rho))`,
    /// so rain falls at a speed in proportion to
    /// `(rho g tension)^(1/4) / sqrt(air)`. Snow of one kind falls in
    /// proportion to `sqrt(g / air)`. Wind lifts grains when its pressure
    /// exceeds a share of their weight.
    ///
    /// Results have four digits, so that they survive storage as JSON exactly.
    pub fn new(gas: Gas, condensate: Option<Substance>, gravity_m_s2: f64, ground: &Layer) -> Self {
        const G: f64 = 9.80665;
        const MARS: f64 = 3.71;
        let thin = (1.2 / ground.density_kg_m3).sqrt();
        let pull = |s: &Substance, g: f64| (s.liquid_kg_m3 * g * s.surface_tension_n_m).powf(0.25);
        let rain = condensate.map_or(1., |s| pull(&s, gravity_m_s2) / pull(&Substance::WATER, G));
        let short = |v: f64| format!("{v:.3e}").parse().unwrap_or(v);
        let fall = |v: f64| short(v.clamp(0.01, 100.));
        Self {
            gas,
            condensate,
            rain_m_s: fall(6. * rain * thin),
            snow_m_s: fall((gravity_m_s2 / G).sqrt() * thin),
            // 0.008 suits the dust storms of Mars.
            dust_air_kg_m3: short(0.008 * gravity_m_s2 / MARS),
            around_k: [0.8, 0.97].map(|share| short(share * ground.temperature_k)),
        }
    }

    pub fn validate(&self) -> Result<(), String> {
        let speed = |v: &f64| (0.01..=100.).contains(v);
        if !(1.01..=2.).contains(&self.gas.heat_ratio)
            || !(100. ..=2e4).contains(&self.gas.heat_j_kg_k)
            || !(1e-6..=1e-2).contains(&self.gas.entry_heating)
            || !self.condensate.is_none_or(|s| s.validate())
            || !speed(&self.rain_m_s)
            || !speed(&self.snow_m_s)
            || !(1e-9..=100.).contains(&self.dust_air_kg_m3)
            || !self.around_k.iter().all(|k| (1. ..=1e4).contains(k))
        {
            return Err("invalid gas, condensate or fall speed".into());
        }
        Ok(())
    }
}
