//! Bounded single-pass and velocity-match guidance. The target is a *measured* coasting track.
//! Lambert seeds the solution. Finite thrust, mass flow and reserve checks are
//! evaluated through the same forecast vehicle used by a human planning a burn.
use crate::{Cut, Decision, Job, Work};
use gravity_authority::{Actor, Op, Order};
use gravity_dynamics::{
    Body,
    attractor::{Approach, Attractor, Limit, Round, approach},
    basis,
};
use gravity_fleet::{Action, Contact, Observation, flight_slot};
use gravity_flight::{Burn, Plan, Power, identifier};
use gravity_forecast::{
    Cache, Limits, Source, Stage,
    flight::{Edit, Flight, Reading},
};
use gravity_runtime::Id;
use gravity_spatial::Vec3;
use nalgebra::{SMatrix, SVector};
use ricemath_orbit::{Direction, lambert};
use serde::{Deserialize, Serialize};
use std::sync::Arc;

/// Context is supplied by the projection adapter. No agent-only subjects,
/// leases, or authority queries are created by these helpers.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Context {
    pub actor: Actor,
    pub generation: Id,
    pub rules: String,
    pub content: String,
}
impl Context {
    pub fn cut(&self, view: &Observation) -> Result<Cut, String> {
        view.ship.validate()?;
        if self.actor == 0 || view.contacts.len() > 64 {
            return Err("observation bounds".into());
        }
        Cut::new(
            Source {
                scope: self.actor.to_string(),
                generation: self.generation,
                subject: Id(view.subject),
                owner_epoch: Id(view.epoch),
                config: Id(view.ship.config),
                revision: Id(view.ship.revision),
                rules: self.rules.clone(),
                content: self.content.clone(),
                at_us: view.ship.now(),
                valid_until_us: view.valid_until,
            },
            view,
        )
    }
}
/// Ordinary typed order, with exactly the recipient's epoch, lease and config.
/// Session binding, expiry, authority lead time and ignition checks remain live.
pub fn order(
    view: &Observation,
    id: &str,
    lease: &str,
    op: Op<Action>,
) -> Result<Order<Action>, String> {
    if !identifier(id) || lease.len() > 64 || (matches!(op, Op::Claim) && !lease.is_empty()) {
        return Err("invalid command".into());
    }
    Ok(Order {
        id: id.into(),
        slot: flight_slot(view.subject),
        epoch: view.epoch,
        config: view.ship.config,
        lease: lease.into(),
        expires_us: view.valid_until,
        op,
    })
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Rendezvous {
    pub handle: Id,
    /// Offset in the measured target's instantaneous radial/transverse/normal
    /// frame, including the frame's rotational velocity at arrival.
    pub offset_rtn_m: Vec3,
    pub lead_us: i64,
    pub transfer_us: i64,
    pub pulse_us: i64,
    pub reserve_mg: u64,
    pub exclusion_m: f64,
    pub corrections: u8,
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Solution {
    pub plan: Plan,
    pub arrival_us: i64,
    pub goal_m: Vec3,
    pub goal_m_s: Vec3,
    pub predicted_m: Vec3,
    pub predicted_m_s: Vec3,
    pub spent_mg: u64,
    pub position_error_m: f64,
    pub velocity_error_m_s: f64,
}
impl Solution {
    pub fn action(&self, view: &Observation) -> Action {
        Action::Arm {
            frame: view.ship.frame.clone(),
            engine: view.ship.engine.id.clone(),
            plan: self.plan.clone(),
        }
    }
}
type Throttles = SVector<f64, 6>;
fn coast_goal(
    target: &Contact,
    primary: &dyn Attractor,
    from_us: i64,
    dt: f64,
    offset: Vec3,
) -> Result<Body, String> {
    let seen = Body {
        r_m: target.r_m,
        v_m_s: target.v_m_s,
        mass_kg: 1.,
    };
    let mut s = primary.coast(from_us, seen, dt)?;
    let frame = basis(&s, primary.mu_m3_s2()).ok_or("target frame singular")?;
    let arm = offset.x * frame.radial + offset.y * frame.transverse + offset.z * frame.normal;
    let omega = s.r_m.cross(&s.v_m_s) / s.r_m.norm_squared();
    s.r_m += arm;
    s.v_m_s += omega.cross(&arm);
    Ok(s)
}
fn pulse(dv: Vec3, kg: f64, flow: f64, duration: f64, ve: f64) -> Result<(Vec3, f64), String> {
    let used = -kg * (-dv.norm() / ve).exp_m1();
    let magnitude = used / (flow * duration);
    if !(0.0..=1.).contains(&magnitude) {
        return Err("finite thrust limit".into());
    }
    Ok((
        dv.try_normalize(1e-12).unwrap_or_else(Vec3::zeros) * magnitude,
        kg - used,
    ))
}

struct Trial<'a> {
    view: &'a Observation,
    job: &'a Job,
    intent: &'a Rendezvous,
    begin: i64,
    end: i64,
    goal: Body,
    initial: Flight,
    match_velocity: bool,
    primary: &'a dyn Attractor,
    /// Not a point mass, so clearance has to follow the path.
    shaped: bool,
}
/// Steps allowed for following one coast past the primary.
const FOLLOW: usize = 2_000;
impl Rendezvous {
    pub fn solve(&self, job: &Job, context: &Context, view: &Observation) -> Decision<Solution> {
        self.calculate(job, context, view, true, None)
    }
    /// [`solve`](Self::solve) around an attractor that is not a point mass. Paths stay
    /// outside `exclusion_m` and off the ground until the end of the maneuver and for
    /// one more transfer time.
    pub fn solve_in(
        &self,
        job: &Job,
        context: &Context,
        view: &Observation,
        primary: Arc<dyn Attractor>,
    ) -> Decision<Solution> {
        self.calculate(job, context, view, true, Some(primary))
    }
    /// Aim for a measured waypoint with one finite correction. The returned
    /// velocity residual is the relative speed at passage and is not minimized.
    pub fn flyby(&self, job: &Job, context: &Context, view: &Observation) -> Decision<Solution> {
        self.calculate(job, context, view, false, None)
    }
    fn calculate(
        &self,
        job: &Job,
        context: &Context,
        view: &Observation,
        match_velocity: bool,
        around: Option<Arc<dyn Attractor>>,
    ) -> Decision<Solution> {
        job.evaluate(|work| {
            if context.cut(view)? != job.cut {
                return Err("stale observation".into());
            }
            if view.ship.scheduled() || view.ship.burning() || !view.ship.connected() {
                return Ok(None);
            }
            if !(300_000..=60_000_000).contains(&self.lead_us)
                || !(100_000..=30_000_000).contains(&self.pulse_us)
                || !(1_000_000..=1_800_000_000).contains(&self.transfer_us)
                || self.transfer_us <= 2 * self.pulse_us
                || self.corrections > 6
                || !(1.0..=1e12).contains(&self.exclusion_m)
                || !(0.0..=1e7).contains(&self.offset_rtn_m.norm())
                || self.reserve_mg > view.ship.fuel_mg()
            {
                return Err("invalid maneuver window or reserve".into());
            }
            work.charge(view.contacts.len() as u32)?;
            let Some(target) = view.contacts.iter().find(|c| c.handle == self.handle.0) else {
                return Ok(None);
            };
            work.charge(256)?;
            let begin = job
                .decision_us
                .checked_add(self.lead_us)
                .ok_or("maneuver time overflow")?;
            let end = begin
                .checked_add(self.transfer_us)
                .ok_or("maneuver time overflow")?;
            let elapsed = end
                .checked_sub(view.ship.now())
                .filter(|d| *d <= 3_600_000_000)
                .ok_or("maneuver horizon")?;
            let round = Round {
                mu_m3_s2: view.ship.mu_m3_s2,
                radius_m: 0.,
                omega_rad_s: Vec3::zeros(),
            };
            let mut forecast = Flight::new(view.ship.clone(), None)?;
            if let Some(primary) = &around {
                forecast = forecast.around(primary.clone())?;
            }
            let primary = around.as_deref().unwrap_or(&round);
            let now = view.ship.now();
            let goal = coast_goal(
                target,
                primary,
                now,
                elapsed as f64 / 1e6,
                self.offset_rtn_m,
            )?;
            let trial = Trial {
                view,
                job,
                intent: self,
                begin,
                end,
                goal,
                initial: forecast,
                match_velocity,
                primary,
                shaped: around.is_some(),
            };
            let mut x = trial.seed(target)?;
            let mut remaining = self.corrections;
            loop {
                let (residual, result) = trial.simulate(x, work)?;
                if result.position_error_m <= 0.05
                    && (!match_velocity || result.velocity_error_m_s <= 0.002)
                {
                    return Ok(Some(result));
                }
                if remaining == 0 {
                    return Err("maneuver did not converge".into());
                }
                remaining -= 1;
                // Differential correction in three or six throttle components. Finite
                // differences sample the real, quantized command on a private cut.
                let mut jac = SMatrix::<f64, 6, 6>::identity();
                for axis in 0..if match_velocity { 6 } else { 3 } {
                    let mut trial_x = x;
                    let delta = if x[axis] < 0. { 1e-4 } else { -1e-4 };
                    trial_x[axis] += delta;
                    let (sample, _) = trial.simulate(trial_x, work)?;
                    jac.set_column(axis, &((sample - residual) / delta));
                }
                work.charge(16)?;
                x -= jac
                    .lu()
                    .solve(&residual)
                    .ok_or("singular maneuver correction")?;
            }
        })
    }
}
impl Trial<'_> {
    fn seed(&self, target: &Contact) -> Result<Throttles, String> {
        let s = self.view.ship.state()?;
        let mu = self.view.ship.mu_m3_s2;
        let midpoint = (self.intent.pulse_us as f64) / 2e6;
        let first = (self.begin - self.view.ship.now()) as f64 / 1e6 + midpoint;
        let last = (self.end - self.view.ship.now()) as f64 / 1e6
            - if self.match_velocity { midpoint } else { 0. };
        let now = self.view.ship.now();
        let leave = self.primary.coast(now, s, first)?;
        let goal = coast_goal(target, self.primary, now, last, self.intent.offset_rtn_m)?;
        let direction = if s.r_m.cross(&s.v_m_s).z < 0. {
            Direction::Retrograde
        } else {
            Direction::Prograde
        };
        let approx = lambert(
            leave.r_m.into(),
            goal.r_m.into(),
            last - first,
            mu,
            direction,
        )
        .map_err(|_| "no Lambert seed")?;
        let e = &self.view.ship.engine;
        let dv0 = Vec3::from(approx.v1) - leave.v_m_s;
        let dv1 = goal.v_m_s - Vec3::from(approx.v2);
        let (first, m) = pulse(
            dv0,
            s.mass_kg,
            e.flow_mg_s as f64 / 1e6,
            midpoint * 2.,
            e.exhaust_m_s,
        )?;
        if !self.match_velocity {
            return Ok(Throttles::new(first.x, first.y, first.z, 0., 0., 0.));
        }
        let (second, _) = pulse(
            dv1,
            m,
            e.flow_mg_s as f64 / 1e6,
            midpoint * 2.,
            e.exhaust_m_s,
        )?;
        Ok(Throttles::new(
            first.x, first.y, first.z, second.x, second.y, second.z,
        ))
    }
    fn plan(&self, x: Throttles) -> Result<Plan, String> {
        let mut plan = Plan {
            id: format!("guidance-{}-{}", self.job.id.0, self.job.decision_us),
            legs: Default::default(),
        };
        for (i, start_us) in [self.begin, self.end - self.intent.pulse_us]
            .into_iter()
            .take(if self.match_velocity { 2 } else { 1 })
            .enumerate()
        {
            let value = x.fixed_rows::<3>(3 * i).into_owned();
            let ppm = (value.norm() * 1e6).round();
            if !(1.0..=1e6).contains(&ppm) {
                return Err("finite throttle range".into());
            }
            let mut axis = value.normalize();
            for component in axis.iter_mut() {
                if *component == 0. {
                    *component = 0.;
                }
            }
            plan.legs.push_back(Burn {
                id: format!("leg-{}", i + 1),
                start_us,
                duration_us: self.intent.pulse_us,
                reserve_mg: self.intent.reserve_mg,
                power: Power {
                    axis,
                    throttle_ppm: ppm as u32,
                },
            });
        }
        Ok(plan)
    }
    fn simulate(&self, x: Throttles, work: &mut Work) -> Result<(Throttles, Solution), String> {
        let plan = self.plan(x)?;
        let ship = &self.view.ship;
        let pulse = self.intent.pulse_us;
        let stages = [
            Stage {
                at_us: ship.now(),
                edit: Some(Edit::Schedule { plan: plan.clone() }),
            },
            Stage {
                at_us: self.begin,
                edit: None,
            },
            Stage {
                at_us: self.begin + pulse,
                edit: None,
            },
            Stage {
                at_us: self.end - pulse,
                edit: None,
            },
            Stage {
                at_us: self.end,
                edit: None,
            },
        ];
        // The two powered legs each require at most ceil(duration / 16667)
        // bounded Vehicle steps. Include coast boundaries, stages and a refresh.
        let mut units = plan.legs.len() as u32 * (pulse as u32).div_ceil(16_667) + 12;
        if self.shaped {
            // Charged by the minute, and at most once more per stage.
            units += ((self.end - ship.now()) / 60_000_000) as u32;
        }
        work.charge(units)?;
        let trace = Cache::default().run(
            &self.job.cut.source,
            &self.initial,
            &stages,
            Limits {
                work: units,
                cache_bytes: 0,
                ..Default::default()
            },
        )?;
        let mut finished = 0;
        for (row, stage) in trace.readings.iter().zip(1..) {
            if row
                .records
                .iter()
                .any(|r| matches!(r.state.as_str(), "SKIPPED" | "INTERRUPTED"))
            {
                return Err("unavailable propellant or feed".into());
            }
            if row.firing {
                self.pulse_clearance(row)?;
            } else {
                let until = stages
                    .get(stage)
                    .map_or(self.end + self.intent.transfer_us, |s: &Stage<Edit>| {
                        s.at_us
                    });
                self.coast_clearance(row, until, work)?;
            }
            finished += row.records.iter().filter(|r| r.state == "FINISHED").count();
        }
        let end = trace.readings.last().ok_or("missing maneuver outcome")?;
        if end.firing
            || end.planned
            || end.fuel_mg < self.intent.reserve_mg
            || finished != plan.legs.len()
        {
            return Err("incomplete maneuver".into());
        }
        let dr = end.position_m - self.goal.r_m;
        let dv = end.velocity_m_s - self.goal.v_m_s;
        let residual = if self.match_velocity {
            Throttles::new(dr.x, dr.y, dr.z, dv.x, dv.y, dv.z)
        } else {
            Throttles::new(dr.x, dr.y, dr.z, 0., 0., 0.)
        };
        Ok((
            residual,
            Solution {
                plan,
                arrival_us: self.end,
                goal_m: self.goal.r_m,
                goal_m_s: self.goal.v_m_s,
                predicted_m: end.position_m,
                predicted_m_s: end.velocity_m_s,
                spent_mg: end.spent_mg - ship.spent_mg(),
                position_error_m: dr.norm(),
                velocity_error_m_s: dv.norm(),
            },
        ))
    }
    fn pulse_clearance(&self, start: &Reading) -> Result<(), String> {
        let s = &self.view.ship;
        let dt = self.intent.pulse_us as f64 / 1e6;
        let max_accel = self.primary.strongest_m_s2(self.intent.exclusion_m)
            + s.engine.exhaust_m_s * (s.engine.flow_mg_s as f64 / 1e6) / s.dry_kg;
        if start.position_m.norm() - start.velocity_m_s.norm() * dt - 0.5 * max_accel * dt * dt
            <= self.intent.exclusion_m
        {
            return Err("uncertain powered clearance".into());
        }
        if self.shaped && self.intent.exclusion_m < self.primary.outer_radius_m() {
            let height = self
                .primary
                .ground(start.at_us, start.position_m)
                .altitude_m;
            let turning = self.primary.turn_rad_s() * self.primary.outer_radius_m();
            if height - (start.velocity_m_s.norm() + turning) * dt - 0.5 * max_accel * dt * dt <= 0.
            {
                return Err("uncertain powered clearance".into());
            }
        }
        Ok(())
    }
    fn coast_clearance(&self, row: &Reading, until_us: i64, work: &mut Work) -> Result<(), String> {
        let body = Body {
            r_m: row.position_m,
            v_m_s: row.velocity_m_s,
            mass_kg: row.mass_kg,
        };
        if self.shaped {
            let inside = self.intent.exclusion_m < self.primary.outer_radius_m();
            let limits = [
                Some(Limit::Radius(self.intent.exclusion_m)),
                inside.then_some(Limit::Ground(0.)),
            ];
            let seconds = (until_us - row.at_us) as f64 / 1e6;
            for limit in limits.into_iter().flatten() {
                let mut left = FOLLOW;
                let found = approach(self.primary, row.at_us, body, seconds, limit, &mut left)?;
                work.charge((FOLLOW - left) as u32)?;
                if found != Approach::Clear {
                    return Err("unsafe or indeterminate coast".into());
                }
            }
            return Ok(());
        }
        if basis(&body, self.view.ship.mu_m3_s2)
            .is_none_or(|b| b.periapsis_m <= self.intent.exclusion_m)
        {
            return Err("unsafe or indeterminate coast".into());
        }
        Ok(())
    }
}
