//! File-driven local exercise of the host adapter. Session, authority time,
//! leases and grant selection here belong to a trusted fixture builder.
use super::*;
use gravity_authority::{Domain, Effects, Input, Request, Sealed, Session};
use gravity_coupling::rig::{self, Hardware};
use gravity_dynamics::Body;
use gravity_flight::Engine;
use sha2::{Digest, Sha256};
use std::collections::{BTreeMap, BTreeSet};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Equipment {
    pub members: u32,
    pub engine: Engine,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Scenario {
    pub version: u32,
    pub hz: u32,
    pub ticks: u64,
    pub restore_tick: u64,
    pub layout: Layout,
    pub profile: market::Profile,
    pub equipment: BTreeMap<Id, Equipment>,
    pub commands: Vec<Command>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Command {
    pub tick: u64,
    pub actor: Actor,
    pub id: String,
    pub ship: Option<Id>,
    pub op: Intent,
    /// Fault injection for stale authority receipts.
    pub epoch: Option<u64>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum Intent {
    Claim,
    Release,
    Leave,
    Invoke(Action),
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Decision {
    pub tick: u64,
    pub actor: Actor,
    pub id: String,
    pub outcome: String,
    pub approach: Option<Approach>,
}
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Notice {
    pub actor: Actor,
    pub seq: u64,
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    pub subject: Id,
    pub kind: String,
    pub cause: String,
}
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Report {
    pub rules: String,
    pub decisions: Vec<Decision>,
    pub events: Vec<Notice>,
    pub balances_micro: BTreeMap<Actor, u64>,
    pub ships: BTreeMap<Id, Reading>,
    pub audit: Audit,
    pub digest: String,
    pub restored_tick: u64,
    pub restored_in_burn: bool,
    pub replayed_ticks: u64,
}

fn bytes<T: Serialize>(v: &T) -> Result<Vec<u8>, String> {
    bincode::serialize(v).map_err(|e| e.to_string())
}

impl Scenario {
    pub fn open(&self) -> Result<Domain<Harbor>, String> {
        self.layout.validate()?;
        if self.version != 1
            || !(1..=240).contains(&self.hz)
            || !(2..=4096).contains(&self.ticks)
            || !(1..self.ticks).contains(&self.restore_tick)
            || self.commands.len() > 512
            || !(1..=LIMIT).contains(&self.equipment.len())
            || !self.equipment.keys().eq(self.profile.vehicles.keys())
        {
            return Err("unsupported fixture version, cadence, equipment or budget".into());
        }
        let mut keys = BTreeSet::new();
        for c in &self.commands {
            if !(1..=self.ticks).contains(&c.tick)
                || !gravity_flight::identifier(&c.id)
                || !keys.insert((c.actor, &c.id))
                || c.actor == 0
            {
                return Err("invalid or repeated command identity or tick".into());
            }
        }
        let at = self.layout.epoch_us;
        let p = Market::new_piloted(self.profile.clone(), at).map_err(fail)?;
        let mut definitions: BTreeMap<u64, Hardware> = BTreeMap::new();
        let mut rigs = BTreeMap::new();
        let mut ships = BTreeMap::new();
        let mu = self.layout.mu_m3_s2;
        for (&id, equipment) in &self.equipment {
            let spec = &self.profile.vehicles[&id];
            let m = p.manifest(id).map_err(fail)?;
            let body = self.layout.at(spec.at, at)?;
            let hardware = rig::beam(equipment.members, m.dry_mg as f64 / 1e6)?;
            rigs.insert(id.0, hardware.install(id.0, false)?);
            definitions.insert(id.0, hardware);
            let mut vehicle = Vehicle::new(
                &self.layout.frame,
                mu,
                at,
                Body {
                    mass_kg: (m.dry_mg + m.fuel_mg) as f64 / 1e6,
                    ..body
                },
                equipment.engine.clone(),
                m.fuel_mg,
            )?;
            if m.cargo_mg != 0 {
                vehicle.post_cargo(m.cargo_mg as i64, body.v_m_s)?
            }
            ships.insert(
                id.0,
                Ship {
                    owner: spec.owner,
                    epoch: 1,
                    vehicle,
                    service: BTreeSet::new(),
                    beacon_w: 2000.0,
                },
            );
        }
        let fleet = Fleet::assemble(
            flight::Access::Isolated,
            self.layout.primary_radius_m,
            ships,
            BTreeMap::new(),
        )?;
        let first = *self.layout.stations.keys().next().ok_or("no stations")?;
        let reference = Reference {
            epoch: at,
            orbit: self.layout.at(first, at)?,
            mu,
        };
        let space = Physical::new(fleet, reference, definitions, rigs)?;
        let harbor = Harbor::new(self.layout.clone(), self.profile.clone(), space)?;
        Domain::new(at, self.hz, harbor)
    }

    pub fn inputs(&self, domain: &Domain<Harbor>) -> Result<Vec<Sealed<Harbor>>, String> {
        self.commands
            .iter()
            .filter(|c| c.tick == domain.tick + 1)
            .map(|c| c.seal(domain))
            .collect()
    }
    pub fn run(&self) -> Result<Report, String> {
        let mut d = self.open()?;
        let mut restored = None;
        let mut restored_in_burn = false;
        let mut decisions = Vec::new();
        let mut events = Vec::new();
        let mut transcript = Sha256::new();
        transcript.update(bytes(&d)?);
        for tick in 1..=self.ticks {
            let inputs = self.inputs(&d)?;
            let (next, effects) = d.propose(&inputs)?;
            transcript.update(bytes(&(&inputs, &effects, &next))?);
            if let Some(branch) = restored.take() {
                let branch: Domain<Harbor> = branch;
                let (other, observations) = branch.propose(&inputs)?;
                if observations != effects || bytes(&other)? != bytes(&next)? {
                    return Err(format!("divergent replay at tick {tick}"));
                }
                restored = Some(other);
            }
            if tick == self.restore_tick {
                let snapshot = bytes(&next)?;
                let branch: Domain<Harbor> =
                    bincode::deserialize(&snapshot).map_err(|e| e.to_string())?;
                branch.validate()?;
                branch.model.audit()?;
                if bytes(&branch)? != snapshot {
                    return Err("changed restored cut".into());
                }
                restored_in_burn = branch
                    .model
                    .space
                    .fleet
                    .ships
                    .values()
                    .any(|s| s.vehicle.burning());
                restored = Some(branch);
            }
            for receipt in &effects.receipts {
                let approach = measurement(&next, &inputs, &effects, receipt.actor, &receipt.id)?;
                decisions.push(Decision {
                    tick,
                    actor: receipt.actor,
                    id: receipt.id.clone(),
                    outcome: receipt.outcome.clone(),
                    approach,
                });
            }
            for e in effects.events {
                events.push(Notice {
                    actor: e.actor,
                    seq: e.seq,
                    at_us: e.at_us,
                    subject: Id(e.subject),
                    kind: e.kind,
                    cause: e.cause,
                });
            }
            d = next;
        }
        let audit = d.model.audit()?;
        let mut balances_micro = BTreeMap::new();
        for actor in self.profile.participants.keys() {
            balances_micro.insert(
                *actor,
                d.model.market.view(*actor).map_err(fail)?.available_micro,
            );
        }
        let mut ships = BTreeMap::new();
        for &id in self.equipment.keys() {
            ships.insert(id, d.model.reading(id)?);
        }
        Ok(Report {
            rules: RULES.into(),
            decisions,
            events,
            balances_micro,
            ships,
            audit,
            digest: format!("{:x}", transcript.finalize()),
            restored_tick: self.restore_tick,
            restored_in_burn,
            replayed_ticks: self.ticks - self.restore_tick,
        })
    }
}

fn measurement(
    d: &Domain<Harbor>,
    inputs: &[Sealed<Harbor>],
    effects: &Effects,
    actor: Actor,
    id: &str,
) -> Result<Option<Approach>, String> {
    if let Some(e) = effects
        .events
        .iter()
        .find(|e| e.actor == actor && e.cause == id && e.kind == "BERTH_SECURED")
    {
        let (a, _): (Approach, market::Meter) =
            bincode::deserialize(&e.detail).map_err(|e| e.to_string())?;
        return Ok(Some(a));
    }
    for i in inputs {
        if let Input::Command(c) = i
            && c.session.actor == actor
            && c.order.id == id
            && let Op::Invoke(Action::Capture { site }) = &c.order.op
        {
            return Ok(d.model.approach(actor, Id(c.order.slot.entity), *site).ok());
        }
    }
    Ok(None)
}

impl Command {
    pub fn seal(&self, d: &Domain<Harbor>) -> Result<Sealed<Harbor>, String> {
        let actor = self.actor;
        let session = Session {
            actor,
            id: format!("crew.{actor}"),
        };
        let op = match &self.op {
            Intent::Claim => Op::Claim,
            Intent::Release => Op::Release,
            Intent::Leave => return Ok(Input::Leave(session)),
            Intent::Invoke(action) => Op::Invoke(action.clone()),
        };
        let slot = self
            .ship
            .map_or_else(|| trade_slot(actor), |ship| flight::flight_slot(ship.0));
        let grant = d.model.permit(actor, slot, &op).unwrap_or(Permit {
            config: 1,
            epoch: 1,
            lease_required: false,
        });
        let lease = d
            .leases
            .get(&slot)
            .filter(|l| l.session == session)
            .map(|l| l.id.clone())
            .unwrap_or_default();
        let expires_us = d
            .boundary(self.tick)?
            .checked_add(500_000)
            .ok_or("command deadline overflow")?;
        Ok(Input::Command(Request {
            session,
            order: Order {
                id: self.id.clone(),
                slot,
                epoch: self.epoch.unwrap_or(grant.epoch),
                config: grant.config,
                lease,
                expires_us,
                op,
            },
            issue: format!("grant.{}", self.id),
            rtt_us: 50_000,
        }))
    }
}
