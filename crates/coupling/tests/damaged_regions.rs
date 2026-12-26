//! Broken ships and wrecks change between regions like whole ships.
use gravity_authority::{Domain, Input, Model, Sealed};
use gravity_coupling::breakup::FIRST_WRECK;
use gravity_coupling::{Damaged, Physical, fixture};
use gravity_fleet::Access;
use gravity_flight::Vector;
use std::collections::BTreeSet;

const E: i64 = 9_007_199_254_740_993;
type World = Domain<Damaged>;

/// Two pairs of ships, 2 km apart. The second pair meets `later_s` after the first.
fn two_fights(later_s: f64) -> World {
    let base = fixture(E, 4, 0, 32, Access::Isolated).unwrap();
    let origin = base.reference.orbit;
    let (mut fleet, mut rigs) = (base.fleet, base.rigs);
    for (&id, ship) in &mut fleet.ships {
        let side = if id % 2 == 1 { -0.5 } else { 0.5 };
        let (far, wait) = if id > 2 { (2_000., later_s) } else { (0., 0.) };
        let at = Vector::new(side * 1.5, side * (0.5 + 4. * (0.4 + wait)), far);
        let v = origin.v_m_s - Vector::y() * (side * 4.);
        ship.vehicle.set_motion(origin.r_m + at, v).unwrap();
        rigs.get_mut(&id).unwrap().spin = Vector::new(0.4, 0.1, -0.3);
    }
    let model = Physical::new(fleet, base.reference, base.definitions, rigs).unwrap();
    Domain::new(E, 60, model.with_damage()).unwrap()
}
fn bytes(world: &World) -> Vec<u8> {
    bincode::serialize(world).unwrap()
}
/// One step, which has to be the same from a save.
fn step(world: &World, inputs: &[Sealed<Damaged>]) -> (World, Vec<Vec<u8>>) {
    let p = world.compute(inputs).unwrap();
    let copy: World = bincode::deserialize(&bytes(world)).unwrap();
    let again = copy.compute(inputs).unwrap();
    assert!(p.cargo == again.cargo && bytes(&p.next) == bytes(&again.next));
    (p.next, p.cargo)
}
fn run(mut world: World, ticks: u64) -> World {
    for _ in 0..ticks {
        world = world.propose(&[]).unwrap().0;
    }
    world
}
/// Until there is a wreck that is not one of these.
fn until_broken(mut world: World, old: &BTreeSet<u64>) -> World {
    let limit = world.tick + 4_000;
    while numbers(&world).is_subset(old) {
        world = run(world, 1);
        assert!(world.tick < limit, "nothing broke");
    }
    world
}
/// Send these to the other world as soon as nothing holds them.
fn send(mut from: World, ids: impl Fn(&World) -> Vec<u64>, to: &World, back: bool) -> [World; 2] {
    let mut waited = 0;
    while from.may_depart(&ids(&from), back).is_err() {
        from = run(from, 1);
        waited += 1;
        assert!(waited < 4_000);
    }
    let leave = Input::Depart {
        passage: "p".into(),
        target: "t".into(),
        ids: ids(&from),
        guide: back,
    };
    let left = from.now;
    let (from, cargo) = step(&from, &[leave]);
    let to = match back {
        true => to.clone(),
        // A new region begins at the time of the first departure.
        false => {
            let mut to = to.clone();
            (to.now, to.epoch_us, to.tick) = (left, left, 0);
            to.model = from.model.region(left, &[3]).unwrap();
            to
        }
    };
    let enter = Input::Arrive {
        passage: "p".into(),
        cargo: cargo[0].clone(),
    };
    to.may_arrive(&cargo[0]).unwrap();
    let to = step(&to, &[enter]).0;
    [from, to]
}
fn numbers(world: &World) -> BTreeSet<u64> {
    let wrecks = world.model.damage().wreckage().wrecks();
    wrecks.keys().copied().collect()
}
/// Dry mass, fuel and cargo, with what was shed.
fn books(worlds: &[&World]) -> (f64, u64, u64) {
    let (mut dry, mut fuel, mut cargo) = (0., 0, 0);
    for w in worlds {
        let wreckage = w.model.damage().wreckage();
        let shed = wreckage.shed();
        let wrecks = wreckage.wrecks().values().map(|w| w.body.mass_kg);
        dry += shed.dry_kg + wrecks.sum::<f64>();
        fuel += shed.fuel_mg;
        cargo += shed.cargo_mg;
        for ship in w.model.fleet.ships.values() {
            dry += ship.vehicle.dry_kg;
            fuel += ship.vehicle.fuel_mg() + ship.vehicle.spent_mg();
            cargo += ship.vehicle.cargo_mg;
        }
    }
    (dry, fuel, cargo)
}
fn balanced(a: (f64, u64, u64), b: (f64, u64, u64)) {
    assert!(
        (a.0 - b.0).abs() < 1e-6 && a.1 == b.1 && a.2 == b.2,
        "{a:?} {b:?}"
    );
}

/// Send the first two ships head on into each other at 6 m/s, beside their wrecks.
fn meet_again(world: &mut World) {
    let ships = &mut world.model.fleet.ships;
    let [a, b] = [1, 2].map(|id| ships[&id].vehicle.state().unwrap());
    let (r, v) = ((a.r_m + b.r_m) / 2., (a.v_m_s + b.v_m_s) / 2.);
    for (id, side) in [(1, -0.5), (2, 0.5)] {
        let at = Vector::new(0., side * 12., 40.);
        let v = v - Vector::y() * (side * 6.);
        let ship = &mut ships.get_mut(&id).unwrap().vehicle;
        ship.set_motion(r + at, v).unwrap();
    }
}

/// The first fight breaks up, leaves, goes on breaking and returns after a time on its
/// own clock, while the second one breaks up in the sky.
fn there_and_back(ticks: [u64; 2]) {
    let start = two_fights(12.);
    let all = books(&[&start]);
    let sky = until_broken(start, &BTreeSet::new());
    let made = numbers(&sky);
    let [sky, mut near] = send(sky, |_| vec![1, 2], &two_fights(0.), false);
    // The pieces go with their ships, under the same numbers.
    assert!(numbers(&sky).is_empty());
    let kept = numbers(&near);
    assert!(kept.is_superset(&made));
    assert!(near.model.damage().ship(1).unwrap().broken());
    balanced(books(&[&sky, &near]), all);

    while near.model.active_count() > 0 {
        near = run(near, 1);
        assert!(near.tick < 4_000, "they never part");
    }
    meet_again(&mut near);
    let near = run(until_broken(near, &kept), ticks[1]);
    let sky = run(until_broken(sky, &BTreeSet::new()), ticks[0]);
    assert!(numbers(&sky).is_disjoint(&numbers(&near)));
    balanced(books(&[&sky, &near]), all);
    let (theirs, ours) = (numbers(&near), numbers(&sky));

    let [near, sky] = send(near, |w| w.model.members(), &sky, true);
    // Nothing is left behind, so the region can close.
    assert!(near.model.members().is_empty());
    assert_eq!(near.model.damage().wreckage().shed().parts, 0);
    assert_eq!(numbers(&sky), &theirs | &ours);
    balanced(books(&[&sky]), all);
    for id in &theirs {
        assert!(
            sky.model.damage().wreckage().wrecks()[id]
                .ship
                .is_some_and(|s| s < 3)
        );
    }
    run(sky, 120).validate().unwrap();
}
#[test]
fn a_broken_fight_leaves_and_returns() {
    there_and_back([120, 120]);
}
#[test]
fn a_broken_fight_returns_from_a_slow_clock() {
    there_and_back([600, 60]);
}
#[test]
fn a_new_region_with_damage_computes_what_the_whole_world_would_have() {
    let mut whole = two_fights(100.);
    whole = until_broken(whole, &BTreeSet::new());
    // Both clocks have a whole number of microseconds at every third tick.
    while !whole.tick.is_multiple_of(3) || whole.may_depart(&[1, 2], false).is_err() {
        whole = run(whole, 1);
        assert!(whole.tick < 4_000);
    }
    let [_, near] = send(whole.clone(), |_| vec![1, 2], &two_fights(0.), false);
    assert!(whole.model.is_active(1), "no contact");
    assert_eq!(near.model.promotions, 0, "the solver began anew");
    let (whole, near) = (run(whole, 63), run(near, 62));
    assert_eq!(whole.now, near.now);
    let (a, b) = (whole.model.damage(), near.model.damage());
    assert!(!a.wreckage().wrecks().is_empty());
    for id in [1, 2] {
        let s = |w: &World| w.model.fleet.ships[&id].vehicle.state().unwrap();
        let (p, q) = (s(&whole), s(&near));
        // Contact moves around the centre of each region, which rounds differently.
        assert!((p.r_m - q.r_m).norm() < 1e-6 && (p.v_m_s - q.v_m_s).norm() < 1e-6);
    }
    for (id, w) in a.wreckage().wrecks() {
        let other = &b.wreckage().wrecks()[id];
        assert!((w.body.r_m - other.body.r_m).norm() < 1e-6);
        assert!(w.orientation.angle_to(&other.orientation) < 1e-7);
        assert_eq!((&w.levels, &w.marks), (&other.levels, &other.marks));
        assert!(*id >= FIRST_WRECK && w.solid && other.solid);
    }
    for id in [1, 2] {
        assert_eq!(a.ship(id), b.ship(id));
    }
}

/// From a region straight into another new one, and only then does anything break.
#[test]
fn a_third_region_can_break_ships() {
    let start = two_fights(100.);
    let [_, near] = send(start, |_| vec![1, 2], &two_fights(0.), false);
    let near = run(near, 3);
    let left = near.now;
    let leave = Input::Depart {
        passage: "q".into(),
        target: "u".into(),
        ids: vec![1, 2],
        guide: false,
    };
    let (near, cargo) = step(&near, &[leave]);
    let model = near
        .model
        .region(left, &[])
        .or_else(|_| two_fights(0.).model.region(left, &[3]));
    let mut far = Domain::new(left, 60, model.unwrap()).unwrap();
    far.epoch_us = left;
    let enter = Input::Arrive {
        passage: "q".into(),
        cargo: cargo[0].clone(),
    };
    let mut far = far.compute(&[enter]).unwrap().next;
    for tick in 0..4_000 {
        far = far
            .propose(&[])
            .unwrap_or_else(|e| panic!("tick {tick}: {e}"))
            .0;
        if !numbers(&far).is_empty() {
            return;
        }
    }
    panic!("nothing broke");
}
/// Break up, go away and come back several times: nothing is lost or counted twice.
#[test]
fn many_journeys_keep_the_books() {
    let start = two_fights(100.);
    let all = books(&[&start]);
    let mut sky = until_broken(start, &BTreeSet::new());
    for round in 0..4 {
        let [rest, near] = send(sky, |_| vec![1, 2], &two_fights(0.), false);
        balanced(books(&[&rest, &near]), all);
        let near = run(near, 40 + 17 * round);
        let [near, back] = send(near, |w| w.model.members(), &run(rest, 25), true);
        assert!(near.model.members().is_empty());
        balanced(books(&[&back]), all);
        sky = run(back, 30);
        sky.validate().unwrap();
    }
}
