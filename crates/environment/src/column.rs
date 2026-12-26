//! Authored spherical air columns. The reference frame translates with the
//! centre of the body and its axes do not rotate. Wind is relative to rigid
//! co-rotation and expressed in inertial axes.

use crate::{Air, Atmosphere};
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Layer {
    pub height_m: f64,
    pub density_kg_m3: f64,
    pub temperature_k: f64,
    pub sound_m_s: f64,
    #[serde(default)]
    pub wind_m_s: Vec3,
}

/// Version 1. Semi-log density between positive knots, quadratic fade to
/// vacuum in the last layer. All other attributes interpolate linearly.
/// An empty list is an explicit airless profile.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Column {
    pub layers: Vec<Layer>,
}

impl Column {
    pub fn validate(&self) -> Result<(), String> {
        if self.layers.is_empty() {
            return Ok(());
        }
        if !(2..=256).contains(&self.layers.len()) || self.layers[0].height_m != 0. {
            return Err("column needs a sea-level knot and a vacuum boundary".into());
        }
        let last = self.layers.len() - 1;
        for (i, knot) in self.layers.iter().enumerate() {
            if !(0.0..=1e8).contains(&knot.height_m)
                || i > 0 && knot.height_m - self.layers[i - 1].height_m < 0.01
                || !(0.0..=100.).contains(&knot.density_kg_m3)
                || (knot.density_kg_m3 == 0.) != (i == last)
                || !(1.0..=1e5).contains(&knot.temperature_k)
                || !(1.0..=5e4).contains(&knot.sound_m_s)
                || !(0.0..=5e3).contains(&knot.wind_m_s.norm())
            {
                return Err(format!("air layer {i} outside model domain"));
            }
        }
        Ok(())
    }
    pub fn top_m(&self) -> f64 {
        self.layers.last().map_or(0., |layer| layer.height_m)
    }
    pub fn bind(
        &self,
        radius_m: f64,
        omega_rad_s: Vec3,
        from_us: i64,
        until_us: i64,
    ) -> Result<Stratified<'_>, String> {
        self.validate()?;
        if !(1.0..=1e12).contains(&radius_m)
            || !omega_rad_s.norm().is_finite()
            || from_us > until_us
        {
            return Err("invalid rotating column boundary".into());
        }
        Ok(Stratified {
            column: self,
            radius_m,
            omega_rad_s,
            from_us,
            until_us,
        })
    }
}

pub struct Stratified<'a> {
    column: &'a Column,
    radius_m: f64,
    omega_rad_s: Vec3,
    from_us: i64,
    until_us: i64,
}

impl Atmosphere for Stratified<'_> {
    fn sample(&self, p: Vec3, t: i64) -> Result<Air, String> {
        if !(self.from_us..=self.until_us).contains(&t) || !p.norm().is_finite() {
            return Err("air query beyond temporal or spatial validity".into());
        }
        let h = (p.norm() - self.radius_m).max(0.);
        let layers = &self.column.layers;
        let i = layers.partition_point(|l| l.height_m <= h);
        let layer = if layers.is_empty() {
            // No pressure or wind. Nonzero reference sound and temperature
            // keep the legacy Air contract well-defined, never used as loads.
            Layer {
                height_m: h,
                density_kg_m3: 0.,
                temperature_k: 1.,
                sound_m_s: 1.,
                wind_m_s: Vec3::zeros(),
            }
        } else if i == layers.len() {
            layers[i - 1]
        } else {
            let a = layers[i - 1];
            let b = layers[i];
            let x = (h - a.height_m) / (b.height_m - a.height_m);
            let y = 1. - x;
            let density_kg_m3 = if x == 0. {
                a.density_kg_m3
            } else if b.density_kg_m3 == 0. {
                a.density_kg_m3 * y.powi(2)
            } else {
                (y * a.density_kg_m3.ln() + x * b.density_kg_m3.ln()).exp()
            };
            Layer {
                height_m: h,
                density_kg_m3,
                temperature_k: y * a.temperature_k + x * b.temperature_k,
                sound_m_s: y * a.sound_m_s + x * b.sound_m_s,
                wind_m_s: y * a.wind_m_s + x * b.wind_m_s,
            }
        };
        let velocity_m_s = self.omega_rad_s.cross(&p) + layer.wind_m_s;
        if !velocity_m_s.norm().is_finite() {
            return Err("nonfinite fluid velocity".into());
        }
        Ok(Air {
            density_kg_m3: layer.density_kg_m3,
            temperature_k: layer.temperature_k,
            sound_m_s: layer.sound_m_s,
            velocity_m_s,
            until_us: self.until_us,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn exact_edges_airless_and_shear() {
        let mut column = Column {
            layers: [1., 0.25, 0.]
                .into_iter()
                .enumerate()
                .map(|(i, rho)| Layer {
                    height_m: 1000. * i as f64,
                    density_kg_m3: rho,
                    temperature_k: 300. - 10. * i as f64,
                    sound_m_s: 320.,
                    wind_m_s: Vec3::z() * (2. * i as f64),
                })
                .collect(),
        };
        let initial = 9_007_199_254_740_993;
        let turn = Vec3::z() * 0.001;
        let field = column.bind(1000., turn, initial, initial + 1).unwrap();
        assert!(field.sample(Vec3::x(), initial - 1).is_err());
        assert!(field.sample(Vec3::x(), initial + 2).is_err());
        for (height, rho) in [
            (-10., 1.),
            (500., 0.5),
            (1000., 0.25),
            (1500., 0.0625),
            (2000., 0.),
            (4000., 0.),
        ] {
            let at = (1000. + height) * Vec3::x();
            let sample = field.sample(at, initial + 1).unwrap();
            assert_eq!(rho, sample.density_kg_m3);
            assert_eq!(
                sample.velocity_m_s,
                turn.cross(&at) + Vec3::z() * (height * 0.002).clamp(0., 4.)
            );
        }
        let empty = Column::default();
        let field = empty.bind(1., turn, initial, initial).unwrap();
        assert_eq!(field.sample(Vec3::x(), initial).unwrap().density_kg_m3, 0.);
        column.layers.swap(0, 1);
        assert!(column.validate().is_err());
    }
}
