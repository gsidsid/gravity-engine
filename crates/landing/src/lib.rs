//! Optional shared-world landing on an airless rotating planet.
//!
//! Wrap an existing physical world in [Landing] before creating its authority
//! domain. Keep a distinct [RULES] identity in storage. Only rigid motion is
//! delegated. Time, commands, fuel, power and failure stay in the host model.
pub mod example;
mod frame;
mod solver;
mod terrain;

use frame::{Anchor, Frame};
use gravity_authority::{Actor, Call, Emit, Model, Op, Permit, Slot};
use gravity_coupling::{Physical, Resolution};
use gravity_environment::planet::{Definition, Planet};
use gravity_fleet::{Action, Fleet, Manual, Trace};
use gravity_flight::Plan;
use gravity_runtime::Phase;
use serde::{Deserialize, Serialize};
use std::{collections::BTreeMap, sync::Arc};

pub const RULES: &str = "gravity.landing.1.0.0.physical.1.5.0";
const DELAY_US: i64 = 2_000_000;

#[derive(Clone, Serialize, Deserialize)]
pub struct Landing {
    pub space: Physical,
    ground: Ground,
}

#[derive(Clone, Serialize, Deserialize)]
struct Ground {
    epoch_us: i64,
    #[serde(with = "recipe")]
    planet: Arc<Planet>,
    // Absence means space owns the next interval unless the guard admits it.
    tracks: BTreeMap<u64, Track>,
    #[serde(skip)]
    cache: terrain::Cache,
}

#[derive(Clone, Copy, Default, Serialize, Deserialize)]
struct Track {
    clear_us: i64,
    quiet_us: i64,
    supported: bool,
    parked: Option<Anchor>,
}

mod recipe {
    use super::*;
    pub fn build(d: Definition) -> Result<Arc<Planet>, String> {
        if !d.air.layers.is_empty() {
            return Err("landing v1 requires an airless primary".into());
        }
        Ok(Arc::new(d.build()?))
    }
    pub fn serialize<S: serde::Serializer>(v: &Arc<Planet>, s: S) -> Result<S::Ok, S::Error> {
        v.definition().serialize(s)
    }
    pub fn deserialize<'de, D: serde::Deserializer<'de>>(d: D) -> Result<Arc<Planet>, D::Error> {
        build(Definition::deserialize(d)?).map_err(serde::de::Error::custom)
    }
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Observation {
    /// Only the owner's flight state and filtered sensor contacts.
    pub flight: gravity_fleet::Observation,
    /// A stationary, supported anchor in the frame of the rotating primary.
    pub landed: bool,
    pub supported: bool,
    pub lost: bool,
    anchor: Option<(Frame, Anchor)>,
    near: bool,
}

impl Observation {
    /// Project parked traffic without advancing any undisclosed neighbor.
    /// Contact and ignition from the surface require a new physical branch.
    /// Refuse those cases rather than coasting through the primary.
    pub fn forecast(&self, edit: Option<Plan>, times: &[i64]) -> Result<Vec<Trace>, String> {
        if !self.near && !self.lost {
            return self.flight.forecast(edit, times);
        }
        let ship = &self.flight.ship;
        let end = times.last().copied().unwrap_or(ship.now());
        if times.len() > 4096
            || end > ship.now().saturating_add(3_600_000_000)
            || times.first().is_some_and(|&t| t < ship.now())
            || times.windows(2).any(|t| t[0] > t[1])
        {
            return Err("invalid forecast range".into());
        }
        if self.anchor.is_none() && !self.lost
            || edit.is_some()
            || ship.burning()
            || ship
                .pending()
                .flat_map(|p| p.legs.iter())
                .any(|b| b.start_us <= end)
        {
            return Err("surface forecast requires a physical branch".into());
        }
        let at_rest = ship.state()?;
        let mut result = Vec::with_capacity(times.len());
        for &at_us in times {
            let mut body = at_rest;
            if let Some((frame, point)) = self.anchor {
                body.r_m = frame.at(at_us) * point.position;
                body.v_m_s = frame.omega().cross(&body.r_m);
            }
            result.push(Trace {
                at_us,
                body,
                fuel_mg: ship.fuel_mg(),
                records: vec![],
            })
        }
        Ok(result)
    }
}

impl Landing {
    /// The new primary's body and inertial axes agree at this physical cut.
    pub fn new(space: Physical, definition: Definition) -> Result<Self, String> {
        let epoch_us = space.now();
        let ground = Ground {
            epoch_us,
            planet: recipe::build(definition)?,
            tracks: BTreeMap::new(),
            cache: Default::default(),
        };
        let world = Self { space, ground };
        world.validate(epoch_us)?;
        Ok(world)
    }
    pub fn definition(&self) -> &Definition {
        self.ground.planet.definition()
    }
    pub fn on_surface_solver(&self, id: u64) -> bool {
        self.ground.tracks.contains_key(&id)
    }
    pub fn landed(&self, id: u64) -> bool {
        self.ground
            .tracks
            .get(&id)
            .is_some_and(|t| t.parked.is_some())
    }
    pub fn observe(&self, actor: Actor, id: u64) -> Result<Observation, String> {
        let flight = self.space.fleet.observe(actor, id)?;
        let track = self.ground.tracks.get(&id);
        let anchor = track
            .and_then(|t| t.parked)
            .map(|a| (self.ground.frame(), a));
        Ok(Observation {
            flight,
            landed: anchor.is_some(),
            supported: track.is_some_and(|t| t.supported),
            lost: self.space.is_grounded(id),
            anchor,
            near: track.is_some(),
        })
    }
}
impl Ground {
    fn frame(&self) -> Frame {
        Frame::new(self.epoch_us, self.planet.definition().spin_rad_s)
    }
}
impl Model for Landing {
    type Action = Action;
    type Control = Manual;

    fn validate(&self, at: i64) -> Result<(), String> {
        self.space.validate(at)?;
        if self.ground.epoch_us > at
            || self.definition().radius_m != self.space.fleet.primary_radius_m
        {
            return Err("inconsistent landing primary or epoch".into());
        }
        let frame = self.ground.frame();
        let axes = frame.at(at);
        for (&id, t) in &self.ground.tracks {
            let rig = self.space.rigs.get(&id).ok_or("unassigned ground motion")?;
            if self.space.is_active(id)
                || self.space.is_grounded(id)
                || !(0..DELAY_US).contains(&t.clear_us)
                || !(0..=DELAY_US).contains(&t.quiet_us)
                || t.parked.is_some() != (t.quiet_us == DELAY_US)
                || (t.quiet_us > 0 && !t.supported)
            {
                return Err("inconsistent ground motion".into());
            }
            if let Some(a) = t.parked {
                let ship = self.space.fleet.ships[&id].vehicle.state()?;
                let Resolution::Moved {
                    position_m,
                    velocity_m_s,
                    attitude,
                    spin,
                } = frame.lift(axes, a.still())
                else {
                    unreachable!()
                };
                if !(1.0..=self.definition().radius_m * 1.5).contains(&a.position.norm())
                    || !(0.0..1e-9).contains(&(a.attitude.norm() - 1.).abs())
                    || (position_m - ship.r_m).norm() > 1e-6
                    || (velocity_m_s - ship.v_m_s).norm() > 1e-7
                    || attitude.angle_to(&rig.orientation) > 1e-8
                    || (spin - rig.spin).norm() > 1e-9
                {
                    return Err("inconsistent surface anchor".into());
                }
            }
        }
        Ok(())
    }
    fn permit(&self, actor: Actor, slot: Slot, op: &Op<Action>) -> Option<Permit> {
        self.space.permit(actor, slot, op)
    }
    fn phase(a: &Action) -> Phase {
        Fleet::phase(a)
    }
    fn next(&self, from: i64, limit: i64) -> Result<i64, String> {
        self.space.next(from, limit)
    }
    fn arrive(&mut self, from: i64, out: &mut Emit) -> Result<(), String> {
        let mut facts = Vec::new();
        self.space.arrive_with(from, out, |space, to| {
            self.ground.advance(space, to, &mut facts)
        })?;
        for (id, event, push) in facts {
            out.to(
                self.space.fleet.ships[&id].owner,
                id,
                event,
                "",
                &push.to_le_bytes(),
            )?;
        }
        Ok(())
    }
    fn apply(
        &mut self,
        call: Call<Action>,
        action: &Action,
        out: &mut Emit,
    ) -> Result<&'static str, String> {
        let result = self.space.apply(call, action, out)?;
        if result == "TRANSFERRED"
            && let Action::Donate { to, .. } = action
        {
            // A fuel parcel carries momentum. Do not silently discard it by
            // snapping its recipient back to a saved anchor.
            if let Some(t) = self.ground.tracks.get_mut(to) {
                t.quiet_us = 0;
                t.parked = None;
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
        self.space.control(slot, value, out)
    }
    fn neutral(value: &Manual) -> bool {
        Fleet::neutral(value)
    }
    fn resolve(&mut self, phase: Phase, out: &mut Emit) -> Result<(), String> {
        self.space.resolve(phase, out)
    }
}
