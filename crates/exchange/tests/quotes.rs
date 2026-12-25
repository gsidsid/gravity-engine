use gravity_exchange::*;
use std::collections::BTreeMap;
const E: i64 = 9_007_199_254_740_993;
const SHIP: Id = Id(101);
const YARD: Id = Id(10);
const HAB: Id = Id(20);
const M: u64 = 1_000_000;
const ALLOY: UnitId = 3;

/// The sample profile with a fuelled ship and alloy held by two sellers.
fn profile() -> Profile {
    let mut p = example::scenario().unwrap().profile;
    p.vehicles.get_mut(&SHIP).unwrap().fuel_lots = 40;
    p.participants
        .get_mut(&3)
        .unwrap()
        .stock
        .get_mut(&YARD)
        .unwrap()
        .insert(ALLOY, 10);
    p
}
fn market() -> Market {
    Market::new(profile(), E).unwrap()
}
fn order(side: Side, site: Id, lots: u64, limit_micro: u64) -> Action {
    Action::Place(LimitOrder {
        side,
        site,
        lots,
        limit_micro,
        good: ALLOY,
        expires_us: E + 60 * M as i64,
    })
}
fn apply(m: &mut Market, actor: Actor, id: &str, a: Action) -> Outcome {
    m.execute(actor, id, &a).unwrap()
}
fn request(lots: u64) -> HaulRequest {
    HaulRequest {
        ship: SHIP,
        to: HAB,
        good: ALLOY,
        lots,
        max_buy_micro: 3 * M / 2,
        min_sell_micro: 3 * M / 2,
        sponsor: None,
    }
}
/// Three ask levels at the yard, two eligible bid levels at the habitat.
fn stocked() -> Market {
    let mut m = market();
    apply(&mut m, 2, "a1", order(Side::Sell, YARD, 3, M));
    apply(&mut m, 3, "a2", order(Side::Sell, YARD, 1, 900_000));
    apply(&mut m, 2, "a3", order(Side::Sell, YARD, 1, 900_000));
    apply(&mut m, 3, "a4", order(Side::Sell, YARD, 2, 3 * M / 2));
    apply(&mut m, 3, "a5", order(Side::Sell, YARD, 2, 2 * M));
    apply(&mut m, 5, "b1", order(Side::Buy, HAB, 2, 3 * M));
    apply(&mut m, 3, "b2", order(Side::Buy, HAB, 2, 4 * M));
    apply(&mut m, 3, "b3", order(Side::Buy, HAB, 3, M));
    m
}
fn levels(t: &Trade) -> Vec<(u64, u64)> {
    t.levels
        .iter()
        .map(|l| (l.lot_price_micro, l.lots))
        .collect()
}
fn filled(outcome: Outcome) -> Vec<(u64, u64)> {
    let Outcome::Order {
        fills,
        remaining: 0,
        ..
    } = outcome
    else {
        panic!("resting or unexpected order {outcome:?}")
    };
    let mut out: Vec<(u64, u64)> = vec![];
    for f in fills {
        match out.last_mut() {
            Some(l) if l.0 == f.lot_price_micro => l.1 += f.lots,
            _ => out.push((f.lot_price_micro, f.lots)),
        }
    }
    out
}
/// Carry out a quote through public commands only and reconcile every figure.
fn reconcile(m: &mut Market, q: &HaulQuote, tag: &str) {
    let r = &q.request;
    let id = |step: &str| format!("{tag}-{step}");
    let before = m.view(1).unwrap();
    let bought = apply(
        m,
        1,
        &id("buy"),
        order(Side::Buy, YARD, q.buy.lots, r.max_buy_micro),
    );
    assert_eq!(filled(bought), levels(&q.buy));
    let cargo = |load: bool| {
        let (ship, good, lots) = (SHIP, ALLOY, q.buy.lots);
        if load {
            Action::Load { ship, good, lots }
        } else {
            Action::Unload { ship, good, lots }
        }
    };
    apply(m, 1, &id("load"), cargo(true));
    let launched = apply(
        m,
        1,
        &id("launch"),
        Action::Launch {
            ship: SHIP,
            to: r.to,
            max_price_micro: q.crossing.charged_micro,
            sponsor: r.sponsor,
        },
    );
    let Outcome::Launched { quote, .. } = launched else {
        panic!()
    };
    assert_eq!(quote, q.crossing);
    m.advance(quote.arrival_us).unwrap();
    apply(m, 1, &id("unload"), cargo(false));
    if q.sell.lots > 0 {
        let sold = apply(
            m,
            1,
            &id("sell"),
            order(Side::Sell, HAB, q.sell.lots, r.min_sell_micro),
        );
        assert_eq!(filled(sold), levels(&q.sell));
    }
    let after = m.view(1).unwrap();
    let delta = after.available_micro as i64 - before.available_micro as i64;
    assert_eq!(delta, q.net_micro);
    assert_eq!(after.escrow_micro, before.escrow_micro);
    assert_eq!(
        before.ships[&SHIP].fuel_lots - after.ships[&SHIP].fuel_lots,
        q.crossing.fuel_lots
    );
    let held = |v: &View| v.stores[&HAB].get(&ALLOY).copied().unwrap_or(0);
    assert_eq!(held(&after) - held(&before), q.sell.unfilled);
    m.audit().unwrap();
}

#[test]
fn partial_multi_level_quote_matches_real_trades_and_leaves_no_trace() {
    let mut m = stocked();
    let before = m.clone();
    let q = m.quote_haul(1, &request(9)).unwrap();
    assert_eq!(m, before);
    m.audit().unwrap();
    // Same-price asks from two sellers appear as one anonymous level.
    assert_eq!(
        levels(&q.buy),
        [(900_000, 2), (1_000_000, 3), (1_500_000, 2)]
    );
    assert_eq!((q.buy.lots, q.buy.unfilled), (7, 2));
    assert_eq!(q.buy.total_micro, 7_800_000);
    assert_eq!(levels(&q.sell), [(4_000_000, 2), (3_000_000, 2)]);
    assert_eq!((q.sell.lots, q.sell.unfilled), (4, 3));
    // 900 kg dry, 40 kg fuel and 35 kg alloy at 900 micro per kg plus base.
    assert_eq!(q.crossing.charged_micro, 1_877_500);
    assert_eq!(q.crossing.fuel_lots, 8);
    assert_eq!(q.fuel_replacement_micro, 800_000);
    assert_eq!(q.net_micro, 14_000_000 - 7_800_000 - 1_877_500);
    let wire = serde_json::to_string(&q).unwrap();
    assert_eq!(serde_json::from_str::<HaulQuote>(&wire).unwrap(), q);
    assert!(!wire.contains("maker") && !wire.contains("actor"));
    reconcile(&mut m, &q, "haul");
}

#[test]
fn stale_after_either_book_changes_but_not_after_time_or_unrelated_trade() {
    let base = stocked();
    let q = base.quote_haul(1, &request(5)).unwrap();
    base.check_haul(1, &q).unwrap();

    let mut m = base.clone();
    m.advance(E + 1_000).unwrap();
    let mut other = order(Side::Sell, YARD, 1, M);
    if let Action::Place(t) = &mut other {
        t.good = 5;
    }
    apply(&mut m, 2, "other-good", other);
    m.check_haul(1, &q).unwrap();
    let restored: Market = bincode::deserialize(&bincode::serialize(&m).unwrap()).unwrap();
    assert_eq!(
        restored.quote_haul(1, &request(5)),
        m.quote_haul(1, &request(5))
    );
    restored.check_haul(1, &q).unwrap();

    // Deeper liquidity that leaves the matched prices alone still counts.
    for (n, change) in [
        (2, order(Side::Sell, YARD, 1, 9 * M)),
        (3, order(Side::Buy, HAB, 1, 1)),
        (2, Action::CancelOrder { order: Id(1) }),
        (3, Action::CancelOrder { order: Id(8) }),
    ] {
        let mut m = base.clone();
        apply(&mut m, n, "change", change);
        assert_eq!(m.check_haul(1, &q), Err(Error::Stale));
        m.check_haul(1, &m.quote_haul(1, &request(5)).unwrap())
            .unwrap();
    }
    // A competing buyer takes the cheapest lot.
    let mut m = base.clone();
    apply(&mut m, 5, "compete", order(Side::Buy, YARD, 1, 900_000));
    assert_eq!(m.check_haul(1, &q), Err(Error::Stale));
    // Expiry closes a book too.
    let mut m = base.clone();
    m.advance(E + 60 * M as i64 - 1).unwrap();
    m.check_haul(1, &q).unwrap();
    m.advance(E + 60 * M as i64).unwrap();
    assert_eq!(m.check_haul(1, &q), Err(Error::Unavailable));
    // Changed costs and altered figures fail even with both books untouched.
    let mut m = base.clone();
    apply(
        &mut m,
        1,
        "ballast",
        Action::Load {
            ship: SHIP,
            good: 4,
            lots: 1,
        },
    );
    assert_eq!(m.check_haul(1, &q), Err(Error::Stale));
    let mut forged = q.clone();
    forged.net_micro += 1;
    assert_eq!(base.check_haul(1, &forged), Err(Error::Stale));
    assert_eq!(base.check_haul(3, &q), Err(Error::Access));
}

#[test]
fn zero_liquidity_at_either_end() {
    let mut m = market();
    assert_eq!(m.quote_haul(1, &request(2)), Err(Error::Unavailable));
    apply(&mut m, 2, "dear", order(Side::Sell, YARD, 2, 2 * M));
    assert_eq!(m.quote_haul(1, &request(2)), Err(Error::Unavailable));
    apply(&mut m, 2, "ask", order(Side::Sell, YARD, 2, M));
    apply(&mut m, 3, "low-bid", order(Side::Buy, HAB, 2, M));
    let q = m.quote_haul(1, &request(2)).unwrap();
    assert_eq!((q.sell.lots, q.sell.unfilled), (0, 2));
    assert!(q.sell.levels.is_empty());
    assert_eq!(q.net_micro, -((2 * M + q.crossing.charged_micro) as i64));
    reconcile(&mut m, &q, "unsold");
}

#[test]
fn malformed_and_overflowing_requests_fail_without_change() {
    let m = stocked();
    let before = m.clone();
    let edit = |f: &dyn Fn(&mut HaulRequest)| {
        let mut r = request(2);
        f(&mut r);
        m.quote_haul(1, &r)
    };
    assert_eq!(edit(&|r| r.lots = u64::MAX), Err(Error::Overflow));
    assert_eq!(edit(&|r| r.max_buy_micro = u64::MAX), Err(Error::Overflow));
    assert_eq!(edit(&|r| r.min_sell_micro = u64::MAX), Err(Error::Overflow));
    // The largest order the exchange can represent, then one lot beyond it.
    let max = 9_007_199_254_740_991;
    let unit = |lots| {
        edit(&|r| {
            r.lots = lots;
            r.max_buy_micro = 1;
            r.min_sell_micro = 1;
        })
    };
    assert_eq!(unit(max), Err(Error::Unavailable));
    assert_eq!(unit(max + 1), Err(Error::Overflow));
    assert_eq!(edit(&|r| r.lots = 0), Err(Error::Invalid));
    assert_eq!(edit(&|r| r.max_buy_micro = 0), Err(Error::Invalid));
    assert_eq!(edit(&|r| r.min_sell_micro = 0), Err(Error::Invalid));
    assert_eq!(edit(&|r| r.good = MONEY), Err(Error::Invalid));
    assert_eq!(edit(&|r| r.to = YARD), Err(Error::Unavailable));
    assert_eq!(edit(&|r| r.ship = Id(303)), Err(Error::Access));
    assert_eq!(m.quote_haul(999, &request(2)), Err(Error::Access));
    assert_eq!(edit(&|r| r.sponsor = Some(Id(90))), Err(Error::Ineligible));
    assert_eq!(m, before);
}

#[test]
fn exhausted_hold_mass_volume_lane_and_tank_refuse_like_public_commands() {
    let quote = |f: &dyn Fn(&mut Profile), lots: u64| {
        let mut p = profile();
        f(&mut p);
        let mut m = Market::new(p, E).unwrap();
        apply(&mut m, 2, "ask", order(Side::Sell, YARD, 6, M));
        let q = m.quote_haul(1, &request(lots));
        // Run the same steps for real and report the first refusal.
        apply(&mut m, 1, "buy", order(Side::Buy, YARD, lots, M));
        let load = Action::Load {
            ship: SHIP,
            good: ALLOY,
            lots,
        };
        let launch = Action::Launch {
            ship: SHIP,
            to: HAB,
            max_price_micro: 9 * M,
            sponsor: None,
        };
        let real = m
            .execute(1, "load", &load)
            .and_then(|_| m.execute(1, "launch", &launch));
        assert_eq!(q.as_ref().err(), real.as_ref().err());
        q.map(|q| q.buy.lots)
    };
    fn ship(p: &mut Profile) -> &mut Vehicle {
        p.vehicles.get_mut(&SHIP).unwrap()
    }
    let mass = |p: &mut Profile| ship(p).max_cargo_mg = 25_000_000;
    assert_eq!(quote(&mass, 5), Ok(5));
    assert_eq!(quote(&mass, 6), Err(Error::Capacity));
    let volume = |p: &mut Profile| ship(p).hold_ml = 2_500;
    assert_eq!(quote(&volume, 5), Ok(5));
    assert_eq!(quote(&volume, 6), Err(Error::Volume));
    // Already full of the owner's other cargo.
    let full = |p: &mut Profile| {
        ship(p).hold_ml = 5_000;
        ship(p).cargo = [(4, 1)].into();
    };
    assert_eq!(quote(&full, 1), Err(Error::Volume));
    let lane = |p: &mut Profile| p.lanes[0].max_wet_mg = 965_000_000;
    assert_eq!(quote(&lane, 5), Ok(5));
    assert_eq!(quote(&lane, 6), Err(Error::Capacity));
    assert_eq!(quote(&|p| ship(p).fuel_lots = 7, 1), Err(Error::Fuel));
}

#[test]
fn funds_self_trade_busy_ship_and_piloted_market_refuse() {
    let mut m = stocked();
    // An order escrows its full limit even when fills would be cheaper.
    let mut rich = request(5);
    rich.max_buy_micro = 10 * M + 1;
    assert_eq!(m.quote_haul(1, &rich), Err(Error::Funds));
    let mut own = m.clone();
    apply(&mut own, 1, "own-bid", order(Side::Buy, HAB, 1, 5 * M));
    assert_eq!(own.quote_haul(1, &request(5)), Err(Error::SelfTrade));
    // The tariff must be affordable after the purchase.
    let mut p = profile();
    p.participants.get_mut(&1).unwrap().credit_micro = 2 * M;
    let mut poor = Market::new(p, E).unwrap();
    apply(&mut poor, 2, "ask", order(Side::Sell, YARD, 1, M));
    assert_eq!(poor.quote_haul(1, &request(1)), Err(Error::Funds));
    let q = m.quote_haul(1, &request(5)).unwrap();
    apply(
        &mut m,
        1,
        "leave",
        Action::Launch {
            ship: SHIP,
            to: HAB,
            max_price_micro: 5 * M,
            sponsor: None,
        },
    );
    assert_eq!(m.check_haul(1, &q), Err(Error::Busy));
}

#[cfg(feature = "pilot")]
#[test]
fn piloted_market_refuses_a_scheduled_haul() {
    let mut m = Market::new_piloted(profile(), E).unwrap();
    apply(&mut m, 2, "ask", order(Side::Sell, YARD, 1, M));
    assert_eq!(m.quote_haul(1, &request(1)), Err(Error::Access));
}

#[test]
fn earned_subsidy_reduces_the_quoted_and_paid_tariff() {
    let mut m = market();
    let launch = |to| Action::Launch {
        ship: SHIP,
        to,
        max_price_micro: 5 * M,
        sponsor: None,
    };
    apply(
        &mut m,
        2,
        "offer",
        Action::Offer(Terms {
            kind: Kind::Freight { origin: YARD },
            destination: HAB,
            good: ALLOY,
            lots: 1,
            reward_micro: M,
            collateral_micro: 0,
            accept_by_us: E + 1,
            deliver_by_us: E + 8 * M as i64,
        }),
    );
    let contract = Id(1);
    apply(
        &mut m,
        1,
        "accept",
        Action::Accept {
            contract,
            ship: SHIP,
        },
    );
    apply(&mut m, 1, "out", launch(HAB));
    m.advance(E + 7 * M as i64).unwrap();
    apply(&mut m, 1, "deliver", Action::Deliver { contract });
    apply(&mut m, 1, "back", launch(YARD));
    m.advance(E + 15 * M as i64).unwrap();
    apply(&mut m, 2, "ask", order(Side::Sell, YARD, 2, M));
    apply(&mut m, 3, "bid", order(Side::Buy, HAB, 2, 4 * M));
    let plain = m.quote_haul(1, &request(2)).unwrap();
    let mut r = request(2);
    r.sponsor = Some(Id(90));
    let q = m.quote_haul(1, &r).unwrap();
    assert_eq!(q.net_micro - plain.net_micro, 1_200_000);
    reconcile(&mut m, &q, "sponsored");
}

/// Fixed-seed books. Each successful quote is executed on a copy.
#[test]
fn generated_books_match_execution() {
    let mut seed = 0x9e37_79b9_u64;
    let mut roll = |n: u64| {
        seed ^= seed << 13;
        seed ^= seed >> 7;
        seed ^= seed << 17;
        seed % n
    };
    let mut seen = BTreeMap::<&str, u32>::new();
    for case in 0..300 {
        let mut m = market();
        for i in 0..roll(12) {
            let (side, site, actor) = if roll(2) == 0 {
                (Side::Sell, YARD, 2 + roll(2) as u32)
            } else {
                (Side::Buy, HAB, [2, 3, 5][roll(3) as usize])
            };
            let action = order(side, site, 1 + roll(4), (1 + roll(6)) * 500_000);
            // Generated makers may run out of stock or money.
            let _ = m.execute(actor, &format!("maker-{i}"), &action);
        }
        let mut r = request(1 + roll(12));
        r.max_buy_micro = (1 + roll(6)) * 500_000;
        r.min_sell_micro = (1 + roll(6)) * 500_000;
        let before = m.clone();
        let q = m.quote_haul(1, &r);
        assert_eq!(m, before);
        let kind = match q {
            Ok(q) => {
                reconcile(&mut m, &q, "run");
                match (q.buy.unfilled, q.sell.unfilled) {
                    (0, 0) => "full",
                    (_, 0) => "partial buy",
                    (0, _) => "partial sale",
                    _ => "partial both",
                }
            }
            Err(Error::Unavailable) => {
                assert!(!m.view(1).unwrap().depth.iter().any(|d| d.site == YARD
                    && d.side == Side::Sell
                    && d.limit_micro <= r.max_buy_micro));
                "no asks"
            }
            Err(e) => panic!("case {case} {r:?} {e:?}"),
        };
        *seen.entry(kind).or_default() += 1;
    }
    println!("{seen:?}");
    assert_eq!(seen.len(), 5, "{seen:?}");
}
