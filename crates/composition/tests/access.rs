//! What a plugin's systems may write. Every refusal comes from `Composition::new`,
//! before a world exists, and names the module, the system and the data.
use bevy_ecs::{prelude::*, system::SystemParam, world::DeferredWorld};
use gravity_composition::*;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

macro_rules! gauge {
    ($type:ident, $owner:literal, $name:literal) => {
        #[derive(Component, Default, Serialize, Deserialize, JsonSchema)]
        struct $type {
            level: u32,
        }
        impl Contract for $type {
            const OWNER: &'static str = $owner;
            const NAME: &'static str = $name;
        }
        impl Stored for $type {}
    };
}
gauge!(Tank, "bench.tank", "tank.level");
gauge!(Alarm, "bench.alarm", "alarm.state");

#[derive(Serialize, Deserialize, JsonSchema)]
struct Fill {}
impl Contract for Fill {
    const OWNER: &'static str = Tank::OWNER;
    const NAME: &'static str = "tank.fill";
}
impl Operation for Fill {
    const PHASE: Phase = Phase::Start;
    fn apply(self, world: &mut World, edge: &Edge) -> Result<Outcome, String> {
        let tank = entity(world, edge.target)?;
        world.get_mut::<Tank>(tank).ok_or("no tank")?.level += 1;
        Ok(Outcome::new("FILLED"))
    }
}

/// Lives on entities but is never registered.
#[derive(Component)]
struct Scratch;
#[derive(Component)]
struct Mark;
#[derive(Resource, Default)]
struct Tally(u32);

fn module(name: &'static str, writes: &'static [&'static str]) -> Module {
    Module {
        name,
        version: 1,
        requires: &[],
        writes,
        fields: &[],
    }
}
fn base(app: &mut App) {
    app.declare(module(Tank::OWNER, &["tank.level"]))
        .declare(module(Alarm::OWNER, &["alarm.state"]))
        .stored::<Tank>()
        .stored::<Alarm>()
        .operation::<Fill>()
        .transient::<Mark>();
}
fn refusal(install: fn(&mut App)) -> String {
    Composition::new(install).err().expect("must be refused")
}
fn unchecked(install: fn(&mut App)) -> Vec<(Option<&'static str>, String, &'static str)> {
    let profile = Composition::new(install).unwrap();
    let list = profile.describe().unchecked;
    let row = |u: &Unchecked| {
        let short = u.name.rsplit("::").next().unwrap();
        (u.module, short.to_string(), u.reason)
    };
    list.iter().map(row).collect()
}
const ONLY_THE_OPERATION: (Option<&str>, &str, &str) = (
    Some("bench.tank"),
    "tank.fill",
    "an operation receives the whole world",
);

fn sound(mut alarms: Query<(&Tank, &mut Alarm)>) {
    for (tank, mut alarm) in &mut alarms {
        alarm.level = tank.level;
    }
}
fn drain(mut tanks: Query<&mut Tank>) {
    for mut tank in &mut tanks {
        tank.level = 0;
    }
}

#[test]
fn a_declared_write_runs_and_a_foreign_one_is_refused() {
    let install = |app: &mut App| {
        base(app);
        app.systems(Alarm::OWNER, sound.in_set(After(Phase::Settle)));
    };
    let row = Row::default()
        .with(Tank::default())
        .and_then(|r| r.with(Alarm::default()));
    let rows = BTreeMap::from([(Id(1), row.unwrap())]);
    let mut bench = Composition::new(install)
        .unwrap()
        .start(Id(3), 0, rows)
        .unwrap();
    bench.submit(5, Id(1), Fill {}).unwrap();
    bench.advance(5, 4).unwrap();
    let saved = bench.cut().unwrap();
    assert_eq!(saved.state.entities[&Id(1)].0["alarm.state"]["level"], 1);

    assert_eq!(
        refusal(|app| {
            base(app);
            app.systems(Alarm::OWNER, drain);
        }),
        "bench.alarm: system access::drain can write tank.level, \
         which only bench.tank may write"
    );
}

#[test]
fn a_system_needs_a_module_only_when_it_writes() {
    assert_eq!(
        refusal(|app| {
            base(app);
            app.add_systems(Advance, drain);
        }),
        "system access::drain can write tank.level, but no module added it, \
         use app.systems(MODULE, ...)"
    );
    fn look(_: Query<(&Tank, Option<&Alarm>), With<Mark>>, _: Res<Timeline>) {}
    let list = unchecked(|app| {
        base(app);
        app.add_systems(Advance, look);
    });
    assert_eq!(list.len(), 1);
    assert_eq!(
        refusal(|app| {
            base(app);
            app.systems("bench.pump", drain);
        }),
        "systems added for unknown module bench.pump"
    );
}

#[test]
fn a_module_must_list_its_own_component_by_contract_name() {
    // The first list is empty, the second uses a name that is not the contract's.
    for install in [
        (|app| {
            app.declare(module(Tank::OWNER, &[]))
                .stored::<Tank>()
                .systems(Tank::OWNER, drain);
        }) as fn(&mut App),
        |app| {
            app.declare(module(Tank::OWNER, &["level"]))
                .stored::<Tank>()
                .systems(Tank::OWNER, drain);
        },
    ] {
        assert_eq!(
            refusal(install),
            "bench.tank: system access::drain can write tank.level, \
             which no module lists in writes, its owner is bench.tank"
        );
    }
}

#[test]
fn an_observer_is_refused_by_name() {
    #[derive(Event)]
    struct Rang;
    fn ring(_: On<Rang>, mut tanks: Query<&mut Tank>) {
        tanks.iter_mut().for_each(|mut tank| tank.level = 0);
    }
    assert_eq!(
        refusal(|app| {
            base(app);
            app.world_mut().add_observer(ring);
        }),
        "observer access::an_observer_is_refused_by_name::ring would run outside \
         the schedule, use app.systems(MODULE, ...)"
    );
}

#[test]
fn registration_order_does_not_matter() {
    let early = refusal(|app| {
        app.systems(Alarm::OWNER, drain);
        base(app);
    });
    assert!(early.contains("tank.level"), "{early}");
    let fine = Composition::new(|app| {
        app.systems(Alarm::OWNER, sound);
        base(app);
    });
    assert!(fine.is_ok());
}

#[test]
fn unregistered_data_is_refused_and_rebuildable_data_is_not() {
    fn scribble(_: Query<&mut Scratch>, _: ResMut<Tally>) {}
    let error = refusal(|app| {
        base(app);
        app.init_resource::<Tally>().systems(Tank::OWNER, scribble);
    });
    let lines: Vec<_> = error.lines().collect();
    assert_eq!(
        lines,
        [
            "bench.tank: system \
             access::unregistered_data_is_refused_and_rebuildable_data_is_not::scribble \
             can write access::Scratch, which is not a registered component",
            "bench.tank: system \
             access::unregistered_data_is_refused_and_rebuildable_data_is_not::scribble \
             can write resource access::Tally, which is not saved, \
             use a stored component or app.cache",
        ]
    );
    fn keep(_: Query<&mut Mark>, mut tally: ResMut<Tally>, _: ResMut<Timeline>) {
        tally.0 += 1;
    }
    let fine = Composition::new(|app| {
        base(app);
        app.init_resource::<Tally>()
            .cache::<Tally>()
            .systems(Tank::OWNER, keep);
    });
    assert!(fine.is_ok());
}

/// A write is found wherever Bevy lets a system ask for it.
#[test]
fn a_write_cannot_hide_in_an_unusual_parameter() {
    #[derive(SystemParam)]
    struct Kit<'w, 's> {
        tanks: Query<'w, 's, &'static mut Tank>,
    }
    fn optional(_: Query<Option<&mut Tank>>) {}
    fn any(_: Query<AnyOf<(&Alarm, &mut Tank)>>) {}
    fn split(_: ParamSet<(Query<&Tank>, Query<&mut Tank>)>) {}
    fn single(_: Single<&mut Tank>) {}
    fn grouped(kit: Kit) {
        let _ = kit.tanks;
    }
    fn first() -> u32 {
        1
    }
    fn second(_: In<u32>, _: Query<&mut Tank>) {}
    fn ready() -> bool {
        true
    }
    let installs: [fn(&mut App); 7] = [
        |app| {
            app.systems(Alarm::OWNER, optional);
        },
        |app| {
            app.systems(Alarm::OWNER, any);
        },
        |app| {
            app.systems(Alarm::OWNER, split);
        },
        |app| {
            app.systems(Alarm::OWNER, single);
        },
        |app| {
            app.systems(Alarm::OWNER, grouped);
        },
        |app| {
            app.systems(Alarm::OWNER, first.pipe(second));
        },
        |app| {
            app.systems(
                Alarm::OWNER,
                (sound, (|_: Query<&mut Tank>| {}).run_if(ready)).chain(),
            );
        },
    ];
    thread_local!(static CASE: std::cell::Cell<fn(&mut App)> = const { std::cell::Cell::new(base) });
    for (n, install) in installs.into_iter().enumerate() {
        CASE.set(install);
        let error = refusal(|app| {
            base(app);
            CASE.get()(app);
        });
        assert!(
            error.contains("can write tank.level, which only bench.tank may write"),
            "case {n}: {error}"
        );
        assert_eq!(error.lines().count(), 1, "case {n}: {error}");
    }
}

#[test]
fn access_to_every_component_is_refused() {
    fn all(_: Query<EntityMut>) {}
    let error = refusal(|app| {
        base(app);
        app.systems(Tank::OWNER, all);
    });
    assert!(error.contains("all can write every component"), "{error}");
}

#[test]
fn code_that_cannot_be_checked_is_listed() {
    fn whole(_: &mut World) {}
    fn hooks(_: DeferredWorld) {}
    fn queued(_: Commands, _: Query<&mut Alarm>) {}
    let list = unchecked(|app| {
        base(app);
        app.systems(Alarm::OWNER, (whole, queued).chain())
            .add_systems(Advance, hooks);
    });
    let list: Vec<_> = list.iter().map(|(m, n, r)| (*m, n.as_str(), *r)).collect();
    let world = "the system receives the whole world";
    assert_eq!(
        list,
        [
            ONLY_THE_OPERATION,
            (Some("bench.alarm"), "whole", world),
            (Some("bench.alarm"), "queued", "the system queues commands"),
            (None, "hooks", world),
        ]
    );
    // Commands hide later writes, but not the ones in the same system's queries.
    fn both(_: Commands, _: Query<&mut Tank>) {}
    let error = refusal(|app| {
        base(app);
        app.systems(Alarm::OWNER, both);
    });
    assert!(error.contains("both can write tank.level"), "{error}");
}

#[test]
fn the_description_carries_the_list() {
    let profile = Composition::new(base).unwrap();
    let json = serde_json::to_value(profile.describe()).unwrap();
    assert_eq!(
        json["unchecked"],
        serde_json::json!([{
            "module": "bench.tank",
            "name": "tank.fill",
            "reason": "an operation receives the whole world",
        }])
    );
}
