//! A minimal headless profile. Exact linear consumption with no spatial dependencies.
use bevy_ecs::prelude::*;
use gravity_runtime::{Cut, Engine, Field, Id, Module, Phase, Profile, Timeline, decimal};
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Request {
    pub id: String,
    pub epoch_us: String,
    pub initial_units: i64,
    pub units_per_us: i64,
    pub start_us: String,
    pub end_us: String,
    #[serde(deserialize_with = "required_nullable")]
    pub loss_us: Option<String>,
    pub loss_units: i64,
    pub stop_us: String,
    #[serde(deserialize_with = "required_nullable")]
    pub cut_us: Option<String>,
}
fn required_nullable<'de, D: serde::Deserializer<'de>>(d: D) -> Result<Option<String>, D::Error> {
    Option::deserialize(d)
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
pub struct ResultRow {
    pub id: String,
    pub at_us: String,
    pub events: Vec<(String, String)>,
    pub remaining_units: i64,
    pub mode: Mode,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Mode {
    Idle,
    Running,
    Interrupted,
    Complete,
    Skipped,
    Cancelled,
}
#[derive(Clone, Component, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
pub struct Actuator {
    pub store: Id,
    pub rate: i64,
    #[serde(with = "gravity_runtime::instant")]
    pub start: i64,
    #[serde(with = "gravity_runtime::instant")]
    pub end: i64,
    pub loss: i64,
    pub initial: i64,
    pub loss_offset: Option<Id>,
    pub mode: Mode,
}
#[derive(Clone, Component, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
pub struct Store {
    pub units: i64,
}
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
pub struct State {
    pub actuator: Actuator,
    pub store: Store,
}
#[derive(Clone, Copy)]
pub struct Timers;
#[derive(Resource)]
struct Handles {
    actuator: Entity,
    store: Entity,
}
const MOTOR: Id = Id(1);
const STORE: Id = Id(2);
const MAX: i64 = 9_007_199_254_740_991;
pub const FIELDS: &[Field] = &[
    Field {
        path: "/actuator/units_per_us",
        units: "units/µs",
        range: "positive integer divisor of supply and loss",
        writable: true,
    },
    Field {
        path: "/store/initial_units",
        units: "units",
        range: "0..=9007199254740991",
        writable: true,
    },
    Field {
        path: "/loss/units",
        units: "units",
        range: "0..=available",
        writable: true,
    },
    Field {
        path: "/loss/at_us",
        units: "µs",
        range: "null or positive decimal offset through stop",
        writable: true,
    },
    Field {
        path: "actuator.mode",
        units: "enum",
        range: "idle/running/complete/skipped/interrupted/cancelled",
        writable: false,
    },
    Field {
        path: "store.units",
        units: "units",
        range: "0..=initial_units",
        writable: false,
    },
];

impl Profile for Timers {
    type State = State;
    fn modules(&self) -> Vec<Module> {
        vec![
            Module {
                name: "gravity.runtime",
                version: 1,
                requires: &[],
                writes: &["clock"],
                fields: &[],
            },
            Module {
                name: "gravity.timers",
                version: 1,
                requires: &[("gravity.runtime", 1)],
                writes: &["actuator", "store"],
                fields: FIELDS,
            },
        ]
    }
    fn validate(&self, s: &State, t: &Timeline) -> Result<(), String> {
        let a = &s.actuator;
        if a.store != STORE {
            return Err("actuator.store missing required stable link".into());
        }
        if t.epoch < 0
            || a.start <= t.epoch
            || a.start >= a.end
            || !(1..=MAX).contains(&a.rate)
            || [s.store.units, a.initial, a.loss]
                .iter()
                .any(|n| !(0..=MAX).contains(n) || n % a.rate != 0)
        {
            return Err("invalid timer quantities, rate quantum or interval".into());
        }
        if (a.mode == Mode::Running
            && (t.now() < a.start || t.now() >= a.end || s.store.units == 0))
            || (a.mode == Mode::Idle && t.now() >= a.start)
        {
            return Err("inconsistent active interval".into());
        }
        let loss_at = a
            .loss_offset
            .map(|v| {
                i64::try_from(v.0)
                    .ok()
                    .and_then(|u| t.epoch.checked_add(u))
                    .filter(|at| *at > t.epoch)
                    .ok_or("invalid loss time")
            })
            .transpose()?;
        if loss_at.is_some() != (a.loss > 0) {
            return Err("invalid loss definition".into());
        }
        let mut expected = Mode::Idle;
        let mut spent = 0_i128;
        let mut charged = 0_i128;
        for f in t.facts() {
            let guarded = a.initial as i128 - charged >= (a.end - a.start) as i128 * a.rate as i128;
            match (f.kind.as_str(), expected, f.target) {
                ("start", Mode::Idle, MOTOR) if guarded && f.at == a.start => {
                    expected = Mode::Running
                }
                ("skip", Mode::Idle, MOTOR) if !guarded && f.at == a.start => {
                    expected = Mode::Skipped
                }
                ("loss", _, STORE) if Some(f.at) == loss_at && charged == 0 => {
                    charged = a.loss as i128
                }
                ("cancel", Mode::Idle, MOTOR) if f.at <= a.start => expected = Mode::Cancelled,
                (kind, Mode::Running, _) if f.at >= a.start && f.at <= a.end => {
                    spent = (f.at - a.start) as i128 * a.rate as i128;
                    expected = match kind {
                        "cancel" if f.target == MOTOR && f.at < a.end => Mode::Cancelled,
                        "finish" if f.target == MOTOR && f.at == a.end => Mode::Complete,
                        "interrupt" if f.at < a.end && spent + charged == a.initial as i128 => {
                            Mode::Interrupted
                        }
                        _ => return Err("inconsistent actuator termination".into()),
                    }
                }
                _ => return Err("unexpected fact for timer mode".into()),
            }
        }
        if expected == Mode::Running {
            spent = (t.now() - a.start) as i128 * a.rate as i128;
        }
        if a.mode != expected || spent + charged + s.store.units as i128 != a.initial as i128 {
            return Err("timer history disagrees with mode or balance".into());
        }
        let mut interruptions = 0;
        let mut starts = 0;
        let mut ends = 0;
        let mut losses = 0;
        for e in t.pending() {
            match (e.target, e.phase, e.kind.as_str()) {
                (MOTOR, Phase::Start, "start") if e.at == a.start => starts += 1,
                (MOTOR, Phase::Finish, "finish") if e.at == a.end => ends += 1,
                (MOTOR, Phase::Finish, "interrupt")
                    if a.mode == Mode::Running
                        && e.at < a.end
                        && e.at - t.now() == s.store.units / a.rate
                        && e.parent.is_some() =>
                {
                    interruptions += 1
                }
                (MOTOR, Phase::Cancel, "cancel") => {}
                (STORE, Phase::External, "loss") if Some(e.at) == loss_at => losses += 1,
                _ => return Err("unknown or incompatible pending action".into()),
            }
        }
        if interruptions
            != i32::from(a.mode == Mode::Running && s.store.units / a.rate < a.end - t.now())
            || starts != i32::from(t.now() < a.start)
            || ends != i32::from(t.now() < a.end)
            || losses + t.facts().iter().filter(|f| f.kind == "loss").count()
                != usize::from(a.loss > 0)
        {
            return Err("incomplete timer schedule".into());
        }
        Ok(())
    }
    fn install(&self, w: &mut World, s: &mut Schedule, state: State) -> Result<(), String> {
        let store = w.spawn((STORE, state.store)).id();
        let actuator = w.spawn((MOTOR, state.actuator)).id();
        w.insert_resource(Handles { store, actuator });
        s.add_systems((
            arrive.in_set(Phase::Finish),
            loss.in_set(Phase::External),
            cancel.in_set(Phase::Cancel),
            start.in_set(Phase::Start),
        ));
        Ok(())
    }
    fn save(&self, w: &World) -> State {
        let h = w.resource::<Handles>();
        State {
            actuator: w.get::<Actuator>(h.actuator).unwrap().clone(),
            store: w.get::<Store>(h.store).unwrap().clone(),
        }
    }
}
type Motor<'w, 's> = Single<'w, 's, &'static mut Actuator>;
type Supply<'w, 's> = Single<'w, 's, &'static mut Store>;
fn arrive(mut t: ResMut<Timeline>, mut m: Motor, mut s: Supply) {
    if m.mode != Mode::Running {
        return;
    }
    let Some(used) = m.rate.checked_mul(t.delta).filter(|&n| n <= s.units) else {
        t.fault = Some("unresolved depletion".into());
        return;
    };
    s.units -= used;
    for e in t.due.clone().iter().filter(|e| e.phase == Phase::Finish) {
        m.mode = if e.kind == "finish" {
            Mode::Complete
        } else {
            Mode::Interrupted
        };
        if let Err(err) = t.record(e, &e.kind) {
            t.fault = Some(err)
        }
    }
}
fn loss(mut t: ResMut<Timeline>, mut m: Motor, mut s: Supply) {
    for e in t.due.clone().iter().filter(|e| e.phase == Phase::External) {
        if s.units < m.loss {
            t.fault = Some("loss exceeds available units".into());
            return;
        }
        s.units -= m.loss;
        let cause = match t.record(e, "loss") {
            Ok(id) => id,
            Err(err) => {
                t.fault = Some(err);
                return;
            }
        };
        if m.mode == Mode::Running && s.units / m.rate < m.end - t.now() {
            if s.units == 0 {
                m.mode = Mode::Interrupted;
                if let Err(err) = t.record(e, "interrupt") {
                    t.fault = Some(err)
                }
            } else {
                let empty = t.now() + s.units / m.rate;
                if let Err(err) = t.enqueue(empty, Phase::Finish, MOTOR, "interrupt", Some(cause)) {
                    t.fault = Some(err)
                }
            }
        }
    }
}
fn cancel(mut t: ResMut<Timeline>, mut m: Motor) {
    for e in t.due.clone().iter().filter(|e| e.phase == Phase::Cancel) {
        if matches!(m.mode, Mode::Running | Mode::Idle) {
            m.mode = Mode::Cancelled;
            let pending = t.pending().find(|p| p.kind == "interrupt").map(|p| p.id);
            if let Some(id) = pending {
                t.cancel(id);
            }
            if let Err(err) = t.record(e, "cancel") {
                t.fault = Some(err)
            }
        }
    }
}
fn start(mut t: ResMut<Timeline>, mut m: Motor, s: Single<&Store>) {
    if m.mode != Mode::Idle {
        return;
    }
    for e in t.due.clone().iter().filter(|e| e.phase == Phase::Start) {
        let yes = s.units / m.rate >= m.end - m.start;
        m.mode = if yes { Mode::Running } else { Mode::Skipped };
        if let Err(err) = t.record(e, if yes { "start" } else { "skip" }) {
            t.fault = Some(err)
        }
    }
}
impl Request {
    pub fn instant(&self, v: &str) -> Result<i64, String> {
        decimal(&self.epoch_us)?
            .checked_add(decimal(v)?)
            .ok_or("epoch + offset overflow".into())
    }
    pub fn build(&self, seed: Id) -> Result<Engine<Timers>, String> {
        if self.id.is_empty() || self.id.len() > 128 {
            return Err("invalid id".into());
        }
        let epoch = decimal(&self.epoch_us)?;
        let start = self.instant(&self.start_us)?;
        let end = self.instant(&self.end_us)?;
        let stop = self.instant(&self.stop_us)?;
        let loss = self
            .loss_us
            .as_deref()
            .map(|s| self.instant(s))
            .transpose()?;
        let cut = self
            .cut_us
            .as_deref()
            .map(|s| self.instant(s))
            .transpose()?;
        if start <= epoch
            || end <= start
            || stop < end
            || cut.is_some_and(|v| v > stop)
            || loss.is_some_and(|v| v <= epoch || v > stop)
            || loss.is_some() != (self.loss_units != 0)
        {
            return Err("invalid interval, cut or loss".into());
        }
        let mut time = Timeline::new(epoch);
        time.enqueue(start, Phase::Start, MOTOR, "start", None)?;
        time.enqueue(end, Phase::Finish, MOTOR, "finish", None)?;
        if let Some(at) = loss {
            time.enqueue(at, Phase::External, STORE, "loss", None)?;
        }
        Engine::new(
            Timers,
            seed,
            State {
                actuator: Actuator {
                    store: STORE,
                    rate: self.units_per_us,
                    start,
                    end,
                    loss: self.loss_units,
                    initial: self.initial_units,
                    loss_offset: loss.map(|v| Id((v - epoch) as u64)),
                    mode: Mode::Idle,
                },
                store: Store {
                    units: self.initial_units,
                },
            },
            time,
        )
    }
    pub fn run(&self) -> Result<ResultRow, String> {
        let mut world = self.build(Id(0))?;
        if let Some(cut) = &self.cut_us {
            world.advance(self.instant(cut)?, 64)?;
            world = restore(&snapshot(&world)?)?;
        }
        world.advance(self.instant(&self.stop_us)?, 64)?;
        Ok(row(&self.id, &world))
    }
}
pub fn snapshot(world: &Engine<Timers>) -> Result<Vec<u8>, String> {
    serde_json::to_vec(&world.cut()).map_err(|e| e.to_string())
}
pub fn restore(raw: &[u8]) -> Result<Engine<Timers>, String> {
    let cut: Cut<State> = serde_json::from_slice(raw).map_err(|e| e.to_string())?;
    Engine::restore(Timers, cut)
}
pub fn row(id: &str, w: &Engine<Timers>) -> ResultRow {
    let time = w.time();
    let s = w.sample();
    ResultRow {
        id: id.into(),
        at_us: time.now().to_string(),
        mode: s.actuator.mode,
        remaining_units: s.store.units,
        events: time
            .facts()
            .iter()
            .map(|e| ((e.at - time.epoch).to_string(), e.kind.clone()))
            .collect(),
    }
}
pub fn batch(raw: &str) -> Result<String, String> {
    if raw.len() > 4 * 1024 * 1024 {
        return Err("oversize input".into());
    }
    let list: Vec<Request> = serde_json::from_str(raw).map_err(|e| e.to_string())?;
    if !(1..=4096).contains(&list.len()) {
        return Err("expected 1..4096 trials".into());
    }
    let results = list
        .iter()
        .map(|r| r.run().map_err(|e| format!("{}: {e}", r.id)))
        .collect::<Result<Vec<_>, _>>()?;
    serde_json::to_string(&results).map_err(|e| e.to_string())
}
