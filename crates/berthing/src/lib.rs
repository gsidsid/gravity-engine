//! Optional composition of a physical fleet and a piloted exchange.
//! One outer authority cut owns both. A client can request a latch, never
//! supply the measured pose, propellant consumption or an arrival receipt.
mod authority;
mod layout;
pub mod scenario;

use gravity_authority::{Actor, Call, Emit, Model, Op, Order, Permit, Slot};
use gravity_coupling::{Physical, Reference, rig::Rig};
use gravity_exchange::{self as market, Id, Location, Manifest, Market};
use gravity_fleet::{self as flight, Fleet, Manual, Ship};
use gravity_flight::{Vector, Vehicle};
use gravity_runtime::Phase;
pub use layout::{Approach, Layout, Station, Support};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

pub const RULES: &str = "gravity.berthing/1.physical/1.5.exchange/1";
const LIMIT: usize = 32;

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub enum Action {
    Fly(flight::Action),
    Trade(market::Action),
    Depart(market::Dispatch),
    Capture { site: Id },
    Decant { lots: u64, forfeit: Option<Id> },
}
pub fn trade_slot(actor: Actor) -> Slot {
    Slot {
        entity: u64::from(actor),
        channel: 2,
    }
}

#[derive(Clone, Serialize, Deserialize)]
struct Bay {
    site: Id,
    // Each bay shields its contents from free flight. The same power,
    // motion and thermal laws keep running on the original hardware.
    model: Physical,
}

#[derive(Clone, Serialize, Deserialize)]
pub struct Harbor {
    schema: u32,
    layout: Layout,
    market: Market,
    space: Physical,
    stored: BTreeMap<Id, Bay>,
    support: BTreeMap<Id, Support>,
    registry: BTreeMap<Id, Registration>,
}

#[derive(Clone, Copy, Serialize, Deserialize)]
struct Registration {
    actor: Actor,
    initial_wet_mg: u64,
    initial_spent_mg: u64,
    radius_m: f64,
}

/// A current physical reading and the separately posted commercial manifest.
/// The unmetered debit is already removed from available physical fuel.
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Reading {
    pub ship: Id,
    pub posted: Manifest,
    pub physical_fuel_mg: u64,
    pub unmetered_mg: u64,
    pub physical_mass_kg: f64,
    pub physical_cargo_mg: u64,
    pub spent_mg: u64,
    pub epoch: u64,
    pub config: u64,
    pub powered: bool,
    pub failure: bool,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Observation {
    pub market: market::View,
    pub owned: BTreeMap<Id, Reading>,
    pub flying: BTreeMap<Id, flight::Observation>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Audit {
    pub market: market::Audit,
    pub unmetered_mg: u64,
    pub burned_mg: u64,
    pub captures: u64,
    pub docked: usize,
    pub free: usize,
    pub support: BTreeMap<Id, Support>,
}

fn fail(error: market::Error) -> String {
    error.to_string()
}

impl Harbor {
    /// Start from a host-authored cut. Every vessel must already be at the
    /// declared socket. No input is silently repositioned during enrollment.
    pub fn new(
        layout: Layout,
        profile: market::Profile,
        mut space: Physical,
    ) -> Result<Self, String> {
        layout.validate()?;
        let at = layout.epoch_us;
        space.validate(at)?;
        if !(1..=LIMIT).contains(&profile.vehicles.len())
            || !profile
                .vehicles
                .keys()
                .map(|k| k.0)
                .eq(space.fleet.ships.keys().copied())
            || !profile.ports.keys().eq(layout.stations.keys())
            || layout.mu_m3_s2 != space.reference.mu
            || layout.primary_radius_m != space.fleet.primary_radius_m
            || space.survey.is_some()
            || space.active_count() != 0
        {
            return Err("inconsistent berth population or field".into());
        }
        let support = layout
            .stations
            .keys()
            .map(|k| (*k, Support::default()))
            .collect();
        let mut stored = BTreeMap::new();
        let mut registry = BTreeMap::new();
        let members: Vec<_> = profile
            .vehicles
            .iter()
            .map(|(&id, v)| (id, v.owner, v.at))
            .collect();
        let market = Market::new_piloted(profile, at).map_err(fail)?;
        for (id, owner, site) in members {
            let (craft, rig) = space.withdraw(id.0)?;
            let h = &space.definitions[&rig.hardware];
            let sphere = h.dry.compound()?.compute_local_bounding_sphere();
            let radius_m =
                sphere.radius + (sphere.center - h.dry.mass_properties()?.local_com).norm();
            let manifest = market.manifest(id).map_err(fail)?;
            manifest.verify(&craft.vehicle).map_err(fail)?;
            if craft.owner != owner
                || craft.vehicle.burning()
                || craft.vehicle.scheduled()
                || !radius_m.is_finite()
                || radius_m <= 0.0
            {
                return Err("invalid vessel or active control in starting bay".into());
            }
            registry.insert(
                id,
                Registration {
                    actor: craft.owner,
                    initial_wet_mg: manifest.wet_mg,
                    initial_spent_mg: craft.vehicle.spent_mg(),
                    radius_m,
                },
            );
            let bay = Bay::new(&space, site, id, craft, rig)?;
            stored.insert(id, bay);
        }
        let harbor = Self {
            schema: 1,
            layout,
            market,
            space,
            stored,
            support,
            registry,
        };
        harbor.validate(at)?;
        Ok(harbor)
    }

    pub fn market(&self) -> &Market {
        &self.market
    }
    pub fn layout(&self) -> &Layout {
        &self.layout
    }
    pub fn space(&self) -> &Physical {
        &self.space
    }
    pub fn now(&self) -> i64 {
        self.space.now()
    }

    fn vehicle_cut(&self, id: Id) -> Result<(&Ship, &Rig), String> {
        let source = self.stored.get(&id).map_or(&self.space, |b| &b.model);
        Ok((
            source
                .fleet
                .ships
                .get(&id.0)
                .ok_or("missing flight record")?,
            source.rigs.get(&id.0).ok_or("missing rig record")?,
        ))
    }
    /// Host-side accounting. Applications should expose only observe(actor).
    pub fn reading(&self, id: Id) -> Result<Reading, String> {
        let reg = self.registry.get(&id).ok_or("unknown vessel")?;
        let (s, rig) = self.vehicle_cut(id)?;
        let v = &s.vehicle;
        let m = self.market.manifest(id).map_err(fail)?;
        if s.owner != reg.actor
            || v.frame != self.layout.frame
            || v.mu_m3_s2 != self.layout.mu_m3_s2
            || v.now() != self.now()
            || m.at_us != v.now()
            || rig.hold
            || !reg.radius_m.is_finite()
            || reg.radius_m <= 0.0
        {
            return Err("invalid berth custody, time, frame or geometry".into());
        }
        let unmetered_mg = match m.location {
            Location::Docked(site) => {
                if self.stored.get(&id).map(|bay| bay.site) != Some(site)
                    || self.space.fleet.ships.contains_key(&id.0)
                    || v.scheduled()
                    || v.burning()
                {
                    return Err("ambiguous or powered docked craft".into());
                }
                let a = self.layout.approach(site, v, rig.spin)?;
                if a.offset_m.norm() > 1e-5 || a.drift_m_s.norm() > 1e-7 {
                    return Err("stored vessel left its socket".into());
                }
                0
            }
            Location::EnRoute(trip) => {
                if self.stored.contains_key(&id) {
                    return Err("duplicate active custody".into());
                }
                let voyage = self.market.voyage(trip).ok_or("missing voyage")?;
                let meter = voyage.meter.ok_or("scheduled passage cannot fly")?;
                if voyage.quote.ship != id || meter.docked.is_some() || meter.observed_us > v.now()
                {
                    return Err("invalid voyage record".into());
                }
                v.spent_mg()
                    .checked_sub(meter.initial_spent_mg)
                    .and_then(|total| total.checked_sub(meter.burned_mg))
                    .ok_or("reversed consumption")?
            }
        };
        let mut expected = m;
        expected.fuel_mg = m
            .fuel_mg
            .checked_sub(unmetered_mg)
            .ok_or("ship exceeded posted fuel")?;
        expected.wet_mg = m
            .wet_mg
            .checked_sub(unmetered_mg)
            .ok_or("ship exceeded posted mass")?;
        expected.verify(v).map_err(fail)?;
        let spent_mg = v
            .spent_mg()
            .checked_sub(reg.initial_spent_mg)
            .ok_or("negative flight fuel posting")?;
        Ok(Reading {
            ship: id,
            posted: m,
            physical_fuel_mg: v.fuel_mg(),
            physical_mass_kg: v.mass_kg(),
            physical_cargo_mg: v.cargo_mg,
            unmetered_mg,
            spent_mg,
            epoch: s.epoch,
            config: v.config,
            powered: rig.powered,
            failure: rig.failed,
        })
    }
    pub fn observe(&self, actor: Actor) -> Result<Observation, String> {
        let mut owned = BTreeMap::new();
        let mut flying = BTreeMap::new();
        let market = self.market.view(actor).map_err(fail)?;
        for &id in market.ships.keys() {
            owned.insert(id, self.reading(id)?);
            if !self.stored.contains_key(&id) {
                flying.insert(id, self.space.fleet.observe(actor, id.0)?);
            }
        }
        Ok(Observation {
            market,
            owned,
            flying,
        })
    }
    pub fn approach(&self, actor: Actor, id: Id, site: Id) -> Result<Approach, String> {
        let s = self
            .space
            .fleet
            .ships
            .get(&id.0)
            .filter(|s| s.owner == actor)
            .ok_or("unavailable")?;
        self.layout
            .approach(site, &s.vehicle, self.space.rigs[&id.0].spin)
    }
    pub fn audit(&self) -> Result<Audit, String> {
        self.validate(self.now())?;
        let market = self.market.audit().map_err(fail)?;
        let mut unmetered_mg = 0u64;
        let mut burned_mg = 0u64;
        let mut captures = 0u64;
        for &id in self.registry.keys() {
            let r = self.reading(id)?;
            unmetered_mg = unmetered_mg
                .checked_add(r.unmetered_mg)
                .ok_or("fuel total overflow")?;
            burned_mg = burned_mg
                .checked_add(r.spent_mg)
                .ok_or("burn total overflow")?;
        }
        for record in self.support.values() {
            captures = captures
                .checked_add(record.captures)
                .ok_or("capture total overflow")?;
        }
        if market.burned_mg.checked_add(unmetered_mg) != Some(burned_mg) {
            return Err("market and flight consumption disagree".into());
        }
        Ok(Audit {
            market,
            unmetered_mg,
            burned_mg,
            captures,
            docked: self.stored.len(),
            free: self.space.rigs.len(),
            support: self.support.clone(),
        })
    }

    fn docked_before(&self) -> Result<Vec<Manifest>, String> {
        self.stored
            .keys()
            .map(|id| self.market.manifest(*id).map_err(fail))
            .collect()
    }
    fn sync_docked(&mut self, before: Vec<Manifest>) -> Result<(), String> {
        for prior in before {
            let id = prior.ship;
            let bay = self.stored.get_mut(&id).ok_or("lost dock custody")?;
            let after = self.market.manifest(id).map_err(fail)?;
            if prior.location != after.location {
                return Err("unapproved change of berth".into());
            }
            if prior.cargo_mg == after.cargo_mg && prior.fuel_mg == after.fuel_mg {
                continue;
            }
            let socket = self.layout.at(bay.site, self.market.now())?;
            let fleet = &mut bay.model.fleet;
            let vehicle = &mut fleet
                .ships
                .get_mut(&id.0)
                .ok_or("missing docked vessel")?
                .vehicle;
            let records = self
                .market
                .sync_docked(&prior, vehicle, socket.v_m_s)
                .map_err(fail)?;
            if !records.is_empty() {
                return Err("stored vessel had active control".into());
            }
            // The exchange is the external counterpart to this one-ship fleet.
            fleet.fuel_endowment_mg = fleet
                .fuel_endowment_mg
                .checked_sub(prior.fuel_mg)
                .and_then(|n| n.checked_add(after.fuel_mg))
                .ok_or("invalid tank delta")?;
            let removed = prior.wet_mg as i64 - after.wet_mg as i64;
            self.support
                .get_mut(&bay.site)
                .ok_or("missing service account")?
                .exchange(socket, removed)?;
        }
        Ok(())
    }
}

impl Bay {
    fn new(space: &Physical, site: Id, id: Id, ship: Ship, rig: Rig) -> Result<Self, String> {
        let equipment = space
            .definitions
            .get(&rig.hardware)
            .ok_or("unrecognized hardware")?;
        let origin = Reference {
            epoch: space.now(),
            orbit: space.reference.at(space.now())?,
            mu: space.reference.mu,
        };
        let fleet = Fleet::assemble(
            space.fleet.access,
            space.fleet.primary_radius_m,
            [(id.0, ship)].into(),
            BTreeMap::new(),
        )?;
        let model = Physical::new(
            fleet,
            origin,
            [(rig.hardware, equipment.clone())].into(),
            [(id.0, rig)].into(),
        )?;
        Ok(Self { site, model })
    }
}
