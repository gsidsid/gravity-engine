//! One pilot flies into the planet of the shipyard world with ordinary commands.
//! Only that ship may be lost. The other pilot must not be able to tell.
use gravity_authority::*;
use gravity_coupling::Physical;
use gravity_fleet::{Access::SharedService, Action};
use gravity_flight::{Burn, Plan, Power, Vector};
use gravity_workshop::Blueprint;

const DOC: &[u8] = include_bytes!("../../../examples/workshop/shipyard.json");
const DIVER: u64 = 9_007_199_254_741_003;
const OTHER: u64 = 9_007_199_254_741_027;
type World = Domain<Physical>;

fn yard() -> World {
    let source = Blueprint::parse(DOC).unwrap();
    source.compile(SharedService).unwrap().world
}
/// The same world, in which the first ship never existed.
fn alone() -> World {
    let mut source = Blueprint::parse(DOC).unwrap();
    source.instances.retain(|i| i.entity.0 == OTHER);
    source.instances[0].contacts.clear();
    source.instances[0].actor = 1;
    source.compile(SharedService).unwrap().world
}
fn order(world: &World, actor: Actor, id: &str, slot: u64, op: Op<Action>) -> Sealed<Physical> {
    let ship = &world.model.fleet.ships[&slot];
    Input::Command(Request {
        session: Session {
            actor,
            id: "helm".into(),
        },
        issue: format!("lease-{actor}"),
        rtt_us: 0,
        order: Order {
            id: id.into(),
            slot: Slot {
                entity: slot,
                channel: 1,
            },
            epoch: ship.epoch,
            config: ship.vehicle.config,
            lease: format!("lease-{actor}"),
            expires_us: world.now + 60_000_000,
            op,
        },
    })
}
fn dive(world: &World) -> Op<Action> {
    let vehicle = &world.model.fleet.ships[&DIVER].vehicle;
    Op::Invoke(Action::Arm {
        frame: vehicle.frame.clone(),
        engine: vehicle.engine.id.clone(),
        plan: Plan {
            id: "down".into(),
            legs: [Burn {
                id: "leg".into(),
                start_us: world.now + 1_000_000,
                duration_us: 280_000_000,
                reserve_mg: 0,
                power: Power {
                    axis: Vector::new(0., -1., 0.),
                    throttle_ppm: 1_000_000,
                },
            }]
            .into(),
        },
    })
}
/// What the pilots send on each tick. Used again for the replay.
fn inputs(world: &World) -> Vec<Sealed<Physical>> {
    match world.tick {
        0 => vec![order(world, 1, "take", DIVER, Op::Claim)],
        1 => vec![order(world, 1, "dive", DIVER, dive(world))],
        _ => vec![],
    }
}
fn balanced(world: &World) {
    let model = &world.model;
    assert_eq!(
        model.fleet.accounted_mg().unwrap(),
        model.fleet.fuel_endowment_mg
    );
    for rig in model.rigs.values() {
        let hardware = &model.definitions[&rig.hardware];
        assert_eq!(
            rig.bus.ports[&hardware.source].units + rig.consumed_mj,
            hardware.bus.ports[&hardware.source].units
        );
    }
}

#[test]
fn a_ship_that_reaches_the_planet_leaves_the_shared_world_running() {
    let mut world = yard();
    let mut absent = alone();
    let mut before = vec![];
    let mut lost = None;
    let mut after = 0;
    while after < 10_500 {
        let sent = inputs(&world);
        let saved =
            (lost.is_none() && world.tick >= 49_000).then(|| bincode::serialize(&world).unwrap());
        let (next, effects) = world.propose(&sent).unwrap();
        assert!(
            effects
                .receipts
                .iter()
                .all(|r| ["CLAIMED", "SCHEDULED"].contains(&r.outcome.as_str())),
            "{:?}",
            effects.receipts
        );
        assert!(effects.events.iter().all(|e| e.actor == 1));
        if effects.events.iter().any(|e| e.kind == "SURFACE_IMPACT") {
            assert!(lost.replace(next.tick).is_none(), "lost twice");
            before = saved.unwrap();
        }
        world = next;
        absent = absent.propose(&[]).unwrap().0;
        assert_eq!(
            world.model.fleet.ships[&OTHER].vehicle, absent.model.fleet.ships[&OTHER].vehicle,
            "tick {}",
            world.tick
        );
        after += u32::from(lost.is_some());
        if world.tick.is_multiple_of(1_000) {
            balanced(&world);
        }
    }
    balanced(&world);

    // The lost ship stays where it hit, keeps its fuel and cannot fly again.
    let ship = &world.model.fleet.ships[&DIVER].vehicle;
    let height = ship.state().unwrap().r_m.norm() - world.model.fleet.primary_radius_m;
    assert!((0.0..10.).contains(&height), "rests {height} m up");
    assert!(world.model.is_grounded(DIVER) && !world.model.is_grounded(OTHER));
    assert!(world.model.rigs[&DIVER].failed && !world.model.is_active(DIVER));
    assert!(!ship.burning() && !ship.connected());
    assert_eq!(ship.fuel_mg() + ship.spent_mg(), 960_000_000);
    assert_eq!(ship.spent_mg(), 630_000_000);

    // A save from the tick before the loss is the state that used to stop again
    // on every start. It loads, continues and ends in the same bytes.
    let end = bincode::serialize(&world).unwrap();
    let mut restored: World = bincode::deserialize(&before).unwrap();
    restored.validate().unwrap();
    while restored.tick < world.tick {
        restored = restored.propose(&[]).unwrap().0;
        if restored.tick == lost.unwrap() + 100 {
            let bytes = bincode::serialize(&restored).unwrap();
            restored = bincode::deserialize(&bytes).unwrap();
        }
    }
    assert!(end == bincode::serialize(&restored).unwrap());

    // The recorded commands alone rebuild the same world from the beginning.
    let mut replay = yard();
    while replay.tick < world.tick {
        replay = replay.propose(&inputs(&replay)).unwrap().0;
    }
    assert!(end == bincode::serialize(&replay).unwrap());

    // The pilot gets ordinary refusals.
    let ask = |id: &str, action| {
        let sent = order(&world, 1, id, DIVER, Op::Invoke(action));
        world.propose(&[sent]).unwrap().1.receipts[0]
            .outcome
            .clone()
    };
    assert_eq!(ask("open", Action::Valve { open: true }), "REPAIR_REQUIRED");
    let gift = Action::Donate {
        to: OTHER,
        recipient_epoch: 1,
        amount_mg: 1,
    };
    assert_eq!(ask("give", gift), "UNAVAILABLE");
}
