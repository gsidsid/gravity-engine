//! What the air does to one patch of a ship's outer surface: heat, pressure,
//! ice, snow and water. A patch is a part or a whole section of a ship.
//!
//! These are pure functions. The owner of a ship stores temperatures and
//! [`Frost`], adds up all heat once and applies the force once. Do not add
//! these forces to those of a [`crate::facets::Facet`] on the same surface.
//!
//! Heat follows one law at every speed: `q = h (recovery - skin)`. The film
//! coefficient `h` is the Sutton-Graves stagnation law divided by its driving
//! enthalpy. So the same patch is cooled in slow flight, warmed by friction in
//! fast flight and heated by the shock layer in entry. Shares by angle, the
//! catch of drops and the rates of shedding are round engineering values. No
//! wake, shock interaction, turbulence transition or run-back ice is modelled.

use crate::{Air, planet::Weather};
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};

const SIGMA: f64 = 5.670_374_419e-8;
/// Heat capacity of air, J/(kg K).
const CP: f64 = 1005.;
/// Sutton-Graves for air: W/m² from kg/m³, m and m/s.
const GRAVES: f64 = 1.7415e-4;
const MELT_K: f64 = 273.15;
const FUSION: f64 = 334_000.;
const SUBLIMATION: f64 = 2_834_000.;
const EVAPORATION: f64 = 2_500_000.;
const ICE: f64 = 900.;
const SNOW: f64 = 100.;
/// Water on a surface that counts as fully wet, and what still clings to it
/// when the rest has run off, kg/m².
const FILM: f64 = 0.3;
const CLING: f64 = 0.12;
const MOST_ICE_M: f64 = 0.05;
const MOST_SNOW_M: f64 = 0.3;
/// A limit stored as f32 and read back can be this much larger.
const ROUNDED: f64 = 1. + 1e-6;

/// Air as a ship meets it. Vectors are in the ship's own axes.
#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Flow {
    /// Velocity of the ship through the air.
    pub velocity_m_s: Vec3,
    pub density_kg_m3: f64,
    pub temperature_k: f64,
    pub mach: f64,
    /// Local up. Snow settles on what faces it.
    pub up: Vec3,
    /// Drops of rain and cloud in the air.
    #[serde(default)]
    pub water_kg_m3: f64,
    #[serde(default)]
    pub snow_kg_m3: f64,
    /// Relative humidity, 0 to 1.
    #[serde(default)]
    pub humidity: f64,
    /// Toward the sun, with the length of its light in W/m². It dries a wet
    /// skin. It does not appear in [`Load`], which holds only heat from air.
    #[serde(default)]
    pub sun_w_m2: Vec3,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Patch {
    /// Centre relative to the ship's mass centre.
    pub offset_m: Vec3,
    /// Outward unit normal.
    pub normal: Vec3,
    pub area_m2: f64,
    /// Radius of the leading edge or nose. Sharp edges get hotter.
    pub radius_m: f64,
    /// Pressure that the patch is built for.
    pub rating_pa: f64,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize)]
pub struct Load {
    /// Heat that crosses the film for each kelvin of difference.
    pub film_w_k: f64,
    /// Temperature that the skin tends to without radiation.
    pub recovery_k: f64,
    pub force_n: Vec3,
    pub pressure_pa: f64,
    /// Pressure over the rating of the patch.
    pub pressure_ratio: f64,
}

/// Build-up on one patch. Store it: how wet or icy a ship is depends on where
/// it has been. Between steps, a value may be interpolated for display.
#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Frost {
    pub ice_m: f64,
    pub snow_m: f64,
    /// 0 is dry, 1 is covered by a film of water.
    pub wet: f64,
}

/// Share of the stagnation heat at a point whose outward normal makes the
/// cosine `facing` with the direction of flight. A renderer that spreads heat
/// over a part should use this same function.
pub fn share(facing: f64) -> f64 {
    let c = facing.clamp(-1., 1.);
    if c > 0. {
        0.05 + 0.95 * c.powf(1.5)
    } else {
        0.05 + 0.04 * c
    }
}

/// Density of water vapour at saturation over water or ice, kg/m³ (Magnus).
fn saturated(k: f64) -> f64 {
    let c = (k - MELT_K).clamp(-100., 60.);
    let pressure = if c < 0. {
        611.2 * (22.46 * c / (272.62 + c)).exp()
    } else {
        611.2 * (17.62 * c / (243.12 + c)).exp()
    };
    pressure / (461.5 * k.max(173.15))
}

impl Flow {
    /// `velocity_m_s` is relative to the air and, as `up`, in the ship's axes.
    pub fn new(air: &Air, velocity_m_s: Vec3, up: Vec3) -> Self {
        Self {
            velocity_m_s,
            density_kg_m3: air.density_kg_m3,
            temperature_k: air.temperature_k,
            mach: if air.density_kg_m3 > 0. {
                velocity_m_s.norm() / air.sound_m_s
            } else {
                0.
            },
            up,
            ..Self::default()
        }
    }

    /// Adds what is in the air. `sun_w_m2` is clear sunlight in the ship's
    /// axes, and clouds weaken it.
    pub fn in_weather(self, w: &Weather, sun_w_m2: Vec3) -> Self {
        Self {
            water_kg_m3: w.water_kg_m3,
            snow_kg_m3: w.snow_kg_m3,
            humidity: w.humidity,
            sun_w_m2: sun_w_m2 * (1. - 0.75 * w.cloud),
            ..self
        }
    }

    pub fn validate(&self) -> Result<(), String> {
        if !(0. ..=50_000.).contains(&self.velocity_m_s.norm())
            || !(0. ..=100.).contains(&self.density_kg_m3)
            || !(1. ..=1e6).contains(&self.temperature_k)
            || !(0. ..=1e5).contains(&self.mach)
            || !(0. ..=1.000_001).contains(&self.up.norm())
            || !(0. ..=1.).contains(&self.water_kg_m3)
            || !(0. ..=1.).contains(&self.snow_kg_m3)
            || !(0. ..=1.).contains(&self.humidity)
            || !(0. ..=1e6).contains(&self.sun_w_m2.norm())
        {
            return Err("air flow outside the surface model".into());
        }
        Ok(())
    }

    /// Temperature of air brought to rest on the skin. Above about 2500 K it
    /// measures enthalpy, since real air then breaks up instead of warming.
    pub fn recovery_k(&self) -> f64 {
        self.temperature_k + 0.9 * self.velocity_m_s.norm_squared() / (2. * CP)
    }

    /// Film coefficient, W/(m² K), of a surface that takes this share of the
    /// stagnation heat of a nose.
    pub fn film(&self, radius_m: f64, share: f64) -> f64 {
        // Natural convection remains when the ship stands still.
        let still = 5. * (self.density_kg_m3 / 1.2).min(1.).sqrt();
        let moving =
            2. * CP * GRAVES * (self.density_kg_m3 / radius_m).sqrt() * self.velocity_m_s.norm();
        still.max(moving * share)
    }

    /// Heat flux into a cold nose of 1 m radius, W/m².
    pub fn stagnation_w_m2(&self) -> f64 {
        GRAVES * self.density_kg_m3.sqrt() * self.velocity_m_s.norm().powi(3)
    }
}

impl Patch {
    pub fn validate(&self) -> Result<(), String> {
        if !(0. ..=1e4).contains(&self.offset_m.norm())
            || !(0. ..=1e-6).contains(&(self.normal.norm() - 1.).abs())
            || !(1e-6..=1e7).contains(&self.area_m2)
            || !(1e-3..=1e3).contains(&self.radius_m)
            || !(1. ..=1e10).contains(&self.rating_pa)
        {
            return Err("invalid surface patch".into());
        }
        Ok(())
    }

    fn facing(&self, flow: &Flow, spin: Vec3) -> (f64, f64) {
        let v = flow.velocity_m_s + spin.cross(&self.offset_m);
        let speed = v.norm();
        if speed < 1e-6 {
            return (0., 0.);
        }
        (v.dot(&self.normal) / speed, speed)
    }

    /// Heat path, force and pressure. `spin` is in the ship's axes. None means
    /// that there is no air, or that the motion is not a number.
    pub fn load(&self, flow: &Flow, spin: Vec3) -> Option<Load> {
        if flow.density_kg_m3 <= 0. {
            return None;
        }
        let (facing, speed) = self.facing(flow, spin);
        if !speed.is_finite() || !facing.is_finite() {
            return None;
        }
        // Newtonian pressure, from an incompressible flow to a strong shock.
        let peak = 1. + 0.84 * ((flow.mach - 0.5) / 2.5).clamp(0., 1.);
        let q = 0.5 * flow.density_kg_m3 * speed * speed;
        let pressure_pa = q * peak * facing.max(0.).powi(2);
        Some(Load {
            film_w_k: flow.film(self.radius_m, share(facing)) * self.area_m2,
            recovery_k: flow.recovery_k(),
            force_n: -self.normal * (pressure_pa * self.area_m2),
            pressure_pa,
            pressure_ratio: pressure_pa / self.rating_pa,
        })
    }

    /// Outer temperature of a thin tile that is in balance with the air, its
    /// own glow and the structure behind it. Use it for a ship model that
    /// only keeps the temperature of the structure.
    /// `backing_w_m2_k` is the conductance to the structure at `inner_k`.
    pub fn surface_k(&self, load: Option<&Load>, inner_k: f64, backing_w_m2_k: f64) -> f64 {
        let (film, air_k) =
            load.map_or((0., inner_k), |l| (l.film_w_k / self.area_m2, l.recovery_k));
        // The balance rises with t, so bisection finds its only root.
        let (mut low, mut high) = (inner_k.min(air_k).min(200.), inner_k.max(air_k).max(300.));
        for _ in 0..60 {
            let t = 0.5 * (low + high);
            let gain = film * (air_k - t) + backing_w_m2_k * (inner_k - t);
            // Half of the view is sky at 230 K, half is ground or haze at 280 K.
            let glow = 0.85 * SIGMA * (t.powi(4) - 0.5 * (230_f64.powi(4) + 280_f64.powi(4)));
            if gain > glow { low = t } else { high = t }
        }
        0.5 * (low + high)
    }
}

impl Load {
    /// Heat into a skin at this temperature, W. Negative when the air cools it.
    pub fn heat_w(&self, skin_k: f64) -> f64 {
        self.film_w_k * (self.recovery_k - skin_k)
    }
}

impl Frost {
    pub fn is_clear(&self) -> bool {
        *self == Self::default()
    }

    /// Build-up after `seconds`, and the mean heat that it gives the skin in W.
    /// Heat is negative while ice melts and water dries. Step once a second or
    /// every ten seconds: long steps are divided inside. Vacuum is a flow with
    /// no density.
    pub fn advance(
        &self,
        patch: &Patch,
        flow: &Flow,
        spin: Vec3,
        skin_k: f64,
        seconds: f64,
    ) -> Result<(Self, f64), String> {
        patch.validate()?;
        flow.validate()?;
        if !(0. ..=60.).contains(&seconds)
            || !(1. ..=1e6).contains(&skin_k)
            || !(0. ..=MOST_ICE_M * ROUNDED).contains(&self.ice_m)
            || !(0. ..=MOST_SNOW_M * ROUNDED).contains(&self.snow_m)
            || !(0. ..=1.).contains(&self.wet)
        {
            return Err("invalid frost, skin temperature or interval".into());
        }
        if seconds == 0. {
            let same = Self {
                ice_m: self.ice_m.min(MOST_ICE_M),
                snow_m: self.snow_m.min(MOST_SNOW_M),
                ..*self
            };
            return Ok((same, 0.));
        }
        let (facing, speed) = patch.facing(flow, spin);
        let pressure = 0.5 * flow.density_kg_m3 * speed * speed;
        let film = flow.film(patch.radius_m, share(facing));
        // 1 below freezing, 0 above, over two kelvins.
        let cold = 1. - ((skin_k - MELT_K + 1.) / 2.).clamp(0., 1.);
        // Mass follows heat through the same film (Lewis number of one). In
        // vacuum water boils off within seconds and ice stays for hours.
        let settle = if flow.density_kg_m3 > 0. {
            let vapour = flow.humidity * saturated(flow.temperature_k);
            film / (flow.density_kg_m3 * CP) * (vapour - saturated(skin_k.min(330.)))
        } else {
            -0.1 * (1. - cold)
        };
        let above = patch.normal.dot(&flow.up).max(0.);
        let sweep = speed * facing.max(0.);
        // Rain falls at about 6 m/s and snow at 1 m/s. Most snow bounces off.
        let water = flow.water_kg_m3 * (0.6 * sweep + 6. * above);
        let snowing = flow.snow_kg_m3 * (0.1 * sweep + above);
        let melt = 400. * (skin_k - MELT_K).max(0.) / FUSION;
        // The film takes half of the sunlight and turns it into vapour.
        let sun = 0.5 * patch.normal.dot(&flow.sun_w_m2).max(0.) / EVAPORATION;

        let count = (seconds / 0.25).ceil();
        let dt = seconds / count;
        let (mut ice, mut snow, mut wet) = (self.ice_m * ICE, self.snow_m * SNOW, self.wet * FILM);
        let mut heat = 0.;
        for _ in 0..count as usize {
            // Drops freeze on a cold skin and wet a warm one. So does vapour.
            let gained = settle.max(0.) * dt;
            let freeze = wet * cold * -(-dt / 5.).exp_m1();
            ice += (water * dt + gained) * cold + freeze;
            wet += (water * dt + gained) * (1. - cold) - freeze;
            heat += (water * dt * cold + freeze) * FUSION
                + gained * (cold * SUBLIMATION + (1. - cold) * EVAPORATION);
            // Snow lies on a cold skin and melts as it lands on a warm one.
            let thaw = snowing * (1. - cold) * dt;
            snow += snowing * cold * dt;
            let from_snow = (melt * dt).min(snow);
            let from_ice = (melt * dt - from_snow).min(ice);
            snow -= from_snow;
            ice -= from_ice;
            wet += from_snow + from_ice + thaw;
            heat -= (from_snow + from_ice + thaw) * FUSION;
            // Sun, then dry or warm air, take water back, and air takes ice.
            wet -= (sun * dt).min(wet);
            let dried = ((-settle).max(0.) * dt).min(wet);
            wet -= dried;
            let lost = ((-settle).max(0.) * dt - dried).min(ice);
            ice -= lost;
            heat -= dried * EVAPORATION + lost * SUBLIMATION;
            // A thick film runs off. Wind takes loose snow, then water, and ice
            // once its base melts.
            wet = wet.min(CLING) + (wet - CLING).max(0.) * (-dt / 30.).exp();
            wet *= (-dt * pressure / 20_000.).exp();
            snow *= (-dt * pressure / 3000.).exp();
            ice *= (-dt * (1. - cold) * pressure / 20_000.).exp();
            wet = wet.min(FILM);
            ice = ice.min(MOST_ICE_M * ICE);
            snow = snow.min(MOST_SNOW_M * SNOW);
        }
        // Traces too thin to see end, so that a clean ship is clean again.
        let trim = |v: f64, least: f64, most: f64| if v < least { 0. } else { v.min(most) };
        let next = Self {
            ice_m: trim(ice / ICE, 1e-9, MOST_ICE_M),
            snow_m: trim(snow / SNOW, 1e-7, MOST_SNOW_M),
            wet: trim(wet / FILM, 1e-5, 1.),
        };
        Ok((next, heat * patch.area_m2 / seconds))
    }
}
