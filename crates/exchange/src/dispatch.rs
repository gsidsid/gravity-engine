use super::*;

impl State {
    pub(super) fn lane(&self, from: Id, to: Id) -> Result<&Lane> {
        self.profile
            .lanes
            .iter()
            .find(|l| l.from == from && l.to == to)
            .ok_or(Error::Unavailable)
    }
    pub(super) fn refuel(
        &mut self,
        actor: Actor,
        ship: Id,
        lots: u64,
        max_price_micro: u64,
    ) -> Result<Outcome> {
        let site = self.dock(actor, ship)?;
        if lots == 0 {
            return Err(Error::Invalid);
        }
        let p = &self.profile.ports[&site];
        if p.operator == actor {
            return Err(Error::SelfTrade);
        }
        if self.services.values().any(|s| s.site == site) {
            return Err(Error::Busy);
        }
        if multiply(lots, p.fuel_price_micro)? > max_price_micro {
            return Err(Error::Stale);
        }
        if plus(self.balance(Tank(ship), self.profile.propellant)?, lots)?
            > self.profile.vehicles[&ship].tank_lots
        {
            return Err(Error::Fuel);
        }
        let duration = ceil_rate(lots, 1_000_000, p.fuel_lots_per_second)?;
        if duration > MAX_DURATION as u64 {
            return Err(Error::Deadline);
        }
        let complete_us = self
            .book
            .now()
            .checked_add(duration as i64)
            .ok_or(Error::Overflow)?;
        let ports = vec![
            self.id(Store(p.operator, site))?,
            self.id(Tank(ship))?,
            self.id(Wallet(actor))?,
            self.id(Wallet(p.operator))?,
        ];
        let versions = self.book.recipe_batch(site, &ports)?.versions;
        let job = Job {
            recipe: site,
            version: 1,
            ports,
            versions,
            lots,
            allow_partial: false,
        };
        let id = self.next()?;
        self.operation(
            "refuel",
            Stock::Start {
                id,
                job,
                expires_us: complete_us,
            },
        )?;
        let service = Service {
            id,
            site,
            ship,
            complete_us,
        };
        self.services.insert(ship, service);
        Ok(Outcome::Refueling(service))
    }
    pub(super) fn stop_service(&mut self, actor: Actor, ship: Id) -> Result<Outcome> {
        self.dock(actor, ship)?;
        let id = self.services.get(&ship).ok_or(Error::Stale)?.id;
        let version = self.book.claim(id)?.version;
        self.operation("stop", Stock::Cancel { id, version })?;
        self.services.remove(&ship);
        Ok(Outcome::Applied)
    }
    pub(super) fn qualifies(&self, carrier: Actor, sponsor: &Sponsor, proof: &Proof) -> bool {
        carrier == proof.carrier
            && carrier != sponsor.issuer
            && carrier != proof.customer
            && sponsor.customers.contains(&proof.customer)
            && proof
                .voyage
                .and_then(|i| self.voyages.get(&i))
                .is_some_and(|v| {
                    v.quote.from == sponsor.from
                        && v.quote.to == sponsor.to
                        && v.contract == Some(proof.contract)
                })
    }
    pub(super) fn subsidy(
        &self,
        actor: Actor,
        from: Id,
        to: Id,
        id: Id,
        gross: u64,
    ) -> Result<Subsidy> {
        let sponsor = self.profile.sponsors.get(&id).ok_or(Error::Ineligible)?;
        if sponsor.expires_us <= self.book.now()
            || sponsor.from != from
            || sponsor.to != to
            || self.voyages.values().any(|v| {
                v.quote.subsidy.as_ref().is_some_and(|s| s.sponsor == id)
                    && self.actor(v.quote.ship) == Ok(actor)
            })
        {
            return Err(Error::Ineligible);
        }
        let deliveries = self
            .deliveries
            .iter()
            .filter_map(|(&id, p)| self.qualifies(actor, sponsor, p).then_some(id))
            .take(sponsor.threshold as usize)
            .collect::<Vec<_>>();
        let paid_micro = gross.min(sponsor.per_carrier_micro);
        if deliveries.len() != sponsor.threshold as usize
            || self.balance(Grant(id), MONEY)? < paid_micro
        {
            return Err(Error::Ineligible);
        }
        Ok(Subsidy {
            sponsor: id,
            deliveries,
            paid_micro,
        })
    }
    pub(super) fn quote(
        &self,
        actor: Actor,
        ship: Id,
        to: Id,
        sponsor: Option<Id>,
    ) -> Result<Quote> {
        let from = self.dock(actor, ship)?;
        if self.services.contains_key(&ship)
            || self
                .salvage
                .values()
                .any(|s| matches!(s,Salvage::Reserved{ship:id,..} if *id==ship))
        {
            return Err(Error::Busy);
        }
        let lane = self.lane(from, to)?;
        if self.profile.ports[&from].operator == actor {
            return Err(Error::SelfTrade);
        }
        let arrival_us = self
            .book
            .now()
            .checked_add(lane.duration_us)
            .ok_or(Error::Overflow)?;
        if let Some((_, c)) = self.assignment(ship)
            && let Kind::Freight { origin } = c.terms.kind
        {
            if origin != from || c.terms.destination != to {
                return Err(Error::Busy);
            }
            if !self.piloted && arrival_us >= c.terms.deliver_by_us {
                return Err(Error::Deadline);
            }
        }
        let tank = self.balance(Tank(ship), self.profile.propellant)?;
        let wet_mg = self.manifest(ship)?.wet_mg;
        if wet_mg > lane.max_wet_mg {
            return Err(Error::Capacity);
        }
        let fuel_lots = if self.piloted {
            0
        } else {
            plus(
                lane.fuel_base_lots,
                ceil_rate(wet_mg, lane.fuel_lots_per_tonne, 1_000_000_000)?,
            )?
        };
        if tank < fuel_lots {
            return Err(Error::Fuel);
        }
        let gross_micro = plus(
            lane.base_price_micro,
            ceil_rate(wet_mg, lane.price_micro_per_kg, 1_000_000)?,
        )?;
        let subsidy = sponsor
            .map(|id| self.subsidy(actor, from, to, id, gross_micro))
            .transpose()?;
        let charged_micro = gross_micro - subsidy.as_ref().map_or(0, |s| s.paid_micro);
        Ok(Quote {
            ship,
            from,
            to,
            wet_mg,
            fuel_lots,
            gross_micro,
            subsidy,
            charged_micro,
            arrival_us,
        })
    }
    pub(super) fn launch(
        &mut self,
        actor: Actor,
        dispatch: Dispatch,
        reading: Option<Reading>,
    ) -> Result<Outcome> {
        let Dispatch {
            ship,
            to,
            max_price_micro,
            sponsor,
        } = dispatch;
        if self.piloted != reading.is_some() {
            return Err(Error::Access);
        }
        if let Some(r) = reading {
            r.check(&self.manifest(ship)?)?;
        }
        let quote = self.quote(actor, ship, to, sponsor)?;
        if quote.charged_micro > max_price_micro {
            return Err(Error::Stale);
        }
        let provider = Wallet(self.profile.ports[&quote.from].operator);
        let mut legs = vec![
            (Tank(ship), Burned, self.profile.propellant, quote.fuel_lots),
            (Wallet(actor), provider, MONEY, quote.charged_micro),
        ];
        if let Some(s) = &quote.subsidy {
            legs.push((Grant(s.sponsor), provider, MONEY, s.paid_micro));
        }
        self.post("launch", &legs)?;
        let serial = self.next()?;
        let contract = self.assignment(ship).map(|(id, _)| id);
        self.voyages.insert(
            serial,
            Voyage {
                meter: reading.map(Meter::open),
                quote: quote.clone(),
                contract,
                departed_us: self.book.now(),
            },
        );
        self.ships.insert(ship, Location::EnRoute(serial));
        Ok(Outcome::Launched {
            voyage: serial,
            quote,
        })
    }

    pub(super) fn next_edge(&self, upper: i64) -> Result<i64> {
        let mut next = self.book.next_boundary(upper)?;
        for order in self.orders.values().filter(|o| o.state == OrderState::Open) {
            next = next.min(order.terms.expires_us);
        }
        for c in self.contracts.values() {
            match c.state {
                ContractState::Open => next = next.min(c.terms.accept_by_us),
                ContractState::Accepted { .. } => next = next.min(c.terms.deliver_by_us),
                _ => (),
            }
        }
        for location in self.ships.values() {
            if !self.piloted
                && let Location::EnRoute(id) = location
            {
                next = next.min(self.voyages.get(id).ok_or(Error::Corrupt)?.quote.arrival_us);
            }
        }
        for s in self.salvage.values() {
            if let Salvage::Reserved { until_us, .. } = s {
                next = next.min(*until_us);
            }
        }
        for (&id, s) in &self.profile.sponsors {
            if !self.expired_sponsors.contains(&id) {
                next = next.min(s.expires_us);
            }
        }
        if next <= self.book.now() {
            Err(Error::Corrupt)
        } else {
            Ok(next)
        }
    }
    /// The authority settles elapsed work before an arrival and expiration
    /// pass. New orders at that exact instant therefore see closed deadlines.
    pub(super) fn arrive(&mut self, at_us: i64, events: &mut Vec<Event>) -> Result<()> {
        self.entries.extend(self.book.advance(at_us)?);
        let mut publish = |actor, kind, reference| {
            events.push(Event {
                actor,
                kind,
                reference,
                at_us,
            })
        };
        for service in self
            .services
            .values()
            .copied()
            .filter(|s| s.complete_us == at_us)
            .collect::<Vec<_>>()
        {
            if self.book.claim(service.id)?.status != Status::Completed {
                return Err(Error::Corrupt);
            }
            self.services.remove(&service.ship);
            publish(
                self.actor(service.ship)?,
                EventKind::ServiceComplete,
                service.id,
            );
        }
        for (ship, loc) in self.ships.clone() {
            if !self.piloted
                && let Location::EnRoute(id) = loc
            {
                let q = &self.voyages[&id].quote;
                if q.arrival_us == at_us {
                    self.ships.insert(ship, Location::Docked(q.to));
                    publish(self.actor(ship)?, EventKind::Arrived, id);
                }
            }
        }
        let expiring: Vec<_> = self
            .orders
            .iter()
            .filter_map(|(&id, o)| {
                (o.state == OrderState::Open && o.terms.expires_us == at_us)
                    .then_some((id, o.actor))
            })
            .collect();
        for (id, actor) in expiring {
            self.cancel(actor, id, true)?;
            publish(actor, EventKind::OrderExpired, id);
        }
        let expiring: Vec<_> = self
            .contracts
            .iter()
            .filter_map(|(&id, c)| match c.state {
                ContractState::Open if c.terms.accept_by_us == at_us => Some((id, c.issuer, None)),
                ContractState::Accepted { carrier, .. } if c.terms.deliver_by_us == at_us => {
                    Some((id, c.issuer, Some(carrier)))
                }
                _ => None,
            })
            .collect();
        for (id, issuer, carrier) in expiring {
            if let Some(carrier) = carrier {
                self.forfeit(carrier, id)?;
                publish(issuer, EventKind::Default, id);
                publish(carrier, EventKind::Default, id);
            } else {
                self.cancel_offer(issuer, id, true)?;
                publish(issuer, EventKind::OfferExpired, id);
            }
        }
        for (wreck, s) in self.salvage.clone() {
            if let Salvage::Reserved {
                claim,
                ship,
                until_us,
            } = s
                && until_us == at_us
            {
                self.salvage.insert(wreck, Salvage::Available);
                publish(self.actor(ship)?, EventKind::ClaimExpired, claim);
            }
        }
        let expiring: Vec<_> = self
            .profile
            .sponsors
            .iter()
            .filter_map(|(&id, s)| (s.expires_us == at_us).then_some((id, s.issuer)))
            .collect();
        for (id, issuer) in expiring {
            let unspent = self.balance(Grant(id), MONEY)?;
            if unspent != 0 {
                self.post("refund", &[(Grant(id), Wallet(issuer), MONEY, unspent)])?;
            }
            self.expired_sponsors.insert(id);
            publish(issuer, EventKind::SponsorExpired, id);
        }
        Ok(())
    }
}
