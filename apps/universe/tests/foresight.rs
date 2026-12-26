//! A client that predicts must show what the server would have sent, within what can be
//! seen, for far fewer bytes, and must learn nothing from when a section arrives.
#![cfg(feature = "physical")]
use gravity_authority::{Domain, Model};
use gravity_coupling::Physical;
use gravity_fleet::{Access, Ship};
use gravity_flight::{Burn, Plan, Power, Vector};
use gravity_transport::{
    Adapter, Sections, Seen as Region,
    foresight::{Foresight, Forward, Held, Kept},
    replication::{Publisher, Replica},
    wire,
};
use gravity_universe::{
    EPOCH, FEATURE, Orbital, build_world, flight::v1::Vec3, orbit::v1 as api, physical::Combined,
};
use proptest::prelude::*;
use prost::Message;

const ROOM: usize = 1 << 20;
fn point(v: &Option<Vec3>) -> Vector {
    let v = v.as_ref().unwrap();
    Vector::new(v.x.unwrap(), v.y.unwrap(), v.z.unwrap())
}
fn own(s: &Sections) -> api::OwnShip {
    api::OwnShip::decode(&s["ship"].data[..]).unwrap()
}
/// Between two orientations of a contact, in radians.
fn angle(a: &[i32], b: &[i32]) -> f64 {
    let unit = |q: &[i32]| {
        let q: [f64; 4] = std::array::from_fn(|i| f64::from(q[i]));
        let size = q.iter().map(|n| n * n).sum::<f64>().sqrt();
        q.map(|n| n / size)
    };
    let (a, b) = (unit(a), unit(b));
    // From the distance of the two, because the cosine of a small angle says little.
    let apart = |sign: f64| {
        let parts = a.iter().zip(&b).map(|(a, b)| (a - sign * b).powi(2));
        parts.sum::<f64>().sqrt()
    };
    4. * (apart(1.).min(apart(-1.)) / 2.).asin()
}
/// Compare a client's view with the server's, with limits written out here and not taken
/// from the code under test.
fn check(shown: &Sections, truth: &Sections) {
    assert!(shown.keys().eq(truth.keys()));
    let (a, b) = (own(shown), own(truth));
    let eye = point(&b.position_m);
    assert!((point(&a.position_m) - eye).norm() <= 0.0011);
    assert!((point(&a.velocity_m_s) - point(&b.velocity_m_s)).norm() <= 0.011);
    let exact = |s: &api::OwnShip| {
        let state = (s.owner_epoch, s.config, s.fuel_mg, s.spent_mg, s.feed_open);
        let plan = (s.burning, s.planned, s.trajectory_revision, s.contact_limit);
        (
            state,
            plan,
            s.observed_us,
            s.valid_until_us,
            s.manual_deadline_us,
        )
    };
    assert_eq!(exact(&a), exact(&b));
    for (key, new) in truth.iter().filter(|(k, _)| k.starts_with("contact.")) {
        let read = |p: &wire::Payload| api::Measurement::decode(&p.data[..]).unwrap();
        let (a, b) = (read(&shown[key]), read(new));
        let far = (point(&b.position_m) - eye).norm().max(2.);
        let error = (point(&a.position_m) - point(&b.position_m)).norm();
        assert!(error <= far * 0.00051, "{key}: {error} m at {far} m");
        assert_eq!(
            (a.observed_us, a.valid_until_us),
            (b.observed_us, b.valid_until_us)
        );
        assert_eq!(a.orientation_e6.len(), b.orientation_e6.len());
        if !b.orientation_e6.is_empty() {
            let edge = angle(&a.orientation_e6, &b.orientation_e6) * f64::from(b.radius_m);
            assert!(edge <= far * 0.00051, "{key}: {edge} m at {far} m");
        }
    }
    if let Some(new) = truth.get("systems") {
        let read = |p: &wire::Payload| api::Engineering::decode(&p.data[..]).unwrap();
        let (a, b) = (read(&shown["systems"]), read(new));
        let heat = a.skin_k.iter().zip(&b.skin_k).map(|(a, b)| (a - b).abs());
        assert!(heat.fold(0., f64::max) <= 0.51);
        let q = |e: &api::Engineering| e.orientation_xyzw.clone();
        let same: f64 = q(&a).iter().zip(q(&b)).map(|(a, b)| a * b).sum();
        assert!(2. * same.abs().min(1.).acos() <= 0.0011);
        assert_eq!((a.failed, a.constrained), (b.failed, b.constrained));
    }
}
#[derive(Default)]
struct Seen {
    bytes: usize,
    before: usize,
    stream: Vec<u8>,
    sent: usize,
}
/// Run `seconds` of a world for one pilot, with `act` before each tick.
fn watch<A: Adapter>(
    app: &A,
    mut w: Domain<A::Simulation>,
    actor: u32,
    seconds: u64,
    mut act: impl FnMut(u64, &mut Domain<A::Simulation>),
) -> Seen
where
    A::Simulation: Model,
{
    let (mut p, mut r) = (Forward::default(), Replica::foreseeing(0, app.foresight()));
    let (mut old, mut older) = (Publisher::default(), Replica::default());
    let mut seen = Seen::default();
    for tick in 0..seconds * 60 {
        act(tick, &mut w);
        w = w.propose(&[]).unwrap().0;
        if tick % 3 != 2 {
            continue;
        }
        let truth = app.survey(&w, actor).unwrap();
        let frame = wire::Frame {
            tick: w.tick,
            at_us: w.now,
            ..Default::default()
        };
        let (list, _) = p
            .prepare(frame.clone(), truth.clone(), app.foresight(), ROOM)
            .unwrap();
        for f in list {
            seen.bytes += f.encoded_len();
            seen.sent += f.changed.len();
            seen.stream.extend(f.encode_to_vec());
            r.receive(f).unwrap();
        }
        check(&r.visible, &truth);
        for f in old.prepare(frame, app.project(&w, actor).unwrap()).unwrap() {
            seen.before += f.encoded_len();
            if let Some(d) = older.receive(f).unwrap() {
                old.ack(&d.ack);
            }
        }
    }
    seen
}
fn burn(id: &str, start_us: i64, duration_us: i64) -> Plan {
    Plan {
        id: id.into(),
        legs: [Burn {
            id: "one".into(),
            start_us,
            duration_us,
            reserve_mg: 0,
            power: push(0.3),
        }]
        .into(),
    }
}
fn push(turn: f64) -> Power {
    Power {
        axis: Vector::new(turn.cos(), turn.sin(), 0.),
        throttle_ppm: 1_000_000,
    }
}

#[test]
fn a_quiet_crowd_costs_almost_nothing() {
    let crowd = Combined::Physical.model(32, Access::SharedService).unwrap();
    let seen = watch(&Combined::Physical, crowd, 3, 6, |_, _| ());
    // The first view is a third of it, so a longer run gains more.
    assert!(
        seen.bytes * 15 < seen.before,
        "{} of {}",
        seen.bytes,
        seen.before
    );
}
/// Ships within `spread` metres of pilot 1 that turn at about `spin` rad/s.
fn tumbling(count: u32, spread: f64, spin: f64) -> Domain<Physical> {
    let mut w = Combined::Physical.model(count, Access::Isolated).unwrap();
    let base = w.model;
    let origin = base.reference.orbit;
    let (mut fleet, mut rigs) = (base.fleet, base.rigs);
    for (&id, ship) in fleet.ships.iter_mut() {
        let turn = id as f64 * 2.4;
        let away = Vector::new(turn.cos(), turn.sin(), 0.3) * (spread * (id - 1) as f64);
        let at = origin.r_m + away / f64::from(count);
        ship.vehicle.set_motion(at, origin.v_m_s).unwrap();
        let rig = rigs.get_mut(&id).unwrap();
        rig.hold = false;
        rig.spin = Vector::new(turn.sin(), 0.4, turn.cos()) * spin;
    }
    w.model = Physical::new(fleet, base.reference, base.definitions, rigs).unwrap();
    w
}
#[test]
fn turning_ships_are_foreseen() {
    let still = watch(
        &Combined::Physical,
        tumbling(32, 1_000., 0.),
        1,
        6,
        |_, _| (),
    );
    let seen = watch(
        &Combined::Physical,
        tumbling(32, 1_000., 0.5),
        1,
        6,
        |_, _| (),
    );
    println!("{} bytes at rest, {} turning", still.bytes, seen.bytes);
    // Each contact is told once, with a few more for those that are close by.
    assert!(seen.sent < still.sent + 32, "{} {}", seen.sent, still.sent);
    // A turn that changes is told again.
    let pushed = watch(
        &Combined::Physical,
        tumbling(32, 1_000., 0.5),
        1,
        6,
        |t, w| {
            if t == 90 {
                w.model.rigs.get_mut(&2).unwrap().spin = Vector::x();
            }
        },
    );
    assert!((1..4).contains(&(pushed.sent - seen.sent)));
}
/// The first split of a crowd must not cost anyone the view of the others.
#[test]
fn ships_in_another_region_are_seen_turned() {
    let app = Combined::Physical;
    let whole = tumbling(6, 200., 0.5).propose(&[]).unwrap().0;
    let gone = [2, 3, 5];
    let mut near = whole.clone();
    near.model = whole.model.region(whole.now, &gone).unwrap();
    let mut sky = whole.clone();
    let (cargo, _) = sky.model.depart(&gone, false).unwrap();
    near.model.admit(&cargo, whole.now, near.now).unwrap();
    fn seen<T>(state: &T, now: i64, sky: bool) -> Region<'_, T> {
        Region {
            state,
            universe_us: now,
            rate: 1.,
            sky,
            ahead_us: 200_000,
            only: None,
        }
    }
    let outlines = [&near, &sky].map(|w| app.outline(w).unwrap());
    let contacts = |s: &Sections| {
        s.iter()
            .filter(|(k, _)| k.starts_with("contact."))
            .map(|(k, p)| (k.clone(), api::Measurement::decode(&p.data[..]).unwrap()))
            .collect::<std::collections::BTreeMap<_, _>>()
    };
    let now = whole.now;
    // Pilot 1 stayed and pilot 2 left. Each sees all five others.
    for actor in [1, 2] {
        for ahead in [true, false] {
            let (own, other) = match actor {
                1 => (seen(&sky, now, true), seen(&outlines[0], now, false)),
                _ => (seen(&near, now, false), seen(&outlines[1], now, true)),
            };
            let view = contacts(&app.look(own, &[other], actor, ahead).unwrap());
            let truth = contacts(&app.survey(&whole, actor).unwrap());
            assert!(view.len() == 5 && view.keys().eq(truth.keys()));
            for (key, m) in &view {
                let old = &truth[key];
                assert!(angle(&m.orientation_e6, &old.orientation_e6) < 1e-5);
                assert!(m.radius_m == old.radius_m && m.radius_m > 0.);
                let spin = m.spin_e5.iter().zip(&old.spin_e5);
                assert!(spin.map(|(a, b)| (a - b).abs()).all(|e| e <= 1));
            }
        }
    }
}
#[test]
fn a_client_from_before_orientations_sees_the_same_motion() {
    let app = Combined::Physical;
    let rules = app.foresight();
    let mut w = tumbling(8, 200., 0.5);
    let (mut p, mut old) = (Forward::default(), Replica::foreseeing(0, rules));
    // Its decoder drops the fields that it does not know.
    let forget = |s: &mut wire::Payload| {
        let mut m = api::Measurement::decode(&s.data[..]).unwrap();
        assert!(!m.orientation_e6.is_empty() && m.radius_m > 0.);
        m.orientation_e6.clear();
        m.spin_e5.clear();
        m.radius_m = 0.;
        s.data = m.encode_to_vec();
    };
    for _ in 0..60 {
        w = w.propose(&[]).unwrap().0;
        let mut truth = app.survey(&w, 1).unwrap();
        let frame = wire::Frame {
            tick: w.tick,
            at_us: w.now,
            ..Default::default()
        };
        for mut f in p.prepare(frame, truth.clone(), rules, ROOM).unwrap().0 {
            for s in f
                .changed
                .iter_mut()
                .filter(|s| s.key.starts_with("contact."))
            {
                forget(s.value.as_mut().unwrap());
            }
            old.receive(f).unwrap();
        }
        for (_, s) in truth.iter_mut().filter(|(k, _)| k.starts_with("contact.")) {
            forget(s);
        }
        check(&old.visible, &truth);
    }
}
#[test]
fn planned_and_cancelled_burns_are_foreseen_and_steering_is_followed() {
    let world = build_world(4, Access::SharedService).unwrap();
    let mut sent = vec![];
    for actor in [1, 2] {
        let seen = watch(&Orbital, world.clone(), actor, 6, |tick, w| {
            let now = w.now;
            // Ship 1 plans a burn, and cancels a second one before it starts.
            let first = &mut w.model.ships.get_mut(&1).unwrap().vehicle;
            match tick {
                30 => first.arm(burn("a", now + 500_000, 1_000_000), now).unwrap(),
                150 => first.arm(burn("b", now + 900_000, 1_000_000), now).unwrap(),
                170 => _ = first.cancel(Some("b"), "CANCELLED", &mut vec![]).unwrap(),
                // Then it is flown by hand, in a new direction each half second.
                200..=290 if tick % 30 == 20 => {
                    assert!(first.set_manual(Some(push(tick as f64))).unwrap())
                }
                300 => assert!(first.set_manual(None).unwrap()),
                _ => (),
            }
        });
        sent.push(seen.sent);
    }
    // Its own pilot is sent each change and not each frame. A watcher 8 m away can only
    // extrapolate the orbit, so it needs more, but not all 120 frames of 4 sections.
    assert!(sent[0] < 40 && sent[1] < 200, "{sent:?}");
}
#[test]
fn a_ship_that_is_not_seen_changes_no_byte() {
    let world = |hidden: bool| {
        let mut w = build_world(6, Access::SharedService).unwrap();
        let near = w.model.ships[&1].vehicle.state().unwrap();
        let quiet: &mut Ship = w.model.ships.get_mut(&5).unwrap();
        let at = near.r_m + Vector::x() * 300.;
        quiet.vehicle.set_motion(at, near.v_m_s).unwrap();
        quiet.beacon_w = if hidden { 0. } else { 2_000. };
        w
    };
    let run = |hidden: bool, burns: bool| {
        watch(&Orbital, world(hidden), 1, 4, |tick, w| {
            if burns && tick % 40 == 10 {
                let ship = &mut w.model.ships.get_mut(&5).unwrap().vehicle;
                assert!(ship.set_manual(Some(push(tick as f64))).unwrap());
            }
        })
        .stream
    };
    assert_eq!(run(true, false), run(true, true));
    // The comparison can fail: the same burns of a visible ship do change the stream.
    assert_ne!(run(false, false), run(false, true));
}
#[test]
fn a_pilot_who_predicts_sees_more_than_ten_contacts() {
    let w = Combined::Physical.model(24, Access::SharedService).unwrap();
    let app = Combined::Physical;
    let count = |s: Sections| s.keys().filter(|k| k.starts_with("contact.")).count();
    assert_eq!(count(app.project(&w, 1).unwrap()), 10);
    assert_eq!(count(app.survey(&w, 1).unwrap()), 23);
}
#[test]
fn a_broken_or_strange_section_stays_as_it_is() {
    let rules = &gravity_foresight::Orbit;
    let w = build_world(3, Access::SharedService).unwrap();
    let good = Orbital.project(&w, 1).unwrap();
    let mut runner = proptest::test_runner::TestRunner::deterministic();
    let input = (
        any::<proptest::sample::Index>(),
        any::<u8>(),
        any::<i64>(),
        0usize..3,
    );
    runner
        .run(&input, |(place, byte, later, which)| {
            let keep = |(k, v): (&String, &wire::Payload)| {
                let (at_us, value) = (w.now, v.clone());
                (k.clone(), Kept { at_us, value })
            };
            let mut held: Held = good.iter().map(keep).collect();
            let key = good.keys().nth(which % good.len()).unwrap();
            let data = &mut held.get_mut(key).unwrap().value.data;
            let i = place.index(data.len());
            data[i] = byte;
            // Any change, at any time, gives a view with the same keys.
            for now in [w.now, w.now + 50_000, later] {
                let shown = rules.foresee(&held, now);
                prop_assert!(shown.keys().eq(held.keys()));
                for (k, new) in &good {
                    let error = rules.error(k, shown.get(k), new, &good);
                    prop_assert!(error >= 0. || error.is_nan());
                }
            }
            Ok(())
        })
        .unwrap();
    // A feature that these rules do not know is sent whenever it changes.
    let other = |n| wire::Payload {
        feature: "other.v1".into(),
        data: vec![n],
    };
    assert_eq!(rules.error("x", Some(&other(1)), &other(1), &good), 0.);
    assert!(rules.error("x", Some(&other(1)), &other(2), &good) > 1.);
    assert!(good["ship"].feature == FEATURE && w.now == EPOCH);
}
