//! Author-facing adapter over the same sealed input and coupled state used by
//! the optional physical server. This is a trusted offline tool. Only readings,
//! events and receipts are scoped. Cuts and proof hashes are operator-only.
use super::*;
use base64::{Engine as _, engine::general_purpose::STANDARD};
use gravity_authority::{Op, Order, Request, Sample, Session};
use gravity_content::{Patch, fingerprint, identifier};
use gravity_coupling::Physical;
use gravity_fleet::{Access, Action, Manual, flight_slot};
use gravity_flight::{Burn, Plan, Power, Record};
use gravity_workshop::Blueprint;
use schemars::JsonSchema;
use serde_json::{Value, json};
mod batch;
pub use batch::{RequestKind, execute};
pub const PROFILE: &str = "orbital";
pub const VERSION: &str = "gravity.experiment.orbital@1";
pub type Sandbox = Branch<Physical>;

#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Case {
    pub schema: u32,
    pub id: String,
    pub profile: String,
    /// The adapter is deterministic. The seed participates in the branch
    /// identity, but the workshop fixture has no stochastic perturbation.
    #[schemars(with = "String")]
    pub seed: Id,
    pub observer: Actor,
    #[serde(default)]
    pub driver: Driver,
    #[serde(default)]
    pub budget: Budget,
    #[serde(default)]
    pub isolated: bool,
    pub stop_tick: u64,
    #[serde(default)]
    pub samples: Vec<u64>,
    #[serde(default)]
    pub commands: Vec<Command>,
    #[serde(default)]
    pub expect: Vec<Expect>,
}

#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Command {
    pub tick: u64,
    pub actor: Actor,
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    #[schemars(with = "Option<String>")]
    pub subject: Option<Id>,
    #[serde(default)]
    pub session: Option<String>,
    /// Issued grant ID for a claim or the previous claim's ID for an order.
    #[serde(default)]
    pub grant: Option<String>,
    #[serde(default)]
    pub epoch: Option<u64>,
    #[serde(default)]
    pub config: Option<u64>,
    #[serde(default)]
    pub rtt_us: u32,
    pub action: Verb,
}

#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(tag = "kind", rename_all = "snake_case", deny_unknown_fields)]
pub enum Verb {
    Claim,
    Release,
    Leave,
    Resume,
    Takeover,
    Valve {
        open: bool,
    },
    Donate {
        #[schemars(with = "String")]
        to: Id,
        recipient_epoch: u64,
        amount_mg: u64,
    },
    Cancel {
        plan: String,
    },
    Arm {
        plan: String,
        legs: Vec<Leg>,
    },
    Sample {
        sequence: u64,
        generation: u64,
        power: Option<Throttle>,
    },
}

#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Leg {
    pub id: String,
    /// Time after the blueprint's epoch in integral microseconds.
    pub offset_us: String,
    pub duration_us: String,
    pub reserve_mg: u64,
    pub power: Throttle,
}
#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Throttle {
    pub axis: [f64; 3],
    pub throttle_ppm: u32,
}
impl Throttle {
    fn convert(&self) -> Power {
        Power {
            axis: self.axis.into(),
            throttle_ppm: self.throttle_ppm,
        }
    }
}
#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(tag = "kind", rename_all = "snake_case", deny_unknown_fields)]
pub enum Expect {
    Event {
        name: String,
        #[serde(default)]
        offset_us: Option<String>,
    },
    Outcome {
        id: String,
        code: String,
    },
    Final {
        field: Metric,
        min: f64,
        max: f64,
    },
}
#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum Metric {
    SpentMg,
    FuelMg,
    CorePeakK,
    MassKg,
    ConsumedMj,
    ContactCount,
    RangeM,
    RadialSpeedMS,
}
impl Metric {
    fn read(&self, v: &Value) -> Option<f64> {
        let key = match self {
            Self::SpentMg => "spent_mg",
            Self::FuelMg => "fuel_mg",
            Self::CorePeakK => "core_peak_k",
            Self::MassKg => "mass_kg",
            Self::ConsumedMj => "consumed_mj",
            Self::ContactCount => "contact_count",
            Self::RangeM => "nearest_m",
            Self::RadialSpeedMS => "radial_m_s",
        };
        v.get(key)?.as_f64()
    }
}

impl Command {
    fn seal(&self, world: &Domain<Physical>) -> Result<Sealed<Physical>, String> {
        let f = &world.model.fleet;
        let at = world.boundary(self.tick)?;
        let actor = self.actor;
        if let Verb::Resume = self.action {
            return if actor == 0 {
                Ok(Input::Resume)
            } else {
                Err("resume requires system actor 0".into())
            };
        }
        let owner = f.subject(actor).ok_or("unknown actor")?;
        let session = Session {
            actor,
            id: self
                .session
                .clone()
                .unwrap_or_else(|| format!("session.{actor}")),
        };
        if !identifier(&session.id) || self.grant.as_deref().is_some_and(|g| !identifier(g)) {
            return Err("invalid session or grant identity".into());
        }
        if let Verb::Leave = self.action {
            return Ok(Input::Leave(session));
        }
        let subject = self.subject.map_or(owner, |x| x.0);
        let slot = flight_slot(subject);
        let ship = f.ships.get(&subject).ok_or("unknown subject")?;
        let vehicle = &ship.vehicle;
        let grant = self.grant.clone().unwrap_or_default();
        let op = match &self.action {
            Verb::Resume | Verb::Leave => unreachable!(),
            Verb::Sample {
                sequence,
                generation,
                power,
            } => {
                return Ok(Input::Sample(Sample {
                    session,
                    slot,
                    lease: grant,
                    generation: *generation,
                    sequence: *sequence,
                    issued_us: at,
                    value: Manual(power.as_ref().map(Throttle::convert)),
                }));
            }
            Verb::Claim => Op::Claim,
            Verb::Release => Op::Release,
            Verb::Takeover => Op::Invoke(Action::Takeover),
            Verb::Valve { open } => Op::Invoke(Action::Valve { open: *open }),
            Verb::Donate {
                to,
                recipient_epoch,
                amount_mg,
            } => Op::Invoke(Action::Donate {
                to: to.0,
                recipient_epoch: *recipient_epoch,
                amount_mg: *amount_mg,
            }),
            Verb::Cancel { plan } => Op::Invoke(Action::Cancel { plan: plan.clone() }),
            Verb::Arm { plan, legs } => {
                let mut burns = std::collections::VecDeque::new();
                for leg in legs {
                    burns.push_back(Burn {
                        id: leg.id.clone(),
                        start_us: world
                            .epoch_us
                            .checked_add(gravity_runtime::decimal(&leg.offset_us)?)
                            .ok_or("burn instant overflow")?,
                        duration_us: gravity_runtime::decimal(&leg.duration_us)?,
                        power: leg.power.convert(),
                        reserve_mg: leg.reserve_mg,
                    })
                }
                Op::Invoke(Action::Arm {
                    frame: vehicle.frame.clone(),
                    engine: vehicle.engine.id.clone(),
                    plan: Plan {
                        id: plan.clone(),
                        legs: burns,
                    },
                })
            }
        };
        if !gravity_flight::identifier(&self.id) {
            return Err("order requires a stable command ID".into());
        }
        let issue = if matches!(op, Op::Claim) {
            self.grant.clone().unwrap_or_else(|| self.id.clone())
        } else {
            String::new()
        };
        Ok(Input::Command(Request {
            session,
            order: Order {
                id: self.id.clone(),
                slot,
                epoch: self.epoch.unwrap_or(ship.epoch),
                config: self.config.unwrap_or(vehicle.config),
                lease: grant,
                expires_us: at.checked_add(1_000_000).ok_or("expiry overflow")?,
                op,
            },
            issue,
            rtt_us: self.rtt_us,
        }))
    }
}

pub struct Prepared {
    pub case: Case,
    pub branch: Sandbox,
    pub script: Script<Physical>,
}
impl Case {
    pub fn schema() -> Value {
        gravity_content::schema::<Self>()
    }
    pub fn edit(&self, id: &str, p: &Patch) -> Result<Self, String> {
        let mut next = gravity_content::revise(
            self,
            p,
            |s| {
                matches!(
                    s,
                    ["", "commands", _, ..]
                        | ["", "expect", ..]
                        | ["", "samples", ..]
                        | ["", "stop_tick" | "isolated" | "seed"]
                )
            },
            |_| Ok(()),
        )?;
        next.id = id.to_string();
        Ok(next)
    }
    pub fn prepare(&self, blueprint: &Blueprint, rules: &str) -> Result<Prepared, String> {
        if self.schema != 1
            || self.profile != PROFILE
            || !identifier(&self.id)
            || self.stop_tick > 5_000_000
        {
            return Err("expected a schema 1 orbital case with valid ID and horizon".into());
        }
        self.budget.check()?;
        if self.commands.len() > 10000
            || self.samples.len() > 512
            || self.expect.len() > 512
            || self.samples.windows(2).any(|w| w[0] >= w[1])
            || self.samples.last().is_some_and(|&t| t > self.stop_tick)
        {
            return Err("case budget or invalid sample instants".into());
        }
        let compiled = blueprint.compile(if self.isolated {
            Access::Isolated
        } else {
            Access::SharedService
        })?;
        let world = compiled.world;
        world
            .model
            .fleet
            .subject(self.observer)
            .ok_or("observer has no ship")?;
        world.boundary(self.stop_tick)?;
        let mut script = Script::<Physical>::new();
        let mut last = 0;
        let mut seen = BTreeSet::new();
        for (i, c) in self.commands.iter().enumerate() {
            if c.tick == 0 || c.tick > self.stop_tick || c.tick < last {
                return Err(format!("commands[{i}] is out of range or order"));
            }
            last = c.tick;
            let sealed = c.seal(&world).map_err(|e| format!("commands[{i}]: {e}"))?;
            if let Input::Command(r) = &sealed
                && !seen.insert((r.session.actor, r.order.id.clone()))
            {
                return Err(format!("duplicate command at commands[{i}]"));
            }
            let group = script.entry(c.tick).or_default();
            if group.len() >= gravity_authority::MAX_INPUTS {
                return Err("batch limit".into());
            }
            group.push(sealed);
        }
        for a in &self.expect {
            match a {
                Expect::Event {
                    offset_us: Some(us),
                    ..
                } => {
                    gravity_runtime::decimal(us)?;
                }
                Expect::Final { min, max, .. }
                    if !min.is_finite() || !max.is_finite() || min > max =>
                {
                    return Err("invalid measurement range".into());
                }
                _ => {}
            }
        }
        let branch = Branch::genesis(
            Signature {
                profile: VERSION.into(),
                rules: rules.into(),
                content: compiled.physics,
                seed: self.seed,
            },
            world,
        )?;
        Ok(Prepared {
            case: self.clone(),
            script,
            branch,
        })
    }
}

fn sample(s: &Domain<Physical>, actor: Actor) -> Result<Value, String> {
    let model = &s.model;
    let id = model.fleet.subject(actor).ok_or("no vessel for actor")?;
    let view = model.fleet.observe(actor, id)?;
    let v = &view.ship;
    let b = v.state()?;
    let rig = model.rigs.get(&id).ok_or("no hardware")?;
    let nearest = view
        .contacts
        .iter()
        .map(|c| (c.r_m - b.r_m).norm())
        .min_by(f64::total_cmp);
    let contacts: Vec<_> = view
        .contacts
        .iter()
        .map(|c| {
            json!({
                "handle":Id(c.handle),"relative_m":c.r_m-b.r_m,"relative_m_s":c.v_m_s-b.v_m_s,
                "flux_w_m2":c.flux_w_m2
            })
        })
        .collect();
    Ok(json!({
        "tick":s.tick,"at_us":s.now.to_string(),"offset_us":(s.now-s.epoch_us).to_string(),
        "subject":Id(id),"frame":v.frame,"position_m":b.r_m,"velocity_m_s":b.v_m_s,
        "radial_m_s":b.r_m.normalize().dot(&b.v_m_s),
        "fuel_mg":v.fuel_mg(),"spent_mg":v.spent_mg(),"mass_kg":b.mass_kg,
        "feed_open":v.connected(),"burning":v.burning(),"powered":rig.powered,"failed":rig.failed,
        "core_peak_k":rig.core_peak(),"consumed_mj":rig.consumed_mj,
        "valid_until_us":view.valid_until.to_string(),"nearest_m":nearest,
        "contact_count":contacts.len(),"contacts":contacts,"truncated":view.truncated,
        "cursor":s.cursors.get(&actor).copied().unwrap_or(0).to_string()
    }))
}

// Bound output even when the domain's per-tick event limit is hit repeatedly.
const RESULT_LIMIT: usize = 2 * 1024 * 1024;
#[derive(Clone, Default, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Readings {
    samples: Vec<Value>,
    events: Vec<Value>,
    receipts: Vec<Value>,
}
impl Readings {
    fn record(&mut self, c: &Case, f: Frame<'_, Physical>) -> Result<(), String> {
        let s = f.state;
        if c.samples.binary_search(&s.tick).is_ok() {
            self.samples.push(sample(s, c.observer)?);
        }
        for e in f.effects.events.iter().filter(|e| e.actor == c.observer) {
            let mut row = json!({"tick":s.tick,"seq":e.seq.to_string(),"at_us":e.at_us.to_string(),
                "offset_us":(e.at_us-s.epoch_us).to_string(),"name":e.kind,"subject":Id(e.subject),"cause":e.cause});
            if matches!(
                e.kind.as_str(),
                "IGNITED" | "FINISHED" | "INTERRUPTED" | "CANCELLED" | "SKIPPED"
            ) && !e.detail.is_empty()
            {
                let r: Record = bincode::deserialize(&e.detail).map_err(|e| e.to_string())?;
                row["record"] = json!(r);
            }
            self.events.push(row);
        }
        for r in f.effects.receipts.iter().filter(|r| r.actor == c.observer) {
            self.receipts
                .push(json!({"tick":s.tick,"id":r.id,"at_us":r.at_us.to_string(),
                "earliest_us":r.earliest_us.to_string(),"code":r.outcome}));
        }
        if self.events.len() + self.receipts.len() > 8192
            || (s.tick.is_multiple_of(128) && gravity_content::bytes(self)?.len() > RESULT_LIMIT)
        {
            return Err("output budget".into());
        }
        Ok(())
    }
    fn through(&self, t: u64) -> Self {
        let filter = |list: &[Value]| {
            list.iter()
                .take_while(|x| x["tick"].as_u64().is_some_and(|tick| tick <= t))
                .cloned()
                .collect()
        };
        Self {
            samples: filter(&self.samples),
            events: filter(&self.events),
            receipts: filter(&self.receipts),
        }
    }
    fn checks(&self, case: &Case, end: &Value) -> Vec<Value> {
        case.expect
            .iter()
            .map(|test| {
                let (pass, actual) = match test {
                    Expect::Event { name, offset_us } => {
                        let hit = self.events.iter().find(|v| {
                            v["name"] == *name
                                && offset_us.as_ref().is_none_or(|t| v["offset_us"] == *t)
                        });
                        (hit.is_some(), json!(hit.map(|v| &v["offset_us"])))
                    }
                    Expect::Outcome { id, code } => {
                        let v = self
                            .receipts
                            .iter()
                            .find(|v| v["id"] == *id)
                            .map(|v| &v["code"]);
                        (v.is_some_and(|v| *v == *code), json!(v))
                    }
                    Expect::Final { field, min, max } => {
                        let value = field.read(end);
                        (value.is_some_and(|v| v >= *min && v <= *max), json!(value))
                    }
                };
                json!({"expect":test,"pass":pass,"actual":actual})
            })
            .collect()
    }
}

fn compact(p: &Proof) -> Value {
    json!({"tick":p.tick,"at_us":p.at_us.to_string(),"input":hex(&p.input),
        "effects":hex(&p.effects),"state":hex(&p.state),"history":hex(&p.history)})
}
struct Outcome {
    readings: Readings,
    trace: Vec<Proof>,
    run: Run,
    final_sample: Value,
    from: u64,
    end: Proof,
}
impl Outcome {
    fn report(&self, p: &Prepared, check: bool) -> Result<Value, String> {
        let all = self.run.reason == Stop::Target;
        let checks = if all && check {
            self.readings.checks(&p.case, &self.final_sample)
        } else {
            vec![]
        };
        let status = if !all {
            "inconclusive"
        } else if checks.iter().any(|x| x["pass"] != true) {
            "failed"
        } else {
            "ok"
        };
        let mut row = json!({"id":p.case.id,"status":status,"scope":"operator","observer":p.case.observer,
            "signature":p.branch.signature(),"driver":p.case.driver,
            "stop":self.run.reason,"proof":compact(&self.end),"checks":checks,
            "readings":self.readings,"final":self.final_sample,
            "metrics":{"from_tick":self.from,"executed":self.end.tick-self.from,
                "checkpoint_bytes":self.run.checkpoint_bytes,"elapsed_us":self.run.elapsed.as_micros() as u64}
        });
        if status != "ok" {
            row["input"] = json!(p.case)
        }
        if gravity_content::bytes(&row)?.len() > RESULT_LIMIT {
            return Err("output budget".into());
        }
        Ok(row)
    }
}
impl Prepared {
    fn drive(
        &mut self,
        through: u64,
        save: &BTreeSet<u64>,
        mut readings: Readings,
    ) -> Result<Outcome, String> {
        let case = &self.case;
        let initial = self.branch.proof();
        if initial.tick == 0 && case.samples.first() == Some(&0) && readings.samples.is_empty() {
            readings
                .samples
                .push(sample(self.branch.state(), case.observer)?)
        }
        let options = Options {
            through,
            driver: case.driver,
            budget: case.budget.clone(),
            save,
        };
        let mut run = self.branch.run(
            &self.script,
            options,
            || false,
            |f| {
                readings.record(case, f)?;
                Ok(false)
            },
        )?;
        let mut trace = std::mem::take(&mut run.trace);
        trace.insert(0, initial);
        let end = self.branch.proof();
        let final_sample = sample(self.branch.state(), case.observer)?;
        Ok(Outcome {
            readings,
            trace,
            run,
            from: initial.tick,
            end,
            final_sample,
        })
    }
    pub fn run(&mut self) -> Result<Value, String> {
        let out = self.drive(self.case.stop_tick, &BTreeSet::new(), Readings::default())?;
        out.report(self, true)
    }
    fn tick(&self, offset: &str) -> Result<u64, String> {
        let us = gravity_runtime::decimal(offset)?;
        let hz = i128::from(self.branch.state().hz);
        let t = (i128::from(us) * hz + 999999) / 1000000;
        let tick = u64::try_from(t).map_err(|_| "instant overflow")?;
        if tick > self.case.stop_tick
            || self.branch.state().boundary(tick)? - self.branch.state().epoch_us != us
        {
            return Err("requested cut must be an exact sealed tick within the case".into());
        }
        Ok(tick)
    }
}
