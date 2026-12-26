//! Complete physics handoff at an existing cut. The account coordinator owns
//! the transfer ticket, epochs, sensor aliases, and spatial admission policy.
//! Call inside a proposed transaction. These functions cannot evict a contact.
use super::*;
use gravity_fleet::Ship;

impl Physical {
    pub fn withdraw(&mut self, id: u64) -> Result<(Ship, Rig), String> {
        if self.is_active(id)
            || self.incident.iter().any(|pair| pair.contains(&id))
            || self.failures.contains_key(&id)
        {
            return Err("CONTACT_CUSTODY".into());
        }
        let ship = self.fleet.ships.get(&id).ok_or("unknown vehicle")?;
        let rig = self.rigs.get(&id).ok_or("missing equipment")?;
        if rig.hold
            || self.now() != ship.vehicle.now()
            || ship.vehicle.burning() && ship.vehicle.active().is_none()
        {
            return Err("ACTIVE_CONTROL".into());
        }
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
}
impl<W: Wear> Space<W> {
    pub fn now(&self) -> i64 {
        self.island.at_us()
    }

    pub fn install(&mut self, id: u64, mut ship: Ship, rig: Rig) -> Result<(), String> {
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
        if self.now() != v.now()
            || self.reference.mu != v.mu_m3_s2
            || (v.dry_kg - props.hull.dry.mass()).abs() > v.dry_kg * 1e-10
            || rig.failed && v.connected()
            || v.burning() && v.active().is_none()
        {
            return Err("incompatible field, time, controls or hardware".into());
        }
        if self.wear.body().is_some() {
            around::reanchor(&mut ship.vehicle)?;
        }
        let v = &ship.vehicle;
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
}
