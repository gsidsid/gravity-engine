//! An explicit mean surface plus a bounded set of deep-water harmonics.
//! Renderers can add fine normal detail while using the same phases and
//! first derivatives for displacement, splash speed and contact normals.
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};
use std::f64::consts::TAU;

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Wave {
    pub east: f64,
    pub south: f64,
    pub amplitude_m: f64,
    pub wavelength_m: f64,
    pub phase_rad: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Sea {
    pub mean_m: f64,
    pub gravity_m_s2: f64,
    pub waves: Vec<Wave>,
}
#[derive(Debug, Clone, Copy)]
pub struct Water {
    pub height_m: f64,
    /// East, up and south at the chart origin.
    pub normal: Vec3,
    pub vertical_m_s: f64,
}
impl Sea {
    pub fn validate(&self) -> Result<(), String> {
        if !(-1e6..=1e6).contains(&self.mean_m)
            || !(0.01..=1e4).contains(&self.gravity_m_s2)
            || self.waves.len() > 32
        {
            return Err("invalid water datum, acceleration or wave count".into());
        }
        let mut steepness = 0.;
        for w in &self.waves {
            if !(0.999999..=1.000001).contains(&w.east.hypot(w.south))
                || !(0. ..=1e3).contains(&w.amplitude_m)
                || !(0.25..=1e6).contains(&w.wavelength_m)
                || !w.phase_rad.is_finite()
            {
                return Err("invalid surface wave".into());
            }
            steepness += TAU * w.amplitude_m / w.wavelength_m;
        }
        if steepness > 1. {
            return Err("steepness exceeds single-valued water model".into());
        }
        Ok(())
    }
    pub fn height_bounds_m(&self) -> Result<[f64; 2], String> {
        self.validate()?;
        let half: f64 = self.waves.iter().map(|w| w.amplitude_m).sum();
        Ok([self.mean_m - half, self.mean_m + half])
    }
    pub fn sample(&self, east: f64, south: f64, seconds: f64) -> Result<Water, String> {
        self.validate()?;
        if !(-1e12..=1e12).contains(&seconds) || !(0. ..=1e9).contains(&east.hypot(south)) {
            return Err("surface wave query exceeds spatial or temporal bounds".into());
        }
        let mut height_m = self.mean_m;
        let mut gradient = Vec3::y();
        let mut vertical_m_s = 0.;
        for w in &self.waves {
            let k = TAU / w.wavelength_m;
            let omega = (self.gravity_m_s2 * k).sqrt();
            let (s, c) =
                (k * (w.east * east + w.south * south) - omega * seconds + w.phase_rad).sin_cos();
            let a = w.amplitude_m * c;
            height_m += w.amplitude_m * s;
            gradient.x -= a * k * w.east;
            gradient.z -= a * k * w.south;
            vertical_m_s -= a * omega;
        }
        Ok(Water {
            height_m,
            normal: gradient.normalize(),
            vertical_m_s,
        })
    }
}
