use super::*;

impl State {
    pub(super) fn offer(&mut self, actor: Actor, terms: Terms) -> Result<Outcome> {
        self.good(terms.good)?;
        let now = self.book.now();
        if !due(now, terms.deliver_by_us)
            || terms.accept_by_us <= now
            || terms.accept_by_us >= terms.deliver_by_us
        {
            return Err(Error::Deadline);
        }
        if !self.profile.ports.contains_key(&terms.destination)
            || terms.lots == 0
            || terms.lots > MAX
            || terms.reward_micro == 0
            || terms.reward_micro > MAX
            || terms.collateral_micro > MAX
        {
            return Err(Error::Invalid);
        }
        if self
            .contracts
            .values()
            .filter(|c| {
                matches!(
                    c.state,
                    ContractState::Open | ContractState::Accepted { .. }
                )
            })
            .count()
            >= MAX_ORDERS
        {
            return Err(Error::Limit);
        }
        let mut legs = vec![(Wallet(actor), Deposit(actor), MONEY, terms.reward_micro)];
        if let Kind::Freight { origin } = terms.kind {
            if !self.profile.lanes.iter().any(|l| {
                l.from == origin
                    && l.to == terms.destination
                    && (self.piloted || l.duration_us < terms.deliver_by_us - now)
            }) {
                return Err(Error::Unavailable);
            }
            legs.push((
                Store(actor, origin),
                Escrow(actor, origin),
                terms.good,
                terms.lots,
            ));
        }
        self.post("offer", &legs)?;
        let id = self.next()?;
        self.contracts.insert(
            id,
            Contract {
                submitted_us: now,
                acceptance: None,
                issuer: actor,
                terms,
                state: ContractState::Open,
            },
        );
        Ok(Outcome::Contract(id))
    }
    pub(super) fn cancel_offer(&mut self, actor: Actor, id: Id, expired: bool) -> Result<Outcome> {
        let contract = self
            .contracts
            .get(&id)
            .filter(|c| c.issuer == actor)
            .ok_or(Error::Access)?;
        if contract.state != ContractState::Open {
            return Err(Error::Stale);
        }
        let t = &contract.terms;
        let mut legs = vec![(Deposit(actor), Wallet(actor), MONEY, t.reward_micro)];
        if let Kind::Freight { origin } = t.kind {
            legs.push((Escrow(actor, origin), Store(actor, origin), t.good, t.lots));
        }
        self.post("withdraw", &legs)?;
        self.contracts.get_mut(&id).unwrap().state = if expired {
            ContractState::Expired
        } else {
            ContractState::Cancelled
        };
        Ok(Outcome::Applied)
    }
    pub(super) fn assignment(&self, ship: Id) -> Option<(Id, &Contract)> {
        self.contracts.iter().find_map(|(&id, c)| match c.state {
            ContractState::Accepted { ship: s, .. } if s == ship => Some((id, c)),
            _ => None,
        })
    }
    pub(super) fn accept(&mut self, carrier: Actor, id: Id, ship: Id) -> Result<Outcome> {
        let site = self.dock(carrier, ship)?;
        let contract = self.contracts.get(&id).ok_or(Error::Unavailable)?;
        if contract.issuer == carrier {
            return Err(Error::SelfTrade);
        }
        if contract.state != ContractState::Open {
            return Err(Error::Stale);
        }
        if self.assignment(ship).is_some() {
            return Err(Error::Busy);
        }
        let t = &contract.terms;
        let mut legs = vec![(Wallet(carrier), Deposit(carrier), MONEY, t.collateral_micro)];
        if let Kind::Freight { origin } = t.kind {
            if site != origin {
                return Err(Error::Unavailable);
            }
            let lane = self.lane(origin, t.destination)?;
            if !self.piloted && lane.duration_us >= t.deliver_by_us - self.book.now() {
                return Err(Error::Deadline);
            }
            legs.push((
                Escrow(contract.issuer, origin),
                Parcel(contract.issuer, ship),
                t.good,
                t.lots,
            ));
        }
        if legs.iter().any(|l| l.3 > 0) {
            self.post("accept", &legs)?;
        }
        self.capacity(ship)?;
        let bound = self.contracts.get_mut(&id).unwrap();
        bound.acceptance = Some(Acceptance {
            carrier,
            ship,
            at_us: self.book.now(),
        });
        bound.state = ContractState::Accepted { carrier, ship };
        Ok(Outcome::Applied)
    }
    fn accepted(&self, actor: Actor, id: Id) -> Result<(&Contract, Id)> {
        let c = self.contracts.get(&id).ok_or(Error::Unavailable)?;
        match c.state {
            ContractState::Accepted { carrier, ship } if carrier == actor => Ok((c, ship)),
            ContractState::Accepted { .. } => Err(Error::Access),
            _ => Err(Error::Stale),
        }
    }
    pub(super) fn deliver(&mut self, carrier: Actor, id: Id) -> Result<Outcome> {
        let (contract, ship) = self.accepted(carrier, id)?;
        let t = &contract.terms;
        if self.dock(carrier, ship)? != t.destination {
            return Err(Error::Unavailable);
        }
        if self.book.now() >= t.deliver_by_us {
            return Err(Error::Deadline);
        }
        let customer = contract.issuer;
        let (source, voyage) = match t.kind {
            Kind::Freight { origin } => {
                let voyage = self
                    .voyages
                    .iter()
                    .find_map(|(&serial, v)| {
                        (v.contract == Some(id)
                            && v.quote.from == origin
                            && v.quote.to == t.destination
                            && v.quote.ship == ship
                            && v.meter.map_or(v.quote.arrival_us <= self.book.now(), |m| {
                                m.docked == Some(t.destination)
                            }))
                        .then_some(serial)
                    })
                    .ok_or(Error::Unavailable)?;
                (Parcel(customer, ship), Some(voyage))
            }
            Kind::Procurement => (Cargo(ship), None),
        };
        let proof = Proof {
            contract: id,
            customer,
            carrier,
            ship,
            voyage,
            lots: t.lots,
            good: t.good,
            delivered_us: self.book.now(),
        };
        self.post(
            "delivery",
            &[
                (source, Store(customer, t.destination), t.good, t.lots),
                (Deposit(customer), Wallet(carrier), MONEY, t.reward_micro),
                (Deposit(carrier), Wallet(carrier), MONEY, t.collateral_micro),
            ],
        )?;
        self.deliveries.insert(id, proof.clone());
        self.contracts.get_mut(&id).unwrap().state = ContractState::Completed;
        Ok(Outcome::Delivered(proof))
    }
    /// The issuer receives the collateral on breach. Title to sealed freight
    /// then passes to the carrier in place, even if currently in transit.
    pub(super) fn forfeit(&mut self, carrier: Actor, id: Id) -> Result<Outcome> {
        let (contract, ship) = self.accepted(carrier, id)?;
        let t = &contract.terms;
        let customer = contract.issuer;
        let mut legs = vec![
            (Deposit(customer), Wallet(customer), MONEY, t.reward_micro),
            (
                Deposit(carrier),
                Wallet(customer),
                MONEY,
                t.collateral_micro,
            ),
        ];
        if matches!(t.kind, Kind::Freight { .. }) {
            legs.push((Parcel(customer, ship), Cargo(ship), t.good, t.lots));
        }
        self.post("breach", &legs)?;
        self.contracts.get_mut(&id).unwrap().state = ContractState::Defaulted;
        Ok(Outcome::Applied)
    }
    pub(super) fn claim(&mut self, actor: Actor, wreck: Id, ship: Id) -> Result<Outcome> {
        let site = self.dock(actor, ship)?;
        let w = self
            .profile
            .wrecks
            .get(&wreck)
            .filter(|w| w.at == site)
            .ok_or(Error::Unavailable)?;
        if self.salvage.get(&wreck) != Some(&Salvage::Available)
            || self
                .salvage
                .values()
                .any(|s| matches!(s,Salvage::Reserved{ship:s,..} if *s==ship))
        {
            return Err(Error::Busy);
        }
        let until_us = self
            .book
            .now()
            .checked_add(w.claim_us)
            .ok_or(Error::Overflow)?;
        let state = Salvage::Reserved {
            claim: self.next()?,
            ship,
            until_us,
        };
        self.salvage.insert(wreck, state);
        Ok(Outcome::Salvage(state))
    }
    fn claimed(&self, actor: Actor, wreck: Id, claim: Id) -> Result<Id> {
        let Some(&Salvage::Reserved {
            claim: active,
            ship,
            ..
        }) = self.salvage.get(&wreck)
        else {
            return Err(Error::Stale);
        };
        if active != claim {
            return Err(Error::Stale);
        }
        if self.dock(actor, ship)? != self.profile.wrecks[&wreck].at {
            return Err(Error::Unavailable);
        }
        Ok(ship)
    }
    pub(super) fn recover(
        &mut self,
        actor: Actor,
        wreck: Id,
        claim: Id,
        good: UnitId,
        lots: u64,
    ) -> Result<Outcome> {
        let ship = self.claimed(actor, wreck, claim)?;
        self.good(good)?;
        self.post("salvage", &[(Derelict(wreck), Cargo(ship), good, lots)])?;
        self.capacity(ship)?;
        if self.qty(Derelict(wreck))?.is_empty() {
            self.salvage.insert(wreck, Salvage::Exhausted);
        }
        Ok(Outcome::Salvage(self.salvage[&wreck]))
    }
    pub(super) fn release(&mut self, actor: Actor, wreck: Id, claim: Id) -> Result<Outcome> {
        self.claimed(actor, wreck, claim)?;
        self.salvage.insert(wreck, Salvage::Available);
        Ok(Outcome::Salvage(Salvage::Available))
    }
}
