//! Version 1 windward disk samples. The center of each disk is a single
//! exposure quadrature point. Subdivide broad regions into nonoverlapping
//! samples to resolve partial shadow. No render geometry is consulted.

use crate::{Atmosphere, Exchange, Panel};
use gravity_spatial::{Motion, Rotation, Vec3};
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Coefficient {
    pub mach: f64,
    pub drag: f64,
    /// Multiplies sin(incidence). Positive values point towards the
    /// outward normal after removing its component parallel to the flow.
    pub lift_slope: f64,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Facet {
    /// Center of pressure relative to the mass center, body axes.
    pub offset_m: Vec3,
    pub normal: Vec3,
    pub area_m2: f64,
    pub nose_radius_m: f64,
    /// Stagnation model in SI. Zero selects no aerodynamic heating.
    pub heat_coefficient: f64,
    pub curve: Vec<Coefficient>,
}

#[derive(Clone, Copy, Default)]
pub struct Reading {
    pub exchange: Exchange,
    pub airspeed_m_s: f64,
    pub mach: f64,
    pub exposed: bool,
    pub shadowed: bool,
}

impl Facet {
    pub fn validate(&self) -> Result<(), String> {
        if !(0.0..=1e-9).contains(&(self.normal.norm() - 1.).abs())
            || !(0.0..=1e4).contains(&self.offset_m.norm())
            || !(1e-8..=1e7).contains(&self.area_m2)
            || !(1e-5..=1e5).contains(&self.nose_radius_m)
            || !(0.0..=1.).contains(&self.heat_coefficient)
            || !(1..=64).contains(&self.curve.len())
            || self.curve[0].mach != 0.
        {
            return Err("invalid panel geometry or coefficients".into());
        }
        for (i, k) in self.curve.iter().enumerate() {
            if !(0.0..=5e4).contains(&k.mach)
                || i > 0 && k.mach <= self.curve[i - 1].mach
                || !(0.0..=100.).contains(&k.drag)
                || !(-100.0..=100.).contains(&k.lift_slope)
            {
                return Err(format!("invalid panel Mach knot {i}"));
            }
        }
        Ok(())
    }
    fn coefficients(&self, mach: f64) -> (f64, f64) {
        let i = self.curve.partition_point(|k| k.mach <= mach);
        let a = self.curve[i - 1];
        if i == self.curve.len() {
            return (a.drag, a.lift_slope);
        }
        let b = self.curve[i];
        let x = (mach - a.mach) / (b.mach - a.mach);
        (
            a.drag + x * (b.drag - a.drag),
            a.lift_slope + x * (b.lift_slope - a.lift_slope),
        )
    }
    fn blocks(&self, origin: Vec3, ray: Vec3) -> bool {
        let cosine = self.normal.dot(&ray);
        if cosine.abs() < 1e-12 {
            return false;
        }
        let delta = self.offset_m - origin;
        let t = self.normal.dot(&delta) / cosine;
        t > 1e-9 && (delta - ray * t).norm_squared() * std::f64::consts::PI <= self.area_m2
    }

    /// Pass currently installed facets in stable order. The caller may include
    /// this facet itself. Center, angular velocity and air share inertial axes.
    pub fn sample<'a>(
        &self,
        field: &dyn Atmosphere,
        center: &Motion,
        rotation: Rotation,
        spin: Vec3,
        occluders: impl IntoIterator<Item = &'a Facet>,
    ) -> Result<Reading, String> {
        center.validate()?;
        self.validate()?;
        if !(0.0..=1e-9).contains(&(rotation.norm() - 1.).abs()) {
            return Err("invalid panel orientation".into());
        }
        let offset = rotation * self.offset_m;
        let air = field.sample(center.position_m.coords + offset, center.at_us)?;
        let relative = center.velocity_m_s + spin.cross(&offset) - air.velocity_m_s;
        let speed = relative.norm();
        if !(0.0..=50000.).contains(&speed) || !(1e-4..=1e6).contains(&air.sound_m_s) {
            return Err("panel outside airflow domain".into());
        }
        let direction =
            rotation.inverse_transform_vector(&relative.try_normalize(1e-12).unwrap_or_default());
        let windward = direction.dot(&self.normal) > 0. && air.density_kg_m3 > 0.;
        let mut shadowed = false;
        if windward {
            for (i, face) in occluders.into_iter().enumerate() {
                if i >= 256 {
                    return Err("panel exposure budget".into());
                }
                if !std::ptr::eq(self, face) {
                    face.validate()?;
                    shadowed |= face.blocks(self.offset_m, direction);
                }
            }
        }
        let mach = if air.density_kg_m3 == 0. {
            0.
        } else {
            speed / air.sound_m_s
        };
        let (drag, slope) = self.coefficients(mach);
        let panel = Panel {
            offset_m: self.offset_m,
            normal: self.normal,
            area_m2: self.area_m2,
            drag,
            lift: slope * self.normal.cross(&direction).norm(),
            nose_radius_m: self.nose_radius_m,
            heat_coefficient: self.heat_coefficient,
        };
        let mut exchange = panel.sample_air(air, center, rotation, spin)?;
        if shadowed || !windward {
            exchange.heat_w = 0.;
            exchange.load = Default::default();
        }
        Ok(Reading {
            exchange,
            airspeed_m_s: speed,
            mach,
            exposed: windward && !shadowed,
            shadowed,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{Air, RotatingAir};
    #[test]
    fn projected_area_once_mach_interpolation_shadow_spin_and_loss() {
        let mut panel = Facet {
            offset_m: Vec3::zeros(),
            normal: Vec3::x(),
            area_m2: 2.,
            nose_radius_m: 1.,
            heat_coefficient: 0.001,
            curve: vec![
                Coefficient {
                    mach: 0.,
                    drag: 0.5,
                    lift_slope: 0.5,
                },
                Coefficient {
                    mach: 2.,
                    drag: 1.5,
                    lift_slope: 2.5,
                },
            ],
        };
        let up = Facet {
            offset_m: Vec3::x(),
            ..panel.clone()
        };
        let field = RotatingAir {
            origin: Air {
                density_kg_m3: 1.,
                sound_m_s: 100.,
                temperature_k: 300.,
                velocity_m_s: Vec3::zeros(),
                until_us: 0,
            },
            omega_rad_s: Vec3::zeros(),
        };
        let center = Motion {
            position_m: Vec3::x().into(),
            velocity_m_s: 100. * Vec3::x(),
            frame: 1,
            at_us: 0,
        };
        let r = Rotation::identity();
        let sample = |p: &Facet, occluded: bool| {
            p.sample(&field, &center, r, Vec3::zeros(), occluded.then_some(&up))
                .unwrap()
        };
        let s = sample(&panel, true);
        assert!(s.shadowed && s.exchange.heat_w == 0.);
        let s = sample(&panel, false);
        assert!(s.exposed);
        assert_eq!(s.mach, 1.);
        assert_eq!(s.exchange.load.force_n, -1e4 * Vec3::x());
        assert_eq!(s.exchange.heat_w, 2000.);
        panel.normal = Vec3::new(0.6, 0.8, 0.);
        let force = sample(&panel, false).exchange.load.force_n;
        assert!((force - Vec3::new(-6000., 7200., 0.)).norm() < 1e-8);
        panel.normal = -Vec3::x();
        assert!(!sample(&panel, false).exposed);
        panel.normal = Vec3::x();
        panel.offset_m = Vec3::y();
        let stopped = panel
            .sample(&field, &center, r, 100. * Vec3::z(), [])
            .unwrap();
        assert_eq!(stopped.airspeed_m_s, 0.);
        assert_eq!(stopped.exchange.load.force_n, Vec3::zeros());
        panel.curve[0].mach = f64::NAN;
        assert!(panel.validate().is_err());
    }
}
