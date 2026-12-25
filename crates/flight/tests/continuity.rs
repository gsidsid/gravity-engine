use gravity_dynamics::Body;
use gravity_flight::*;
const T: i64 = 9_007_199_254_740_993;
fn vehicle() -> Vehicle {
    Vehicle::new(
        "primary",
        1e11,
        T,
        Body {
            r_m: Vector::x() * 200_000.,
            v_m_s: Vector::y() * 500_000f64.sqrt(),
            mass_kg: 1000.,
        },
        Engine {
            id: "drive".into(),
            flow_mg_s: 2_000_000,
            exhaust_m_s: 3000.,
            capacity_mg: 45_000_000,
        },
        10_000_000,
    )
    .unwrap()
}
fn leg(start: i64, duration: i64, throttle: u32) -> Burn {
    Burn {
        id: format!("b{start}"),
        start_us: T + start,
        duration_us: duration,
        reserve_mg: 0,
        power: Power {
            axis: Vector::y(),
            throttle_ppm: throttle,
        },
    }
}
fn plan(legs: Vec<Burn>) -> Plan {
    Plan {
        id: "p1".into(),
        legs: legs.into(),
    }
}
#[test]
fn exact_restart_and_guards() {
    let mut ship = vehicle();
    let mut b = leg(2_234_567, 1_000_000, 1_000_000);
    b.reserve_mg = 7_000_000;
    ship.arm(
        plan(vec![leg(234_567, 2_000_000, 1_000_000), b]),
        T + 200_000,
    )
    .unwrap();
    let mut facts = vec![];
    ship.advance(T + 894_570, &mut facts).unwrap();
    ship.validate().unwrap();
    assert_eq!(ship.spent_mg(), 1_320_006);
    let mut restored: Vehicle = bincode::deserialize(&bincode::serialize(&ship).unwrap()).unwrap();
    let mut replay = facts.clone();
    ship.advance(T + 4_000_000, &mut facts).unwrap();
    restored.advance(T + 4_000_000, &mut replay).unwrap();
    assert_eq!((ship.clone(), facts.clone()), (restored, replay));
    assert_eq!(ship.fuel_mg(), 6_000_000);
    assert_eq!(
        facts
            .iter()
            .map(|f| (f.at_us - T, f.state.as_str()))
            .collect::<Vec<_>>(),
        [
            (234_567, "IGNITED"),
            (2_234_567, "FINISHED"),
            (2_234_567, "SKIPPED")
        ]
    );
    assert_eq!(facts[2].reason, "RESERVE");
    let mut passive = vehicle();
    passive.advance(T + 4_000_000, &mut vec![]).unwrap();
    let expected = 3000. * (1000f64 / 996.).ln();
    // The differential gravity over the extra displacement is < 1 mm/s here.
    let delta = ship.state().unwrap().v_m_s.y - passive.state().unwrap().v_m_s.y;
    assert!(
        (delta - expected).abs() < 0.001,
        "delivered {delta}, ideal {expected}"
    );
}
#[test]
fn atomic_rejection_and_same_instant_damage() {
    let mut ship = vehicle();
    let mut facts = vec![];
    assert_eq!(
        ship.arm(plan(vec![leg(1, 100, 500), leg(3, 7, 1)]), T),
        Err("INTERVAL_CONFLICT")
    );
    assert!(!ship.scheduled());
    ship.arm(plan(vec![leg(1, 100, 500)]), T).unwrap();
    ship.arrive(T + 1, &mut facts).unwrap();
    ship.set_feed(false, &mut facts).unwrap();
    ship.start_due(&mut facts).unwrap();
    assert_eq!(facts.len(), 1);
    assert_eq!(facts[0].reason, "FEED_LOST");
    assert!(!ship.burning());
    assert_eq!(ship.spent_mg(), 0);
    ship.validate().unwrap();
}
#[test]
fn physical_interruption_and_cancellation_account_only_delivered_work() {
    for damage in [false, true] {
        let mut ship = vehicle();
        let mut facts = vec![];
        ship.arm(
            plan(vec![
                leg(1, 2_000_000, 1_000_000),
                leg(3_000_000, 250_000, 1_000_000),
            ]),
            T,
        )
        .unwrap();
        ship.advance(T + 300_001, &mut facts).unwrap();
        assert!(!ship.set_manual(Some(leg(1, 1, 1).power)).unwrap());
        if damage {
            ship.set_feed(false, &mut facts).unwrap();
        } else {
            assert!(ship.cancel(Some("p1"), "CANCELLED", &mut facts).unwrap());
        }
        ship.advance(T + 5_000_000, &mut facts).unwrap();
        assert_eq!(ship.spent_mg(), 600_000);
        assert_eq!(facts[1].spent_mg, 600_000);
        assert_eq!(facts[1].state, "INTERRUPTED");
        assert_eq!(facts[2].state, if damage { "SKIPPED" } else { "CANCELLED" });
        ship.validate().unwrap();
    }
}
#[test]
fn submilligram_split_and_exhaustion() {
    let mut a = vehicle();
    let mut facts = vec![];
    a.post_fuel(-9_999_996, &mut facts).unwrap();
    a.set_manual(Some(leg(1, 1, 333_333).power)).unwrap();
    let mut b = a.clone();
    for i in 1..=10 {
        b.advance(T + i, &mut facts).unwrap();
        b.validate().unwrap();
    }
    a.advance(T + 10, &mut facts).unwrap();
    assert_eq!(a.fuel_mg(), 0);
    assert_eq!(b.spent_mg(), 4);
    assert!(!b.burning());
    assert!((a.state().unwrap().v_m_s - b.state().unwrap().v_m_s).norm() < 1e-9);
    assert_eq!(a.mass_kg(), 990.);
}
#[test]
fn coast_samples_are_order_independent() {
    let mut a = vehicle();
    let mut b = a.clone();
    let mut facts = vec![];
    for i in 1..=3600 {
        a.advance(T + i * 1_000_000, &mut facts).unwrap();
        let _ = a.state().unwrap();
    }
    b.advance(T + 3_600_000_000, &mut facts).unwrap();
    assert_eq!(a, b);
    assert_eq!(a.state(), b.state());
    assert!((a.state().unwrap().r_m.norm() - 200_000.).abs() < 1e-5);
}

#[test]
fn mass_exchange_and_resolved_transport_are_atomic() {
    let mut craft = vehicle();
    craft.advance(T + 7_654_321, &mut vec![]).unwrap();
    let original = craft.clone();
    assert!(craft.shed_dry(f64::NAN).is_err());
    assert!(craft.shed_dry(craft.dry_kg).is_err());
    assert!(craft.post_cargo(-1, Vector::zeros()).is_err());
    assert_eq!(craft, original);
    let before = craft.state().unwrap();
    craft.shed_dry(4.).unwrap();
    let after = craft.state().unwrap();
    assert_eq!(after.mass_kg, 996.);
    assert_eq!((after.r_m, after.v_m_s), (before.r_m, before.v_m_s));
    assert_eq!(craft.config, 2);
    let velocity = before.v_m_s + Vector::x() * 1.25;
    craft.post_cargo(4_000_000, velocity).unwrap();
    let loaded = craft.state().unwrap();
    assert!((loaded.v_m_s * 1000. - after.v_m_s * 996. - velocity * 4.).norm() < 1e-9);
    craft.post_cargo(-4_000_000, velocity).unwrap();
    assert!((craft.state().unwrap().v_m_s - after.v_m_s).norm() < 1e-10);
    craft
        .reframe_coast(
            T + 9_000_000,
            "new",
            2e14,
            Vector::x() * 4e7,
            Vector::y() * 2000.,
        )
        .unwrap();
    assert_eq!(craft.fuel_mg(), 10_000_000);
    assert_eq!(craft.state().unwrap().mass_kg, 996.);
    let held = craft.clone();
    assert!(
        craft
            .reframe_coast(T, "wrong", 1., before.r_m, before.v_m_s)
            .is_err()
    );
    assert_eq!(craft, held);
    craft
        .arm(
            plan(vec![leg(10_000_000, 1_000_000, 500_000)]),
            T + 9_000_001,
        )
        .unwrap();
    assert!(
        craft
            .reframe_coast(T + 20_000_000, "late", 1., before.r_m, before.v_m_s)
            .is_err()
    );
}
