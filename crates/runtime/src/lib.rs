//! Ordered, domain-local simulation time. All public times are microseconds.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Clock {
    epoch_us: i64,
    hz: u32,
}

impl Clock {
    pub fn new(epoch_us: i64, hz: u32) -> Result<Self, String> {
        if !(1..=1_000_000).contains(&hz) {
            return Err("cadence outside 1..=1000000 Hz".into());
        }
        Ok(Self { epoch_us, hz })
    }
    pub fn boundary(self, tick: u64) -> Result<i64, String> {
        (self.epoch_us as i128 + tick as i128 * 1_000_000 / self.hz as i128)
            .try_into()
            .map_err(|_| "clock overflow".into())
    }
}
#[test]
fn exact_cadence() {
    let epoch = 9_007_199_254_740_993;
    let clock = Clock::new(epoch, 60).unwrap();
    assert_eq!(
        clock.boundary(60).unwrap() - epoch,
        1_000_000,
        "offset in microseconds"
    );
}

use bevy_ecs::{prelude::*, schedule::ExecutorKind};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

#[derive(
    Component, Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize, Deserialize,
)]
#[serde(try_from = "String", into = "String")]
pub struct Id(pub u64);
impl From<Id> for String {
    fn from(id: Id) -> Self {
        id.0.to_string()
    }
}
impl TryFrom<String> for Id {
    type Error = String;
    fn try_from(raw: String) -> Result<Self, String> {
        raw.parse::<u64>()
            .ok()
            .filter(|n| n.to_string() == raw)
            .map(Id)
            .ok_or_else(|| "invalid stable ID".into())
    }
}
#[derive(
    SystemSet, Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize, Deserialize,
)]
pub enum Phase {
    Finish,
    External,
    Invalidate,
    Cancel,
    Start,
    Settle,
    Publish,
}
pub const PHASES: [Phase; 7] = [
    Phase::Finish,
    Phase::External,
    Phase::Invalidate,
    Phase::Cancel,
    Phase::Start,
    Phase::Settle,
    Phase::Publish,
];

/// Configure an application-owned schedule with the exact same barriers.
pub fn arrange(s: &mut Schedule) {
    use Phase::*;
    s.set_executor_kind(ExecutorKind::SingleThreaded);
    s.configure_sets((Finish, External, Invalidate, Cancel, Start, Settle, Publish).chain());
}
pub fn schedule() -> Schedule {
    let mut s = Schedule::default();
    arrange(&mut s);
    s
}

pub fn decimal(v: &str) -> Result<i64, String> {
    v.parse::<i64>()
        .ok()
        .filter(|n| *n >= 0 && n.to_string() == v)
        .ok_or_else(|| format!("expected nonnegative decimal i64 microseconds, got {v:?}"))
}

#[derive(Clone, Debug, Serialize)]
pub struct Module {
    pub name: &'static str,
    pub version: u32,
    pub requires: &'static [(&'static str, u32)],
    pub writes: &'static [&'static str],
    pub fields: &'static [Field],
}
#[derive(Clone, Debug, Serialize)]
pub struct Field {
    pub path: &'static str,
    pub units: &'static str,
    pub range: &'static str,
    pub writable: bool,
}
pub type Manifest = BTreeMap<String, u32>;
pub fn compose(modules: &[Module]) -> Result<Manifest, String> {
    let mut active = Manifest::new();
    let mut owners = BTreeMap::new();
    for m in modules {
        if m.version == 0 || active.insert(m.name.to_string(), m.version).is_some() {
            return Err(format!("invalid or duplicate module {}", m.name));
        }
        for &key in m.writes {
            if let Some(other) = owners.insert(key, m.name) {
                return Err(format!("ambiguous writer for {key}: {other}, {}", m.name));
            }
        }
    }
    let mut ready = BTreeSet::new();
    for m in modules {
        for &(dep, version) in m.requires {
            if active.get(dep) != Some(&version) {
                return Err(format!("{} requires {dep}@{version}", m.name));
            }
        }
    }
    while ready.len() < modules.len() {
        let count = ready.len();
        for m in modules {
            if m.requires.iter().all(|(dep, _)| ready.contains(dep)) {
                ready.insert(m.name);
            }
        }
        if ready.len() == count {
            return Err("cyclic module dependencies".into());
        }
    }
    Ok(active)
}

#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Edge {
    #[serde(with = "instant")]
    pub at: i64,
    pub phase: Phase,
    pub id: Id,
    pub target: Id,
    pub kind: String,
    pub parent: Option<Id>,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Fact {
    pub id: Id,
    #[serde(with = "instant")]
    pub at: i64,
    pub round: u16,
    pub cause: Id,
    #[serde(default)]
    pub parent: Option<Id>,
    pub target: Id,
    pub kind: String,
}
#[derive(Resource, Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Timeline {
    #[serde(with = "instant")]
    pub epoch: i64,
    #[serde(with = "instant")]
    now: i64,
    next: Id,
    pending: BTreeSet<Edge>,
    facts: Vec<Fact>,
    pub revisions: BTreeMap<Id, Id>,
    #[serde(skip)]
    pub due: Vec<Edge>,
    #[serde(skip)]
    pub delta: i64,
    #[serde(skip)]
    pub round: u16,
    #[serde(skip)]
    pub fault: Option<String>,
}
impl Timeline {
    pub fn new(epoch: i64) -> Self {
        Self {
            epoch,
            now: epoch,
            next: Id(1),
            pending: Default::default(),
            facts: vec![],
            revisions: Default::default(),
            due: vec![],
            delta: 0,
            round: 0,
            fault: None,
        }
    }
    pub fn now(&self) -> i64 {
        self.now
    }
    pub fn facts(&self) -> &[Fact] {
        &self.facts
    }
    pub fn pending(&self) -> impl Iterator<Item = &Edge> {
        self.pending.iter()
    }
    pub fn next_boundary(&self, upper: i64) -> i64 {
        self.pending.first().map_or(upper, |e| e.at.min(upper))
    }
    fn issue(&mut self) -> Result<Id, String> {
        let id = self.next;
        self.next = Id(id.0.checked_add(1).ok_or("ID exhaustion")?);
        Ok(id)
    }
    pub fn enqueue(
        &mut self,
        at: i64,
        phase: Phase,
        target: Id,
        kind: &str,
        parent: Option<Id>,
    ) -> Result<Id, String> {
        if at < self.now || (at == self.now && (parent.is_none() || self.due.is_empty())) {
            return Err("sealed instant".into());
        }
        if self.pending.len() >= 65536 || kind.is_empty() || kind.len() > 128 {
            return Err("invalid edge or queue full".into());
        }
        if parent.is_some_and(|id| !self.facts.iter().any(|f| f.id == id)) {
            return Err("missing parent fact".into());
        }
        let id = self.issue()?;
        self.pending.insert(Edge {
            at,
            phase,
            target,
            kind: kind.to_owned(),
            id,
            parent,
        });
        Ok(id)
    }
    pub fn cancel(&mut self, id: Id) -> bool {
        let n = self.pending.len();
        self.pending.retain(|e| e.id != id);
        self.pending.len() != n
    }
    pub fn record(&mut self, edge: &Edge, kind: &str) -> Result<Id, String> {
        if edge.at != self.now || !self.due.contains(edge) {
            return Err("unsealed cause".into());
        }
        if kind.is_empty() || kind.len() > 128 || self.facts.len() >= 1_048_576 {
            return Err("invalid fact name or retention budget".into());
        }
        let id = self.issue()?;
        self.facts.push(Fact {
            id,
            at: self.now,
            round: self.round,
            cause: edge.id,
            parent: edge.parent,
            target: edge.target,
            kind: kind.to_owned(),
        });
        self.revisions.insert(edge.target, id);
        Ok(id)
    }
    pub fn validate(&self) -> Result<(), String> {
        let mut ids = BTreeSet::new();
        let mut latest = BTreeMap::new();
        let mut facts = BTreeSet::new();
        for f in &self.facts {
            if f.cause.0 == 0
                || f.cause >= f.id
                || f.parent
                    .is_some_and(|p| p >= f.cause || !facts.contains(&p))
                || f.round >= 64
                || f.kind.is_empty()
                || f.kind.len() > 128
            {
                return Err("invalid fact identity, kind or causal round".into());
            }
            latest.insert(f.target, f.id);
            facts.insert(f.id);
        }
        if latest != self.revisions
            || self.pending.iter().any(|e| {
                e.id.0 == 0
                    || e.kind.is_empty()
                    || e.kind.len() > 128
                    || e.parent
                        .is_some_and(|id| id >= e.id || !facts.contains(&id))
            })
        {
            return Err("inconsistent dependency revisions or parent".into());
        }
        if self.facts.len() > 1_048_576
            || self.now < self.epoch
            || self.next.0 == 0
            || self.pending.len() > 65536
            || self
                .pending
                .iter()
                .any(|e| e.at <= self.now || e.id >= self.next || !ids.insert(e.id))
            || self.facts.iter().any(|f| {
                f.at > self.now || f.at < self.epoch || f.id >= self.next || !ids.insert(f.id)
            })
            || self
                .facts
                .windows(2)
                .any(|p| p[1].at < p[0].at || p[1].id <= p[0].id)
        {
            return Err("inconsistent event cursor".into());
        }
        if self.facts.iter().any(|f| ids.contains(&f.cause)) {
            return Err("fact cause aliases a pending action or a fact".into());
        }
        Ok(())
    }
}

#[derive(Clone, Debug)]
pub struct Candidate<T> {
    pub at: i64,
    pub job: Id,
    pub reads: BTreeMap<Id, Id>,
    pub value: T,
}
pub fn merge<T>(mut jobs: Vec<Candidate<T>>, time: &Timeline) -> Result<Vec<Candidate<T>>, String> {
    let mut seen = BTreeSet::new();
    for j in &jobs {
        if !seen.insert(j.job) {
            return Err("duplicate candidate ID".into());
        }
    }
    jobs.retain(|j| {
        j.at > time.now
            && j.reads
                .iter()
                .all(|(key, rev)| time.revisions.get(key) == Some(rev))
    });
    jobs.sort_by_key(|j| (j.at, j.job));
    Ok(jobs)
}

/// Adapter hooks serialize only registered domain components. No ECS index crosses a cut.
pub trait Profile {
    type State: Serialize + serde::de::DeserializeOwned + Clone;
    fn modules(&self) -> Vec<Module>;
    fn install(
        &self,
        world: &mut World,
        schedule: &mut Schedule,
        state: Self::State,
    ) -> Result<(), String>;
    fn save(&self, world: &World) -> Self::State;
    /// Validate runtime-only links and component invariants before publishing.
    fn check_world(&self, _world: &World) -> Result<(), String> {
        Ok(())
    }
    fn validate(&self, _state: &Self::State, _time: &Timeline) -> Result<(), String> {
        Ok(())
    }
    /// Runs after each sealed instant. Remove here whatever the world remembers but a
    /// save does not, so that a run gives the same results with a restore and without.
    fn settle(&self, _world: &mut World, _schedule: &mut Schedule) -> Result<(), String> {
        Ok(())
    }
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Cut<S> {
    pub schema: u32,
    pub seed: Id,
    pub manifest: Manifest,
    pub time: Timeline,
    pub state: S,
}
pub struct Engine<P: Profile> {
    profile: P,
    seed: Id,
    manifest: Manifest,
    world: World,
    schedule: Schedule,
}
impl<P: Profile + Clone> Engine<P> {
    pub fn new(profile: P, seed: Id, state: P::State, time: Timeline) -> Result<Self, String> {
        let manifest = compose(&profile.modules())?;
        time.validate()?;
        profile.validate(&state, &time)?;
        let mut world = World::new();
        world.insert_resource(time);
        let mut s = schedule();
        profile.install(&mut world, &mut s, state)?;
        profile.check_world(&world)?;
        Ok(Self {
            profile,
            seed,
            manifest,
            world,
            schedule: s,
        })
    }
    pub fn restore(profile: P, cut: Cut<P::State>) -> Result<Self, String> {
        if cut.schema != 1 || compose(&profile.modules())? != cut.manifest {
            return Err("incompatible checkpoint, migration required".into());
        }
        Self::new(profile, cut.seed, cut.state, cut.time)
    }
    /// Trusted headless applications can run typed read-only queries. Remote
    /// observers must instead go through their selected projection.
    pub fn world(&self) -> &World {
        &self.world
    }
    /// Local builder and command admission transaction. No intermediate state
    /// escapes. Database or network effects must be performed outside this API.
    pub fn edit<T>(
        &mut self,
        change: impl FnOnce(&mut World) -> Result<T, String>,
    ) -> Result<T, String> {
        let before = self.cut();
        let result = change(&mut self.world).and_then(|v| {
            let timeline = self
                .world
                .get_resource::<Timeline>()
                .ok_or("timeline removed")?;
            if timeline.now() != before.time.now() || timeline.epoch != before.time.epoch {
                return Err("edit moved time".into());
            }
            timeline.validate()?;
            self.profile.check_world(&self.world)?;
            self.profile.validate(&self.sample(), timeline)?;
            Ok(v)
        });
        if result.is_err() {
            *self = Self::restore(self.profile.clone(), before)?;
        }
        result
    }
    pub fn cut(&self) -> Cut<P::State> {
        Cut {
            schema: 1,
            seed: self.seed,
            manifest: self.manifest.clone(),
            time: self.time().clone(),
            state: self.sample(),
        }
    }
    pub fn sample(&self) -> P::State {
        self.profile.save(&self.world)
    }
    pub fn time(&self) -> &Timeline {
        self.world.resource()
    }
    pub fn fork(&self) -> Result<Self, String> {
        Self::restore(self.profile.clone(), self.cut())
    }
    pub fn advance(&mut self, target: i64, budget: usize) -> Result<(), String> {
        self.until(target, budget, |_| false)
    }
    pub fn until(
        &mut self,
        target: i64,
        budget: usize,
        stop: impl Fn(&Self) -> bool,
    ) -> Result<(), String> {
        if target < self.time().now {
            return Err("backward commit".into());
        }
        if target == self.time().now || stop(self) {
            return Ok(());
        }
        let cut = self.cut();
        let result = self.run(target, budget, stop);
        if result.is_err() {
            *self = Self::restore(self.profile.clone(), cut)?;
        }
        result
    }
    fn run(
        &mut self,
        target: i64,
        mut budget: usize,
        stop: impl Fn(&Self) -> bool,
    ) -> Result<(), String> {
        while self.time().now < target {
            let at = self.time().next_boundary(target);
            for round in 0..64 {
                {
                    let mut t = self.world.resource_mut::<Timeline>();
                    t.round = round;
                    t.delta = at.checked_sub(t.now).ok_or("interval overflow")?;
                    t.now = at;
                    while t.pending.first().is_some_and(|e| e.at == at) {
                        let e = t.pending.pop_first().unwrap();
                        t.due.push(e);
                    }
                    budget = budget
                        .checked_sub(t.due.len().max(1))
                        .ok_or("step budget exhausted")?;
                }
                self.schedule.run(&mut self.world);
                let mut t = self.world.resource_mut::<Timeline>();
                if let Some(e) = t.fault.take() {
                    return Err(e);
                }
                t.due.clear();
                t.delta = 0;
                t.round = 0;
                if t.pending.first().is_none_or(|e| e.at != at) {
                    break;
                }
                if round == 63 {
                    return Err("causal rounds failed to converge".into());
                }
            }
            self.profile.check_world(&self.world)?;
            self.profile.settle(&mut self.world, &mut self.schedule)?;
            if stop(self) {
                break;
            }
        }
        Ok(())
    }
}

/// Exact wire-safe representation for signed instants in checkpoint JSON.
pub mod instant {
    use serde::{Deserialize, Deserializer, Serializer};
    pub fn serialize<S: Serializer>(t: &i64, s: S) -> Result<S::Ok, S::Error> {
        s.collect_str(t)
    }
    pub fn deserialize<'de, D: Deserializer<'de>>(d: D) -> Result<i64, D::Error> {
        let value = String::deserialize(d)?;
        value
            .parse::<i64>()
            .ok()
            .filter(|v| v.to_string() == value)
            .ok_or_else(|| serde::de::Error::custom("invalid decimal instant"))
    }
}

/// Map a monotonic elapsed duration to the latest sealed cadence boundary.
impl Clock {
    pub fn paced(self, elapsed: std::time::Duration) -> Result<i64, String> {
        let tick = ((elapsed.as_micros() + 1) * self.hz as u128 - 1) / 1_000_000;
        self.boundary(tick.try_into().map_err(|_| "elapsed overflow")?)
    }
}
impl<P: Profile + Clone> Engine<P> {
    /// Local intent admission. Online callers must additionally validate actor and lease.
    pub fn admit(&mut self, at: i64, phase: Phase, target: Id, kind: &str) -> Result<Id, String> {
        let mut candidate = self.time().clone();
        let id = candidate.enqueue(at, phase, target, kind, None)?;
        self.profile.validate(&self.sample(), &candidate)?;
        self.world.insert_resource(candidate);
        Ok(id)
    }
}
