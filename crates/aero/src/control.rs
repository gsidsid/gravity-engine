//! Reusable finite actuators. Control values are requests, never poses.
//! The wheel bank stores three body-axis rotor momenta. The equal and
//! opposite angular impulse is carried by the vehicle.
use crate::{Craft, hull::Hinge};
use gravity_contact::Wrench;
use gravity_spatial::{Rotation, Vec3, rotation};
use nalgebra::Matrix3;
use serde::{Deserialize, Serialize};

pub const JET_SLOTS: usize = 16;
pub const WING_SLOTS: usize = 16;

/// A directed outlet on the same feed as the main engine. Capacity and
/// commands are fractions of the nameplate mass flow, not force.
#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Jet {
    pub slot: u8,
    pub flow_limit_ppm: u32,
    pub offset_m: Vec3,
    pub axis: Vec3,
    pub exhaust_m_s: f64,
}

impl Jet {
    pub fn validate(&self) -> Result<(), String> {
        if self.slot as usize >= JET_SLOTS
            || !(1..=1_000_000).contains(&self.flow_limit_ppm)
            || !(0.0..=1e4).contains(&self.offset_m.norm())
            || !(0.0..=1e-9).contains(&(self.axis.norm() - 1.).abs())
            || !(1.0..=1e7).contains(&self.exhaust_m_s)
        {
            return Err(format!("invalid reaction jet {}", self.slot));
        }
        Ok(())
    }

    pub fn full_wrench(&self, flow_mg_s: u64) -> Result<Wrench, String> {
        self.validate()?;
        let force_n =
            self.axis * (self.exhaust_m_s * flow_mg_s as f64 * self.flow_limit_ppm as f64 * 1e-12);
        Ok(Wrench {
            force_n,
            torque_nm: self.offset_m.cross(&force_n),
        })
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Wheel {
    pub torque_nm: f64,
    pub momentum_nms: f64,
    pub rotor_inertia_kg_m2: f64,
    /// Constant draw when a wheel control is engaged. Unused power appears
    /// at the heat port, including power recovered while braking.
    pub power_mw: u64,
    pub energy_mj: u64,
    pub heat_cell: u32,
    pub response_rad_s: f64,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Steering {
    #[default]
    Free,
    /// Fraction of the three nameplate motor torques, in body axes.
    Manual(Vec3),
    Rate(Vec3),
    Hold([f64; 4]),
    /// Unit vector in the planet-centered inertial frame.
    Point(Vec3),
    /// Point +X along this east, north, up unit vector. The model uses
    /// the planet's spin axis as north, falling back to inertial +Z.
    Horizon(Vec3),
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct Control {
    pub throttle_ppm: u32,
    /// Per-slot fractions of the common feed. Sum including the main
    /// engine must be at most 1,000,000. Unpopulated slots require zero.
    pub jets_ppm: [u32; JET_SLOTS],
    /// Pitch and yaw in radians. Positive pitch turns +X towards +Z.
    pub gimbal_rad: [f64; 2],
    pub steering: Steering,
    /// Torque that the pilot asks the control surfaces for, about body +X, +Y
    /// and +Z, each part from -1 to 1. It does nothing without flaps or air.
    pub stick: Vec3,
}

impl Control {
    pub fn validate(&self, craft: &Craft) -> Result<(), String> {
        let g = self.gimbal_rad;
        let steering_ok = match self.steering {
            Steering::Free => true,
            Steering::Manual(v) => v.iter().all(|a| a.abs() <= 1.),
            Steering::Rate(v) => v.norm() <= 100.,
            Steering::Hold(q) => rotation(q).is_ok(),
            Steering::Horizon(v) | Steering::Point(v) => (v.norm() - 1.).abs() <= 1e-9,
        };
        let mut total = u64::from(self.throttle_ppm);
        for (slot, &demand) in self.jets_ppm.iter().enumerate() {
            if demand > 0
                && !craft
                    .jets
                    .iter()
                    .any(|j| j.slot as usize == slot && demand <= j.flow_limit_ppm)
            {
                return Err(format!("missing or over-capacity jet {slot}"));
            }
            total += u64::from(demand);
        }
        if total > 1_000_000
            || !(0.0..=craft.gimbal_limit_rad).contains(&g[0].hypot(g[1]))
            || !steering_ok
            || !self.stick.iter().all(|v| (-1. ..=1.).contains(v))
            || self.steering != Steering::Free && craft.wheel.is_none()
        {
            return Err("invalid throttle, gimbal, steering or stick".into());
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize)]
pub(crate) struct Actuators {
    pub wheel_nms: Vec3,
    pub energy_nj: u64,
    pub gimbal_rad: [f64; 2],
    pub wheel_failed: bool,
    pub lost_jets: u16,
    pub saturated: bool,
    pub flaps_rad: [f64; WING_SLOTS],
    /// Flaps stay where they are after the actuators are isolated.
    pub flaps_failed: bool,
}

#[derive(Debug, Clone, Copy, Default)]
pub(crate) struct Effort {
    pub torque_nm: Vec3,
    pub draw_nj: u64,
    pub power_w: f64,
    pub saturated: bool,
}

pub(crate) struct Orientation {
    pub position_m: Vec3,
    pub attitude: Rotation,
    pub omega_body: Vec3,
    pub inertia: Matrix3<f64>,
    pub planet_spin: Vec3,
}

/// Return the shortest correction in local coordinates. Antipodal vectors
/// have a reproducible +Z tie break instead of a zero cross-product lock.
pub fn pointing_error(attitude: Rotation, direction: Vec3) -> Result<Vec3, String> {
    if !(0.0..=1e-9).contains(&(attitude.quaternion().norm() - 1.).abs())
        || !(0.0..=1e-9).contains(&(direction.norm() - 1.).abs())
    {
        return Err("invalid pointing frame or direction".into());
    }
    let local = attitude.inverse_transform_vector(&direction);
    let cross = Vec3::x().cross(&local);
    let theta = cross.norm().atan2(local.x);
    Ok(cross.try_normalize(1e-12).unwrap_or(Vec3::z()) * theta)
}

pub fn horizon(position_m: Vec3, omega_rad_s: Vec3, enu: Vec3) -> Result<Vec3, String> {
    if !position_m.norm().is_finite()
        || !omega_rad_s.norm().is_finite()
        || !(0.0..=1e-9).contains(&(enu.norm() - 1.).abs())
    {
        return Err("invalid horizon inputs".into());
    }
    let up = position_m.try_normalize(1e-9).ok_or("zero radial vector")?;
    let axis = omega_rad_s.try_normalize(1e-12).unwrap_or(Vec3::z());
    let east = axis
        .cross(&up)
        .try_normalize(1e-10)
        .ok_or("horizon east undefined at pole")?;
    let north = up.cross(&east);
    Ok(east * enu.x + north * enu.y + up * enu.z)
}

impl Wheel {
    pub fn validate(&self) -> Result<(), String> {
        if !(1e-6..=1e10).contains(&self.torque_nm)
            || !(1e-6..=1e12).contains(&self.momentum_nms)
            || !(1e-8..=1e8).contains(&self.rotor_inertia_kg_m2)
            || !(1..=1_000_000_000_000).contains(&self.power_mw)
            || self.energy_mj > 1_000_000_000_000
            || !(0.001..=30.).contains(&self.response_rad_s)
        {
            return Err("invalid reaction wheel limits".into());
        }
        Ok(())
    }

    pub(crate) fn drive(
        &self,
        state: &Actuators,
        basis: &Orientation,
        demand: Steering,
        dt_us: u64,
    ) -> Result<Effort, String> {
        if state.wheel_failed || state.energy_nj == 0 || demand == Steering::Free {
            return Ok(Effort::default());
        }
        let dt = dt_us as f64 * 1e-6;
        let draw_nj = state.energy_nj.min(self.power_mw * dt_us);
        let duty = draw_nj as f64 / (self.power_mw * dt_us) as f64;
        let omega = basis.omega_body;
        let feedback = |alpha: Vec3| {
            basis.inertia * alpha + omega.cross(&(basis.inertia * omega + state.wheel_nms))
        };
        let f = self.response_rad_s;
        let desired = match demand {
            Steering::Free => Vec3::zeros(),
            Steering::Manual(v) => self.torque_nm * v,
            Steering::Rate(rate) => feedback((rate - omega) * f),
            mode => {
                let q = basis.attitude;
                let error = match mode {
                    Steering::Hold(xyzw) => (q.inverse() * rotation(xyzw)?).scaled_axis(),
                    Steering::Point(dir) => pointing_error(q, dir)?,
                    Steering::Horizon(enu) => {
                        pointing_error(q, horizon(basis.position_m, basis.planet_spin, enu)?)?
                    }
                    _ => return Err("invalid pointing mode".into()),
                };
                feedback((error * f - omega * 2.) * f)
            }
        };
        if !desired.norm().is_finite() {
            return Err("wheel demand beyond range".into());
        }
        let mut torque = desired.map(|v| v.clamp(-self.torque_nm, self.torque_nm)) * duty;
        let mut saturated = desired.amax() > self.torque_nm || duty < 1.;
        for (i, t) in torque.iter_mut().enumerate() {
            let low = (state.wheel_nms[i] - self.momentum_nms) / dt;
            let high = (state.wheel_nms[i] + self.momentum_nms) / dt;
            let limited = t.clamp(low, high);
            saturated |= *t != limited;
            *t = limited;
        }
        let power_w = draw_nj as f64 * 1e-9 / dt;
        // Allow for acceleration during the pulse. A faster-than-budgeted
        // change in relative rates is rejected by the trial heat balance.
        let bound = torque
            .abs()
            .dot(&(omega - state.wheel_nms / self.rotor_inertia_kg_m2).abs())
            + torque.norm_squared() * dt / self.rotor_inertia_kg_m2;
        if bound > 0.8 * power_w {
            torque *= 0.8 * power_w / bound;
            saturated = true;
        }
        Ok(Effort {
            torque_nm: torque,
            draw_nj,
            power_w,
            saturated,
        })
    }
}

pub fn gimbal_at(start: [f64; 2], target: [f64; 2], slew_rad_s: f64, seconds: f64) -> [f64; 2] {
    let delta = [target[0] - start[0], target[1] - start[1]];
    let length = delta[0].hypot(delta[1]);
    if length <= slew_rad_s * seconds {
        return target;
    }
    let u = slew_rad_s * seconds / length;
    [start[0] + u * delta[0], start[1] + u * delta[1]]
}

pub fn thrust_axis([pitch, yaw]: [f64; 2]) -> Vec3 {
    Rotation::from_scaled_axis(Vec3::new(0., -pitch, yaw)) * Vec3::x()
}

impl Craft {
    /// Hinged members by ascending ID. Their angles follow those of the wings.
    pub(crate) fn hinges(&self) -> impl Iterator<Item = &Hinge> {
        self.members.iter().filter_map(|m| m.hinge.as_ref())
    }

    /// Flap and hinge angles after moving for `seconds` toward what the stick asks.
    pub(crate) fn flaps_at(
        &self,
        state: &Actuators,
        stick: Vec3,
        seconds: f64,
    ) -> [f64; WING_SLOTS] {
        let mut out = state.flaps_rad;
        if !state.flaps_failed {
            for (angle, w) in out.iter_mut().zip(&self.wings) {
                *angle = w.deflect(*angle, w.target(stick), seconds);
            }
            for (angle, h) in out[self.wings.len()..].iter_mut().zip(self.hinges()) {
                let step = h.rate_rad_s * seconds;
                *angle += (h.target(stick) - *angle).clamp(-step, step);
            }
        }
        out
    }

    /// Evaluate an admitted allocation in body axes at an actual gimbal
    /// angle. The same function is used by preview and flight. Flow-limited
    /// pulses scale every active outlet by the same amount.
    pub fn propulsion(&self, demand: &Control, actual_rad: [f64; 2]) -> Result<Wrench, String> {
        demand.validate(self)?;
        if !(0.0..=self.gimbal_limit_rad + 1e-12).contains(&actual_rad[0].hypot(actual_rad[1])) {
            return Err("gimbal position outside cone".into());
        }
        for j in &self.jets {
            j.validate()?;
        }
        let available = self.engine.flow_mg_s as f64
            * 1e-12
            * (demand.throttle_ppm + demand.jets_ppm.iter().sum::<u32>()) as f64;
        Ok(self.delivered(demand.throttle_ppm, &demand.jets_ppm, actual_rad, available))
    }

    pub(crate) fn delivered(
        &self,
        main: u32,
        jets: &[u32; JET_SLOTS],
        gimbal: [f64; 2],
        flow: f64,
    ) -> Wrench {
        let total = main + jets.iter().sum::<u32>();
        if total == 0 || flow == 0. {
            return Wrench::default();
        }
        let unit = flow / total as f64;
        let force_n = thrust_axis(gimbal) * (unit * main as f64 * self.engine.exhaust_m_s);
        let mut load = Wrench {
            force_n,
            torque_nm: self.thrust_offset_m.cross(&force_n),
        };
        for j in &self.jets {
            let force = j.axis * (unit * jets[j.slot as usize] as f64 * j.exhaust_m_s);
            load.force_n += force;
            load.torque_nm += j.offset_m.cross(&force);
        }
        load
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn polar_singularity_antipodes_and_joint_rate() {
        assert!(horizon(Vec3::z(), Vec3::z(), Vec3::x()).is_err());
        assert_eq!(
            horizon(Vec3::x(), Vec3::zeros(), Vec3::x()).unwrap(),
            Vec3::y()
        );
        let e = pointing_error(Rotation::identity(), -Vec3::x()).unwrap();
        assert!((Rotation::from_scaled_axis(e) * Vec3::x() + Vec3::x()).norm() < 1e-12);
        let g = gimbal_at([0.; 2], [0.3, 0.4], 0.25, 1.);
        assert_eq!(g, [0.15, 0.2]);
        let v = thrust_axis(g);
        assert!((v.x - 0.25_f64.cos()).abs() < 1e-12 && v.y > 0. && v.z > 0.);
    }
}
