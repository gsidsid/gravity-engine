//! Optional physical composition. Timers, free flight and isolated mechanisms
//! have no dependency on this integration. Only contact cohorts use Rapier.
mod around;
pub use around::Around;
pub mod breakup;
pub mod damage;
mod hull;
mod manifest;
pub mod outside;
pub use manifest::Way;
pub use outside::{Outline, Region};
pub mod rig;
pub mod touch;
pub mod traffic;
use damage::{BEAT_US, Blow, Damage, Wear};
use gravity_authority::{Actor, Call, Emit, Model, Op, Permit, Slot};
use gravity_contact::Island;
use gravity_dynamics::{Body, Field, PointMass, attractor::Attractor, coast};
use gravity_fleet::{Action, Fleet, Manual};
use gravity_runtime::Phase;
use gravity_spatial::{Motion, Point, Vec3, rotation};
use hull::{Compiled, Hull};
use rig::{Hardware, Rig};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};
use std::sync::Arc;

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
/// A world where one hard hit or one hot part loses the whole ship.
pub type Physical = Space<()>;
/// A world where hits and heat wear down the parts they reach.
pub type Damaged = Space<Damage>;

/// Use it through [`Physical`] or [`Damaged`].
#[derive(Clone, Serialize, Deserialize)]
#[serde(bound(deserialize = "W: Wear"))]
pub struct Space<W> {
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
    compiled: BTreeMap<u64, Arc<Compiled>>,
    /// Hulls that differ from their design: broken ships and wrecks.
    #[serde(skip)]
    hulls: BTreeMap<u64, Hull>,
    incident: BTreeSet<[u64; 2]>,
    failures: BTreeMap<u64, String>,
    /// Last, so that a plain world keeps the bytes it had before damage existed.
    wear: W,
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
            hulls: Default::default(),
            incident: Default::default(),
            failures: Default::default(),
            wear: (),
        };
        world.compile()?;
        world.validate(reference.epoch)?;
        for (&id, r) in &world.rigs.clone() {
            if r.hold {
                world.promote(id)?;
            }
        }
        Ok(world)
    }
    /// The same world from now on with damage by degrees. No earlier hit was
    /// recorded, so every part starts sound. Lost ships stay lost.
    pub fn with_damage(self) -> Damaged {
        self.with(|()| Damage::default())
    }
}
impl Damaged {
    /// The harmed ships of this world.
    pub fn damage(&self) -> &Damage {
        &self.wear
    }
}
impl<W> Space<W> {
    /// The same world with another last field.
    fn with<V>(self, change: impl FnOnce(W) -> V) -> Space<V> {
        Space {
            fleet: self.fleet,
            reference: self.reference,
            definitions: self.definitions,
            rigs: self.rigs,
            survey: self.survey,
            contacts: self.contacts,
            promotions: self.promotions,
            retirements: self.retirements,
            limit: self.limit,
            island: self.island,
            compiled: self.compiled,
            hulls: self.hulls,
            incident: self.incident,
            failures: self.failures,
            wear: change(self.wear),
        }
    }
}
impl<W: Wear> Space<W> {
    /// What this world keeps about damage.
    pub fn wear(&self) -> &W {
        &self.wear
    }
    pub fn active_count(&self) -> usize {
        self.island
            .ids()
            .filter(|id| self.rigs.contains_key(id))
            .count()
    }
    pub fn is_active(&self, id: u64) -> bool {
        self.island.ids().any(|key| key == id)
    }
    /// A craft that reached the primary. It failed there and rests in the
    /// primary's frame with its remaining stock aboard, outside flight and contact.
    /// Free fall never has exactly the velocity of the ground at a cut, so no saved
    /// field is needed. A round primary does not turn. A body that is not round does.
    pub fn is_grounded(&self, id: u64) -> bool {
        self.rigs.get(&id).is_some_and(|r| r.failed)
            && self
                .fleet
                .ships
                .get(&id)
                .and_then(|s| Some((s.vehicle.now(), s.vehicle.state().ok()?)))
                .is_some_and(|(now, b)| {
                    let ground = self.wear.body().map(|body| {
                        let omega = body.omega_rad_s(&body.attitude(now, 0.));
                        omega.cross(&b.r_m)
                    });
                    b.v_m_s == ground.unwrap_or_default()
                })
    }
    /// Craft that reach into the band of the separated survey population.
    fn surveyed(&self) -> Result<BTreeSet<u64>, String> {
        let mut inside = BTreeSet::new();
        if let Some(survey) = &self.survey {
            for &id in self.rigs.keys() {
                let body = self.fleet.ships[&id].vehicle.state()?;
                if body.r_m.norm() + self.hull(id).bound_m >= survey.min_radius_m {
                    inside.insert(id);
                }
            }
        }
        Ok(inside)
    }
    /// No part of this ship is farther from its center of mass. A restored world knows
    /// it after its first tick.
    pub fn radius_m(&self, id: u64) -> Option<f64> {
        let design = self.compiled.get(&self.rigs.get(&id)?.hardware)?;
        // A broken ship is only as large as the hull that is left.
        Some(self.hulls.get(&id).unwrap_or(&design.hull).bound_m)
    }
    fn compile(&mut self) -> Result<(), String> {
        if !self.compiled.is_empty() {
            return Ok(());
        }
        let mut compiled = BTreeMap::new();
        for (&id, h) in &self.definitions {
            compiled.insert(id, Arc::new(h.compile()?));
        }
        for r in self.rigs.values() {
            compiled.get(&r.hardware).ok_or("unresolved hardware")?;
        }
        self.compiled = compiled;
        self.prepare_hulls()?;
        for &id in self.rigs.keys() {
            let ship = &self
                .fleet
                .ships
                .get(&id)
                .ok_or("unresolved vehicle")?
                .vehicle;
            if (ship.dry_kg - self.hull(id).dry.mass()).abs() > ship.dry_kg * 1e-10
                || ship.mu_m3_s2 != self.reference.mu
            {
                return Err("assembly mass or field mismatch".into());
            }
        }
        Ok(())
    }
    fn promote(&mut self, id: u64) -> Result<(), String> {
        if self.is_active(id) {
            return Ok(());
        }
        if self.active_count() >= self.limit {
            return Err("CONTACT_CAPACITY".into());
        }
        self.promote_ship(id)?;
        self.promotions += 1;
        Ok(())
    }
    /// Wrecks that may reach the primary leave before they do.
    fn drop_fallen(&mut self, from: i64, until: i64) -> Result<(), String> {
        let Some(all) = self.wear.damage() else {
            return Ok(());
        };
        let dt = (until - from) as f64 / 1e6;
        let pull = self.strongest_m_s2();
        let low = all.wreckage.wrecks().iter().filter(|(id, w)| {
            let radius = self.hull(**id).bound_m;
            self.reaches(from, &w.body, radius, dt, pull).is_some()
        });
        for id in low.map(|(&id, _)| id).collect::<Vec<_>>() {
            self.drop_wreck(id, breakup::Why::Surface, from)?;
        }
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
    ) -> Result<BTreeMap<u64, Vec3>, String> {
        let dt = (until - from) as f64 / 1e6;
        let gravity = self.strongest_m_s2();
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
            let radius = self.hull(id).bound_m;
            let amax =
                gravity + v.engine.exhaust_m_s * v.engine.flow_mg_s as f64 / (1e6 * v.dry_kg);
            let pad = 0.5 * amax * dt * dt;
            if let Some(rest) = self.reaches(from, &body, radius, dt, amax) {
                // This model has no surface to land on. Only this craft is lost.
                down.insert(id, rest);
                continue;
            }
            if r.hold {
                awake.insert(id);
            }
            envelopes.push((id, body, radius + pad));
        }
        let wrecks = self.wear.damage().map(|d| d.wreckage.wrecks());
        for (&id, w) in wrecks.into_iter().flatten() {
            // A wreck stays in contact as long as it is solid.
            awake.insert(id);
            let radius = self.hull(id).bound_m;
            envelopes.push((id, w.body, radius + 0.5 * gravity * dt * dt));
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
        for &id in down.keys() {
            if self.is_active(id) {
                self.island.remove(id)?;
                self.retirements += 1;
            }
        }
        for id in awake.iter().copied() {
            if self.rigs.contains_key(&id) {
                self.promote(id)?
            }
        }
        let mut retire = vec![];
        for id in self.island.ids() {
            let Some(r) = self.rigs.get_mut(&id) else {
                continue;
            };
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
            let hull = self.hull(id);
            let props = self.definitions[&r.hardware].wet(hull, kg.max(hull.dry.mass()))?;
            self.island.refresh_mass(id, props, r.spin)?;
        }
        Ok(())
    }
    fn step_physics(&mut self, from: i64, to: i64) -> Result<BTreeMap<u64, Body>, String> {
        if from != self.island.at_us() || !(1..=TICK_US).contains(&(to - from)) {
            return Err("stale contact epoch".into());
        }
        if to - self.reference.epoch > ARC_US {
            self.reference.orbit = self.reference.at(from)?;
            self.reference.epoch = from;
        }
        let origin = self.origin(from)?;
        let end = self.origin_after(from, to)?;
        self.drop_fallen(from, to)?;
        let down = self.protect(from, to, origin)?;
        let (ids, wrecks) = self
            .island
            .ids()
            .partition::<BTreeSet<_>, _>(|id| self.rigs.contains_key(id));
        let primary = self.wear.body().cloned();
        let point = PointMass(self.reference.mu);
        let pull = |t: f64, b: &Body| match &primary {
            None => point.acceleration(t, b),
            Some(body) => body.pull(from, t, b.r_m),
        };
        let mut propulsion = BTreeMap::new();
        let mut masses = BTreeMap::new();
        let mut solved = BTreeMap::new();
        let dt = (to - from) as f64 / 1e6;
        for id in self.rigs.keys().copied().collect::<Vec<_>>() {
            let v = &self.fleet.ships[&id].vehicle;
            let load = v.delivery(to)?;
            let resting = self.is_grounded(id);
            let r = self.rigs.get_mut(&id).unwrap();
            let def = &self.definitions[&r.hardware];
            let thrust_n = load.force_n.norm();
            let failure = match self.wear.damage_mut() {
                None => r.advance(def, to - from, thrust_n)?,
                Some(all) => {
                    let mut burnt = vec![];
                    let harm = all.ship(id);
                    let power = r.advance_parts(def, to - from, thrust_n, harm, &mut burnt)?;
                    let beats = to.div_euclid(BEAT_US) - from.div_euclid(BEAT_US);
                    let hot = (beats > 0).then(|| damage::heat(r, def, beats)).flatten();
                    if hot.is_some() || !burnt.is_empty() {
                        let record = all.open(id, r.cells.len(), v.engine.exhaust_m_s);
                        record.cook(&hot.unwrap_or_default());
                        burnt.iter().for_each(|&part| record.burn_through(part));
                        power.or(record.lost(def).then_some("OVERHEAT"))
                    } else {
                        power
                    }
                }
            };
            if let Some(reason) = failure
                && !r.failed
            {
                self.failures.insert(id, reason.to_owned());
            }
            if let Some(&r_m) = down.get(&id) {
                if !resting {
                    r.spin = Vec3::zeros();
                    r.last_hit_us = Some(to);
                    self.failures.insert(id, "SURFACE_IMPACT".into());
                    if let Some(all) = self.wear.damage_mut() {
                        all.open(id, r.cells.len(), v.engine.exhaust_m_s).crush();
                    }
                }
                let (mut r_m, mut v_m_s) = (r_m, Vec3::zeros());
                if let Some(body) = &primary {
                    let turn;
                    (turn, r_m, v_m_s) = around::carry(body, from, to, r_m);
                    r.orientation = turn * r.orientation;
                    r.orientation.renormalize();
                    r.spin = body.omega_rad_s(&body.attitude(to, 0.));
                }
                let rest = Body {
                    r_m,
                    v_m_s,
                    mass_kg: load.end_kg,
                };
                solved.insert(id, rest);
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
            let relative = pull(0., &b) - pull(0., &origin);
            self.island.set_velocity(
                id,
                local.motion.velocity_m_s + (relative + thrust) * (dt * 0.5),
            )?;
            propulsion.insert(id, thrust);
            masses.insert(id, load.end_kg);
        }
        for &id in &wrecks {
            let local = self.island.observe(id)?.motion;
            let b = self.wear.damage().ok_or("no wreckage")?.wreckage.wrecks()[&id].body;
            if !agrees(&local, &b, &origin) {
                return Err("divergent wreck state".into());
            }
            let relative = pull(0., &b) - pull(0., &origin);
            let velocity = local.velocity_m_s + relative * (dt * 0.5);
            self.island.set_velocity(id, velocity)?;
        }
        self.coast_wrecks(dt)?;
        let hits = self.island.step(to - from, &BTreeMap::new())?;
        let mut live = BTreeSet::new();
        for hit in hits {
            live.insert(hit.ids);
            if !self.incident.contains(&hit.ids) {
                self.contacts += 1
            }
            if self.wear.damage().is_some() {
                self.strike(hit.ids, hit.impulse_ns, to)?;
                continue;
            }
            for id in hit.ids {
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
            let relative = pull(dt, &world) - pull(dt, &end);
            let velocity = b.motion.velocity_m_s + (relative + propulsion[&id]) * (dt * 0.5);
            self.island.set_velocity(id, velocity)?;
            world.v_m_s = velocity + end.v_m_s;
            solved.insert(id, world);
        }
        for id in wrecks {
            let b = self.island.observe(id)?;
            let all = self.wear.damage_mut().ok_or("no wreckage")?;
            let w = all.wreckage.wrecks.get_mut(&id).ok_or("unknown wreck")?;
            w.orientation = rotation(b.orientation_xyzw)?;
            w.spin = b.omega_rad_s;
            w.body.r_m = b.motion.position_m.coords + end.r_m;
            w.body.v_m_s = b.motion.velocity_m_s + end.v_m_s;
            let relative = pull(dt, &w.body) - pull(dt, &end);
            let velocity = b.motion.velocity_m_s + relative * (dt * 0.5);
            w.body.v_m_s = velocity + end.v_m_s;
            self.island.set_velocity(id, velocity)?;
        }
        if primary.is_some() {
            (self.reference.epoch, self.reference.orbit) = (to, end);
        }
        Ok(solved)
    }
    /// Both ships take the blow where they touch. The hull shapes joined for the
    /// solver do not name parts, so the part is found from the point.
    fn strike(&mut self, ids: [u64; 2], impulse_ns: f64, at_us: i64) -> Result<(), String> {
        let mut touch = None;
        for (side, id) in ids.into_iter().enumerate() {
            let wreck = self.is_wreck(id);
            let hardware = if let Some(rig) = self.rigs.get_mut(&id) {
                rig.last_hit_us = Some(at_us);
                rig.hardware
            } else {
                self.wear.damage().ok_or("no wreckage")?.wreckage.wrecks()[&id].hardware
            };
            let def = &self.definitions[&hardware];
            if Blow::severity(impulse_ns, def) <= 0. {
                continue;
            }
            let (point, normal) = match touch {
                Some(t) => t,
                None => *touch.insert(self.touch(ids)?),
            };
            let datum = self.island.datum(id)?;
            // The normal points from the first ship to the second.
            let out = if side == 0 { normal } else { -normal };
            let blow = Blow {
                point_m: datum.inverse_transform_point(&point),
                normal: datum.inverse_transform_vector(&out),
                impulse_ns,
                at_us,
            };
            let all = self.wear.damage_mut().ok_or("no damage record")?;
            if wreck {
                let wreck = all.wreckage.wrecks.get_mut(&id).ok_or("unknown wreck")?;
                wreck.strike(def, &blow);
                continue;
            }
            let rig = &self.rigs[&id];
            let speed = self.fleet.ships[&id].vehicle.engine.exhaust_m_s;
            let record = all.open(id, rig.cells.len(), speed);
            record.strike(def, &blow);
            if !rig.failed && record.lost(def) {
                self.failures.insert(id, "IMPACT".into());
            }
        }
        Ok(())
    }
    /// The hardest pressed point between two ships. Ships that met and parted
    /// within the step have none, so take the middle between them.
    fn touch(&self, ids: [u64; 2]) -> Result<(Point, Vec3), String> {
        let points = self.island.manifolds().unwrap_or_default();
        let hardest = points
            .into_iter()
            .filter(|p| p.ids == ids)
            .reduce(|a, b| if b.impulse_ns > a.impulse_ns { b } else { a });
        if let Some(p) = hardest {
            return Ok((p.point_m, p.normal));
        }
        let [a, b] = [ids[0], ids[1]].map(|id| self.island.observe(id));
        let (a, b) = (a?.motion.position_m, b?.motion.position_m);
        let along = (b - a).try_normalize(1e-9).unwrap_or_else(Vec3::x);
        Ok((nalgebra::center(&a, &b), along))
    }
    /// Bring each engine in line with its damage once the interval is over.
    fn throttle_worn(&mut self, out: &mut Emit) -> Result<(), String> {
        let Some(all) = self.wear.damage_mut() else {
            return Ok(());
        };
        for (&id, record) in &mut all.ships {
            let due = record.thrust_due(&self.definitions[&self.rigs[&id].hardware]);
            if due == record.thrust {
                continue;
            }
            record.thrust = due;
            let ship = self.fleet.ships.get_mut(&id).unwrap();
            let v = &mut ship.vehicle;
            v.engine.exhaust_m_s = damage::exhaust(record.exhaust_m_s, due);
            v.revision = v
                .revision
                .checked_add(1)
                .ok_or("trajectory revision exhausted")?;
            if due == 0 {
                let mut records = vec![];
                v.set_feed(false, &mut records)?;
                out.to(ship.owner, id, "ENGINE_LOST", "", b"")?;
                tell(out, ship.owner, id, records)?;
            }
        }
        Ok(())
    }
    /// An engine worn down to nothing cannot be opened again.
    fn dead_engine(&self, id: u64) -> bool {
        let record = self.wear.damage().and_then(|d| d.ship(id));
        record.is_some_and(|r| r.thrust == 0)
    }
}
/// The most craft in one world.
const MOST: usize = 128;
fn tell(
    out: &mut Emit,
    owner: Actor,
    id: u64,
    records: Vec<gravity_flight::Record>,
) -> Result<(), String> {
    for r in records {
        out.to(
            owner,
            id,
            &r.state,
            &r.plan,
            &bincode::serialize(&r).map_err(|e| e.to_string())?,
        )?;
    }
    Ok(())
}
impl<W: Wear> Model for Space<W> {
    type Action = Action;
    type Control = Manual;
    fn validate(&self, at: i64) -> Result<(), String> {
        self.fleet.validate(at)?;
        if let Some(pop) = &self.survey {
            pop.validate(at)?
        }
        if self.rigs.len() != self.fleet.ships.len()
            || self.rigs.len() > MOST
            || self.active_count() > self.limit
            || self.island.at_us() != at
            || self.island.frame() != FRAME
            || !self.failures.is_empty()
            || self.definitions.len() > 128
        {
            return Err("invalid physical cohort".into());
        }
        if let Some(all) = self.wear.damage() {
            all.validate(&self.rigs, |id| {
                let ship = self.fleet.ships.get(&id);
                ship.map_or(f64::NAN, |s| s.vehicle.engine.exhaust_m_s)
            })?;
        }
        if let Some(all) = self.wear.damage() {
            let parts = |h: u64| Some(self.definitions.get(&h)?.dry.parts().len());
            let active = |id| self.is_active(id);
            let ship = |id| self.rigs.contains_key(&id);
            all.wreckage.validate(parts, active, ship)?;
            if self.rigs.keys().any(|&id| id >= breakup::FIRST_WRECK) {
                return Err("a ship has the number of a wreck".into());
            }
        }
        if let Some(body) = self.wear.body() {
            if self.survey.is_some()
                || body.mu_m3_s2() != self.reference.mu
                || self.fleet.primary_radius_m != body.shape().inner_radius_m().max(1.)
            {
                return Err("the world does not fit its body".into());
            }
            for ship in self.fleet.ships.values() {
                ship.vehicle.fits(body)?;
            }
        }
        let origin = self.origin(at)?;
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
            let wreck = self
                .wear
                .damage()
                .and_then(|d| d.wreckage.wrecks().get(&id));
            let b = match (self.fleet.ships.get(&id), wreck) {
                (Some(ship), _) => ship.vehicle.state()?,
                (None, Some(w)) => w.body,
                _ => return Err("orphaned solver member".into()),
            };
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
                let worn = self.wear.damage().and_then(|d| d.ship(id));
                let held = worn.map_or(rig.cells.len(), |r| r.held());
                let each = amount as f64 * 1000. / (t - from) as f64 / held as f64;
                for (index, cell) in rig.cells.iter().enumerate() {
                    if worn.is_some_and(|r| r.parts[index].destroyed() || r.is_away(index)) {
                        continue;
                    }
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
        if let Some(pop) = &mut self.survey {
            pop.advance(out.at())?
        }
        self.compile()?;
        if let Some(all) = self.wear.damage_mut() {
            all.wreckage.forget(from);
        }
        let surveyed = self.surveyed()?;
        let solved = self.step_physics(from, out.at())?;
        let primary = self.wear.body().map(|body| body as &dyn Attractor);
        self.fleet.arrive_around(primary, out, solved)?;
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
    fn apply(
        &mut self,
        call: Call<Action>,
        action: &Action,
        out: &mut Emit,
    ) -> Result<&'static str, String> {
        let id = call.order.slot.entity;
        if matches!(action, Action::Valve { open: true })
            && (self.rigs[&id].failed || self.dead_engine(id))
        {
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
            let origin = self.origin(out.at())?;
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
    fn members(&self) -> Vec<u64> {
        // Ships have the lower numbers, so these stay in order.
        let wrecks = self.wear.damage().map(|d| d.wreckage.wrecks().keys());
        let ships = self.rigs.keys();
        ships.chain(wrecks.into_iter().flatten()).copied().collect()
    }
    fn room(&self) -> usize {
        MOST.saturating_sub(self.rigs.len())
    }
    fn size(&self, ids: &[u64]) -> usize {
        // The oldest wrecks make room for others.
        ids.iter().filter(|id| self.rigs.contains_key(id)).count()
    }
    fn region(&self, now: i64, ids: &[u64]) -> Result<Self, String> {
        self.along(now, self.centre(ids)?)
    }
    fn depart(&mut self, ids: &[u64], guide: bool) -> Result<(Vec<u8>, Vec<Actor>), String> {
        let ids: Vec<u64> = ids.iter().copied().filter(|&id| !self.gone(id)).collect();
        if ids.is_empty() {
            return Err("nothing left to move".into());
        }
        let company = self.company(&ids)?;
        let touching = self.touching(&company, guide)?;
        let load = self.load(&ids, &company, guide)?;
        let mut body = bincode::serialize(&load).map_err(|e| e.to_string())?;
        self.incident
            .retain(|pair| !pair.iter().any(|id| company.contains(id)));
        if let Some(touching) = touching {
            bincode::serialize_into(&mut body, &touching).map_err(|e| e.to_string())?;
        }
        Ok((body, load.owners()))
    }
    fn admit(&mut self, mut body: &[u8], left: i64, now: i64) -> Result<(), String> {
        self.compile()?;
        let load = bincode::deserialize_from(&mut body).map_err(|e| e.to_string())?;
        let touching = if body.is_empty() {
            None
        } else {
            Some(bincode::deserialize(body).map_err(|e| e.to_string())?)
        };
        self.unload(load, touching, left, now)
    }
    fn resolve(&mut self, phase: Phase, out: &mut Emit) -> Result<(), String> {
        if phase == Phase::Invalidate {
            for (id, _) in std::mem::take(&mut self.failures) {
                let ship = self.fleet.ships.get_mut(&id).unwrap();
                let mut records = vec![];
                ship.vehicle.set_feed(false, &mut records)?;
                self.rigs.get_mut(&id).unwrap().failed = true;
                tell(out, ship.owner, id, records)?;
            }
            self.break_up(out)?;
            self.throttle_worn(out)?;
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
