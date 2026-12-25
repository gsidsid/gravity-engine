//! What a private forecast is worth after its last observation. One pilot tracks
//! another craft, which then burns on a plan the observer was never shown.
//! Measured results and their limits are in docs/forecast-horizons.md.
#![cfg(feature = "flight")]
use gravity_authority::*;
use gravity_fleet::*;
use gravity_flight::{Burn, Plan, Power, Vector};
use gravity_forecast::{Cache, Limits, Source, Stage, Trace, flight::*};
use gravity_runtime::Id;
use serde_json::json;

const E: i64 = 9_007_199_254_740_993;
const S: i64 = 1_000_000;
const HZ: u32 = 60;
const OBSERVER: Actor = 1;
const PEER: Actor = 2;
const HIDDEN: Actor = 3;
/// The hidden burn occupies [4 s, 12 s). Cuts fall before, during and after it.
const BURN_US: (i64, i64) = (4 * S, 8 * S);
const NOW_US: i64 = 14 * S;
const AGES_US: [i64; 3] = [13 * S, 6 * S, 0];
const HORIZONS_US: [i64; 8] = [0, S / 4, S / 2, S, 10 * S, 60 * S, 300 * S, 600 * S];

type World = Domain<Fleet>;

fn plan(id: &str, start_us: i64, duration_us: i64) -> Plan {
    Plan {
        id: id.into(),
        legs: [Burn {
            id: "push".into(),
            start_us,
            duration_us,
            reserve_mg: 0,
            power: Power {
                axis: Vector::y(),
                throttle_ppm: 1_000_000,
            },
        }]
        .into(),
    }
}
/// Both worlds admit the same claim. Only one admits the hidden plan.
fn world(burns: bool) -> World {
    let request = |id: &str, op| {
        Input::Command(Request {
            session: Session {
                actor: HIDDEN,
                id: "s3".into(),
            },
            rtt_us: 50_000,
            issue: "l3".into(),
            order: Order {
                id: id.into(),
                slot: flight_slot(HIDDEN.into()),
                epoch: 1,
                config: 1,
                lease: "l3".into(),
                expires_us: E + 20 * S,
                op,
            },
        })
    };
    let mut orders = vec![request("claim", Op::Claim)];
    if burns {
        orders.push(request(
            "arm",
            Op::Invoke(Action::Arm {
                frame: "primary".into(),
                engine: "main".into(),
                plan: plan("undisclosed", E + BURN_US.0, BURN_US.1),
            }),
        ));
    }
    let fleet = formation(E, 3, Access::Isolated).unwrap();
    let (next, effects) = Domain::new(E, HZ, fleet).unwrap().propose(&orders).unwrap();
    assert_eq!(effects.receipts.len(), orders.len());
    if burns {
        assert_eq!(effects.receipts[1].outcome, "SCHEDULED");
    }
    next
}
fn advance(mut world: World, dt_us: i64) -> World {
    while world.now < E + dt_us {
        world = world.propose(&[]).unwrap().0;
    }
    assert_eq!(world.now, E + dt_us, "sample must be a committed boundary");
    world
}
fn handle(world: &World, actor: Actor) -> u64 {
    world.model.scopes[&actor][&Id(HIDDEN.into())].0
}
/// Everything the forecast receives comes from the recipient's own observation.
fn cut(world: &World, actor: Actor) -> (Source, Pursuit) {
    let seen = world.model.observe(actor, actor.into()).unwrap();
    let wanted = handle(world, actor);
    let source = Source {
        scope: format!("pilot.{actor}"),
        subject: Id(seen.subject),
        generation: Id(1),
        owner_epoch: Id(seen.epoch),
        config: Id(seen.ship.config),
        revision: Id(seen.ship.revision),
        rules: "fleet.1".into(),
        content: "test.1".into(),
        at_us: seen.ship.now(),
        valid_until_us: seen.valid_until,
    };
    let target = seen
        .contacts
        .iter()
        .find(|c| c.handle == wanted)
        .map(|c| Target {
            handle: Id(c.handle),
            frame: seen.ship.frame.clone(),
            observed_us: seen.ship.now(),
            valid_until_us: seen.valid_until,
            position_m: c.r_m,
            velocity_m_s: c.v_m_s,
            uncertainty_m: 0.,
            unseen: None,
        });
    let bytes = bincode::serialize(&seen.ship).unwrap();
    let flight = Flight::from_cut(&bytes, None).unwrap();
    (source, Pursuit { flight, target })
}
fn at(dt_us: i64) -> Stage<Edit> {
    Stage {
        at_us: E + dt_us,
        edit: None,
    }
}
fn bytes(value: &impl serde::Serialize) -> Vec<u8> {
    bincode::serialize(value).unwrap()
}
fn run(source: &Source, root: &Pursuit, path: &[Stage<Edit>]) -> Trace<View> {
    Cache::default()
        .run(source, root, path, Limits::default())
        .unwrap()
}

struct Row {
    age_us: i64,
    horizon_us: i64,
    position_m: f64,
    velocity_m_s: f64,
    extrapolation: Extrapolation,
    inside: bool,
}
/// Full thrust at dry mass. The observer is told this, never the plan.
fn thrust_limit(world: &World) -> Unseen {
    let craft = &world.model.ships[&u64::from(HIDDEN)].vehicle;
    Unseen {
        velocity_m_s: 0.,
        acceleration_m_s2: craft.engine.flow_mg_s as f64 / 1e6 * craft.engine.exhaust_m_s
            / craft.dry_kg,
    }
}
/// Error of each cut against one authoritative run, at shared absolute instants.
fn sweep(burns: bool) -> (Vec<Row>, Vec<u32>) {
    let mut live = world(burns);
    let mut traces = vec![];
    for age in AGES_US {
        live = advance(live, NOW_US - age);
        let (source, mut root) = cut(&live, OBSERVER);
        root.target.as_mut().unwrap().unseen = Some(thrust_limit(&live));
        let path = HORIZONS_US.map(|h| at(NOW_US + h));
        traces.push(run(&source, &root, &path));
    }
    let mut truth = vec![];
    for h in HORIZONS_US {
        live = advance(live, NOW_US + h);
        truth.push(
            live.model.ships[&u64::from(HIDDEN)]
                .vehicle
                .state()
                .unwrap(),
        );
    }
    let mut rows = vec![];
    for (i, trace) in traces.iter().enumerate() {
        for (j, view) in trace.readings.iter().enumerate() {
            let seen = view.relative.as_ref().unwrap();
            // The fix keeps its own uncertainty. Extrapolation is separate.
            assert_eq!(seen.measurement_uncertainty_m, 0.);
            rows.push(Row {
                age_us: AGES_US[i],
                horizon_us: HORIZONS_US[j],
                position_m: (view.own.position_m + seen.position_m - truth[j].r_m).norm(),
                velocity_m_s: (view.own.velocity_m_s + seen.velocity_m_s - truth[j].v_m_s).norm(),
                extrapolation: seen.extrapolation,
                inside: seen.inside_observation_window,
            });
        }
    }
    (rows, traces.iter().map(|t| t.work).collect())
}

#[test]
fn error_and_validity_by_age_and_horizon() {
    let (rows, work) = sweep(true);
    let (quiet, quiet_work) = sweep(false);
    for r in &rows {
        println!(
            "{}",
            json!({"case":"hidden_burn","age_us":r.age_us,"horizon_us":r.horizon_us,
                "position_m":r.position_m,"velocity_m_s":r.velocity_m_s,
                "extrapolation":r.extrapolation,"inside_window":r.inside})
        );
        // Validity follows elapsed time since the fix, however it is split.
        let elapsed = r.age_us + r.horizon_us;
        assert_eq!(r.inside, elapsed <= WINDOW_US);
        match r.extrapolation {
            // The epsilon is the solver agreement measured by the quiet control.
            Extrapolation::Within { radius_m } => assert!(r.position_m <= radius_m + 1e-3),
            Extrapolation::Unbounded => assert!(elapsed > 180 * S),
            Extrapolation::Unknown => panic!("a limit was disclosed"),
        }
    }
    let of = |age| rows.iter().filter(move |r| r.age_us == age);
    let (before, during, after) = (of(AGES_US[0]), of(AGES_US[1]), of(AGES_US[2]));
    for ((old, mid), new) in before.zip(during).zip(after) {
        assert!(old.position_m > mid.position_m && mid.position_m > new.position_m);
        assert!(new.position_m <= 1e-3 && new.velocity_m_s <= 1e-5);
    }
    // With nothing hidden, age alone costs only solver agreement.
    let worst = quiet.iter().fold(0f64, |m, r| m.max(r.position_m));
    println!(
        "{}",
        json!({"case":"quiet_control","max_position_m":worst,"work":quiet_work})
    );
    assert!(worst <= 1e-3);
    // Coasting work is three units per later sample at every age. A sample at the
    // cut itself has no interval to advance. Hidden activity never changes it.
    println!(
        "{}",
        json!({"case":"coast_work","stages":HORIZONS_US.len(),"work":work})
    );
    assert_eq!(work, quiet_work);
    let n = 3 * HORIZONS_US.len() as u32;
    assert_eq!(work, [n, n, n - 1]);
    let repeat = sweep(true).0;
    for (a, b) in rows.iter().zip(&repeat) {
        assert_eq!(a.position_m.to_bits(), b.position_m.to_bits());
        assert_eq!(a.velocity_m_s.to_bits(), b.velocity_m_s.to_bits());
        assert_eq!(a.extrapolation, b.extrapolation);
    }
}

/// Independent of the engine: fixed-step RK4 under constant extra acceleration.
fn thrusting(mu: f64, mut r: Vector, mut v: Vector, a: Vector, t: f64) -> Vector {
    let pull = |r: Vector| a - r * (mu / r.norm().powi(3));
    let steps = (t * 4.).ceil();
    let h = t / steps;
    for _ in 0..steps as u32 {
        let (r1, v1) = (v, pull(r));
        let (r2, v2) = (v + v1 * (h / 2.), pull(r + r1 * (h / 2.)));
        let (r3, v3) = (v + v2 * (h / 2.), pull(r + r2 * (h / 2.)));
        let (r4, v4) = (v + v3 * h, pull(r + r3 * h));
        r += (r1 + (r2 + r3) * 2. + r4) * (h / 6.);
        v += (v1 + (v2 + v3) * 2. + v4) * (h / 6.);
    }
    r
}

#[test]
fn disclosed_limits_contain_sustained_thrust_and_a_bad_fix() {
    let live = advance(world(false), S);
    let (source, mut root) = cut(&live, OBSERVER);
    let mu = live.model.ships[&1].vehicle.mu_m3_s2;
    let unseen = Unseen {
        velocity_m_s: 0.5,
        acceleration_m_s2: 3.,
    };
    let circular = root.target.clone().unwrap();
    let up = circular.position_m.normalize();
    let along = circular.velocity_m_s.normalize();
    // Circular, falling through a low periapsis, and escaping.
    let speeds = [
        circular.velocity_m_s,
        along * 550. - up * 250.,
        along * 1_100. + up * 100.,
    ];
    let times = [2, 10, 30, 60, 120, 180, 240].map(|s| s as f64);
    let (mut finite, mut tightest) = (0, 0f64);
    for velocity_m_s in speeds {
        root.target = Some(Target {
            velocity_m_s,
            uncertainty_m: 2.,
            unseen: Some(unseen),
            ..circular.clone()
        });
        let path = times.map(|t| at(S + t as i64 * S));
        let mut previous = 0.;
        for (view, t) in run(&source, &root, &path).readings.iter().zip(times) {
            let seen = view.relative.as_ref().unwrap();
            let Extrapolation::Within { radius_m } = seen.extrapolation else {
                assert_eq!(seen.extrapolation, Extrapolation::Unbounded);
                assert!(t > 60., "unbounded after only {t} s");
                previous = f64::INFINITY;
                continue;
            };
            assert!(radius_m > previous, "the bound must grow with age");
            previous = radius_m;
            finite += 1;
            let expected = view.own.position_m + seen.position_m;
            for i in 0..27 {
                let axis = Vector::new((i % 3) as f64, (i / 3 % 3) as f64, (i / 9) as f64)
                    - Vector::repeat(1.);
                let Some(axis) = axis.try_normalize(0.5) else {
                    continue;
                };
                // Position, velocity and thrust errors all push the same way.
                let real = thrusting(
                    mu,
                    circular.position_m + axis * 2.,
                    velocity_m_s + axis * unseen.velocity_m_s,
                    axis * unseen.acceleration_m_s2,
                    t,
                );
                let error = (real - expected).norm();
                assert!(error <= radius_m, "{error} m exceeds {radius_m} m at {t} s");
                tightest = tightest.max(error / radius_m);
            }
        }
    }
    println!(
        "{}",
        json!({"case":"sustained","finite":finite,"largest_fraction":tightest})
    );
    assert!(finite >= 12 && tightest > 0.99);
}

#[test]
fn limits_are_optional_checked_and_part_of_the_branch() {
    let live = advance(world(true), S);
    let (source, root) = cut(&live, OBSERVER);
    let path = [at(S), at(14 * S)];
    let mut cache = Cache::default();
    let mut answer = |unseen: Option<Unseen>| {
        let mut root = root.clone();
        root.target.as_mut().unwrap().unseen = unseen;
        cache.run(&source, &root, &path, Limits::default())
    };
    let seen = |t: &Trace<View>, i: usize| t.readings[i].relative.clone().unwrap();
    let silent = answer(None).unwrap();
    for i in 0..2 {
        assert_eq!(seen(&silent, i).extrapolation, Extrapolation::Unknown);
    }
    let limit = thrust_limit(&live);
    let told = answer(Some(limit)).unwrap();
    assert_eq!(told.reused, 0);
    assert_eq!(
        seen(&told, 0).extrapolation,
        Extrapolation::Within { radius_m: 0. }
    );
    // Disclosing a limit changes the reported radius and nothing else.
    assert_eq!(told.work, silent.work);
    for i in 0..2 {
        let mut a = serde_json::to_value(seen(&silent, i)).unwrap();
        let mut b = serde_json::to_value(seen(&told, i)).unwrap();
        assert_eq!(a["extrapolation"], json!({"state":"unknown"}));
        assert_eq!(b["extrapolation"]["state"], "within");
        a["extrapolation"].take();
        b["extrapolation"].take();
        assert_eq!(a, b);
    }
    for bad in [-1., f64::NAN, f64::INFINITY] {
        for unseen in [
            Unseen {
                velocity_m_s: bad,
                ..limit
            },
            Unseen {
                acceleration_m_s2: bad,
                ..limit
            },
        ] {
            assert_eq!(
                answer(Some(unseen)).unwrap_err(),
                "stale or incompatible signal"
            );
        }
    }
    assert_eq!(answer(Some(limit)).unwrap().reused, 2);
    // A request written before the field existed still decodes.
    let mut old = serde_json::to_value(root.target.as_ref().unwrap()).unwrap();
    old.as_object_mut().unwrap().remove("unseen").unwrap();
    assert!(
        serde_json::from_value::<Target>(old)
            .unwrap()
            .unseen
            .is_none()
    );
}

#[test]
fn a_fix_that_has_not_aged_keeps_its_own_uncertainty() {
    let live = advance(world(false), S);
    let (source, root) = cut(&live, OBSERVER);
    let target = root.target.clone().unwrap();
    let distance = target.position_m.norm();
    // The largest is the most a target may declare, far beyond the primary.
    for uncertainty_m in [0., 2., distance, distance * 2., 1e12] {
        for unseen in [(0., 0.), (0.5, 3.), (1e9, 1e6)] {
            let mut root = root.clone();
            root.target = Some(Target {
                uncertainty_m,
                unseen: Some(Unseen {
                    velocity_m_s: unseen.0,
                    acceleration_m_s2: unseen.1,
                }),
                ..target.clone()
            });
            let trace = run(&source, &root, &[at(S), at(S + 1)]);
            let seen = |i: usize| trace.readings[i].relative.as_ref().unwrap().extrapolation;
            let radius_m = uncertainty_m;
            assert_eq!(seen(0), Extrapolation::Within { radius_m });
            // One microsecond later a fix that spans the primary bounds nothing.
            assert_eq!(
                seen(1) == Extrapolation::Unbounded,
                uncertainty_m >= distance
            );
        }
    }
}

#[test]
fn intermediate_sampling_does_not_refresh_a_track() {
    let live = advance(world(true), S);
    let (source, root) = cut(&live, OBSERVER);
    let direct = run(&source, &root, &[at(61 * S)]);
    let sampled = run(&source, &root, &[at(S), at(14 * S), at(31 * S), at(61 * S)]);
    assert_eq!(bytes(&direct.readings[0]), bytes(&sampled.readings[3]));
}

#[test]
fn hidden_change_is_silent_until_a_new_cut_invalidates() {
    let path = [at(5 * S), at(30 * S), at(60 * S)];
    let limits = Limits::default();
    let (burning, quiet) = (advance(world(true), S), advance(world(false), S));
    let (source, root) = cut(&burning, OBSERVER);
    let (other_source, other_root) = cut(&quiet, OBSERVER);
    assert_ne!(bytes(&burning), bytes(&quiet));
    assert_eq!(
        bytes(&(&source, &root)),
        bytes(&(&other_source, &other_root))
    );
    let mut cache = Cache::default();
    let first = cache.run(&source, &root, &path, limits).unwrap();
    let twin = cache
        .run(&other_source, &other_root, &path, limits)
        .unwrap();
    assert_eq!(twin.reused, path.len());
    assert_eq!(bytes(&first.readings), bytes(&twin.readings));

    // Own controls keep the prefix ahead of the first changed cause.
    let mut edited = path.to_vec();
    edited[1].edit = Some(Edit::Schedule {
        plan: plan("chase", E + 31 * S, S),
    });
    let chase = cache.run(&source, &root, &edited, limits).unwrap();
    assert_eq!(chase.reused, 1);
    assert!(chase.readings[2].own.spent_mg > 0);

    // The next cut discloses motion. It invalidates everything, and neither half
    // of the old cut can be paired with the new one.
    let later = advance(burning, 8 * S);
    let (fresh_source, fresh_root) = cut(&later, OBSERVER);
    let path = [at(30 * S), at(60 * S)];
    let before = cache.run(&source, &root, &path, limits).unwrap();
    let mixed = Pursuit {
        flight: fresh_root.flight.clone(),
        target: root.target.clone(),
    };
    let error = |r: Result<Trace<View>, String>| r.unwrap_err();
    assert_eq!(
        error(cache.run(&fresh_source, &mixed, &path, limits)),
        "stale or incompatible signal"
    );
    assert_eq!(
        error(cache.run(&fresh_source, &root, &path, limits)),
        "stale observation cut"
    );
    // That holds even while the old signal is inside its own window.
    let soon = advance(later.clone(), 8 * S + S / 4);
    let (soon_source, mut soon_root) = cut(&soon, OBSERVER);
    soon_root.target = fresh_root.target.clone();
    assert!(soon_source.at_us <= fresh_source.valid_until_us);
    assert_eq!(
        error(cache.run(&soon_source, &soon_root, &path, limits)),
        "stale or incompatible signal"
    );
    // A refused pairing leaves the last good branch available.
    assert_eq!(cache.run(&source, &root, &path, limits).unwrap().reused, 2);
    let after = cache
        .run(&fresh_source, &fresh_root, &path, limits)
        .unwrap();
    assert_eq!(after.reused, 0);
    let place = |t: &Trace<View>| {
        let v = &t.readings[1];
        v.own.position_m + v.relative.as_ref().unwrap().position_m
    };
    assert!((place(&before) - place(&after)).norm() > 100.);
}

#[test]
fn excess_budget_is_refused_without_losing_the_last_branch() {
    let live = advance(world(true), S);
    let (source, root) = cut(&live, OBSERVER);
    let burn = |seconds: i64| {
        vec![
            Stage {
                at_us: E + S,
                edit: Some(Edit::Schedule {
                    plan: plan("long", E + 2 * S, seconds * S),
                }),
            },
            at(600 * S),
        ]
    };
    // Coasting work is per sample. Powered work also grows with burn duration.
    let coast = [30, 60, 600].map(|s| run(&source, &root, &[at(s * S)]).work);
    let powered = [1, 10, 30].map(|s| run(&source, &root, &burn(s)).work);
    println!(
        "{}",
        json!({"case":"work","coast_30_60_600_s":coast,"burn_1_10_30_s":powered})
    );
    assert!(coast.iter().all(|w| *w == coast[0]));
    assert!(powered[0] < powered[1] && powered[1] < powered[2]);

    let mut cache = Cache::default();
    let limit = |work| Limits {
        work,
        ..Limits::default()
    };
    let kept = cache
        .run(&source, &root, &burn(10), limit(powered[1]))
        .unwrap();
    assert_eq!(kept.work, powered[1]);
    let short = Limits {
        horizon_us: 599 * S as u64 - 1,
        ..Limits::default()
    };
    for (path, limits, reason) in [
        (burn(30), limit(powered[2] - 1), "WORK_LIMIT"),
        (burn(10), short, "invalid stage time or horizon"),
        (burn(10), limit(2_000_001), "invalid forecast limits"),
    ] {
        let error = cache.run(&source, &root, &path, limits).unwrap_err();
        assert!(error.contains(reason), "{error}");
    }
    let again = cache
        .run(&source, &root, &burn(10), limit(powered[1]))
        .unwrap();
    assert_eq!(again.reused, 2);
    assert_eq!(bytes(&again.readings), bytes(&kept.readings));
}

#[test]
fn branch_and_authority_resume_from_saved_bytes() {
    let live = advance(world(true), 8 * S);
    let (source, root) = cut(&live, OBSERVER);
    let path = vec![
        Stage {
            at_us: E + 9 * S,
            edit: Some(Edit::Schedule {
                plan: plan("chase", E + 10 * S, 2 * S),
            }),
        },
        at(14 * S),
        at(60 * S),
    ];
    let mut cache = Cache::default();
    let original = cache.run(&source, &root, &path, Limits::default()).unwrap();

    // Save the inputs a client owns, then rebuild with a cold cache.
    let ship = bytes(&live.model.observe(OBSERVER, OBSERVER.into()).unwrap().ship);
    let saved = bincode::serialize(&(&source, &root.target, &ship)).unwrap();
    let text = serde_json::to_string(&path).unwrap();
    let (source2, target2, ship2): (Source, Option<Target>, Vec<u8>) =
        bincode::deserialize(&saved).unwrap();
    let path2: Vec<Stage<Edit>> = serde_json::from_str(&text).unwrap();
    let root2 = Pursuit {
        flight: Flight::from_cut(&ship2, None).unwrap(),
        target: target2,
    };
    let restored = run(&source2, &root2, &path2);
    assert_eq!(restored.reused, 0);
    assert_eq!(bytes(&original.readings), bytes(&restored.readings));

    // Explore an alternative, then return to the first branch.
    let mut other = path.clone();
    other[1].edit = Some(Edit::Cancel {
        plan: "chase".into(),
    });
    // The burn is over by then, so this alternative is refused.
    assert!(
        cache
            .run(&source, &root, &other, Limits::default())
            .is_err()
    );
    other[1].edit = Some(Edit::Feed { enabled: false });
    let alternative = cache
        .run(&source, &root, &other, Limits::default())
        .unwrap();
    assert_eq!(alternative.reused, 1);
    let returned = cache.run(&source, &root, &path, Limits::default()).unwrap();
    assert_eq!(bytes(&original.readings), bytes(&returned.readings));

    // The authority resumes mid-burn to the same state the live run reaches.
    let copy: World = bincode::deserialize(&bytes(&live)).unwrap();
    assert_eq!(bytes(&advance(live, 60 * S)), bytes(&advance(copy, 60 * S)));
}

#[test]
fn observer_cannot_change_the_source_or_borrow_a_peers_sight() {
    let mut live = advance(world(true), S);
    let sealed = bytes(&live);
    let (source, root) = cut(&live, OBSERVER);
    let path = [
        Stage {
            at_us: E + S,
            edit: Some(Edit::Schedule {
                plan: plan("mine", E + 2 * S, S),
            }),
        },
        at(30 * S),
    ];
    let mut cache = Cache::default();
    let mine = cache.run(&source, &root, &path, Limits::default()).unwrap();
    assert!(mine.readings[1].own.spent_mg > 0);
    assert_eq!(bytes(&live), sealed);
    assert!(!live.model.ships[&1].vehicle.scheduled());

    // Another pilot's cut is unavailable, and handles are receiver-local.
    for subject in [PEER, HIDDEN] {
        assert_eq!(
            live.model.observe(OBSERVER, subject.into()).unwrap_err(),
            "unavailable"
        );
    }
    let theirs = handle(&live, PEER);
    assert_ne!(handle(&live, OBSERVER), theirs);
    let disclosed = serde_json::to_string(&(&source, &root, &mine)).unwrap();
    assert!(!disclosed.contains("undisclosed"));
    assert!(!disclosed.contains(&format!("\"{theirs}\"")));
    // Identical content under another recipient's scope shares no prefix.
    let mut relabelled = source.clone();
    relabelled.scope = "pilot.2".into();
    let cold = cache
        .run(&relabelled, &root, &path, Limits::default())
        .unwrap();
    assert_eq!(cold.reused, 0);

    // The host withdraws this observer's sight. The peer keeps its own.
    let scope = live.model.scopes.get_mut(&OBSERVER).unwrap();
    let lost = scope.remove(&Id(HIDDEN.into())).unwrap().0;
    let contacts = |actor: Actor| -> Vec<u64> {
        let seen = live.model.observe(actor, actor.into()).unwrap();
        seen.contacts.iter().map(|c| c.handle).collect()
    };
    assert!(!contacts(OBSERVER).contains(&lost));
    assert!(contacts(PEER).contains(&theirs));
    let seen = live.model.observe(OBSERVER, OBSERVER.into()).unwrap();
    let blind = Pursuit {
        flight: Flight::from_cut(&bytes(&seen.ship), None).unwrap(),
        target: None,
    };
    let trace = cache
        .run(&source, &blind, &path, Limits::default())
        .unwrap();
    assert_eq!(trace.reused, 0);
    assert!(trace.readings.iter().all(|v| v.relative.is_none()));
    // A retained older cut still extrapolates, visibly outside its window.
    let old = cache.run(&source, &root, &path, Limits::default()).unwrap();
    let relative = old.readings[1].relative.as_ref().unwrap();
    assert!(!relative.inside_observation_window);
}
