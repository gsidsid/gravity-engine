//! A command that cannot raise a full change counter must leave the craft and the records alone.
use gravity_dynamics::Body;
use gravity_flight::*;

const T: i64 = 9_007_199_254_740_993;
const S: i64 = 1_000_000;
const NORMAL: u64 = 1_000;
/// Room that leaves a counter at its normal value.
const FAR: u64 = u64::MAX - NORMAL;

fn power() -> Power {
    Power {
        axis: Vector::y(),
        throttle_ppm: 1_000_000,
    }
}
fn leg(id: &str, start_us: i64, duration_us: i64) -> Burn {
    Burn {
        id: id.into(),
        start_us: T + start_us,
        duration_us,
        reserve_mg: 0,
        power: power(),
    }
}
fn plan(id: &str, legs: Vec<Burn>) -> Plan {
    Plan {
        id: id.into(),
        legs: legs.into(),
    }
}
/// Burns 2 mg every microsecond.
fn craft(fuel_mg: u64) -> Vehicle {
    let body = Body {
        r_m: Vector::x() * 200_000.,
        v_m_s: Vector::y() * 500_000f64.sqrt(),
        mass_kg: 1000.,
    };
    let engine = Engine {
        id: "drive".into(),
        flow_mg_s: 2_000_000,
        exhaust_m_s: 3000.,
        capacity_mg: 45_000_000,
    };
    Vehicle::new("primary", 1e11, T, body, engine, fuel_mg).unwrap()
}
/// Every kind of control the craft can be under, with a boundary 500 µs away where there is one.
fn cases() -> Vec<(&'static str, Vehicle)> {
    let mut coasting = craft(10_000_000);
    coasting.advance(T + S, &mut vec![]).unwrap();

    let mut ending = craft(10_000_000);
    let legs = vec![leg("a", S, S + 500), leg("b", 2 * S + 500, S)];
    ending.arm(plan("p", legs), T).unwrap();
    ending.advance(T + 2 * S, &mut vec![]).unwrap();

    let mut emptying = craft(2_001_000);
    emptying
        .arm(plan("p", vec![leg("a", S, S + 9)]), T)
        .unwrap();
    emptying.advance(T + S + 999_500, &mut vec![]).unwrap();
    emptying.post_fuel(-1_000, &mut vec![]).unwrap();

    let mut queued = craft(10_000_000);
    queued
        .arm(plan("p", vec![leg("a", S + 500, S)]), T)
        .unwrap();
    queued.advance(T + S, &mut vec![]).unwrap();

    let mut due = queued.clone();
    due.arrive(T + S + 500, &mut vec![]).unwrap();

    let mut skipping = craft(1_000);
    skipping
        .arm(plan("p", vec![leg("a", S + 500, S)]), T)
        .unwrap();
    skipping.advance(T + S, &mut vec![]).unwrap();

    let mut manual = craft(2_001_000);
    manual.set_manual(Some(power())).unwrap();
    manual.advance(T + S, &mut vec![]).unwrap();

    let mut shut = coasting.clone();
    shut.set_feed(false, &mut vec![]).unwrap();

    vec![
        ("coasting", coasting),
        ("burn that ends", ending),
        ("burn that runs dry", emptying),
        ("burn queued", queued),
        ("burn due now", due),
        ("burn to be skipped", skipping),
        ("manual that runs dry", manual),
        ("valve shut", shut),
    ]
}

type Command = fn(&mut Vehicle, &mut Vec<Record>) -> Result<(), String>;
fn commands() -> Vec<(&'static str, Command)> {
    vec![
        ("arm", |v, _| {
            let start = v.now() - T + 5 * S;
            v.arm(plan("q", vec![leg("z", start, S)]), v.now())
                .map_err(str::to_string)
        }),
        ("cancel", |v, r| v.cancel(None, "ABORT", r).map(|_| ())),
        ("arrive", |v, r| v.arrive(v.next_boundary(v.now() + 500), r)),
        ("arrive_solved", |v, r| {
            let at = v.next_boundary(v.now() + 500);
            let mut body = v.state()?;
            body.mass_kg = v.delivery(at)?.end_kg;
            v.arrive_solved(at, body, r)
        }),
        ("start_due", |v, r| v.start_due(r)),
        ("advance", |v, r| v.advance(v.now() + 500, r)),
        ("advance far", |v, r| v.advance(v.now() + 3 * S, r)),
        ("manual on", |v, _| {
            let mut p = power();
            p.throttle_ppm = 500_000;
            v.set_manual(Some(p)).map(|_| ())
        }),
        ("manual off", |v, _| v.set_manual(None).map(|_| ())),
        ("valve open", |v, r| v.set_feed(true, r)),
        ("valve shut", |v, r| v.set_feed(false, r)),
        ("add fuel", |v, r| v.post_fuel(5, r)),
        ("take all fuel", |v, r| {
            v.post_fuel(-(v.fuel_mg() as i64), r)
        }),
        ("shed_dry", |v, _| v.shed_dry(1.)),
        ("post_cargo", |v, _| v.post_cargo(7, Vector::x())),
        ("reframe_coast", |v, _| {
            let body = v.state()?;
            v.reframe_coast(v.now(), "other", 2e11, body.r_m, body.v_m_s)
        }),
        ("set_motion", |v, _| {
            let body = v.state()?;
            v.set_motion(body.r_m, body.v_m_s * 1.01)
        }),
    ]
}

fn bytes(v: &Vehicle) -> Vec<u8> {
    bincode::serialize(v).unwrap()
}
fn earlier() -> Vec<Record> {
    vec![Record {
        at_us: T,
        plan: "old".into(),
        burn: "old".into(),
        state: "FINISHED".into(),
        reason: String::new(),
        spent_mg: 3,
        revision: 2,
    }]
}

/// Each command runs once with room in both counters. That run says how far it raises them, so it
/// says whether the same command fits below a limit, and what it must do if it does.
#[test]
fn a_command_that_does_not_fit_changes_nothing() {
    let (mut refused, mut accepted) = (vec![], 0);
    for (case, start) in cases() {
        for (name, command) in commands() {
            let mut plain = start.clone();
            (plain.revision, plain.config) = (NORMAL, NORMAL);
            let mut plain_records = earlier();
            let normal = command(&mut plain, &mut plain_records);
            let raised = (plain.revision - NORMAL, plain.config - NORMAL);

            for room in [
                (0, FAR),
                (1, FAR),
                (2, FAR),
                (3, FAR),
                (FAR, 0),
                (FAR, 1),
                (0, 0),
            ] {
                let context = format!("{name}, {case}, room for {room:?}");
                let mut v = start.clone();
                (v.revision, v.config) = (u64::MAX - room.0, u64::MAX - room.1);
                let mut records = earlier();
                let before = bytes(&v);
                let result = command(&mut v, &mut records);
                if result.is_err() {
                    assert!(bytes(&v) == before, "{context}: the craft changed");
                    assert_eq!(records, earlier(), "{context}");
                }
                if normal.is_err() {
                    assert!(result.is_err(), "{context}");
                    continue;
                }
                let fits = raised.0 <= room.0 && raised.1 <= room.1;
                assert_eq!(result.is_ok(), fits, "{context}: {result:?}");
                if !fits {
                    assert!(result.unwrap_err().contains("exhausted"), "{context}");
                    if room == (0, FAR) || room == (FAR, 0) {
                        refused.push(format!("{name}/{case}"));
                    }
                    continue;
                }
                accepted += 1;
                let offset = u64::MAX - room.0 - NORMAL;
                v.revision -= offset;
                v.config -= u64::MAX - room.1 - NORMAL;
                records[1..].iter_mut().for_each(|r| r.revision -= offset);
                assert!(bytes(&v) == bytes(&plain), "{context}: a different result");
                assert_eq!(records, plain_records, "{context}");
            }
        }
    }
    println!("refused {}, accepted {accepted}", refused.len());
    for expected in [
        "cancel/burn that ends",
        "arrive/burn that ends",
        "arrive_solved/burn that ends",
        "advance/burn that ends",
        "arrive/burn that runs dry",
        "arrive/manual that runs dry",
        "arrive_solved/manual that runs dry",
        "start_due/burn due now",
        "advance/burn queued",
        "manual on/coasting",
        "manual off/manual that runs dry",
        "valve open/valve shut",
        "valve shut/burn that ends",
        "add fuel/coasting",
        "take all fuel/coasting",
        "shed_dry/coasting",
        "post_cargo/coasting",
        "reframe_coast/coasting",
        "set_motion/coasting",
    ] {
        assert!(refused.iter().any(|r| r == expected), "{expected}");
    }
}

/// A long advance gives back the boundaries it had passed. With room again, the same call flies
/// the same flight as a craft that was never refused.
#[test]
fn a_refused_advance_is_undone_as_a_whole() {
    let mut start = craft(10_000_000);
    let legs = (0..4)
        .map(|i| leg(&format!("b{i}"), (2 * i + 1) * S, S / 2))
        .collect();
    start.arm(plan("p", legs), T).unwrap();
    start.advance(T + S / 3, &mut vec![]).unwrap();

    let mut free = start.clone();
    let mut free_records = earlier();
    free.advance(T + 9 * S, &mut free_records).unwrap();
    assert_eq!(free_records.len(), 1 + 8);

    // Four ignitions and four ends need eight changes.
    for room in 0..=8 {
        let mut v = start.clone();
        v.revision = u64::MAX - room;
        let before = bytes(&v);
        let mut records = earlier();
        let result = v.advance(T + 9 * S, &mut records);
        assert_eq!(result.is_ok(), room == 8, "{room}");
        if room == 8 {
            assert_eq!(v.revision, u64::MAX);
            continue;
        }
        assert!(bytes(&v) == before, "{room}: the craft changed");
        assert_eq!(records, earlier(), "{room}");
        v.revision = start.revision;
        v.advance(T + 9 * S, &mut records).unwrap();
        assert!(bytes(&v) == bytes(&free), "{room}: a different flight");
        assert_eq!(records, free_records);
    }
}

/// The longest queue still fits inside the margin in which a call can be undone.
#[test]
fn a_full_queue_is_undone_from_its_first_leg() {
    let mut start = craft(10_000_000);
    for p in 0..4 {
        let legs = (0..16)
            .map(|i| leg(&format!("b{i}"), (p * 16 + i + 1) * 1_000, 1_000))
            .collect();
        start.arm(plan(&format!("p{p}"), legs), T).unwrap();
    }
    for (room, fits) in [(127, false), (128, true)] {
        let mut v = start.clone();
        v.revision = u64::MAX - room;
        let before = bytes(&v);
        let mut records = vec![];
        assert_eq!(v.advance(T + S, &mut records).is_ok(), fits);
        assert_eq!(records.len(), if fits { 128 } else { 0 });
        assert_eq!(bytes(&v) == before, !fits);
    }
}
