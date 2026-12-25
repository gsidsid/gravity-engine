use super::*;

impl State {
    fn reserve_order(
        &mut self,
        actor: Actor,
        t: &LimitOrder,
        lots: u64,
        release: bool,
    ) -> Result<()> {
        let (wallet, escrow, unit, q) = match t.side {
            Side::Buy => (
                Wallet(actor),
                Deposit(actor),
                MONEY,
                multiply(lots, t.limit_micro)?,
            ),
            Side::Sell => (Store(actor, t.site), Escrow(actor, t.site), t.good, lots),
        };
        let (a, b) = if release {
            (escrow, wallet)
        } else {
            (wallet, escrow)
        };
        self.post("order", &[(a, b, unit, q)])
    }
    fn best(&self, t: &LimitOrder) -> Option<Id> {
        self.orders
            .iter()
            .filter(|(_, o)| {
                o.state == OrderState::Open
                    && o.terms.good == t.good
                    && o.terms.site == t.site
                    && o.terms.side != t.side
                    && match t.side {
                        Side::Buy => o.terms.limit_micro <= t.limit_micro,
                        Side::Sell => o.terms.limit_micro >= t.limit_micro,
                    }
            })
            .min_by_key(|(id, o)| {
                let price = match t.side {
                    Side::Buy => o.terms.limit_micro,
                    Side::Sell => u64::MAX - o.terms.limit_micro,
                };
                (price, **id)
            })
            .map(|(&id, _)| id)
    }
    pub(super) fn place(&mut self, actor: Actor, t: LimitOrder) -> Result<Outcome> {
        self.good(t.good)?;
        if t.limit_micro == 0 || t.lots == 0 || !self.profile.ports.contains_key(&t.site) {
            return Err(Error::Invalid);
        }
        multiply(t.limit_micro, t.lots)?;
        if !due(self.book.now(), t.expires_us) {
            return Err(Error::Deadline);
        }
        self.reserve_order(actor, &t, t.lots, false)?;
        let id = self.next()?;
        let mut fills = vec![];
        let mut remaining = t.lots;
        while remaining > 0 {
            let Some(maker) = self.best(&t) else { break };
            let opposite = &self.orders[&maker];
            if opposite.actor == actor {
                return Err(Error::SelfTrade);
            }
            let lots = remaining.min(opposite.remaining);
            let price = opposite.terms.limit_micro;
            let (seller, buyer, bid) = match t.side {
                Side::Buy => (opposite.actor, actor, t.limit_micro),
                Side::Sell => (actor, opposite.actor, price),
            };
            let due = multiply(lots, price)?;
            let refund = multiply(lots, bid - price)?;
            self.post(
                "match",
                &[
                    (Deposit(buyer), Wallet(seller), MONEY, due),
                    (Deposit(buyer), Wallet(buyer), MONEY, refund),
                    (Escrow(seller, t.site), Store(buyer, t.site), t.good, lots),
                ],
            )?;
            let old = self.orders.get_mut(&maker).unwrap();
            old.remaining -= lots;
            if old.remaining == 0 {
                old.state = OrderState::Filled;
            }
            remaining -= lots;
            fills.push(Fill {
                maker,
                taker: id,
                site: t.site,
                good: t.good,
                lots,
                lot_price_micro: price,
                at_us: self.book.now(),
            });
        }
        if remaining > 0
            && self
                .orders
                .values()
                .filter(|o| o.state == OrderState::Open)
                .count()
                >= MAX_ORDERS
        {
            return Err(Error::Limit);
        }
        self.fills.extend(fills.iter().cloned());
        let state = if remaining == 0 {
            OrderState::Filled
        } else {
            OrderState::Open
        };
        self.orders.insert(
            id,
            Order {
                submitted_us: self.book.now(),
                actor,
                terms: t,
                remaining,
                state,
            },
        );
        Ok(Outcome::Order {
            order: id,
            remaining,
            fills,
        })
    }
    pub(super) fn cancel(&mut self, actor: Actor, id: Id, expired: bool) -> Result<Outcome> {
        let order = self
            .orders
            .get(&id)
            .filter(|o| o.actor == actor)
            .ok_or(Error::Access)?
            .clone();
        if order.state != OrderState::Open {
            return Err(Error::Stale);
        }
        self.reserve_order(actor, &order.terms, order.remaining, true)?;
        self.orders.get_mut(&id).unwrap().state = if expired {
            OrderState::Expired
        } else {
            OrderState::Cancelled
        };
        Ok(Outcome::Applied)
    }
}
