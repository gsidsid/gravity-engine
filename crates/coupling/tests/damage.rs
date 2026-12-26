//! Hits and heat wear parts down by degrees, and a plain world does not change.
use gravity_authority::{Domain, Effects, Input, Model};
use gravity_coupling::damage::{Cause, Record};
use gravity_coupling::{Damaged, Physical, fixture, rig::beam};
use gravity_fleet::Access;
use gravity_flight::{Power, Vector};

const E: i64 = 9_007_199_254_740_993;
type World = Domain<Damaged>;

fn step(world: &mut World) -> Effects {
    let (next, effects) = world.propose(&[]).unwrap();
    *world = next;
    effects
}
/// Two ships of `parts` parts in a row along x. They meet broadside, shifted along x.
fn meeting(parts: u32, closing_m_s: f64, shift_m: f64) -> World {
    let base = fixture(E, 2, 2, parts, Access::SharedService).unwrap();
    let origin = base.reference.orbit;
    let mut fleet = base.fleet;
    for (ship, side) in fleet.ships.values_mut().zip([-0.5, 0.5]) {
        let gap = 0.5 + closing_m_s * 0.045;
        let at = Vector::new(side * shift_m, side * gap, 0.);
        let v = origin.v_m_s - Vector::y() * (side * closing_m_s);
        ship.vehicle.set_motion(origin.r_m + at, v).unwrap();
    }
    let model = Physical::new(fleet, base.reference, base.definitions, base.rigs).unwrap();
    Domain::new(E, 60, model.with_damage()).unwrap()
}
fn loss(world: &World, id: u64) -> f64 {
    let hull = &world.model.definitions[&1];
    let record = world.model.damage().ship(id);
    record.map_or(0., |r| r.loss(hull))
}
fn collide(parts: u32, closing_m_s: f64, shift_m: f64) -> (World, usize) {
    let mut world = meeting(parts, closing_m_s, shift_m);
    let mut lost = 0;
    for _ in 0..60 {
        let events = step(&mut world).events;
        lost += events.iter().filter(|e| e.kind == "IMPACT").count();
    }
    assert!(world.model.contacts > 0);
    (world, lost)
}

#[test]
fn harm_grows_with_the_speed_of_a_collision() {
    let mut before = 0.;
    let mut partial = 0;
    for closing in [0.2, 1., 1.5, 2., 2.5, 3., 4., 6., 20., 500., 30_000.] {
        let (world, lost) = collide(8, closing, 0.);
        let now = loss(&world, 1);
        println!("{closing} m/s: loss {now:.3}, lost {lost}");
        assert!(now >= before - 1e-9, "{closing} m/s: {now} after {before}");
        assert_eq!(world.model.rigs[&1].failed, now >= 0.5, "{closing} m/s");
        partial += usize::from(now > 0. && now < 0.5);
        before = now;
        if closing <= 1. {
            // Gentle contact leaves no record at all.
            assert!(world.model.damage().ship(1).is_none());
        }
    }
    assert!(partial >= 2, "damage has no degrees");
    assert_eq!(before, 1.);
}

#[test]
fn a_hit_harms_the_parts_it_reaches_first() {
    // The ships overlap over one metre: the +x end of ship 1, the -x end of ship 2.
    // Off centre most of the blow turns the ships, so it takes a higher speed.
    let (world, _) = collide(8, 8., 3.);
    let worst = |r: &Record| {
        let parts = r.parts.iter().enumerate();
        parts
            .max_by(|a, b| a.1.damage().total_cmp(&b.1.damage()))
            .unwrap()
            .0
    };
    let [one, two] = [1, 2].map(|id| world.model.damage().ship(id).unwrap());
    println!(
        "{:?}",
        one.parts.iter().map(|p| p.damage()).collect::<Vec<_>>()
    );
    println!(
        "{:?}",
        two.parts.iter().map(|p| p.damage()).collect::<Vec<_>>()
    );
    assert!(worst(one) >= 5, "{}", worst(one));
    assert!(worst(two) <= 2, "{}", worst(two));
    for r in [one, two] {
        let mark = r.marks[0];
        assert_eq!(mark.cause, Cause::Impact);
        assert_eq!(r.parts[mark.part as usize].cause(), Cause::Impact);
        // On the surface of a part 0.5 m long and 0.5 m across, facing out.
        assert!(mark.point_m.iter().all(|v| v.abs() < 0.35), "{mark:?}");
        assert!(mark.size_m > 0. && mark.size_m <= 0.25);
        let length = mark.normal.iter().map(|v| v * v).sum::<f32>();
        assert!((length - 1.).abs() < 1e-5);
    }
    assert!(one.marks[0].normal[1] > 0.9 && two.marks[0].normal[1] < -0.9);
}

/// One ship at full thrust whose engine heats the first of its parts.
fn burning(heat_w_per_n: f64) -> World {
    let base = fixture(E, 1, 1, 4, Access::SharedService).unwrap();
    let mut hull = beam(4, 960.).unwrap();
    hull.engine_heat_w_per_n = heat_w_per_n;
    // Heat reaches the core within seconds instead of minutes.
    hull.heat.conductance_w_k = 2_000.;
    let rigs = [(1, hull.install(1, true).unwrap())].into();
    let mut fleet = base.fleet;
    let power = Power {
        axis: Vector::y(),
        throttle_ppm: 1_000_000,
    };
    let v = &mut fleet.ships.get_mut(&1).unwrap().vehicle;
    assert!(v.set_manual(Some(power)).unwrap());
    let model = Physical::new(fleet, base.reference, [(1, hull)].into(), rigs).unwrap();
    Domain::new(E, 60, model.with_damage()).unwrap()
}

#[test]
fn a_hot_engine_weakens_before_it_is_lost() {
    let mut world = burning(100.);
    let full = world.model.fleet.ships[&1].vehicle.engine.exhaust_m_s;
    let mut speeds = vec![full];
    let mut events = vec![];
    let mut restored: Option<World> = None;
    for tick in 0..3600 {
        events.extend(step(&mut world).events.into_iter().map(|e| e.kind));
        if let Some(copy) = &mut restored {
            step(copy);
        }
        let now = world.model.fleet.ships[&1].vehicle.engine.exhaust_m_s;
        if now != *speeds.last().unwrap() {
            assert!(now < *speeds.last().unwrap(), "an engine healed");
            speeds.push(now);
            if speeds.len() == 10 {
                // Save in the middle of the wear.
                let bytes = bincode::serialize(&world).unwrap();
                restored = Some(bincode::deserialize(&bytes).unwrap());
            }
        }
        if events.iter().any(|e| e == "ENGINE_LOST") {
            println!("engine lost in tick {tick} after {} steps", speeds.len());
            break;
        }
    }
    assert!(speeds.len() > 20, "{} steps", speeds.len());
    assert!(events.iter().any(|e| e == "ENGINE_LOST"), "{events:?}");
    let bytes = |w: &World| bincode::serialize(w).unwrap();
    assert!(bytes(&world) == bytes(&restored.unwrap()));

    // One part of four is gone. The ship has no thrust, but it is not lost.
    let record = world.model.damage().ship(1).unwrap();
    assert!(record.parts[0].destroyed() && record.parts[0].cause() == Cause::Heat);
    assert_eq!(record.parts[0].char(), 1.);
    assert!(record.parts[1..].iter().all(|p| p.damage() < 1.));
    let v = &world.model.fleet.ships[&1].vehicle;
    assert!(!v.connected() && !v.burning() && !world.model.rigs[&1].failed);
    for _ in 0..60 {
        assert!(step(&mut world).events.is_empty());
    }
}

#[test]
fn a_saved_world_goes_on_with_damage() {
    let mut old = Domain::new(E, 60, fixture(E, 3, 2, 8, Access::SharedService).unwrap()).unwrap();
    for _ in 0..30 {
        old = old.propose(&[]).unwrap().0;
    }
    let plain = bincode::serialize(&old).unwrap();
    let mut new = Domain {
        epoch_us: old.epoch_us,
        hz: old.hz,
        tick: old.tick,
        now: old.now,
        model: old.model.clone().with_damage(),
        leases: old.leases.clone(),
        cursors: old.cursors.clone(),
    };
    new.validate().unwrap();
    // Unharmed ships cost nothing: only the empty lists, the two counters for numbers of
    // wrecks and the four totals of what broke off are new, however many ships there are.
    let empty = 3 * 8 + 2 * 8 + 4 * 8;
    assert_eq!(bincode::serialize(&new).unwrap().len(), plain.len() + empty);
    // Without harm both worlds fly the same.
    for _ in 0..120 {
        old = old.propose(&[]).unwrap().0;
        step(&mut new);
    }
    for (id, ship) in &old.model.fleet.ships {
        assert_eq!(ship.vehicle, new.model.fleet.ships[id].vehicle);
    }
}

#[test]
fn damage_goes_with_a_ship_into_another_region() {
    // Off centre, so that they turn away from each other.
    let (mut sky, _) = collide(8, 8., 3.);
    // The fixture keeps them ready for contact. A ship leaves only after two calm seconds.
    sky.model.rigs.values_mut().for_each(|r| r.hold = false);
    for _ in 0..1200 {
        if sky.may_depart(&[1], false).is_ok() {
            break;
        }
        step(&mut sky);
    }
    let before = sky.model.damage().ship(1).unwrap().clone();
    assert!(!before.marks.is_empty());

    // The clock of the other region is ten seconds behind.
    let behind = sky.now - 10_000_000;
    let model = sky.model.region(behind, &[1]).unwrap();
    let slow = Domain::new(behind, 60, model).unwrap();
    let pass = |from: &World, to: &World| {
        let leave = Input::Depart {
            passage: "p".into(),
            target: "t".into(),
            ids: vec![1],
            guide: false,
        };
        let left = from.compute(&[leave]).unwrap();
        let cargo = left.cargo[0].clone();
        to.may_arrive(&cargo).unwrap();
        let passage = "p".into();
        let to = to.compute(&[Input::Arrive { passage, cargo }]).unwrap();
        (left.next, to.next)
    };
    let (sky, slow) = pass(&sky, &slow);
    assert!(sky.model.damage().ship(1).is_none());
    assert!(sky.model.damage().ship(2).is_some(), "the other one stays");
    let there = slow.model.damage().ship(1).unwrap();
    assert_eq!(there.parts, before.parts);
    assert_eq!(there.marks[0].at_us, before.marks[0].at_us - 10_000_000);

    let (_, sky) = pass(&slow, &sky);
    let back = sky.model.damage().ship(1).unwrap();
    assert_eq!(back.parts, before.parts);
    let late = back.marks[0].at_us - before.marks[0].at_us;
    assert!(late.abs() <= 1, "{late}");
}
