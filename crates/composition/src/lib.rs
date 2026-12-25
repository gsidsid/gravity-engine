//! Data-driven application composition using ordinary Bevy plugins and systems.
//! The chronology, event ordering and rollback are provided by gravity-runtime.
//! No renderer, spatial hierarchy, I/O loop or game action is required.
pub use bevy_app::{App, Plugin};
pub use bevy_ecs;
use bevy_ecs::{
    prelude::*,
    schedule::{ScheduleLabel, Schedules},
};
use gravity_runtime::{Cut, Engine, PHASES, Profile};
pub use gravity_runtime::{Edge, Field, Id, Manifest, Module, Phase, Timeline};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{
    collections::{BTreeMap, HashSet},
    sync::Arc,
};

mod access;
pub mod author;
mod operations;
mod registry;
mod state;
pub use access::Unchecked;
pub use operations::{After, Before, Input, Outcome, cancel, defer, fail};
pub use registry::{
    Contract, Conversion, Descriptor, Fingerprint, Kind, Observation, Operation, Register, Stored,
    decode, encode,
};
use registry::{Hook, Registry};
pub use state::{Image, Row, Snapshot, entity, retire, spawn, subjects};

/// All plugin systems in a live step use this schedule, never an independent
/// App::update timer. Prefer Before(phase) or After(phase) for explicit order.
#[derive(ScheduleLabel, Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub struct Advance;

#[derive(Clone)]
pub struct Composition {
    install: fn(&mut App),
    contract: Arc<Registry>,
    manifest: Manifest,
    versions: Arc<BTreeMap<String, Fingerprint>>,
    unchecked: Arc<[Unchecked]>,
}
fn app(install: fn(&mut App), time: Timeline) -> Result<App, String> {
    let mut app = App::empty();
    let mut schedule = Schedule::new(Advance);
    gravity_runtime::arrange(&mut schedule);
    app.add_schedule(schedule)
        .insert_resource(time)
        .init_resource::<Registry>();
    operations::register(&mut app);
    let engine = access::added(app.world());
    app.world_mut().resource_mut::<Registry>().engine = engine;
    install(&mut app);
    app.finish();
    app.cleanup();
    app.world().resource::<Registry>().seal()?;
    Ok(app)
}

#[derive(Serialize)]
pub struct Description<'a> {
    pub modules: &'a [Module],
    pub manifest: &'a Manifest,
    pub types: Vec<&'a Descriptor>,
    pub fingerprints: &'a BTreeMap<String, Fingerprint>,
    /// Operations and systems whose writes were not compared with `modules`.
    pub unchecked: &'a [Unchecked],
}

impl Composition {
    /// The factory installs the selected plugin set and any immutable providers.
    /// Fresh instances must register the same contracts on every call.
    /// Refuses a system that can write data its module has not declared.
    pub fn new(install: fn(&mut App)) -> Result<Self, String> {
        let mut host = app(install, Timeline::new(0))?;
        let unchecked = access::audit(host.world_mut())?.into();
        let contract = Arc::new(host.world_mut().remove_resource::<Registry>().unwrap());
        let manifest = contract.seal()?;
        let versions = Arc::new(contract.versions());
        Ok(Self {
            install,
            contract,
            manifest,
            versions,
            unchecked,
        })
    }
    pub fn describe(&self) -> Description<'_> {
        Description {
            manifest: &self.manifest,
            modules: &self.contract.modules,
            types: self
                .contract
                .bindings
                .values()
                .map(|b| &b.descriptor)
                .collect(),
            fingerprints: &self.versions,
            unchecked: &self.unchecked,
        }
    }
    pub fn manifest(&self) -> &Manifest {
        &self.manifest
    }
    pub fn start(
        &self,
        seed: Id,
        epoch: i64,
        entities: BTreeMap<Id, Row>,
    ) -> Result<Machine, String> {
        let next = Id(entities
            .last_key_value()
            .map_or(0, |(id, _)| id.0)
            .checked_add(1)
            .ok_or("stable ID exhausted")?);
        let state = Image {
            next,
            bindings: (*self.versions).clone(),
            entities,
            pending: BTreeMap::new(),
        };
        let engine = Engine::new(Chosen(self.clone()), seed, Ok(state), Timeline::new(epoch))?;
        Ok(Machine { engine })
    }
    pub fn restore(&self, cut: Snapshot) -> Result<Machine, String> {
        let Cut {
            schema,
            seed,
            manifest,
            time,
            state,
        } = cut;
        let engine = Engine::restore(
            Chosen(self.clone()),
            Cut {
                schema,
                seed,
                manifest,
                time,
                state: Ok(state),
            },
        )?;
        Ok(Machine { engine })
    }
    pub fn migrate(&self, old: Snapshot, from: &Manifest) -> Result<Snapshot, String> {
        let next = state::migrate(&self.contract, old, from, &self.manifest)?;
        self.restore(next)?.cut()
    }
}

#[derive(Clone)]
struct Chosen(Composition);
impl Profile for Chosen {
    type State = Result<Image, String>;
    fn modules(&self) -> Vec<Module> {
        self.0.contract.modules.clone()
    }
    fn validate(&self, state: &Self::State, _: &Timeline) -> Result<(), String> {
        let image = state.as_ref().map_err(Clone::clone)?;
        if image.bindings != *self.0.versions {
            return Err("component manifest differs, explicit migration required".into());
        }
        Ok(())
    }
    fn install(
        &self,
        world: &mut World,
        schedule: &mut Schedule,
        state: Self::State,
    ) -> Result<(), String> {
        let mut host = app(self.0.install, world.resource::<Timeline>().clone())?;
        let r = host.world().resource::<Registry>();
        if r.versions() != *self.0.versions || r.seal()? != self.0.manifest {
            return Err("nondeterministic registration".into());
        }
        state::hydrate(host.world_mut(), state?)?;
        *schedule = host
            .world_mut()
            .resource_mut::<Schedules>()
            .remove(Advance)
            .ok_or("missing advance schedule")?;
        *world = std::mem::take(host.world_mut());
        Ok(())
    }
    fn save(&self, world: &World) -> Self::State {
        state::snapshot(world, &self.0.versions)
    }
    fn check_world(&self, world: &World) -> Result<(), String> {
        state::check(world)
    }
    /// Goes on from the world's own image when entities or components came or went.
    fn settle(&self, world: &mut World, schedule: &mut Schedule) -> Result<(), String> {
        if !state::drifted(world) {
            return Ok(());
        }
        let causes = world.remove_resource::<operations::Causes>();
        self.install(world, schedule, self.save(world))?;
        world.insert_resource(causes.ok_or("missing causes")?);
        state::check(world)
    }
}

pub struct Machine {
    engine: Engine<Chosen>,
}
impl Machine {
    pub fn time(&self) -> &Timeline {
        self.engine.time()
    }
    pub fn trusted(&self) -> &World {
        self.engine.world()
    }
    pub fn submit<T: Operation>(&mut self, at: i64, target: Id, value: T) -> Result<Id, String> {
        self.trusted().resource::<Registry>().typed::<T>()?;
        let input = Input::new(at, target, value)?;
        self.engine.edit(|world| defer(world, input, None))
    }
    /// Atomic data-only batch. The first bad entry rolls back the whole batch.
    pub fn submit_all(&mut self, commands: Vec<Input>) -> Result<Vec<Id>, String> {
        if commands.len() > 4096 {
            return Err("admission batch limit".into());
        }
        self.engine.edit(|world| {
            commands
                .into_iter()
                .map(|input| defer(world, input, None))
                .collect()
        })
    }
    pub fn revoke(&mut self, id: Id) -> Result<bool, String> {
        self.engine.edit(|world| cancel(world, id))
    }
    /// Removes many waiting actions in one step and returns how many there were. Each
    /// edit copies the world, so calling [`Self::revoke`] in a loop is slow.
    pub fn revoke_all(&mut self, ids: impl IntoIterator<Item = Id>) -> Result<usize, String> {
        self.engine.edit(|world| {
            let mut found = 0;
            for id in ids {
                found += usize::from(cancel(world, id)?);
            }
            Ok(found)
        })
    }
    /// The actions that operations queued during the last advance, each with the action
    /// that queued it. It counts `Outcome::then` and [`defer`], with or without a parent.
    /// An action that a system queued is not in it. A saved machine starts with none.
    pub fn queued(&self) -> &BTreeMap<Id, Id> {
        self.trusted().resource::<operations::Causes>().queued()
    }
    pub fn advance(&mut self, until_us: i64, budget: usize) -> Result<(), String> {
        self.until(until_us, budget, |_| false)
    }
    pub fn until(
        &mut self,
        until_us: i64,
        budget: usize,
        condition: impl Fn(&World) -> bool,
    ) -> Result<(), String> {
        self.trusted().resource::<operations::Causes>().begin();
        self.engine
            .until(until_us, budget, |run| condition(run.world()))
    }
    pub fn step(&mut self, budget: usize) -> Result<bool, String> {
        let Some(at) = self.time().pending().next().map(|e| e.at) else {
            return Ok(false);
        };
        self.advance(at, budget)?;
        Ok(true)
    }
    pub fn cut(&self) -> Result<Snapshot, String> {
        let Cut {
            schema,
            seed,
            manifest,
            time,
            state,
        } = self.engine.cut();
        Ok(Cut {
            schema,
            seed,
            manifest,
            time,
            state: state?,
        })
    }
    pub fn fork(&self) -> Result<Self, String> {
        Ok(Self {
            engine: self.engine.fork()?,
        })
    }
    pub fn observe<T: Observation>(&self, observer: Id, subject: Id) -> Result<Option<T>, String> {
        let w = self.trusted();
        w.resource::<Registry>().typed::<T>()?;
        let result = T::read(w, observer, subject)?;
        if let Some(value) = &result {
            value.validate()?;
        }
        Ok(result)
    }
    pub fn project(&self, name: &str, observer: Id, subject: Id) -> Result<Option<Value>, String> {
        let w = self.trusted();
        let Hook::Read(read) = w.resource::<Registry>().lookup(name)?.hook else {
            return Err("not a public observation".into());
        };
        read(w, observer, subject)
    }
}
