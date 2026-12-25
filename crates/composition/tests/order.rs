//! A machine that keeps running must give what a restored one gives, whatever came and went.
use bevy_ecs::{prelude::*, schedule::IntoScheduleConfigs};
use gravity_composition::*;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::collections::BTreeMap;

macro_rules! contract {
    ($t:ty, $name:literal) => {
        impl Contract for $t {
            const OWNER: &'static str = "order";
            const NAME: &'static str = $name;
        }
    };
}
/// What plugins compute from the order in which they visit entities.
#[derive(Component, Clone, Debug, Default, Serialize, Deserialize, JsonSchema)]
struct Mark {
    value: f64,
    /// A sum of floats up to this entity.
    sum: f64,
    /// The place in line, over time.
    place: u64,
    /// The same after sorting by handle.
    sorted: u64,
    /// The place for a system that runs only at the end.
    last: u64,
}
contract!(Mark, "order.mark");
impl Stored for Mark {}
/// Entities with it live in another table.
#[derive(Component, Clone, Debug, Default, Serialize, Deserialize, JsonSchema)]
struct Tag {}
contract!(Tag, "order.tag");
impl Stored for Tag {}
/// And with this one in a third table.
#[derive(Component, Clone, Debug, Default, Serialize, Deserialize, JsonSchema)]
struct Dot {}
contract!(Dot, "order.dot");
impl Stored for Dot {}
#[derive(Clone, Debug, Serialize, Deserialize, JsonSchema)]
struct Do {
    how: String,
    pick: u64,
}
contract!(Do, "order.do");
impl Operation for Do {
    const PHASE: Phase = Phase::Start;
    fn apply(self, world: &mut World, edge: &Edge) -> Result<Outcome, String> {
        let all: Vec<Id> = subjects(world).filter(|id| id.0 > 1).collect();
        let one = all.get(self.pick as usize % all.len().max(1)).copied();
        let make = |world: &mut World| -> Result<Id, String> {
            let id = spawn(world)?;
            let row = entity(world, id)?;
            let value = 1.0 / (id.0 as f64 + 0.1);
            world.entity_mut(row).insert(Mark {
                value,
                ..Mark::default()
            });
            Ok(id)
        };
        match (&*self.how, one) {
            ("add", _) => drop(make(world)?),
            ("add and queue", _) => {
                make(world)?;
                let later = Do {
                    how: "none".into(),
                    pick: 0,
                };
                let later = Input::new(edge.at + 1000, edge.target, later)?;
                return Ok(Outcome::new("DONE").then(later));
            }
            ("drop", Some(id)) => retire(world, id)?,
            // Nobody is left of it at the end of the instant.
            ("blink", _) => {
                let id = make(world)?;
                let row = entity(world, id)?;
                world.entity_mut(row).insert(Dot::default());
                retire(world, id)?;
            }
            ("tag", Some(id)) => {
                let row = entity(world, id)?;
                if world.entity_mut(row).take::<Tag>().is_none() {
                    world.entity_mut(row).insert(Tag::default());
                }
            }
            ("dot", Some(id)) => {
                let row = entity(world, id)?;
                if world.entity_mut(row).take::<Dot>().is_none() {
                    world.entity_mut(row).insert(Dot::default());
                }
            }
            // The entity ends with the same components in another place.
            ("move", Some(id)) => {
                let row = entity(world, id)?;
                let mut row = world.entity_mut(row);
                if let Some(mark) = row.take::<Mark>() {
                    row.insert(mark);
                }
            }
            _ => {}
        }
        Ok(Outcome::new("DONE"))
    }
}
fn rank(mut marks: Query<&mut Mark>) {
    let mut sum = 0.0;
    for (n, mut mark) in marks.iter_mut().enumerate() {
        sum += mark.value;
        mark.sum = sum;
        mark.place = (mark.place * 10 + n as u64) % 1_000_000_007;
    }
}
fn last(mut marks: Query<&mut Mark>) {
    for (n, mut mark) in marks.iter_mut().enumerate() {
        mark.last = (mark.last * 10 + n as u64) % 1_000_000_007;
    }
}
/// The usual way to get a fixed order in Bevy.
fn sort(mut marks: Query<(Entity, &mut Mark)>) {
    for (n, (_, mut mark)) in marks.iter_mut().sort::<Entity>().enumerate() {
        mark.sorted = (mark.sorted * 10 + n as u64) % 1_000_000_007;
    }
}
struct Install;
impl Plugin for Install {
    fn build(&self, app: &mut App) {
        app.declare(Module {
            name: "order",
            version: 1,
            requires: &[],
            writes: &[Mark::NAME, Tag::NAME, Dot::NAME],
            fields: &[],
        })
        .stored::<Mark>()
        .stored::<Tag>()
        .stored::<Dot>()
        .operation::<Do>()
        .systems(
            "order",
            (
                (rank, sort).chain().in_set(Before(Phase::Finish)),
                (rank, sort, last).chain().in_set(After(Phase::Publish)),
            ),
        );
    }
}
fn start() -> (Composition, Machine) {
    let plugins = Composition::new(|app| {
        app.add_plugins(Install);
    })
    .unwrap();
    let machine = plugins.start(Id(1), 0, BTreeMap::from([(Id(1), Row::default())]));
    let machine = machine.unwrap();
    (plugins, machine)
}
const HOW: [&str; 8] = ["add", "drop", "tag", "dot", "move", "blink", "none", "add"];

/// Gives both machines the same orders, all orders of a step at one instant.
fn compare(steps: impl IntoIterator<Item = Vec<(&'static str, u64)>>) {
    let (plugins, mut running) = start();
    let mut saved = running.cut().unwrap();
    for (n, orders) in steps.into_iter().enumerate() {
        let at = (n as i64 + 1) * 1000;
        let inputs: Vec<_> = orders
            .iter()
            .map(|&(how, pick)| (how.into(), pick))
            .map(|(how, pick)| Input::new(at, Id(1), Do { how, pick }).unwrap())
            .collect();
        let mut restored = plugins.restore(saved).unwrap();
        for machine in [&mut running, &mut restored] {
            machine.submit_all(inputs.clone()).unwrap();
            // Two instants in one call. The second must not see what the first left behind.
            machine.advance(at + 500, 64).unwrap();
        }
        saved = restored.cut().unwrap();
        let running = json!(running.cut().unwrap());
        assert_eq!(running, json!(saved), "step {n}: {orders:?}");
    }
}

#[test]
fn a_running_machine_gives_what_a_restored_one_gives() {
    let mut x = 0x9E37_79B9_7F4A_7C15u64;
    let mut next = || {
        x ^= x << 13;
        x ^= x >> 7;
        x ^= x << 17;
        x
    };
    for _ in 0..12 {
        let mut order = || (HOW[next() as usize % HOW.len()], next() % 1000);
        compare((0..80).map(|n| (0..=n % 3).map(|_| order()).collect()));
    }
}

#[test]
fn what_came_and_went_within_one_instant_leaves_no_trace() {
    let add = ("add", 0);
    // The last entity has a dot for a moment, before others get a dot and a tag.
    compare([
        vec![add, add],
        vec![("dot", 1), ("dot", 1)],
        vec![("dot", 1), ("tag", 0)],
    ]);
    // The handles of the two that are gone would be reused in reverse.
    let gone = vec![add, add, ("drop", 1), ("drop", 1)];
    compare([vec![add], gone, vec![add, add]]);
}

#[test]
fn a_host_still_learns_who_queued_what() {
    let (_, mut machine) = start();
    let how = "add and queue".into();
    let by = machine.submit(1000, Id(1), Do { how, pick: 0 }).unwrap();
    // The entity that came makes the machine go on from its image before 1500.
    machine.advance(1500, 64).unwrap();
    let waiting = machine.time().pending().next().unwrap().id;
    assert_eq!(*machine.queued(), BTreeMap::from([(waiting, by)]));
}
