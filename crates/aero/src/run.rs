//! Exact outer edges, speculative smooth trials and commit of one accepted
//! interval. Rejected trials cannot spend fuel, transfer heat or publish a fact.
use crate::{
    CUT_VERSION, CellState, Control, Effect, Event, Extremes, Failure, Flux, Initial, Model,
    Providers, Report, Scenario, Simulation, Steering, Telemetry, WingState,
    control::Actuators,
    model::Compiled,
    solver::{Aero, Batch, ResultStep, SIGMA},
    state::Run,
};
use bincode::Options;
use gravity_dynamics::Body;
use gravity_flight::{Power, Vehicle};
use gravity_runtime::Clock;
use gravity_spatial::{Motion, Vec3, canonical, rotation};
use nalgebra::Matrix3;
use std::sync::Arc;

const HORIZON_US: i64 = 86_400_000_000;
const MAX_TRIALS: u64 = 1_000_000;
const MAX_TRACE: usize = 16_384;
const MAX_EVENTS: usize = 8192;
const MAX_CUT: u64 = 32 * 1024 * 1024;

impl Scenario {
    fn validate_schedule(&self) -> Result<i64, String> {
        if self.segments.len() > 4096 {
            return Err("control schedule budget".into());
        }
        let mut end = self.model.epoch_us;
        for (i, seg) in self.segments.iter().enumerate() {
            if seg.duration_us <= 0 {
                return Err(format!("nonpositive control interval {i}"));
            }
            seg.control
                .validate(&self.model.craft)
                .map_err(|e| format!("segment {i}: {e}"))?;
            end = end
                .checked_add(seg.duration_us)
                .ok_or("control schedule instant overflow")?;
        }
        let us = end
            .checked_sub(self.model.epoch_us)
            .filter(|d| *d <= HORIZON_US)
            .ok_or("control horizon exceeded")?;
        if self.trace_every_ticks > 0
            && (us as i128 * self.model.cadence_hz as i128)
                / 1_000_000
                / self.trace_every_ticks as i128
                > MAX_TRACE as i128
        {
            return Err("trace budget exceeded".into());
        }
        Ok(end)
    }
    pub fn start(&self) -> Result<Simulation, String> {
        self.validate_schedule()?;
        Simulation::new(self.model.clone(), self.initial.clone())
    }
    pub fn run(&self) -> Result<Report, String> {
        let mut sim = self.start()?;
        let initial = sim.sample()?;
        let mut journal = Journal::new(self.trace_every_ticks);
        let (model, cfg) = (sim.model.clone(), sim.compiled.clone());
        let air = model.sky(&cfg)?;
        let g = model.gravity();
        let env = Providers {
            gravity: &g,
            air: &air,
        };
        for (i, seg) in self.segments.iter().enumerate() {
            let until = sim
                .now()
                .checked_add(seg.duration_us)
                .ok_or("scenario time overflow")?;
            sim.evolve(until, &seg.control, env, &mut journal)
                .map_err(|e| format!("segment {i}, instant {}: {e}", sim.now()))?;
        }
        // Nothing is scheduled past the end of a closed recording.
        sim.run.command(&Control::default(), &mut journal.events)?;
        sim.validate()?;
        sim.report(initial, journal.events, journal.trace)
    }
}

struct Journal {
    every: u32,
    trace: Vec<Telemetry>,
    events: Vec<Event>,
    remaining: u64,
}
impl Journal {
    fn new(every: u32) -> Self {
        Self {
            every,
            trace: vec![],
            events: vec![],
            remaining: MAX_TRIALS,
        }
    }
    fn charge(&mut self) -> Result<(), String> {
        self.remaining = self
            .remaining
            .checked_sub(1)
            .ok_or("surface solver work budget")?;
        Ok(())
    }
}

impl Simulation {
    pub fn new(mut model: Model, initial: Initial) -> Result<Self, String> {
        let cfg = Arc::new(model.compile()?);
        let loaded = cfg.dry_kg
            + model
                .craft
                .cells
                .iter()
                .map(|k| k.coating.map_or(0., |f| f.mass_kg))
                .sum::<f64>();
        let body = Body {
            r_m: initial.position_m,
            v_m_s: initial.velocity_m_s,
            mass_kg: loaded + initial.fuel_mg as f64 * 1e-6,
        };
        let vehicle = Vehicle::new(
            &model.planet.frame,
            model.planet.mu_m3_s2,
            model.epoch_us,
            body,
            model.craft.engine.clone(),
            initial.fuel_mg,
        )?;
        Self::attach(
            model,
            cfg,
            vehicle,
            initial.attitude_xyzw,
            initial.spin_rad_s,
            initial.temperature_k,
        )
    }

    /// Admit an unscheduled ballistic vehicle at the model epoch. Retains the
    /// network, sub-milligram debit, accumulated usage and configuration.
    pub fn from_vehicle(
        mut model: Model,
        vehicle: Vehicle,
        attitude_xyzw: [f64; 4],
        spin: Vec3,
        temperature_k: f64,
    ) -> Result<Self, String> {
        let cfg = Arc::new(model.compile()?);
        Self::attach(model, cfg, vehicle, attitude_xyzw, spin, temperature_k)
    }
    fn attach(
        model: Model,
        compiled: Arc<Compiled>,
        vehicle: Vehicle,
        attitude_xyzw: [f64; 4],
        spin: Vec3,
        temperature_k: f64,
    ) -> Result<Self, String> {
        model.check_flight(&vehicle)?;
        let q = rotation(attitude_xyzw)?;
        if vehicle.now() != model.epoch_us
            || vehicle.burning()
            || !(1.0..=1e5).contains(&temperature_k)
            || !(0.0..=1000.).contains(&spin.norm())
            || model.craft.cells.iter().any(|k| {
                temperature_k >= k.skin_limit_k.min(k.core_limit_k)
                    || k.coating.is_some_and(|f| temperature_k >= f.activation_k)
            })
        {
            return Err("invalid initial time, actuator state, spin or thermal condition".into());
        }
        let body = vehicle.state()?;
        compiled.check_placement(&model.planet, body.r_m, q)?;
        let cells = model
            .craft
            .cells
            .iter()
            .map(|k| CellState {
                id: k.id,
                skin_k: temperature_k,
                core_k: temperature_k,
                coating_kg: k.coating.map_or(0., |f| f.mass_kg),
                failed: false,
                ablation_started: false,
            })
            .collect::<Vec<_>>();
        let wheel_nj = model.craft.wheel.map_or(0, |w| w.energy_mj * 1_000_000);
        let mut run = Run {
            initial_spent_mg: vehicle.spent_mg(),
            initial_fuel_mg: vehicle.fuel_mg(),
            vehicle,
            attitude_xyzw: canonical(&q),
            angular_nms: Vec3::zeros(),
            actuators: Actuators {
                energy_nj: wheel_nj,
                ..Default::default()
            },
            cells,
            flux: Flux::default(),
            near: None,
            support: None,
            impact_limit_exceeded: false,
            throttle_ppm: 0,
            jets_ppm: [0; crate::JET_SLOTS],
            initial_body: body,
            initial_spin_nms: Vec3::zeros(),
            initial_temperature_k: temperature_k,
            maximum: Extremes::default(),
        };
        let inertia = compiled.dry_inertia + Matrix3::identity() * run.add_inertia(&model);
        run.angular_nms = q * (inertia * q.inverse_transform_vector(&spin));
        run.initial_spin_nms = run.angular_nms;
        let mut sim = Self {
            model,
            run,
            compiled,
        };
        sim.validate()?;
        let frame = sim.sample()?;
        if frame.altitude_m < -1e-6 {
            return Err("initial center under the surface".into());
        }
        sim.run.maximum = Extremes {
            altitude_m: frame.altitude_m,
            spin_rad_s: spin.norm(),
            skin_k: if sim.run.cells.is_empty() {
                0.
            } else {
                temperature_k
            },
            core_k: if sim.run.cells.is_empty() {
                0.
            } else {
                temperature_k
            },
            dynamic_pressure_pa: frame.dynamic_pressure_pa,
            aerodynamic_w: frame.aerodynamic_w,
            ..Default::default()
        };
        Ok(sim)
    }

    /// Transfer the physical and feed state together only if the contact
    /// solver is absent and the complete hull is outside the air column.
    /// Consumers that continue thermal or angular evolution should retain
    /// the cut, which also contains that independent state.
    pub fn orbital_vehicle(&self) -> Result<Vehicle, String> {
        let p = &self.model.planet;
        let radius = self.run.vehicle.state()?.r_m.norm() - self.compiled.hull_radius_m;
        if self.run.near.is_some()
            || self.run.vehicle.burning()
            || radius
                <= self
                    .compiled
                    .ground
                    .outer_radius_m
                    .max(p.radius_m + p.air.top_m())
        {
            return Err("active thrust, contact or incomplete vacuum handoff".into());
        }
        Ok(self.run.vehicle.clone())
    }

    pub fn validate(&self) -> Result<(), String> {
        let m = &self.model;
        let s = &self.run;
        let v = &s.vehicle;
        m.check_flight(v)?;
        Control {
            throttle_ppm: s.throttle_ppm,
            jets_ppm: s.jets_ppm,
            ..Default::default()
        }
        .validate(&m.craft)?;
        let available = m
            .craft
            .jets
            .iter()
            .fold(0u16, |bits, j| bits | (1 << j.slot));
        if s.actuators.lost_jets & !available != 0
            || s.jets_ppm
                .iter()
                .enumerate()
                .any(|(i, &d)| d > 0 && (s.actuators.lost_jets & (1 << i)) != 0)
        {
            return Err("jet channel state incompatible with hardware".into());
        }
        if self
            .now()
            .checked_sub(m.epoch_us)
            .is_none_or(|d| !(0..=HORIZON_US).contains(&d))
            || !(1.0..=1e5).contains(&s.initial_temperature_k)
            || s.cells.len() != m.craft.cells.len()
            || s.throttle_ppm > 1_000_000
            || v.burning() != (s.throttle_ppm > 0 || s.jets_ppm.iter().any(|&n| n > 0))
            || s.initial_fuel_mg > v.engine.capacity_mg
            || u128::from(s.initial_fuel_mg) + u128::from(s.initial_spent_mg)
                != u128::from(v.fuel_mg()) + u128::from(v.spent_mg())
            || !(0.0..=1e-9)
                .contains(&(s.attitude_xyzw.iter().map(|x| x * x).sum::<f64>() - 1.).abs())
            || !(0.0..=m.craft.gimbal_limit_rad + 1e-10)
                .contains(&s.actuators.gimbal_rad[0].hypot(s.actuators.gimbal_rad[1]))
        {
            return Err(
                "invalid flight epoch, orientation, controls, material count or feed ledger".into(),
            );
        }
        let limits = m
            .craft
            .wings
            .iter()
            .map(|w| w.flap.map_or(0., |f| f.limit_rad))
            .map(|limit| [-limit, limit])
            .chain(m.craft.hinges().map(|h| h.travel_rad))
            .chain(std::iter::repeat([0.; 2]));
        if s.actuators
            .flaps_rad
            .iter()
            .zip(limits)
            .any(|(a, [low, high])| !(low..=high).contains(a))
        {
            return Err("flap outside its travel".into());
        }
        let bound = m.craft.wheel.map_or(0., |w| w.momentum_nms);
        if s.actuators.energy_nj > m.craft.wheel.map_or(0, |w| w.energy_mj * 1_000_000)
            || !s
                .actuators
                .wheel_nms
                .iter()
                .all(|e| e.abs() <= bound * (1. + 1e-10))
        {
            return Err("wheel capacity or momentum exceeded".into());
        }
        for (c, k) in s.cells.iter().zip(&m.craft.cells) {
            if c.id != k.id
                || !(0.0..=1e6).contains(&c.skin_k)
                || !(0.0..=1e6).contains(&c.core_k)
                || !(0.0..=k.coating.map_or(0., |f| f.mass_kg)).contains(&c.coating_kg)
                || !c.failed && (c.skin_k >= k.skin_limit_k || c.core_k >= k.core_limit_k)
                || c.failed
                    && match k.failure {
                        Failure::DisconnectFeed => v.connected(),
                        Failure::DisconnectJet(i) => s.actuators.lost_jets & (1 << i) == 0,
                        Failure::LoseWheel => !s.actuators.wheel_failed,
                        Failure::IsolateActuators => {
                            v.connected() || !s.actuators.wheel_failed || !s.actuators.flaps_failed
                        }
                        _ => false,
                    }
            {
                return Err(format!("invalid state for cell {}", k.id));
            }
        }
        let o = s.orientation(m, &self.compiled)?;
        let b = self.balance()?;
        let elapsed = (self.now() - m.epoch_us) as f64 * 1e-6;
        if o.omega_body.norm() > 1000.
            || self
                .compiled
                .ground
                .buried(&m.planet, o.position_m, elapsed)
            || !b.heat_residual_j.is_finite()
            || !b.momentum_residual_ns.norm().is_finite()
            || !b.spin_residual_nms.norm().is_finite()
            || !(0.0..=1e-10 * v.mass_kg()).contains(&b.mass_residual_kg.abs())
        {
            return Err("inconsistent mass, pose or flux ledger".into());
        }
        s.check_contact(m, &self.compiled)
    }
    pub fn cut(&self) -> Result<Vec<u8>, String> {
        self.validate()?;
        bincode::DefaultOptions::new()
            .with_fixint_encoding()
            .with_limit(MAX_CUT)
            .serialize(&(CUT_VERSION, self))
            .map_err(|e| e.to_string())
    }
    pub fn restore(cut: &[u8]) -> Result<Self, String> {
        if cut.len() as u64 > MAX_CUT {
            return Err("oversized flight cut".into());
        }
        let (version, body) = cut.split_first_chunk::<4>().ok_or("truncated flight cut")?;
        let version = u32::from_le_bytes(*version);
        if version != CUT_VERSION {
            return Err(format!(
                "flight cut has version {version}, this build reads {CUT_VERSION}"
            ));
        }
        bincode::DefaultOptions::new()
            .with_fixint_encoding()
            .with_limit(MAX_CUT)
            .reject_trailing_bytes()
            .deserialize(body)
            .map_err(|e| e.to_string())
    }
    pub fn sample(&self) -> Result<Telemetry, String> {
        let air = self.model.sky(&self.compiled)?;
        self.sample_in(Providers {
            gravity: &self.model.gravity(),
            air: &air,
        })
    }
    pub fn sample_in(&self, env: Providers<'_>) -> Result<Telemetry, String> {
        let p = &self.model.planet;
        let s = &self.run;
        let v = &s.vehicle;
        let b = v.state()?;
        let r = b.r_m.norm();
        let o = s.orientation(&self.model, &self.compiled)?;
        let spin = o.attitude * o.omega_body;
        let air = env.air.sample(b.r_m, self.now())?;
        let airspeed = (b.v_m_s - air.velocity_m_s).norm();
        if air.until_us < self.now()
            || !(0.0..=100.).contains(&air.density_kg_m3)
            || !(0.0..=50000.).contains(&airspeed)
            || !(1e-4..=1e6).contains(&air.sound_m_s)
            || !(1.0..=1e6).contains(&air.temperature_k)
        {
            return Err("invalid or expired center air observation".into());
        }
        let surface = b.v_m_s - p.omega_rad_s.cross(&b.r_m);
        let elapsed = (self.now() - self.model.epoch_us) as f64 * 1e-6;
        let ground = &self.compiled.ground;
        let altitude = ground.altitude(p, b.r_m, elapsed);
        let vertical = match ground.up(b.r_m, elapsed) {
            Some(up) => surface.dot(&up),
            None => surface.dot(&b.r_m) / r,
        };
        let motion = Motion {
            position_m: b.r_m.into(),
            velocity_m_s: b.v_m_s,
            frame: 1,
            at_us: self.now(),
        };
        let loads = Aero::sample(
            &self.model,
            &self.compiled,
            s,
            env.air,
            &motion,
            o.attitude,
            spin,
            &s.actuators.flaps_rad,
        )?;
        let h = b.r_m.cross(&b.v_m_s);
        let eccentricity = (b.v_m_s.cross(&h) / p.mu_m3_s2 - b.r_m / r).norm();
        let peri = h.norm_squared() / p.mu_m3_s2 / (1. + eccentricity);
        let energy = 0.5 * b.v_m_s.norm_squared() - p.mu_m3_s2 / r;
        let apoapsis = (energy < 0.).then(|| -p.mu_m3_s2 / energy - peri - p.radius_m);
        let thrust =
            s.throttle_ppm as f64 * 1e-12 * v.engine.flow_mg_s as f64 * v.engine.exhaust_m_s;
        let total = (s.throttle_ppm + s.jets_ppm.iter().sum::<u32>()) as f64;
        let prop = self.model.craft.delivered(
            s.throttle_ppm,
            &s.jets_ppm,
            s.actuators.gimbal_rad,
            total * v.engine.flow_mg_s as f64 * 1e-12,
        );
        Ok(Telemetry {
            at_us: self.now(),
            position_m: b.r_m,
            velocity_m_s: b.v_m_s,
            attitude_xyzw: s.attitude_xyzw,
            spin_rad_s: spin,
            angular_momentum_nms: s.angular_nms,
            wheel_body_nms: s.actuators.wheel_nms,
            wheel_available: self.model.craft.wheel.is_some()
                && !s.actuators.wheel_failed
                && s.actuators.energy_nj > 0,
            lost_jets: s.actuators.lost_jets,
            center_in_datum_m: self.compiled.dry_center.coords,
            inertia_kg_m2: o.inertia,
            battery_mj: s.actuators.energy_nj as f64 / 1e6,
            gimbal_rad: s.actuators.gimbal_rad,
            wings: loads
                .wings
                .iter()
                .zip(s.actuators.flaps_rad)
                .map(|(w, flap_rad)| WingState {
                    flap_rad,
                    angle_rad: w.angle_rad,
                    stall: w.stall,
                })
                .collect(),
            hinges_rad: s.actuators.flaps_rad[self.model.craft.wings.len()..]
                .iter()
                .zip(self.model.craft.hinges())
                .map(|(a, _)| *a)
                .collect(),
            mass_kg: b.mass_kg,
            fuel_mg: v.fuel_mg(),
            usable_fuel_kg: (v.mass_kg() - v.dry_kg).max(0.),
            connected: v.connected(),
            thrust_n: thrust,
            propulsion_body_n: prop.force_n,
            propulsion_body_nm: prop.torque_nm,
            altitude_m: altitude,
            vertical_m_s: vertical,
            surface_speed_m_s: surface.norm(),
            airspeed_m_s: airspeed,
            density_kg_m3: air.density_kg_m3,
            mach: if air.density_kg_m3 > 0. {
                airspeed / air.sound_m_s
            } else {
                0.
            },
            dynamic_pressure_pa: 0.5 * air.density_kg_m3 * airspeed.powi(2),
            aero_force_n: loads.load.force_n,
            aero_torque_nm: loads.load.torque_nm,
            aerodynamic_w: loads.power,
            exposed_cells: loads
                .readings
                .iter()
                .zip(&s.cells)
                .filter(|(r, _)| r.exposed)
                .map(|(_, c)| c.id)
                .collect(),
            cells: s.cells.clone(),
            contact_solver: s.near.is_some(),
            support: s.support,
            impact_limit_exceeded: s.impact_limit_exceeded,
            periapsis_m: peri - p.radius_m,
            apoapsis_m: apoapsis,
            specific_orbital_energy_j_kg: energy,
        })
    }
    /// Advance a held control. At the returned instant a new control can
    /// replace it. The complete request is atomic on any error.
    pub fn advance(&mut self, until_us: i64, input: &Control) -> Result<Vec<Event>, String> {
        let mut candidate = self.clone();
        let air = self.model.sky(&self.compiled)?;
        let g = self.model.gravity();
        let mut journal = Journal::new(0);
        candidate.evolve(
            until_us,
            input,
            Providers {
                gravity: &g,
                air: &air,
            },
            &mut journal,
        )?;
        candidate.validate()?;
        *self = candidate;
        Ok(journal.events)
    }
    pub fn advance_in(
        &mut self,
        until_us: i64,
        input: &Control,
        env: Providers<'_>,
    ) -> Result<Vec<Event>, String> {
        let mut candidate = self.clone();
        let mut journal = Journal::new(0);
        candidate.evolve(until_us, input, env, &mut journal)?;
        candidate.validate()?;
        *self = candidate;
        Ok(journal.events)
    }

    fn evolve(
        &mut self,
        target: i64,
        input: &Control,
        env: Providers<'_>,
        journal: &mut Journal,
    ) -> Result<(), String> {
        if target < self.now()
            || target
                .checked_sub(self.model.epoch_us)
                .is_none_or(|t| t > HORIZON_US)
        {
            return Err("surface horizon outside supported time".into());
        }
        input.validate(&self.model.craft)?;
        self.run.command(input, &mut journal.events)?;
        let clock = Clock::new(self.model.epoch_us, self.model.cadence_hz)?;
        while self.now() < target {
            let from = self.now();
            let micros = (from - self.model.epoch_us) as u64;
            let tick = ((micros + 1) * self.model.cadence_hz as u64).div_ceil(1_000_000);
            let edge = clock.boundary(tick)?;
            let limit = self.run.vehicle.next_boundary(target.min(edge));
            let cfg = &self.compiled;
            let m = &self.model;
            self.run.guard(m, cfg, limit, &mut journal.events)?;
            let mut o = self.run.orientation(m, cfg)?;
            let body = self.run.vehicle.state()?;
            if matches!(input.steering, Steering::Horizon(_))
                && let Some(up) = cfg.ground.up(body.r_m, micros as f64 * 1e-6)
            {
                // Pointing by the horizon only needs the zenith.
                o.position_m = up;
            }
            let mut dt = (limit - from).min(cfg.thermal_step_us);
            let spin = o.omega_body.norm();
            if spin > 0. {
                dt = dt.min((50000. / spin) as i64);
            }
            if self.run.near.is_some() {
                let speed = (body.v_m_s - m.planet.omega_rad_s.cross(&body.r_m)).norm()
                    + (o.attitude * o.omega_body - m.planet.omega_rad_s).norm() * cfg.hull_radius_m;
                dt = dt.min(1000).min((50000. / speed) as i64);
            }
            for (c, k) in self.run.cells.iter().zip(&m.craft.cells) {
                let rate = 4. * SIGMA * k.radiating_m2 * c.skin_k.powi(3) / k.skin_j_k;
                dt = dt.min((100000. / rate) as i64);
            }
            let a = &self.run.actuators;
            if let Some(w) = m.craft.wheel
                && a.energy_nj > 0
                && !a.wheel_failed
                && input.steering != Steering::Free
            {
                dt = dt.min(a.energy_nj.div_ceil(w.power_mw) as i64);
            }
            let g = a.gimbal_rad;
            let t = input.gimbal_rad;
            let distance = (g[0] - t[0]).hypot(g[1] - t[1]);
            if distance > 0. && m.craft.gimbal_rate_rad_s > 0. {
                dt = dt.min((distance * 1e6 / m.craft.gimbal_rate_rad_s).ceil() as i64);
            }
            // End a step where a flap arrives, so its motion stays smooth inside.
            if !a.flaps_failed {
                for (w, from) in m.craft.wings.iter().zip(a.flaps_rad) {
                    let left = (w.target(input.stick) - from).abs();
                    if let Some(f) = w.flap
                        && left > 0.
                    {
                        dt = dt.min((left * 1e6 / f.rate_rad_s).ceil() as i64);
                    }
                }
                let angles = &a.flaps_rad[m.craft.wings.len()..];
                for (h, from) in m.craft.hinges().zip(angles) {
                    let left = (h.target(input.stick) - from).abs();
                    if left > 0. {
                        dt = dt.min((left * 1e6 / h.rate_rad_s).ceil() as i64);
                    }
                }
            }
            if dt < 1 {
                return Err("solver stiffness or contact speed exceeds microsecond budget".into());
            }
            let b = Batch {
                model: m,
                cfg,
                initial: &self.run,
                forcing: env,
                control: input,
                orientation: o,
                start: body,
            };
            journal.charge()?;
            let mut trials = 1;
            let mut next = b.trial(from + dt)?;
            if next.crossing && dt > 1 {
                let (mut lo, mut hi) = (0, dt);
                while hi - lo > 1 {
                    let mid = lo + (hi - lo) / 2;
                    journal.charge()?;
                    trials += 1;
                    let probe = b.trial(from + mid)?;
                    if probe.crossing {
                        next = probe;
                        hi = mid;
                    } else {
                        lo = mid;
                    }
                }
            }
            let orientation = b.orientation;
            let hit = if let Some(near) = self.run.near.as_mut() {
                self.run.maximum.contact_steps += 1;
                near.resolve(m, cfg, &body, &orientation, &mut next)?
            } else {
                self.run.maximum.smooth_steps += 1;
                None
            };
            self.run.maximum.trial_steps += trials;
            self.run.arrive(m, cfg, next, hit, &mut journal.events)?;
            if journal.events.len() > MAX_EVENTS {
                return Err("surface event budget".into());
            }
            if journal.every > 0 && edge == self.now() && tick.is_multiple_of(journal.every.into())
            {
                if journal.trace.len() >= MAX_TRACE {
                    return Err("surface trace budget".into());
                }
                journal.trace.push(self.sample_in(env)?);
            }
        }
        Ok(())
    }
}

impl Run {
    fn command(&mut self, u: &Control, events: &mut Vec<Event>) -> Result<(), String> {
        let available = self.vehicle.connected() && self.vehicle.fuel_mg() > 0;
        let main = if available { u.throttle_ppm } else { 0 };
        let mut jets = u.jets_ppm;
        for (i, j) in jets.iter_mut().enumerate() {
            if !available || self.actuators.lost_jets & (1 << i) != 0 {
                *j = 0;
            }
        }
        let throttle = main + jets.iter().sum::<u32>();
        let before = self.throttle_ppm + self.jets_ppm.iter().sum::<u32>();
        if self.throttle_ppm != main || self.jets_ppm != jets {
            let axis = rotation(self.attitude_xyzw)? * Vec3::x();
            // Use one guarded feed for all outlets. The solver distributes
            // the exact delivered mass at the corresponding application points.
            let power = (throttle > 0).then_some(Power {
                axis,
                throttle_ppm: throttle,
            });
            if !self.vehicle.set_manual(power)? {
                return Err("ineligible propulsion".into());
            }
            if before == 0 && throttle > 0 {
                self.event(Effect::Ignition, events);
            }
            if before > 0 && throttle == 0 {
                self.event(Effect::Cutoff, events);
            }
            self.throttle_ppm = main;
            self.jets_ppm = jets;
        }
        Ok(())
    }

    fn arrive(
        &mut self,
        m: &Model,
        cfg: &Compiled,
        step: ResultStep,
        hit: Option<crate::Impact>,
        events: &mut Vec<Event>,
    ) -> Result<(), String> {
        let fuel_before = self.vehicle.fuel_mg();
        self.vehicle.arrive_solved(
            step.until,
            Body {
                mass_kg: step.after_fuel_kg,
                ..step.body
            },
            &mut vec![],
        )?;
        let mut lost = false;
        for (a, b) in self.cells.iter().zip(&step.cells) {
            lost |= a.coating_kg > b.coating_kg;
        }
        if lost {
            // Reconcile against the remaining stock rather than rounding
            // one subtraction per frame, even below one dry-mass ULP.
            let dry = cfg.dry_kg + step.cells.iter().map(|k| k.coating_kg).sum::<f64>();
            let amount = self.vehicle.dry_kg - dry;
            if amount > 0. {
                self.vehicle.shed_dry(amount)?;
            }
        }
        self.attitude_xyzw = step.attitude_xyzw;
        self.angular_nms = step.momentum;
        self.flux.add(&step.flux);
        if fuel_before > 0 && self.vehicle.fuel_mg() == 0 {
            self.event(Effect::FuelExhausted, events);
            self.throttle_ppm = 0;
            self.jets_ppm.fill(0);
        }
        if self.actuators.energy_nj > 0 && step.actuators.energy_nj == 0 {
            self.event(Effect::BatteryExhausted, events);
        }
        if self.actuators.saturated != step.actuators.saturated {
            self.event(
                if step.actuators.saturated {
                    Effect::WheelLimited
                } else {
                    Effect::WheelRecovered
                },
                events,
            );
        }
        self.actuators = step.actuators;
        let prior = std::mem::replace(&mut self.cells, step.cells);
        let mut actions = Vec::new();
        for (i, k) in m.craft.cells.iter().enumerate() {
            let c = &mut self.cells[i];
            if let Some(f) = k.coating
                && prior[i].coating_kg > 0.
            {
                if !c.ablation_started
                    && (c.skin_k >= f.activation_k || c.coating_kg < prior[i].coating_kg)
                {
                    c.ablation_started = true;
                    events.push(Event {
                        at_us: step.until,
                        effect: Effect::AblationBegan { cell: c.id },
                    });
                }
                if c.coating_kg == 0. {
                    events.push(Event {
                        at_us: step.until,
                        effect: Effect::CoatingExhausted { cell: c.id },
                    });
                }
            }
            if !c.failed && (c.skin_k >= k.skin_limit_k || c.core_k >= k.core_limit_k) {
                c.failed = true;
                actions.push(Effect::ThermalLimit {
                    cell: c.id,
                    member: k.member,
                    skin_k: c.skin_k,
                    core_k: c.core_k,
                    effect: k.failure,
                });
            }
        }
        if let Some(h) = hit {
            if self.support.is_none() {
                self.event(Effect::Touch(h), events);
            }
            if !self.impact_limit_exceeded && h.impulse_ns >= m.craft.impact_limit_ns {
                actions.push(Effect::ImpactLimit {
                    impulse_ns: h.impulse_ns,
                });
                self.impact_limit_exceeded = true;
            }
            self.maximum.impulse_ns = self.maximum.impulse_ns.max(h.impulse_ns);
            self.maximum.penetration_m = self.maximum.penetration_m.max(h.penetration_m);
        } else if self.support.is_some() {
            self.event(Effect::Separation, events);
        }
        self.support = hit;
        let mut feed_loss = false;
        for effect in actions {
            let failure = match &effect {
                Effect::ThermalLimit { effect, .. } => *effect,
                Effect::ImpactLimit { .. } => Failure::IsolateActuators,
                _ => return Err("unknown material consequence".into()),
            };
            if let Failure::DisconnectJet(i) = failure {
                self.actuators.lost_jets |= 1 << i;
            }
            if matches!(failure, Failure::DisconnectFeed | Failure::IsolateActuators) {
                feed_loss = true;
            }
            if matches!(failure, Failure::LoseWheel | Failure::IsolateActuators) {
                self.actuators.wheel_failed = true;
            }
            if failure == Failure::IsolateActuators {
                self.actuators.flaps_failed = true;
            }
            self.event(effect, events);
        }
        if feed_loss && self.vehicle.connected() {
            self.vehicle.set_feed(false, &mut vec![])?;
        }
        if feed_loss || self.actuators.lost_jets != 0 {
            self.command(
                &Control {
                    throttle_ppm: self.throttle_ppm,
                    jets_ppm: self.jets_ppm,
                    ..Default::default()
                },
                events,
            )?;
        }
        let o = self.orientation(m, cfg)?;
        let elapsed = (self.now() - m.epoch_us) as f64 * 1e-6;
        let height = cfg.ground.altitude(&m.planet, step.body.r_m, elapsed);
        let max = &mut self.maximum;
        max.spin_rad_s = max.spin_rad_s.max(o.omega_body.norm());
        max.altitude_m = max.altitude_m.max(height);
        max.dynamic_pressure_pa = max.dynamic_pressure_pa.max(step.peak_pressure);
        max.aerodynamic_w = max.aerodynamic_w.max(step.peak_heat);
        for c in &self.cells {
            max.skin_k = max.skin_k.max(c.skin_k);
            max.core_k = max.core_k.max(c.core_k);
        }
        Ok(())
    }
}
