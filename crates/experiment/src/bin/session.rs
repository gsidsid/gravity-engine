//! A private laboratory held open for one agent. Requests and replies are JSON
//! Lines on stdin and stdout. There is no network, database or live world here.
//! The world only moves when a request says so, and every change happens on a
//! copy that replaces the branch once the whole request has succeeded.
//! The protocol is described in docs/agent-session.md.

use gravity_authority::MAX_INPUTS;
use gravity_coupling::Physical;
use gravity_experiment::{
    Cut, Driver, Options, Script, Stop, common_through,
    orbital::{Case, Command, PROFILE, Prepared, Sandbox, VERSION, Verb},
};
use gravity_fleet::{Observation, flight_slot};
use gravity_workshop::Blueprint;
use schemars::JsonSchema;
use serde::{Deserialize, de::DeserializeOwned};
use serde_json::{Map, Value, json};
use sha2::{Digest, Sha256};
use std::{
    collections::{BTreeMap, BTreeSet},
    io::{self, BufRead, Write},
    path::Path,
};

const PROTOCOL: u64 = 1;
const REQUEST_BYTES: usize = 1024 * 1024;
const COMMAND_BYTES: usize = 1024 * 1024;
const COMMANDS: usize = 10_000;
const SAMPLES: usize = 512;
const BRANCHES: usize = 16;
const SAVES: usize = 32;
const SAVED_BYTES: usize = 64 * 1024 * 1024;
const SESSION_TICKS: u64 = 5_000_000;
const FIRST: &str = "main";

#[derive(Debug)]
struct Fault {
    code: &'static str,
    message: String,
}
fn fault(code: &'static str, message: impl Into<String>) -> Fault {
    let mut message: String = message.into();
    // Parser messages can quote the request, which may be a megabyte.
    if message.len() > 600 {
        let end = (0..=600).rev().find(|&i| message.is_char_boundary(i));
        message.truncate(end.unwrap_or(0));
        message.push('…');
    }
    Fault { code, message }
}
type Reply = Result<Value, Fault>;

#[derive(Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
struct Describe {}

#[derive(Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
struct Observe {
    #[serde(default = "first")]
    branch: String,
}
#[derive(Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
struct Act {
    #[serde(default = "first")]
    branch: String,
    /// Scenario commands. `tick` defaults to the next tick and `actor` to
    /// the observer. See `command_schema`.
    #[serde(default)]
    commands: Vec<Map<String, Value>>,
    /// First drop every queued command that has not been flown.
    #[serde(default)]
    discard_pending: bool,
}
/// Give exactly one of ticks, to_tick and to_us. They are optional with
/// event, where they limit the search.
#[derive(Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
struct Step {
    #[serde(default = "first")]
    branch: String,
    ticks: Option<u64>,
    to_tick: Option<u64>,
    /// Microseconds after the start, as a decimal string on a tick boundary.
    to_us: Option<String>,
    /// Stop at the first tick with this event for the observer, such as
    /// IGNITED. "any" stops at any event or receipt.
    event: Option<String>,
    /// Ticks to record on the way. Defaults to the scenario's samples.
    samples: Option<Vec<u64>>,
}
#[derive(Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
struct Save {
    #[serde(default = "first")]
    branch: String,
    name: String,
}
#[derive(Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
struct Restore {
    save: String,
    /// An existing branch is replaced. A new name starts a new branch.
    #[serde(default = "first")]
    branch: String,
}
#[derive(Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
struct Fork {
    #[serde(default = "first")]
    branch: String,
    /// Name of the new branch.
    name: String,
}
#[derive(Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
struct Compare {
    left: String,
    right: String,
}
/// With no names, end the session.
#[derive(Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
struct Close {
    branch: Option<String>,
    save: Option<String>,
}
fn first() -> String {
    FIRST.into()
}

/// One timeline. `commands` is what a scenario file would need to fly it
/// again, and `script` is the same list sealed for the engine.
struct Flight {
    world: Sandbox,
    script: Script<Physical>,
    commands: Vec<Command>,
}
impl Flight {
    fn tick(&self) -> u64 {
        self.world.state().tick
    }
    fn pending(&self) -> usize {
        let now = self.tick();
        self.commands.iter().filter(|c| c.tick > now).count()
    }
    fn fork(&self) -> Result<Self, Fault> {
        Ok(Self {
            world: self.world.fork().map_err(internal)?,
            script: self.script.clone(),
            commands: self.commands.clone(),
        })
    }
}
struct Saved {
    cut: Cut,
    tick: u64,
    script: Script<Physical>,
    commands: Vec<Command>,
}

struct Session {
    blueprint: Blueprint,
    rules: String,
    /// The opening scenario with its commands moved to the first branch.
    base: Case,
    branches: BTreeMap<String, Flight>,
    saves: BTreeMap<String, Saved>,
    ticks: u64,
    requests: u64,
    open: bool,
}

fn internal(e: String) -> Fault {
    fault("internal", e)
}
fn size(commands: &[Command]) -> Result<usize, Fault> {
    serde_json::to_vec(commands)
        .map(|v| v.len())
        .map_err(|e| internal(e.to_string()))
}
fn args<T: DeserializeOwned>(fields: Map<String, Value>) -> Result<T, Fault> {
    let raw = gravity_content::bytes(&fields).map_err(|e| fault("invalid", e))?;
    gravity_content::parse(&raw).map_err(|e| fault("invalid", e))
}
fn name(raw: &str) -> Result<(), Fault> {
    if gravity_content::identifier(raw) {
        Ok(())
    } else {
        Err(fault(
            "invalid",
            "a name is 1 to 80 letters, digits, '.', '_' or '-', starting with a letter or digit",
        ))
    }
}

impl Session {
    fn new(blueprint: Blueprint, scenario: Case, rules: String) -> Result<Self, String> {
        if scenario.driver != Driver::Virtual {
            return Err("a session needs the virtual driver".into());
        }
        let start = scenario.prepare(&blueprint, &rules)?;
        let mut base = scenario;
        let commands = std::mem::take(&mut base.commands);
        if size(&commands).map_err(|e| e.message)? > COMMAND_BYTES {
            return Err("scenario commands exceed 1 MiB".into());
        }
        let flight = Flight {
            world: start.branch,
            script: start.script,
            commands,
        };
        Ok(Self {
            blueprint,
            rules,
            base,
            branches: BTreeMap::from([(first(), flight)]),
            saves: BTreeMap::new(),
            ticks: 0,
            requests: 0,
            open: true,
        })
    }
    fn flight(&self, name: &str) -> Result<&Flight, Fault> {
        self.branches
            .get(name)
            .ok_or_else(|| fault("not_found", "no branch has that name"))
    }
    fn own(&self, f: &Flight) -> Result<Observation, Fault> {
        let fleet = &f.world.state().model.fleet;
        let id = fleet
            .subject(self.base.observer)
            .ok_or_else(|| internal("the observer has no ship".into()))?;
        fleet.observe(self.base.observer, id).map_err(internal)
    }

    /// Fly a copy of the branch through the same code as run-scenario. With
    /// no distance to go, this is only the observer's reading. `spent` grows
    /// by the ticks actually flown, even when the copy is then thrown away.
    fn fly(
        &self,
        f: &Flight,
        through: u64,
        mut samples: Vec<u64>,
        spent: &mut u64,
    ) -> Result<(Sandbox, Value), Fault> {
        // The reading at tick zero belongs to the first step that moves.
        if through == f.tick() {
            samples.clear();
        }
        let mut p = Prepared {
            case: Case {
                stop_tick: through,
                samples,
                commands: vec![],
                expect: vec![],
                ..self.base.clone()
            },
            branch: f.world.fork().map_err(internal)?,
            script: f.script.clone(),
        };
        let run = p.run();
        *spent += p.branch.state().tick - f.tick();
        let row = run.map_err(engine)?;
        if row["status"] != "ok" {
            return Err(fault(
                "over_budget",
                format!("stopped by the {} budget", row["stop"]),
            ));
        }
        Ok((p.branch, row))
    }
    fn reading(&self, name: &str, f: &Flight, row: &mut Value) -> Reply {
        let own = self.own(f)?;
        let state = f.world.state();
        // Another crew's lease on this ship is not the observer's to read.
        let lease = state
            .leases
            .get(&flight_slot(own.subject))
            .filter(|l| l.session.actor == self.base.observer)
            .map(|l| {
                json!({"grant":l.id,"session":l.session.id,
                        "generation":l.generation,"sequence":l.applied})
            });
        Ok(json!({
            "branch":name,"tick":f.tick(),"pending":f.pending(),
            "observation":row["final"].take(),"proof":row["proof"].take(),
            "control":{"epoch":own.epoch,"config":own.ship.config,"lease":lease},
        }))
    }
    fn look(&self, name: &str) -> Reply {
        let f = self.flight(name)?;
        let (_, mut row) = self.fly(f, f.tick(), vec![], &mut 0)?;
        self.reading(name, f, &mut row)
    }

    fn describe(&self) -> Reply {
        let op = |about: &str, schema: Value| json!({"about":about,"schema":schema});
        let mut command = gravity_content::schema::<Command>();
        if let Some(v) = command["required"].as_array_mut() {
            v.retain(|k| k != "tick" && k != "actor");
        }
        let state = self.branches.values().next().map(|f| f.world.state());
        Ok(json!({
            "protocol":PROTOCOL,"profile":PROFILE,"version":VERSION,"rules":self.rules,
            "scenario":self.base.id,"seed":self.base.seed,"observer":self.base.observer,
            "isolated":self.base.isolated,"horizon_tick":self.base.stop_tick,
            "ticks_per_second":state.map(|s| s.hz),
            "epoch_us":state.map(|s| s.epoch_us.to_string()),
            "ops":{
                "describe":op("This summary.", gravity_content::schema::<Describe>()),
                "observe":op("Read the observer's ship and contacts.", gravity_content::schema::<Observe>()),
                "act":op("Queue commands for later ticks.", gravity_content::schema::<Act>()),
                "step":op("Fly to a tick, an instant or the next event.", gravity_content::schema::<Step>()),
                "save":op("Keep this moment in memory and get a scenario that reaches it.", gravity_content::schema::<Save>()),
                "restore":op("Return a branch to a save, or start a branch from it.", gravity_content::schema::<Restore>()),
                "fork":op("Copy a branch.", gravity_content::schema::<Fork>()),
                "compare":op("Find where two branches were first given different input.", gravity_content::schema::<Compare>()),
                "close":op("Drop a branch or a save, or end the session.", gravity_content::schema::<Close>()),
            },
            "command_schema":command,
            "errors":["malformed","too_large","unsupported_version","unknown_op","invalid",
                "not_found","exists","out_of_range","over_budget","refused","internal"],
            "limits":{
                "request_bytes":REQUEST_BYTES,"branches":BRANCHES,"saves":SAVES,
                "saved_bytes":SAVED_BYTES,"commands_per_branch":COMMANDS,
                "command_bytes_per_branch":COMMAND_BYTES,"commands_per_tick":MAX_INPUTS,
                "samples_per_step":SAMPLES,"ticks_per_step":self.base.budget.steps,
                "wall_ms_per_step":self.base.budget.wall_ms,"ticks_per_session":SESSION_TICKS,
            },
            "used":{"requests":self.requests,"ticks":self.ticks,"saved_bytes":self.saved()},
            "branches":self.branches.iter().map(|(k, f)|
                json!({"name":k,"tick":f.tick(),"pending":f.pending()})).collect::<Vec<_>>(),
            "saves":self.saves.iter().map(|(k, s)|
                json!({"name":k,"tick":s.tick})).collect::<Vec<_>>(),
        }))
    }
    fn saved(&self) -> usize {
        self.saves.values().map(|s| s.cut.as_bytes().len()).sum()
    }

    fn act(&mut self, a: Act) -> Reply {
        let f = self.flight(&a.branch)?;
        let own = self.own(f)?;
        let now = f.tick();
        if a.commands.len() > COMMANDS {
            return Err(fault("over_budget", "too many commands in one request"));
        }
        let mut fresh = vec![];
        for (i, mut raw) in a.commands.into_iter().enumerate() {
            raw.entry("tick").or_insert(json!(now + 1));
            raw.entry("actor").or_insert(json!(self.base.observer));
            let mut c: Command = args(raw).map_err(|e| Fault {
                message: format!("commands[{i}]: {}", e.message),
                ..e
            })?;
            if c.tick <= now || c.tick > self.base.stop_tick {
                return Err(fault(
                    "out_of_range",
                    format!(
                        "commands[{i}]: tick must be {} to {}",
                        now + 1,
                        self.base.stop_tick
                    ),
                ));
            }
            if ordered(&c.action) && !gravity_flight::identifier(&c.id) {
                return Err(fault(
                    "invalid",
                    format!(
                        "commands[{i}]: this order needs an id of 1 to 64 letters, digits, '.', '_' or '-'"
                    ),
                ));
            }
            // The scenario format assumes the ship's opening versions. State
            // the current ones, which only its own crew may read.
            let mine = c.subject.is_none_or(|s| s.0 == own.subject);
            if c.actor == self.base.observer && mine && ordered(&c.action) {
                c.epoch.get_or_insert(own.epoch);
                c.config.get_or_insert(own.ship.config);
            }
            fresh.push(c);
        }
        fresh.sort_by_key(|c| c.tick);
        let sealed = Case {
            commands: fresh.clone(),
            ..self.base.clone()
        }
        .prepare(&self.blueprint, &self.rules)
        .map_err(|e| fault("invalid", e))?
        .script;

        let mut script = f.script.clone();
        let mut commands = f.commands.clone();
        if a.discard_pending {
            script.retain(|&t, _| t <= now);
            commands.retain(|c| c.tick <= now);
        }
        for (tick, group) in sealed {
            script.entry(tick).or_default().extend(group);
        }
        commands.extend(fresh.iter().cloned());
        commands.sort_by_key(|c| c.tick);
        let mut ids = BTreeSet::new();
        if let Some(c) = commands
            .iter()
            .find(|c| ordered(&c.action) && !ids.insert((c.actor, &c.id)))
        {
            return Err(fault(
                "invalid",
                format!("command ID {:?} is already used on this branch", c.id),
            ));
        }
        let lone = commands
            .iter()
            .find(|c| matches!(c.action, Verb::Resume) && script[&c.tick].len() > 1);
        if let Some(c) = lone {
            return Err(fault(
                "invalid",
                format!("resume must be the only command at tick {}", c.tick),
            ));
        }
        if commands.len() > COMMANDS
            || script.values().any(|g| g.len() > MAX_INPUTS)
            || size(&commands)? > COMMAND_BYTES
        {
            return Err(fault("over_budget", "command limit for this branch"));
        }
        let f = self.branches.get_mut(&a.branch).expect("checked above");
        f.script = script;
        f.commands = commands;
        Ok(json!({"branch":a.branch,"tick":now,"pending":f.pending(),"queued":fresh}))
    }

    fn instant(&self, f: &Flight, us: &str) -> Result<u64, Fault> {
        let us = gravity_runtime::decimal(us).map_err(|e| fault("invalid", e))?;
        let s = f.world.state();
        let tick = (i128::from(us) * i128::from(s.hz) + 999_999) / 1_000_000;
        let tick = u64::try_from(tick).unwrap_or(u64::MAX);
        if tick > self.base.stop_tick {
            return Err(self.beyond(f));
        }
        let at = |t| s.boundary(t).map(|v| v - s.epoch_us).map_err(internal);
        if at(tick)? != us {
            return Err(fault(
                "invalid",
                format!(
                    "{us} is between tick {} at {} and tick {tick} at {}",
                    tick - 1,
                    at(tick - 1)?,
                    at(tick)?
                ),
            ));
        }
        Ok(tick)
    }
    fn beyond(&self, f: &Flight) -> Fault {
        fault(
            "out_of_range",
            format!(
                "this branch can step to ticks {} to {}",
                f.tick(),
                self.base.stop_tick
            ),
        )
    }
    fn step(&mut self, a: Step) -> Reply {
        let f = self.flight(&a.branch)?;
        let now = f.tick();
        let per_step = self.base.budget.steps;
        let passes = if a.event.is_some() { 2 } else { 1 };
        let left = (SESSION_TICKS - self.ticks) / passes;
        let limit = match (a.ticks, a.to_tick, &a.to_us) {
            (Some(n), None, None) => now.saturating_add(n),
            (None, Some(t), None) => t,
            (None, None, Some(us)) => self.instant(f, us)?,
            (None, None, None) if a.event.is_some() => self
                .base
                .stop_tick
                .min(now.saturating_add(per_step.min(left).max(1))),
            _ => {
                return Err(fault(
                    "invalid",
                    "give one of ticks, to_tick or to_us, or an event",
                ));
            }
        };
        if limit < now || limit > self.base.stop_tick {
            return Err(self.beyond(f));
        }
        if limit - now > per_step {
            return Err(fault(
                "over_budget",
                format!("one step can fly at most {per_step} ticks"),
            ));
        }
        if limit - now > left {
            return Err(fault(
                "over_budget",
                format!("this session can fly {left} more ticks this way"),
            ));
        }
        let samples = match a.samples {
            None => self.base.samples.clone(),
            Some(v) => {
                if v.len() > SAMPLES || v.windows(2).any(|w| w[0] >= w[1]) {
                    return Err(fault(
                        "invalid",
                        format!("samples are at most {SAMPLES} increasing ticks"),
                    ));
                }
                v
            }
        };

        let mut spent = 0;
        let flown = (|| {
            let (mut target, mut stop) = (limit, "target");
            if let Some(event) = &a.event {
                let (tick, hit) = self.search(f, limit, event, &mut spent)?;
                (target, stop) = (tick, if hit { "event" } else { "limit" });
            }
            Ok((self.fly(f, target, samples, &mut spent)?, stop))
        })();
        // Work that was refused half way still cost time.
        self.ticks += spent;
        let ((world, mut row), stop) = flown?;
        let f = self.branches.get_mut(&a.branch).expect("checked above");
        f.world = world;
        let f = self.flight(&a.branch)?;
        let mut out = self.reading(&a.branch, f, &mut row)?;
        out["from_tick"] = json!(now);
        out["stop"] = json!(stop);
        for key in ["samples", "events", "receipts"] {
            out[key] = row["readings"][key].take();
        }
        Ok(out)
    }
    /// Look ahead on a copy. The caller then flies the branch to the answer.
    fn search(
        &self,
        f: &Flight,
        limit: u64,
        event: &str,
        spent: &mut u64,
    ) -> Result<(u64, bool), Fault> {
        let mut ahead = f.world.fork().map_err(internal)?;
        let me = self.base.observer;
        let any = event == "any";
        let options = Options {
            through: limit,
            driver: Driver::Virtual,
            budget: self.base.budget.clone(),
            save: &BTreeSet::new(),
        };
        let run = ahead.run(
            &f.script,
            options,
            || false,
            |frame| {
                let e = frame.effects;
                Ok(e.events
                    .iter()
                    .any(|e| e.actor == me && (any || e.kind == event))
                    || (any && e.receipts.iter().any(|r| r.actor == me)))
            },
        );
        let tick = ahead.state().tick;
        *spent += tick - f.tick();
        match run.map_err(engine)?.reason {
            Stop::Predicate => Ok((tick, true)),
            Stop::Target => Ok((tick, false)),
            other => Err(fault(
                "over_budget",
                format!("stopped by the {} budget", json!(other)),
            )),
        }
    }

    fn save(&mut self, a: Save) -> Reply {
        name(&a.name)?;
        if self.saves.contains_key(&a.name) {
            return Err(fault("exists", "a save already has that name"));
        }
        if self.saves.len() >= SAVES {
            return Err(fault("over_budget", "close a save first"));
        }
        let f = self.flight(&a.branch)?;
        let cut = f.world.cut().map_err(internal)?;
        if self.saved() + cut.as_bytes().len() > SAVED_BYTES {
            return Err(fault("over_budget", "saved bytes, close a save first"));
        }
        let tick = f.tick();
        let mut scenario = self.base.clone();
        scenario.stop_tick = tick;
        scenario.budget.steps = scenario.budget.steps.max(tick);
        scenario.samples.retain(|t| *t <= tick);
        scenario.commands = f
            .commands
            .iter()
            .filter(|c| c.tick <= tick)
            .cloned()
            .collect();
        if tick < self.base.stop_tick {
            scenario.expect.clear();
        }
        let saved = Saved {
            cut,
            tick,
            script: f.script.clone(),
            commands: f.commands.clone(),
        };
        self.saves.insert(a.name.clone(), saved);
        Ok(json!({"save":a.name,"branch":a.branch,"tick":tick,"scenario":scenario}))
    }
    fn room(&self, branch: &str) -> Result<(), Fault> {
        name(branch)?;
        if self.branches.len() >= BRANCHES && !self.branches.contains_key(branch) {
            return Err(fault("over_budget", "close a branch first"));
        }
        Ok(())
    }
    fn restore(&mut self, a: Restore) -> Reply {
        self.room(&a.branch)?;
        let s = self
            .saves
            .get(&a.save)
            .ok_or_else(|| fault("not_found", "no save has that name"))?;
        // Every branch shares one beginning, so any of them can read a cut.
        let origin = Case {
            commands: vec![],
            ..self.base.clone()
        }
        .prepare(&self.blueprint, &self.rules)
        .map_err(internal)?;
        let flight = Flight {
            world: origin.branch.restore(&s.cut).map_err(internal)?,
            script: s.script.clone(),
            commands: s.commands.clone(),
        };
        self.branches.insert(a.branch.clone(), flight);
        self.look(&a.branch)
    }
    fn fork(&mut self, a: Fork) -> Reply {
        if self.branches.contains_key(&a.name) {
            return Err(fault("exists", "a branch already has that name"));
        }
        self.room(&a.name)?;
        let copy = self.flight(&a.branch)?.fork()?;
        self.branches.insert(a.name.clone(), copy);
        self.look(&a.name)
    }
    fn compare(&self, a: Compare) -> Reply {
        let (l, r) = (self.flight(&a.left)?, self.flight(&a.right)?);
        let through = l.tick().min(r.tick());
        let common = common_through::<Physical>(&l.script, &r.script, through)
            .map_err(|e| fault("internal", e))?;
        let at = |f: &Flight| -> Vec<Command> {
            f.commands
                .iter()
                .filter(|c| c.tick == common + 1)
                .cloned()
                .collect()
        };
        let difference =
            (common < through).then(|| json!({"tick":common + 1,"left":at(l),"right":at(r)}));
        let together = l.tick() == r.tick();
        let (x, y) = (self.own(l)?.ship, self.own(r)?.ship);
        let apart = if together && x.frame == y.frame {
            let (p, q) = (x.state().map_err(internal)?, y.state().map_err(internal)?);
            json!({"position_m":(p.r_m - q.r_m).norm(),"velocity_m_s":(p.v_m_s - q.v_m_s).norm(),
                    "fuel_mg":(x.fuel_mg() as i64).wrapping_sub(y.fuel_mg() as i64)})
        } else {
            Value::Null
        };
        Ok(json!({
            "common_through_tick":common,"first_difference":difference,
            "same_state":together.then(|| l.world.proof().state == r.world.proof().state),
            "apart":apart,"left":self.look(&a.left)?,"right":self.look(&a.right)?,
        }))
    }
    fn close(&mut self, a: Close) -> Reply {
        if a.branch.is_none() && a.save.is_none() {
            self.open = false;
            return Ok(json!({"closed":"session","requests":self.requests,"ticks":self.ticks}));
        }
        if let Some(b) = &a.branch {
            self.flight(b)?;
        }
        if a.save.as_ref().is_some_and(|s| !self.saves.contains_key(s)) {
            return Err(fault("not_found", "no save has that name"));
        }
        if let Some(b) = &a.branch {
            self.branches.remove(b);
        }
        if let Some(s) = &a.save {
            self.saves.remove(s);
        }
        Ok(json!({"closed":{"branch":a.branch,"save":a.save}}))
    }

    fn dispatch(&mut self, op: &str, fields: Map<String, Value>) -> Reply {
        match op {
            "describe" => args::<Describe>(fields).and_then(|_| self.describe()),
            "observe" => self.look(&args::<Observe>(fields)?.branch),
            "act" => self.act(args(fields)?),
            "step" => self.step(args(fields)?),
            "save" => self.save(args(fields)?),
            "restore" => self.restore(args(fields)?),
            "fork" => self.fork(args(fields)?),
            "compare" => self.compare(args(fields)?),
            "close" => self.close(args(fields)?),
            _ => Err(fault("unknown_op", "ask describe for the operations")),
        }
    }
    fn answer(&mut self, line: Result<&[u8], Fault>) -> Value {
        self.requests += 1;
        let mut id = Value::Null;
        let result = line.and_then(|raw| {
            let value: Value =
                serde_json::from_slice(raw).map_err(|e| fault("malformed", e.to_string()))?;
            let Value::Object(mut fields) = value else {
                return Err(fault("malformed", "a request is one JSON object"));
            };
            match fields.remove("id") {
                None | Some(Value::Null) => {}
                Some(v) if v.is_u64() || v.as_str().is_some_and(|s| s.len() <= 64) => id = v,
                Some(_) => {
                    return Err(fault(
                        "malformed",
                        "id must be a nonnegative integer or a string of at most 64 bytes",
                    ));
                }
            }
            if fields.remove("v") != Some(json!(PROTOCOL)) {
                return Err(fault("unsupported_version", "this session speaks \"v\": 1"));
            }
            let Some(Value::String(op)) = fields.remove("op") else {
                return Err(fault("malformed", "op must be a string"));
            };
            self.dispatch(&op, fields)
        });
        match result {
            Ok(result) => json!({"v":PROTOCOL,"id":id,"ok":true,"result":result}),
            Err(e) => json!({"v":PROTOCOL,"id":id,"ok":false,
                    "error":{"code":e.code,"message":e.message}}),
        }
    }
}
/// Orders carry an ID, an ownership epoch and a configuration.
fn ordered(action: &Verb) -> bool {
    !matches!(action, Verb::Resume | Verb::Leave | Verb::Sample { .. })
}
fn engine(e: String) -> Fault {
    let code = if e.contains("output budget") {
        "over_budget"
    } else {
        "refused"
    };
    fault(code, e)
}

/// Read one line without ever holding more than the request limit. None is
/// the end of input, and false is a line that was too long and skipped.
fn line(input: &mut impl BufRead, dst: &mut Vec<u8>) -> io::Result<Option<bool>> {
    dst.clear();
    let mut fits = true;
    let mut started = false;
    loop {
        let chunk = input.fill_buf()?;
        if chunk.is_empty() {
            return Ok(started.then_some(fits));
        }
        started = true;
        let end = chunk.iter().position(|b| *b == b'\n');
        let part = &chunk[..end.unwrap_or(chunk.len())];
        if fits && dst.len() + part.len() <= REQUEST_BYTES {
            dst.extend_from_slice(part);
        } else {
            fits = false;
        }
        let used = end.map_or(chunk.len(), |n| n + 1);
        input.consume(used);
        if end.is_some() {
            return Ok(Some(fits));
        }
    }
}

fn run() -> Result<(), String> {
    let args: Vec<_> = std::env::args_os().skip(1).collect();
    let (blueprint, scenario, rules) = match args.as_slice() {
        [b, s] => (b, s, None),
        [b, s, r] => (b, s, Some(r)),
        _ => return Err("usage: gravity-session BLUEPRINT SCENARIO [RULES]".into()),
    };
    let rules = match rules {
        Some(r) => r.to_str().ok_or("rules must be text")?.to_owned(),
        None => {
            let path = std::env::current_exe().map_err(|e| e.to_string())?;
            let raw = std::fs::read(path).map_err(|e| e.to_string())?;
            gravity_experiment::hex(&Sha256::digest(raw).into())
        }
    };
    let scenario = gravity_content::parse(&gravity_content::read(Path::new(scenario))?)
        .map_err(|e| format!("scenario: {e}"))?;
    let blueprint = Blueprint::load(Path::new(blueprint))?;
    let mut session = Session::new(blueprint, scenario, rules)?;

    let mut input = io::stdin().lock();
    let mut output = io::stdout().lock();
    let mut raw = vec![];
    while session.open {
        let Some(fits) = line(&mut input, &mut raw).map_err(|e| e.to_string())? else {
            break;
        };
        if fits && raw.iter().all(u8::is_ascii_whitespace) {
            continue;
        }
        let request = if fits {
            Ok(raw.as_slice())
        } else {
            Err(fault(
                "too_large",
                format!("a request is at most {REQUEST_BYTES} bytes"),
            ))
        };
        let mut reply = session.answer(request).to_string();
        reply.push('\n');
        let sent = output
            .write_all(reply.as_bytes())
            .and_then(|_| output.flush());
        match sent {
            Err(e) if e.kind() == io::ErrorKind::BrokenPipe => break,
            other => other.map_err(|e| e.to_string())?,
        }
    }
    Ok(())
}

fn main() {
    if let Err(e) = run() {
        eprintln!("gravity-session: {e}");
        std::process::exit(2);
    }
}
