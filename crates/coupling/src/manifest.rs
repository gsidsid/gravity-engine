//! Complete physics handoff at an existing cut. The account coordinator owns
//! the transfer ticket, epochs, sensor aliases, and spatial admission policy.
//! Call inside a proposed transaction. These functions cannot evict a contact.
use super::*;
use gravity_fleet::Ship;
use gravity_flight::Vehicle;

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
        if self.is_active(id) || self.incident.iter().any(|pair| pair.contains(&id)) {
            return Err("CONTACT_CUSTODY".into());
        }
        self.lift(id)
    }
    pub fn install(&mut self, id: u64, ship: Ship, rig: Rig) -> Result<(), String> {
        if ship.vehicle.burning() && ship.vehicle.active().is_none() {
            return Err("ACTIVE_CONTROL".into());
        }
        self.place(id, ship, rig)
    }
}
impl<W: Wear> Space<W> {
    pub fn now(&self) -> i64 {
        self.island.at_us()
    }
    /// Take a craft out, with the pilot's hand still on the controls.
    fn lift(&mut self, id: u64) -> Result<(Ship, Rig), String> {
        if self.failures.contains_key(&id) {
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
        if self.is_active(id) {
            self.island.remove(id)?;
        }
        Ok((
            self.fleet.ships.remove(&id).unwrap(),
            self.rigs.remove(&id).unwrap(),
        ))
    }

    fn place(&mut self, id: u64, ship: Ship, rig: Rig) -> Result<(), String> {
        if id == 0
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
        let props = h.compile()?;
        if self.now() != v.now()
            || self.reference.mu != v.mu_m3_s2
            || (v.dry_kg - props.dry.mass()).abs() > v.dry_kg * 1e-10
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
            let body = self.fleet.ships.get(id).ok_or("unknown vehicle")?;
            let body = body.vehicle.state()?;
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
    /// The contact between these craft, for the region that they are about to enter.
    /// There is none if they touch nobody. A pair that touches can't be parted.
    pub(super) fn touching(&self, ids: &[u64], guide: bool) -> Result<Option<Touching>, String> {
        let inside = |id: &u64| ids.contains(id);
        let part = |pair: &&[u64; 2]| pair.iter().any(inside);
        let incident: BTreeSet<_> = self.incident.iter().filter(part).copied().collect();
        if incident.is_empty() {
            return Ok(None);
        }
        // With their own orbit as guide they go back to the others, where a solver already
        // runs. Two can't be joined.
        if guide || !incident.iter().flatten().all(inside) {
            return Err("CONTACT_CUSTODY".into());
        }
        let mut island = self.island.clone();
        for id in self.island.ids().filter(|id| !inside(id)) {
            island.remove(id)?;
        }
        Ok(Some(Touching {
            reference: self.reference,
            island,
            incident,
        }))
    }
    pub(super) fn load(&mut self, ids: &[u64], guide: bool) -> Result<Load<W>, String> {
        let mut load = Load {
            guide: guide.then_some(self.reference),
            craft: Vec::with_capacity(ids.len()),
            definitions: BTreeMap::new(),
            scopes: BTreeMap::new(),
            wear: W::default(),
        };
        for &id in ids {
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
            // What a craft suffered goes with it.
            if let (Some(here), Some(aboard)) = (self.wear.damage_mut(), load.wear.damage_mut())
                && let Some(record) = here.ships.remove(&id)
            {
                aboard.ships.insert(id, record);
            }
        }
        Ok(load)
    }
    pub(super) fn unload(
        &mut self,
        mut load: Load<W>,
        touching: Option<Touching>,
        left: i64,
        now: i64,
    ) -> Result<(), String> {
        // A region that ever held a craft still has its definition.
        let new = self.definitions.is_empty();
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
        self.fleet.scopes.extend(load.scopes);
        let way = Way::along(&load.guide.unwrap_or(self.reference), left, now)?;
        for (id, mut ship, mut rig) in load.craft {
            way.take(&mut ship.vehicle, &mut rig)?;
            self.place(id, ship, rig)?;
        }
        if let (Some(here), Some(aboard)) = (self.wear.damage_mut(), load.wear.damage_mut()) {
            for (id, mut record) in std::mem::take(&mut aboard.ships) {
                record.shift(now - left);
                here.ships.insert(id, record);
            }
        }
        // At another time the axes are turned, which a solver can't follow, and a region
        // with a history has its own. Then the contact begins anew from the same motion,
        // so nobody is ever lost between two regions.
        if let Some(touching) = touching
            && new
            && left == now
        {
            let (from, to) = (touching.reference.at(now)?, self.reference.at(now)?);
            self.island = touching.island;
            self.island
                .shift(from.r_m - to.r_m, from.v_m_s - to.v_m_s)?;
            self.incident = touching.incident;
        }
        Ok(())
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
    /// Last, and empty in a world without damage.
    wear: W,
}

/// The solver of craft that leave while they touch, as it was where they come from. It
/// follows the [`Load`] in the cargo. Without a contact nothing follows.
#[derive(Serialize, Deserialize)]
pub(super) struct Touching {
    reference: Reference,
    island: Island,
    incident: BTreeSet<[u64; 2]>,
}

impl<W> Load<W> {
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
    pub fn take(&self, vehicle: &mut Vehicle, rig: &mut Rig) -> Result<(), String> {
        // Without a difference every bit stays as it was.
        if self.from_us == self.to_us {
            return Ok(());
        }
        self.vehicle(vehicle)?;
        rig.orientation =
            gravity_spatial::Rotation::from_rotation_matrix(&self.turn) * rig.orientation;
        rig.orientation.renormalize();
        rig.spin = self.turn * rig.spin;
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
