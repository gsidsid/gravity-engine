//! Optional physical composition. Timers, free flight and isolated mechanisms
//! have no dependency on this integration. Only contact cohorts use Rapier.
mod manifest;
pub mod rig;
pub mod traffic;
use gravity_authority::{Actor, Call, Emit, Model, Op, Permit, Slot};
use gravity_contact::{Contact, Island, Placed};
use gravity_dynamics::{Body, Field, PointMass, coast};
use gravity_fleet::{Action, Fleet, Manual};
use gravity_runtime::Phase;
use gravity_spatial::{Motion, Rotation, Vec3, rotation};
use rapier3d_f64::prelude::{MassProperties, SharedShape};
use rig::{Compiled, Hardware, Rig};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

const TICK_US: i64 = 16_667;
const FRAME: u64 = 27;
/// The longest interval that one Kepler arc may cover.
const ARC_US: i64 = 604_800_000_000;
/// Contact state is stored relative to the origin, so its rounding grows with
/// the distance and speed of both the craft and the origin.
fn agrees(local: &Motion, craft: &Body, origin: &Body) -> bool {
    let near = |x: Vec3, craft: Vec3, origin: Vec3, limit: f64| {
        let rounding = 8. * f64::EPSILON * (craft.norm() + origin.norm());
        (x + origin - craft).norm() <= limit + rounding
    };
    near(local.position_m.coords, craft.r_m, origin.r_m, 1e-6)
        && near(local.velocity_m_s, craft.v_m_s, origin.v_m_s, 1e-7)
}
#[derive(Clone, Copy, Serialize, Deserialize)]
pub struct Reference {
    pub epoch: i64,
    pub orbit: Body,
    pub mu: f64,
}
impl Reference {
    pub fn at(&self, t: i64) -> Result<Body, String> {
        let elapsed = t.checked_sub(self.epoch).ok_or("origin time overflow")?;
        let (p, v) = coast(
            self.mu,
            self.orbit.r_m.into(),
            self.orbit.v_m_s.into(),
            elapsed as f64 / 1e6,
        )?;
        Ok(Body {
            r_m: p.into(),
            v_m_s: v.into(),
            mass_kg: self.orbit.mass_kg,
        })
    }
}
/// The motion provider owns a complete interval or none of it. Positions
/// refer to the mass center, spins and velocities use the inertial frame.
/// The vehicle's ledger, never a provider, determines the delivered mass.
pub enum Resolution {
    Moved {
        position_m: Vec3,
        velocity_m_s: Vec3,
        attitude: Rotation,
        spin: Vec3,
    },
    /// Quarantine an unsupported surface encounter on the primary.
    Lost,
}

/// Omit all craft still owned by free flight or the usual contact solver.
/// Body zero denotes prescribed geometry. Each contact is a whole-step push.
#[derive(Default)]
pub struct Resolved {
    pub motion: BTreeMap<u64, Resolution>,
    pub contacts: Vec<Contact>,
}

#[derive(Clone, Serialize, Deserialize)]
pub struct Physical {
    pub fleet: Fleet,
    pub reference: Reference,
    pub definitions: BTreeMap<u64, Hardware>,
    pub rigs: BTreeMap<u64, Rig>,
    pub survey: Option<traffic::Survey>,
    pub contacts: u64,
    pub promotions: u64,
    pub retirements: u64,
    pub limit: usize,
    island: Island,
    #[serde(skip)]
    compiled: BTreeMap<u64, Compiled>,
    incident: BTreeSet<[u64; 2]>,
    failures: BTreeMap<u64, String>,
}
impl Physical {
    pub fn new(
        fleet: Fleet,
        reference: Reference,
        definitions: BTreeMap<u64, Hardware>,
        rigs: BTreeMap<u64, Rig>,
    ) -> Result<Self, String> {
        let mut world = Self {
            fleet,
            reference,
            definitions,
            rigs,
            survey: None,
            contacts: 0,
            promotions: 0,
            retirements: 0,
            limit: 128,
            island: Island::new(FRAME, reference.epoch),
            compiled: Default::default(),
            incident: Default::default(),
            failures: Default::default(),
        };
        world.compile()?;
        world.validate(reference.epoch)?;
        let origin = reference.at(reference.epoch)?;
        for (&id, r) in &world.rigs.clone() {
            if r.hold {
                world.promote(id, origin)?;
            }
        }
        Ok(world)
    }
    pub fn active_count(&self) -> usize {
        self.island.ids().count()
    }
    pub fn is_active(&self, id: u64) -> bool {
        self.island.ids().any(|key| key == id)
    }
    /// A craft that reached the primary. It failed there and rests in the
    /// primary's frame with its remaining stock aboard, outside flight and contact.
    /// Free fall never has exactly zero velocity at a cut, so no saved field is needed.
    pub fn is_grounded(&self, id: u64) -> bool {
        self.rigs.get(&id).is_some_and(|r| r.failed)
            && self
                .fleet
                .ships
                .get(&id)
                .and_then(|s| s.vehicle.state().ok())
                .is_some_and(|b| b.v_m_s == Vec3::zeros())
    }
    /// Craft that reach into the band of the separated survey population.
    fn surveyed(&self) -> Result<BTreeSet<u64>, String> {
        let mut inside = BTreeSet::new();
        if let Some(survey) = &self.survey {
            for (&id, r) in &self.rigs {
                let body = self.fleet.ships[&id].vehicle.state()?;
                if body.r_m.norm() + self.compiled[&r.hardware].bound_m >= survey.min_radius_m {
                    inside.insert(id);
                }
            }
        }
        Ok(inside)
    }
    fn compile(&mut self) -> Result<(), String> {
        if !self.compiled.is_empty() {
            return Ok(());
        }
        let mut compiled = BTreeMap::new();
        for (&id, h) in &self.definitions {
            compiled.insert(id, h.compile()?);
        }
        for (&id, r) in &self.rigs {
            let c = compiled.get(&r.hardware).ok_or("unresolved hardware")?;
            let ship = &self
                .fleet
                .ships
                .get(&id)
                .ok_or("unresolved vehicle")?
                .vehicle;
            if (ship.dry_kg - c.dry.mass()).abs() > ship.dry_kg * 1e-10
                || ship.mu_m3_s2 != self.reference.mu
            {
                return Err("assembly mass or field mismatch".into());
            }
        }
        self.compiled = compiled;
        Ok(())
    }
    fn promote(&mut self, id: u64, origin: Body) -> Result<(), String> {
        if self.is_active(id) {
            return Ok(());
        }
        if self.active_count() >= self.limit {
            return Err("CONTACT_CAPACITY".into());
        }
        let r = &self.rigs[&id];
        let c = &self.compiled[&r.hardware];
        let state = self.fleet.ships[&id].vehicle.state()?;
        let kg = state.mass_kg.max(c.dry.mass());
        let inertia = self.definitions[&r.hardware].inertia(c.dry, kg)?;
        self.island.insert(
            id,
            Placed {
                center: Motion {
                    frame: FRAME,
                    at_us: self.island.at_us(),
                    position_m: (state.r_m - origin.r_m).into(),
                    velocity_m_s: state.v_m_s - origin.v_m_s,
                },
                attitude: r.orientation,
                spin: r.spin,
                shape: c.shape.clone(),
                inertia,
                layers: 1,
                sensor: false,
            },
        )?;
        self.promotions += 1;
        Ok(())
    }
    /// Bound the full interval by initial speed and maximum gravity + thrust,
    /// including spin through a bounding sphere. Promote before work, not after
    /// sampling a discrete overlap. Every possible interacting neighbor joins.
    /// Returns the resting place of each craft that is, or may now be, on the primary.
    fn protect(
        &mut self,
        from: i64,
        until: i64,
        origin: Body,
        handoff: &Resolved,
    ) -> Result<BTreeMap<u64, Vec3>, String> {
        let dt = (until - from) as f64 / 1e6;
        let mut envelopes = Vec::new();
        let mut awake = BTreeSet::new();
        let mut close = BTreeSet::new();
        let mut down = BTreeMap::new();
        for (&id, r) in &self.rigs {
            let v = &self.fleet.ships[&id].vehicle;
            let body = v.state()?;
            if self.is_grounded(id) {
                down.insert(id, body.r_m);
                continue;
            }
            let radius = self.compiled[&r.hardware].bound_m;
            let lower = self.fleet.primary_radius_m;
            if let Some(decision) = handoff.motion.get(&id) {
                if matches!(decision, Resolution::Lost) {
                    down.insert(id, body.r_m.normalize() * (lower + radius));
                }
                continue;
            }
            let amax = self.reference.mu / lower.powi(2)
                + v.engine.exhaust_m_s * v.engine.flow_mg_s as f64 / (1e6 * v.dry_kg);
            let pad = 0.5 * amax * dt * dt;
            if body.r_m.norm() - radius - body.v_m_s.norm() * dt - pad < lower {
                // This model has no surface to land on. Only this craft is lost.
                down.insert(id, body.r_m.normalize() * (lower + radius));
                continue;
            }
            if r.hold {
                awake.insert(id);
            }
            envelopes.push((id, body, radius + pad));
        }
        for (i, &(a, x, ra)) in envelopes.iter().enumerate() {
            for &(b, y, rb) in &envelopes[i + 1..] {
                let separation = (x.r_m - y.r_m).norm() - ra - rb - (x.v_m_s - y.v_m_s).norm() * dt;
                if separation <= 2.0 {
                    awake.extend([a, b]);
                }
                if separation <= 4.0 {
                    close.extend([a, b]);
                }
            }
        }
        // Include possible impulse chains across the complete cadence. A
        // verified high-energy impact may redistribute momentum within a group.
        if !close.is_empty() {
            let reference_v = origin.v_m_s;
            let energy = envelopes
                .iter()
                .map(|(_, x, _)| x.mass_kg * (x.v_m_s - reference_v).norm_squared())
                .sum::<f64>();
            let min_mass = envelopes
                .iter()
                .map(|(_, x, _)| x.mass_kg)
                .fold(f64::MAX, f64::min);
            let travel = 2. * (energy / min_mass).sqrt() * dt + 4.;
            let mut changed = true;
            while changed {
                changed = false;
                for &(a, x, ra) in &envelopes {
                    if !awake.contains(&a) {
                        continue;
                    }
                    for &(b, y, rb) in &envelopes {
                        if (x.r_m - y.r_m).norm() <= ra + rb + travel {
                            changed |= awake.insert(b);
                        }
                    }
                }
            }
        }
        for &id in down.keys().chain(handoff.motion.keys()) {
            if self.is_active(id) {
                self.island.remove(id)?;
                self.retirements += 1;
            }
        }
        for id in awake.iter().copied() {
            self.promote(id, origin)?
        }
        let mut retire = vec![];
        for id in self.island.ids() {
            let r = self.rigs.get_mut(&id).unwrap();
            if r.hold
                || awake.contains(&id)
                || close.contains(&id)
                || self.fleet.ships[&id].vehicle.burning()
            {
                r.clear_us = 0
            } else {
                r.clear_us += until - from;
                if r.clear_us >= 2_000_000 {
                    retire.push(id)
                }
            }
        }
        for id in retire {
            self.island.remove(id)?;
            self.retirements += 1;
        }
        Ok(down)
    }
    fn match_mass(&mut self, id: u64, kg: f64) -> Result<(), String> {
        if (self.island.mass(id)? - kg).abs() > 1e-9 {
            let r = &self.rigs[&id];
            let dry = self.compiled[&r.hardware].dry;
            let props = self.definitions[&r.hardware].inertia(dry, kg.max(dry.mass()))?;
            self.island.refresh_mass(id, props, r.spin)?;
        }
        Ok(())
    }
    /// Use inside arrive_with. The shape is the very same joined assembly
    /// used in space, with inertia for this interval's delivered wet mass.
    pub fn hull(&self, id: u64, kg: f64) -> Result<(SharedShape, MassProperties, f64), String> {
        let rig = self.rigs.get(&id).ok_or("unknown craft")?;
        let c = self
            .compiled
            .get(&rig.hardware)
            .ok_or("hardware not compiled")?;
        let inertia = self.definitions[&rig.hardware].inertia(c.dry, kg.max(c.dry.mass()))?;
        Ok((c.shape.clone(), inertia, c.bound_m))
    }

    fn step_physics(
        &mut self,
        from: i64,
        to: i64,
        mut handoff: Resolved,
    ) -> Result<BTreeMap<u64, Body>, String> {
        if from != self.island.at_us() || !(1..=TICK_US).contains(&(to - from)) {
            return Err("stale contact epoch".into());
        }
        if to - self.reference.epoch > ARC_US {
            self.reference.orbit = self.reference.at(from)?;
            self.reference.epoch = from;
        }
        let origin = self.reference.at(from)?;
        let end = self.reference.at(to)?;
        if handoff
            .motion
            .keys()
            .any(|id| !self.rigs.contains_key(id) || self.is_grounded(*id))
            || handoff.contacts.iter().any(|c| {
                c.ids[0] >= c.ids[1]
                    || !c.impulse_ns.is_finite()
                    || c.impulse_ns < 0.
                    || c.ids
                        .iter()
                        .any(|&id| id != 0 && !handoff.motion.contains_key(&id))
            })
        {
            return Err("invalid alternative motion cohort".into());
        }
        let down = self.protect(from, to, origin, &handoff)?;
        let ids = self.island.ids().collect::<BTreeSet<_>>();
        let field = PointMass(self.reference.mu);
        let mut propulsion = BTreeMap::new();
        let mut masses = BTreeMap::new();
        let mut solved = BTreeMap::new();
        let dt = (to - from) as f64 / 1e6;
        for id in self.rigs.keys().copied().collect::<Vec<_>>() {
            let v = &self.fleet.ships[&id].vehicle;
            let load = v.delivery(to)?;
            let r = self.rigs.get_mut(&id).unwrap();
            if let Some(reason) = r.advance(
                &self.definitions[&r.hardware],
                to - from,
                load.force_n.norm(),
            )? && !r.failed
            {
                self.failures.insert(id, reason.to_owned());
            }
            if let Some(&r_m) = down.get(&id) {
                if !r.failed || v.state()?.v_m_s != Vec3::zeros() {
                    r.spin = Vec3::zeros();
                    r.last_hit_us = Some(to);
                    self.failures.insert(id, "SURFACE_IMPACT".into());
                }
                let rest = Body {
                    r_m,
                    v_m_s: Vec3::zeros(),
                    mass_kg: load.end_kg,
                };
                solved.insert(id, rest);
                continue;
            }
            if let Some(Resolution::Moved {
                position_m,
                velocity_m_s,
                attitude,
                spin,
            }) = handoff.motion.remove(&id)
            {
                if !spin.norm().is_finite() || !(0.0..1e-9).contains(&(attitude.norm() - 1.).abs())
                {
                    return Err("invalid solved attitude".into());
                }
                r.orientation = attitude;
                r.spin = spin;
                r.clear_us = 0;
                solved.insert(
                    id,
                    Body {
                        r_m: position_m,
                        v_m_s: velocity_m_s,
                        mass_kg: load.end_kg,
                    },
                );
                continue;
            }
            if !ids.contains(&id) {
                if r.spin.norm_squared() > 0. {
                    r.orientation =
                        gravity_spatial::Rotation::from_scaled_axis(r.spin * dt) * r.orientation;
                    r.orientation.renormalize();
                }
                continue;
            }
            let b = v.state()?;
            let local = self.island.observe(id)?;
            if !agrees(&local.motion, &b, &origin) {
                return Err("divergent contact state".into());
            }
            let mid_kg = (load.start_kg + load.end_kg) * 0.5;
            self.match_mass(id, mid_kg)?;
            // Velocity Verlet splits smooth accelerations around Rapier's
            // contact drift. Only relative gravity is applied in this translating,
            // non-rotating frame. A force is never also integrated by free flight.
            let thrust = load.force_n / mid_kg;
            let relative = field.acceleration(0., &b) - field.acceleration(0., &origin);
            self.island.set_velocity(
                id,
                local.motion.velocity_m_s + (relative + thrust) * (dt * 0.5),
            )?;
            propulsion.insert(id, thrust);
            masses.insert(id, load.end_kg);
        }
        let hits = self.island.step(to - from, &BTreeMap::new())?;
        let mut live = BTreeSet::new();
        for hit in hits.into_iter().chain(handoff.contacts) {
            live.insert(hit.ids);
            if !self.incident.contains(&hit.ids) {
                self.contacts += 1
            }
            for id in hit.ids {
                if id == 0 || down.contains_key(&id) {
                    continue;
                }
                let rig = self.rigs.get_mut(&id).unwrap();
                rig.last_hit_us = Some(to);
                if hit.impulse_ns >= self.definitions[&rig.hardware].impulse_limit_ns && !rig.failed
                {
                    self.failures.insert(id, "IMPACT".into());
                }
            }
        }
        self.incident = live;
        for id in ids {
            let b = self.island.observe(id)?;
            let rig = self.rigs.get_mut(&id).unwrap();
            rig.orientation = rotation(b.orientation_xyzw)?;
            rig.spin = b.omega_rad_s;
            self.match_mass(id, masses[&id])?;
            let mut world = Body {
                r_m: b.motion.position_m.coords + end.r_m,
                v_m_s: b.motion.velocity_m_s + end.v_m_s,
                mass_kg: masses[&id],
            };
            let relative = field.acceleration(dt, &world) - field.acceleration(dt, &end);
            let velocity = b.motion.velocity_m_s + (relative + propulsion[&id]) * (dt * 0.5);
            self.island.set_velocity(id, velocity)?;
            world.v_m_s = velocity + end.v_m_s;
            solved.insert(id, world);
        }
        Ok(solved)
    }
    /// Resolve only the motion selected by an optional provider. The caller
    /// must transfer every interacting neighbor. This is a candidate cut,
    /// just like Model::arrive, so errors discard it as one transaction.
    pub fn arrive_with(
        &mut self,
        from: i64,
        out: &mut Emit,
        resolve: impl FnOnce(&Physical, i64) -> Result<Resolved, String>,
    ) -> Result<(), String> {
        if let Some(pop) = &mut self.survey {
            pop.advance(out.at())?
        }
        self.compile()?;
        let surveyed = self.surveyed()?;
        let handoff = resolve(self, out.at())?;
        let solved = self.step_physics(from, out.at(), handoff)?;
        self.fleet.arrive_with(out, solved)?;
        // The survey population does not interact with craft. Tell the pilot once.
        for id in self.surveyed()?.difference(&surveyed) {
            out.to(self.fleet.ships[id].owner, *id, "SURVEY_BAND", "", b"")?;
        }
        for (&id, reason) in &self.failures {
            let owner = self.fleet.ships[&id].owner;
            out.to(owner, id, reason, "", b"")?;
        }
        Ok(())
    }
}
impl Model for Physical {
    type Action = Action;
    type Control = Manual;
    fn validate(&self, at: i64) -> Result<(), String> {
        self.fleet.validate(at)?;
        if let Some(pop) = &self.survey {
            pop.validate(at)?
        }
        if self.rigs.len() != self.fleet.ships.len()
            || self.rigs.len() > 128
            || self.active_count() > self.limit
            || self.island.at_us() != at
            || self.island.frame() != FRAME
            || !self.failures.is_empty()
            || self.definitions.len() > 128
        {
            return Err("invalid physical cohort".into());
        }
        let origin = self.reference.at(at)?;
        for (&id, rig) in &self.rigs {
            let h = self
                .definitions
                .get(&rig.hardware)
                .ok_or("missing hull definition")?;
            rig.validate(h)?;
            let ship = self.fleet.ships.get(&id).ok_or("missing hull")?;
            if rig.failed && ship.vehicle.connected() {
                return Err("destroyed link remains active".into());
            }
        }
        for id in self.island.ids() {
            let solved = self.island.observe(id)?;
            let vehicle = &self
                .fleet
                .ships
                .get(&id)
                .ok_or("orphaned solver member")?
                .vehicle;
            let b = vehicle.state()?;
            if !agrees(&solved.motion, &b, &origin)
                || (self.island.mass(id)? - b.mass_kg).abs() > 1e-7 + 1e-10 * b.mass_kg
            {
                return Err("inconsistent solver cut".into());
            }
        }
        Ok(())
    }
    fn permit(&self, actor: Actor, slot: Slot, op: &Op<Action>) -> Option<Permit> {
        self.fleet.permit(actor, slot, op)
    }
    fn phase(a: &Action) -> Phase {
        Fleet::phase(a)
    }
    fn next(&self, from: i64, limit: i64) -> Result<i64, String> {
        let mut t = self
            .fleet
            .next(from, limit.min(from.saturating_add(TICK_US)))?;
        // A shorter interval rounds electrical heat differently, which can move a
        // failure again. Repeat until every craft agrees on the same boundary.
        loop {
            let limit = t;
            for (&id, rig) in &self.rigs {
                let v = &self.fleet.ships[&id].vehicle;
                let h = &self.definitions[&rig.hardware];
                // A wreck still drains its battery, but can no longer fail from heat.
                t = from + rig.next_power_edge(h, t - from)?;
                if rig.failed {
                    continue;
                }
                let load = v.delivery(t)?;
                let amount = ((rig.remainder + h.standby_mw * (t - from) as u64) / 1_000_000)
                    .min(rig.bus.ports[&h.source].units);
                let each = amount as f64 * 1000. / (t - from) as f64 / rig.cells.len() as f64;
                for (index, cell) in rig.cells.iter().enumerate() {
                    let heat = each
                        + h.engine_heat_fraction[index]
                            * h.engine_heat_w_per_n
                            * load.force_n.norm();
                    let max_temp = cell.core_k.max(cell.skin_k)
                        + heat * ((t - from) as f64 / 1e6) / cell.skin_j_k;
                    if max_temp >= h.failure_k
                        && let Some(dt) = {
                            let mut test = *cell;
                            test.advance(t - from, heat, h.failure_k)?
                        }
                    {
                        t = t.min(from + dt.max(1));
                    }
                }
            }
            if t == limit {
                return Ok(t);
            }
        }
    }
    fn arrive(&mut self, from: i64, out: &mut Emit) -> Result<(), String> {
        self.arrive_with(from, out, |_, _| Ok(Resolved::default()))
    }
    fn apply(
        &mut self,
        call: Call<Action>,
        action: &Action,
        out: &mut Emit,
    ) -> Result<&'static str, String> {
        let id = call.order.slot.entity;
        if matches!(action, Action::Valve { open: true }) && self.rigs[&id].failed {
            return Ok("REPAIR_REQUIRED");
        }
        if let Action::Donate { to, .. } = action
            && (self.is_grounded(id) || self.is_grounded(*to))
        {
            return Ok("UNAVAILABLE");
        }
        let result = self.fleet.apply(call, action, out)?;
        if result == "TRANSFERRED"
            && let Action::Donate { to, .. } = action
        {
            let origin = self.reference.at(out.at())?;
            for body in [id, *to] {
                if self.is_active(body) {
                    let state = self.fleet.ships[&body].vehicle.state()?;
                    self.match_mass(body, state.mass_kg)?;
                    self.island.set_velocity(body, state.v_m_s - origin.v_m_s)?;
                }
            }
        }
        Ok(result)
    }
    fn control(
        &mut self,
        slot: Slot,
        value: Option<&Manual>,
        out: &mut Emit,
    ) -> Result<bool, String> {
        self.fleet.control(slot, value, out)
    }
    fn neutral(value: &Manual) -> bool {
        Fleet::neutral(value)
    }
    fn resolve(&mut self, phase: Phase, out: &mut Emit) -> Result<(), String> {
        if phase == Phase::Invalidate {
            for (id, _) in std::mem::take(&mut self.failures) {
                let ship = self.fleet.ships.get_mut(&id).unwrap();
                let mut records = vec![];
                ship.vehicle.set_feed(false, &mut records)?;
                self.rigs.get_mut(&id).unwrap().failed = true;
                for r in records {
                    out.to(
                        ship.owner,
                        id,
                        &r.state,
                        &r.plan,
                        &bincode::serialize(&r).map_err(|e| e.to_string())?,
                    )?;
                }
            }
        }
        self.fleet.resolve(phase, out)
    }
}

pub fn fixture(
    epoch: i64,
    actors: u32,
    active: u32,
    members: u32,
    access: gravity_fleet::Access,
) -> Result<Physical, String> {
    if active > actors {
        return Err("active count exceeds population".into());
    }
    let mut fleet = gravity_fleet::formation(epoch, actors, access)?;
    let origin = fleet.ships[&1].vehicle.state()?;
    let reference = Reference {
        epoch,
        orbit: origin,
        mu: fleet.ships[&1].vehicle.mu_m3_s2,
    };
    let hardware = rig::beam(members, 960.)?;
    let mut rigs = BTreeMap::new();
    for (&id, ship) in &mut fleet.ships {
        let hold = id <= active as u64;
        if hold {
            let angle = (id - 1) as f64 * 8. / origin.r_m.norm();
            let (s, c) = angle.sin_cos();
            ship.vehicle.set_motion(
                Vec3::new(c, s, 0.) * origin.r_m.norm(),
                Vec3::new(-s, c, 0.) * origin.v_m_s.norm(),
            )?;
        }
        rigs.insert(id, hardware.install(1, hold)?);
    }
    Physical::new(fleet, reference, [(1, hardware)].into(), rigs)
}
