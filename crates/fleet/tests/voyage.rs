use gravity_authority::*;
use gravity_fleet::*;
use gravity_flight::*;
const E: i64 = 9_007_199_254_740_993;
fn session(actor: Actor) -> Session {
    Session {
        actor,
        id: format!("s{actor}"),
    }
}
fn request(actor: Actor, id: &str, target: u64, op: Op<Action>) -> Sealed<Fleet> {
    Input::Command(Request {
        session: session(actor),
        rtt_us: 50_000,
        issue: format!("l{actor}"),
        order: Order {
            id: id.into(),
            slot: flight_slot(target),
            epoch: 1,
            config: 1,
            lease: format!("l{actor}"),
            expires_us: E + 20_000_000,
            op,
        },
    })
}
fn plan() -> Plan {
    Plan {
        id: "private".into(),
        legs: [Burn {
            id: "push".into(),
            start_us: E + 500_001,
            duration_us: 4_000_000,
            reserve_mg: 0,
            power: Power {
                axis: Vector::y(),
                throttle_ppm: 1_000_000,
            },
        }]
        .into(),
    }
}
fn start(access: Access) -> Domain<Fleet> {
    let d = Domain::new(E, 60, formation(E, 2, access).unwrap()).unwrap();
    let (d, fx) = d
        .propose(&[
            request(1, "claim", 1, Op::Claim),
            request(
                1,
                "plan",
                1,
                Op::Invoke(Action::Arm {
                    frame: "primary".into(),
                    engine: "main".into(),
                    plan: plan(),
                }),
            ),
        ])
        .unwrap();
    assert_eq!(fx.receipts[1].outcome, "SCHEDULED");
    assert!(!d.cursors.contains_key(&2));
    d
}
#[test]
fn visible_interruption_or_isolated_success() {
    for access in [Access::SharedService, Access::Isolated] {
        let mut d = start(access);
        let branch = d
            .model
            .observe(1, 1)
            .unwrap()
            .forecast(None, &[E + 10_000_000])
            .unwrap()
            .pop()
            .unwrap();
        let mut events = vec![];
        for tick in 2..=600 {
            let inputs = match tick {
                3 => vec![Input::Leave(session(1))],
                91 => vec![request(
                    2,
                    "not-public",
                    1,
                    Op::Invoke(Action::Valve { open: false }),
                )],
                _ => vec![],
            };
            let (next, effects) = d.propose(&inputs).unwrap();
            if tick == 91 {
                assert_eq!(
                    effects.receipts[0].outcome,
                    if access == Access::SharedService {
                        "FEED_CLOSED"
                    } else {
                        "FORBIDDEN"
                    }
                );
            }
            events.extend(effects.events.into_iter().filter(|e| e.actor == 1));
            d = if tick == 76 {
                bincode::deserialize(&bincode::serialize(&next).unwrap()).unwrap()
            } else {
                next
            };
        }
        let v = &d.model.ships[&1].vehicle;
        let distance = (branch.body.r_m - v.state().unwrap().r_m).norm();
        if access == Access::SharedService {
            assert!(distance > 40.);
            let event = events.iter().find(|e| e.kind == "INTERRUPTED").unwrap();
            let r: Record = bincode::deserialize(&event.detail).unwrap();
            assert_eq!(r.spent_mg, (event.at_us - E - 500_001) as u64);
            assert_eq!(r.spent_mg, v.spent_mg());
            assert!(events.iter().all(|e| e.cause != "not-public"));
            assert_eq!(r.reason, "FEED_LOST");
        } else {
            assert!(distance < 0.001);
            assert!((branch.body.v_m_s - v.state().unwrap().v_m_s).norm() < 1e-6);
            assert_eq!(v.spent_mg(), 4_000_000);
        }
    }
}
#[test]
fn changing_secret_plan_cannot_change_permitted_observation() {
    let d = start(Access::SharedService);
    let mut control = formation(E, 2, Access::SharedService).unwrap();
    for s in control.ships.values_mut() {
        s.vehicle.advance(d.now, &mut vec![]).unwrap()
    }
    let a = d.model.observe(2, 2).unwrap();
    let b = control.observe(2, 2).unwrap();
    assert_eq!(a, b);
    assert_eq!(a.contacts.len(), 1);
    assert!(d.model.observe(2, 1).is_err());
    assert_eq!(
        bincode::serialize(&a.forecast(None, &[E + 600_000_000]).unwrap()).unwrap(),
        bincode::serialize(&b.forecast(None, &[E + 600_000_000]).unwrap()).unwrap()
    );
}
#[test]
fn contested_hose_conserves_momentum_stock_and_heat() {
    let d = Domain::new(E, 60, formation(E, 2, Access::SharedService).unwrap()).unwrap();
    let op = Op::Invoke(Action::Donate {
        to: 2,
        recipient_epoch: 1,
        amount_mg: 35_000_000,
    });
    let (after, fx) = d
        .propose(&[
            request(1, "lease", 1, Op::Claim),
            request(1, "first", 1, op.clone()),
            request(1, "last", 1, op),
        ])
        .unwrap();
    assert_eq!(fx.receipts[1].outcome, "TRANSFERRED");
    assert_eq!(fx.receipts[2].outcome, "STOCK_LIMIT");
    let free = d.propose(&[]).unwrap().0;
    let totals = |d: &Domain<Fleet>| {
        d.model
            .ships
            .values()
            .fold((Vector::zeros(), d.model.transfer_heat_j), |(p, j), s| {
                let body = s.vehicle.state().unwrap();
                (
                    p + body.mass_kg * body.v_m_s,
                    j + 0.5 * body.mass_kg * body.v_m_s.norm_squared(),
                )
            })
    };
    let (p, e) = totals(&after);
    let (p0, e0) = totals(&free);
    assert!((p - p0).norm() < 1e-8);
    assert!((e - e0).abs() < 1e-6);
    assert_eq!(after.model.accounted_mg(), Ok(80_000_000));
}
