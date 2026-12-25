//! Side-effect-free estimate for buying at a ship's berth, hauling down one
//! lane and selling at the far port. The authoritative order, cargo and launch
//! operations run on a discarded copy, so prices, priority, reservations and
//! refusals have a single implementation.
use super::*;

/// Buy up to `lots` where the ship is docked, then sell what was bought at `to`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct HaulRequest {
    pub ship: Id,
    pub to: Id,
    pub good: UnitId,
    /// Ceiling on the purchase. Available asks may fill less.
    pub lots: u64,
    pub max_buy_micro: u64,
    pub min_sell_micro: u64,
    pub sponsor: Option<Id>,
}
/// Lots matched at one maker price. Counterparties stay private.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Level {
    pub lot_price_micro: u64,
    pub lots: u64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Trade {
    pub site: Id,
    /// Changes with every admission, cancellation or expiry in this book.
    pub revision: u64,
    /// In matching order.
    pub levels: Vec<Level>,
    pub lots: u64,
    /// Lots wanted on this side that current depth cannot match.
    pub unfilled: u64,
    pub total_micro: u64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct HaulQuote {
    pub request: HaulRequest,
    #[serde(with = "instant")]
    pub at_us: i64,
    pub buy: Trade,
    /// Tariff, subsidy, fuel and planned arrival with the purchase aboard.
    pub crossing: Quote,
    pub sell: Trade,
    /// Origin pump price of the fuel burned. The tank already holds that fuel,
    /// so this is informative and excluded from `net_micro`.
    pub fuel_replacement_micro: u64,
    /// Sale proceeds minus purchase cost and the charged launch tariff.
    pub net_micro: i64,
}

impl Market {
    /// Quote against both books as they stand now. Nothing is reserved. The
    /// host supplies the authenticated actor.
    pub fn quote_haul(&self, actor: Actor, request: &HaulRequest) -> Result<HaulQuote> {
        self.state.haul(actor, request)
    }
    /// Confirm that an earlier quote still holds. `Stale` means a book, price
    /// or cost changed. Other errors name what now prevents the haul. Elapsed
    /// time alone does not invalidate a quote.
    pub fn check_haul(&self, actor: Actor, quote: &HaulQuote) -> Result<()> {
        let mut fresh = self.quote_haul(actor, &quote.request)?;
        fresh.at_us = quote.at_us;
        fresh.crossing.arrival_us = quote.crossing.arrival_us;
        if &fresh == quote {
            Ok(())
        } else {
            Err(Error::Stale)
        }
    }
}
impl State {
    /// Orders are retained, so this count is monotonic. A fill only happens
    /// while a new order is admitted, and that admission is counted.
    fn revision(&self, site: Id, good: UnitId) -> u64 {
        self.orders
            .values()
            .filter(|o| o.terms.site == site && o.terms.good == good)
            .map(|o| match o.state {
                OrderState::Open | OrderState::Filled => 1,
                OrderState::Cancelled | OrderState::Expired => 2,
            })
            .sum()
    }
    /// Match what depth allows on this trial state. The order never rests.
    fn take(
        &mut self,
        actor: Actor,
        site: Id,
        good: UnitId,
        side: Side,
        wanted: u64,
        limit_micro: u64,
    ) -> Result<Trade> {
        let revision = self.revision(site, good);
        let mut lots = 0;
        for o in self.orders.values().filter(|o| {
            o.state == OrderState::Open
                && o.terms.site == site
                && o.terms.good == good
                && o.terms.side != side
                && match side {
                    Side::Buy => o.terms.limit_micro <= limit_micro,
                    Side::Sell => o.terms.limit_micro >= limit_micro,
                }
        }) {
            lots = plus(lots, o.remaining)?;
        }
        lots = lots.min(wanted);
        let mut trade = Trade {
            site,
            revision,
            levels: vec![],
            lots,
            unfilled: wanted - lots,
            total_micro: 0,
        };
        if lots == 0 {
            return Ok(trade);
        }
        let terms = LimitOrder {
            site,
            good,
            side,
            lots,
            limit_micro,
            expires_us: self.book.now().checked_add(1).ok_or(Error::Overflow)?,
        };
        let Outcome::Order {
            remaining: 0,
            fills,
            ..
        } = self.place(actor, terms)?
        else {
            return Err(Error::Corrupt);
        };
        for f in fills {
            trade.total_micro = plus(trade.total_micro, multiply(f.lots, f.lot_price_micro)?)?;
            match trade.levels.last_mut() {
                Some(l) if l.lot_price_micro == f.lot_price_micro => l.lots += f.lots,
                _ => trade.levels.push(Level {
                    lot_price_micro: f.lot_price_micro,
                    lots: f.lots,
                }),
            }
        }
        Ok(trade)
    }
    fn haul(&self, actor: Actor, r: &HaulRequest) -> Result<HaulQuote> {
        if !self.profile.participants.contains_key(&actor) {
            return Err(Error::Access);
        }
        self.good(r.good)?;
        if r.lots == 0 || r.max_buy_micro == 0 || r.min_sell_micro == 0 {
            return Err(Error::Invalid);
        }
        // The full request must be a representable order on either side.
        multiply(r.lots, r.max_buy_micro)?;
        multiply(r.lots, r.min_sell_micro)?;
        let from = self.dock(actor, r.ship)?;
        self.lane(from, r.to)?;

        let mut trial = self.clone();
        let buy = trial.take(actor, from, r.good, Side::Buy, r.lots, r.max_buy_micro)?;
        if buy.lots == 0 {
            return Err(Error::Unavailable);
        }
        trial.transfer(actor, r.ship, r.good, buy.lots, true)?;
        let dispatch = Dispatch {
            ship: r.ship,
            to: r.to,
            max_price_micro: MAX,
            sponsor: r.sponsor,
        };
        // Piloted markets refuse here, as they do for Action::Launch.
        let Outcome::Launched {
            quote: crossing, ..
        } = trial.launch(actor, dispatch, None)?
        else {
            return Err(Error::Corrupt);
        };
        // Skip transit instead of advancing the copy. Advancing would disclose
        // private expiry times of other participants through the quote.
        trial.post(
            "haul",
            &[(Cargo(r.ship), Store(actor, r.to), r.good, buy.lots)],
        )?;
        let sell = trial.take(actor, r.to, r.good, Side::Sell, buy.lots, r.min_sell_micro)?;
        let spent = plus(buy.total_micro, crossing.charged_micro)?;
        Ok(HaulQuote {
            request: r.clone(),
            at_us: self.book.now(),
            fuel_replacement_micro: multiply(
                crossing.fuel_lots,
                self.profile.ports[&from].fuel_price_micro,
            )?,
            // Both terms are at most MAX, far inside i64.
            net_micro: sell.total_micro as i64 - spent as i64,
            buy,
            crossing,
            sell,
        })
    }
}
