//! Craft change between regions of one world whose clocks differ.
use gravity_authority::{Domain, Input, Sealed};
use gravity_coupling::{Physical, Reference, Way, fixture};
use gravity_dynamics::Body;
use gravity_fleet::{Access, Action, Manual, Outside, flight_slot};
use gravity_flight::{Burn, Plan, Power, Vector};
use gravity_runtime::Phase;

const E: i64 = 9_007_199_254_740_993;
const RIG: u32 = 4;
type World = Domain<Physical>;

/// Six craft. The first three fly close together, the others are far away.
fn sky() -> World {
    let mut p = fixture(E, 6, 0, RIG, Access::SharedService).unwrap();
    let lead = p.fleet.ships[&1].vehicle.state().unwrap();
    for (id, at) in [(2, 12.), (3, 24.)] {
        let ship = p.fleet.ships.get_mut(&id).unwrap();
        let side = Vector::z() * at;
        ship.vehicle
            .set_motion(lead.r_m + side, lead.v_m_s)
            .unwrap();
    }
    for (id, rig) in &mut p.rigs {
        rig.spin = Vector::new(0.01, 0.02, 0.003) * *id as f64;
    }
    Domain::new(E, 60, p).unwrap()
}
fn step(world: &World, inputs: &[Sealed<Physical>]) -> (World, Vec<Vec<u8>>) {
    let p = world.compute(inputs).unwrap();
    (p.next, p.cargo)
}
fn run(mut world: World, ticks: u64) -> World {
    for _ in 0..ticks {
        world = step(&world, &[]).0;
    }
    world
}
fn depart(ids: &[u64], guide: bool) -> Sealed<Physical> {
    Input::Depart {
        passage: "p".into(),
        target: "t".into(),
        ids: ids.into(),
        guide,
    }
}
fn arrive(cargo: &[u8]) -> Sealed<Physical> {
    Input::Arrive {
        passage: "p".into(),
        cargo: cargo.into(),
    }
}
fn region(from: &World, ids: &[u64]) -> World {
    let orbit = from.model.centre(ids).unwrap();
    let model = from.model.along(from.now, orbit).unwrap();
    Domain::new(from.now, from.hz, model).unwrap()
}
fn bytes(value: &impl serde::Serialize) -> Vec<u8> {
    bincode::serialize(value).unwrap()
}
/// Fuel aboard and spent, energy stored and used, and mass, all exact.
fn stock(world: &World, id: u64) -> (u64, u64, u64, u64, u64) {
    let (v, r) = (
        &world.model.fleet.ships[&id].vehicle,
        &world.model.rigs[&id],
    );
    let h = &world.model.definitions[&r.hardware];
    let left = r.bus.ports[&h.source].units;
    (
        v.fuel_mg(),
        v.spent_mg(),
        left,
        r.consumed_mj,
        v.mass_kg().to_bits(),
    )
}
fn state(world: &World, id: u64) -> Body {
    world.model.fleet.ships[&id].vehicle.state().unwrap()
}

#[test]
fn a_new_region_computes_what_the_whole_world_would_have() {
    let start = run(sky(), 90);
    let mut near = region(&start, &[1, 2, 3]);
    let (mut far, cargo) = step(&start, &[depart(&[1, 2, 3], false)]);
    near.may_arrive(&cargo[0]).unwrap();
    near = step(&near, &[arrive(&cargo[0])]).0;
    let mut whole = step(&start, &[]).0;
    for _ in 0..180 {
        for (id, ship) in &whole.model.fleet.ships {
            let part = if *id <= 3 { &near } else { &far };
            assert_eq!(
                bytes(ship),
                bytes(&part.model.fleet.ships[id]),
                "craft {id}"
            );
            assert_eq!(bytes(&whole.model.rigs[id]), bytes(&part.model.rigs[id]));
        }
        assert_eq!(
            near.model.fleet.ships.len() + far.model.fleet.ships.len(),
            6
        );
        (whole, near, far) = (run(whole, 1), run(near, 1), run(far, 1));
    }
}

#[test]
fn a_minute_lost_leaves_no_jump_and_keeps_every_stock() {
    let start = run(sky(), 30);
    let near = region(&start, &[1, 2, 3]);
    let (far, cargo) = step(&start, &[depart(&[1, 2, 3], false)]);
    // The slow region has done 60 ticks when the rest is a minute ahead of it.
    let near = run(step(&near, &[arrive(&cargo[0])]).0, 60);
    let far = run(far, 60 + 3_600);
    let lost = far.now - near.now;
    assert!((lost - 60_000_000).abs() < 20_000, "{lost}");

    let (empty, cargo) = step(&near, &[depart(&[1, 2, 3], true)]);
    assert!(empty.model.fleet.ships.is_empty() && empty.model.rigs.is_empty());
    let joined = far.compute(&[arrive(&cargo[0])]).unwrap().next;
    // The cut of the arrival itself, without the tick after it.
    let way = Way::along(&near.model.reference, near.now, far.now).unwrap();
    // The region did the same work in its own tick after that cut.
    let after = run(near.clone(), 1);
    for id in 1..=3 {
        assert_eq!(stock(&joined, id), stock(&after, id), "craft {id}");
        let moved = way.body(&state(&near, id));
        let dt = (joined.now - far.now) as f64 / 1e6;
        let now = state(&joined, id);
        let free = moved.r_m + moved.v_m_s * dt;
        assert!((now.r_m - free).norm() < 1e-3, "craft {id} jumped");
        // Seen from the first craft nothing changed but the direction of the axes.
        let was = way.turn() * (state(&after, id).r_m - state(&after, 1).r_m);
        let is = now.r_m - state(&joined, 1).r_m;
        assert!(
            (was - is).norm() < 1e-6,
            "craft {id}: {}",
            (was - is).norm()
        );
    }
    run(joined, 60).validate().unwrap();
}

/// What a craft has planned stays where it was, seen from the craft.
#[test]
fn burns_and_controls_follow_the_clock_of_the_craft() {
    let mut start = run(sky(), 5);
    let prograde = |w: &World, id| state(w, id).v_m_s.normalize();
    let burn = Burn {
        id: "b".into(),
        start_us: start.now + 2_000_000,
        duration_us: 500_000,
        reserve_mg: 0,
        power: Power {
            axis: prograde(&start, 1),
            throttle_ppm: 500_000,
        },
    };
    let ships = &mut start.model.fleet.ships;
    let plan = Plan {
        id: "plan".into(),
        legs: [burn.clone()].into(),
    };
    let now = start.now;
    let first = &mut ships.get_mut(&1).unwrap().vehicle;
    first.arm(plan, now + 1).unwrap();
    let held = Power {
        axis: Vector::z(),
        throttle_ppm: 1_000_000,
    };
    let second = &mut ships.get_mut(&2).unwrap().vehicle;
    assert!(second.set_manual(Some(held.clone())).unwrap());

    let mut near = region(&start, &[1, 2]);
    let (far, cargo) = step(&start, &[depart(&[1, 2], false)]);
    near = step(&near, &[arrive(&cargo[0])]).0;
    let far = run(far, 1_200);
    let lost = far.now - near.now;
    let cargo = step(&near, &[depart(&[1, 2], true)]).1;
    let way = Way::along(&near.model.reference, near.now, far.now).unwrap();
    let joined = step(&far, &[arrive(&cargo[0])]).0;
    let craft = |w: &World, id| w.model.fleet.ships[&id].vehicle.clone();
    let moved = craft(&joined, 1).pending().next().unwrap().legs[0].clone();
    assert_eq!(moved.start_us, burn.start_us + lost);
    assert!((moved.power.axis - way.turn() * burn.power.axis).norm() < 1e-12);
    assert!((way.turn() * burn.power.axis - burn.power.axis).norm() > 0.01);
    // The second craft never stopped thrusting, at 1 mg per microsecond. Ticks of the two
    // clocks can differ by a microsecond, so compare with the time that passed in each.
    let alone = run(near.clone(), 1);
    assert!(craft(&joined, 2).burning());
    let (a, b) = (run(joined.clone(), 200), run(alone.clone(), 200));
    for (world, since) in [
        (&joined, far.now),
        (&a, far.now),
        (&alone, near.now),
        (&b, near.now),
    ] {
        let (now, then) = (craft(world, 2), craft(&near, 2));
        let passed = (world.now - since) as u64;
        assert_eq!(now.spent_mg() - then.spent_mg(), passed);
        assert_eq!(then.fuel_mg() - now.fuel_mg(), passed);
        // The first one burns at half throttle for its whole planned half second.
        let planned = if world.now - since > 3_000_000 {
            250_000
        } else {
            0
        };
        assert_eq!(craft(world, 1).spent_mg(), planned);
    }
}

#[test]
fn a_lease_goes_along_and_old_controls_do_not() {
    use gravity_authority::{Op, Order, Request, Sample, Session};
    let start = run(sky(), 5);
    let session = Session {
        actor: 1,
        id: "s".into(),
    };
    let claim = |world: &World| Request {
        session: session.clone(),
        issue: "lease".into(),
        rtt_us: 50_000,
        order: Order::<Action> {
            id: "claim".into(),
            slot: flight_slot(1),
            epoch: 1,
            config: 1,
            lease: String::new(),
            expires_us: world.now + 1_000_000,
            op: Op::Claim,
        },
    };
    let sample = |issued_us, generation, sequence, power: Option<Power>| {
        Input::Sample(Sample {
            session: session.clone(),
            slot: flight_slot(1),
            lease: "lease".into(),
            generation,
            sequence,
            issued_us,
            value: Manual(power),
        })
    };
    let push = |axis| {
        Some(Power {
            axis,
            throttle_ppm: 1_000_000,
        })
    };
    assert_eq!(
        <Physical as gravity_authority::Model>::phase(&Action::Takeover),
        Phase::Cancel
    );
    let mut world = step(&start, &[Input::Command(claim(&start))]).0;
    world = step(&world, &[sample(world.now, 1, 1, None)]).0;
    world = step(&world, &[sample(world.now, 1, 2, push(Vector::z()))]).0;
    let near = region(&world, &[1]);
    let events = world.cursors[&1];
    let (far, cargo) = step(&world, &[depart(&[1], false)]);
    assert!(far.leases.is_empty());
    // It enters a clock that is a second behind.
    let near = Domain::new(
        near.now - 1_000_000,
        60,
        near.model
            .along(
                near.now - 1_000_000,
                near.model.reference.at(near.now - 1_000_000).unwrap(),
            )
            .unwrap(),
    )
    .unwrap();
    let near = step(&near, &[arrive(&cargo[0])]).0;
    let lease = &near.leases[&flight_slot(1)];
    assert_eq!((lease.generation, near.cursors[&1]), (2, events));
    assert!(near.model.fleet.ships[&1].vehicle.burning());
    // A control sent under the other clock has no effect, a new one has.
    let old = step(&near, &[sample(world.now, 1, 3, push(Vector::x()))]).0;
    assert_eq!(bytes(&old), bytes(&run(near.clone(), 1)));
    let new = step(&near, &[sample(near.now, 2, 3, push(Vector::x()))]).0;
    assert_ne!(bytes(&new), bytes(&old));
    // Without an answer the watchdog ends the thrust in half a second as always.
    assert!(!run(near, 31).model.fleet.ships[&1].vehicle.burning());
}

#[test]
fn a_held_craft_stays_and_an_invalid_departure_is_refused() {
    let start = fixture(E, 3, 2, RIG, Access::SharedService).unwrap();
    let start = Domain::new(E, 60, start).unwrap();
    // These two are held in the solver by the test stand.
    assert!(start.model.is_active(1));
    start.may_depart(&[1], false).unwrap_err();
    start.may_depart(&[3], false).unwrap();
    for ids in [&[][..], &[3, 3], &[9]] {
        start.may_depart(ids, false).unwrap_err();
    }
    // The same craft can't enter twice.
    let cargo = step(&start, &[depart(&[3], false)]).1;
    start.may_arrive(&cargo[0]).unwrap_err();
    start.may_arrive(b"nonsense").unwrap_err();
}

#[test]
fn a_way_leads_back_to_where_it_began() {
    let world = sky();
    let guide = Reference {
        orbit: world.model.centre(&[1, 2, 3]).unwrap(),
        ..world.model.reference
    };
    let there = Way::along(&guide, E, E + 60_000_000).unwrap();
    let back = Way::along(&guide, E + 60_000_000, E).unwrap();
    for id in 1..=3 {
        let was = state(&world, id);
        let is = back.body(&there.body(&was));
        assert!((is.r_m - was.r_m).norm() < 1e-8);
        assert!((is.v_m_s - was.v_m_s).norm() < 1e-10);
    }
}

/// Everybody sees a slow region where its orbit would have carried it, and it moves
/// smoothly there, whichever of its states was published last.
#[test]
fn a_slow_region_is_seen_at_the_time_of_the_universe() {
    use gravity_coupling::Region;
    let start = run(sky(), 30);
    let near = region(&start, &[1, 2, 3]);
    let (far, cargo) = step(&start, &[depart(&[1, 2, 3], false)]);
    let near = step(&near, &[arrive(&cargo[0])]).0;
    // It has done 60 ticks in the time of 240, evenly.
    let (slow, far) = (run(near.clone(), 60), run(far, 240));
    let view = Region {
        now: far.now,
        orbit: &far.model.reference,
        universe_us: far.now,
        rate: 1.,
        sky: true,
    };
    let seen = |world: &World, late_us: i64| {
        let due = far.now - late_us;
        let other = world.model.outline().unwrap();
        view.sees(&other, due, 0.25, false, 200_000).unwrap()
    };
    let now = seen(&slow, 0);
    let older = seen(&run(near, 59), 66_667);
    for id in 1..=3 {
        let (a, b) = (now[&id].body, older[&id].body);
        assert!((a.r_m - b.r_m).norm() < 1e-3, "{}", (a.r_m - b.r_m).norm());
        // Not where the ship is on its own clock: that is 3 s of flight behind.
        assert!((a.r_m - state(&slow, id).r_m).norm() > 1_000.);
        let gap = (a.r_m - now[&1].body.r_m).norm();
        let own = (state(&slow, id).r_m - state(&slow, 1).r_m).norm();
        assert!((gap - own).abs() < 1e-6);
        // Two ships side by side stay turned the same way towards each other.
        let turn = |id: u64| slow.model.rigs[&id].orientation;
        let own = turn(1).angle_to(&turn(id));
        let gap = now[&1].orientation.angle_to(&now[&id].orientation);
        assert!((gap - own).abs() < 1e-7);
    }
    // From inside, a craft outside is as far away as the other way round.
    let inside = Region {
        now: slow.now,
        orbit: &slow.model.reference,
        universe_us: far.now,
        rate: 0.25,
        sky: false,
    };
    let outline = far.model.outline().unwrap();
    let out = inside.sees(&outline, far.now, 1., true, 200_000);
    let out = out.unwrap();
    let there = (out[&4].body.r_m - state(&slow, 1).r_m).norm();
    let back = (state(&far, 4).r_m - now[&1].body.r_m).norm();
    assert!((there - back).abs() < 1e-6, "{there} {back}");
}

/// A place on the orbit of the fixture, `north` of it. The orbit of a region is far from the
/// fight, as the sky's can be.
fn middle(p: &Physical, north: f64) -> Body {
    let mut o = p.reference.orbit;
    o.r_m += Vector::new(300., 400., north);
    o
}
/// Ships from `first` on, four in a row, pressed together by the outer two. In a wild fight
/// they meet at a speed that wrecks them.
fn row(p: &mut Physical, first: u64, middle: Body, wild: bool) {
    for id in first..first + 4 {
        let side = (id - first) as f64 - 1.5;
        let gap = if wild { 1.2 } else { 0.51 };
        let at = Vector::new(0.1 * side, gap * side, 0.02 * side);
        let speed = if wild { -8. } else { 0. };
        let v = &mut p.fleet.ships.get_mut(&id).unwrap().vehicle;
        let to = Vector::y() * (speed * side);
        v.set_motion(middle.r_m + at, middle.v_m_s + to).unwrap();
        if !wild && side.abs() > 1. {
            let power = Power {
                axis: Vector::y() * -side.signum(),
                throttle_ppm: 100_000,
            };
            assert!(v.set_manual(Some(power)).unwrap());
        }
    }
}
fn begun(p: Physical, contacts: u64) -> World {
    let mut world = Domain::new(E, 60, p).unwrap();
    for _ in 0..120 {
        if world.model.contacts >= contacts {
            return world;
        }
        world = run(world, 1);
    }
    panic!("nobody touched");
}
/// Four ships that touch, and one that coasts far away.
fn fight(wild: bool) -> World {
    let mut p = fixture(E, 5, 0, RIG, Access::SharedService).unwrap();
    let at = middle(&p, 1_200.);
    row(&mut p, 1, at, wild);
    begun(p, 3)
}
const ALL: [u64; 4] = [1, 2, 3, 4];
/// The same tick of the sky without them and of their new region with them.
fn leave(from: &World) -> (World, World) {
    let near = region(from, &ALL);
    from.may_depart(&ALL, false).unwrap();
    let (far, cargo) = step(from, &[depart(&ALL, false)]);
    near.may_arrive(&cargo[0]).unwrap();
    (step(&near, &[arrive(&cargo[0])]).0, far)
}
/// The farthest that a ship is from itself, and the largest difference in speed.
fn apart(a: &World, b: &World) -> (f64, f64) {
    let gap = |id: &u64| {
        let (a, b) = (state(a, *id), state(b, *id));
        ((a.r_m - b.r_m).norm(), (a.v_m_s - b.v_m_s).norm())
    };
    let gaps = ALL.iter().map(gap);
    gaps.fold((0., 0.), |m, g| (f64::max(m.0, g.0), f64::max(m.1, g.1)))
}

#[test]
fn a_fight_leaves_while_its_ships_touch() {
    for wild in [false, true] {
        let start = fight(wild);
        let (mut near, mut far) = leave(&start);
        let mut whole = run(start, 1);
        let gap = apart(&whole, &near);
        assert!(gap.0 < 1e-9 && gap.1 < 1e-9, "a jump, wild {wild}: {gap:?}");
        assert_eq!(far.model.active_count(), 0);
        let promoted = near.model.promotions;
        assert_eq!(promoted, 0, "the solver began anew");
        for tick in 0..120 {
            for id in ALL {
                assert_eq!(
                    stock(&whole, id),
                    stock(&near, id),
                    "tick {tick}, craft {id}"
                );
            }
            (whole, near, far) = (run(whole, 1), run(near, 1), run(far, 1));
        }
        assert_eq!(bytes(&state(&whole, 5)), bytes(&state(&far, 5)));
        // Only the rounding differs.
        let gap = apart(&whole, &near);
        assert!(gap.0 < 1e-7, "wild {wild}: {gap:?} after two seconds");
        let wrecks = near.model.rigs.values().filter(|r| r.failed).count();
        assert_eq!(wrecks > 0, wild);
    }
}

#[test]
fn a_contact_is_never_cut_and_never_goes_back() {
    let start = fight(false);
    for ids in [&[1][..], &[1, 2], &[2, 3, 4], &[1, 2, 3, 5]] {
        start.may_depart(ids, false).unwrap_err();
    }
    for ids in [&[5][..], &ALL, &[1, 2, 3, 4, 5]] {
        start.may_depart(ids, false).unwrap();
    }
    let (near, _) = leave(&start);
    near.may_depart(&ALL, true).unwrap_err();

    let mut broken = step(&start, &[depart(&ALL, false)]).1.remove(0);
    broken.truncate(broken.len() - 9);
    region(&start, &ALL).may_arrive(&broken).unwrap_err();
}

/// The server should give every contact a new region. If it doesn't, nobody gets stuck.
#[test]
fn a_contact_enters_a_region_with_another_one() {
    let mut p = fixture(E, 9, 0, RIG, Access::SharedService).unwrap();
    let (one, two) = (middle(&p, 1_200.), middle(&p, 1_500.));
    row(&mut p, 1, one, false);
    row(&mut p, 5, two, false);
    let start = begun(p, 6);
    let (near, far) = leave(&start);
    let late = [5, 6, 7, 8];
    far.may_depart(&late, false).unwrap();
    let (_, cargo) = step(&far, &[depart(&late, false)]);
    near.may_arrive(&cargo[0]).unwrap();
    let mut both = step(&near, &[arrive(&cargo[0])]).0;
    assert_eq!((near.model.promotions, both.model.promotions), (0, 4));
    let whole = run(far, 1);
    for id in late {
        let off = (state(&both, id).r_m - state(&whole, id).r_m).norm();
        assert!(off < 1e-3, "craft {id} jumped {off}");
    }
    let mut alone = run(near, 1);
    for tick in 0..120 {
        for id in ALL {
            assert_eq!(
                bytes(&state(&both, id)),
                bytes(&state(&alone, id)),
                "tick {tick}"
            );
            assert_eq!(bytes(&both.model.rigs[&id]), bytes(&alone.model.rigs[&id]));
        }
        (both, alone) = (run(both, 1), run(alone, 1));
    }
}

/// The origin of the sky can be on the other side of the planet, where positions round to
/// 2e-9 m and the ships move past it at hundreds of meters per second.
#[test]
fn a_fight_leaves_a_sky_whose_origin_is_far_away() {
    for wild in [false, true] {
        let mut p = fixture(E, 5, 0, RIG, Access::SharedService).unwrap();
        let (at, away) = (middle(&p, 1_200.), 1e7);
        p.reference.orbit.r_m = Vector::x() * -away;
        p.reference.orbit.v_m_s = Vector::y() * -(p.reference.mu / away).sqrt();
        row(&mut p, 1, at, wild);
        let start = begun(p, 3);
        let origin = start.model.reference.at(start.now).unwrap();
        assert!((state(&start, 1).r_m - origin.r_m).norm() > away);
        let (mut near, mut far) = leave(&start);
        assert_eq!(near.model.promotions, 0, "the solver began anew");
        let mut whole = run(start, 1);
        let gap = apart(&whole, &near);
        assert!(gap.0 < 2e-8 && gap.1 < 1e-6, "a jump, wild {wild}: {gap:?}");
        // Every tick compares the solver with the orbits and fails if they part.
        for _ in 0..300 {
            for id in ALL {
                assert_eq!(stock(&whole, id), stock(&near, id), "craft {id}");
            }
            (whole, near, far) = (run(whole, 1), run(near, 1), run(far, 1));
        }
        let gap = apart(&whole, &near);
        assert!(gap.0 < 1e-4, "wild {wild}: {gap:?} after five seconds");
    }
}

/// A region has only its first state and the cargo, and a server may end at any tick.
#[test]
fn the_history_of_a_fight_that_left_can_be_replayed_alone() {
    let start = fight(true);
    let first = bytes(&region(&start, &ALL));
    let cargo = step(&start, &[depart(&ALL, false)]).1;
    let read = |saved: &[u8]| bincode::deserialize::<World>(saved).unwrap();
    let enter = |w: World| step(&w, &[arrive(&cargo[0])]).0;
    let (mut one, mut two) = (enter(read(&first)), enter(read(&first)));
    for tick in 0..180 {
        assert!(bytes(&one) == bytes(&two), "tick {tick}");
        two = read(&bytes(&two));
        (one, two) = (run(one, 1), run(two, 1));
    }
}

/// The sky may be empty meanwhile. It goes on and takes them back.
#[test]
fn wrecks_return_as_they_lie_after_a_minute_lost() {
    for everybody in [false, true] {
        let mut start = fight(true);
        if everybody {
            start = step(&start, &[depart(&[5], false)]).0;
        }
        let (mut near, far) = leave(&start);
        assert_eq!(far.model.fleet.ships.is_empty(), everybody);
        let mut ticks = 0;
        // They may leave as soon as nobody touches.
        while near.may_depart(&ALL, true).is_err() {
            near = run(near, 1);
            ticks += 1;
            assert!(ticks < 1_200, "they never part");
        }
        let far = run(far, ticks + 3_600);
        let cargo = step(&near, &[depart(&ALL, true)]).1;
        far.may_arrive(&cargo[0]).unwrap();
        let joined = step(&far, &[arrive(&cargo[0])]).0;
        let way = Way::along(&near.model.reference, near.now, far.now).unwrap();
        let (left, entered) = (near.now, far.now);
        let after = run(near, 1);
        // A tick lasts 16,666 or 16,667 us, and not the same in both worlds.
        let longer = ((joined.now - entered) - (after.now - left)) as f64 / 1e6;
        for id in ALL {
            assert_eq!(stock(&joined, id), stock(&after, id), "craft {id}");
            let (a, b) = (state(&after, id), state(&after, 1));
            let was = way.turn() * (a.r_m - b.r_m + (a.v_m_s - b.v_m_s) * longer);
            let is = state(&joined, id).r_m - state(&joined, 1).r_m;
            let off = (was - is).norm();
            assert!(off < 1e-6, "craft {id}: {off}");
            let failed = |w: &World| w.model.rigs[&id].failed;
            assert_eq!(failed(&joined), failed(&after));
        }
        run(joined, 60).validate().unwrap();
    }
}

/// The server should let them in at the tick they left. If it can't, they still enter.
#[test]
fn a_fight_that_enters_late_begins_a_new_solver_and_does_not_jump() {
    let start = fight(false);
    let near = run(region(&start, &ALL), 3);
    let cargo = step(&start, &[depart(&ALL, false)]).1;
    let way = Way::along(&near.model.reference, start.now, near.now).unwrap();
    let late = step(&near, &[arrive(&cargo[0])]).0;
    assert_eq!(late.model.promotions, 4);
    let dt = (late.now - near.now) as f64 / 1e6;
    for id in ALL {
        let was = way.body(&state(&start, id));
        let free = was.r_m + was.v_m_s * dt;
        assert!(
            (state(&late, id).r_m - free).norm() < 1e-3,
            "craft {id} jumped"
        );
    }
}

/// The speed shown is that of the place shown. Otherwise every prediction would be wrong.
#[test]
fn a_craft_in_another_region_moves_as_fast_as_it_is_said_to() {
    use gravity_coupling::Region;
    const RATE: f64 = 0.25;
    let start = run(sky(), 30);
    let near = region(&start, &[1, 2, 3]);
    let (far, cargo) = step(&start, &[depart(&[1, 2, 3], false)]);
    let near = step(&near, &[arrive(&cargo[0])]).0;
    // One tick of the region takes four of the sky.
    let near = [run(near.clone(), 60), run(near, 61)];
    let far = [run(far.clone(), 240), run(far, 244)];
    let seconds = |w: &[World; 2]| (w[1].now - w[0].now) as f64 / 1e6;
    let view = |n: usize| {
        let universe_us = far[n].now;
        let sky = Region {
            now: far[n].now,
            orbit: &far[n].model.reference,
            universe_us,
            rate: 1.,
            sky: true,
        };
        let slow = Region {
            now: near[n].now,
            orbit: &near[n].model.reference,
            universe_us,
            rate: RATE,
            sky: false,
        };
        let [inside, outside] = [&near[n], &far[n]].map(|w| w.model.outline().unwrap());
        let from_sky = sky.sees(&inside, universe_us, RATE, false, 200_000);
        let from_slow = slow.sees(&outside, universe_us, 1., true, 200_000);
        (from_sky.unwrap(), from_slow.unwrap())
    };
    let (before, after) = (view(0), view(1));
    let check = |craft: &Outside, later: &Outside, dt: f64| {
        let (a, b) = (craft.body, later.body);
        let moved = (b.r_m - a.r_m) / dt;
        let said = (a.v_m_s + b.v_m_s) * 0.5;
        assert!((moved - said).norm() < 0.02, "{}", (moved - said).norm());
        // It also turns as fast as it is said to, up to the order of two small turns.
        let turned = (later.orientation * craft.orientation.inverse()).scaled_axis() / dt;
        let miss = (turned - (craft.spin + later.spin) * 0.5).norm();
        assert!(miss < 1e-5 && craft.spin.norm() > 1e-3, "{miss}");
        assert!(craft.radius_m > 0.);
    };
    for id in 1..=3 {
        check(&before.0[&id], &after.0[&id], seconds(&far));
    }
    for (id, craft) in &before.1 {
        check(craft, &after.1[id], seconds(&near));
    }
}

/// Nobody computes a craft during its passage, which can take long. It stands still beside
/// the region that carries it, as before it left and after it entered.
#[test]
fn a_craft_makes_no_step_between_two_regions() {
    use gravity_coupling::{Outline, Region};
    let mut start = run(sky(), 30);
    let ship = start.model.fleet.ships.get_mut(&1).unwrap();
    let fast = ship.vehicle.state().unwrap();
    let v_m_s = fast.v_m_s + Vector::z() * 100.;
    ship.vehicle.set_motion(fast.r_m, v_m_s).unwrap();
    let near = region(&start, &[1, 2, 3]);
    let (far, cargo) = step(&start, &[depart(&[1, 2, 3], false)]);
    // Beside the middle of the region, seen from the sky.
    let place = |from: &Outline, at: i64, rate: f64, sky: bool, now: i64| {
        let view = Region {
            now,
            orbit: &far.model.reference,
            universe_us: now,
            rate: 1.,
            sky: true,
        };
        let craft = view.sees(from, at, rate, sky, 200_000).unwrap()[&1].clone();
        let way = Way::along(&near.model.reference, now, start.now).unwrap();
        way.body(&craft.body)
    };
    let last = start.model.outline().unwrap();
    let left = place(&last, start.now, 1., true, start.now);
    assert!((left.v_m_s - near.model.reference.at(start.now).unwrap().v_m_s).norm() > 50.);
    let same = |b: Body| {
        let off = (b.r_m - left.r_m).norm();
        assert!(off < 1e-3, "a step of {off} m");
    };
    let out = last.guided(&near.model.outline().unwrap());
    let moves = |from: &Outline, at: i64, now: i64| {
        let [a, b] = [now, now + 16_667].map(|t| place(from, at, 0., false, t));
        same(a);
        same(b);
    };
    for wait in [0, 50_000, 3_000_000] {
        moves(&out, start.now, start.now + wait);
    }
    // It goes on from there when it enters, and only its own time counts.
    let entered = start.now + 90_000;
    let inside = step(&near, &[arrive(&cargo[0])]).0;
    let first = inside.model.outline().unwrap();
    let mut first = place(&first, entered, 0.5, false, entered);
    let own_s = (inside.now - near.now) as f64 / 1e6;
    first.r_m -= (left.v_m_s - near.model.reference.at(start.now).unwrap().v_m_s) * own_s;
    same(first);
    // On the way back the region it left still carries it.
    let back = run(step(&near, &[arrive(&cargo[0])]).0, 60);
    let view = back.model.outline().unwrap();
    let before = place(&view, entered, 0.5, false, entered);
    for wait in [0, 90_000] {
        let after = place(&view, entered, 0., false, entered + wait);
        assert!((after.r_m - before.r_m).norm() < 1e-3);
    }
}
