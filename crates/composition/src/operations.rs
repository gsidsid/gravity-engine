use super::*;
use state::Queue;
use std::sync::atomic::{AtomicBool, Ordering};

#[derive(SystemSet, Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct Before(pub Phase);
#[derive(SystemSet, Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct After(pub Phase);
#[derive(SystemSet, Debug, Clone, Copy, PartialEq, Eq, Hash)]
struct Dispatch(Phase);

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Input {
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    pub target: Id,
    pub operation: String,
    pub data: Value,
}
impl Input {
    pub fn new<T: Operation>(at_us: i64, target: Id, value: T) -> Result<Self, String> {
        Ok(Self {
            at_us,
            target,
            operation: T::NAME.into(),
            data: encode(&value)?,
        })
    }
}
pub struct Outcome {
    pub kind: String,
    pub follow: Vec<Input>,
}
impl Outcome {
    pub fn new(kind: impl Into<String>) -> Self {
        Self {
            kind: kind.into(),
            follow: vec![],
        }
    }
    pub fn then(mut self, command: Input) -> Self {
        self.follow.push(command);
        self
    }
}
/// Which action queued which during the last advance. Never saved.
#[derive(Default, Resource)]
pub(crate) struct Causes {
    running: Option<Id>,
    queued: BTreeMap<Id, Id>,
    /// Set when an advance begins, which only has a shared reference to this. The first
    /// action that runs then drops what the advance before it left.
    stale: AtomicBool,
}
impl Causes {
    pub fn begin(&self) {
        self.stale.store(true, Ordering::Relaxed);
    }
    pub fn queued(&self) -> &BTreeMap<Id, Id> {
        static NONE: BTreeMap<Id, Id> = BTreeMap::new();
        if self.stale.load(Ordering::Relaxed) {
            return &NONE;
        }
        &self.queued
    }
    fn run(&mut self, id: Id) {
        if std::mem::take(self.stale.get_mut()) {
            self.queued.clear();
        }
        self.running = Some(id);
    }
}
pub fn defer(world: &mut World, input: Input, parent: Option<Id>) -> Result<Id, String> {
    entity(world, input.target)?;
    let binding = world.resource::<Registry>().lookup(&input.operation)?;
    let Kind::Operation(phase) = binding.descriptor.kind else {
        return Err(format!("{} is not an operation", input.operation));
    };
    (binding.validate)(&input.data)?;
    let id = world.resource_mut::<Timeline>().enqueue(
        input.at_us,
        phase,
        input.target,
        &input.operation,
        parent,
    )?;
    world.resource_mut::<Queue>().0.insert(id, input.data);
    let mut causes = world.resource_mut::<Causes>();
    if let Some(running) = causes.running {
        causes.queued.insert(id, running);
    }
    Ok(id)
}
pub fn cancel(world: &mut World, id: Id) -> Result<bool, String> {
    if world.resource_mut::<Timeline>().cancel(id) {
        world
            .resource_mut::<Queue>()
            .0
            .remove(&id)
            .ok_or("missing command data")?;
        Ok(true)
    } else {
        Ok(false)
    }
}
pub fn fail(world: &mut World, message: impl Into<String>) {
    world
        .resource_mut::<Timeline>()
        .fault
        .get_or_insert_with(|| message.into());
}
pub(crate) fn register(app: &mut App) {
    for phase in PHASES {
        app.configure_sets(
            Advance,
            (Before(phase), Dispatch(phase), After(phase))
                .chain()
                .in_set(phase),
        );
        app.add_systems(
            Advance,
            (move |w: &mut World| {
                if w.resource::<Timeline>().fault.is_some() {
                    return;
                }
                let due = w
                    .resource::<Timeline>()
                    .due
                    .iter()
                    .filter(|e| e.phase == phase)
                    .cloned()
                    .collect::<Vec<_>>();
                for edge in due {
                    w.resource_mut::<Causes>().run(edge.id);
                    let done = apply(w, &edge);
                    w.resource_mut::<Causes>().running = None;
                    if let Err(e) = done {
                        fail(
                            w,
                            format!("{} action {} at {}: {e}", edge.kind, edge.id.0, edge.at),
                        );
                        break;
                    }
                }
            })
            .in_set(Dispatch(phase)),
        );
    }
}
fn apply(w: &mut World, edge: &Edge) -> Result<(), String> {
    let Hook::Act(handler) = w.resource::<Registry>().lookup(&edge.kind)?.hook else {
        return Err("unknown operation".into());
    };
    let value = w
        .resource_mut::<Queue>()
        .0
        .remove(&edge.id)
        .ok_or("missing action")?;
    let outcome = handler(w, edge, value)?;
    let id = w.resource_mut::<Timeline>().record(edge, &outcome.kind)?;
    for input in outcome.follow {
        defer(w, input, Some(id))?;
    }
    Ok(())
}
