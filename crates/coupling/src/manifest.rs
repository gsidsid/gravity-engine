//! Complete physics handoff at an existing cut. The account coordinator owns
//! the transfer ticket, epochs, sensor aliases, and spatial admission policy.
//! Call inside a proposed transaction. These functions cannot evict a contact.
use super::*;
use crate::breakup::{Wreck, Wreckage};
use crate::damage::Record;
use gravity_fleet::Ship;
use gravity_flight::Vehicle;
use gravity_spatial::Rotation;
use std::collections::btree_map::Entry;

impl Physical {
    pub fn withdraw(&mut self, id: u64) -> Result<(Ship, Rig), String> {
        let ship = self.fleet.ships.get(&id).ok_or("unknown vehicle")?;
        let rig = self.rigs.get(&id).ok_or("missing equipment")?;
        if rig.hold
            || self.now() != ship.vehicle.now()
            || ship.vehicle.burning() && ship.vehicle.active().is_none()
        {
            return Err("ACTIVE_CONTROL".into());
        }
        self.lift(id)
    }
}
impl<W: Wear> Space<W> {
    /// Take a craft out, with the pilot's hand still on the controls.
    fn lift(&mut self, id: u64) -> Result<(Ship, Rig), String> {
        if self.is_active(id)
            || self.incident.iter().any(|pair| pair.contains(&id))
            || self.failures.contains_key(&id)
        {
            return Err("CONTACT_CUSTODY".into());
        }
        let ship = self.fleet.ships.get(&id).ok_or("unknown vehicle")?;
        let endowment = self
            .fleet
            .fuel_endowment_mg
            .checked_sub(ship.vehicle.fuel_mg())
            .and_then(|f| f.checked_sub(ship.vehicle.spent_mg()))
            .ok_or("fuel endowment underflow")?;
        self.fleet.fuel_endowment_mg = endowment;
        Ok((
            self.fleet.ships.remove(&id).unwrap(),
            self.rigs.remove(&id).unwrap(),
        ))
    }
    pub fn now(&self) -> i64 {
        self.island.at_us()
    }

    pub fn install(&mut self, id: u64, ship: Ship, rig: Rig) -> Result<(), String> {
        if ship.vehicle.burning() && ship.vehicle.active().is_none() {
            return Err("ACTIVE_CONTROL".into());
        }
        self.enter(id, ship, rig, None)
    }
    fn enter(
        &mut self,
        id: u64,
        ship: Ship,
        rig: Rig,
        record: Option<Record>,
    ) -> Result<(), String> {
        if id == 0
            || self.wear.damage().is_some() && id >= breakup::FIRST_WRECK
            || self.fleet.ships.contains_key(&id)
            || self.rigs.contains_key(&id)
            || self.is_active(id)
            || self.rigs.len() >= 128
            || rig.hold
        {
            return Err("admission conflict or capacity".into());
        }
        let h = self
            .definitions
            .get(&rig.hardware)
            .ok_or("unresolved hardware")?;
        let v = &ship.vehicle;
        v.validate()?;
        h.validate()?;
        rig.validate(h)?;
        let props = match self.compiled.get(&rig.hardware) {
            Some(ready) => ready.clone(),
            None => Arc::new(h.compile()?),
        };
        let left = record.as_ref().filter(|r| r.broken());
        let left = left.map(|r| props.hull(&r.attached())).transpose()?;
        let dry_kg = left.as_ref().unwrap_or(&props.hull).dry.mass();
        if self.now() != v.now()
            || self.reference.mu != v.mu_m3_s2
            || (v.dry_kg - dry_kg).abs() > v.dry_kg * 1e-10
            || rig.failed && v.connected()
        {
            return Err("incompatible field, time, controls or hardware".into());
        }
        let mut fleet = self.fleet.clone();
        fleet.fuel_endowment_mg = fleet
            .fuel_endowment_mg
            .checked_add(v.fuel_mg())
            .and_then(|f| f.checked_add(v.spent_mg()))
            .ok_or("fuel endowment overflow")?;
        fleet.ships.insert(id, ship);
        fleet.validate(self.now())?;
        self.fleet = fleet;
        if !self.compiled.is_empty() {
            self.compiled.insert(rig.hardware, props);
        }
        self.rigs.insert(id, rig);
        if let Some(hull) = left {
            self.hulls.insert(id, hull);
        }
        if let (Some(record), Some(all)) = (record, self.wear.damage_mut()) {
            all.ships.insert(id, record);
        }
        Ok(())
    }

    /// An empty region that will move along `orbit`. Craft enter through passages.
    pub fn along(&self, at_us: i64, orbit: Body) -> Result<Self, String> {
        let fleet = Fleet {
            ships: BTreeMap::new(),
            scopes: BTreeMap::new(),
            fuel_endowment_mg: 0,
            transfer_heat_j: 0.,
            ..self.fleet.clone()
        };
        let reference = Reference {
            epoch: at_us,
            orbit,
            mu: self.reference.mu,
        };
        let region = Physical::new(fleet, reference, BTreeMap::new(), BTreeMap::new())?;
        let mut region = region.wearing::<W>();
        region.limit = self.limit;
        if let Some(all) = region.wear.damage_mut() {
            all.wreckage = Wreckage::elsewhere();
        }
        Ok(region)
    }
    /// The orbit through the common centre of these craft, for a new region.
    pub fn centre(&self, ids: &[u64]) -> Result<Body, String> {
        let mut sum = Body {
            r_m: Vec3::zeros(),
            v_m_s: Vec3::zeros(),
            mass_kg: 0.,
        };
        for id in ids {
            let wreck = self.wear.damage().and_then(|d| d.wreckage.wrecks().get(id));
            let body = match (self.fleet.ships.get(id), wreck) {
                (Some(ship), _) => ship.vehicle.state()?,
                (_, Some(w)) => w.body,
                _ => return Err("unknown vehicle".into()),
            };
            sum.r_m += body.r_m * body.mass_kg;
            sum.v_m_s += body.v_m_s * body.mass_kg;
            sum.mass_kg += body.mass_kg;
        }
        if sum.mass_kg <= 0. {
            return Err("empty region".into());
        }
        sum.r_m /= sum.mass_kg;
        sum.v_m_s /= sum.mass_kg;
        Ok(sum)
    }
    pub(super) fn load(&mut self, ids: &[u64], guide: bool) -> Result<Load<W>, String> {
        let mut load = Load {
            guide: guide.then_some(self.reference),
            craft: Vec::with_capacity(ids.len()),
            definitions: BTreeMap::new(),
            scopes: BTreeMap::new(),
            wear: self.wear_of(ids)?,
        };
        for w in load
            .wear
            .damage()
            .into_iter()
            .flat_map(|d| d.wreckage.wrecks().values())
        {
            let hardware = &self.definitions[&w.hardware];
            load.definitions.insert(w.hardware, hardware.clone());
        }
        for &id in ids {
            if load.takes(id) {
                continue;
            }
            let (ship, rig) = self.lift(id)?;
            if rig.hold {
                return Err("ACTIVE_CONTROL".into());
            }
            if let Some(scope) = self.fleet.scopes.get(&ship.owner) {
                load.scopes.insert(ship.owner, scope.clone());
            }
            let hardware = &self.definitions[&rig.hardware];
            load.definitions.insert(rig.hardware, hardware.clone());
            load.craft.push((id, ship, rig));
        }
        Ok(load)
    }
    /// Take out the damage of these craft, and the wrecks that go with them. A wreck
    /// follows the craft nearest to it, so the last craft to leave take all of them.
    fn wear_of(&mut self, ids: &[u64]) -> Result<W, String> {
        let mut wear = W::default();
        let (Some(all), Some(load)) = (self.wear.damage_mut(), wear.damage_mut()) else {
            return Ok(wear);
        };
        let mut places = vec![];
        for (&id, ship) in &self.fleet.ships {
            places.push((id, ship.vehicle.state()?.r_m));
        }
        let goes = |w: &Wreck| {
            let far = places.iter().map(|(id, r)| ((r - w.body.r_m).norm(), id));
            let nearest = far.min_by(|a, b| a.0.total_cmp(&b.0));
            nearest.is_some_and(|(_, id)| ids.contains(id))
        };
        let going = all.wreckage.wrecks().iter();
        let going = going
            .filter(|(id, w)| ids.contains(id) || goes(w))
            .map(|(&id, _)| id);
        let going = going.collect::<BTreeSet<_>>();
        // What touches stays together.
        let torn = |[a, b]: &[u64; 2]| going.contains(a) != going.contains(b);
        if self.incident.iter().any(torn) {
            return Err("CONTACT_CUSTODY".into());
        }
        for id in ids {
            if let Some(record) = all.ships.remove(id) {
                load.ships.insert(*id, record);
            }
            self.hulls.remove(id);
        }
        for id in &going {
            self.hulls.remove(id);
            if self.island.ids().any(|k| k == *id) {
                self.island.remove(*id)?;
            }
        }
        self.incident.retain(|[a, _]| !going.contains(a));
        let all_go = places.iter().all(|(id, _)| ids.contains(id));
        load.wreckage = all.wreckage.part(&going, ids, all_go);
        Ok(wear)
    }
    pub(super) fn unload(&mut self, load: Load<W>, left: i64, now: i64) -> Result<(), String> {
        let bytes = |h: &Hardware| bincode::serialize(h).map_err(|e| e.to_string());
        for (id, hardware) in load.definitions {
            match self.definitions.get(&id) {
                Some(own) if bytes(own)? != bytes(&hardware)? => {
                    return Err("two different definitions with one id".into());
                }
                Some(_) => {}
                None => {
                    self.definitions.insert(id, hardware);
                }
            }
        }
        // A new region had no design to prepare until now.
        self.compile()?;
        for (&id, hardware) in &self.definitions {
            if let Entry::Vacant(new) = self.compiled.entry(id) {
                new.insert(Arc::new(hardware.compile()?));
            }
        }
        self.fleet.scopes.extend(load.scopes);
        let way = Way::along(&load.guide.unwrap_or(self.reference), left, now)?;
        let mut wear = load.wear;
        let later = |t: i64| t - left + now;
        for (id, mut ship, mut rig) in load.craft {
            way.take(&mut ship.vehicle, &mut rig)?;
            let mut record = wear.damage_mut().and_then(|d| d.ships.remove(&id));
            if let Some(record) = &mut record {
                record.shift(now - left);
            }
            self.enter(id, ship, rig, record)?;
        }
        if let (Some(load), Some(all)) = (wear.damage(), self.wear.damage_mut()) {
            all.wreckage.join(&load.wreckage);
        }
        let wrecks = wear.damage_mut().map(|d| d.wreckage.unpack());
        for (id, mut w) in wrecks.into_iter().flatten() {
            if left != now {
                w.body = way.body(&w.body);
                (w.orientation, w.spin) = way.turned(w.orientation, w.spin);
                w.born_us = later(w.born_us);
                w.marks.iter_mut().for_each(|m| m.at_us = later(m.at_us));
            }
            self.enter_wreck(id, w)?;
        }
        self.make_room(now)
    }
}

/// The contents of a passage between two regions of one universe.
#[derive(Serialize, Deserialize)]
#[serde(bound(deserialize = "W: Wear"))]
pub(super) struct Load<W> {
    /// The orbit that carries them. Without one it is that of the region they enter.
    guide: Option<Reference>,
    craft: Vec<(u64, Ship, Rig)>,
    definitions: BTreeMap<u64, Hardware>,
    scopes: BTreeMap<Actor, BTreeMap<gravity_runtime::Id, gravity_runtime::Id>>,
    /// Damage of these craft, and the wrecks that go along. Last, and without a byte in
    /// a world without damage.
    wear: W,
}

impl<W: Wear> Load<W> {
    fn takes(&self, wreck: u64) -> bool {
        let wrecks = self.wear.damage().map(|d| d.wreckage.wrecks());
        wrecks.is_some_and(|w| w.contains_key(&wreck))
    }
    pub(super) fn owners(&self) -> Vec<Actor> {
        self.craft.iter().map(|(_, ship, _)| ship.owner).collect()
    }
}

/// From one time to another along an orbit. A region with a slower clock is that much
/// behind. For everybody else it is where its orbit would have carried it by now, turned
/// with it, so what happens inside looks the same from both sides and nothing jumps.
#[derive(Clone, Copy, Debug)]
pub struct Way {
    from_us: i64,
    to_us: i64,
    from: Body,
    to: Body,
    turn: nalgebra::Rotation3<f64>,
}
impl Way {
    pub fn along(guide: &Reference, from_us: i64, to_us: i64) -> Result<Self, String> {
        let (from, to) = (guide.at(from_us)?, guide.at(to_us)?);
        let axes = |b: &Body| -> Result<nalgebra::Matrix3<f64>, String> {
            let up = b.r_m.try_normalize(0.).ok_or("invalid orbit")?;
            let normal = b.r_m.cross(&b.v_m_s).try_normalize(1e-9);
            let normal = normal.ok_or("a region cannot fall straight down")?;
            Ok(nalgebra::Matrix3::from_columns(&[
                up,
                normal.cross(&up),
                normal,
            ]))
        };
        let turn = if from_us == to_us {
            nalgebra::Rotation3::identity()
        } else {
            nalgebra::Rotation3::from_matrix_unchecked(axes(&to)? * axes(&from)?.transpose())
        };
        Ok(Self {
            from_us,
            to_us,
            from,
            to,
            turn,
        })
    }
    pub fn turn(&self) -> &nalgebra::Rotation3<f64> {
        &self.turn
    }
    pub fn body(&self, b: &Body) -> Body {
        Body {
            r_m: self.to.r_m + self.turn * (b.r_m - self.from.r_m),
            v_m_s: self.to.v_m_s + self.turn * (b.v_m_s - self.from.v_m_s),
            mass_kg: b.mass_kg,
        }
    }
    /// Where a body is seen from the clock at the end of this way, and how fast it moves on
    /// that clock. While one second passes there, `pace` seconds pass where the body is.
    pub fn seen(&self, b: &Body, pace: f64) -> Body {
        let spin = |b: &Body| b.r_m.cross(&b.v_m_s) / b.r_m.norm_squared();
        let moved = self.body(b);
        let turning = spin(&self.to) - self.turn * spin(&self.from) * pace;
        let inside = self.turn * (b.v_m_s - self.from.v_m_s) * pace;
        let v_m_s = self.to.v_m_s + turning.cross(&(moved.r_m - self.to.r_m)) + inside;
        Body { v_m_s, ..moved }
    }
    /// How something is turned at the end of this way, and its spin on its own clock.
    fn turned(&self, q: Rotation, spin: Vec3) -> (Rotation, Vec3) {
        let mut q = Rotation::from_rotation_matrix(&self.turn) * q;
        q.renormalize();
        (q, self.turn * spin)
    }
    pub fn take(&self, vehicle: &mut Vehicle, rig: &mut Rig) -> Result<(), String> {
        // Without a difference every bit stays as it was.
        if self.from_us == self.to_us {
            return Ok(());
        }
        self.vehicle(vehicle)?;
        (rig.orientation, rig.spin) = self.turned(rig.orientation, rig.spin);
        rig.last_hit_us = rig.last_hit_us.map(|t| t + (self.to_us - self.from_us));
        Ok(())
    }
    pub fn vehicle(&self, vehicle: &mut Vehicle) -> Result<(), String> {
        if self.from_us == self.to_us {
            return Ok(());
        }
        if vehicle.now() != self.from_us {
            return Err("a craft from another time".into());
        }
        let body = self.body(&vehicle.state()?);
        vehicle.change_clock(self.to_us, &self.turn, body.r_m, body.v_m_s)
    }
}
