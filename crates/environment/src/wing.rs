//! Lifting surfaces for any craft. A wing is a two-sided panel with a finite
//! span. It lifts in proportion to its angle to the air, stalls, and past the
//! stall behaves as a flat plate at every angle, including backwards flight.
//! An optional flap turns it into a control surface.
//!
//! Coefficients follow textbook approximations: the Helmbold and Polhamus lift
//! slope with the Prandtl-Glauert factor below Mach 0.85, thin-aerofoil theory
//! above Mach 1.2 and a straight line between. No wake, ground effect or
//! interaction between wings is modelled.

use crate::{Air, Atmosphere, Exchange};
use gravity_contact::Wrench;
use gravity_spatial::{Motion, Rotation, Vec3};
use serde::{Deserialize, Serialize};
use std::f64::consts::{PI, TAU};

const SUBSONIC: f64 = 0.85;
const SUPERSONIC: f64 = 1.2;
const SPAN_EFFICIENCY: f64 = 0.8;
/// Angle over which the flow separates once the stall begins.
const SEPARATION_RAD: f64 = 0.14;

/// Normal force coefficient of a flat plate across the flow (Viterna). Air
/// slips around the ends of a short plate, so it holds less than a long one.
fn plate(aspect_ratio: f64) -> f64 {
    1.11 + 0.018 * aspect_ratio.min(50.)
}

/// A hinged part of a wing. Positive deflection adds lift along the normal.
#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Flap {
    /// Change of effective angle per radian of deflection. One means that the
    /// whole surface turns. A quarter-chord flap is near one half.
    pub effectiveness: f64,
    pub limit_rad: f64,
    pub rate_rad_s: f64,
    /// Share of full deflection for a stick that asks for torque about body
    /// +X, +Y and +Z. Leave it out to derive it from where the wing sits.
    #[serde(default)]
    pub mix: Option<Vec3>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Wing {
    /// Aerodynamic centre relative to the mass centre, body axes.
    pub offset_m: Vec3,
    /// Direction of positive lift. Must be at right angles to `forward`.
    pub normal: Vec3,
    /// Along the chord, toward the leading edge.
    pub forward: Vec3,
    pub area_m2: f64,
    pub aspect_ratio: f64,
    /// Lift coefficient at zero angle of attack.
    #[serde(default)]
    pub camber: f64,
    pub stall_rad: f64,
    /// Drag coefficient without lift, based on the wing area.
    pub drag: f64,
    #[serde(default)]
    pub flap: Option<Flap>,
}

#[derive(Clone, Copy, Default)]
pub struct Lift {
    pub exchange: Exchange,
    pub angle_rad: f64,
    pub lift_coefficient: f64,
    pub drag_coefficient: f64,
    pub mach: f64,
    /// Fraction of the surface with separated flow, 0 to 1.
    pub stall: f64,
}

fn fade(x: f64) -> f64 {
    let x = x.clamp(0., 1.);
    x * x * (3. - 2. * x)
}

/// Change of lift coefficient per radian for a wing of finite span.
pub fn lift_slope(aspect_ratio: f64, mach: f64) -> f64 {
    let below = |m: f64| {
        let k = aspect_ratio * aspect_ratio * (1. - m * m);
        TAU * aspect_ratio / (2. + (4. + k).sqrt())
    };
    let above = |m: f64| {
        let beta = (m * m - 1.).sqrt();
        let tips = (1. - 0.5 / (aspect_ratio * beta)).max(0.5);
        (4. / beta * tips).min(below(SUBSONIC))
    };
    if mach <= SUBSONIC {
        below(mach)
    } else if mach >= SUPERSONIC {
        above(mach)
    } else {
        let x = (mach - SUBSONIC) / (SUPERSONIC - SUBSONIC);
        below(SUBSONIC) * (1. - x) + above(SUPERSONIC) * x
    }
}

impl Wing {
    pub fn validate(&self) -> Result<(), String> {
        let unit = |v: Vec3| (0.0..=1e-9).contains(&(v.norm() - 1.).abs());
        if !unit(self.normal)
            || !unit(self.forward)
            || !(0.0..=1e-9).contains(&self.normal.dot(&self.forward).abs())
            || !(0.0..=1e4).contains(&self.offset_m.norm())
            || !(1e-6..=1e6).contains(&self.area_m2)
            || !(0.1..=50.).contains(&self.aspect_ratio)
            || !(-2.0..=2.).contains(&self.camber)
            || !(0.02..=1.2).contains(&self.stall_rad)
            || !(0.0..=2.).contains(&self.drag)
        {
            return Err("invalid wing geometry or coefficients".into());
        }
        if let Some(f) = self.flap
            && (!(0.0..=1.).contains(&f.effectiveness)
                || !(0.0..=1.2).contains(&f.limit_rad)
                || !(1e-3..=100.).contains(&f.rate_rad_s)
                || f.mix
                    .is_some_and(|m| !m.iter().all(|v| (-1.0..=1.).contains(v))))
        {
            return Err("invalid flap limits or mix".into());
        }
        Ok(())
    }

    /// Flap angle that a stick asks for. The stick is a torque request about
    /// the body axes, each part from -1 to 1, as for a reaction wheel.
    pub fn target(&self, stick: Vec3) -> f64 {
        let Some(f) = self.flap else { return 0. };
        let mix = f.mix.unwrap_or_else(|| {
            let arm = self.offset_m.cross(&self.normal);
            let most = arm.amax();
            if most > 1e-6 {
                arm / most
            } else {
                Vec3::zeros()
            }
        });
        f.limit_rad * mix.dot(&stick).clamp(-1., 1.)
    }

    /// Flap angle after moving toward `target` for `seconds`.
    pub fn deflect(&self, from: f64, target: f64, seconds: f64) -> f64 {
        let reach = self.flap.map_or(0., |f| f.rate_rad_s) * seconds;
        from + (target - from).clamp(-reach, reach)
    }

    /// Lift and drag coefficients at an angle of attack, and the fraction of
    /// separated flow. The flap adds to the angle that the air sees.
    pub fn coefficients(&self, angle: f64, deflection: f64, mach: f64) -> (f64, f64, f64) {
        let turned = self.flap.map_or(0., |f| f.effectiveness) * deflection;
        let total = angle + turned;
        let stall = fade((total.abs() - self.stall_rad) / SEPARATION_RAD);
        let slope = lift_slope(self.aspect_ratio, mach);
        let attached = self.camber + slope * (angle.sin() + turned);
        let (sin, cos) = total.sin_cos();
        let plate = plate(self.aspect_ratio);
        let lift = (1. - stall) * attached + stall * plate * sin * cos;
        // Below the speed of sound lift costs drag through the tip vortices.
        // Above it the force stands at right angles to the surface.
        let fast = fade((mach - SUBSONIC) / (SUPERSONIC - SUBSONIC));
        let vortex = 1. / (PI * SPAN_EFFICIENCY * self.aspect_ratio);
        let induced = attached * attached * (vortex * (1. - fast) + fast / slope);
        let wave = 0.02 * fast;
        let drag = self.drag + wave + (1. - stall) * induced + stall * plate * sin * sin;
        (lift, drag, stall)
    }

    /// Force and torque about the mass centre in inertial axes. `center`,
    /// `spin` and the air share those axes, as for a panel.
    pub fn sample(
        &self,
        field: &dyn Atmosphere,
        center: &Motion,
        rotation: Rotation,
        spin: Vec3,
        deflection: f64,
    ) -> Result<Lift, String> {
        center.validate()?;
        let offset = rotation * self.offset_m;
        let air = field.sample(center.position_m.coords + offset, center.at_us)?;
        self.sample_air(air, center, rotation, spin, deflection)
    }

    pub fn sample_air(
        &self,
        air: Air,
        center: &Motion,
        rotation: Rotation,
        spin: Vec3,
        deflection: f64,
    ) -> Result<Lift, String> {
        let offset = rotation * self.offset_m;
        let relative = center.velocity_m_s + spin.cross(&offset) - air.velocity_m_s;
        if air.until_us < center.at_us
            || !(0.0..=100.).contains(&air.density_kg_m3)
            || !(1e-4..=1e6).contains(&air.sound_m_s)
            || !(0.0..=50000.).contains(&relative.norm())
            || !(0.0..=1.3).contains(&deflection.abs())
        {
            return Err("wing, atmosphere or relative speed outside model".into());
        }
        // Flow along the span makes no lift.
        let local = rotation.inverse_transform_vector(&relative);
        let (ahead, rise) = (local.dot(&self.forward), local.dot(&self.normal));
        let speed = ahead.hypot(rise);
        if air.density_kg_m3 == 0. || speed < 1e-9 {
            return Ok(Lift::default());
        }
        let angle = (-rise).atan2(ahead);
        let mach = speed / air.sound_m_s;
        let (lift, drag, stall) = self.coefficients(angle, deflection, mach);
        let pressure = 0.5 * air.density_kg_m3 * speed * speed;
        let (sin, cos) = angle.sin_cos();
        let along = self.forward * cos - self.normal * sin;
        let across = self.forward * sin + self.normal * cos;
        let force = rotation * ((across * lift - along * drag) * (pressure * self.area_m2));
        let torque_nm = offset.cross(&force);
        if !force.norm().is_finite() || !torque_nm.norm().is_finite() {
            return Err("wing load overflow".into());
        }
        Ok(Lift {
            exchange: Exchange {
                load: Wrench {
                    force_n: force,
                    torque_nm,
                },
                heat_w: 0.,
                dynamic_pressure_pa: pressure,
            },
            angle_rad: angle,
            lift_coefficient: lift,
            drag_coefficient: drag,
            mach,
            stall,
        })
    }
}
