use gravity_authority::{Domain, Input, Op, Order, Request, Session};
use gravity_exchange::{
    Action, Actor, Error, Id, LimitOrder, Market, RULES, Side, example, exchange_slot,
};
use gravity_store::{Journal, Key};
const E: i64 = 9_007_199_254_740_993;
const SHIP: Id = Id(101);
fn genesis() -> Domain<Market> {
    Domain::new(
        E,
        1,
        Market::new(example::scenario().unwrap().profile, E).unwrap(),
    )
    .unwrap()
}
fn request(actor: Actor, id: &str, action: Action) -> Request<Action> {
    Request {
        session: Session {
            actor,
            id: format!("session-{actor}"),
        },
        order: Order {
            id: id.into(),
            slot: exchange_slot(actor),
            epoch: 1,
            config: 1,
            lease: String::new(),
            expires_us: E + 91_000_000,
            op: Op::Invoke(action),
        },
        issue: String::new(),
        rtt_us: 1_000,
    }
}
fn trade(side: Side, lots: u64) -> Action {
    Action::Place(LimitOrder {
        site: Id(10),
        good: 5,
        side,
        lots,
        limit_micro: 2_000_000,
        expires_us: E + 4_100_001,
    })
}
fn start() -> Vec<Input<Action, ()>> {
    let mut forged = request(1, "fake", trade(Side::Buy, 1));
    forged.order.slot = exchange_slot(3);
    let mut stale = request(1, "stale", trade(Side::Buy, 1));
    stale.order.epoch = 2;
    vec![
        Input::Command(request(3, "ask", trade(Side::Sell, 3))),
        Input::Command(request(1, "bid", trade(Side::Buy, 2))),
        Input::Command(request(
            1,
            "work",
            Action::Refuel {
                ship: SHIP,
                lots: 10,
                max_price_micro: 1_000_000,
            },
        )),
        Input::Command(forged),
        Input::Command(stale),
    ]
}
#[test]
fn authority_issues_scoped_effects_and_exact_interior_deadlines() {
    let (mut d, fx) = genesis().propose(&start()).unwrap();
    assert_eq!(
        fx.receipts
            .iter()
            .map(|r| r.outcome.as_str())
            .collect::<Vec<_>>(),
        ["APPLIED", "APPLIED", "APPLIED", "FORBIDDEN", "STALE_OWNER"]
    );
    let maker = fx.events.iter().find(|e| e.kind == "MAKER_FILL").unwrap();
    assert_eq!(maker.actor, 3);
    assert_eq!(maker.cause, "");
    assert_eq!(maker.detail, 2u64.to_le_bytes());
    assert!(fx.events.iter().all(|e| [1, 3].contains(&e.actor)));
    let mut events = vec![];
    for _ in 0..4 {
        let (next, fx) = d.propose(&[]).unwrap();
        events.extend(fx.events);
        d = next;
    }
    assert_eq!(
        events
            .iter()
            .map(|e| (e.at_us - E, e.kind.as_str()))
            .collect::<Vec<_>>(),
        [
            (2_428_572, "SERVICE_COMPLETE"),
            (4_100_001, "ORDER_EXPIRED")
        ]
    );
    assert_eq!(d.model.view(1).unwrap().available_micro, 45_000_000);
    assert_eq!(d.model.view(3).unwrap().stores[&Id(10)][&5], 1);
    assert_eq!(d.model.audit().unwrap().commands, 3);
}
#[tokio::test]
#[ignore = "uses apps/host/disposable.sh with a private PostgreSQL cluster"]
async fn partial_service_recovery_retries_fences_and_full_sql_replay() {
    let pool = gravity_store::connect().await.unwrap();
    let key = Key::new("exchange-route", "port-pair").unwrap();
    let mut old = Journal::acquire(pool.clone(), key.clone(), RULES, genesis())
        .await
        .unwrap();
    let fx = old.commit(&start()).await.unwrap();
    old.commit(&[]).await.unwrap();
    let partial = old.state().model.view(1).unwrap();
    assert_eq!(
        (partial.ships[&SHIP].fuel_lots, partial.service_held_micro),
        (15, 300_000)
    );
    let mut current = Journal::acquire(pool.clone(), key.clone(), RULES, genesis())
        .await
        .unwrap();
    assert_eq!(old.hash(), current.hash());
    assert!(old.commit(&[]).await.is_err());
    let retry = request(1, "bid", trade(Side::Buy, 2));
    assert_eq!(
        current.lookup(1, &retry.order).await.unwrap(),
        Some(fx.receipts[1].clone())
    );
    let altered = request(1, "bid", trade(Side::Buy, 3));
    assert_eq!(
        current
            .lookup(1, &altered.order)
            .await
            .unwrap()
            .unwrap()
            .outcome,
        "ID_CONFLICT"
    );
    let before = current.hash().to_owned();
    assert!(current.commit(&[Input::Command(retry)]).await.is_err());
    assert_eq!(current.hash(), before);
    let failed = request(1, "redock", Action::Deliver { contract: Id(999) });
    let jump = request(
        1,
        "departure",
        Action::Launch {
            ship: SHIP,
            to: Id(20),
            max_price_micro: 3_000_000,
            sponsor: None,
        },
    );
    let fx = current
        .commit(&[Input::Command(jump), Input::Command(failed)])
        .await
        .unwrap();
    assert_eq!(fx.receipts[0].outcome, "APPLIED");
    assert_eq!(fx.receipts[1].outcome, Error::Unavailable.code());
    assert_eq!(fx.events[0].kind, "SERVICE_COMPLETE");
    assert_eq!(fx.events[0].at_us, E + 2_428_572);
    for _ in 3..65 {
        current.commit(&[]).await.unwrap();
    }
    let mail = current.recent(1, 64).await.unwrap();
    assert!(
        mail.iter()
            .any(|e| e.kind == "ARRIVED" && e.at_us == E + 10_000_000)
    );
    assert!(mail.iter().all(|e| e.actor == 1));
    let delivered = current.dispatch("exchange-test").await.unwrap();
    assert!(delivered > 0);
    assert_eq!(current.dispatch("exchange-test").await.unwrap(), 0);
    let packed = current.pack().await.unwrap();
    assert!(packed > 0);
    let (state, report) = gravity_store::inspect::<Market>(&pool, &key, RULES, true)
        .await
        .unwrap();
    let (fast, recovery) = gravity_store::inspect::<Market>(&pool, &key, RULES, false)
        .await
        .unwrap();
    assert_eq!(state.model, current.state().model);
    assert_eq!(state.model, fast.model);
    assert_eq!(report.digest, current.hash());
    assert_eq!(report.replayed, 65);
    assert_eq!(recovery.replayed, 5);
    assert_eq!(report.actions, 7);
    let audit = state.model.audit().unwrap();
    assert_eq!((audit.fills, audit.voyages, audit.rejected), (1, 1, 1));
    println!(
        "SQL full={} tail={} packed={} delivered={} audit={}",
        report.replayed,
        recovery.replayed,
        packed,
        delivered,
        serde_json::to_string(&audit).unwrap()
    );
}
