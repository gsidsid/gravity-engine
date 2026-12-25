mod common;
use common::*;
use gravity_dynamics::{
    Body,
    encounters::{Path, Track, guard},
};
use gravity_regions::{Dormant, Receiver};
use gravity_runtime::Id;
use gravity_spatial::Vec3;
use gravity_travel::*;
fn experiment() -> Profile {
    Profile {
        stress_100: true,
        ..profile()
    }
}
fn run(rate: u16, duration_us: i64, config: Profile, initial: Craft) -> Advance {
    let mut t = Traffic::new(config, EPOCH, vec![initial], vec![]).unwrap();
    t.request(1, Request { rate, duration_us }).unwrap();
    t.advance(EPOCH + 60 * S, 50_000).unwrap()
}
fn jump100() -> Request {
    Request {
        rate: 100,
        duration_us: S,
    }
}
fn oblique(id: u64, time: f64, extent: f64, charge: u128) -> Obstacle {
    let velocity = Vec3::z() * 9000.;
    let position = circle(100. * time, 1.).r_m - velocity * (20. + time);
    Obstacle {
        track: Track {
            id,
            revision: 1,
            start: Body {
                r_m: position,
                v_m_s: velocity,
                mass_kg: 2.,
            },
            path: Path::Line,
            extent_m: 0.1,
            error_m: 0.,
        },
        region: Region::Powered {
            reach_m: extent,
            draw_mw: 5000,
            energy_nj: charge,
        },
    }
}
#[test]
fn opposed_100x_between_samples_then_ordinary_contact_before_the_endpoint() {
    let mut t = Traffic::new(
        experiment(),
        EPOCH,
        vec![ship(2, -50., -1., 300_000.), ship(1, -50., 1., 300_000.)],
        vec![],
    )
    .unwrap();
    for id in [1, 2] {
        t.request(id, jump100()).unwrap();
    }
    let spool = t.advance(EPOCH + 20 * S, 1000).unwrap();
    let at = spool.traffic.sample(1).unwrap();
    assert_eq!(at.rate, 100);
    assert!((at.derivative_m_s.norm() - 1_200_000.).abs() < 1e-5);
    let result = spool.traffic.advance(EPOCH + 21 * S, 20_000).unwrap();
    let forced: Vec<_> = result
        .events
        .iter()
        .filter(|e| e.transition == Transition::Dropped(Cause::Safety))
        .collect();
    assert_eq!(forced.len(), 2);
    assert_eq!(forced[0].at_us, forced[1].at_us);
    let actual = (forced[0].at_us - EPOCH - 20 * S) as f64 / 1e6;
    let exact = (50. * V / R - (300_000. / R).asin()) * R / (100. * V);
    println!(
        "opposed 100x guards, exact {exact:.9} s, drop {actual:.9} s, pending contact {} us later",
        result.traffic.now() - forced[0].at_us
    );
    assert!(actual <= exact && exact - actual <= 2e-6);
    assert_eq!(result.pending, [[1, 2]]);
    assert!(result.traffic.now() >= forced[0].at_us);
    for id in [1, 2] {
        let exit = result.traffic.sample(id).unwrap();
        assert_eq!(exit.rate, 1);
        assert!((exit.ordinary.v_m_s.norm() - V).abs() < 1e-7);
        assert_eq!(exit.derivative_m_s, exit.ordinary.v_m_s);
    }
}
#[test]
fn equal_path_time_matches_ordinary_energy_and_angular_momentum_and_shared_clock() {
    let a = run(4, 5 * S, profile(), ship(1, 0., 1., 3.));
    let b = run(16, S, profile(), ship(1, 0., 1., 3.));
    let ca = a.traffic.craft(1).unwrap();
    let cb = b.traffic.craft(1).unwrap();
    assert_eq!(ca.elapsed_arc_us(), 75_000_000);
    assert_eq!(ca.elapsed_arc_us(), cb.elapsed_arc_us());
    assert_eq!(ca.energy_nj(), cb.energy_nj());
    assert_eq!(ca.heat_nj(), cb.heat_nj());
    let truth = circle(55., 1.);
    for c in [ca, cb] {
        assert_eq!(c.mode(), Mode::Ready);
        let end = c.state();
        assert!((end.r_m - truth.r_m).norm() < 1e-6);
        assert!((end.v_m_s - truth.v_m_s).norm() < 1e-7);
        assert!((end.v_m_s.norm_squared() / 2. - MU / end.r_m.norm() + V * V / 2.).abs() < 1e-4);
        assert!((end.r_m.cross(&end.v_m_s).norm() - R * V).abs() < 0.01);
    }
    let process = Dormant {
        epoch: EPOCH,
        valid_until: EPOCH + 60 * S,
        units: 0,
        per_second: 4,
    };
    assert_eq!(process.sample(a.traffic.now()).unwrap(), (240, 0));
    assert_eq!(process.sample(b.traffic.now()).unwrap(), (240, 0));
}
#[test]
fn moving_field_beats_second_field_and_invalidates_third_party_prediction() {
    let a = oblique(8, 0.25, 2_000., 300_000_000_000);
    let b = oblique(4, 0.75, 1_000., 300_000_000_000);
    let mut third = oblique(9, 0.55, 500., 0);
    third.region = Region::Solid;
    let mut t = Traffic::new(
        experiment(),
        EPOCH,
        vec![ship(1, 0., 1., 5.)],
        vec![b, third, a],
    )
    .unwrap();
    t.request(1, jump100()).unwrap();
    let spool = t.advance(EPOCH + 20 * S, 2000).unwrap().traffic;
    let start = spool.craft(1).unwrap();
    let prior = Track {
        id: 1,
        revision: start.revision(),
        path: Path::Conic { mu: MU, rate: 100. },
        start: start.state(),
        extent_m: 5.,
        error_m: 0.0005,
    };
    let stale = guard(&prior, &spool.obstacle(9).unwrap().track, 1., &mut 500)
        .unwrap()
        .unwrap();
    let advance = spool.advance(EPOCH + 21 * S, 10_000).unwrap();
    assert_eq!(advance.events.len(), 1);
    assert_eq!(
        advance.events[0].transition,
        Transition::Dropped(Cause::Safety)
    );
    let since = advance.events[0].at_us - spool.now();
    assert!((248_000..250_000).contains(&since));
    assert!(advance.pending.is_empty());
    let fresh = advance.traffic.craft(1).unwrap();
    let track = Track {
        revision: fresh.revision(),
        ..prior
    };
    assert!(!stale.current(&[track, third.track]));
    assert_eq!(
        advance.traffic.obstacle(8).unwrap().region,
        Region::Powered {
            reach_m: 2_000.,
            draw_mw: 5000,
            energy_nj: 195_000_000_000
        }
    );
}
#[test]
fn tangency_and_overtaking_do_not_need_endpoint_overlap() {
    let mut tangent = oblique(3, 0.5, 2_000., 300_000_000_000);
    tangent.track.start.r_m = circle(50., 1.).r_m + Vec3::z() * 2005.;
    tangent.track.start.v_m_s = Vec3::zeros();
    let mut t = Traffic::new(
        experiment(),
        EPOCH,
        vec![ship(1, 0., 1., 5.)],
        vec![tangent],
    )
    .unwrap();
    t.request(1, jump100()).unwrap();
    let result = t.advance(EPOCH + 21 * S, 20_000).unwrap();
    let event = result
        .events
        .iter()
        .find(|e| e.transition == Transition::Dropped(Cause::Safety))
        .unwrap();
    let dt = event.at_us - EPOCH - 20 * S;
    assert!((499_990..=500_000).contains(&dt), "tangent {dt}");
    let mut t = Traffic::new(
        profile(),
        EPOCH,
        vec![ship(1, 0., 1., 5.), ship(2, 0.6, 1., 5.)],
        vec![],
    )
    .unwrap();
    t.request(
        1,
        Request {
            rate: 4,
            duration_us: S,
        },
    )
    .unwrap();
    let result = t.advance(EPOCH + 21 * S, 20_000).unwrap();
    let event = result
        .events
        .iter()
        .find(|e| e.transition == Transition::Dropped(Cause::Safety))
        .unwrap();
    let dt = event.at_us - EPOCH - 20 * S;
    assert!((199_710..199_730).contains(&dt), "overtake {dt}");
}
#[test]
fn unfunded_reach_expires_and_inert_debris_has_no_extra_range() {
    let mut outputs = vec![];
    for remaining in [0, 1_000_000_000] {
        let mut field = oblique(9, 0.5, 300_000., remaining);
        field.track.start.r_m += Vec3::z() * 15_000.;
        let mut t =
            Traffic::new(experiment(), EPOCH, vec![ship(1, 0., 1., 5.)], vec![field]).unwrap();
        outputs.push(t.request(1, jump100()).unwrap());
        let result = t.advance(EPOCH + 21 * S, 10_000).unwrap();
        assert_eq!(
            result.events.last().unwrap().transition,
            Transition::Dropped(Cause::Planned)
        );
        assert_eq!(
            result.traffic.obstacle(9).unwrap().region,
            Region::Powered {
                reach_m: 300_000.,
                draw_mw: 5000,
                energy_nj: 0
            }
        );
    }
    assert_eq!(outputs[0], outputs[1]);
}
#[test]
fn energy_heat_and_discontinuities_act_on_shared_time() {
    let low = Craft::new(1, circle(-20., 1.), 5., 23_000, 0);
    let energy = run(4, 10 * S, profile(), low);
    let thermal = run(
        4,
        10 * S,
        Profile {
            heat_ppm: 1_000_000,
            heat_limit_mj: 23_000,
            ..profile()
        },
        ship(1, 0., 1., 5.),
    );
    for (a, cause) in [(&energy, Cause::Energy), (&thermal, Cause::Thermal)] {
        let event = a
            .events
            .iter()
            .find(|e| e.transition == Transition::Dropped(cause))
            .unwrap();
        assert_eq!(event.at_us, EPOCH + 21 * S);
    }
    assert_eq!(energy.traffic.craft(1).unwrap().energy_nj(), 0);
    assert_eq!(thermal.traffic.craft(1).unwrap().heat_nj(), 23_000_000_000);
    let mut t = Traffic::new(profile(), EPOCH, vec![ship(1, 0., 1., 5.)], vec![]).unwrap();
    t.request(
        1,
        Request {
            rate: 64,
            duration_us: 10 * S,
        },
    )
    .unwrap();
    let mut active = t.advance(EPOCH + 21 * S, 1000).unwrap().traffic;
    for op in [
        Interaction::Thrust,
        Interaction::Stage,
        Interaction::Dock,
        Interaction::Weapon,
        Interaction::Transfer,
        Interaction::Jump,
    ] {
        assert!(!active.craft(1).unwrap().permits(op));
    }
    let prior = active.craft(1).unwrap().state();
    let changed = Body {
        mass_kg: 1_180.,
        ..prior
    };
    assert!(active.replace_ordinary(1, changed).is_err());
    assert!(active.interrupt(1, Interrupt::Thrust).is_err());
    active.interrupt(1, Interrupt::MassChange).unwrap();
    active.replace_ordinary(1, changed).unwrap();
    assert_eq!(active.sample(1).unwrap().ordinary, changed);
    assert_eq!(active.sample(1).unwrap().derivative_m_s, prior.v_m_s);
}
#[test]
fn spool_signature_cancellation_aggression_lock_and_atomic_budget_failure() {
    let mut t = Traffic::new(profile(), EPOCH, vec![ship(1, 0., 1., 5.)], vec![]).unwrap();
    let request = Request {
        rate: 4,
        duration_us: 10 * S,
    };
    assert!(t.request(1, jump100()).is_err());
    t.request(1, request).unwrap();
    let beacon = t.craft(1).unwrap().signature(&profile(), 2).unwrap();
    let mut receiver = Receiver {
        position_m: beacon.position_m + Vec3::z() * 10.,
        observer: Id(21),
        scope: [(Id(1), Id(51))].into(),
        channel: 2,
        threshold_w_m2: 0.01,
        max_m: 1e6,
        validity_us: 500_000,
    };
    assert_eq!(
        receiver
            .project(EPOCH, Id(1), std::slice::from_ref(&beacon), &[], 5)
            .unwrap()
            .hits[0]
            .handle,
        Id(51)
    );
    receiver.scope.clear();
    assert!(
        receiver
            .project(EPOCH, Id(1), &[beacon], &[], 5)
            .unwrap()
            .hits
            .is_empty()
    );
    let bytes = bincode::serialize(&t).unwrap();
    assert!(t.advance(EPOCH + 90 * S, 1).is_err());
    assert_eq!(bytes, bincode::serialize(&t).unwrap());
    for cause in [
        Interrupt::Cancel,
        Interrupt::Damage,
        Interrupt::Thrust,
        Interrupt::SupplyLoss,
    ] {
        let mut copy = t.clone();
        copy.interrupt(1, cause).unwrap();
        assert!(matches!(
            copy.craft(1).unwrap().mode(),
            Mode::Cooldown { .. }
        ));
    }
    let mut cut = t.advance(EPOCH + 2 * S, 1000).unwrap().traffic;
    cut.interrupt(1, Interrupt::Aggression).unwrap();
    let mut early = cut.advance(EPOCH + 40 * S, 1000).unwrap().traffic;
    assert!(early.request(1, request).is_err());
    let mut resumed = early.advance(EPOCH + 62 * S, 1000).unwrap().traffic;
    resumed.request(1, request).unwrap();
    let restored: Traffic = bincode::deserialize(&bincode::serialize(&resumed).unwrap()).unwrap();
    assert_eq!(
        resumed.advance(EPOCH + 121 * S, 1000),
        restored.advance(EPOCH + 121 * S, 1000)
    );
    assert!(
        Traffic::new(
            Profile {
                law: Law::MovingPrimaries,
                ..profile()
            },
            EPOCH,
            vec![ship(1, 0., 1., 5.)],
            vec![]
        )
        .is_err()
    );
}
