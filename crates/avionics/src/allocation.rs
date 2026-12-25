//! Physical actuator limits expressed as linear inequalities and Lorentz
//! cones. All optimization variables are dimensionless fractions.
use crate::{
    Config, Decision, Diagnostics, Observation, Request, Wrench,
    conic::{Problem, Variable},
};
use gravity_aero::{Control, Jet, Steering, Wheel, gimbal_at, thrust_axis};
use gravity_spatial::{Rotation, Vec3};

struct Main {
    spatial: bool,
    limit_rad: f64,
    slew_rad: f64,
    start: [f64; 2],
}

impl Main {
    fn add(&self, vars: &mut Vec<Variable>, cfg: &Config, arm: Vec3) {
        let thrust = cfg.flow_mg_s as f64 * 1e-6 * cfg.exhaust_m_s;
        let output = |axis: Vec3| {
            let force_n = axis * thrust;
            Wrench {
                force_n,
                torque_nm: arm.cross(&force_n),
            }
        };
        if self.spatial {
            for axis in [Vec3::x(), Vec3::y(), Vec3::z()] {
                vars.push(Variable {
                    output: output(axis),
                    linear: 0.,
                    quadratic: 0.,
                });
            }
            vars.push(Variable {
                output: Wrench::default(),
                linear: cfg.tuning.flow_cost,
                quadratic: 0.,
            });
        } else {
            vars.push(Variable {
                output: output(thrust_axis(self.start)),
                linear: cfg.tuning.flow_cost,
                quadratic: 0.,
            });
        }
    }
    fn constrain(&self, problem: &mut Problem, feed: &mut [f64]) {
        if !self.spatial {
            feed[0] = 1.;
            problem.bound(0, 0., 1.);
            return;
        }
        // A nonnegative motor-flow variable covers the norm of the three
        // normalized force components. Positive flow cost favors a tight lift.
        feed[3] = 1.;
        let cone = [3, 0, 1, 2].map(|i| {
            let mut r = problem.row();
            r[i] = 1.;
            r
        });
        problem.cone(cone.into());
        let q = Rotation::from_scaled_axis(Vec3::new(0., -self.start[0], self.start[1]));
        // The mean direction can slew at most half the available total
        // angle if the motor moves at the rate limit for the entire sample.
        let zones = [
            (Rotation::identity(), self.limit_rad),
            (q, (0.5 * self.slew_rad).min(1.55)),
        ];
        for (frame, theta) in zones {
            let rows = [
                theta.sin() * Vec3::x(),
                theta.cos() * Vec3::y(),
                theta.cos() * Vec3::z(),
            ]
            .map(|axis| {
                let mut row = problem.row();
                row[..3].copy_from_slice((frame * axis).as_slice());
                row
            });
            problem.cone(rows.into());
        }
    }
    fn issue(&self, x: &[f64], control: &mut Control) -> Result<(), String> {
        if !self.spatial {
            control.throttle_ppm = (x[0].clamp(0., 1.) * 1e6).round() as u32;
            return Ok(());
        }
        let v = Vec3::new(x[0], x[1], x[2]);
        control.throttle_ppm = (v.norm().min(1.) * 1e6).round() as u32;
        if control.throttle_ppm == 0 {
            return Ok(());
        }
        let lateral = v.y.hypot(v.z);
        let angle = lateral.atan2(v.x);
        let mean = if lateral <= 1e-15 {
            [0.; 2]
        } else {
            [v.z * angle / lateral, v.y * angle / lateral]
        };
        let delta = [mean[0] - self.start[0], mean[1] - self.start[1]];
        let length = delta[0].hypot(delta[1]);
        if !length.is_finite() {
            return Err("nonfinite optimized gimbal".into());
        }
        // Invert the time average of a linear slew followed by a hold.
        let fraction = (2. * length / self.slew_rad).min(1.);
        let distance = self.slew_rad * fraction / (1. + (1. - fraction).sqrt());
        let ratio = if length > 0. { distance / length } else { 0. };
        let mut end = [
            self.start[0] + delta[0] * ratio,
            self.start[1] + delta[1] * ratio,
        ];
        let norm = end[0].hypot(end[1]);
        if norm > self.limit_rad * (1. - 1e-13) {
            let scale = self.limit_rad * (1. - 1e-13) / norm;
            end = [end[0] * scale, end[1] * scale];
        }
        control.gimbal_rad = end;
        Ok(())
    }
}

struct Wheels {
    index: usize,
    hardware: Wheel,
    torque_nm: f64,
    power_w: f64,
}
impl Wheels {
    fn add(&self, vars: &mut Vec<Variable>, cfg: &Config, o: &Observation) {
        for (i, axis) in [Vec3::x(), Vec3::y(), Vec3::z()].into_iter().enumerate() {
            let preferred =
                (o.rotor_body_nms[i] * cfg.tuning.unload_per_s / self.torque_nm).clamp(-1., 1.);
            vars.push(Variable {
                output: Wrench {
                    force_n: Vec3::zeros(),
                    torque_nm: axis * self.torque_nm,
                },
                linear: -preferred * cfg.tuning.wheel_cost,
                quadratic: cfg.tuning.wheel_cost,
            });
        }
    }
    fn constrain(&self, p: &mut Problem, o: &Observation, dt: f64) {
        let h = self.hardware.momentum_nms;
        let impulse = dt * self.torque_nm;
        for i in 0..3 {
            let lo = ((o.rotor_body_nms[i] - h) / impulse).clamp(-1., 0.);
            let hi = ((o.rotor_body_nms[i] + h) / impulse).clamp(0., 1.);
            p.bound(self.index + i, lo, hi);
        }
        // The motor power bound includes rotor acceleration. Replacing
        // |u|² by |u| is conservative on each normalized channel. The
        // eight signs describe the resulting weighted L1 limit exactly.
        let relative = o.rate_body_rad_s - o.rotor_body_nms / self.hardware.rotor_inertia_kg_m2;
        let accel = impulse / self.hardware.rotor_inertia_kg_m2;
        let weights =
            relative.map(|rate| (rate.abs() + accel) * self.torque_nm / (0.78 * self.power_w));
        if weights.sum() > 1. {
            for mask in 0..8 {
                let mut row = p.row();
                for i in 0..3 {
                    row[self.index + i] = if mask & (1 << i) == 0 {
                        weights[i]
                    } else {
                        -weights[i]
                    };
                }
                p.limit(row, 1.);
            }
        }
    }
}

fn mean_direction(start: [f64; 2], end: [f64; 2], rad_s: f64, dt: f64) -> Vec3 {
    let last = gimbal_at(start, end, rad_s, dt);
    let length = (last[0] - start[0]).hypot(last[1] - start[1]);
    if length == 0. {
        return thrust_axis(start);
    }
    let duty = (length / (dt * rad_s)).min(1.);
    let mid = [0.5 * (last[0] + start[0]), 0.5 * (last[1] + start[1])];
    // Simpson average over the moving portion, exact constant remainder.
    let moving = (thrust_axis(start) + thrust_axis(mid) * 4. + thrust_axis(last)) / 6.;
    moving * duty + thrust_axis(last) * (1. - duty)
}

fn integer_budget(u: &mut Control, cap: u32) -> u32 {
    let total = u.throttle_ppm + u.jets_ppm.iter().sum::<u32>();
    let mut excess = total.saturating_sub(cap);
    if excess > 0 {
        // At most one half-quantum per rounded channel in a feasible
        // continuous solution. Remove from the largest channel first.
        let mut levels = [0_u32; gravity_aero::JET_SLOTS + 1];
        levels[0] = u.throttle_ppm;
        levels[1..].copy_from_slice(&u.jets_ppm);
        while excess > 0 {
            let Some(level) = levels.iter_mut().max() else {
                break;
            };
            let debit = (*level).min(excess);
            if debit == 0 {
                break;
            }
            *level -= debit;
            excess -= debit;
        }
        u.throttle_ppm = levels[0];
        u.jets_ppm.copy_from_slice(&levels[1..]);
    }
    u.throttle_ppm + u.jets_ppm.iter().sum::<u32>()
}

pub(super) fn allocate(
    cfg: &Config,
    o: &Observation,
    r: &Request,
    demand: Wrench,
    until: i64,
    error_rad: Option<f64>,
) -> Result<Decision, String> {
    let dt = (until - o.at_us) as f64 * 1e-6;
    let available_kg = (o.fuel_kg - r.reserve_mg as f64 * 1e-6).max(0.);
    let max_flow = cfg.flow_mg_s as f64 * 1e-6;
    let cap = if o.connected {
        (available_kg / (max_flow * dt) * 1e6)
            .clamp(0., 1e6)
            .floor() as u32
    } else {
        0
    };
    let shift = cfg.reference_center_m - o.center_in_datum_m;
    let arm = cfg.main_offset_m + shift;
    let mut vars = vec![];
    let main = (r.routes.main && cap > 0).then_some(Main {
        spatial: cfg.gimbal_limit_rad >= 1e-7 && cfg.gimbal_rate_rad_s * dt >= 1e-7,
        limit_rad: cfg.gimbal_limit_rad,
        slew_rad: cfg.gimbal_rate_rad_s * dt,
        start: o.gimbal_rad,
    });
    if let Some(m) = &main {
        m.add(&mut vars, cfg, arm);
    }
    let mut jets = Vec::<(usize, &Jet)>::new();
    if r.routes.jets && cap > 0 {
        for j in &cfg.jets {
            if o.missing_jets & (1 << j.slot) != 0 {
                continue;
            }
            let f = j.full_wrench(cfg.flow_mg_s)?;
            jets.push((vars.len(), j));
            let load = Wrench {
                force_n: f.force_n,
                torque_nm: f.torque_nm + shift.cross(&f.force_n),
            };
            vars.push(Variable {
                output: load,
                linear: cfg.tuning.flow_cost * j.flow_limit_ppm as f64 * 1e-6,
                quadratic: 0.,
            });
        }
    }
    let wheels = cfg
        .wheel
        .filter(|_| r.routes.wheel && o.wheel_available && o.battery_mj > 0.)
        .map(|w| {
            let power_mw = (o.battery_mj / dt).min(w.power_mw as f64);
            Wheels {
                index: vars.len(),
                hardware: w,
                torque_nm: w.torque_nm * power_mw / w.power_mw as f64,
                power_w: power_mw * 1e-3,
            }
        });
    if let Some(w) = &wheels {
        w.add(&mut vars, cfg, o);
    }
    let mut control = Control {
        gimbal_rad: o.gimbal_rad,
        ..Default::default()
    };
    let mut motor = Vec3::zeros();
    let quiet = demand == Wrench::default()
        && (cfg.tuning.unload_per_s == 0. || o.rotor_body_nms == Vec3::zeros());
    let solver = if quiet {
        Diagnostics {
            status: "Idle".into(),
            ..Default::default()
        }
    } else {
        let mut problem = Problem::new(vars);
        let mut feed = problem.row();
        if let Some(m) = &main {
            m.constrain(&mut problem, &mut feed);
        }
        for &(i, j) in &jets {
            problem.bound(i, 0., 1.);
            feed[i] = j.flow_limit_ppm as f64 * 1e-6;
        }
        if main.is_some() || !jets.is_empty() {
            problem.limit(feed, cap as f64 * 1e-6);
        }
        if let Some(w) = &wheels {
            w.constrain(&mut problem, o, dt);
        }
        let (solution, diagnostics) = problem.solve(&cfg.tuning, demand)?;
        if let Some(m) = &main {
            m.issue(&solution, &mut control)?;
        }
        for &(i, j) in &jets {
            control.jets_ppm[j.slot as usize] =
                (solution[i].clamp(0., 1.) * j.flow_limit_ppm as f64).round() as u32;
        }
        if let Some(w) = &wheels {
            let u =
                Vec3::from_column_slice(&solution[w.index..w.index + 3]).map(|v| v.clamp(-1., 1.));
            if u.amax() > 1e-9 {
                control.steering = Steering::Manual(u);
                motor = u * w.torque_nm;
            }
        }
        diagnostics
    };
    let flow = integer_budget(&mut control, cap);
    if flow > cap {
        return Err("quantized feed exceeds budget".into());
    }
    let mut expected = Wrench {
        torque_nm: motor,
        ..Default::default()
    };
    let axis = mean_direction(o.gimbal_rad, control.gimbal_rad, cfg.gimbal_rate_rad_s, dt);
    expected.add(
        axis * (control.throttle_ppm as f64 * 1e-6 * max_flow * cfg.exhaust_m_s),
        arm,
    );
    for (_, j) in jets {
        let force =
            j.axis * (control.jets_ppm[j.slot as usize] as f64 * 1e-6 * max_flow * j.exhaust_m_s);
        expected.add(force, j.offset_m + shift);
    }
    let residual = Wrench {
        force_n: demand.force_n - expected.force_n,
        torque_nm: demand.torque_nm - expected.torque_nm,
    };
    Ok(Decision {
        at_us: o.at_us,
        until_us: until,
        control,
        demand,
        expected,
        residual,
        weighted_error: residual.weighted(&cfg.tuning).norm(),
        error_rad,
        flow_ppm: flow,
        feed_limit_ppm: cap,
        wheel_torque_nm: motor,
        solver,
    })
}
