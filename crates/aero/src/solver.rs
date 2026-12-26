//! One pure RK4 trial. Smooth stages sample motion, mass, spin, air,
//! heat and changing actuator orientation together. During interaction RK4
//! only integrates the material state and time averages of applied loads.
//! Rapier owns the entire rigid state in that regime.
use crate::hull::Condition;
use crate::{
    CellState, Control, Failure, Flux, Model,
    control::{Actuators, Effort, Orientation, gimbal_at},
    model::Compiled,
    state::Run,
};
use gravity_contact::Wrench;
use gravity_dynamics::{Body, Field};
use gravity_environment::{Atmosphere, facets::Reading, wing::Lift};
use gravity_flight::Delivery;
use gravity_spatial::{Motion, Rotation, Vec3, canonical, rotation};
use nalgebra::{DVector, Matrix3, Quaternion};
use ode_solvers::{Rk4, System};
use std::cell::RefCell;

const R: usize = 0;
const V: usize = 3;
const Q: usize = 6;
const L: usize = 10;
const GRAVITY: usize = 13;
const AERO: usize = 16;
const JET: usize = 19;
const CARRIED: usize = 22;
const EXTERNAL_TORQUE: usize = 25;
const OUTGOING_SPIN: usize = 28;
const CONTACT_TORQUE: usize = 31;
const HEATING: usize = 34;
const WHEEL_HEAT: usize = 35;
const RADIATED: usize = 36;
const BASE: usize = 37;
pub(crate) const SIGMA: f64 = 5.670374419e-8;
type Vector = DVector<f64>;

fn put(y: &mut Vector, i: usize, v: Vec3) {
    y.fixed_rows_mut::<3>(i).copy_from(&v);
}
fn get(y: &Vector, i: usize) -> Vec3 {
    y.fixed_rows::<3>(i).into()
}
fn cell(i: usize) -> usize {
    BASE + 3 * i
}
fn attitude(y: &Vector) -> Result<Rotation, String> {
    Ok(rotation([y[Q], y[Q + 1], y[Q + 2], y[Q + 3]])?)
}

/// Pure, prediction-safe providers. Elapsed seconds supplied to Field are
/// measured from Model::epoch_us. Atmosphere receives integer instants.
#[derive(Clone, Copy)]
pub struct Providers<'a> {
    pub gravity: &'a dyn Field,
    pub air: &'a dyn Atmosphere,
}

#[derive(Default)]
pub(crate) struct Aero {
    pub load: Wrench,
    pub pressure: f64,
    pub power: f64,
    pub readings: Vec<Reading>,
    pub wings: Vec<Lift>,
}

impl Aero {
    #[allow(clippy::too_many_arguments)]
    pub fn sample(
        model: &Model,
        cfg: &Compiled,
        run: &Run,
        air: &dyn Atmosphere,
        motion: &Motion,
        q: Rotation,
        omega: Vec3,
        flaps_rad: &[f64],
    ) -> Result<Self, String> {
        let defs = &model.craft.cells;
        let active = |i: usize| {
            let k = &defs[i];
            if run.cells[i].failed && k.failure == Failure::LoseFacet {
                None
            } else {
                k.facet.as_ref()
            }
        };
        let center = air.sample(motion.position_m.coords, motion.at_us)?;
        let speed = (motion.velocity_m_s - center.velocity_m_s).norm();
        if center.until_us < motion.at_us
            || !(0.0..=100.).contains(&center.density_kg_m3)
            || !(1.0..=1e6).contains(&center.temperature_k)
            || !(1e-4..=1e6).contains(&center.sound_m_s)
            || !(0.0..=50000.).contains(&speed)
        {
            return Err("invalid or expired air at mass center".into());
        }
        let mut out = Self {
            pressure: 0.5 * center.density_kg_m3 * speed.powi(2),
            readings: Vec::with_capacity(defs.len()),
            ..Default::default()
        };
        for i in 0..defs.len() {
            let sample = if let Some(f) = active(i) {
                f.sample(air, motion, q, omega, (0..defs.len()).filter_map(active))?
            } else {
                Reading::default()
            };
            let x = sample.exchange;
            out.pressure = out.pressure.max(x.dynamic_pressure_pa);
            out.load.force_n += x.load.force_n;
            out.load.torque_nm += x.load.torque_nm;
            out.power += x.heat_w;
            out.readings.push(sample);
        }
        // An empty sky needs no more queries.
        if center.density_kg_m3 > 0.
            && let Some(hull) = &cfg.skin
        {
            let now = Condition {
                loss: None,
                turns_rad: &flaps_rad[model.craft.wings.len()..],
            };
            let x = hull.sample(air, motion, q, omega, cfg.dry_center.coords, now)?;
            out.pressure = out.pressure.max(x.dynamic_pressure_pa);
            out.load.force_n += x.load.force_n;
            out.load.torque_nm += x.load.torque_nm;
        }
        for (w, &flap) in model.craft.wings.iter().zip(flaps_rad) {
            let lift = w.sample(air, motion, q, omega, flap)?;
            let x = lift.exchange;
            out.pressure = out.pressure.max(x.dynamic_pressure_pa);
            out.load.force_n += x.load.force_n;
            out.load.torque_nm += x.load.torque_nm;
            out.wings.push(lift);
        }
        Ok(out)
    }
}

pub(crate) struct ResultStep {
    pub until: i64,
    pub body: Body,
    pub after_fuel_kg: f64,
    pub attitude_xyzw: [f64; 4],
    pub momentum: Vec3,
    pub actuators: Actuators,
    pub cells: Vec<CellState>,
    pub flux: Flux,
    pub wrench: Wrench,
    pub crossing: bool,
    pub peak_pressure: f64,
    pub peak_heat: f64,
}

pub(crate) struct Batch<'a> {
    pub model: &'a Model,
    pub cfg: &'a Compiled,
    pub initial: &'a Run,
    pub forcing: Providers<'a>,
    pub control: &'a Control,
    pub orientation: Orientation,
    pub start: Body,
}

struct Trial<'a> {
    batch: &'a Batch<'a>,
    dt: f64,
    delivery: Delivery,
    effort: Effort,
    error: RefCell<Option<String>>,
    peaks: RefCell<(f64, f64)>,
}

impl Trial<'_> {
    fn derivative(&self, t: f64, y: &Vector, dy: &mut Vector) -> Result<(), String> {
        let b = self.batch;
        let phase = b.initial;
        let model = b.model;
        let craft = &model.craft;
        let q = attitude(y)?;
        let angular = get(y, L);
        let controls = phase.actuators;
        let thrust = self.delivery.force_n.norm();
        let flow = thrust / craft.engine.exhaust_m_s;
        let fuel0 = self.delivery.start_kg - phase.vehicle.dry_kg;
        let mut mass = self.delivery.start_kg - t * flow;
        let mut inertia_add = (fuel0 - t * flow) * model.fuel_inertia();
        for (i, (s, k)) in phase.cells.iter().zip(&craft.cells).enumerate() {
            let film = y[cell(i) + 2];
            mass += film - s.coating_kg;
            inertia_add += film * k.shell_inertia();
        }
        // The last microsecond may contain a partially flown coating. Guard
        // invalid trial extrapolations and retry from the prior committed cut.
        if !(mass > 0. && mass.is_finite()) {
            return Err("nonpositive trial mass".into());
        }
        let inertia = b.cfg.dry_inertia + Matrix3::identity() * inertia_add;
        let h = controls.wheel_nms - self.effort.torque_nm * t;
        let omega_body = if phase.near.is_some() {
            b.orientation.omega_body
        } else {
            inertia
                .cholesky()
                .ok_or("singular trial inertia")?
                .solve(&(q.inverse_transform_vector(&angular) - h))
        };
        let omega = q * omega_body;
        if !(0.0..=1000.).contains(&omega.norm()) || self.dt * omega.norm() > 0.12 {
            return Err("spin exceeds angular step budget".into());
        }
        let body = Body {
            r_m: get(y, R),
            v_m_s: get(y, V),
            mass_kg: mass,
        };
        let elapsed = phase
            .now()
            .checked_sub(model.epoch_us)
            .ok_or("epoch subtraction")?;
        let time_s = elapsed as f64 * 1e-6 + t;
        let at_us = phase
            .now()
            .checked_add((t * 1e6).round() as i64)
            .ok_or("air query overflow")?;
        let motion = Motion {
            position_m: body.r_m.into(),
            velocity_m_s: body.v_m_s,
            at_us,
            frame: 1,
        };
        let flaps = craft.flaps_at(&controls, b.control.stick, t);
        let air = b.forcing.air;
        let sample = Aero::sample(model, b.cfg, phase, air, &motion, q, omega, &flaps)?;
        {
            let mut peaks = self.peaks.borrow_mut();
            peaks.0 = peaks.0.max(sample.pressure);
            peaks.1 = peaks.1.max(sample.power);
        }
        let gimbal = gimbal_at(
            controls.gimbal_rad,
            b.control.gimbal_rad,
            craft.gimbal_rate_rad_s,
            t,
        );
        let outlets = craft.delivered(phase.throttle_ppm, &phase.jets_ppm, gimbal, flow);
        let force = q * outlets.force_n;
        let torque = q * outlets.torque_nm + sample.load.torque_nm;
        let gravity = b.forcing.gravity.acceleration(time_s, &body) * mass;
        let accel = (force + sample.load.force_n + gravity) / mass;
        if !(0.0..=model.acceleration_bound_m_s2).contains(&accel.norm()) {
            return Err("smooth acceleration beyond declared bound".into());
        }
        let mut outflow = flow;
        let mut inertia_out = flow * model.fuel_inertia();
        let mut waste = 0.;
        if let Some(w) = craft.wheel {
            let mechanical = self
                .effort
                .torque_nm
                .dot(&(omega_body - h / w.rotor_inertia_kg_m2));
            waste = self.effort.power_w - mechanical;
            if !waste.is_finite() || waste < -1e-8 {
                return Err("wheel mechanical power exceeds supply".into());
            }
        }
        for (i, (s, k)) in phase.cells.iter().zip(&craft.cells).enumerate() {
            let a = cell(i);
            let (skin, core) = (y[a], y[a + 1]);
            if !(0.0..=1e6).contains(&skin) || !(0.0..=1e6).contains(&core) {
                return Err("thermal step exceeds domain".into());
            }
            let ir =
                k.radiating_m2 * SIGMA * (skin.powi(4) - model.planet.radiation_sink_k.powi(4));
            let conduction = k.conductance_w_k * (skin - core);
            let net = sample.readings[i].exchange.heat_w - ir - conduction;
            let internal = if craft.wheel.is_some_and(|w| w.heat_cell == k.id) {
                waste
            } else {
                0.
            };
            dy[RADIATED] += ir;
            dy[a + 1] = (conduction + internal) / k.core_j_k;
            if let Some(f) = k.coating
                && s.coating_kg > 0.
                && s.skin_k >= f.activation_k
                && skin >= f.activation_k
                && net > 0.
            {
                let loss = net / f.latent_j_kg;
                dy[a + 2] = -loss;
                outflow += loss;
                inertia_out += loss * k.shell_inertia();
            } else {
                dy[a] = net / k.skin_j_k;
            }
        }
        for &(i, j, g) in &b.cfg.links {
            let (a, c) = (cell(i) + 1, cell(j) + 1);
            let heat = g * (y[a] - y[c]);
            dy[a] -= heat / craft.cells[i].core_j_k;
            dy[c] += heat / craft.cells[j].core_j_k;
        }
        dy[HEATING] = sample.power;
        dy[WHEEL_HEAT] = waste;
        put(dy, GRAVITY, gravity);
        put(dy, AERO, sample.load.force_n);
        put(dy, JET, force);
        put(dy, CARRIED, body.v_m_s * outflow);
        put(dy, EXTERNAL_TORQUE, torque);
        put(dy, OUTGOING_SPIN, omega * inertia_out);
        if phase.near.is_some() {
            // Rapier's free rigid-body update takes torque, with no gyro
            // precession term. Supply Euler's term in the same frame.
            put(
                dy,
                CONTACT_TORQUE,
                torque + q * self.effort.torque_nm - omega.cross(&angular),
            );
        } else {
            put(dy, R, body.v_m_s);
            put(dy, V, accel);
            put(dy, L, torque - omega * inertia_out);
            let dq = Quaternion::from_parts(0., omega) * q.into_inner() * 0.5;
            dy.fixed_rows_mut::<4>(Q).copy_from(&dq.coords);
        }
        Ok(())
    }
}

impl System<f64, Vector> for &Trial<'_> {
    fn system(&self, t: f64, y: &Vector, dy: &mut Vector) {
        dy.fill(0.);
        if self.error.borrow().is_none()
            && let Err(e) = self.derivative(t, y, dy)
        {
            *self.error.borrow_mut() = Some(e);
        }
    }
}

impl Batch<'_> {
    pub fn trial(&self, until: i64) -> Result<ResultStep, String> {
        let s = self.initial;
        let craft = &self.model.craft;
        let dt_us = until
            .checked_sub(s.now())
            .filter(|v| (1..=16667).contains(v))
            .ok_or("invalid trial interval")?;
        let dt = dt_us as f64 * 1e-6;
        let delivery = s.vehicle.delivery(until)?;
        let effort = if let Some(w) = craft.wheel {
            w.drive(
                &s.actuators,
                &self.orientation,
                self.control.steering,
                dt_us as u64,
            )?
        } else {
            Effort::default()
        };
        let trial = Trial {
            batch: self,
            dt,
            delivery,
            effort,
            error: RefCell::new(None),
            peaks: RefCell::new((0., 0.)),
        };
        let mut y = Vector::zeros(BASE + s.cells.len() * 3);
        put(&mut y, R, self.start.r_m);
        put(&mut y, V, self.start.v_m_s);
        put(&mut y, L, s.angular_nms);
        y.fixed_rows_mut::<4>(Q).copy_from_slice(&s.attitude_xyzw);
        for (i, v) in s.cells.iter().enumerate() {
            let a = cell(i);
            y[a] = v.skin_k;
            y[a + 1] = v.core_k;
            y[a + 2] = v.coating_kg;
        }
        let mut solver = Rk4::new(&trial, 0., y, dt, dt);
        solver.integrate().map_err(|e| e.to_string())?;
        if let Some(e) = trial.error.borrow_mut().take() {
            return Err(e);
        }
        let y = solver.y_out().last().ok_or("missing RK4 solution")?;
        if !y.iter().all(|x| x.is_finite()) {
            return Err("nonfinite RK4 result".into());
        }
        let mut actuators = s.actuators;
        actuators.wheel_nms -= effort.torque_nm * dt;
        actuators.energy_nj -= effort.draw_nj;
        actuators.saturated = effort.saturated;
        actuators.gimbal_rad = gimbal_at(
            s.actuators.gimbal_rad,
            self.control.gimbal_rad,
            craft.gimbal_rate_rad_s,
            dt,
        );
        actuators.flaps_rad = craft.flaps_at(&s.actuators, self.control.stick, dt);
        let mut cells = s.cells.clone();
        let mut crossing = false;
        let mut carrier_adjustment = 0.;
        let mut inertia_adjustment = 0.;
        for (i, (c, k)) in cells.iter_mut().zip(&craft.cells).enumerate() {
            let a = cell(i);
            let mut skin = y[a];
            let mut remaining = y[a + 2];
            if let Some(f) = k.coating
                && c.coating_kg > 0.
            {
                if c.skin_k < f.activation_k && skin >= f.activation_k {
                    crossing = true;
                    // Return sub-microsecond sensible heat excess to the phase
                    // change channel. This final fraction still costs mass.
                    remaining -= (skin - f.activation_k) * k.skin_j_k / f.latent_j_kg;
                    skin = f.activation_k;
                }
                if remaining <= 0. {
                    crossing = true;
                    // The final fraction past depletion heats the substrate.
                    skin += -remaining * f.latent_j_kg / k.skin_j_k;
                    remaining = 0.;
                }
                carrier_adjustment += y[a + 2] - remaining;
                inertia_adjustment += (y[a + 2] - remaining) * k.shell_inertia();
            }
            if !(0.0..=1e6).contains(&skin)
                || !(0.0..=1e6).contains(&y[a + 1])
                || !(0.0..=c.coating_kg).contains(&remaining)
            {
                return Err("inadmissible material state".into());
            }
            c.skin_k = skin;
            c.core_k = y[a + 1];
            c.coating_kg = remaining;
            crossing |= !c.failed && (skin >= k.skin_limit_k || c.core_k >= k.core_limit_k);
        }
        let velocity = get(y, V);
        let extra_spin =
            (self.orientation.attitude * self.orientation.omega_body) * inertia_adjustment;
        let flux = Flux {
            gravity_ns: get(y, GRAVITY),
            aero_ns: get(y, AERO),
            thrust_ns: get(y, JET),
            transported_ns: get(y, CARRIED) + velocity * carrier_adjustment,
            external_torque_nms: get(y, EXTERNAL_TORQUE),
            transported_spin_nms: get(y, OUTGOING_SPIN) + extra_spin,
            aerodynamic_j: y[HEATING],
            dissipated_j: y[WHEEL_HEAT],
            radiated_j: y[RADIATED],
            ..Default::default()
        };
        let wrench = Wrench {
            force_n: (flux.gravity_ns + flux.aero_ns + flux.thrust_ns) / dt,
            torque_nm: get(y, CONTACT_TORQUE) / dt,
        };
        let (peak_pressure, peak_heat) = *trial.peaks.borrow();
        let removed = s
            .cells
            .iter()
            .zip(&cells)
            .map(|(a, b)| a.coating_kg - b.coating_kg)
            .sum::<f64>();
        Ok(ResultStep {
            until,
            body: Body {
                r_m: get(y, R),
                v_m_s: velocity,
                mass_kg: delivery.end_kg - removed,
            },
            after_fuel_kg: delivery.end_kg,
            attitude_xyzw: canonical(&attitude(y)?),
            momentum: if s.near.is_some() {
                s.angular_nms
            } else {
                get(y, L) - extra_spin
            },
            actuators,
            cells,
            flux,
            wrench,
            crossing,
            peak_pressure,
            peak_heat,
        })
    }
}
