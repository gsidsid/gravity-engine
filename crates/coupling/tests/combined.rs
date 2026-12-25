use gravity_authority::Domain;
use gravity_coupling::{Physical, fixture, traffic::Survey};
use gravity_fleet::Access;
use gravity_flight::{Burn, Plan, Power, Vector};

const E: i64 = 9_007_199_254_740_993;
fn arm(model: &mut Physical, axis: Vector, us: i64) {
    model
        .fleet
        .ships
        .get_mut(&1)
        .unwrap()
        .vehicle
        .arm(
            Plan {
                id: "trial".into(),
                legs: [Burn {
                    start_us: E + 101_111,
                    duration_us: us,
                    id: "leg".into(),
                    reserve_mg: 0,
                    power: Power {
                        axis,
                        throttle_ppm: 1_000_000,
                    },
                }]
                .into(),
            },
            E + 1,
        )
        .unwrap()
}
#[test]
fn powered_promotion_has_one_integrator_and_one_ledger() {
    let mut physical = fixture(E, 1, 1, 32, Access::SharedService).unwrap();
    arm(&mut physical, Vector::y(), 1_000_000);
    let mut free = Domain::new(E, 60, physical.fleet.clone()).unwrap();
    let mut live = Domain::new(E, 60, physical).unwrap();
    for _ in 0..180 {
        free = free.propose(&[]).unwrap().0;
        live = live.propose(&[]).unwrap().0;
    }
    let a = &free.model.ships[&1].vehicle;
    let b = &live.model.fleet.ships[&1].vehicle;
    let x = a.state().unwrap();
    let y = b.state().unwrap();
    assert_eq!(a.spent_mg(), 1_000_000);
    assert_eq!(a.fuel_mg(), b.fuel_mg());
    assert!((x.r_m - y.r_m).norm() < 0.00001);
    assert!((x.v_m_s - y.v_m_s).norm() < 1e-6);
    assert_eq!(live.model.rigs[&1].consumed_mj, 60_000);
}
#[test]
fn restored_solver_retains_thermal_contact_and_custody() {
    let mut p = fixture(E, 2, 2, 8, Access::SharedService).unwrap();
    arm(&mut p, Vector::y(), 5_000_000);
    let mut d = Domain::new(E, 60, p).unwrap();
    let mut events = vec![];
    for _ in 0..120 {
        d = d.propose(&[]).unwrap().0;
    }
    let bytes = bincode::serialize(&d).unwrap();
    let mut r: Domain<Physical> = bincode::deserialize(&bytes).unwrap();
    r.validate().unwrap();
    for _ in 0..120 {
        let (next, fx) = d.propose(&[]).unwrap();
        let (restored, more) = r.propose(&[]).unwrap();
        assert_eq!(fx, more);
        events.extend(fx.events);
        d = next;
        r = restored;
    }
    assert_eq!(
        bincode::serialize(&d).unwrap(),
        bincode::serialize(&r).unwrap()
    );
    assert!(d.model.contacts > 0);
    assert!(events.iter().any(|e| e.kind == "IMPACT"));
    assert!(!d.model.fleet.ships[&1].vehicle.burning());
    assert!(d.model.fleet.ships[&1].vehicle.spent_mg() < 3_000_000);
}
#[test]
fn promotion_demotion_hysteresis_and_refusal() {
    let mut p = fixture(E, 2, 0, 3, Access::SharedService).unwrap();
    let left = p.fleet.ships[&1].vehicle.state().unwrap();
    p.fleet
        .ships
        .get_mut(&2)
        .unwrap()
        .vehicle
        .set_motion(left.r_m + Vector::y() * 3., left.v_m_s + Vector::y() * 15.)
        .unwrap();
    p.limit = 1;
    let mut d = Domain::new(E, 60, p).unwrap();
    let original = bincode::serialize(&d).unwrap();
    assert!(d.propose(&[]).is_err());
    assert_eq!(original, bincode::serialize(&d).unwrap());
    d.model.limit = 2;
    for _ in 0..100 {
        d = d.propose(&[]).unwrap().0;
    }
    assert_eq!(d.model.active_count(), 2);
    for _ in 0..100 {
        d = d.propose(&[]).unwrap().0;
    }
    assert_eq!(d.model.active_count(), 0);
    assert_eq!((d.model.promotions, d.model.retirements), (2, 2));
}
#[test]
fn survey_resumes_with_unloaded_index() {
    let mut survey = Survey::new(E, 128, 16, 1e11, 7e6).unwrap();
    for n in 1..=32 {
        survey.advance(E + n * 1_000_000 / 60).unwrap();
    }
    let mut copy: Survey = bincode::deserialize(&bincode::serialize(&survey).unwrap()).unwrap();
    for n in 33..=240 {
        for s in [&mut survey, &mut copy] {
            s.advance(E + n * 1_000_000 / 60).unwrap();
        }
    }
    assert!(survey.activations >= 16 * 7);
    assert_eq!(
        bincode::serialize(&survey).unwrap(),
        bincode::serialize(&copy).unwrap()
    );
}

#[test]
fn handoff_moves_exact_rig_and_resource_endowment() {
    let mut p = fixture(E, 2, 1, 4, Access::Isolated).unwrap();
    let initial = p.fleet.fuel_endowment_mg;
    assert!(p.withdraw(1).is_err());
    let (mut ship, rig) = p.withdraw(2).unwrap();
    assert_eq!(p.fleet.fuel_endowment_mg, initial / 2);
    let mut q = p.clone();
    assert!(q.install(1, ship.clone(), rig.clone()).is_err());
    ship.epoch += 1;
    // Admission happens outside the protected contact envelope. The ordinary
    // eight-metre service formation is close enough to wake an impulse chain.
    let b = ship.vehicle.state().unwrap();
    ship.vehicle
        .set_motion(b.r_m + Vector::y() * 50., b.v_m_s)
        .unwrap();
    q.install(2, ship.clone(), rig.clone()).unwrap();
    assert_eq!(q.fleet.fuel_endowment_mg, initial);
    let mut d = Domain::new(E, 60, q).unwrap();
    d = d.propose(&[]).unwrap().0;
    assert_eq!(d.model.fleet.ships[&2].epoch, ship.epoch);
    let (_, r) = d.model.withdraw(2).unwrap();
    assert!(r.consumed_mj > rig.consumed_mj);
    assert!(d.model.install(2, ship, r).is_err()); // incoming cut is behind
    assert_eq!(d.model.fleet.fuel_endowment_mg, initial / 2);
}

#[test]
fn exhaustion_occurs_after_the_last_available_millijoule() {
    let mut p = fixture(E, 1, 0, 4, Access::Isolated).unwrap();
    let h = p.definitions.get_mut(&1).unwrap();
    h.standby_mw = 17_011;
    h.bus.ports.get_mut(&h.source).unwrap().units = 31;
    let rig = h.install(1, false).unwrap();
    let duration = (31_000_000u64).div_ceil(h.standby_mw) as i64;
    let mut part = rig.clone();
    assert!(part.advance(h, duration + 5, 0.).is_err());
    assert_eq!(part.consumed_mj, 0);
    part.advance(h, 481, 0.).unwrap();
    assert_eq!(part.next_power_edge(h, 5000).unwrap(), duration - 481);
    assert_eq!(
        part.advance(h, duration - 481, 0.).unwrap(),
        Some("POWER_LOST")
    );
    assert_eq!((part.consumed_mj, part.remainder), (31, 0));
    p.rigs.insert(1, rig);
    let d = Domain::new(E, 60, p).unwrap();
    let (next, fx) = d.propose(&[]).unwrap();
    let loss = fx.events.iter().find(|e| e.kind == "POWER_LOST").unwrap();
    assert_eq!(loss.at_us, E + duration);
    assert_eq!(next.model.rigs[&1].consumed_mj, 31);
    assert!(next.model.rigs[&1].failed);
    assert!(!next.model.fleet.ships[&1].vehicle.connected());
    assert!(next.propose(&[]).unwrap().1.events.is_empty());
}
