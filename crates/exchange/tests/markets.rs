use gravity_exchange::*;
const E: i64 = 9_007_199_254_740_993;
const SHIP: Id = Id(101);
const YARD: Id = Id(10);
const HAB: Id = Id(20);
fn profile() -> Profile {
    example::scenario().unwrap().profile
}
fn market() -> Market {
    Market::new(profile(), E).unwrap()
}
fn limit(side: Side, site: Id, lots: u64, limit_micro: u64) -> Action {
    Action::Place(LimitOrder {
        side,
        site,
        lots,
        limit_micro,
        good: 5,
        expires_us: E + 1_000_000,
    })
}
fn ask(lots: u64, price: u64) -> Action {
    limit(Side::Sell, YARD, lots, price)
}
fn bid(lots: u64, price: u64) -> Action {
    limit(Side::Buy, YARD, lots, price)
}
fn ship(good: u32, lots: u64) -> Action {
    Action::Load {
        ship: SHIP,
        good,
        lots,
    }
}
fn launch(to: Id) -> Action {
    Action::Launch {
        ship: SHIP,
        to,
        max_price_micro: 5_000_000,
        sponsor: None,
    }
}
fn terms() -> Terms {
    Terms {
        kind: Kind::Freight { origin: YARD },
        destination: HAB,
        good: 3,
        lots: 2,
        reward_micro: 8_000_000,
        collateral_micro: 4_000_000,
        accept_by_us: E + 5_000_000,
        deliver_by_us: E + 12_000_000,
    }
}
fn apply(m: &mut Market, actor: Actor, id: &str, a: Action) -> Outcome {
    m.execute(actor, id, &a).unwrap()
}
#[test]
fn local_price_time_priority_refund_partial_cancel_and_retry() {
    let mut m = market();
    let genesis = m.audit().unwrap().totals;
    apply(&mut m, 3, "older", ask(1, 5));
    apply(&mut m, 2, "newer", ask(2, 5));
    apply(&mut m, 3, "cheaper", ask(2, 4));
    apply(&mut m, 3, "remote", limit(Side::Sell, HAB, 1, 1));
    let own = m.view(1).unwrap();
    assert!(own.own_orders.is_empty() && own.ships.len() == 1);
    assert_eq!(own.depth.len(), 3);
    assert_eq!(own.depth[1].lots, 3);
    let action = bid(4, 8);
    let receipt = apply(&mut m, 1, "buy", action.clone());
    let Outcome::Order {
        fills, remaining, ..
    } = receipt.clone()
    else {
        panic!()
    };
    assert_eq!(remaining, 0);
    assert_eq!(
        fills
            .iter()
            .map(|f| (f.maker.0, f.lots, f.lot_price_micro))
            .collect::<Vec<_>>(),
        [(3, 2, 4), (1, 1, 5), (2, 1, 5)]
    );
    let actor = m.view(1).unwrap();
    assert_eq!(actor.available_micro, 50_000_000 - 18);
    assert_eq!(actor.escrow_micro, 0);
    assert_eq!(actor.stores[&YARD][&5], 4);
    assert!(actor.stores[&HAB].is_empty());
    assert_eq!(m.view(2).unwrap().own_orders[&Id(2)].remaining, 1);
    let state = m.clone();
    assert_eq!(m.execute(1, "buy", &action), Ok(receipt.clone()));
    assert_eq!(m.execute(1, "buy", &bid(4, 9)), Err(Error::Conflict));
    assert_eq!(m, state);
    assert_eq!(
        m.execute(1, "cancel-other", &Action::CancelOrder { order: Id(2) }),
        Err(Error::Access)
    );
    apply(&mut m, 1, "partial", bid(3, 6));
    assert_eq!(m.view(1).unwrap().escrow_micro, 12);
    apply(&mut m, 1, "cancel", Action::CancelOrder { order: Id(6) });
    assert_eq!(m.view(1).unwrap().escrow_micro, 0);
    let events = m.advance(E + 1_000_000).unwrap();
    assert_eq!(events.len(), 1);
    assert_eq!(events[0].reference, Id(4));
    assert_eq!(m.execute(1, "buy", &action), Ok(receipt));
    assert_eq!(m.audit().unwrap().totals, genesis);
}
#[test]
fn self_cross_after_partial_match_rolls_back_the_entire_batch() {
    let mut m = market();
    apply(&mut m, 3, "sell", ask(1, 5));
    apply(&mut m, 1, "buy", bid(1, 5));
    apply(&mut m, 3, "cheap", ask(1, 6));
    apply(&mut m, 1, "my-ask", ask(1, 7));
    let before = [m.view(1).unwrap(), m.view(3).unwrap()];
    assert_eq!(m.execute(1, "wash", &bid(2, 10)), Err(Error::SelfTrade));
    assert_eq!([m.view(1).unwrap(), m.view(3).unwrap()], before);
    apply(&mut m, 1, "withdraw", Action::CancelOrder { order: Id(4) });
    assert_eq!(m.execute(1, "wash", &bid(2, 10)), Err(Error::SelfTrade));
    assert_eq!(m.audit().unwrap().fills, 1);
    assert_eq!(
        m.execute(2, "huge", &bid(u64::MAX, u64::MAX)),
        Err(Error::Overflow)
    );
    assert_eq!(
        m.execute(1, "broke", &bid(1, 50_000_000)),
        Err(Error::Funds)
    );
    assert_eq!(m.view(999), Err(Error::Access));
}
#[test]
fn marketable_sell_takes_highest_bid_first_and_expiry_returns_only_unfilled_credit() {
    let mut m = market();
    apply(&mut m, 1, "bid-a", bid(2, 50));
    apply(&mut m, 2, "bid-b", bid(1, 70));
    let Outcome::Order { fills, .. } = apply(&mut m, 3, "sell", ask(2, 40)) else {
        panic!()
    };
    assert_eq!(
        fills.iter().map(|f| f.lot_price_micro).collect::<Vec<_>>(),
        [70, 50]
    );
    assert_eq!(m.view(1).unwrap().escrow_micro, 50);
    m.advance(E + 999_999).unwrap();
    assert_eq!(m.view(1).unwrap().escrow_micro, 50);
    m.advance(E + 1_000_000).unwrap();
    assert_eq!(m.view(1).unwrap().available_micro, 50_000_000 - 50);
    assert_eq!(m.view(1).unwrap().escrow_micro, 0);
    assert_eq!(m.execute(1, "late", &bid(1, 2)), Err(Error::Deadline));
    assert_eq!(m.audit().unwrap().active_orders, 0);
}
#[test]
fn service_locks_supply_and_funds_interrupts_and_accounts_for_elapsed_work() {
    let mut m = market();
    let refuel = |ship, lots| Action::Refuel {
        ship,
        lots,
        max_price_micro: 1_000_000,
    };
    apply(&mut m, 1, "pump", refuel(SHIP, 10));
    assert_eq!(m.view(1).unwrap().available_micro, 49_000_000);
    assert_eq!(m.view(4).unwrap().service_held_lots[&YARD], 10);
    assert_eq!(
        m.execute(1, "empty-wallet", &bid(1, 50_000_000)),
        Err(Error::Funds)
    );
    let offer = Action::Place(LimitOrder {
        side: Side::Sell,
        site: YARD,
        lots: 91,
        limit_micro: 1,
        good: 2,
        expires_us: E + 9_000_000,
    });
    assert_eq!(m.execute(4, "sell-protected", &offer), Err(Error::Funds));
    assert_eq!(m.execute(3, "queue", &refuel(Id(303), 1)), Err(Error::Busy));
    assert_eq!(
        m.execute(3, "cut-hose", &Action::StopService { ship: SHIP }),
        Err(Error::Access)
    );
    assert_eq!(m.execute(1, "early", &launch(HAB)), Err(Error::Busy));
    m.advance(E + 428_571).unwrap();
    assert_eq!(m.view(1).unwrap().ships[&SHIP].fuel_lots, 10);
    m.advance(E + 428_572).unwrap();
    let at = m.view(1).unwrap();
    assert_eq!(at.ships[&SHIP].fuel_lots, 11);
    assert_eq!(at.service_held_micro, 700_000);
    apply(&mut m, 1, "stop", Action::StopService { ship: SHIP });
    assert_eq!(m.view(1).unwrap().available_micro, 49_700_000);
    assert_eq!(m.view(4).unwrap().stores[&YARD][&2], 97);
    apply(&mut m, 1, "restart", refuel(SHIP, 7));
    let mut replay: Market = bincode::deserialize(&bincode::serialize(&m).unwrap()).unwrap();
    for i in 1..100 {
        replay.advance(E + 428_572 + i * 10_000).unwrap();
    }
    let result = m.advance(E + 1_428_572).unwrap();
    assert_eq!(result, replay.advance(E + 1_428_572).unwrap());
    assert_eq!(result[0].kind, EventKind::ServiceComplete);
    assert_eq!(m.view(1).unwrap(), replay.view(1).unwrap());
    assert_eq!(m.audit().unwrap().totals, replay.audit().unwrap().totals);
    assert_eq!(m.view(1).unwrap().available_micro, 49_000_000);
}
#[test]
fn freight_sealed_until_delivery_and_default_in_place_at_exclusive_deadline() {
    let mut m = market();
    apply(&mut m, 2, "contract", Action::Offer(terms()));
    let accept = Action::Accept {
        contract: Id(1),
        ship: SHIP,
    };
    apply(&mut m, 1, "bind", accept.clone());
    assert_eq!(m.view(1).unwrap().ships[&SHIP].sealed[&3], 2);
    assert_eq!(
        m.execute(
            3,
            "steal",
            &Action::Accept {
                contract: Id(1),
                ship: Id(303)
            }
        ),
        Err(Error::Stale)
    );
    assert_eq!(
        m.execute(2, "renege", &Action::CancelOffer { contract: Id(1) }),
        Err(Error::Stale)
    );
    assert_eq!(
        m.execute(
            1,
            "leak",
            &Action::Unload {
                ship: SHIP,
                good: 3,
                lots: 1
            }
        ),
        Err(Error::Funds)
    );
    assert_eq!(
        m.execute(1, "stay", &Action::Deliver { contract: Id(1) }),
        Err(Error::Unavailable)
    );
    apply(&mut m, 1, "out", launch(HAB));
    assert_eq!(m.execute(1, "mid-flight", &ship(4, 1)), Err(Error::Busy));
    m.advance(E + 11_999_999).unwrap();
    let mut completed = m.clone();
    let proof = apply(
        &mut completed,
        1,
        "receipt",
        Action::Deliver { contract: Id(1) },
    );
    assert_eq!(
        apply(
            &mut completed,
            1,
            "receipt",
            Action::Deliver { contract: Id(1) }
        ),
        proof
    );
    assert_eq!(completed.view(2).unwrap().stores[&HAB][&3], 2);
    assert_eq!(
        completed.view(1).unwrap().sponsors[0].qualifying,
        vec![Id(1)]
    );
    let events = m.advance(E + 12_000_000).unwrap();
    assert_eq!(events.iter().map(|e| e.actor).collect::<Vec<_>>(), [2, 1]);
    assert_eq!(
        m.execute(1, "late", &Action::Deliver { contract: Id(1) }),
        Err(Error::Stale)
    );
    let carrier = m.view(1).unwrap();
    assert_eq!(carrier.ships[&SHIP].cargo[&3], 2);
    assert!(carrier.ships[&SHIP].sealed.is_empty());
    assert!(carrier.sponsors[0].qualifying.is_empty());
    assert_eq!(m.view(2).unwrap().available_micro, 84_000_000);
    assert_eq!(m.audit().unwrap().defaults, 1);
    assert_eq!(m.audit().unwrap().totals, completed.audit().unwrap().totals);
}
#[test]
fn offers_cancel_expire_and_procurement_cannot_forge_freight_history() {
    let mut m = market();
    apply(&mut m, 2, "a", Action::Offer(terms()));
    apply(&mut m, 2, "b", Action::Offer(terms()));
    apply(&mut m, 2, "cancel", Action::CancelOffer { contract: Id(1) });
    assert_eq!(m.view(2).unwrap().stores[&YARD][&3], 8);
    m.advance(E + 5_000_000).unwrap();
    assert_eq!(m.view(2).unwrap().stores[&YARD][&3], 10);
    assert_eq!(m.view(2).unwrap().available_micro, 80_000_000);
    assert_eq!(
        m.execute(
            1,
            "stale",
            &Action::Accept {
                contract: Id(2),
                ship: SHIP
            }
        ),
        Err(Error::Stale)
    );
    let t = Terms {
        kind: Kind::Procurement,
        good: 4,
        destination: YARD,
        accept_by_us: E + 7_000_000,
        collateral_micro: 0,
        ..terms()
    };
    apply(&mut m, 2, "request", Action::Offer(t));
    apply(
        &mut m,
        1,
        "promise",
        Action::Accept {
            contract: Id(3),
            ship: SHIP,
        },
    );
    assert_eq!(
        m.execute(1, "lie", &Action::Deliver { contract: Id(3) }),
        Err(Error::Funds)
    );
    apply(&mut m, 1, "load", ship(4, 2));
    apply(&mut m, 1, "supply", Action::Deliver { contract: Id(3) });
    assert_eq!(m.quote(1, SHIP, HAB, Some(Id(90))), Err(Error::Ineligible));
    assert_eq!(m.view(2).unwrap().stores[&YARD][&4], 2);
    assert_eq!(m.audit().unwrap().deliveries, 1);
}
#[test]
fn salvage_exclusive_claim_release_expiry_stale_and_exhaustion() {
    let mut p = profile();
    p.vehicles.get_mut(&SHIP).unwrap().at = HAB;
    let mut m = Market::new(p, E).unwrap();
    let wreck = Id(70);
    apply(
        &mut m,
        3,
        "stake",
        Action::Claim {
            wreck,
            ship: Id(202),
        },
    );
    let claim = Action::Claim { wreck, ship: SHIP };
    assert_eq!(m.execute(1, "rival", &claim), Err(Error::Busy));
    assert_eq!(
        m.execute(
            1,
            "fake-release",
            &Action::Release {
                wreck,
                claim: Id(1)
            }
        ),
        Err(Error::Access)
    );
    m.advance(E + 2_000_000).unwrap();
    apply(&mut m, 1, "take", claim.clone());
    let recover = |id, lots| Action::Recover {
        wreck,
        claim: Id(id),
        good: 4,
        lots,
    };
    assert_eq!(m.execute(3, "old", &recover(1, 1)), Err(Error::Stale));
    assert_eq!(m.execute(1, "depart", &launch(YARD)), Err(Error::Busy));
    apply(&mut m, 1, "recover", recover(2, 1));
    apply(
        &mut m,
        1,
        "leave",
        Action::Release {
            wreck,
            claim: Id(2),
        },
    );
    apply(
        &mut m,
        3,
        "reclaim",
        Action::Claim {
            wreck,
            ship: Id(202),
        },
    );
    assert_eq!(m.execute(3, "too-much", &recover(3, 3)), Err(Error::Funds));
    assert_eq!(
        apply(&mut m, 3, "remaining", recover(3, 2)),
        Outcome::Salvage(Salvage::Exhausted)
    );
    assert_eq!(m.execute(1, "revive", &claim), Err(Error::Busy));
    assert_eq!(m.view(1).unwrap().ships[&SHIP].cargo[&4], 1);
    assert_eq!(m.view(3).unwrap().ships[&Id(202)].cargo[&4], 2);
    m.audit().unwrap();
}
#[test]
fn holds_tanks_launch_and_sponsor_guardrails() {
    let mut m = market();
    assert_eq!(m.execute(1, "bulky", &ship(4, 7)), Err(Error::Volume));
    assert_eq!(m.execute(2, "other", &ship(4, 1)), Err(Error::Access));
    assert_eq!(
        m.execute(
            1,
            "overflow",
            &Action::Refuel {
                ship: SHIP,
                lots: 57,
                max_price_micro: 9_000_000
            }
        ),
        Err(Error::Fuel)
    );
    let quote = m.quote(1, SHIP, HAB, None).unwrap();
    assert_eq!(
        (quote.wet_mg, quote.fuel_lots, quote.gross_micro),
        (908_000_000, 8, 1_817_200)
    );
    assert_eq!(
        m.execute(
            1,
            "slip",
            &Action::Launch {
                ship: SHIP,
                to: HAB,
                max_price_micro: quote.gross_micro - 1,
                sponsor: None
            }
        ),
        Err(Error::Stale)
    );
    assert_eq!(m.view(1).unwrap().available_micro, 50_000_000);
    apply(&mut m, 1, "launch", launch(HAB));
    m.advance(E + 7_000_000).unwrap();
    assert_eq!(m.quote(1, SHIP, YARD, None), Err(Error::Fuel));
    let report = example::route().unwrap();
    assert_eq!(report.audit.totals, m.audit().unwrap().totals);
    assert_eq!(
        (
            report.audit.spent_micro,
            report.audit.burned_lots,
            report.audit.burned_mg
        ),
        (1_200_000, 24, 24_000_000)
    );
    assert_eq!(report.available_micro[&1], 56_187_500);
    assert_eq!(report.available_micro[&5], 10_800_000);
    assert_eq!(
        report
            .decisions
            .iter()
            .filter_map(|d| d.result.as_ref().err().copied())
            .collect::<Vec<_>>(),
        [Error::Busy, Error::Capacity, Error::Ineligible]
    );
}
#[test]
fn sponsor_redeems_once_and_only_for_approved_cargo() {
    let mut m = market();
    apply(&mut m, 2, "first", Action::Offer(terms()));
    apply(
        &mut m,
        1,
        "accept",
        Action::Accept {
            contract: Id(1),
            ship: SHIP,
        },
    );
    apply(
        &mut m,
        1,
        "fuel",
        Action::Refuel {
            ship: SHIP,
            lots: 32,
            max_price_micro: 3_200_000,
        },
    );
    m.advance(E + 4_571_429).unwrap();
    apply(&mut m, 1, "out", launch(HAB));
    m.advance(E + 11_571_429).unwrap();
    apply(&mut m, 1, "deliver", Action::Deliver { contract: Id(1) });
    assert_eq!(m.quote(1, SHIP, YARD, Some(Id(90))), Err(Error::Ineligible));
    apply(&mut m, 1, "back", launch(YARD));
    m.advance(E + 19_571_429).unwrap();
    let sponsored = Action::Launch {
        ship: SHIP,
        to: HAB,
        sponsor: Some(Id(90)),
        max_price_micro: 2_000_000,
    };
    let receipt = apply(&mut m, 1, "redeem", sponsored.clone());
    let Outcome::Launched { ref quote, .. } = receipt else {
        panic!()
    };
    let subsidy = quote.subsidy.as_ref().unwrap();
    assert_eq!(subsidy.deliveries, [Id(1)]);
    assert_eq!(quote.charged_micro + 1_200_000, quote.gross_micro);
    m.advance(E + 26_571_429).unwrap();
    apply(&mut m, 1, "back-again", launch(YARD));
    m.advance(E + 34_571_429).unwrap();
    assert_eq!(m.execute(1, "redeem", &sponsored), Ok(receipt));
    assert_eq!(
        m.execute(1, "redeem-again", &sponsored),
        Err(Error::Ineligible)
    );
    assert!(m.view(1).unwrap().sponsors[0].redeemed);
    let events = m.advance(E + 60_000_000).unwrap();
    assert_eq!(events.len(), 1);
    assert_eq!(events[0].kind, EventKind::SponsorExpired);
    assert_eq!(m.view(5).unwrap().available_micro, 10_800_000);
    assert_eq!(m.audit().unwrap().sponsored, 1);
}
#[test]
fn malformed_policy_and_unknown_fields_are_rejected() {
    let mut p = profile();
    p.lanes.push(p.lanes[0].clone());
    assert_eq!(Market::new(p, E), Err(Error::Invalid));
    let mut p = profile();
    p.participants.get_mut(&5).unwrap().credit_micro = 100_000;
    assert_eq!(Market::new(p, E), Err(Error::Funds));
    let mut p = profile();
    p.vehicles.get_mut(&SHIP).unwrap().cargo.insert(4, 8);
    assert_eq!(Market::new(p, E), Err(Error::Volume));
    let mut p = profile();
    p.vehicles.get_mut(&SHIP).unwrap().cargo.insert(5, 3);
    assert_eq!(Market::new(p, E), Err(Error::Capacity));
    assert!(
        serde_json::from_str::<Action>(r#"{"Load":{"ship":"101","good":4,"lots":1,"actor":1}}"#)
            .is_err()
    );
    let mut m = market();
    let snapshot = m.clone();
    assert_eq!(m.advance(E - 1), Err(Error::Deadline));
    assert_eq!(m, snapshot);
}
#[test]
fn a_full_book_still_accepts_crossing_liquidity_and_expires_the_rest() {
    let mut m = market();
    for i in 0..256 {
        apply(&mut m, 1, &format!("bid-{i}"), bid(1, 1));
    }
    let before = m.view(1).unwrap();
    assert_eq!(m.execute(1, "too-many", &bid(1, 1)), Err(Error::Limit));
    assert_eq!(before, m.view(1).unwrap());
    let Outcome::Order { fills, .. } = apply(&mut m, 3, "ask", ask(3, 1)) else {
        panic!()
    };
    assert_eq!(
        fills.iter().map(|f| f.maker).collect::<Vec<_>>(),
        [Id(1), Id(2), Id(3)]
    );
    let expiry = m.advance(E + 1_000_000).unwrap();
    assert_eq!(expiry.len(), 253);
    assert_eq!(m.view(1).unwrap().available_micro, 50_000_000 - 3);
    assert_eq!(m.audit().unwrap().active_orders, 0);
}
