use super::*;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Audit {
    #[serde(with = "instant")]
    pub at_us: i64,
    pub totals: Quantities,
    pub commands: usize,
    pub rejected: usize,
    pub entries: usize,
    pub postings: usize,
    pub orders: usize,
    pub fills: usize,
    pub active_orders: usize,
    pub deliveries: usize,
    pub defaults: usize,
    pub voyages: usize,
    pub sponsored: usize,
    pub spent_micro: u64,
    pub burned_lots: u64,
    pub burned_mg: u64,
}
fn check(ok: bool) -> Result<()> {
    if ok { Ok(()) } else { Err(Error::Corrupt) }
}
impl State {
    /// Reconstruct pooled liabilities separately from stock balances. Include
    /// worst-case future work records in the history budget, so expirations
    /// can always release outstanding locks after new admissions stop.
    pub(super) fn validate(&self) -> Result<()> {
        if self.piloted && !cfg!(feature = "pilot") {
            return Err(Error::Unavailable);
        }
        self.book.validate()?;
        let now = self.book.now();
        let mut budget = self.entries.len() as u64;
        check(
            self.accounts.len() == self.book.accounts().len()
                && self.book.serial() == budget
                && self.ships.len() == self.profile.vehicles.len()
                && self.salvage.len() == self.profile.wrecks.len()
                && self.next_id <= MAX_RECORDS as u64,
        )?;
        let mut holds = BTreeMap::new();
        let mut reserve = |key: Key, unit: UnitId, n: u64| -> Result<()> {
            if n != 0 {
                let value = holds.entry((key, unit)).or_default();
                *value = plus(*value, n)?;
            }
            Ok(())
        };
        let mut filled = BTreeMap::new();
        for f in &self.fills {
            let maker = self.orders.get(&f.maker).ok_or(Error::Corrupt)?;
            let taker = self.orders.get(&f.taker).ok_or(Error::Corrupt)?;
            check(
                f.maker < f.taker
                    && maker.actor != taker.actor
                    && f.lots > 0
                    && maker.terms.side != taker.terms.side
                    && maker.terms.limit_micro == f.lot_price_micro
                    && maker.submitted_us <= f.at_us
                    && f.at_us == taker.submitted_us
                    && f.at_us < maker.terms.expires_us
                    && f.site == maker.terms.site
                    && f.site == taker.terms.site
                    && f.good == maker.terms.good
                    && f.good == taker.terms.good
                    && match taker.terms.side {
                        Side::Buy => f.lot_price_micro <= taker.terms.limit_micro,
                        Side::Sell => f.lot_price_micro >= taker.terms.limit_micro,
                    },
            )?;
            for id in [f.maker, f.taker] {
                let n = filled.entry(id).or_default();
                *n = plus(*n, f.lots)?;
            }
        }
        for (&id, o) in &self.orders {
            let t = &o.terms;
            check(
                (o.state == OrderState::Filled) == (o.remaining == 0)
                    && o.submitted_us <= now
                    && due(o.submitted_us, t.expires_us)
                    && plus(o.remaining, *filled.get(&id).unwrap_or(&0))? == t.lots
                    && self.profile.participants.contains_key(&o.actor),
            )?;
            if o.state == OrderState::Open {
                check(t.expires_us > now && self.profile.ports.contains_key(&t.site))?;
                match t.side {
                    Side::Buy => reserve(
                        Deposit(o.actor),
                        MONEY,
                        multiply(o.remaining, t.limit_micro)?,
                    )?,
                    Side::Sell => reserve(Escrow(o.actor, t.site), t.good, o.remaining)?,
                }
                budget += 1;
            }
        }
        check(
            self.deliveries
                .keys()
                .all(|id| self.contracts.contains_key(id)),
        )?;
        let mut working = BTreeSet::new();
        for (&id, c) in &self.contracts {
            check(
                self.profile.participants.contains_key(&c.issuer)
                    && self.deliveries.contains_key(&id) == (c.state == ContractState::Completed),
            )?;
            let t = &c.terms;
            check(
                c.submitted_us <= now
                    && due(c.submitted_us, t.deliver_by_us)
                    && c.submitted_us < t.accept_by_us
                    && t.accept_by_us < t.deliver_by_us
                    && c.acceptance.is_some()
                        == matches!(
                            c.state,
                            ContractState::Accepted { .. }
                                | ContractState::Completed
                                | ContractState::Defaulted
                        ),
            )?;
            if let Some(a) = &c.acceptance {
                check(
                    c.submitted_us <= a.at_us
                        && a.at_us < t.accept_by_us
                        && a.at_us <= now
                        && a.carrier != c.issuer
                        && self.actor(a.ship)? == a.carrier,
                )?;
                if let ContractState::Accepted { carrier, ship } = c.state {
                    check(a.carrier == carrier && a.ship == ship)?;
                }
                if let Some(proof) = self.deliveries.get(&id) {
                    check(
                        proof.contract == id
                            && proof.customer == c.issuer
                            && proof.carrier == a.carrier
                            && proof.ship == a.ship
                            && proof.lots == t.lots
                            && proof.good == t.good
                            && a.at_us <= proof.delivered_us
                            && proof.delivered_us < t.deliver_by_us
                            && proof.delivered_us <= now,
                    )?;
                    match t.kind {
                        Kind::Freight { origin } => {
                            let v = self
                                .voyages
                                .get(&proof.voyage.ok_or(Error::Corrupt)?)
                                .ok_or(Error::Corrupt)?;
                            check(
                                v.contract == Some(id)
                                    && v.quote.ship == a.ship
                                    && v.departed_us >= a.at_us
                                    && v.quote.from == origin
                                    && v.quote.to == t.destination
                                    && v.meter.map_or(
                                        v.quote.arrival_us <= proof.delivered_us,
                                        |m| {
                                            m.docked == Some(t.destination)
                                                && m.observed_us <= proof.delivered_us
                                        },
                                    ),
                            )?;
                        }
                        Kind::Procurement => check(proof.voyage.is_none())?,
                    }
                }
            }
            match c.state {
                ContractState::Open => {
                    check(now < t.accept_by_us)?;
                    if let Kind::Freight { origin } = t.kind {
                        reserve(Escrow(c.issuer, origin), t.good, t.lots)?;
                    }
                }
                ContractState::Accepted { carrier, ship } => {
                    check(
                        now < t.deliver_by_us
                            && carrier != c.issuer
                            && self.actor(ship)? == carrier
                            && working.insert(ship),
                    )?;
                    reserve(Deposit(carrier), MONEY, t.collateral_micro)?;
                    if matches!(t.kind, Kind::Freight { .. }) {
                        reserve(Parcel(c.issuer, ship), t.good, t.lots)?;
                    }
                }
                _ => continue,
            }
            budget += 1;
            reserve(Deposit(c.issuer), MONEY, t.reward_micro)?;
        }
        let mut used = BTreeSet::new();
        let mut spent = BTreeMap::new();
        let unit = self.good(self.profile.propellant)?.mass_mg;
        let mut fuel = 0;
        for v in self.voyages.values() {
            let q = &v.quote;
            check(self.piloted == v.meter.is_some())?;
            if let Some(m) = v.meter {
                check(q.fuel_lots == 0 && v.departed_us <= m.observed_us && m.observed_us <= now)?;
                fuel = plus(fuel, m.burned_mg)?;
            } else {
                fuel = plus(fuel, multiply(q.fuel_lots, unit)?)?;
            }
            check(v.departed_us <= now && v.departed_us < q.arrival_us)?;
            if let Some(s) = &q.subsidy {
                let policy = self
                    .profile
                    .sponsors
                    .get(&s.sponsor)
                    .ok_or(Error::Corrupt)?;
                let actor = self.actor(q.ship)?;
                check(
                    used.insert((s.sponsor, actor))
                        && policy.expires_us > v.departed_us
                        && q.from == policy.from
                        && q.to == policy.to
                        && s.paid_micro == policy.per_carrier_micro.min(q.gross_micro)
                        && s.deliveries.len() == policy.threshold as usize
                        && s.deliveries.windows(2).all(|w| w[0] < w[1]),
                )?;
                for id in &s.deliveries {
                    let proof = self.deliveries.get(id).ok_or(Error::Corrupt)?;
                    check(
                        self.qualifies(actor, policy, proof) && proof.delivered_us <= v.departed_us,
                    )?;
                }
                let value = spent.entry(s.sponsor).or_default();
                *value = plus(*value, s.paid_micro)?;
            }
        }
        let mut actual = multiply(self.balance(Burned, self.profile.propellant)?, unit)?;
        for (&ship, &unposted) in &self.remainders {
            check(self.piloted && self.ships.contains_key(&ship) && unposted < unit)?;
            actual = plus(actual, unposted)?;
        }
        check(actual == fuel)?;
        for (&id, s) in &self.profile.sponsors {
            check((now >= s.expires_us) == self.expired_sponsors.contains(&id))?;
            let remaining = s
                .budget_micro
                .checked_sub(*spent.get(&id).unwrap_or(&0))
                .ok_or(Error::Corrupt)?;
            if now < s.expires_us {
                reserve(Grant(id), MONEY, remaining)?;
                budget += 1;
            }
        }
        for &key in self.accounts.keys() {
            if matches!(key, Deposit(_) | Escrow(..) | Parcel(..) | Grant(_)) {
                for (&unit, &amount) in self.qty(key)? {
                    check(holds.remove(&(key, unit)) == Some(amount))?;
                }
            }
        }
        check(holds.is_empty())?;
        for &ship in self.profile.vehicles.keys() {
            self.manifest(ship)?;
            match self.ships.get(&ship).ok_or(Error::Corrupt)? {
                Location::Docked(site) => check(self.profile.ports.contains_key(site))?,
                Location::EnRoute(id) => {
                    let q = &self.voyages.get(id).ok_or(Error::Corrupt)?.quote;
                    check(q.ship == ship && (self.piloted || q.arrival_us > now))?;
                    if self.piloted {
                        check(self.voyages[id].meter.is_some_and(|m| m.docked.is_none()))?;
                        budget += 1;
                    }
                }
            }
        }
        let mut claimed = BTreeSet::new();
        for (&wreck, w) in &self.profile.wrecks {
            let state = self.salvage.get(&wreck).ok_or(Error::Corrupt)?;
            check(self.qty(Derelict(wreck))?.is_empty() == (*state == Salvage::Exhausted))?;
            if let Salvage::Reserved { ship, until_us, .. } = *state {
                check(
                    until_us > now
                        && claimed.insert(ship)
                        && self.ships.get(&ship) == Some(&Location::Docked(w.at)),
                )?;
            }
        }
        let mut bays = BTreeSet::new();
        check(
            self.services.len()
                == self
                    .book
                    .claims()
                    .values()
                    .filter(|c| c.status.active())
                    .count(),
        )?;
        for (&ship, service) in &self.services {
            let c = self.book.claim(service.id)?;
            check(
                bays.insert(service.site)
                    && ship == service.ship
                    && service.complete_us == c.expires_us
                    && c.status == Status::Working
                    && self.ships.get(&ship) == Some(&Location::Docked(service.site)),
            )?;
            budget = plus(budget, c.remaining)?;
        }
        if budget > MAX_ENTRIES as u64 {
            return Err(Error::Limit);
        }
        Ok(())
    }
    /// Recompute balances and account versions from opening stock. No calls to
    /// the matching, order reservation or job settlement paths in this pass.
    fn ledger(&self, epoch: i64) -> Result<usize> {
        let (keys, initial) = self.profile.build(epoch)?;
        check(self.accounts == keys && initial.catalog() == self.book.catalog())?;
        let mut accounts = initial.accounts().clone();
        let mut postings = 0;
        let mut last = epoch;
        for (n, e) in self.entries.iter().enumerate() {
            check(
                e.site == initial.site()
                    && e.serial == n as u64 + 1
                    && e.at_us >= last
                    && e.at_us <= self.book.now()
                    && e.cause.actor == CLEARING,
            )?;
            last = e.at_us;
            for (&id, &version) in &e.versions {
                let a = accounts.get_mut(&id).ok_or(Error::Corrupt)?;
                check(a.version.checked_add(1) == Some(version))?;
                a.version = version;
            }
            for p in &e.postings {
                check(
                    p.debit.site == e.site
                        && p.credit.site == e.site
                        && p.debit != p.credit
                        && p.amount != 0
                        && e.versions.contains_key(&p.debit.account)
                        && e.versions.contains_key(&p.credit.account),
                )?;
                let from = accounts.get_mut(&p.debit.account).ok_or(Error::Corrupt)?;
                let n = from
                    .balance(p.unit)
                    .checked_sub(p.amount)
                    .ok_or(Error::Corrupt)?;
                if n == 0 {
                    from.stock.remove(&p.unit);
                } else {
                    from.stock.insert(p.unit, n);
                }
                postings += 1;
            }
            for p in &e.postings {
                let to = accounts.get_mut(&p.credit.account).ok_or(Error::Corrupt)?;
                let new = plus(to.balance(p.unit), p.amount)?;
                check(to.capacity.get(&p.unit).is_some_and(|&cap| new <= cap))?;
                to.stock.insert(p.unit, new);
            }
        }
        check(&accounts == self.book.accounts() && initial.totals()? == self.book.totals()?)?;
        Ok(postings)
    }
}
impl Market {
    /// Offline operator check. Replay stored outcomes in receipt order and at
    /// every observed work settlement cut, then require exact candidate equality.
    pub fn audit(&self) -> Result<Audit> {
        self.validate()?;
        let s = &self.state;
        let postings = s.ledger(self.epoch_us)?;
        let mut replay = Self::new(s.profile.clone(), self.epoch_us)?;
        replay.state.piloted = s.piloted;
        let mut cuts = s
            .entries
            .iter()
            .filter(|e| e.status == Status::Working && e.lots > 0)
            .map(|e| e.at_us)
            .peekable();
        let mut rows = self.receipts.iter().collect::<Vec<_>>();
        rows.sort_unstable_by_key(|(_, r)| r.ordinal);
        for (i, ((actor, id), r)) in rows.iter().enumerate() {
            check(i == r.ordinal as usize && r.at_us <= self.now())?;
            while let Some(&at) = cuts.peek()
                && at <= r.at_us
            {
                replay.advance(at)?;
                cuts.next();
            }
            replay.advance(r.at_us)?;
            check(replay.admit(*actor, id, &r.request) == r.result)?;
        }
        for at in cuts {
            replay.advance(at)?;
        }
        replay.advance(self.now())?;
        check(&replay == self)?;
        Ok(Audit {
            at_us: self.now(),
            totals: s.book.totals()?,
            commands: rows.len(),
            rejected: rows.iter().filter(|(_, r)| r.result.is_err()).count(),
            entries: s.entries.len(),
            postings,
            orders: s.orders.len(),
            fills: s.fills.len(),
            active_orders: s
                .orders
                .values()
                .filter(|o| o.state == OrderState::Open)
                .count(),
            deliveries: s.deliveries.len(),
            defaults: s
                .contracts
                .values()
                .filter(|c| c.state == ContractState::Defaulted)
                .count(),
            voyages: s.voyages.len(),
            sponsored: s
                .voyages
                .values()
                .filter(|v| v.quote.subsidy.is_some())
                .count(),
            spent_micro: s
                .voyages
                .values()
                .filter_map(|v| v.quote.subsidy.as_ref())
                .try_fold(0, |q, s| plus(q, s.paid_micro))?,
            burned_lots: s.balance(Burned, s.profile.propellant)?,
            burned_mg: s.remainders.values().copied().try_fold(
                multiply(
                    s.balance(Burned, s.profile.propellant)?,
                    s.good(s.profile.propellant)?.mass_mg,
                )?,
                plus,
            )?,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    #[cfg(not(feature = "pilot"))]
    fn scheduled_only_build_refuses_piloted_state() {
        let input = example::scenario().unwrap();
        let mut market = Market::new(input.profile, input.epoch_us).unwrap();
        market.state.piloted = true;
        assert_eq!(market.validate(), Err(Error::Unavailable));
        assert_eq!(market.advance(input.epoch_us + 1), Err(Error::Unavailable));
    }
    #[test]
    fn independent_audit_detects_wrong_receipts_aliases_and_balanced_false_postings() {
        let input = example::scenario().unwrap();
        let mut market = Market::new(input.profile, input.epoch_us).unwrap();
        let a = Action::Load {
            ship: Id(101),
            good: 4,
            lots: 1,
        };
        market.execute(1, "cargo", &a).unwrap();
        market.audit().unwrap();
        let mut changed = market.clone();
        changed
            .receipts
            .get_mut(&(1, "cargo".to_owned()))
            .unwrap()
            .result = Err(Error::Access);
        assert_eq!(changed.audit(), Err(Error::Corrupt));
        let mut changed = market.clone();
        changed.state.entries[1].postings[0].amount = 2;
        assert_eq!(changed.audit(), Err(Error::Corrupt));
        let mut changed = market.clone();
        changed
            .state
            .accounts
            .insert(Cargo(Id(101)), market.state.id(Cargo(Id(303))).unwrap());
        assert_eq!(changed.audit(), Err(Error::Corrupt));
        let mut changed = market.clone();
        changed.state.entries[1].versions.clear();
        assert_eq!(changed.audit(), Err(Error::Corrupt));
        let mut changed = market.clone();
        changed.schema = 0;
        assert_eq!(changed.audit(), Err(Error::Corrupt));
    }
}
