//! Optional finite-flight capability. No accounts, transport, origin story or storage.
//! Time advances through the caller's chronological boundaries. Passive queries never
//! modify the conic anchor, even when many observers sample it at different rates.
use gravity_dynamics::{
    Body, Thrust,
    attractor::{Attractor, Round, Since},
    coast, integrate,
};
use gravity_networks::{Demand, Link, Network, Port};
use gravity_runtime::Id;
use nalgebra::{Rotation3, Vector3};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeSet, VecDeque};

pub type Vector = Vector3<f64>;
pub const TANK: Id = Id(1);
pub const FEED: Id = Id(2);
pub const VALVE: Id = Id(3);
const DENOMINATOR: u128 = 1_000_000_000_000; // ppm × µs/s
const MAX_US: i64 = 604_800_000_000;
const STEP_US: i64 = 16_667;
// One call raises a counter at most twice for each of the 64 queued legs, plus the current burn.
const COUNTER_MARGIN: u64 = 1_024;
/// The least time between the starts of two burns a pilot schedules for one craft.
/// Each start and each end is an instant the whole world has to stop and compute, and an
/// event it has to record. So a short tick holds at most one start and two ends of a craft,
/// and a tick of a second at most four starts and five ends.
pub const START_GAP_US: i64 = 250_000;

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Engine {
    pub id: String,
    pub flow_mg_s: u64,
    pub exhaust_m_s: f64,
    pub capacity_mg: u64,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Power {
    /// Unit force vector in the vehicle's declared nonrotating frame.
    pub axis: Vector,
    pub throttle_ppm: u32,
}
impl Power {
    pub fn valid(&self) -> bool {
        (self.axis.norm_squared() - 1.).abs() <= 1e-9
            && (1..=1_000_000).contains(&self.throttle_ppm)
    }
}
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Burn {
    pub id: String,
    #[serde(with = "gravity_runtime::instant")]
    pub start_us: i64,
    #[serde(with = "gravity_runtime::instant")]
    pub duration_us: i64,
    pub reserve_mg: u64,
    pub power: Power,
}
impl Burn {
    pub fn end(&self) -> Option<i64> {
        self.start_us.checked_add(self.duration_us)
    }
}
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Plan {
    pub id: String,
    pub legs: VecDeque<Burn>,
}
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
struct Active {
    plan: String,
    burn: Burn,
    used_mg: u64,
}
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Record {
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    pub plan: String,
    pub burn: String,
    pub state: String,
    pub reason: String,
    pub spent_mg: u64,
    pub revision: u64,
}
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Vehicle {
    pub frame: String,
    pub engine: Engine,
    pub mu_m3_s2: f64,
    pub dry_kg: f64,
    pub cargo_mg: u64,
    pub revision: u64,
    pub config: u64,
    #[serde(with = "gravity_runtime::instant")]
    now: i64,
    #[serde(with = "gravity_runtime::instant")]
    anchor_us: i64,
    anchor: Body,
    circuit: Network,
    // Fraction already delivered and not yet posted as an entire milligram.
    residual: u64,
    spent_mg: u64,
    plans: VecDeque<Plan>,
    active: Option<Active>,
    manual: Option<Power>,
}

/// Who works out the motion of one interval.
#[derive(Clone, Copy)]
enum Way<'a> {
    Conic,
    Around(&'a dyn Attractor),
    Solved(Body),
}

pub fn identifier(s: &str) -> bool {
    (1..=64).contains(&s.len())
        && s.bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"_.-".contains(&c))
}
impl Vehicle {
    pub fn new(
        frame: &str,
        mu_m3_s2: f64,
        now: i64,
        body: Body,
        engine: Engine,
        fuel_mg: u64,
    ) -> Result<Self, String> {
        let mut circuit = Network::default();
        for (id, units) in [(TANK, fuel_mg), (FEED, 0)] {
            circuit.ports.insert(
                id,
                Port {
                    dimension: "mg".into(),
                    capacity: engine.capacity_mg,
                    units,
                },
            );
        }
        // One unit of rounding headroom accommodates a carried fraction from an earlier duty cycle.
        circuit.links.insert(
            VALVE,
            Link {
                from: TANK,
                to: FEED,
                per_sec: engine.flow_mg_s.saturating_mul(2).saturating_add(1_000_000),
                enabled: true,
                residual: 0,
            },
        );
        let v = Self {
            frame: frame.to_owned(),
            engine,
            mu_m3_s2,
            dry_kg: body.mass_kg - fuel_mg as f64 / 1e6,
            cargo_mg: 0,
            revision: 1,
            config: 1,
            now,
            anchor_us: now,
            anchor: body,
            circuit,
            residual: 0,
            spent_mg: 0,
            plans: Default::default(),
            active: None,
            manual: None,
        };
        v.validate()?;
        Ok(v)
    }
    pub fn now(&self) -> i64 {
        self.now
    }
    pub fn fuel_mg(&self) -> u64 {
        self.circuit.ports[&TANK].units
    }
    pub fn spent_mg(&self) -> u64 {
        self.spent_mg
    }
    pub fn connected(&self) -> bool {
        self.circuit.links[&VALVE].enabled
    }
    pub fn burning(&self) -> bool {
        self.active.is_some() || self.manual.is_some()
    }
    pub fn scheduled(&self) -> bool {
        self.active.is_some() || !self.plans.is_empty()
    }
    pub fn pending(&self) -> impl Iterator<Item = &Plan> {
        self.plans.iter()
    }
    pub fn active(&self) -> Option<(&str, &Burn, u64)> {
        self.active
            .as_ref()
            .map(|a| (a.plan.as_str(), &a.burn, a.used_mg))
    }
    pub fn mass_kg(&self) -> f64 {
        self.dry_kg
            + (self.cargo_mg as f64 + self.fuel_mg() as f64
                - self.residual as f64 / DENOMINATOR as f64)
                / 1e6
    }
    fn changed(&mut self) -> Result<(), String> {
        self.revision = self
            .revision
            .checked_add(1)
            .ok_or("trajectory revision exhausted")?;
        Ok(())
    }
    /// Run one command that can fail after it has changed something, such as a burn
    /// that ends once its propellant is posted. Close to a counter limit, an error
    /// restores the craft and the records. The copy is skipped everywhere else.
    fn restoring<T>(
        &mut self,
        records: &mut Vec<Record>,
        command: impl FnOnce(&mut Self, &mut Vec<Record>) -> Result<T, String>,
    ) -> Result<T, String> {
        let before = (self.revision.max(self.config) > u64::MAX - COUNTER_MARGIN)
            .then(|| (self.clone(), records.len()));
        let result = command(self, records);
        if let (Err(_), Some((craft, kept))) = (&result, before) {
            *self = craft;
            records.truncate(kept);
        }
        result
    }
    pub fn validate(&self) -> Result<(), String> {
        if !identifier(&self.frame)
            || !identifier(&self.engine.id)
            || !(1e-3..=1e12).contains(&self.dry_kg)
            || !(1.0..=1e27).contains(&self.mu_m3_s2)
            || !(1..=1_000_000_000_000).contains(&self.engine.flow_mg_s)
            || !(1.0..=1e7).contains(&self.engine.exhaust_m_s)
            || self.engine.capacity_mg > 1_000_000_000_000_000
            || self.cargo_mg > 1_000_000_000_000_000
            || self.residual as u128 >= DENOMINATOR
            || self.anchor_us > self.now
            || self
                .now
                .checked_sub(self.anchor_us)
                .is_none_or(|d| d > MAX_US)
            || self.now.checked_add(MAX_US).is_none()
            || self.config == 0
            || self.revision == 0
            || self.circuit.ports.len() != 2
            || self.circuit.links.len() != 1
            || self.circuit.ports.get(&TANK).is_none_or(|p| {
                p.units > self.engine.capacity_mg
                    || p.capacity != self.engine.capacity_mg
                    || p.dimension != "mg"
            })
            || self
                .circuit
                .ports
                .get(&FEED)
                .is_none_or(|p| p.units != 0 || p.dimension != "mg")
            || self.circuit.links.get(&VALVE).is_none_or(|l| {
                l.from != TANK
                    || l.to != FEED
                    || l.residual >= 1_000_000
                    || l.per_sec != self.engine.flow_mg_s * 2 + 1_000_000
            })
            || (self.fuel_mg() == 0 && self.residual != 0)
            || !self
                .anchor
                .r_m
                .iter()
                .chain(self.anchor.v_m_s.iter())
                .all(|v| v.is_finite())
            || !(1.0..=1e21).contains(&self.anchor.r_m.norm())
            || !self.anchor.mass_kg.is_finite()
            || (self.anchor.mass_kg - self.mass_kg()).abs() > 1e-12 * self.mass_kg().max(1.)
        {
            return Err("invalid vehicle configuration, feed, mass or ephemeris".into());
        }
        if self.burning()
            && (!self.connected() || self.fuel_mg() == 0 || self.anchor_us != self.now)
            || self
                .manual
                .as_ref()
                .is_some_and(|p| !p.valid() || self.scheduled())
        {
            return Err("invalid active control".into());
        }
        let mut prior = self.now;
        let mut names = BTreeSet::new();
        if let Some(a) = &self.active {
            if !identifier(&a.plan)
                || !self.valid_burn(&a.burn)
                || a.burn.start_us > self.now
                || a.burn.end().is_none_or(|end| end <= self.now)
                || a.used_mg > self.spent_mg
            {
                return Err("invalid active leg".into());
            }
            prior = a.burn.end().unwrap();
        }
        if self.plans.iter().map(|p| p.legs.len()).sum::<usize>() > 64 {
            return Err("plan queue too long".into());
        }
        for plan in &self.plans {
            if !identifier(&plan.id) || plan.legs.is_empty() || !names.insert(&plan.id) {
                return Err("invalid plan".into());
            }
            let mut ids = BTreeSet::new();
            for b in &plan.legs {
                if !self.valid_burn(b)
                    || b.start_us < prior
                    || b.start_us <= self.now
                    || !ids.insert(&b.id)
                {
                    return Err("invalid scheduled leg".into());
                }
                prior = b.end().unwrap();
            }
        }
        Ok(())
    }
    fn valid_burn(&self, b: &Burn) -> bool {
        identifier(&b.id)
            && b.power.valid()
            && (1..=600_000_000).contains(&b.duration_us)
            && b.reserve_mg <= self.engine.capacity_mg
            && b.end()
                .is_some_and(|end| end <= self.now.saturating_add(MAX_US))
    }
    /// Appends a bundle atomically. A guard is evaluated at each actual ignition.
    pub fn arm(&mut self, plan: Plan, earliest_us: i64) -> Result<(), &'static str> {
        if self.manual.is_some() {
            return Err("MANUAL_ACTIVE");
        }
        if plan.legs.is_empty() || plan.legs.len() > 16 || !identifier(&plan.id) {
            return Err("INVALID_PLAN");
        }
        if self.plans.iter().any(|p| p.id == plan.id)
            || self.active.as_ref().is_some_and(|a| a.plan == plan.id)
        {
            return Err("PLAN_EXISTS");
        }
        if self.plans.iter().map(|p| p.legs.len()).sum::<usize>() + plan.legs.len() > 64 {
            return Err("QUEUE_FULL");
        }
        let mut prior = self
            .plans
            .back()
            .and_then(|p| p.legs.back())
            .and_then(Burn::end)
            .or_else(|| self.active.as_ref().and_then(|a| a.burn.end()))
            .unwrap_or(self.now);
        let mut ids = BTreeSet::new();
        for b in &plan.legs {
            if !self.valid_burn(b) || !ids.insert(&b.id) {
                return Err("INVALID_BURN");
            }
            if b.start_us < earliest_us || b.start_us <= self.now {
                return Err("TOO_LATE");
            }
            if b.start_us < prior {
                return Err("INTERVAL_CONFLICT");
            }
            prior = b.end().unwrap();
        }
        self.plans.push_back(plan);
        Ok(())
    }
    /// [`arm`](Self::arm) for a pilot's order in a live world. It also keeps the starts
    /// [`START_GAP_US`] apart, so that no crowd of pilots can overfill a tick.
    pub fn admit(&mut self, plan: Plan, earliest_us: i64) -> Result<(), &'static str> {
        self.arm(plan, earliest_us)?;
        // Queued burns are in time order.
        let starts: Vec<i64> = self
            .active
            .iter()
            .map(|a| &a.burn)
            .chain(self.plans.iter().flat_map(|p| &p.legs))
            .map(|b| b.start_us)
            .collect();
        if starts.windows(2).any(|w| w[1] - w[0] < START_GAP_US) {
            self.plans.pop_back();
            return Err("TOO_FREQUENT");
        }
        Ok(())
    }
    pub fn state(&self) -> Result<Body, String> {
        self.sample(self.now)
    }
    fn sample(&self, at: i64) -> Result<Body, String> {
        let elapsed = at
            .checked_sub(self.anchor_us)
            .filter(|d| (0..=MAX_US).contains(d))
            .ok_or("invalid coast horizon")?;
        if elapsed == 0 {
            return Ok(self.anchor);
        }
        let (r, v) = coast(
            self.mu_m3_s2,
            self.anchor.r_m.into(),
            self.anchor.v_m_s.into(),
            elapsed as f64 / 1e6,
        )?;
        Ok(Body {
            r_m: r.into(),
            v_m_s: v.into(),
            mass_kg: self.mass_kg(),
        })
    }
    fn reanchor(&mut self) -> Result<(), String> {
        self.anchor = self.state()?;
        self.anchor_us = self.now;
        Ok(())
    }
    fn input(&self) -> Option<&Power> {
        self.active
            .as_ref()
            .map(|a| &a.burn.power)
            .or(self.manual.as_ref())
    }
    fn rate(&self, power: &Power) -> u128 {
        self.engine.flow_mg_s as u128 * power.throttle_ppm as u128
    }
    fn available(&self) -> u128 {
        self.fuel_mg() as u128 * DENOMINATOR - self.residual as u128
    }
    pub fn next_boundary(&self, limit: i64) -> i64 {
        let mut end = limit.min(self.anchor_us.saturating_add(MAX_US));
        if let Some(b) = self.plans.front().and_then(|p| p.legs.front()) {
            end = end.min(b.start_us)
        }
        if let Some(active) = &self.active {
            end = end.min(active.burn.end().unwrap())
        }
        if let Some(power) = self.input() {
            let dt = self
                .available()
                .div_ceil(self.rate(power))
                .min(STEP_US as u128);
            end = end.min(self.now.saturating_add(dt as i64))
        }
        end
    }
    fn end_active(&mut self, reason: &str, records: &mut Vec<Record>) -> Result<(), String> {
        if self.active.is_none() {
            return Ok(());
        }
        self.changed()?;
        let a = self.active.take().unwrap();
        records.push(Record {
            at_us: self.now,
            plan: a.plan,
            burn: a.burn.id,
            state: if reason.is_empty() {
                "FINISHED"
            } else {
                "INTERRUPTED"
            }
            .into(),
            reason: reason.into(),
            spent_mg: a.used_mg,
            revision: self.revision,
        });
        Ok(())
    }
    pub fn cancel(
        &mut self,
        plan: Option<&str>,
        reason: &str,
        records: &mut Vec<Record>,
    ) -> Result<bool, String> {
        let mut found = false;
        if self
            .active
            .as_ref()
            .is_some_and(|a| plan.is_none_or(|p| p == a.plan))
        {
            self.end_active(reason, records)?;
            found = true;
        }
        self.plans.retain(|pending| {
            if plan.is_some_and(|p| p != pending.id) {
                return true;
            }
            found = true;
            for b in &pending.legs {
                records.push(Record {
                    at_us: self.now,
                    plan: pending.id.clone(),
                    burn: b.id.clone(),
                    state: "CANCELLED".into(),
                    reason: reason.into(),
                    spent_mg: 0,
                    revision: self.revision,
                })
            }
            false
        });
        Ok(found)
    }
    /// Evaluate the wrench without posting any flow. A solver can retry freely.
    pub fn delivery(&self, at: i64) -> Result<Delivery, String> {
        if at <= self.now || self.next_boundary(at) != at {
            return Err("unresolved load interval".into());
        }
        let us = at.checked_sub(self.now).ok_or("interval overflow")?;
        let Some(power) = self.input() else {
            return Ok(Delivery {
                force_n: Vector::zeros(),
                start_kg: self.mass_kg(),
                end_kg: self.mass_kg(),
            });
        };
        let amount = (self.rate(power) * us as u128).min(self.available());
        let kg = amount as f64 / 1e18;
        Ok(Delivery {
            force_n: power.axis.normalize() * self.engine.exhaust_m_s * (kg * 1e6 / us as f64),
            start_kg: self.mass_kg(),
            end_kg: self.mass_kg() - kg,
        })
    }
    /// Perform preceding work only. Structural effects and cancellations run before start_due.
    pub fn arrive(&mut self, at: i64, records: &mut Vec<Record>) -> Result<(), String> {
        self.restoring(records, |v, records| v.arrive_from(at, Way::Conic, records))
    }
    /// [`arrive`](Self::arrive) under any attractor with this vehicle's gravitational
    /// parameter. The anchor moves to `at` each time, so `state` stays right without
    /// knowing the field. Stay with one of the two calls through a coast.
    pub fn arrive_in(
        &mut self,
        at: i64,
        primary: &dyn Attractor,
        records: &mut Vec<Record>,
    ) -> Result<(), String> {
        self.fits(primary)?;
        self.restoring(records, |v, records| {
            v.arrive_from(at, Way::Around(primary), records)
        })
    }
    /// Whether the attractor may take this vehicle over from here.
    pub fn fits(&self, primary: &dyn Attractor) -> Result<(), String> {
        if primary.mu_m3_s2() != self.mu_m3_s2 {
            return Err("attractor and vehicle disagree on gravity".into());
        }
        if self.anchor_us != self.now {
            return Err("coast already under way on a two-body arc".into());
        }
        Ok(())
    }
    /// Consume an already resolved interval from an alternative motion provider.
    /// Pose and mass must refer to precisely the same post-consumption boundary.
    pub fn arrive_solved(
        &mut self,
        at: i64,
        body: Body,
        records: &mut Vec<Record>,
    ) -> Result<(), String> {
        let mass = self.delivery(at)?.end_kg;
        if !body
            .r_m
            .iter()
            .chain(body.v_m_s.iter())
            .all(|v| v.is_finite())
            || body.r_m.norm() < 1.
            || !body.mass_kg.is_finite()
            || (body.mass_kg - mass).abs() > mass * 1e-11
        {
            return Err("invalid solved motion or inconsistent wet mass".into());
        }
        self.restoring(records, |v, records| {
            v.arrive_from(at, Way::Solved(body), records)
        })
    }
    fn arrive_from(
        &mut self,
        at: i64,
        way: Way<'_>,
        records: &mut Vec<Record>,
    ) -> Result<(), String> {
        if at <= self.now || at != self.next_boundary(at) {
            return Err("unresolved flight boundary".into());
        }
        let us = (at - self.now) as u64;
        if let Some(power) = self.input().cloned() {
            let rate = self.rate(&power);
            let delivered = (rate * us as u128).min(self.available());
            let amount = delivered + self.residual as u128;
            let debit = (amount / DENOMINATOR) as u64;
            let mut body = self.anchor;
            if let Way::Solved(end) = way {
                body = end;
            } else {
                let round = Round {
                    mu_m3_s2: self.mu_m3_s2,
                    radius_m: 0.,
                    omega_rad_s: Vector::zeros(),
                };
                let primary = match way {
                    Way::Around(primary) => primary,
                    _ => &round,
                };
                let dt = delivered as f64 / rate as f64 / 1e6;
                let thrust = Thrust {
                    force_n: power.axis.normalize()
                        * self.engine.exhaust_m_s
                        * (rate as f64 / 1e12),
                    exhaust_m_s: self.engine.exhaust_m_s,
                };
                body = primary.burn(self.now, body, dt, thrust, 60)?;
                // Depletion can fall inside the last microsecond. Never invent the missing fraction.
                if delivered < rate * us as u128 {
                    body = integrate(
                        body,
                        &Since(primary, self.now + (dt * 1e6) as i64),
                        us as f64 / 1e6 - dt,
                        None,
                        60,
                    )?;
                }
            }
            if debit > 0 {
                let posted = self.circuit.step(
                    us,
                    &[Demand {
                        id: FEED,
                        priority: 0,
                        inputs: [(FEED, debit)].into(),
                    }],
                )?;
                if posted.debited.get(&TANK) != Some(&debit) {
                    return Err("feed diverged from guard".into());
                }
            }
            self.residual = (amount % DENOMINATOR) as u64;
            self.spent_mg = self
                .spent_mg
                .checked_add(debit)
                .ok_or("flow ledger exhausted")?;
            if let Some(a) = &mut self.active {
                a.used_mg += debit
            }
            body.mass_kg = self.mass_kg();
            self.anchor = body;
            self.anchor_us = at;
        }
        // Every other way was finished with the burn above.
        let end = match way {
            Way::Solved(body) => Some(body),
            Way::Around(primary) if self.anchor_us < at => {
                Some(primary.coast(self.now, self.anchor, us as f64 / 1e6)?)
            }
            _ => None,
        };
        if let Some(mut body) = end {
            body.mass_kg = self.mass_kg();
            self.anchor = body;
            self.anchor_us = at;
        }
        self.now = at;
        if self.now - self.anchor_us == MAX_US {
            self.reanchor()?
        }
        if self
            .active
            .as_ref()
            .is_some_and(|a| a.burn.end() == Some(at))
        {
            self.end_active("", records)?
        }
        self.trip(records)
    }
    fn trip(&mut self, records: &mut Vec<Record>) -> Result<(), String> {
        if self.burning() && (!self.connected() || self.fuel_mg() == 0) {
            let reason = if self.connected() {
                "DEPLETED"
            } else {
                "FEED_LOST"
            };
            self.end_active(reason, records)?;
            if self.manual.take().is_some() {
                self.changed()?
            }
        }
        Ok(())
    }
    pub fn start_due(&mut self, records: &mut Vec<Record>) -> Result<(), String> {
        self.restoring(records, Self::ignite)
    }
    fn ignite(&mut self, records: &mut Vec<Record>) -> Result<(), String> {
        while self
            .plans
            .front()
            .and_then(|p| p.legs.front())
            .is_some_and(|b| b.start_us == self.now)
        {
            let pending = self.plans.front_mut().unwrap();
            let plan = pending.id.clone();
            let burn = pending.legs.pop_front().unwrap();
            if pending.legs.is_empty() {
                self.plans.pop_front();
            }
            let required = self.rate(&burn.power) * burn.duration_us as u128
                + burn.reserve_mg as u128 * DENOMINATOR;
            let reason = if !self.connected() {
                "FEED_LOST"
            } else if required > self.available() {
                "RESERVE"
            } else {
                ""
            };
            if reason.is_empty() {
                self.reanchor()?;
                self.changed()?;
                self.active = Some(Active {
                    plan: plan.clone(),
                    burn: burn.clone(),
                    used_mg: 0,
                });
            }
            records.push(Record {
                at_us: self.now,
                plan,
                burn: burn.id,
                state: if reason.is_empty() {
                    "IGNITED"
                } else {
                    "SKIPPED"
                }
                .into(),
                reason: reason.into(),
                spent_mg: 0,
                revision: self.revision,
            })
        }
        Ok(())
    }
    /// Fly to the target through every boundary on the way. If a counter runs out, the
    /// whole call is undone, including boundaries it had already passed.
    pub fn advance(&mut self, target: i64, records: &mut Vec<Record>) -> Result<(), String> {
        self.restoring(records, |v, records| v.fly(target, Way::Conic, records))
    }
    /// [`advance`](Self::advance) under an attractor, as in [`arrive_in`](Self::arrive_in).
    pub fn advance_in(
        &mut self,
        target: i64,
        primary: &dyn Attractor,
        records: &mut Vec<Record>,
    ) -> Result<(), String> {
        self.fits(primary)?;
        self.restoring(records, |v, records| {
            v.fly(target, Way::Around(primary), records)
        })
    }
    fn fly(&mut self, target: i64, way: Way<'_>, records: &mut Vec<Record>) -> Result<(), String> {
        if target
            .checked_sub(self.now)
            .is_none_or(|d| !(0..=MAX_US).contains(&d))
        {
            return Err("invalid flight duration".into());
        }
        let mut budget = 216_100u32;
        while self.now < target {
            budget = budget.checked_sub(1).ok_or("flight work budget")?;
            self.arrive_from(self.next_boundary(target), way, records)?;
            self.ignite(records)?;
        }
        Ok(())
    }
    pub fn set_manual(&mut self, power: Option<Power>) -> Result<bool, String> {
        if let Some(p) = &power
            && (!p.valid() || self.scheduled() || !self.connected() || self.fuel_mg() == 0)
        {
            return Ok(false);
        }
        if self.manual != power {
            let anchor = self.state()?;
            self.changed()?;
            self.anchor = anchor;
            self.anchor_us = self.now;
            self.manual = power;
        }
        Ok(true)
    }
    pub fn set_feed(&mut self, enabled: bool, records: &mut Vec<Record>) -> Result<(), String> {
        if self.connected() == enabled {
            return Ok(());
        }
        self.restoring(records, |v, records| {
            v.circuit.links.get_mut(&VALVE).unwrap().enabled = enabled;
            v.config = v
                .config
                .checked_add(1)
                .ok_or("configuration revision exhausted")?;
            v.changed()?;
            v.trip(records)
        })
    }
    /// Re-anchor after isotropic material loss. The caller owns the outgoing
    /// mass, momentum and heat account. No propellant is spent by this edit.
    pub fn shed_dry(&mut self, kg: f64) -> Result<(), String> {
        if kg.is_nan() || kg <= 0. {
            return Err("invalid dry mass loss".into());
        }
        self.keep_dry(self.dry_kg - kg)
    }
    /// The same by the mass that is left. A small rest of a heavy craft keeps its own
    /// digits this way, and not those of the difference.
    pub fn keep_dry(&mut self, dry: f64) -> Result<(), String> {
        if !(dry < self.dry_kg && dry >= 1e-3) {
            return Err("invalid dry mass loss".into());
        }
        let next_config = self
            .config
            .checked_add(1)
            .ok_or("configuration revision exhausted")?;
        let mut body = self.state()?;
        self.changed()?;
        self.config = next_config;
        self.dry_kg = dry;
        body.mass_kg = self.mass_kg();
        self.anchor = body;
        self.anchor_us = self.now;
        Ok(())
    }
    /// Post one side of a parcel exchange with its inertial velocity at this
    /// instant. The transfer coordinator balances both sides and heat or work.
    pub fn post_cargo(&mut self, delta_mg: i64, parcel_velocity_m_s: Vector) -> Result<(), String> {
        let stock = self
            .cargo_mg
            .checked_add_signed(delta_mg)
            .ok_or("insufficient cargo")?;
        if delta_mg == 0 || stock > 1_000_000_000_000_000 || !parcel_velocity_m_s.norm().is_finite()
        {
            return Err("invalid cargo exchange".into());
        }
        let mut body = self.state()?;
        let mut candidate = self.clone();
        candidate.cargo_mg = stock;
        body.mass_kg = candidate.mass_kg();
        let velocity = body.v_m_s
            + (parcel_velocity_m_s - body.v_m_s) * (delta_mg as f64 / 1e6 / body.mass_kg);
        candidate.set_motion(body.r_m, velocity)?;
        candidate.validate()?;
        *self = candidate;
        Ok(())
    }
    /// Only use in a transaction with an explicit counterpart or loss account.
    pub fn post_fuel(&mut self, delta_mg: i64, records: &mut Vec<Record>) -> Result<(), String> {
        let fuel = self
            .fuel_mg()
            .checked_add_signed(delta_mg)
            .ok_or("insufficient stock")?;
        if fuel > self.engine.capacity_mg || fuel == 0 && self.residual > 0 {
            return Err("tank capacity or residual".into());
        }
        self.restoring(records, |v, records| {
            v.circuit.ports.get_mut(&TANK).unwrap().units = fuel;
            v.anchor.mass_kg = v.mass_kg();
            v.changed()?;
            v.trip(records)
        })
    }
    /// Enter an independently resolved nonrotating frame from coasting flight.
    /// External transit owns the interval, including all non-flight obligations.
    pub fn reframe_coast(
        &mut self,
        at_us: i64,
        frame: &str,
        mu: f64,
        r_m: Vector,
        v_m_s: Vector,
    ) -> Result<(), String> {
        if at_us < self.now || self.burning() || self.scheduled() || !identifier(frame) {
            return Err("unresolved controls or invalid frame change".into());
        }
        let mut next = self.clone();
        next.frame = frame.into();
        next.mu_m3_s2 = mu;
        next.now = at_us;
        next.set_motion(r_m, v_m_s)?;
        next.validate()?;
        *self = next;
        Ok(())
    }
    /// Go on under another clock. Everything the craft has planned keeps its distance in
    /// time, and its direction as seen from the craft, which `turn` moved along with it.
    pub fn change_clock(
        &mut self,
        at_us: i64,
        turn: &Rotation3<f64>,
        r_m: Vector,
        v_m_s: Vector,
    ) -> Result<(), String> {
        let shift = at_us.checked_sub(self.now).ok_or("clock overflow")?;
        let mut next = self.clone();
        let burns = next.plans.iter_mut().flat_map(|p| p.legs.iter_mut());
        for burn in burns.chain(next.active.as_mut().map(|a| &mut a.burn)) {
            burn.start_us = burn.start_us.checked_add(shift).ok_or("clock overflow")?;
            burn.power.axis = (turn * burn.power.axis).normalize();
        }
        if let Some(power) = &mut next.manual {
            power.axis = (turn * power.axis).normalize();
        }
        next.now = at_us;
        next.set_motion(r_m, v_m_s)?;
        next.validate()?;
        *self = next;
        Ok(())
    }
    /// Adopt resolved state from an external integrator or an impulse, never from a client.
    pub fn set_motion(&mut self, r_m: Vector, v_m_s: Vector) -> Result<(), String> {
        if !r_m.iter().chain(v_m_s.iter()).all(|x| x.is_finite()) || r_m.norm() < 1. {
            return Err("invalid handoff".into());
        }
        self.changed()?;
        self.anchor = Body {
            r_m,
            v_m_s,
            mass_kg: self.mass_kg(),
        };
        self.anchor_us = self.now;
        Ok(())
    }
}

#[derive(Clone, Copy, Debug)]
pub struct Delivery {
    pub force_n: Vector,
    pub start_kg: f64,
    pub end_kg: f64,
}
