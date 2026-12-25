use anyhow::{Context, Result};
use gravity_authority::{Domain, Input, Op, Order, Request, Sample, Sealed, Session, Slot};
use gravity_cosmos::jump::Jump;
use gravity_coupling::fixture;
use gravity_custody::*;
use gravity_fleet::{Access, Action as Pilot, Manual, flight_slot};
use gravity_flight::{Burn, Plan, Power, Vector};
use gravity_processes::{
    Account, Action as Stock, Assignment, Book, Catalog, Id, Job, Kind, Leg, Loss, Recipe, Status,
    Unit,
};
use gravity_store::{Key, connect, decode, encode};
use sqlx::PgPool;
use std::collections::BTreeMap;

const E: i64 = 9_007_199_254_740_993;
const SOURCE: &str = "outer";
const DEST: &str = "inward";

fn account(owner: u32, stock: &[(u32, u64)]) -> Account {
    Account {
        version: 1,
        owner,
        custodian: owner,
        parent: None,
        kind: Kind::Storage,
        capacity: [(1, 200), (2, 20_000)].into(),
        stock: stock.iter().copied().collect(),
    }
}
fn book(site: u64) -> Book {
    let units = [
        (
            1,
            Unit {
                symbol: "kg".into(),
                quanta_per_unit: 1,
                max: 200,
                mass_mg: 1_000_000,
            },
        ),
        (
            2,
            Unit {
                symbol: "points".into(),
                quanta_per_unit: 1,
                max: 20_000,
                mass_mg: 0,
            },
        ),
    ]
    .into();
    let recipe = Recipe {
        version: 1,
        lots_per_second: 13,
        on_loss: Loss::Cancel,
        legs: vec![Leg {
            from: 0,
            to: 1,
            unit: 1,
            amount: 1,
        }],
    };
    let mut nested = account(1, &[(1, 2)]);
    nested.parent = Some(Id(5));
    let accounts = [
        (Id(1), account(1, &[(1, 64)])),
        (Id(2), account(1, &[])),
        (Id(3), account(2, &[(2, 10_000)])),
        (Id(4), account(1, &[])),
        (Id(5), account(1, &[])),
        (Id(6), nested),
    ]
    .into();
    Book::new(
        Id(site),
        E,
        Catalog {
            units,
            recipes: [(Id(1), recipe)].into(),
        },
        accounts,
    )
    .unwrap()
}
fn drift() -> Route {
    Route {
        law: Law::Drift {
            duration_us: 200_000,
            cost_mj: 223,
        },
        on_failure: Failure::DeliverDisabled,
    }
}
fn jump() -> Jump {
    Jump {
        version: 1,
        source: "primary".into(),
        destination: "secondary".into(),
        source_mu: 1e11,
        destination_mu: 1e11,
        departure_min_m: 150_000.,
        arrival_min_m: 110_000.,
        arrival_max_m: 400_000.,
        exit_m: Vector::new(220_000., 1., 0.),
        delta_v_m_s: Vector::new(-1., -1., 0.),
        radius_m: 4.,
        max_mass_kg: 1500.,
        spool_us: 100_000,
        transit_us: 240_000,
        base_mj: 501,
        mj_per_kg: 7,
    }
}
fn district(name: &str, n: u32, route: Route) -> Domain<District> {
    let mut physical = fixture(E, n.max(1), 0, 3, Access::SharedService).unwrap();
    let mut books = BTreeMap::new();
    if n == 0 {
        physical.withdraw(1).unwrap();
    }
    for id in 1..=u64::from(n) {
        let b = book(id);
        let v = &mut physical.fleet.ships.get_mut(&id).unwrap().vehicle;
        v.post_cargo(b.mass_mg().unwrap() as i64, v.state().unwrap().v_m_s)
            .unwrap();
        let r = physical.rigs.get_mut(&id).unwrap();
        r.spin = Vector::new(0.03, 0.02, 0.01);
        r.last_hit_us = Some(E - 42);
        r.cells[1].core_k = 305.15;
        books.insert(id, b);
    }
    let target = if name == SOURCE { DEST } else { SOURCE };
    let mut frame = "primary";
    let routes = if name == DEST && matches!(route.law, Law::Jump(_)) {
        frame = "secondary";
        BTreeMap::new()
    } else {
        [(target.into(), route)].into()
    };
    District::create(name, frame, 60, physical, books, routes).unwrap()
}
async fn writer(pool: &PgPool, u: &str, initial: Domain<District>) -> Result<Writer> {
    Writer::acquire(pool.clone(), Key::new(u, initial.model.name())?, initial).await
}
fn session(actor: u32) -> Session {
    Session {
        actor,
        id: format!("session-{actor}"),
    }
}
fn command(actor: u32, id: &str, slot: Slot, op: Op<Action>) -> Sealed<District> {
    Input::Command(Request {
        session: session(actor),
        issue: "lease-1".into(),
        rtt_us: 0,
        order: Order {
            id: id.into(),
            slot,
            epoch: 1,
            config: 1,
            lease: "lease-1".into(),
            expires_us: E + 30_000_000,
            op,
        },
    })
}
fn claim() -> Sealed<District> {
    command(1, "claim", flight_slot(1), Op::Claim)
}
fn stock(actor: u32, id: &str, action: Stock) -> Sealed<District> {
    command(actor, id, stock_slot(1), Op::Invoke(Action::Stock(action)))
}
fn depart() -> Sealed<District> {
    command(
        1,
        "depart",
        flight_slot(1),
        Op::Invoke(Action::Depart {
            destination: DEST.into(),
        }),
    )
}
fn pilot() -> Sealed<District> {
    let burn = |id: &str, start, duration| Burn {
        id: id.into(),
        start_us: E + start,
        duration_us: duration,
        reserve_mg: 50_000,
        power: Power {
            axis: Vector::y(),
            throttle_ppm: 733_333,
        },
    };
    let plan = Plan {
        id: "two".into(),
        legs: [burn("a", 333_333, 450_000), burn("b", 955_000, 230_001)].into(),
    };
    command(
        1,
        "arm",
        flight_slot(1),
        Op::Invoke(Action::Pilot(Pilot::Arm {
            frame: "primary".into(),
            engine: "main".into(),
            plan,
        })),
    )
}
fn start(b: &Book) -> Sealed<District> {
    let ports = vec![Id(1), Id(2)];
    let versions = b.recipe_batch(Id(1), &ports).unwrap().versions;
    stock(
        1,
        "start-job",
        Stock::Start {
            id: Id(9),
            expires_us: E + 6_000_000,
            job: Job {
                recipe: Id(1),
                version: 1,
                ports,
                versions,
                lots: 25,
                allow_partial: false,
            },
        },
    )
}
fn deal(b: &Book, id: u64, due: i64) -> Sealed<District> {
    let batch = b
        .quote(
            vec![Leg {
                from: Id(3),
                to: Id(4),
                unit: 2,
                amount: 7_000,
            }],
            vec![Assignment {
                account: Id(5),
                owner: 2,
                custodian: 1,
                parent: None,
            }],
        )
        .unwrap();
    stock(
        1,
        &format!("offer-{id}"),
        Stock::Offer {
            id: Id(id),
            batch,
            due_us: E + due,
        },
    )
}
fn accept(id: u64) -> Sealed<District> {
    stock(
        2,
        &format!("accept-{id}"),
        Stock::Accept {
            id: Id(id),
            version: 1,
        },
    )
}
fn reserve(b: &Book, id: u64) -> Sealed<District> {
    let batch = b
        .quote(
            vec![Leg {
                from: Id(1),
                to: Id(2),
                unit: 1,
                amount: 2,
            }],
            vec![],
        )
        .unwrap();
    stock(
        1,
        &format!("reserve-{id}"),
        Stock::Reserve {
            id: Id(id),
            batch,
            lots: 24,
            exclusive: false,
            expires_us: E + 105_011,
        },
    )
}
fn tick(world: &Domain<District>, inputs: &[Sealed<District>]) -> Domain<District> {
    world.propose(inputs).unwrap().0
}
fn through(mut w: Domain<District>, end: u64) -> Domain<District> {
    while w.tick < end {
        w = tick(&w, &[]);
    }
    w
}

#[test]
fn physical_delivery_rebalances_mass_momentum_and_revisions() {
    let initial = district(SOURCE, 2, drift());
    let source = initial.model.book(1).unwrap();
    let dest = initial.model.book(2).unwrap();
    let parcel = source
        .parcel_to(
            dest,
            Leg {
                from: Id(1),
                to: Id(1),
                unit: 1,
                amount: 12,
            },
        )
        .unwrap();
    let shipment = command(
        1,
        "ship",
        flight_slot(1),
        Op::Invoke(Action::Deliver {
            to: 2,
            epoch: 1,
            parcel,
        }),
    );
    let before = tick(&initial, &[claim()]);
    let (after, effects) = initial.propose(&[claim(), shipment.clone()]).unwrap();
    assert_eq!(effects.receipts[1].outcome, "DELIVERED");
    let momentum = |d: &Domain<District>| {
        d.model
            .physical
            .fleet
            .ships
            .values()
            .fold(Vector::zeros(), |p, s| {
                let b = s.vehicle.state().unwrap();
                p + b.v_m_s * b.mass_kg
            })
    };
    assert!((momentum(&before) - momentum(&after)).norm() < 1e-8);
    assert!(after.model.physical.fleet.transfer_heat_j > 0.);
    for (id, mg) in [(1, 54_000_000), (2, 78_000_000)] {
        let v = &after.model.physical.fleet.ships[&id].vehicle;
        assert_eq!(v.cargo_mg, mg);
        assert_eq!(after.model.book(id).unwrap().mass_mg().unwrap(), mg);
        assert!(v.revision > before.model.physical.fleet.ships[&id].vehicle.revision);
    }
    assert_eq!(
        after.propose(&[shipment]).unwrap().1.receipts[0].outcome,
        "STALE_VERSION"
    );
}
#[test]
fn departure_gates_failed_preparations_and_revokes_manual_streams() {
    let initial = district(SOURCE, 1, drift());
    let sample = |sequence, issued_us, value| {
        Input::Sample(Sample {
            session: session(1),
            slot: flight_slot(1),
            lease: "lease-1".into(),
            generation: 1,
            sequence,
            issued_us,
            value: Manual(value),
        })
    };
    let w = tick(&initial, &[claim(), sample(1, E + 16_666, None)]);
    let w = tick(
        &w,
        &[sample(
            2,
            E + 33_333,
            Some(Power {
                axis: Vector::x(),
                throttle_ppm: 123_456,
            }),
        )],
    );
    assert!(w.model.physical.fleet.ships[&1].vehicle.burning());
    let (after, fx) = w.propose(&[depart()]).unwrap();
    assert_eq!(fx.receipts[0].outcome, "DEPARTED");
    assert!(fx.events.iter().any(|e| e.kind == "REVOKED"));
    assert!(after.leases.is_empty() && after.model.book(1).is_none());
    assert_eq!(
        after.propose(&[pilot()]).unwrap().1.receipts[0].outcome,
        "FORBIDDEN"
    );
    let route = Route {
        law: Law::Drift {
            duration_us: 10,
            cost_mj: u64::MAX,
        },
        on_failure: Failure::Retire,
    };
    let w = district(SOURCE, 1, route);
    let (trial, fx) = w.propose(&[claim(), depart()]).unwrap();
    assert_eq!(fx.receipts[1].outcome, "INSUFFICIENT_CHARGE");
    let control = tick(&w, &[claim()]);
    assert_eq!(encode(&trial).unwrap(), encode(&control).unwrap());
}
#[test]
fn sealed_trials_preserve_input_identity_and_never_mutate_the_source() {
    let w = district(SOURCE, 1, drift());
    let current = encode(&w).unwrap();
    let first = reserve(w.model.book(1).unwrap(), 1);
    let competing = reserve(w.model.book(1).unwrap(), 2);
    let (trial, fx) = w.propose(&[first, competing]).unwrap();
    assert_eq!(fx.receipts[0].outcome, "APPLIED");
    assert_eq!(fx.receipts[1].outcome, "STALE_VERSION");
    assert_eq!(encode(&w).unwrap(), current);
    let recovered: Domain<District> = decode(&encode(&trial).unwrap()).unwrap();
    let a = through(trial, 60);
    let b = through(recovered, 60);
    assert_eq!(encode(&a).unwrap(), encode(&b).unwrap());
    assert_eq!(
        a.model.book(1).unwrap().claim(Id(1)).unwrap().changed_us,
        E + 105_011
    );
}

#[tokio::test]
#[ignore = "private postgres"]
async fn contested_agreements_duplicates_rollback_and_corruption() -> Result<()> {
    let db = connect().await?;
    let u = "accounts";
    let initial = district(SOURCE, 1, drift());
    let b = initial.model.book(1).unwrap();
    let mut a = writer(&db, u, initial.clone()).await?;
    // A drifting or held source must never pause another domain's clock.
    let head = a.hash().to_vec();
    assert!(
        a.commit(&[Input::Hold {
            wall_us: 700_000,
            audience: vec![1]
        }])
        .await
        .is_err()
    );
    assert_eq!(a.hash(), head);
    assert_eq!(a.state().tick, 0);
    let sale = deal(b, 1, 110_000);
    let conflicting = deal(b, 2, 130_000);
    let mut retry = sale.clone();
    let Input::Command(ref mut request) = retry else {
        unreachable!()
    };
    request.session.id = "reconnected".into();
    let mut altered = sale.clone();
    let Input::Command(ref mut changed) = altered else {
        unreachable!()
    };
    changed.order.config = 999;
    let batch = [
        sale.clone(),
        conflicting,
        retry,
        altered.clone(),
        accept(1),
        accept(2),
    ];
    let fx = a.commit(&batch).await?;
    assert_eq!(
        fx.receipts
            .iter()
            .map(|r| r.outcome.as_str())
            .collect::<Vec<_>>(),
        [
            "APPLIED",
            "APPLIED",
            "APPLIED",
            "ID_CONFLICT",
            "APPLIED",
            "STALE_VERSION"
        ]
    );
    assert_eq!(
        a.state().model.book(1).unwrap().claim(Id(1))?.status,
        Status::Accepted
    );
    let old = a.state().tick;
    let repeated = a.commit(&[sale.clone(), altered]).await?;
    assert_eq!(repeated.receipts[0], fx.receipts[0]);
    assert_eq!(repeated.receipts[1].outcome, "ID_CONFLICT");
    assert!(repeated.events.is_empty());
    assert_eq!(a.state().tick, old);
    a.catch_up(6).await?;
    let prior = a.hash().to_vec();
    // Simulate a conflicting secondary read after the candidate was formed.
    sqlx::query("UPDATE custody.stock SET balance=9999 WHERE universe=$1 AND account=3 AND unit=2")
        .bind(u)
        .execute(&db)
        .await?;
    assert!(
        a.commit(&[])
            .await
            .unwrap_err()
            .to_string()
            .contains("stock mismatch")
    );
    assert_eq!(a.hash(), prior);
    let head: i64 = sqlx::query_scalar("SELECT tick FROM gravity.frontier WHERE universe=$1")
        .bind(u)
        .fetch_one(&db)
        .await?;
    assert_eq!(head, 6);
    sqlx::query(
        "UPDATE custody.stock SET balance=10000 WHERE universe=$1 AND account=3 AND unit=2",
    )
    .bind(u)
    .execute(&db)
    .await?;
    let mut replacement = writer(&db, u, initial).await?;
    assert!(
        a.commit(&[])
            .await
            .unwrap_err()
            .to_string()
            .contains("STALE")
    );
    replacement.catch_up(10).await?;
    let b = replacement.state().model.book(1).unwrap();
    assert_eq!(b.account(Id(5))?.owner, 2);
    assert_eq!(b.account(Id(5))?.custodian, 1);
    assert_eq!(b.account(Id(4))?.balance(2), 7_000);
    assert_eq!(b.account(Id(3))?.balance(2), 3_000);
    assert_eq!(b.claim(Id(1))?.changed_us, E + 110_000);
    assert_eq!(b.claim(Id(2))?.status, Status::Expired);
    assert_eq!(b.claim(Id(2))?.changed_us, E + 130_000);
    let report = reconcile(&db, u).await?;
    assert_eq!(
        (report.postings, report.active_claims, report.expired_claims),
        (1, 0, 1)
    );
    assert_eq!(
        replacement.commit(&[sale]).await?.receipts[0],
        fx.receipts[0]
    );
    sqlx::query("UPDATE custody.postings SET amount=amount-1 WHERE universe=$1")
        .bind(u)
        .execute(&db)
        .await?;
    assert!(
        reconcile(&db, u)
            .await
            .unwrap_err()
            .to_string()
            .contains("posting mismatch")
    );
    sqlx::query("UPDATE custody.postings SET amount=amount+1 WHERE universe=$1")
        .bind(u)
        .execute(&db)
        .await?;
    assert_eq!(reconcile(&db, u).await?, report);
    println!("contested {}", serde_json::to_string(&report)?);
    Ok(())
}

#[tokio::test]
#[ignore = "private postgres"]
async fn active_burn_crosses_delayed_destination_exactly_once() -> Result<()> {
    let db = connect().await?;
    let u = "moving";
    let source = district(SOURCE, 1, drift());
    let dest = district(DEST, 0, drift());
    let b = source.model.book(1).unwrap();
    let inputs = [claim(), pilot(), start(b), deal(b, 5, 620_321), accept(5)];
    let mut a = writer(&db, u, source.clone()).await?;
    let mut z = writer(&db, u, dest.clone()).await?;
    let original = tick(&source, &inputs);
    let control = through(original.clone(), 60);
    let effects = a.commit(&inputs).await?;
    assert_eq!(
        effects
            .receipts
            .iter()
            .map(|r| r.outcome.as_str())
            .collect::<Vec<_>>(),
        ["CLAIMED", "SCHEDULED", "APPLIED", "APPLIED", "APPLIED"]
    );
    a.catch_up(24).await?;
    assert!(
        a.state().model.physical.fleet.ships[&1]
            .vehicle
            .active()
            .unwrap()
            .2
            > 0
    );
    let receipt = a.commit(&[depart()]).await?.receipts.remove(0);
    assert_eq!(receipt.outcome, "DEPARTED");
    assert!(a.state().model.physical.rigs.is_empty());
    assert!(a.state().leases.is_empty());
    assert_eq!(a.commit(&[depart()]).await?.receipts[0], receipt);
    assert_eq!(a.state().tick, 25);
    let pending = z.pending(8).await?;
    assert_eq!(pending.len(), 1);
    let first = &pending[0];
    assert!(first.next_us > receipt.at_us);
    assert!(
        z.notify(first, true)
            .await
            .unwrap_err()
            .to_string()
            .contains("BEHIND")
    );
    let mut incompatible = first.clone();
    incompatible.version += 1;
    assert!(
        z.notify(&incompatible, true)
            .await
            .unwrap_err()
            .to_string()
            .contains("INCOMPATIBLE")
    );
    let mut future = first.clone();
    future.revision += 1;
    assert!(
        z.notify(&future, true)
            .await
            .unwrap_err()
            .to_string()
            .contains("UNKNOWN_NOTICE")
    );
    let mut altered = first.clone();
    altered.digest[0] ^= 1;
    assert!(z.notify(&altered, false).await.is_err());
    z.catch_up(25).await?;
    let immature = z.notify(first, true).await?;
    let Disposition::Waiting {
        reason,
        notice: second,
    } = &immature
    else {
        unreachable!()
    };
    assert_eq!(reason, "IMMATURE");
    assert_eq!(z.notify(first, false).await?, immature);
    assert_eq!(z.state().tick, 26);
    let mut z2 = writer(&db, u, dest.clone()).await?;
    assert!(
        z.notify(second, true)
            .await
            .unwrap_err()
            .to_string()
            .contains("STALE")
    );
    z2.catch_up(48).await?;
    let disposition = z2.notify(second, false).await?;
    let Disposition::Waiting {
        reason,
        notice: third,
    } = &disposition
    else {
        unreachable!()
    };
    assert_eq!(reason, "DELAYED");
    assert_eq!(z2.notify(first, true).await?, immature);
    let mid = reconcile(&db, u).await?;
    assert_eq!((mid.waiting, mid.installed, mid.active_claims), (1, 0, 1));
    assert_eq!(mid.departure_cost_mj, 223);
    z2.catch_up(59).await?;
    let installed = z2.notify(third, true).await?;
    assert_eq!(
        installed,
        Disposition::Installed {
            at_us: E + 1_000_000,
            entity: 1,
            epoch: 3
        }
    );
    assert_eq!(z2.notify(first, true).await?, installed);
    assert_eq!(z2.notify(second, false).await?, installed);
    assert_eq!(z2.notify(third, false).await?, installed);
    assert_eq!(z2.state().tick, 60);
    assert!(z2.pending(8).await?.is_empty());
    let arrived = &z2.state().model;
    let actual = &arrived.physical.fleet.ships[&1];
    let expected = &control.model.physical.fleet.ships[&1];
    assert_eq!(actual.epoch, 3);
    assert_eq!(actual.owner, expected.owner);
    assert_eq!(actual.vehicle, expected.vehicle);
    assert_eq!(arrived.book(1), control.model.book(1));
    let va = actual.vehicle.active().context("second leg in progress")?;
    assert_eq!(va.1.id, "b");
    assert!(va.2 > 0);
    assert_eq!(arrived.book(1).unwrap().account(Id(5))?.owner, 2);
    let mut rig = control.model.physical.rigs[&1].clone();
    let key = control.model.physical.definitions[&1].source;
    rig.bus.ports.get_mut(&key).unwrap().units -= 223;
    rig.consumed_mj += 223;
    assert_eq!(encode(&arrived.physical.rigs[&1])?, encode(&rig)?);
    let proof = actual.vehicle.spent_mg();
    assert_eq!(z2.commit(&[depart()]).await?.receipts[0], receipt);
    let mut stale = claim();
    let Input::Command(ref mut request) = stale else {
        unreachable!()
    };
    request.order.id = "stale".into();
    assert_eq!(
        z2.commit(&[stale]).await?.receipts[0].outcome,
        "STALE_OWNER"
    );
    z2.catch_up(85).await?;
    let control = through(original, 85);
    let result = &z2.state().model.physical.fleet.ships[&1].vehicle;
    assert_eq!(*result, control.model.physical.fleet.ships[&1].vehicle);
    assert!(!result.scheduled());
    assert_eq!(z2.state().model.book(1), control.model.book(1));
    assert_eq!(a.maintenance().compact().await?, 25);
    assert_eq!(z2.maintenance().compact().await?, 60);
    let restored = writer(&db, u, dest).await?;
    assert_eq!(restored.hash(), z2.hash());
    let report = reconcile(&db, u).await?;
    assert_eq!(
        (
            report.members,
            report.installed,
            report.notices,
            report.waiting
        ),
        (10, 1, 3, 0)
    );
    assert_eq!(report.fuel_endowment_mg, 40_000_000);
    assert_eq!(report.fuel_spent_mg, u128::from(result.spent_mg()));
    println!(
        "moving zero_pose_error admission_spent_mg={proof} {}",
        serde_json::to_string(&report)?
    );
    Ok(())
}

#[tokio::test]
#[ignore = "private postgres"]
async fn jump_pays_once_and_delayed_quarantine_preserves_exit_velocity() -> Result<()> {
    let db = connect().await?;
    let u = "jump";
    let profile = jump();
    let route = Route {
        law: Law::Jump(Box::new(profile.clone())),
        on_failure: Failure::DeliverDisabled,
    };
    let src = district(SOURCE, 1, route.clone());
    let mut a = writer(&db, u, src.clone()).await?;
    let mut z = writer(&db, u, district(DEST, 0, route)).await?;
    let prepare = command(
        1,
        "charge",
        flight_slot(1),
        Op::Invoke(Action::Prepare {
            destination: DEST.into(),
        }),
    );
    let mut impatient = depart();
    let Input::Command(ref mut c) = impatient else {
        unreachable!()
    };
    c.order.id = "impatient".into();
    let actions = [
        claim(),
        prepare,
        start(src.model.book(1).unwrap()),
        impatient,
    ];
    let fx = a.commit(&actions).await?;
    assert_eq!(fx.receipts[1].outcome, "CHARGING");
    assert_eq!(fx.receipts[3].outcome, "NOT_READY");
    assert!(z.pending(1).await?.is_empty());
    a.catch_up(7).await?;
    let control = tick(a.state(), &[]);
    let seed = &control.model.physical.fleet.ships[&1].vehicle;
    let arrival = profile
        .depart(
            &seed.frame,
            seed.mu_m3_s2,
            seed.state().unwrap(),
            control.now,
            control.now - fx.receipts[1].at_us,
        )
        .unwrap();
    let receipt = a.commit(&[depart()]).await?.receipts.remove(0);
    assert_eq!(receipt.outcome, "DEPARTED");
    z.catch_up(31).await?;
    let notice = z.pending(1).await?.remove(0);
    let Disposition::Waiting {
        reason,
        notice: second,
    } = z.notify(&notice, false).await?
    else {
        unreachable!()
    };
    assert_eq!(reason, "DELAYED");
    z.catch_up(64).await?;
    let installed = z.notify(&second, true).await?;
    assert_eq!(z.notify(&notice, true).await?, installed);
    let expected = profile.admit(&arrival, z.state().now, &[]).unwrap();
    let arrived = &z.state().model.physical.fleet.ships[&1].vehicle;
    assert_eq!(arrived.frame, "secondary");
    assert_eq!(arrived.now(), z.state().now);
    assert_eq!(arrived.state().unwrap(), expected);
    assert!((expected.r_m - profile.exit_m).norm() > 100.);
    assert_eq!(arrived.fuel_mg(), seed.fuel_mg());
    assert_eq!(
        z.state().model.book(1).unwrap().claim(Id(9))?.delivered(),
        13
    );
    let r = reconcile(&db, u).await?;
    assert_eq!(r.departure_cost_mj, u128::from(arrival.cost_mj));
    assert_eq!(
        r.electrical_spent_mj,
        r.departure_cost_mj + ((z.state().now - E) as u128 * 20_000 / 1_000_000)
    );
    println!(
        "jump elapsed_us={} delayed_us={} {}",
        z.state().now - receipt.at_us,
        z.state().now - arrival.at_us,
        serde_json::to_string(&r)?
    );
    Ok(())
}

#[tokio::test]
#[ignore = "private postgres"]
async fn collision_clearance_ticket_cas_and_wrong_build_guard() -> Result<()> {
    let db = connect().await?;
    let u = "placement";
    let route = Route {
        law: Law::Drift {
            duration_us: 1,
            cost_mj: 0,
        },
        on_failure: Failure::DeliverDisabled,
    };
    let mut source = writer(&db, u, district(SOURCE, 1, route.clone())).await?;
    let mut physical = fixture(E, 2, 0, 3, Access::SharedService).unwrap();
    let (refship, _) = physical.withdraw(1).unwrap();
    let v = &mut physical.fleet.ships.get_mut(&2).unwrap().vehicle;
    let origin = refship.vehicle.state().unwrap();
    v.set_motion(origin.r_m, origin.v_m_s + Vector::z() * 10.)
        .unwrap();
    let b = book(2);
    v.post_cargo(b.mass_mg()? as i64, v.state().unwrap().v_m_s)
        .unwrap();
    let d = District::create(
        DEST,
        "primary",
        60,
        physical,
        [(2, b)].into(),
        BTreeMap::new(),
    )
    .unwrap();
    let mut dest = writer(&db, u, d).await?;
    source.commit(&[claim(), depart()]).await?;
    dest.catch_up(1).await?;
    let first = dest.pending(1).await?.remove(0);
    let Disposition::Waiting {
        notice: second,
        reason,
    } = dest.notify(&first, true).await?
    else {
        unreachable!()
    };
    assert_eq!(reason, "PLACEMENT");
    assert!(dest.state().model.book(1).is_none());
    dest.catch_up(60).await?;
    sqlx::query("UPDATE custody.tickets SET version=2 WHERE universe=$1")
        .bind(u)
        .execute(&db)
        .await?;
    assert!(
        dest.notify(&second, true)
            .await
            .unwrap_err()
            .to_string()
            .contains("INCOMPATIBLE")
    );
    sqlx::query("UPDATE custody.tickets SET version=1 WHERE universe=$1")
        .bind(u)
        .execute(&db)
        .await?;
    sqlx::query("UPDATE custody.members SET epoch=3 WHERE universe=$1 AND root=1 AND category=1 AND member=1")
        .bind(u).execute(&db).await?;
    let prior = dest.hash().to_vec();
    assert!(
        dest.notify(&second, true)
            .await
            .unwrap_err()
            .to_string()
            .contains("custody mismatch")
    );
    assert_eq!(dest.hash(), prior);
    assert_eq!(dest.pending(1).await?, vec![second.clone()]);
    sqlx::query("UPDATE custody.members SET epoch=2 WHERE universe=$1 AND root=1 AND category=1 AND member=1")
        .bind(u).execute(&db).await?;
    assert!(matches!(
        dest.notify(&second, true).await?,
        Disposition::Installed { .. }
    ));
    let result = reconcile(&db, u).await?;
    assert_eq!((result.installed, result.members), (1, 20));
    let other = "compatibility";
    let mut a = writer(&db, other, district(SOURCE, 1, route.clone())).await?;
    let _z = writer(
        &db,
        other,
        district(
            DEST,
            0,
            Route {
                law: Law::Jump(Box::new(jump())),
                on_failure: Failure::DeliverDisabled,
            },
        ),
    )
    .await?;
    let trial = a.commit(&[claim(), depart()]).await.unwrap_err();
    assert!(trial.to_string().contains("INCOMPATIBLE_DESTINATION"));
    assert_eq!(a.state().tick, 0);
    assert!(a.state().model.book(1).is_some());
    assert!(disposition(&db, other, "1-depart").await?.is_none());
    assert!(
        writer(&db, other, district(SOURCE, 2, route.clone()))
            .await
            .is_err()
    );
    assert!(
        writer(&db, other, district("duplicate", 1, route))
            .await
            .is_err()
    );
    assert_eq!(reconcile(&db, other).await?.domains, 2);
    Ok(())
}

#[tokio::test]
#[ignore = "private postgres"]
async fn exact_transit_power_exhaustion_has_one_disposition_per_child() -> Result<()> {
    let db = connect().await?;
    for (u, on_failure) in [
        ("wreck", Failure::Retire),
        ("recover", Failure::DeliverDisabled),
    ] {
        let route = Route {
            law: drift().law,
            on_failure,
        };
        let mut src = district(SOURCE, 1, route.clone());
        let mut dst = district(DEST, 0, route);
        for world in [&mut src, &mut dst] {
            let p = &mut world.model.physical;
            let h = p.definitions.get_mut(&1).unwrap();
            h.bus.ports.get_mut(&h.source).unwrap().units = 7_000;
            if let Some(r) = p.rigs.get_mut(&1) {
                r.bus = h.bus.clone();
            }
        }
        let mut a = writer(&db, u, src.clone()).await?;
        let mut z = writer(&db, u, dst.clone()).await?;
        let b = src.model.book(1).unwrap();
        let fx = a
            .commit(&[
                claim(),
                pilot(),
                start(b),
                deal(b, 8, 620_000),
                accept(8),
                depart(),
            ])
            .await?;
        assert_eq!(fx.receipts[5].outcome, "DEPARTED");
        z.catch_up(29).await?;
        let n = z.pending(1).await?.remove(0);
        let status = z.notify(&n, true).await?;
        let mut restart = writer(&db, u, dst).await?;
        assert_eq!(restart.notify(&n, false).await?, status);
        let events = restart.recent(1, 64).await?;
        let original: Vec<gravity_authority::Event> = events
            .iter()
            .filter(|e| e.kind == "IN_TRANSIT")
            .map(|e| decode(&e.detail).unwrap())
            .collect();
        let failure = original
            .iter()
            .find(|e| e.kind == "POWER_LOST")
            .context("power trip")?;
        assert_eq!(failure.at_us, E + 338_850);
        let burn = original
            .iter()
            .find(|e| e.kind == "INTERRUPTED")
            .context("burn interruption")?;
        let r: gravity_flight::Record = decode(&burn.detail)?;
        assert!(r.spent_mg > 0);
        assert_eq!(r.reason, "FEED_LOST");
        let report = reconcile(&db, u).await?;
        assert_eq!(report.electrical_spent_mj, 7_000);
        assert_eq!(report.fuel_spent_mg, u128::from(r.spent_mg));
        match on_failure {
            Failure::Retire => {
                assert_eq!(
                    status,
                    Disposition::Retired {
                        at_us: E + 350_000,
                        entity: 1,
                        epoch: 3
                    }
                );
                assert!(restart.state().model.physical.rigs.is_empty());
                assert_eq!((report.retired, report.active_claims), (1, 0));
                let count: i64 = sqlx::query_scalar(
                    "SELECT count(*) FROM custody.members WHERE universe=$1 AND retired",
                )
                .bind(u)
                .fetch_one(&db)
                .await?;
                assert_eq!(count, 10);
            }
            Failure::DeliverDisabled => {
                let world = &restart.state().model;
                assert!(world.physical.rigs[&1].failed);
                assert!(!world.physical.fleet.ships[&1].vehicle.connected());
                assert_eq!(
                    world.book(1).unwrap().claim(Id(9))?.status,
                    Status::Interrupted
                );
                assert_eq!(world.book(1).unwrap().claim(Id(9))?.delivered(), 4);
                assert_eq!((report.installed, report.active_claims), (1, 1));
                restart.catch_up(40).await?;
                assert_eq!(
                    restart.state().model.book(1).unwrap().claim(Id(8))?.status,
                    Status::Completed
                );
            }
        }
        println!(
            "{} power_lost_us={} {}",
            u,
            failure.at_us - E,
            serde_json::to_string(&report)?
        );
    }
    Ok(())
}

// A SQL trigger stalls the child in the last statement of the journal hook.
// The child cannot have sent COMMIT. The post-commit kill instead waits for a
// filesystem marker after the writer returns, before any caller gets a reply.
#[cfg(unix)]
mod faults {
    use super::*;
    use anyhow::{bail, ensure};
    use sqlx::postgres::{PgConnectOptions, PgPoolOptions};
    use std::{
        os::unix::process::ExitStatusExt,
        path::PathBuf,
        process::{Child, Command, Stdio},
        time::{Duration, Instant},
    };

    const U: &str = "crash";
    const CHILD: &str = "GRAVITY_CUSTODY_CRASH_PHASE";
    const STAGE: &str = "GRAVITY_CUSTODY_CRASH_STAGE";
    fn gate() -> Result<PathBuf> {
        Ok(std::env::var("GRAVITY_PG_DIR")?.into())
    }
    fn name(phase: &str) -> (&'static str, u32) {
        match phase {
            "trade" | "settle" | "departure" => (SOURCE, 1),
            "waiting" | "arrival" => (DEST, 0),
            _ => panic!("invalid phase"),
        }
    }
    fn world(phase: &str) -> Domain<District> {
        let (d, n) = name(phase);
        district(d, n, drift())
    }
    fn inputs(b: &Book) -> Vec<Sealed<District>> {
        vec![
            claim(),
            pilot(),
            start(b),
            deal(b, 7, 110_000),
            deal(b, 8, 130_000),
            accept(7),
            accept(8),
        ]
    }
    async fn run_child(phase: &str) -> Result<()> {
        let db = connect().await?;
        let mut w = writer(&db, U, world(phase)).await?;
        match phase {
            "trade" => {
                let fx = w.commit(&inputs(w.state().model.book(1).unwrap())).await?;
                assert_eq!(fx.receipts[5].outcome, "APPLIED");
                assert_eq!(fx.receipts[6].outcome, "STALE_VERSION");
            }
            "settle" => {
                w.commit(&[]).await?;
            }
            "departure" => {
                assert_eq!(w.commit(&[depart()]).await?.receipts[0].outcome, "DEPARTED");
            }
            "waiting" | "arrival" => {
                let n = w.pending(1).await?.remove(0);
                let result = w.notify(&n, phase == "arrival").await?;
                assert_eq!(result.terminal(), phase == "arrival");
            }
            _ => unreachable!(),
        }
        ensure!(std::env::var(STAGE)? == "after", "unblocked before COMMIT");
        std::fs::write(gate()?.join(format!("committed-{phase}")), w.hash())?;
        std::thread::park_timeout(Duration::from_secs(45));
        bail!("fault controller failed to terminate committed writer")
    }
    struct Guard(Child);
    impl Drop for Guard {
        fn drop(&mut self) {
            let _ = self.0.kill();
            let _ = self.0.wait();
        }
    }
    async fn kill(db: &PgPool, phase: &str, before: bool) -> Result<()> {
        let stage = if before { "before" } else { "after" };
        let mut lock = db.begin().await?;
        if before {
            sqlx::query("SELECT pg_advisory_xact_lock(6173625,112)")
                .execute(&mut *lock)
                .await?;
        }
        let mut child = Guard(
            Command::new(std::env::current_exe()?)
                .args([
                    "--ignored",
                    "--exact",
                    "faults::sigkill_around_five_boundaries_and_restore",
                    "--nocapture",
                    "--test-threads=1",
                ])
                .env(CHILD, phase)
                .env(STAGE, stage)
                .stdout(Stdio::null())
                .stderr(Stdio::inherit())
                .spawn()?,
        );
        let marker = gate()?.join(format!("committed-{phase}"));
        let started = Instant::now();
        loop {
            ensure!(
                child.0.try_wait()?.is_none(),
                "child exited early at {phase}/{stage}"
            );
            let ready = if before {
                sqlx::query_scalar::<_, bool>(
                    "SELECT EXISTS(SELECT 1 FROM pg_locks
                    WHERE locktype='advisory' AND classid=6173625 AND objid=112 AND NOT granted)",
                )
                .fetch_one(db)
                .await?
            } else {
                marker.is_file()
            };
            if ready {
                break;
            }
            ensure!(
                started.elapsed() < Duration::from_secs(30),
                "timed out at {phase}/{stage}"
            );
            tokio::time::sleep(Duration::from_millis(8)).await;
        }
        child.0.kill()?;
        let result = child.0.wait()?;
        assert_eq!(result.signal(), Some(9));
        lock.rollback().await?;
        // Wait for the abandoned transaction's session to release the fence.
        let domain = name(phase).0;
        let row: Vec<u8> = sqlx::query_scalar(
            "SELECT digest FROM gravity.frontier WHERE universe=$1 AND domain=$2 FOR UPDATE",
        )
        .bind(U)
        .bind(domain)
        .fetch_one(db)
        .await?;
        if !before {
            assert_eq!(std::fs::read(marker)?, row);
        }
        println!("SIGKILL {domain} {stage} {phase}");
        Ok(())
    }
    async fn both(db: &PgPool, phase: &str) -> Result<Writer> {
        let prior = reconcile(db, U).await?;
        kill(db, phase, true).await?;
        assert_eq!(reconcile(db, U).await?, prior);
        kill(db, phase, false).await?;
        let recovered = writer(db, U, world(phase)).await?;
        let report = reconcile(db, U).await?;
        assert_eq!(report.replayed, prior.replayed + 1);
        Ok(recovered)
    }
    async fn clean_restore(db: &PgPool) -> Result<PgPool> {
        let parent = gate()?;
        let path = parent.join("in-transit.dump");
        let prepare = |program: &str| {
            let mut command = Command::new(program);
            command
                .env_clear()
                .env("PATH", std::env::var_os("PATH").unwrap())
                .arg("--host")
                .arg(&parent)
                .args([
                    "--port",
                    "5432",
                    "--username",
                    "gravity",
                    "--no-owner",
                    "--no-acl",
                    "--no-password",
                ]);
            command
        };
        ensure!(
            prepare("pg_dump")
                .args([
                    "--format=custom",
                    "--schema=gravity",
                    "--schema=custody",
                    "--file"
                ])
                .arg(&path)
                .arg("postgres")
                .status()?
                .success(),
            "backup failed"
        );
        sqlx::query("CREATE DATABASE custody_restore")
            .execute(db)
            .await?;
        ensure!(
            prepare("pg_restore")
                .args([
                    "--exit-on-error",
                    "--single-transaction",
                    "--dbname=custody_restore"
                ])
                .arg(&path)
                .status()?
                .success(),
            "restore failed"
        );
        let options = PgConnectOptions::new()
            .socket(&parent)
            .username("gravity")
            .database("custody_restore")
            .port(5432)
            .options([("search_path", "gravity,pg_catalog")]);
        let restored = PgPoolOptions::new()
            .max_connections(4)
            .connect_with(options)
            .await?;
        assert_eq!(reconcile(&restored, U).await?, reconcile(db, U).await?);
        println!(
            "restored waiting ticket in fresh database from {} byte private archive",
            std::fs::metadata(path)?.len()
        );
        Ok(restored)
    }

    #[tokio::test]
    #[ignore = "private postgres and Unix child process faults"]
    async fn sigkill_around_five_boundaries_and_restore() -> Result<()> {
        if let Ok(phase) = std::env::var(CHILD) {
            return run_child(&phase).await;
        }
        let db = connect().await?;
        let a = writer(&db, U, world("trade")).await?;
        let mut z = writer(&db, U, world("arrival")).await?;
        sqlx::raw_sql("CREATE FUNCTION custody.before_cut() RETURNS trigger LANGUAGE plpgsql AS $$
            BEGIN
                IF NEW.universe='crash' THEN PERFORM pg_advisory_xact_lock(6173625,112); END IF;
                RETURN NEW;
            END $$;
            CREATE TRIGGER stall BEFORE UPDATE OF chain ON custody.domains FOR EACH ROW EXECUTE FUNCTION custody.before_cut()")
            .execute(&db).await?;
        let mut traded = both(&db, "trade").await?;
        let uncertain = traded
            .commit(&inputs(a.state().model.book(1).unwrap()))
            .await?;
        assert_eq!(uncertain.receipts[5].outcome, "APPLIED");
        assert_eq!(uncertain.receipts[6].outcome, "STALE_VERSION");
        assert!(uncertain.events.is_empty());
        assert_eq!(traded.state().tick, 1);
        traded.catch_up(6).await?;
        let mut paid = both(&db, "settle").await?;
        assert_eq!(
            paid.state()
                .model
                .book(1)
                .unwrap()
                .account(Id(4))?
                .balance(2),
            7_000
        );
        paid.catch_up(24).await?;
        assert!(
            paid.state().model.physical.fleet.ships[&1]
                .vehicle
                .active()
                .unwrap()
                .2
                > 0
        );
        let mut departed = both(&db, "departure").await?;
        assert_eq!(
            departed.commit(&[depart()]).await?.receipts[0].outcome,
            "DEPARTED"
        );
        assert!(departed.state().model.physical.rigs.is_empty());
        assert!(paid.commit(&[]).await.is_err());
        let first = z.pending(1).await?.remove(0);
        z.catch_up(49).await?;
        let mut delayed = both(&db, "waiting").await?;
        let second = delayed.pending(1).await?.remove(0);
        assert_eq!(second.revision, 2);
        assert!(!delayed.notify(&first, false).await?.terminal());
        let restored = clean_restore(&db).await?;
        delayed.catch_up(59).await?;
        let mut installed = both(&db, "arrival").await?;
        let d = installed.notify(&first, true).await?;
        assert!(d.terminal());
        assert_eq!(installed.notify(&second, false).await?, d);
        let mut twin = writer(&restored, U, world("arrival")).await?;
        twin.catch_up(59).await?;
        assert_eq!(twin.notify(&second, true).await?, d);
        assert_eq!(twin.hash(), installed.hash());
        for w in [&mut installed, &mut twin] {
            w.catch_up(125).await?;
        }
        assert_eq!(twin.hash(), installed.hash());
        let report = reconcile(&db, U).await?;
        assert_eq!(report, reconcile(&restored, U).await?);
        assert_eq!(
            (
                report.installed,
                report.postings,
                report.expired_claims,
                report.active_claims
            ),
            (1, 26, 1, 0)
        );
        println!(
            "post-restore equal digest at tick 125 {}",
            serde_json::to_string(&report)?
        );
        Ok(())
    }
}

#[test]
fn only_parties_see_terms_and_private_command_ids_never_cross_accounts() {
    let initial = district(SOURCE, 1, drift());
    let b = initial.model.book(1).unwrap();
    let (world, fx) = initial.propose(&[deal(b, 77, 25_000), accept(77)]).unwrap();
    let view = world.model.inventory(2, 1).unwrap();
    assert_eq!(view.claims[&Id(77)].signed, [1, 2].into());
    assert!(!view.accounts.contains_key(&Id(1)));
    assert!(world.model.inventory(42, 1).is_none());
    assert!(world.model.inventory(42, 2).is_none());
    for e in fx.events {
        if e.actor == 2 {
            assert_ne!(e.cause, "offer-77");
        }
        if e.actor == 1 {
            assert_ne!(e.cause, "accept-77");
        }
    }
    let (_, fx) = world.propose(&[]).unwrap();
    let recipients = fx
        .events
        .iter()
        .filter(|e| e.kind == "COMPLETED")
        .map(|e| e.actor)
        .collect::<Vec<_>>();
    assert_eq!(recipients, [1, 2]);
}

#[tokio::test]
#[ignore = "private postgres"]
async fn repeated_bidirectional_transfer_keeps_one_identity_and_measures_hot_commits() -> Result<()>
{
    use std::time::Instant;
    for run in 0..3 {
        let db = connect().await?;
        let u = format!("return-{run}");
        let route = Route {
            law: Law::Drift {
                duration_us: 1,
                cost_mj: 223,
            },
            on_failure: Failure::DeliverDisabled,
        };
        let mut from = writer(&db, &u, district(SOURCE, 1, route.clone())).await?;
        let mut to = writer(&db, &u, district(DEST, 0, route)).await?;
        let mut departure_us = vec![];
        let mut arrival_us = vec![];
        let mut first = None;
        for i in 0..34u64 {
            let epoch = 2 * i + 1;
            let b = from.state().model.book(1).unwrap();
            let (src, dst) = if i % 2 == 0 { (1, 2) } else { (2, 1) };
            let batch = b.quote(
                vec![Leg {
                    from: Id(src),
                    to: Id(dst),
                    unit: 1,
                    amount: 1,
                }],
                vec![],
            )?;
            let mut commands = [
                claim(),
                stock(1, "shift", Stock::Exchange(batch)),
                command(
                    1,
                    "depart",
                    flight_slot(1),
                    Op::Invoke(Action::Depart {
                        destination: to.key().domain.clone(),
                    }),
                ),
            ];
            for item in &mut commands {
                let Input::Command(c) = item else {
                    unreachable!()
                };
                c.issue = format!("generation-{i}");
                c.order.lease = c.issue.clone();
                c.order.epoch = epoch;
                c.order.id.push_str(&format!("-{i}"));
            }
            let started = Instant::now();
            let result = from.commit(&commands).await?;
            if i > 1 {
                departure_us.push(started.elapsed().as_micros());
            }
            assert_eq!(result.receipts[2].outcome, "DEPARTED");
            let mut n = to.pending(1).await?.remove(0);
            if i == 0 {
                first = Some(n.clone());
            }
            if i == 0 && run == 0 {
                to.catch_up(245).await?;
                let Disposition::Waiting { reason, notice } = to.notify(&n, true).await? else {
                    unreachable!()
                };
                assert_eq!(reason, "CATCHING_UP");
                assert!(to.state().model.book(1).is_none());
                n = notice;
            } else {
                to.catch_up(from.state().tick).await?;
            }
            let started = Instant::now();
            let installed = to.notify(&n, true).await?;
            if i > 1 {
                arrival_us.push(started.elapsed().as_micros());
            }
            assert_eq!(
                installed,
                Disposition::Installed {
                    entity: 1,
                    epoch: epoch + 2,
                    at_us: to.state().now
                }
            );
            if i % 2 == 0 {
                let old = to.notify(first.as_ref().unwrap(), true).await?;
                assert!(matches!(old, Disposition::Installed { epoch: 3, .. }));
                assert_eq!(to.state().model.physical.fleet.ships[&1].epoch, epoch + 2);
            }
            assert_eq!(
                to.state().model.book(1).unwrap().account(Id(1))?.balance(1),
                64 - (1 - i % 2)
            );
            assert!(from.state().model.book(1).is_none());
            std::mem::swap(&mut from, &mut to);
        }
        let summary = reconcile(&db, &u).await?;
        assert_eq!(
            (
                summary.members,
                summary.installed,
                summary.postings,
                summary.waiting
            ),
            (10, 34, 34, 0)
        );
        assert_eq!(summary.departure_cost_mj, 34 * 223);
        println!(
            "timing {}",
            serde_json::json!({"run":run,"departure_us":departure_us,"arrival_us":arrival_us})
        );
    }
    Ok(())
}
