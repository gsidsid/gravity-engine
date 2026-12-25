#![cfg(feature = "pilot")]
use gravity_dynamics::Body;
use gravity_exchange::*;
use gravity_flight::{Engine, Power, Vector, Vehicle as Flight};
const E: i64 = 9_007_199_254_740_993;
const SHIP: Id = Id(101);
const YARD: Id = Id(10);
const HAB: Id = Id(20);
fn setup() -> (Market, Flight) {
    let scenario = example::scenario().unwrap();
    let market = Market::new_piloted(scenario.profile, E).unwrap();
    let v = Flight::new(
        "earth",
        1e11,
        E,
        Body {
            r_m: Vector::x() * 200_000.,
            v_m_s: Vector::y() * 500_000f64.sqrt(),
            mass_kg: 908.,
        },
        Engine {
            id: "pump".to_owned(),
            flow_mg_s: 2_000_000,
            exhaust_m_s: 3000.,
            capacity_mg: 64_000_000,
        },
        8_000_000,
    )
    .unwrap();
    market.manifest(SHIP).unwrap().verify(&v).unwrap();
    (market, v)
}
fn dispatch(to: Id) -> Dispatch {
    Dispatch {
        ship: SHIP,
        to,
        max_price_micro: 5_000_000,
        sponsor: None,
    }
}
fn burn(v: &mut Flight) {
    assert!(
        v.set_manual(Some(Power {
            axis: Vector::y(),
            throttle_ppm: 1_000_000
        }))
        .unwrap()
    );
}
fn step(m: &mut Market, v: &mut Flight, at: i64) -> Vec<Event> {
    v.advance(E + at, &mut vec![]).unwrap();
    m.advance(E + at).unwrap()
}
fn freight(m: &mut Market, v: &mut Flight) {
    let before = m.manifest(SHIP).unwrap();
    let terms = Terms {
        kind: Kind::Freight { origin: YARD },
        destination: HAB,
        good: 3,
        lots: 2,
        reward_micro: 8_000_000,
        collateral_micro: 4_000_000,
        accept_by_us: E + 5_000_000,
        deliver_by_us: E + 12_000_000,
    };
    m.execute(2, "freight", &Action::Offer(terms)).unwrap();
    m.execute(
        1,
        "accept",
        &Action::Accept {
            contract: Id(1),
            ship: SHIP,
        },
    )
    .unwrap();
    let launch = Action::Launch {
        ship: SHIP,
        to: HAB,
        max_price_micro: 5_000_000,
        sponsor: None,
    };
    assert_eq!(m.execute(1, "client", &launch), Err(Error::Access));
    assert_eq!(m.depart(1, "mismatch", dispatch(HAB), v), Err(Error::Stale));
    let velocity = v.state().unwrap().v_m_s;
    m.sync_docked(&before, v, velocity + Vector::x()).unwrap();
    assert_eq!(v.cargo_mg, 10_000_000);
    assert!((v.state().unwrap().v_m_s.x - 10. / 918.).abs() < 1e-10);
    let after = v.clone();
    assert_eq!(m.sync_docked(&before, v, velocity), Err(Error::Stale));
    assert_eq!(*v, after);
}
#[test]
fn flight_drives_arrival_measured_fuel_and_consumption_below_a_commercial_lot() {
    let (mut m, mut v) = setup();
    let initial = m.audit().unwrap().totals;
    freight(&mut m, &mut v);
    let Outcome::Launched { voyage, quote } = m.depart(1, "depart", dispatch(HAB), &v).unwrap()
    else {
        panic!()
    };
    assert_eq!(quote.fuel_lots, 0);
    assert_eq!(m.manifest(SHIP).unwrap().fuel_mg, 8_000_000);
    assert_eq!(quote.arrival_us, E + 7_000_000);
    burn(&mut v);
    step(&mut m, &mut v, 300_000);
    let first = m.observe("sample", voyage, &v, None).unwrap();
    assert_eq!(m.observe("sample", voyage, &v, None), Ok(first));
    assert_eq!(m.manifest(SHIP).unwrap().unposted_burn_mg, 600_000);
    assert_eq!(m.audit().unwrap().burned_lots, 0);
    assert_eq!(m.audit().unwrap().burned_mg, 600_000);
    let mut restored: Market = bincode::deserialize(&bincode::serialize(&m).unwrap()).unwrap();
    step(&mut restored, &mut v, 850_001);
    let mut bad = v.clone();
    bad.post_fuel(-1, &mut vec![]).unwrap();
    assert_eq!(
        restored.observe("forged", voyage, &bad, None),
        Err(Error::Stale)
    );
    assert_eq!(
        restored.observe("same-id", voyage, &v, Some(HAB)),
        Err(Error::Unavailable)
    );
    restored.observe("sample2", voyage, &v, None).unwrap();
    assert_eq!(restored.audit().unwrap().burned_mg, 1_700_002);
    assert_eq!(restored.manifest(SHIP).unwrap().unposted_burn_mg, 700_002);
    assert_eq!(restored.manifest(SHIP).unwrap().fuel_mg, 6_299_998);
    assert!(v.set_manual(None).unwrap());
    assert!(step(&mut restored, &mut v, 8_200_000).is_empty());
    assert_eq!(
        restored.manifest(SHIP).unwrap().location,
        Location::EnRoute(voyage)
    );
    assert_eq!(
        restored.execute(1, "eta", &Action::Deliver { contract: Id(1) }),
        Err(Error::Busy)
    );
    assert_eq!(
        restored.observe("wrong-dock", voyage, &v, Some(Id(999))),
        Err(Error::Unavailable)
    );
    restored.observe("dock", voyage, &v, Some(HAB)).unwrap();
    assert_eq!(
        restored.observe("redock", voyage, &v, Some(HAB)),
        Err(Error::Stale)
    );
    let before = restored.manifest(SHIP).unwrap();
    restored
        .execute(1, "delivery", &Action::Deliver { contract: Id(1) })
        .unwrap();
    let velocity = v.state().unwrap().v_m_s;
    restored.sync_docked(&before, &mut v, velocity).unwrap();
    assert_eq!(v.cargo_mg, 0);
    assert_eq!(
        restored.view(1).unwrap().sponsors[0].qualifying,
        vec![Id(1)]
    );
    let before = restored.manifest(SHIP).unwrap();
    restored
        .execute(
            1,
            "bunker",
            &Action::Refuel {
                ship: SHIP,
                lots: 2,
                max_price_micro: 260_000,
            },
        )
        .unwrap();
    step(&mut restored, &mut v, 8_866_667);
    let velocity = v.state().unwrap().v_m_s;
    restored.sync_docked(&before, &mut v, velocity).unwrap();
    assert_eq!(v.fuel_mg(), 8_299_998);
    let Outcome::Launched { voyage: back, .. } =
        restored.depart(1, "return", dispatch(YARD), &v).unwrap()
    else {
        panic!()
    };
    burn(&mut v);
    step(&mut restored, &mut v, 9_066_667);
    assert!(v.set_manual(None).unwrap());
    restored
        .observe("early-dock", back, &v, Some(YARD))
        .unwrap();
    restored.manifest(SHIP).unwrap().verify(&v).unwrap();
    assert_eq!(v.fuel_mg(), 7_899_998);
    let report = restored.audit().unwrap();
    assert_eq!((report.burned_lots, report.burned_mg), (2, 2_100_002));
    assert_eq!(report.totals, initial);
    assert_eq!(restored.manifest(SHIP).unwrap().unposted_burn_mg, 100_002);
}
#[test]
fn missed_deadline_keeps_payload_aboard_and_does_not_earn_a_subsidy() {
    let (mut m, mut v) = setup();
    freight(&mut m, &mut v);
    let Outcome::Launched { voyage, .. } = m.depart(1, "depart", dispatch(HAB), &v).unwrap() else {
        panic!()
    };
    let events = step(&mut m, &mut v, 12_000_000);
    assert_eq!(events.len(), 2);
    assert!(events.iter().all(|e| e.kind == EventKind::Default));
    assert_eq!(m.view(1).unwrap().ships[&SHIP].cargo[&3], 2);
    m.manifest(SHIP).unwrap().verify(&v).unwrap();
    m.observe("abort", voyage, &v, Some(YARD)).unwrap();
    assert_eq!(m.quote(1, SHIP, HAB, Some(Id(90))), Err(Error::Ineligible));
    assert_eq!(m.audit().unwrap().defaults, 1);
}

#[test]
fn deliberate_seal_breach_pays_collateral_once_and_preserves_wet_mass() {
    let (mut m, mut v) = setup();
    let before = m.manifest(SHIP).unwrap();
    let terms = Terms {
        kind: Kind::Freight { origin: YARD },
        destination: HAB,
        good: 2,
        lots: 8,
        reward_micro: 1_200_000,
        collateral_micro: 2_000_000,
        accept_by_us: E + 5_000_000,
        deliver_by_us: E + 12_000_000,
    };
    m.execute(4, "freight", &Action::Offer(terms)).unwrap();
    m.execute(
        1,
        "accept",
        &Action::Accept {
            contract: Id(1),
            ship: SHIP,
        },
    )
    .unwrap();
    let velocity = v.state().unwrap().v_m_s;
    m.sync_docked(&before, &mut v, velocity).unwrap();
    let Outcome::Launched { voyage, .. } = m.depart(1, "launch", dispatch(HAB), &v).unwrap() else {
        panic!()
    };
    burn(&mut v);
    step(&mut m, &mut v, 300_000);
    m.observe("observed", voyage, &v, None).unwrap();
    let own = Decant {
        ship: SHIP,
        lots: 5,
        forfeit: None,
    };
    let breach = Decant {
        forfeit: Some(Id(1)),
        ..own
    };
    assert_eq!(m.decant(1, "burning", breach, &mut v), Err(Error::Busy));
    assert!(v.set_manual(None).unwrap());
    let sealed = m.view(1).unwrap();
    let original = v.clone();
    assert_eq!(m.decant(1, "no-consent", own, &mut v), Err(Error::Funds));
    assert_eq!(
        m.decant(
            1,
            "wrong",
            Decant {
                forfeit: Some(Id(9)),
                ..own
            },
            &mut v
        ),
        Err(Error::Stale)
    );
    assert_eq!(
        m.decant(1, "too-much", Decant { lots: 9, ..breach }, &mut v),
        Err(Error::Stale)
    );
    assert_eq!(m.view(1).unwrap(), sealed);
    assert_eq!(v, original);
    let before = v.state().unwrap();
    let outcome = m.decant(1, "break", breach, &mut v).unwrap();
    assert_eq!(
        outcome,
        Outcome::Decanted {
            request: breach,
            transferred_mg: 5_000_000
        }
    );
    let after = v.state().unwrap();
    assert_eq!(before, after);
    assert_eq!(v.fuel_mg(), 12_400_000);
    assert_eq!(v.cargo_mg, 3_000_000);
    let issued = v.clone();
    assert_eq!(m.decant(1, "break", breach, &mut v), Ok(outcome));
    assert_eq!(v, issued);
    assert_eq!(m.decant(1, "again", breach, &mut v), Err(Error::Stale));
    assert_eq!(
        m.view(1).unwrap().contracts[&Id(1)].state,
        ContractState::Defaulted
    );
    assert_eq!(m.view(4).unwrap().available_micro, 8_824_400);
    burn(&mut v);
    step(&mut m, &mut v, 800_000);
    assert!(v.set_manual(None).unwrap());
    m.observe("dock", voyage, &v, Some(HAB)).unwrap();
    let summary = m.audit().unwrap();
    assert_eq!(
        (summary.defaults, summary.deliveries, summary.burned_mg),
        (1, 0, 1_600_000)
    );
}
