//! Host-side composition with a physically controlled ship. The authority
//! supplies the vehicle and certifies docking. No pilot telemetry is a player
//! Action. Publish both candidates together under the host transaction.
use super::*;
#[cfg(feature = "pilot")]
use gravity_flight::{Record, Vector, Vehicle as Flight};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Dispatch {
    pub ship: Id,
    pub to: Id,
    pub max_price_micro: u64,
    pub sponsor: Option<Id>,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Decant {
    pub ship: Id,
    pub lots: u64,
    /// Explicit authorization to forfeit the named sealed consignment.
    /// Without this field only the carrier's own unsealed cargo is eligible.
    pub forfeit: Option<Id>,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Manifest {
    pub ship: Id,
    pub location: Location,
    #[serde(with = "instant")]
    pub at_us: i64,
    pub dry_mg: u64,
    /// Includes sealed consignments, excludes propellant in the tank.
    pub cargo_mg: u64,
    pub volume_ml: u64,
    /// Actual whole milligrams, including the unused part of a lot.
    pub fuel_mg: u64,
    pub wet_mg: u64,
    pub tank_capacity_mg: u64,
    pub unposted_burn_mg: u64,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub(super) struct Reading {
    at_us: i64,
    cargo_mg: u64,
    dry_mg: u64,
    fuel_mg: u64,
    spent_mg: u64,
    capacity_mg: u64,
    burning: bool,
}
impl Reading {
    #[cfg(feature = "pilot")]
    fn capture(v: &Flight) -> Result<Self> {
        v.validate().map_err(|_| Error::Invalid)?;
        let dry = v.dry_kg * 1e6;
        if !dry.is_finite() || dry < 1. || dry > MAX as f64 || (dry - dry.round()).abs() > 1e-4 {
            return Err(Error::Invalid);
        }
        Ok(Self {
            at_us: v.now(),
            cargo_mg: v.cargo_mg,
            dry_mg: dry.round() as u64,
            fuel_mg: v.fuel_mg(),
            spent_mg: v.spent_mg(),
            capacity_mg: v.engine.capacity_mg,
            burning: v.burning(),
        })
    }
    pub(super) fn check(&self, m: &Manifest) -> Result<()> {
        if self.at_us != m.at_us
            || self.dry_mg != m.dry_mg
            || self.cargo_mg != m.cargo_mg
            || self.fuel_mg != m.fuel_mg
            || self.capacity_mg != m.tank_capacity_mg
        {
            return Err(Error::Stale);
        }
        Ok(())
    }
}
impl Manifest {
    /// Verify a full milligram cut. Sub-milligram thrust residual belongs to
    /// gravity-flight and stays inside its vehicle across exchange operations.
    #[cfg(feature = "pilot")]
    pub fn verify(&self, flight: &Flight) -> Result<()> {
        Reading::capture(flight)?.check(self)
    }
}

/// Measured consumption and actual berth for an externally piloted voyage.
/// A quote's ETA never authorizes delivery in this mode.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Meter {
    pub initial_spent_mg: u64,
    pub burned_mg: u64,
    #[serde(with = "instant")]
    pub observed_us: i64,
    pub docked: Option<Id>,
}
impl Meter {
    pub(super) fn open(r: Reading) -> Self {
        Self {
            initial_spent_mg: r.spent_mg,
            burned_mg: 0,
            observed_us: r.at_us,
            docked: None,
        }
    }
}
impl Market {
    /// An externally piloted market refuses Action::Launch. Host observations
    /// alone update the propellant meter or authorize a new dock.
    #[cfg(feature = "pilot")]
    pub fn new_piloted(profile: Profile, epoch_us: i64) -> Result<Self> {
        let mut m = Self::new(profile, epoch_us)?;
        m.state.piloted = true;
        m.validate()?;
        Ok(m)
    }
    pub fn piloted(&self) -> bool {
        self.state.piloted
    }
    pub fn manifest(&self, ship: Id) -> Result<Manifest> {
        self.state.manifest(ship)
    }
    pub fn voyage(&self, id: Id) -> Option<&Voyage> {
        self.state.voyages.get(&id)
    }
    /// Starting with a manifest captured before docking work and the market
    /// after it, post the net delta into a co-located, non-burning vehicle.
    /// Call once per transfer when parcel velocities differ. The host owns
    /// docking constraints, counterpart reaction, heat and any parent budgets.
    #[cfg(feature = "pilot")]
    pub fn sync_docked(
        &self,
        before: &Manifest,
        v: &mut Flight,
        parcel_velocity_m_s: Vector,
    ) -> Result<Vec<Record>> {
        let after = self.manifest(before.ship)?;
        if !self.piloted()
            || !matches!(before.location, Location::Docked(_))
            || after.location != before.location
            || after.at_us < before.at_us
            || after.at_us != v.now()
            || v.burning()
            || before.dry_mg != after.dry_mg
            || before.unposted_burn_mg != after.unposted_burn_mg
        {
            return Err(Error::Busy);
        }
        Manifest {
            at_us: v.now(),
            ..*before
        }
        .verify(v)?;
        let mut next = v.clone();
        let mut records = vec![];
        if before.cargo_mg != after.cargo_mg {
            let change = after.cargo_mg as i64 - before.cargo_mg as i64;
            next.post_cargo(change, parcel_velocity_m_s)
                .map_err(|_| Error::Capacity)?;
        }
        if before.fuel_mg != after.fuel_mg {
            let change = after.fuel_mg as i64 - before.fuel_mg as i64;
            next.post_fuel(change, &mut records)
                .map_err(|_| Error::Fuel)?;
        }
        after.verify(&next)?;
        *v = next;
        Ok(records)
    }
    /// Convert whole commercial propellant lots aboard a non-burning ship.
    /// Both candidates commit together. A retry never repeats the physical
    /// transfer. The caller certifies vessel identity and pump availability.
    #[cfg(feature = "pilot")]
    pub fn decant(
        &mut self,
        actor: Actor,
        id: &str,
        request: Decant,
        vehicle: &mut Flight,
    ) -> Result<Outcome> {
        if !self.piloted() || self.state.actor(request.ship)? != actor {
            return Err(Error::Access);
        }
        let intent = Intent::Decant(request);
        if self.receipts.contains_key(&(actor, id.to_owned())) {
            return self.admit(actor, id, &intent);
        }
        let before = self.manifest(request.ship)?;
        before.verify(vehicle)?;
        if vehicle.burning() {
            return Err(Error::Busy);
        }
        let mut market = self.clone();
        let result = market.admit(actor, id, &intent);
        if let Ok(Outcome::Decanted { transferred_mg, .. }) = result {
            let after = market.manifest(request.ship)?;
            if after.wet_mg != before.wet_mg
                || after.fuel_mg.checked_sub(before.fuel_mg) != Some(transferred_mg)
                || before.cargo_mg.checked_sub(after.cargo_mg) != Some(transferred_mg)
            {
                return Err(Error::Corrupt);
            }
            let mut next = vehicle.clone();
            let velocity = next.state().map_err(|_| Error::Invalid)?.v_m_s;
            next.post_cargo(-(transferred_mg as i64), velocity)
                .map_err(|_| Error::Capacity)?;
            next.post_fuel(transferred_mg as i64, &mut vec![])
                .map_err(|_| Error::Fuel)?;
            after.verify(&next)?;
            *vehicle = next;
        }
        *self = market;
        result
    }
    /// Inspect a past pump decision before recording fresh telemetry. This
    /// lookup is host-side. It never gives a player another actor's history.
    /// Reusing a key for a different request is a conflict, even when the
    /// earlier request belonged to another commercial service.
    #[cfg(feature = "pilot")]
    pub fn decant_receipt(
        &self,
        actor: Actor,
        id: &str,
        request: Decant,
    ) -> Option<Result<Outcome>> {
        self.receipts.get(&(actor, id.to_owned())).map(|old| {
            if old.request == Intent::Decant(request) {
                old.result.clone()
            } else {
                Err(Error::Conflict)
            }
        })
    }

    /// Certified departure. The enclosing domain controls pose, permissions
    /// and actual undocking. The exchange bills the launch and locks cargo.
    #[cfg(feature = "pilot")]
    pub fn depart(
        &mut self,
        actor: Actor,
        id: &str,
        request: Dispatch,
        vehicle: &Flight,
    ) -> Result<Outcome> {
        self.admit(
            actor,
            id,
            &Intent::Depart(request, Reading::capture(vehicle)?),
        )
    }
    /// Certified telemetry after advancing the market and flight to the same
    /// cut. A final observation may confirm the destination or a return to
    /// origin. An intermediate observation leaves the voyage in flight.
    #[cfg(feature = "pilot")]
    pub fn observe(
        &mut self,
        id: &str,
        voyage: Id,
        vehicle: &Flight,
        docked: Option<Id>,
    ) -> Result<Outcome> {
        self.admit(
            CLEARING,
            id,
            &Intent::Observe {
                voyage,
                reading: Reading::capture(vehicle)?,
                docked,
            },
        )
    }
}
impl State {
    pub(super) fn manifest(&self, ship: Id) -> Result<Manifest> {
        let v = self.profile.vehicles.get(&ship).ok_or(Error::Unavailable)?;
        let location = *self.ships.get(&ship).ok_or(Error::Corrupt)?;
        let (cargo_mg, volume_ml) = self.capacity(ship)?;
        let unit = self.good(self.profile.propellant)?.mass_mg;
        let unposted_burn_mg = *self.remainders.get(&ship).unwrap_or(&0);
        if unposted_burn_mg >= unit {
            return Err(Error::Corrupt);
        }
        let fuel_mg = multiply(self.balance(Tank(ship), self.profile.propellant)?, unit)?
            .checked_sub(unposted_burn_mg)
            .ok_or(Error::Corrupt)?;
        Ok(Manifest {
            ship,
            location,
            at_us: self.book.now(),
            cargo_mg,
            volume_ml,
            dry_mg: v.dry_mg,
            wet_mg: plus(v.dry_mg, plus(cargo_mg, fuel_mg)?)?,
            tank_capacity_mg: multiply(unit, v.tank_lots)?,
            fuel_mg,
            unposted_burn_mg,
        })
    }
    pub(super) fn decant(&mut self, actor: Actor, request: Decant) -> Result<Outcome> {
        let Decant {
            ship,
            lots,
            forfeit,
        } = request;
        if !self.piloted || self.actor(ship)? != actor {
            return Err(Error::Access);
        }
        if self.services.contains_key(&ship) {
            return Err(Error::Busy);
        }
        if lots == 0 {
            return Err(Error::Invalid);
        }
        if let Location::EnRoute(id) = self.ships[&ship]
            && self.voyages[&id]
                .meter
                .is_none_or(|m| m.observed_us != self.book.now())
        {
            return Err(Error::Stale);
        }
        let unit = self.profile.propellant;
        let transferred_mg = multiply(lots, self.good(unit)?.mass_mg)?;
        if plus(self.balance(Tank(ship), unit)?, lots)? > self.profile.vehicles[&ship].tank_lots {
            return Err(Error::Fuel);
        }
        if let Some(id) = forfeit {
            let (bound, c) = self.assignment(ship).ok_or(Error::Stale)?;
            if bound != id
                || !matches!(c.terms.kind, Kind::Freight { .. })
                || c.terms.good != unit
                || lots > c.terms.lots
            {
                return Err(Error::Stale);
            }
            self.forfeit(actor, id)?;
        }
        self.post("decant", &[(Cargo(ship), Tank(ship), unit, lots)])?;
        Ok(Outcome::Decanted {
            request,
            transferred_mg,
        })
    }
    pub(super) fn observe(&mut self, id: Id, r: Reading, docked: Option<Id>) -> Result<Outcome> {
        if !self.piloted {
            return Err(Error::Access);
        }
        let v = self.voyages.get(&id).ok_or(Error::Unavailable)?;
        let mut meter = v.meter.ok_or(Error::Corrupt)?;
        let ship = v.quote.ship;
        let before = self.manifest(ship)?;
        if before.location != Location::EnRoute(id)
            || meter.docked.is_some()
            || r.at_us <= meter.observed_us
        {
            return Err(Error::Stale);
        }
        if let Some(site) = docked
            && (r.burning || (site != v.quote.to && site != v.quote.from))
        {
            return Err(Error::Unavailable);
        }
        let total = r
            .spent_mg
            .checked_sub(meter.initial_spent_mg)
            .ok_or(Error::Stale)?;
        let delta = total.checked_sub(meter.burned_mg).ok_or(Error::Stale)?;
        if before.fuel_mg.checked_sub(r.fuel_mg) != Some(delta) {
            return Err(Error::Stale);
        }
        let unit = self.good(self.profile.propellant)?.mass_mg;
        let accrued = plus(delta, before.unposted_burn_mg)?;
        let lots = accrued / unit;
        self.remainders.insert(ship, accrued % unit);
        if lots != 0 {
            self.post(
                "meter",
                &[(Tank(ship), Burned, self.profile.propellant, lots)],
            )?;
        }
        r.check(&self.manifest(ship)?)?;
        meter.burned_mg = total;
        meter.observed_us = r.at_us;
        meter.docked = docked;
        self.voyages.get_mut(&id).unwrap().meter = Some(meter);
        if let Some(site) = docked {
            self.ships.insert(ship, Location::Docked(site));
        }
        Ok(Outcome::Metered { voyage: id, meter })
    }
}
