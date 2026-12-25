//! Optional headless interception scenario. The policy operates on delayed,
//! scoped pilot cuts. Only the physical solver can resolve a collision.
mod geometry;
mod policy;
use geometry::Assemblies;
use gravity_authority::{Domain, Op, Sealed};
use gravity_dynamics::{Body, coast};
use gravity_effects::{Consequence, Resolution};
use gravity_fleet::{Access, Action, Fleet, formation};
use gravity_flight::{Burn, Engine, Plan, Power, Vehicle};
use gravity_guidance::fleet::Context;
use gravity_regions::Occluder;
use gravity_runtime::Id;
use gravity_spatial::Vec3;
use policy::{Agent, command};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::BTreeMap;

const STEP: i64 = 10_000;
const SECOND: i64 = 1_000_000;
const HORIZON: i64 = 12 * SECOND;
const CARRIER: u32 = 1;
const SEEKER: u32 = 2;
const DEFENDER: u32 = 3;

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Scenario {
    pub version: u16,
    #[serde(with = "gravity_runtime::instant")]
    pub epoch_us: i64,
    pub latency_ms: u32,
    pub seeker_work: u32,
    pub defender_work: u32,
    pub sweep_work: u32,
    pub evasive_burn: bool,
    pub reacquire: bool,
    pub point_defense: bool,
    pub optical_screen: bool,
    pub seeker_fuel_mg: u32,
    pub defender_fuel_mg: u32,
}
impl Scenario {
    fn validate(&self) -> Result<(), String> {
        if self.version != 1
            || self
                .epoch_us
                .checked_add(604_800_000_000 + HORIZON)
                .is_none()
            || self.latency_ms > 1200
            || !self.latency_ms.is_multiple_of(10)
            || self.seeker_work > 100_000
            || self.defender_work > 100_000
            || !(1..=1_000_000).contains(&self.sweep_work)
            || self.seeker_fuel_mg > 2_000_000
            || self.defender_fuel_mg > 1_000_000
        {
            return Err("invalid engagement profile, timing or budget".into());
        }
        Ok(())
    }
    fn world(&self) -> Result<State, String> {
        self.validate()?;
        let mut fleet = formation(
            self.epoch_us,
            if self.point_defense { 3 } else { 2 },
            Access::Isolated,
        )?;
        let origin = carrier();
        for (&id, ship) in &mut fleet.ships {
            let (position, velocity, mass_kg, fuel, flow, exhaust) = match ship.owner {
                CARRIER => (
                    Vec3::zeros(),
                    Vec3::zeros(),
                    1100.,
                    40_000_000,
                    1_000_000,
                    3_000.,
                ),
                SEEKER => (
                    Vec3::new(6., -600., -12.),
                    Vec3::y() * 60.,
                    10.,
                    self.seeker_fuel_mg as u64,
                    200_000,
                    1_200.,
                ),
                DEFENDER => (
                    Vec3::new(18., -90., 12.),
                    Vec3::zeros(),
                    6.,
                    self.defender_fuel_mg as u64,
                    400_000,
                    1_200.,
                ),
                _ => return Err("unknown participant".into()),
            };
            let body = Body {
                r_m: origin.r_m + position,
                v_m_s: origin.v_m_s + velocity,
                mass_kg,
            };
            let engine = Engine {
                id: "main".into(),
                flow_mg_s: flow,
                exhaust_m_s: exhaust,
                capacity_mg: fuel.max(1),
            };
            ship.vehicle = Vehicle::new("primary", 1e11, self.epoch_us, body, engine, fuel)?;
            // No global identities or alternate telemetry become targeting data.
            let observe = match ship.owner {
                SEEKER => CARRIER,
                DEFENDER => SEEKER,
                _ => SEEKER,
            };
            fleet
                .scopes
                .get_mut(&(id as u32))
                .ok_or("missing scope")?
                .retain(|k, _| *k == Id(observe.into()));
        }
        fleet.fuel_endowment_mg = fleet.accounted_mg()?;
        let domain = Domain::new(self.epoch_us, 100, fleet)?;
        let mut agents = vec![Agent::new(
            self.epoch_us,
            SEEKER,
            self.seeker_work,
            self.reacquire,
        )?];
        if self.point_defense {
            agents.push(Agent::new(
                self.epoch_us,
                DEFENDER,
                self.defender_work,
                false,
            )?);
        }
        Ok(State {
            domain,
            agents,
            sweep_left: self.sweep_work as usize,
            decisions: Vec::new(),
            events: Vec::new(),
        })
    }
}
fn screens(s: &Scenario, at: i64) -> Result<Vec<Occluder>, String> {
    let mut blocking = Vec::new();
    if s.optical_screen {
        // An absorbing cloud on its own prescribed trajectory. It is an
        // optical volume, never a physical collider or a forced hit.
        let base = carrier();
        let (path, _) = coast(
            1e11,
            (base.r_m - Vec3::y() * 300.).into(),
            base.v_m_s.into(),
            (at - s.epoch_us) as f64 / 1e6,
        )?;
        blocking.push(Occluder {
            center_m: path.into(),
            radius_m: 25.,
        });
    }
    Ok(blocking)
}
fn carrier() -> Body {
    let inclination = 0.14_f64;
    Body {
        r_m: Vec3::x() * 200_000.,
        v_m_s: Vec3::new(0., inclination.cos(), inclination.sin()) * 500_000f64.sqrt(),
        mass_kg: 1100.,
    }
}
fn view(d: &Domain<Fleet>, actor: u32) -> Result<gravity_fleet::Observation, String> {
    d.model.observe(actor, actor.into())
}
fn context(actor: u32) -> Context {
    Context {
        actor,
        generation: Id(1),
        rules: "gravity.fleet.1".into(),
        content: "engagement.1".into(),
    }
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct DecisionRecord {
    pub actor: u32,
    #[serde(with = "gravity_runtime::instant")]
    pub sample_us: i64,
    #[serde(with = "gravity_runtime::instant")]
    pub delivered_us: i64,
    pub observed: bool,
    pub outcome: String,
    pub work: u32,
    pub estimated_miss_m: Option<f64>,
    pub proposed_mg: Option<String>,
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct BurnEvent {
    pub actor: u32,
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    pub state: String,
}
/// Privileged local experiment output. An online host must filter by actor.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Report {
    pub outcome: String,
    #[serde(with = "gravity_runtime::instant")]
    pub committed_until_us: i64,
    pub decisions: Vec<DecisionRecord>,
    pub burns: Vec<BurnEvent>,
    pub fuel_spent_mg: BTreeMap<u32, String>,
    pub contact: Option<Resolution>,
    pub component: Option<Consequence>,
    pub work: u32,
    pub replayed_cuts: u32,
    pub restored_cuts: u32,
    pub sealed_steps: u32,
    pub recording_sha256: String,
}
#[derive(Clone, Serialize, Deserialize)]
struct State {
    domain: Domain<Fleet>,
    agents: Vec<Agent>,
    decisions: Vec<DecisionRecord>,
    events: Vec<BurnEvent>,
    sweep_left: usize,
}
fn bytes(value: &impl Serialize) -> Result<Vec<u8>, String> {
    bincode::serialize(value).map_err(|e| e.to_string())
}
impl State {
    fn orders(&mut self, s: &Scenario) -> Result<Vec<Sealed<Fleet>>, String> {
        let d = &self.domain;
        if d.tick == 0 {
            return d
                .model
                .ships
                .values()
                .map(|ship| command(ship.owner, &view(d, ship.owner)?, "claim", Op::Claim))
                .collect();
        }
        let mut batch = vec![];
        if d.tick == 1 && s.evasive_burn {
            let own = view(d, CARRIER)?;
            let evasion = Plan {
                id: "evasion".into(),
                legs: [Burn {
                    id: "normal".into(),
                    start_us: s.epoch_us + 2 * SECOND,
                    duration_us: SECOND,
                    reserve_mg: 1_000_000,
                    power: Power {
                        axis: Vec3::z(),
                        throttle_ppm: 1_000_000,
                    },
                }]
                .into(),
            };
            batch.push(command(
                CARRIER,
                &own,
                "evade",
                Op::Invoke(Action::Arm {
                    frame: own.ship.frame.clone(),
                    engine: own.ship.engine.id.clone(),
                    plan: evasion,
                }),
            )?);
        }
        for agent in &mut self.agents {
            if agent.sample_due(d.now) {
                let observation = view(d, agent.actor)?;
                agent.sample(s.latency_ms, &screens(s, d.now)?, observation)?;
            }
            if agent.delivery_due(d.now) {
                let observation = view(d, agent.actor)?;
                if let Some(input) = agent.poll((&observation).into(), &mut self.decisions)? {
                    batch.push(input);
                }
            }
        }
        Ok(batch)
    }
    fn step(&mut self, inputs: &[Sealed<Fleet>]) -> Result<([u8; 32], [u8; 32]), String> {
        let (next, effects) = self.domain.propose(inputs)?;
        for receipt in &effects.receipts {
            if !matches!(receipt.outcome.as_str(), "CLAIMED" | "SCHEDULED") {
                return Err(format!("rejected order {}", receipt.outcome));
            }
        }
        for event in effects.events.iter().filter(|e| {
            matches!(
                e.kind.as_str(),
                "IGNITED" | "FINISHED" | "INTERRUPTED" | "SKIPPED"
            )
        }) {
            self.events.push(BurnEvent {
                actor: event.actor,
                at_us: event.at_us,
                state: event.kind.clone(),
            });
        }
        self.domain = next;
        let sealed = Sha256::digest(bytes(&(&self.domain, &effects, inputs))?).into();
        Ok((
            Sha256::digest(bytes(&(&self, &effects, inputs))?).into(),
            sealed,
        ))
    }
}

struct Entry {
    inputs: Vec<u8>,
    digest: [u8; 32],
}
struct Pass {
    tape: Vec<Entry>,
    state: State,
    digests: Vec<[u8; 32]>,
    checkpoint: Option<Vec<u8>>,
    impact: Option<(Resolution, Consequence)>,
}
fn simulate(
    s: &Scenario,
    assemblies: &Assemblies,
    mut state: State,
    save: bool,
) -> Result<Pass, String> {
    let mut tape = Vec::new();
    let mut digests = Vec::new();
    let mut checkpoint = None;
    let mut impact = None;
    let until = s.epoch_us + HORIZON;
    while state.domain.now < until {
        if save && state.domain.now == s.epoch_us + 200_000 {
            checkpoint = Some(bytes(&state)?);
        }
        // Physical resolution always precedes orders at the next boundary.
        // A terminal contact suspends the free-flight domain at its last cut.
        if let Some(hit) = assemblies.contact(&state.domain, &mut state.sweep_left)? {
            impact = Some(hit);
            break;
        }
        let inputs = state.orders(s)?;
        let (digest, sealed) = state.step(&inputs)?;
        digests.push(digest);
        if save {
            tape.push(Entry {
                inputs: bytes(&inputs)?,
                digest: sealed,
            });
        }
    }
    digests.push(Sha256::digest(bytes(&(&state, &impact))?).into());
    Ok(Pass {
        tape,
        state,
        digests,
        checkpoint,
        impact,
    })
}

/// Independent of policy code and policy budgets. Reapply exact typed inputs
/// and re-evaluate every physical interval, including the final fractional cut.
fn replay_accepted(
    assemblies: &Assemblies,
    genesis: &[u8],
    budget: u32,
    first: &Pass,
) -> Result<(), String> {
    let mut d: Domain<Fleet> = bincode::deserialize(genesis).map_err(|e| e.to_string())?;
    d.validate()?;
    let mut remaining = budget as usize;
    for entry in &first.tape {
        if assemblies.contact(&d, &mut remaining)?.is_some() {
            return Err("unexpected early contact on replay".into());
        }
        let inputs: Vec<Sealed<Fleet>> =
            bincode::deserialize(&entry.inputs).map_err(|e| e.to_string())?;
        let (next, effects) = d.propose(&inputs)?;
        let digest: [u8; 32] = Sha256::digest(bytes(&(&next, &effects, &inputs))?).into();
        if digest != entry.digest {
            return Err(format!("divergent sealed batch at {}", next.tick));
        }
        d = next;
    }
    let impact = if first.impact.is_some() {
        assemblies.contact(&d, &mut remaining)?
    } else {
        None
    };
    if impact != first.impact
        || remaining != first.state.sweep_left
        || bytes(&d)? != bytes(&first.state.domain)?
    {
        return Err("divergent terminal cut on sealed replay".into());
    }
    Ok(())
}
pub fn run_json(raw: &[u8]) -> Result<Report, String> {
    if raw.len() > 65536 {
        return Err("engagement input budget".into());
    }
    run(&serde_json::from_slice(raw).map_err(|e| e.to_string())?)
}
pub fn run(s: &Scenario) -> Result<Report, String> {
    let assemblies = Assemblies::new()?;
    let world = s.world()?;
    let genesis = bytes(&world.domain)?;
    let first = simulate(s, &assemblies, world, true)?;
    replay_accepted(&assemblies, &genesis, s.sweep_work, &first)?;
    let repeated = simulate(s, &assemblies, s.world()?, false)?;
    if first.digests != repeated.digests {
        return Err("engagement replay divergence".into());
    }
    let checkpoint = first.checkpoint.ok_or("missing engagement checkpoint")?;
    let restored: State = bincode::deserialize(&checkpoint).map_err(|e| e.to_string())?;
    restored.domain.validate()?;
    let start = restored.domain.tick as usize;
    let resumed = simulate(s, &assemblies, restored, false)?;
    if first.digests[start..] != resumed.digests {
        return Err("engagement checkpoint divergence".into());
    }
    let state = first.state;
    let mut digest = Sha256::new();
    for seal in &first.digests {
        digest.update(seal);
    }
    let outcome = match first.impact {
        Some((r, _)) if r.local.source[1].body == u64::from(DEFENDER) => "defense_contact",
        Some((r, _)) if r.local.source[0].body == u64::from(DEFENDER) => "friendly_contact",
        Some(_) => "carrier_contact",
        None => "clear",
    };
    Ok(Report {
        outcome: outcome.into(),
        committed_until_us: state.domain.now,
        decisions: state.decisions,
        burns: state.events,
        fuel_spent_mg: state
            .domain
            .model
            .ships
            .values()
            .map(|ship| (ship.owner, ship.vehicle.spent_mg().to_string()))
            .collect(),
        contact: first.impact.map(|v| v.0),
        component: first.impact.map(|v| v.1),
        work: s.sweep_work - state.sweep_left as u32,
        replayed_cuts: first.digests.len() as u32,
        restored_cuts: resumed.digests.len() as u32,
        sealed_steps: first.tape.len() as u32,
        recording_sha256: format!("{:x}", digest.finalize()),
    })
}
