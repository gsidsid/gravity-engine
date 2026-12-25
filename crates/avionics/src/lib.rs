//! Measurement-only attitude control and actuator allocation. This module
//! cannot mutate flight, see a world, award resources, or skip chronology.
//! A caller applies the returned [Decision::control] at its own sealed edge.
mod allocation;
mod conic;
pub mod experiment;
use gravity_aero::{Control, Craft, Jet, Telemetry, Wheel, pointing_error};
use gravity_spatial::{Rotation, Vec3, canonical, rotation};
use nalgebra::{Matrix3, SVector};
use serde::{Deserialize, Serialize};

pub const VERSION: u32 = 1;

#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Wrench {
    pub force_n: Vec3,
    pub torque_nm: Vec3,
}

impl Wrench {
    fn weighted(self, t: &Tuning) -> SVector<f64, 6> {
        let mut v = SVector::<f64, 6>::zeros();
        v.fixed_rows_mut::<3>(0)
            .copy_from(&(self.force_n / t.force_scale_n));
        v.fixed_rows_mut::<3>(3)
            .copy_from(&(self.torque_nm / t.torque_scale_nm));
        v
    }
    fn add(&mut self, force: Vec3, arm: Vec3) {
        self.force_n += force;
        self.torque_nm += arm.cross(&force);
    }
}

/// Only calibrated quantities available to a local instrument. The input
/// excludes world position, future trajectory, designs of other entities,
/// thermal failure thresholds and the cause of any actuator outage.
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Observation {
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    pub attitude_xyzw: [f64; 4],
    pub rate_body_rad_s: Vec3,
    pub inertia_kg_m2: Matrix3<f64>,
    pub center_in_datum_m: Vec3,
    pub rotor_body_nms: Vec3,
    pub wheel_available: bool,
    pub battery_mj: f64,
    pub gimbal_rad: [f64; 2],
    pub connected: bool,
    pub missing_jets: u16,
    pub fuel_kg: f64,
    pub aero_body: Wrench,
}

impl Observation {
    pub fn from_telemetry(t: &Telemetry) -> Result<Self, String> {
        let q = rotation(t.attitude_xyzw)?;
        let o = Self {
            at_us: t.at_us,
            attitude_xyzw: t.attitude_xyzw,
            rate_body_rad_s: q.inverse_transform_vector(&t.spin_rad_s),
            inertia_kg_m2: t.inertia_kg_m2,
            center_in_datum_m: t.center_in_datum_m,
            rotor_body_nms: t.wheel_body_nms,
            wheel_available: t.wheel_available,
            battery_mj: t.battery_mj,
            gimbal_rad: t.gimbal_rad,
            connected: t.connected,
            missing_jets: t.lost_jets,
            fuel_kg: t.usable_fuel_kg,
            aero_body: Wrench {
                force_n: q.inverse_transform_vector(&t.aero_force_n),
                torque_nm: q.inverse_transform_vector(&t.aero_torque_nm),
            },
        };
        o.validate()?;
        Ok(o)
    }
    fn validate(&self) -> Result<(), String> {
        let i = self.inertia_kg_m2;
        if !(0.0..=1e-9)
            .contains(&(self.attitude_xyzw.iter().map(|v| v * v).sum::<f64>() - 1.).abs())
            || !(0.0..=1000.).contains(&self.rate_body_rad_s.norm())
            || !(0.0..=1e5).contains(&self.center_in_datum_m.norm())
            || !(0.0..=1e13).contains(&self.rotor_body_nms.norm())
            || !(0.0..=1e12).contains(&self.battery_mj)
            || !(0.0..=1.55 + 1e-10).contains(&self.gimbal_rad[0].hypot(self.gimbal_rad[1]))
            || !(0.0..=1e9).contains(&self.fuel_kg)
            || !self.aero_body.force_n.norm().is_finite()
            || !self.aero_body.torque_nm.norm().is_finite()
            || !i.norm().is_finite()
            || (i - i.transpose()).norm() > 1e-10 * i.norm()
            || i.cholesky().is_none()
            || i.symmetric_eigen().eigenvalues.max() * 2. > i.trace() * (1. + 1e-8)
        {
            return Err("invalid measurement or impossible inertia".into());
        }
        Ok(())
    }
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum Target {
    /// Direct applied body torque. Gyro compensation belongs to active
    /// rate and attitude modes only.
    Torque(Vec3),
    Rate(Vec3),
    Attitude([f64; 4]),
    Point(Vec3),
}

impl Target {
    /// Resolve one relative request from this measurement. The resolved
    /// inertial target remains fixed across subsequent controller calls.
    pub fn body_turn(o: &Observation, axis_angle_rad: Vec3) -> Result<Self, String> {
        o.validate()?;
        if !(0.0..=std::f64::consts::PI + 1e-12).contains(&axis_angle_rad.norm()) {
            return Err("body-relative turn must use the short rotation".into());
        }
        let q = rotation(o.attitude_xyzw)? * Rotation::from_scaled_axis(axis_angle_rad);
        Ok(Self::Attitude(canonical(&q)))
    }
    pub fn error(&self, o: &Observation) -> Result<Option<Vec3>, String> {
        let q = rotation(o.attitude_xyzw)?;
        match *self {
            Self::Attitude(target) => Ok(Some((q.inverse() * rotation(target)?).scaled_axis())),
            Self::Point(dir) => Ok(Some(pointing_error(q, dir)?)),
            _ => Ok(None),
        }
    }
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq)]
#[serde(default, deny_unknown_fields)]
pub struct Routes {
    pub main: bool,
    pub jets: bool,
    pub wheel: bool,
}
impl Default for Routes {
    fn default() -> Self {
        Self {
            main: true,
            jets: true,
            wheel: true,
        }
    }
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Request {
    pub target: Target,
    #[serde(default)]
    pub force_body_n: Vec3,
    #[serde(default)]
    pub routes: Routes,
    #[serde(default)]
    pub reserve_mg: u64,
    #[serde(default)]
    pub cancel_aero: bool,
}

impl Request {
    pub fn new(target: Target) -> Self {
        Self {
            target,
            force_body_n: Vec3::zeros(),
            routes: Routes::default(),
            reserve_mg: 0,
            cancel_aero: false,
        }
    }
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct Tuning {
    pub bandwidth_rad_s: f64,
    pub damping_ratio: f64,
    pub rate_limit_rad_s: f64,
    /// Tolerances set the relative force and torque weights.
    pub force_scale_n: f64,
    pub torque_scale_nm: f64,
    /// Cost of a full shared feed for one control interval.
    pub flow_cost: f64,
    pub wheel_cost: f64,
    /// Optional preference to unload stored wheel momentum with external jets.
    pub unload_per_s: f64,
}

impl Default for Tuning {
    fn default() -> Self {
        Self {
            bandwidth_rad_s: 2.,
            damping_ratio: 1.,
            rate_limit_rad_s: 0.75,
            force_scale_n: 1000.,
            torque_scale_nm: 500.,
            flow_cost: 0.002,
            wheel_cost: 1e-6,
            unload_per_s: 0.,
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Config {
    pub version: u32,
    pub tuning: Tuning,
    pub flow_mg_s: u64,
    pub exhaust_m_s: f64,
    pub main_offset_m: Vec3,
    /// Offsets in this config reference this measured center. An updated
    /// center moves all moment arms while leaving physical sockets fixed.
    pub reference_center_m: Vec3,
    pub gimbal_limit_rad: f64,
    pub gimbal_rate_rad_s: f64,
    pub jets: Vec<Jet>,
    pub wheel: Option<Wheel>,
}
impl Config {
    pub fn from_craft(c: &Craft, center: Vec3, tuning: Tuning) -> Self {
        Self {
            version: VERSION,
            tuning,
            flow_mg_s: c.engine.flow_mg_s,
            exhaust_m_s: c.engine.exhaust_m_s,
            main_offset_m: c.thrust_offset_m,
            reference_center_m: center,
            gimbal_limit_rad: c.gimbal_limit_rad,
            gimbal_rate_rad_s: c.gimbal_rate_rad_s,
            jets: c.jets.clone(),
            wheel: c.wheel,
        }
    }
    fn validate(&self) -> Result<(), String> {
        let p = self.tuning;
        if self.version != VERSION
            || !(1..=1_000_000_000_000).contains(&self.flow_mg_s)
            || !(1.0..=1e7).contains(&self.exhaust_m_s)
            || !(0.0..=1e4).contains(&self.main_offset_m.norm())
            || !(0.0..=1e5).contains(&self.reference_center_m.norm())
            || !(0.0..=1.55).contains(&self.gimbal_limit_rad)
            || !(0.0..=100.).contains(&self.gimbal_rate_rad_s)
            || (self.gimbal_limit_rad > 0.) != (self.gimbal_rate_rad_s > 0.)
            || self.jets.len() > gravity_aero::JET_SLOTS
            || !(0.01..=30.).contains(&p.bandwidth_rad_s)
            || !(0.1..=5.).contains(&p.damping_ratio)
            || !(0.001..=100.).contains(&p.rate_limit_rad_s)
            || !(1e-3..=1e10).contains(&p.force_scale_n)
            || !(1e-3..=1e10).contains(&p.torque_scale_nm)
            || !(1e-8..=1e3).contains(&p.flow_cost)
            || !(1e-10..=1e2).contains(&p.wheel_cost)
            || !(0.0..=50.).contains(&p.unload_per_s)
        {
            return Err("unsupported avionics version, response, mount or cost".into());
        }
        for (i, j) in self.jets.iter().enumerate() {
            j.validate()?;
            if i > 0 && j.slot <= self.jets[i - 1].slot {
                return Err("duplicate or unordered jet".into());
            }
        }
        if let Some(w) = self.wheel {
            w.validate()?;
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
pub struct Diagnostics {
    pub status: String,
    pub iterations: u32,
    pub primal_residual: f64,
    pub dual_residual: f64,
    pub gap: f64,
    pub max_violation: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Decision {
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    #[serde(with = "gravity_runtime::instant")]
    pub until_us: i64,
    pub control: Control,
    pub demand: Wrench,
    /// Mean body wrench during the upcoming interval, accounting for
    /// quantized mass flow and gimbal motion.
    pub expected: Wrench,
    pub residual: Wrench,
    pub weighted_error: f64,
    pub error_rad: Option<f64>,
    pub flow_ppm: u32,
    pub feed_limit_ppm: u32,
    pub wheel_torque_nm: Vec3,
    pub solver: Diagnostics,
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
struct Until(#[serde(with = "gravity_runtime::instant")] i64);

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Controller {
    config: Config,
    valid_after: Option<Until>,
}

impl Controller {
    pub fn new(mut config: Config) -> Result<Self, String> {
        config.jets.sort_by_key(|j| j.slot);
        config.validate()?;
        Ok(Self {
            config,
            valid_after: None,
        })
    }
    pub fn config(&self) -> &Config {
        &self.config
    }
    pub fn decide(&mut self, o: &Observation, r: &Request, dt_us: i64) -> Result<Decision, String> {
        self.config.validate()?;
        o.validate()?;
        if !(1..=16667).contains(&dt_us)
            || self.valid_after.is_some_and(|x| o.at_us < x.0)
            || o.gimbal_rad[0].hypot(o.gimbal_rad[1]) > self.config.gimbal_limit_rad + 1e-10
            || !(0.0..=1e12).contains(&r.force_body_n.norm())
        {
            return Err("stale or incompatible observation or interval".into());
        }
        if let Some(w) = self.config.wheel
            && o.rotor_body_nms.amax() > w.momentum_nms * (1. + 1e-9)
        {
            return Err("measured rotor state exceeds capacity".into());
        }
        let until = o
            .at_us
            .checked_add(dt_us)
            .ok_or("controller instant overflow")?;
        let p = self.config.tuning;
        let omega = o.rate_body_rad_s;
        let error = r.target.error(o)?;
        let feedback = |alpha: Vec3| {
            o.inertia_kg_m2 * alpha + omega.cross(&(o.inertia_kg_m2 * omega + o.rotor_body_nms))
        };
        let f = p.bandwidth_rad_s;
        let mut torque = match r.target {
            Target::Torque(value) => value,
            Target::Rate(rate) => {
                if !rate.norm().is_finite() {
                    return Err("invalid angular rate request".into());
                }
                feedback((rate.cap_magnitude(p.rate_limit_rad_s) - omega) * f)
            }
            _ => {
                let correction =
                    error.ok_or("missing target error")? * (f / (2. * p.damping_ratio));
                feedback(
                    (correction.cap_magnitude(p.rate_limit_rad_s) - omega)
                        * (2. * p.damping_ratio * f),
                )
            }
        };
        let mut force = r.force_body_n;
        if r.cancel_aero {
            force -= o.aero_body.force_n;
            torque -= o.aero_body.torque_nm;
        }
        if !(0.0..=1e14).contains(&torque.norm()) || !(0.0..=1e12).contains(&force.norm()) {
            return Err("demand beyond steering domain".into());
        }
        let demand = Wrench {
            force_n: force,
            torque_nm: torque,
        };
        let decision =
            allocation::allocate(&self.config, o, r, demand, until, error.map(|e| e.norm()))?;
        self.valid_after = Some(Until(until));
        Ok(decision)
    }
}
