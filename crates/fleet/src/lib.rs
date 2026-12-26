//! Optional integration between physical flight, scoped sensors and generic control.
//! A standalone, deterministic Model. Authority-only state never enters a pilot's cut.
use gravity_authority::*;
use gravity_dynamics::{Body, attractor::Attractor};
use gravity_flight::{Engine, Plan, Power, Record, Vector, Vehicle};
use gravity_regions::{Occluder, Receiver, Signal};
use gravity_runtime::{Id, Phase};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
pub enum Access {
    SharedService,
    Isolated,
}
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Ship {
    pub owner: Actor,
    pub epoch: u64,
    pub vehicle: Vehicle,
    /// Explicitly identified and delegated service peers. Unidentified contacts
    /// only have receiver-local handles and cannot be addressed as assets.
    pub service: BTreeSet<Actor>,
    pub beacon_w: f64,
}
/// Nothing is seen from farther away than this.
const SIGHT_M: f64 = 250_000.;
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Fleet {
    pub access: Access,
    pub primary_radius_m: f64,
    pub ships: BTreeMap<u64, Ship>,
    /// Private scope tables are issued separately from visible measurements.
    pub scopes: BTreeMap<Actor, BTreeMap<Id, Id>>,
    pub fuel_endowment_mg: u64,
    pub transfer_heat_j: f64,
}
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub enum Action {
    Arm {
        frame: String,
        engine: String,
        plan: Plan,
    },
    Cancel {
        plan: String,
    },
    Takeover,
    /// Disconnect an authorized mechanical service link in physical reach.
    Valve {
        open: bool,
    },
    Donate {
        to: u64,
        recipient_epoch: u64,
        amount_mg: u64,
    },
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Manual(pub Option<Power>);
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Contact {
    pub handle: u64,
    pub r_m: Vector,
    pub v_m_s: Vector,
    pub flux_w_m2: f64,
}
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Observation {
    pub subject: u64,
    pub epoch: u64,
    pub ship: Vehicle,
    pub contacts: Vec<Contact>,
    pub valid_until: i64,
    pub truncated: bool,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Trace {
    pub at_us: i64,
    pub body: Body,
    pub fuel_mg: u64,
    pub records: Vec<Record>,
}
/// A craft in another region of the world, as it looks from here.
#[derive(Clone, Debug)]
pub struct Outside {
    pub body: Body,
    pub beacon_w: f64,
    pub frame: String,
    pub orientation: gravity_spatial::Rotation,
    pub spin: Vector,
    pub radius_m: f64,
    /// The number of its design.
    pub design: u64,
}
impl Observation {
    /// Only disclosed state is copied. No command dispatch, reservations or live cursors.
    pub fn forecast(&self, edit: Option<Plan>, times: &[i64]) -> Result<Vec<Trace>, String> {
        self.forecast_in(None, edit, times)
    }
    /// A forecast around an attractor that the pilot knows of. None is a point mass.
    pub fn forecast_in(
        &self,
        primary: Option<&dyn Attractor>,
        edit: Option<Plan>,
        times: &[i64],
    ) -> Result<Vec<Trace>, String> {
        if times.len() > 4096
            || times
                .last()
                .is_some_and(|t| *t > self.ship.now().saturating_add(3_600_000_000))
        {
            return Err("forecast budget".into());
        }
        let mut ship = self.ship.clone();
        if let Some(plan) = edit {
            ship.arm(plan, ship.now() + 1)?
        }
        let mut trace = Vec::with_capacity(times.len());
        for &at_us in times {
            let mut records = vec![];
            match primary {
                Some(primary) => ship.advance_in(at_us, primary, &mut records)?,
                None => ship.advance(at_us, &mut records)?,
            }
            trace.push(Trace {
                at_us,
                body: ship.state()?,
                fuel_mg: ship.fuel_mg(),
                records,
            });
        }
        Ok(trace)
    }
}
pub fn flight_slot(entity: u64) -> Slot {
    Slot { entity, channel: 1 }
}
impl Fleet {
    pub fn assemble(
        access: Access,
        primary_radius_m: f64,
        ships: BTreeMap<u64, Ship>,
        scopes: BTreeMap<Actor, BTreeMap<Id, Id>>,
    ) -> Result<Self, String> {
        let at = ships.values().next().ok_or("empty fleet")?.vehicle.now();
        ships.values().try_for_each(|s| s.vehicle.validate())?;
        let mut fleet = Self {
            access,
            primary_radius_m,
            ships,
            scopes,
            fuel_endowment_mg: 0,
            transfer_heat_j: 0.,
        };
        fleet.fuel_endowment_mg = fleet.accounted_mg()?;
        fleet.validate(at)?;
        Ok(fleet)
    }
    /// Fuel aboard and spent. Every vehicle must already be valid.
    pub fn accounted_mg(&self) -> Result<u64, String> {
        self.ships.values().try_fold(0u64, |sum, s| {
            sum.checked_add(s.vehicle.fuel_mg())
                .and_then(|n| n.checked_add(s.vehicle.spent_mg()))
                .ok_or_else(|| "stock overflow".into())
        })
    }
    pub fn subject(&self, actor: Actor) -> Option<u64> {
        self.ships
            .iter()
            .find_map(|(id, s)| (s.owner == actor).then_some(*id))
    }
    pub fn observe(&self, actor: Actor, subject: u64) -> Result<Observation, String> {
        self.observe_up_to(actor, subject, 10)
    }
    fn primary(&self) -> Occluder {
        Occluder {
            center_m: Vector::zeros(),
            radius_m: self.primary_radius_m,
        }
    }
    /// How far away something without a beacon is, if it can be seen from `eye`. Range
    /// and the primary limit it in the same way as a ship.
    pub fn in_sight(&self, eye: Vector, at: Vector) -> Option<f64> {
        let far = (at - eye).norm();
        (far <= SIGHT_M && !self.primary().hides(eye, at)).then_some(far)
    }
    /// The nearest `cap` contacts, at most 1024.
    pub fn observe_up_to(
        &self,
        actor: Actor,
        subject: u64,
        cap: usize,
    ) -> Result<Observation, String> {
        self.observe_among(actor, subject, cap, &BTreeMap::new())
    }
    /// Like [`Self::observe_up_to`], among craft that are not in this fleet too. Their
    /// places and speeds must already fit its time.
    pub fn observe_among(
        &self,
        actor: Actor,
        subject: u64,
        cap: usize,
        others: &BTreeMap<u64, Outside>,
    ) -> Result<Observation, String> {
        let s = self
            .ships
            .get(&subject)
            .filter(|s| s.owner == actor)
            .ok_or("unavailable")?;
        let at = s.vehicle.now();
        let position = s.vehicle.state()?.r_m;
        let scope = self.scopes.get(&actor).cloned().unwrap_or_default();
        let sensor = Receiver {
            observer: Id(actor.into()),
            position_m: position,
            channel: 1,
            threshold_w_m2: 1e-11,
            max_m: SIGHT_M,
            scope,
            validity_us: 500_000,
        };
        let mut sources = vec![];
        let mut velocities = BTreeMap::new();
        for (&id, &handle) in &sensor.scope {
            let (state, watts, frame) = if let Some(own) = self.ships.get(&id.0) {
                (own.vehicle.state()?, own.beacon_w, &own.vehicle.frame)
            } else if let Some(other) = others.get(&id.0) {
                (other.body, other.beacon_w, &other.frame)
            } else {
                continue;
            };
            if id.0 == subject || s.vehicle.frame != *frame {
                continue;
            }
            sources.push(Signal {
                entity: id,
                position_m: state.r_m,
                watts,
                channel: 1,
            });
            velocities.insert(handle, state);
        }
        let view = sensor.project(at, Id(1), &sources, &[self.primary()], cap)?;
        let contacts = view
            .hits
            .into_iter()
            .map(|h| {
                let body = velocities[&h.handle];
                Contact {
                    handle: h.handle.0,
                    r_m: body.r_m,
                    v_m_s: body.v_m_s,
                    flux_w_m2: h.flux_w_m2,
                }
            })
            .collect();
        Ok(Observation {
            subject,
            epoch: s.epoch,
            ship: s.vehicle.clone(),
            contacts,
            valid_until: view.expires,
            truncated: view.truncated,
        })
    }
    fn reachable(&self, from: u64, to: u64) -> Result<bool, String> {
        if from == to {
            return Ok(false);
        }
        let a = &self.ships[&from].vehicle;
        let b = &self.ships[&to].vehicle;
        if a.frame != b.frame {
            return Ok(false);
        }
        let (a, b) = (a.state()?, b.state()?);
        Ok((a.r_m - b.r_m).norm() <= 20. && (a.v_m_s - b.v_m_s).norm() <= 10.)
    }
    fn records(&self, entity: u64, records: Vec<Record>, out: &mut Emit) -> Result<(), String> {
        let owner = self.ships[&entity].owner;
        for r in records {
            let detail = bincode::serialize(&r).map_err(|e| e.to_string())?;
            out.to(owner, entity, &r.state, &r.plan, &detail)?;
        }
        Ok(())
    }
    fn donate(
        &mut self,
        from: u64,
        to: u64,
        epoch: u64,
        amount: u64,
        out: &mut Emit,
        cause: &str,
    ) -> Result<&'static str, String> {
        let donor = &self.ships[&from];
        let Some(receiver) = self
            .ships
            .get(&to)
            .filter(|s| s.service.contains(&donor.owner))
        else {
            return Ok("UNAVAILABLE");
        };
        if self.access == Access::Isolated || !self.reachable(from, to)? {
            return Ok("UNAVAILABLE");
        }
        if receiver.epoch != epoch {
            return Ok("STALE_RECIPIENT");
        }
        if amount == 0
            || amount > donor.vehicle.fuel_mg()
            || amount > receiver.vehicle.engine.capacity_mg - receiver.vehicle.fuel_mg()
        {
            return Ok("STOCK_LIMIT");
        }
        let mut debit = donor.vehicle.clone();
        let mut credit = receiver.vehicle.clone();
        let mut records = vec![];
        if debit.post_fuel(-(amount as i64), &mut records).is_err() {
            return Ok("STOCK_LIMIT");
        }
        credit.post_fuel(amount as i64, &mut vec![])?;
        // The parcel travels with its source velocity. Inelastic mixing conserves
        // momentum. Account for the difference in kinetic energy as heat.
        let incoming = donor.vehicle.state()?;
        let old = receiver.vehicle.state()?;
        let kg = amount as f64 / 1e6;
        let delta = incoming.v_m_s - old.v_m_s;
        credit.set_motion(old.r_m, old.v_m_s + delta * (kg / credit.mass_kg()))?;
        self.transfer_heat_j += 0.5 * kg * old.mass_kg / credit.mass_kg() * delta.norm_squared();
        out.to(donor.owner, from, "FUEL_SENT", cause, &amount.to_le_bytes())?;
        out.to(
            receiver.owner,
            to,
            "FUEL_RECEIVED",
            "",
            &amount.to_le_bytes(),
        )?;
        self.ships.get_mut(&from).unwrap().vehicle = debit;
        self.ships.get_mut(&to).unwrap().vehicle = credit;
        self.records(from, records, out)?;
        Ok("TRANSFERRED")
    }
}

impl Model for Fleet {
    type Action = Action;
    type Control = Manual;
    fn validate(&self, at: i64) -> Result<(), String> {
        if self.ships.len() > 4096
            || self.scopes.len() > 4096
            || !(1.0..=1e14).contains(&self.primary_radius_m)
            || !(0.0..=f64::MAX).contains(&self.transfer_heat_j)
        {
            return Err("invalid fleet inventory".into());
        }
        for (&entity, s) in &self.ships {
            if entity == 0
                || s.owner == 0
                || s.epoch == 0
                || s.vehicle.now() != at
                || !(0.0..=1e20).contains(&s.beacon_w)
                || s.service.len() > 256
            {
                return Err("invalid custody, time or beacon".into());
            }
            s.vehicle.validate()?;
        }
        // Reads each tank, so only once every vehicle is known to have one.
        if self.fuel_endowment_mg != self.accounted_mg()? {
            return Err("invalid fleet inventory".into());
        }
        for map in self.scopes.values() {
            if map.len() > 4096 || map.values().collect::<BTreeSet<_>>().len() != map.len() {
                return Err("invalid scope".into());
            }
        }
        Ok(())
    }
    fn permit(&self, actor: Actor, slot: Slot, op: &Op<Action>) -> Option<Permit> {
        let s = self.ships.get(&slot.entity)?;
        if slot.channel != 1 {
            return None;
        }
        let delegated = matches!(op, Op::Invoke(Action::Valve { .. }))
            && actor != s.owner
            && self.access == Access::SharedService
            && s.service.contains(&actor);
        (actor == s.owner || delegated).then_some(Permit {
            epoch: s.epoch,
            config: s.vehicle.config,
            lease_required: !delegated,
        })
    }
    fn phase(a: &Action) -> Phase {
        match a {
            Action::Valve { .. } => Phase::External,
            Action::Cancel { .. } | Action::Takeover => Phase::Cancel,
            Action::Arm { .. } => Phase::Start,
            Action::Donate { .. } => Phase::Settle,
        }
    }
    fn next(&self, _from: i64, limit: i64) -> Result<i64, String> {
        Ok(self
            .ships
            .values()
            .fold(limit, |t, s| s.vehicle.next_boundary(t)))
    }
    fn arrive(&mut self, _: i64, out: &mut Emit) -> Result<(), String> {
        self.arrive_with(out, BTreeMap::new())
    }
    fn apply(
        &mut self,
        call: Call<Action>,
        action: &Action,
        out: &mut Emit,
    ) -> Result<&'static str, String> {
        let id = call.order.slot.entity;
        let cause = &call.order.id;
        if let Action::Donate {
            to,
            recipient_epoch,
            amount_mg,
        } = action
        {
            return self.donate(id, *to, *recipient_epoch, *amount_mg, out, cause);
        }
        let peer = call.actor != self.ships[&id].owner;
        if peer {
            let Some(subject) = self.subject(call.actor) else {
                return Ok("UNAVAILABLE");
            };
            if !self.reachable(subject, id)? {
                return Ok("UNAVAILABLE");
            }
        }
        let s = self.ships.get_mut(&id).unwrap();
        let v = &mut s.vehicle;
        let mut records = vec![];
        let code = match action {
            Action::Arm {
                frame,
                engine,
                plan,
            } => {
                if *frame != v.frame || *engine != v.engine.id {
                    return Ok("BAD_FRAME_OR_ENGINE");
                }
                if let Err(code) = v.admit(plan.clone(), call.earliest_us) {
                    return Ok(code);
                }
                out.to(s.owner, id, "SCHEDULED", cause, plan.id.as_bytes())?;
                "SCHEDULED"
            }
            Action::Cancel { plan } => {
                if !v.cancel(Some(plan), "CANCELLED", &mut records)? {
                    return Ok("NOT_PENDING");
                }
                "CANCELLED"
            }
            Action::Takeover => {
                v.cancel(None, "TAKEOVER", &mut records)?;
                v.set_manual(None)?;
                out.to(s.owner, id, "MANUAL_MODE", cause, b"")?;
                "MANUAL_MODE"
            }
            Action::Valve { open } => {
                v.set_feed(*open, &mut records)?;
                let kind = if *open { "FEED_OPEN" } else { "FEED_CLOSED" };
                // Observed effect is public to the attached crew. Private actor
                // command IDs must not be sent to another principal.
                out.to(s.owner, id, kind, if peer { "" } else { cause }, b"")?;
                if peer {
                    out.to(call.actor, id, kind, cause, b"")?
                }
                kind
            }
            Action::Donate { .. } => unreachable!(),
        };
        self.records(id, records, out)?;
        Ok(code)
    }
    fn neutral(value: &Manual) -> bool {
        value.0.is_none()
    }
    fn control(
        &mut self,
        slot: Slot,
        value: Option<&Manual>,
        _: &mut Emit,
    ) -> Result<bool, String> {
        let Some(s) = self.ships.get_mut(&slot.entity) else {
            return Ok(value.is_none());
        };
        s.vehicle.set_manual(value.and_then(|v| v.0.clone()))
    }
    fn resolve(&mut self, phase: Phase, out: &mut Emit) -> Result<(), String> {
        if phase == Phase::Start {
            for (&entity, s) in &mut self.ships {
                let mut records = vec![];
                s.vehicle.start_due(&mut records)?;
                for r in records {
                    out.to(
                        s.owner,
                        entity,
                        &r.state,
                        &r.plan,
                        &bincode::serialize(&r).map_err(|e| e.to_string())?,
                    )?;
                }
            }
        }
        Ok(())
    }
}

/// Public fixture builder. A formation in a circular orbit, separated along-track.
/// The two lead craft have a delegated service channel. No game data is required.
pub fn formation(at: i64, count: u32, access: Access) -> Result<Fleet, String> {
    if !(1..=128).contains(&count) {
        return Err("formation size".into());
    }
    let mut ships = BTreeMap::new();
    let mut scopes = BTreeMap::new();
    for owner in 1..=count {
        let phi = if owner <= 2 {
            (owner - 1) as f64 * 8. / 200_000.
        } else {
            (owner - 1) as f64 * 0.031
        };
        let (s, c) = phi.sin_cos();
        let body = Body {
            r_m: Vector::new(c, s, 0.) * 200_000.,
            v_m_s: Vector::new(-s, c, 0.) * 500_000f64.sqrt(),
            mass_kg: 1_000.,
        };
        let vehicle = Vehicle::new(
            "primary",
            1e11,
            at,
            body,
            Engine {
                id: "main".into(),
                flow_mg_s: 1_000_000,
                exhaust_m_s: 3_000.,
                capacity_mg: 80_000_000,
            },
            40_000_000,
        )?;
        ships.insert(
            owner.into(),
            Ship {
                owner,
                epoch: 1,
                vehicle,
                service: if owner <= 2 {
                    [3 - owner].into()
                } else {
                    Default::default()
                },
                beacon_w: 2_000.,
            },
        );
        let keys = (1..=count)
            .filter(|&n| n != owner)
            .map(|n| {
                (
                    Id(n.into()),
                    Id(10_000 + owner as u64 * 129 + (n as u64 * 79 + owner as u64) % 129),
                )
            })
            .collect();
        scopes.insert(owner, keys);
    }
    Fleet::assemble(access, 100_000., ships, scopes)
}

impl Fleet {
    pub fn arrive_with(
        &mut self,
        out: &mut Emit,
        solved: BTreeMap<u64, Body>,
    ) -> Result<(), String> {
        self.arrive_around(None, out, solved)
    }
    /// Craft without a solved state fly around the attractor. None is a point mass.
    pub fn arrive_around(
        &mut self,
        primary: Option<&dyn Attractor>,
        out: &mut Emit,
        mut solved: BTreeMap<u64, Body>,
    ) -> Result<(), String> {
        for (&entity, s) in &mut self.ships {
            let mut records = vec![];
            if let Some(body) = solved.remove(&entity) {
                s.vehicle.arrive_solved(out.at(), body, &mut records)?;
            } else if let Some(primary) = primary {
                s.vehicle.arrive_in(out.at(), primary, &mut records)?;
            } else {
                s.vehicle.arrive(out.at(), &mut records)?;
            }
            for r in records {
                out.to(
                    s.owner,
                    entity,
                    &r.state,
                    &r.plan,
                    &bincode::serialize(&r).map_err(|e| e.to_string())?,
                )?;
            }
        }
        if !solved.is_empty() {
            return Err("unknown solved subject".into());
        }
        Ok(())
    }
}
