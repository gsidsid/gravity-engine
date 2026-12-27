//! Local environmental models. Coefficients are illustrative SI inputs, never material defaults.
use gravity_contact::{Island, Wrench};
use gravity_dynamics::{Body, Field};
use gravity_spatial::{Motion, Rotation, Vec3};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Debug, Clone, Copy)]
pub struct Air {
    pub density_kg_m3: f64,
    pub sound_m_s: f64,
    pub temperature_k: f64,
    pub velocity_m_s: Vec3,
    pub until_us: i64,
}

pub trait Atmosphere {
    fn sample(&self, point_m: Vec3, at_us: i64) -> Result<Air, String>;
}

/// Co-rotating fluid with a constant bulk wind relative to a local inertial origin.
pub struct RotatingAir {
    pub origin: Air,
    pub omega_rad_s: Vec3,
}
impl Atmosphere for RotatingAir {
    fn sample(&self, p: Vec3, t: i64) -> Result<Air, String> {
        if t > self.origin.until_us {
            return Err("expired air sample".into());
        }
        Ok(Air {
            velocity_m_s: self.origin.velocity_m_s + self.omega_rad_s.cross(&p),
            ..self.origin
        })
    }
}

#[derive(Clone, Copy)]
pub struct Panel {
    pub offset_m: Vec3,
    pub normal: Vec3,
    pub area_m2: f64,
    pub drag: f64,
    pub lift: f64,
    pub nose_radius_m: f64,
    /// For flux in W/m², density in kg/m³, radius in m and speed in m/s.
    pub heat_coefficient: f64,
}

#[derive(Clone, Copy, Default)]
pub struct Exchange {
    pub load: Wrench,
    pub heat_w: f64,
    pub dynamic_pressure_pa: f64,
}

impl Panel {
    pub fn sample(
        &self,
        field: &dyn Atmosphere,
        center: &Motion,
        rotation: Rotation,
        spin: Vec3,
    ) -> Result<Exchange, String> {
        center.validate()?;
        let offset = rotation * self.offset_m;
        let air = field.sample(center.position_m.coords + offset, center.at_us)?;
        self.sample_air(air, center, rotation, spin)
    }
    fn sample_air(
        &self,
        air: Air,
        center: &Motion,
        rotation: Rotation,
        spin: Vec3,
    ) -> Result<Exchange, String> {
        let offset = rotation * self.offset_m;
        let normal = rotation * self.normal;
        let relative = center.velocity_m_s + spin.cross(&offset) - air.velocity_m_s;
        let speed = relative.norm();
        if !(air.until_us >= center.at_us
            && (0.0..=100.).contains(&air.density_kg_m3)
            && air.temperature_k > 0.
            && air.sound_m_s > 0.
            && air.sound_m_s.is_finite()
            && air.temperature_k.is_finite()
            && (normal.norm() - 1.).abs() < 1e-9
            && (0.0..=50000.).contains(&speed)
            && self.area_m2 > 0.
            && self.nose_radius_m > 0.
            && self.nose_radius_m.is_finite()
            && self.drag >= 0.
            && self.heat_coefficient >= 0.
            && [self.area_m2, self.drag, self.lift, self.heat_coefficient]
                .iter()
                .all(|v| v.is_finite()))
        {
            return Err("panel, atmosphere or relative speed outside model".into());
        }
        if speed == 0. {
            return Ok(Exchange::default());
        }
        let direction = relative / speed;
        let cosine = direction.dot(&normal).max(0.);
        let area = self.area_m2 * cosine;
        let q = air.density_kg_m3 * speed * speed / 2.;
        let lift = (normal - direction * cosine)
            .try_normalize(1e-12)
            .unwrap_or_default();
        let force_n = q * area * (self.lift * lift - self.drag * direction);
        let load = Wrench {
            force_n,
            torque_nm: offset.cross(&force_n),
        };
        let heat_w = self.heat_coefficient
            * (air.density_kg_m3 / self.nose_radius_m).sqrt()
            * speed.powi(3)
            * area;
        if !heat_w.is_finite() || !force_n.norm().is_finite() || !load.torque_nm.norm().is_finite()
        {
            return Err("panel exchange overflow".into());
        }
        Ok(Exchange {
            load,
            heat_w,
            dynamic_pressure_pa: q,
        })
    }
}

#[derive(Clone, Copy, Serialize, Deserialize, Debug)]
pub struct Thermal {
    pub skin_k: f64,
    pub core_k: f64,
    pub skin_j_k: f64,
    pub core_j_k: f64,
    pub conductance_w_k: f64,
    /// Product of outward radiating area and emissivity, with space treated as a zero K sink.
    pub radiating_m2: f64,
}

/// Bounded semi-implicit two-node heat model. Conduction is conservative, radiation explicit.
/// A threshold stops at the first integer microsecond at/above the chosen temperature.
impl Thermal {
    fn step(&self, dt_s: f64, power: f64) -> Self {
        let net = power - self.radiating_m2 * 5.670374419e-8 * self.skin_k.powi(4);
        let skin_free = self.skin_k + net * dt_s / self.skin_j_k;
        let k = self.conductance_w_k * dt_s;
        let flow =
            k * (skin_free - self.core_k) / (1. + k * (1. / self.skin_j_k + 1. / self.core_j_k));
        Self {
            skin_k: skin_free - flow / self.skin_j_k,
            core_k: self.core_k + flow / self.core_j_k,
            ..*self
        }
    }
    pub fn advance(
        &mut self,
        dt_us: i64,
        power: f64,
        core_limit_k: f64,
    ) -> Result<Option<i64>, String> {
        if !(1..=1_000_000).contains(&dt_us)
            || ![
                self.skin_k,
                self.core_k,
                self.skin_j_k,
                self.core_j_k,
                core_limit_k,
            ]
            .iter()
            .all(|&x| x > 0. && x.is_finite())
            || ![self.conductance_w_k, self.radiating_m2, power]
                .iter()
                .all(|&x| x >= 0. && x.is_finite())
        {
            return Err("invalid thermal model, duration or heat".into());
        }
        let mut state = *self;
        if state.core_k >= core_limit_k {
            return Ok(Some(0));
        }
        let mut elapsed = 0;
        for _ in 0..10000 {
            let cooling = state.radiating_m2 * 5.670374419e-8 * state.skin_k.powi(3);
            let step = ((1e4 * state.skin_j_k / cooling) as i64)
                .min(1000)
                .min(dt_us - elapsed);
            if step == 0 {
                return Err("radiative stiffness below microsecond".into());
            }
            let next = state.step(step as f64 * 1e-6, power);
            if !(next.skin_k.is_finite()
                && next.core_k.is_finite()
                && next.skin_k > 0.
                && next.core_k > 0.)
            {
                return Err("thermal range exhausted".into());
            }
            if next.core_k >= core_limit_k {
                let (mut lo, mut hi) = (0, step);
                while hi - lo > 1 {
                    let mid = (lo + hi) / 2;
                    if state.step(mid as f64 * 1e-6, power).core_k >= core_limit_k {
                        hi = mid;
                    } else {
                        lo = mid;
                    }
                }
                *self = state.step(hi as f64 * 1e-6, power);
                return Ok(Some(elapsed + hi));
            }
            elapsed += step;
            state = next;
            if elapsed == dt_us {
                *self = state;
                return Ok(None);
            }
        }
        Err("thermal work budget exhausted".into())
    }
}

#[derive(Serialize)]
pub struct Probe {
    pub initial_speed_m_s: f64,
    pub final_speed_m_s: f64,
    pub heat_j: f64,
    pub skin_k: f64,
    pub core_k: f64,
    pub handoff_error_m: f64,
    pub handoff_error_m_s: f64,
    pub restored: bool,
}

/// A small symmetric body is handed from passive translation to one contact writer.
/// Re-evaluate fluid loads and external acceleration before every solved subinterval.
pub fn coupled(field: &dyn Field, atmosphere: &dyn Atmosphere) -> Result<Probe, String> {
    let initial = Motion {
        position_m: [0., 0., 1000.].into(),
        velocity_m_s: Vec3::x() * 200.,
        frame: 1,
        at_us: 0,
    };
    let mass_kg = 100.;
    let mut local = Island::new(initial.frame, initial.at_us);
    local.add_sphere(1, initial, 0.2, mass_kg)?;
    let promoted = local.observe(1)?.motion;
    let mut thermal = Thermal {
        skin_k: 300.,
        core_k: 300.,
        skin_j_k: 500.,
        core_j_k: 1000.,
        conductance_w_k: 250.,
        radiating_m2: 0.,
    };
    let panel = Panel {
        offset_m: Vec3::zeros(),
        normal: Vec3::x(),
        area_m2: 0.2,
        drag: 0.5,
        lift: 0.,
        nose_radius_m: 0.2,
        heat_coefficient: 0.001,
    };
    let mut heat_j = 0.;
    for i in 0..100 {
        let observed = local.observe(1)?;
        let center = observed.motion;
        let state = Body {
            mass_kg,
            r_m: center.position_m.coords,
            v_m_s: center.velocity_m_s,
        };
        let rotation = gravity_spatial::rotation(observed.orientation_xyzw)?;
        let exchange = panel.sample(atmosphere, &center, rotation, observed.omega_rad_s)?;
        if thermal.advance(10000, exchange.heat_w, 600.)?.is_some() {
            return Err("core threshold before end of requested probe".into());
        }
        let mut load = exchange.load;
        load.force_n += mass_kg * field.acceleration(center.at_us as f64 / 1e6, &state);
        local.step(10000, &BTreeMap::from([(1, load)]))?;
        heat_j += 0.01 * exchange.heat_w;
        if i == 49 {
            let before = local.observe(1)?;
            local = Island::restore(&local.cut()?)?;
            if before != local.observe(1)? {
                return Err("contact resume changed motion".into());
            }
        }
    }
    let final_speed_m_s = local.observe(1)?.motion.velocity_m_s.norm();
    Ok(Probe {
        initial_speed_m_s: initial.velocity_m_s.norm(),
        final_speed_m_s,
        heat_j,
        skin_k: thermal.skin_k,
        core_k: thermal.core_k,
        handoff_error_m: (initial.position_m - promoted.position_m).norm(),
        handoff_error_m_s: (initial.velocity_m_s - promoted.velocity_m_s).norm(),
        restored: true,
    })
}

fn air() -> RotatingAir {
    RotatingAir {
        origin: Air {
            density_kg_m3: 1.,
            sound_m_s: 340.,
            temperature_k: 300.,
            velocity_m_s: Vec3::zeros(),
            until_us: 1000000,
        },
        omega_rad_s: Vec3::zeros(),
    }
}
pub fn probe() -> Result<Probe, String> {
    coupled(&|_: f64, _: &Body| -9.81 * Vec3::z(), &air())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn atmosphere_swap_and_heat_balance() {
        let p = probe().unwrap();
        assert!(p.final_speed_m_s < p.initial_speed_m_s && p.skin_k > p.core_k && p.core_k > 300.);
        assert!((p.heat_j - 500. * (p.skin_k - 300.) - 1000. * (p.core_k - 300.)).abs() < 1e-6);
        assert!(p.handoff_error_m < 0.001 && p.handoff_error_m_s < 1e-5);
        let mut vacuum = air();
        vacuum.origin.density_kg_m3 = 0.;
        let q = coupled(&gravity_dynamics::PointMass(0.), &vacuum).unwrap();
        assert_eq!(q.heat_j, 0.);
        assert_eq!(q.final_speed_m_s, q.initial_speed_m_s);
    }
    #[test]
    fn rotation_exposure_and_torque() {
        let mut fluid = air();
        fluid.omega_rad_s = Vec3::z();
        let point = Motion {
            at_us: 0,
            frame: 1,
            position_m: [1., 0., 0.].into(),
            velocity_m_s: Vec3::y(),
        };
        let panel = Panel {
            offset_m: Vec3::y(),
            normal: Vec3::x(),
            area_m2: 1.,
            drag: 1.,
            lift: 0.,
            nose_radius_m: 1.,
            heat_coefficient: 1.,
        };
        let sample = |r| panel.sample(&fluid, &point, r, Vec3::z()).unwrap();
        assert_eq!(sample(Rotation::identity()).heat_w, 0.);
        fluid.origin.velocity_m_s = -Vec3::x();
        let sample = |r| panel.sample(&fluid, &point, r, Vec3::z()).unwrap();
        assert!((sample(Rotation::identity()).load.torque_nm.z - 0.5).abs() < 1e-9);
        assert_eq!(
            sample(Rotation::from_scaled_axis(Vec3::z() * std::f64::consts::PI)).heat_w,
            0.
        );
    }
    #[test]
    fn unpowered_soak_and_threshold() {
        let initial = Thermal {
            skin_k: 500.,
            core_k: 300.,
            skin_j_k: 100.,
            core_j_k: 100.,
            conductance_w_k: 100.,
            radiating_m2: 0.,
        };
        let mut state = initial;
        let t = state.advance(1_000_000, 0., 350.).unwrap().unwrap();
        assert!((t as f64 * 1e-6 - 2_f64.ln() / 2.).abs() < 0.001);
        assert!(state.core_k >= 350.);
        let mut earlier = initial;
        assert!(earlier.advance(t - 1, 0., 350.).unwrap().is_none());
        assert!(earlier.core_k < 350.);
        assert!((state.skin_k + state.core_k - 800.).abs() < 1e-9);
    }
}

pub mod column;
pub mod facets;
pub mod giant;
pub mod handoff;
pub mod medium;
pub mod planet;
pub mod skin;
pub mod terrain;
pub mod wing;
