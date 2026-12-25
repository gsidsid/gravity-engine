use super::*;

/// Rebind a command to an existing feature. Preserve the authenticated
/// caller, issue window, idempotency key, lease and configuration.
fn rebind<T>(order: &Order<Action>, slot: Slot, value: T) -> Order<T> {
    Order {
        id: order.id.clone(),
        slot,
        epoch: order.epoch,
        config: order.config,
        lease: order.lease.clone(),
        expires_us: order.expires_us,
        op: Op::Invoke(value),
    }
}

fn refusal(reason: market::Error) -> Result<&'static str, String> {
    if reason == market::Error::Corrupt {
        return Err("market invariant failure".into());
    }
    Ok(reason.code())
}

impl Harbor {
    fn occupied(&self, site: Id) -> usize {
        self.stored.values().filter(|b| b.site == site).count()
    }
    fn depart(
        &mut self,
        actor: Actor,
        cause: &str,
        dispatch: market::Dispatch,
        out: &mut Emit,
    ) -> Result<&'static str, String> {
        let id = dispatch.ship;
        let bay = self.stored.get(&id).ok_or("lost departure bay")?;
        let hull = &bay.model.fleet.ships[&id.0];
        let socket = hull.vehicle.state()?;
        let radius = self.registry[&id].radius_m;
        if self.space.active_count() >= self.space.limit {
            return Ok("CONTACT_CAPACITY");
        }
        for (&other, s) in &self.space.fleet.ships {
            let min = radius + self.registry[&Id(other)].radius_m;
            if (socket.r_m - s.vehicle.state()?.r_m).norm() <= min + 0.001 {
                return Ok("EXIT_OCCUPIED");
            }
        }
        let voyage = match self.market.depart(actor, cause, dispatch, &hull.vehicle) {
            Ok(market::Outcome::Launched { voyage, .. }) => voyage,
            Err(e) => return refusal(e),
            _ => return Err("unexpected departure posting".into()),
        };
        let mut bay = self.stored.remove(&id).ok_or("missing departure bay")?;
        let (ship, rig) = bay.model.withdraw(id.0)?;
        self.space.install(id.0, ship, rig)?;
        out.to(actor, id.0, "DEPARTED", cause, &voyage.0.to_le_bytes())?;
        Ok("DEPARTED")
    }
    fn capture(
        &mut self,
        actor: Actor,
        cause: &str,
        id: Id,
        site: Id,
        out: &mut Emit,
    ) -> Result<&'static str, String> {
        let m = self.market.manifest(id).map_err(fail)?;
        let Location::EnRoute(trip) = m.location else {
            return Ok("UNAVAILABLE");
        };
        let route = self.market.voyage(trip).ok_or("no voyage")?;
        if site != route.quote.to && site != route.quote.from {
            return Ok("WRONG_BERTH");
        }
        if route.meter.ok_or("no piloted voyage")?.observed_us >= self.now() {
            return Ok("TOO_EARLY");
        }
        let ship = &self.space.fleet.ships[&id.0];
        if ship.vehicle.burning() || ship.vehicle.scheduled() {
            return Ok("DRIVE_ARMED");
        }
        if self.space.is_active(id.0) {
            return Ok("CONTACT_CUSTODY");
        }
        let measured = self.approach(actor, id, site)?;
        if !measured.within_corridor {
            return Ok("APPROACH_UNSAFE");
        }
        if self.occupied(site) >= usize::from(self.layout.stations[&site].bays) {
            return Ok("NO_BAY");
        }
        let incoming = ship.vehicle.state()?;
        let rail = self.layout.at(site, self.now())?;
        let request = format!("latch.{}.{}", trip.0, self.now());
        let meter = match self
            .market
            .observe(&request, trip, &ship.vehicle, Some(site))
        {
            Ok(market::Outcome::Metered { meter, .. }) => meter,
            Err(e) => return refusal(e),
            _ => return Err("missing consumption receipt".into()),
        };
        let (mut s, rig) = self.space.withdraw(id.0)?;
        s.epoch = s.epoch.checked_add(1).ok_or("custody epoch exhausted")?;
        s.vehicle.set_motion(rail.r_m, rail.v_m_s)?;
        self.support
            .get_mut(&site)
            .ok_or("missing station account")?
            .capture(self.layout.mu_m3_s2, incoming, rail)?;
        let bay = Bay::new(&self.space, site, id, s, rig)?;
        if self.stored.insert(id, bay).is_some() {
            return Err("duplicate bay owner".into());
        }
        let detail = bincode::serialize(&(measured, meter)).map_err(|e| e.to_string())?;
        out.to(actor, id.0, "BERTH_SECURED", cause, &detail)?;
        Ok("BERTH_SECURED")
    }
    fn decant(
        &mut self,
        actor: Actor,
        cause: &str,
        r: market::Decant,
        out: &mut Emit,
    ) -> Result<&'static str, String> {
        let id = r.ship;
        // Retrying yesterday's transfer must not consume a meter receipt
        // or invalidate an otherwise valid capture at this cut.
        if let Some(previous) = self.market.decant_receipt(actor, cause, r) {
            return match previous {
                Ok(market::Outcome::Decanted { .. }) => Ok("DECANTED"),
                Ok(_) => Err("unexpected pump receipt".into()),
                Err(e) => refusal(e),
            };
        }
        let now = self.now();
        if self.space.is_active(id.0) {
            return Ok("CONTACT_CUSTODY");
        }
        let s = &mut self
            .space
            .fleet
            .ships
            .get_mut(&id.0)
            .ok_or("missing pump")?
            .vehicle;
        if s.scheduled() || s.burning() {
            return Ok("DRIVE_ARMED");
        }
        if !self.space.rigs[&id.0].powered || self.space.rigs[&id.0].failed {
            return Ok("PUMP_OFFLINE");
        }
        let Location::EnRoute(trip) = self.market.manifest(id).map_err(fail)?.location else {
            return Ok("UNAVAILABLE");
        };
        let meter = self
            .market
            .voyage(trip)
            .and_then(|v| v.meter)
            .ok_or("missing piloted voyage")?;
        if meter.observed_us < now {
            let key = format!("pump.{}.{}", trip.0, now);
            if let Err(e) = self.market.observe(&key, trip, s, None) {
                return refusal(e);
            }
        }
        let start = s.fuel_mg();
        match self.market.decant(actor, cause, r, s) {
            Err(e) => refusal(e),
            Ok(market::Outcome::Decanted { transferred_mg, .. }) => {
                if s.fuel_mg() == start {
                    return Ok("DECANTED");
                }
                if start.checked_add(transferred_mg) != Some(s.fuel_mg()) {
                    return Err("unbalanced pump".into());
                }
                let initial = &mut self.space.fleet.fuel_endowment_mg;
                *initial = initial
                    .checked_add(transferred_mg)
                    .ok_or("fuel capacity overflow")?;
                out.to(
                    actor,
                    id.0,
                    "DECANTED",
                    cause,
                    &transferred_mg.to_le_bytes(),
                )?;
                Ok("DECANTED")
            }
            _ => Err("unexpected pump response".into()),
        }
    }
}

impl Model for Harbor {
    type Action = Action;
    type Control = Manual;

    fn validate(&self, at: i64) -> Result<(), String> {
        if self.schema != 1
            || self.now() != at
            || self.market.now() != at
            || !self.market.piloted()
            || !(1..=LIMIT).contains(&self.registry.len())
            || self.registry.len() != self.stored.len() + self.space.fleet.ships.len()
            || self.space.reference.mu != self.layout.mu_m3_s2
            || self.space.fleet.primary_radius_m != self.layout.primary_radius_m
            || !self.support.keys().eq(self.layout.stations.keys())
        {
            return Err("invalid authority time, capacity or field".into());
        }
        self.layout.validate()?;
        self.space.validate(at)?;
        self.market.validate().map_err(fail)?;
        let mut balance = 0i128;
        for (&site, account) in &self.support {
            account.check()?;
            if self.occupied(site) > usize::from(self.layout.stations[&site].bays) {
                return Err("station over capacity".into());
            }
            balance += i128::from(account.transferred_mg);
        }
        for (&id, bay) in &self.stored {
            if !self.registry.contains_key(&id)
                || !self.support.contains_key(&bay.site)
                || bay.model.fleet.ships.len() != 1
                || !bay.model.fleet.ships.contains_key(&id.0)
                || bay.model.active_count() != 0
                || bay.model.survey.is_some()
            {
                return Err("inconsistent bay ownership".into());
            }
            bay.model.validate(at)?;
        }
        for (&id, reg) in &self.registry {
            let m = self.reading(id)?;
            balance += i128::from(m.posted.wet_mg) - i128::from(m.unmetered_mg)
                + i128::from(m.spent_mg)
                - i128::from(reg.initial_wet_mg);
        }
        if balance != 0 {
            return Err("hull, payload, tank or service imbalance".into());
        }
        Ok(())
    }
    fn permit(&self, actor: Actor, slot: Slot, op: &Op<Action>) -> Option<Permit> {
        match op {
            Op::Invoke(Action::Trade(a)) if slot == trade_slot(actor) => {
                self.market
                    .permit(actor, market::exchange_slot(actor), &Op::Invoke(a.clone()))
            }
            Op::Invoke(Action::Depart(request)) if slot == trade_slot(actor) => {
                let s = self
                    .stored
                    .get(&request.ship)?
                    .model
                    .fleet
                    .ships
                    .get(&request.ship.0)?;
                (s.owner == actor).then_some(Permit {
                    epoch: s.epoch,
                    config: s.vehicle.config,
                    lease_required: false,
                })
            }
            // Ship-to-ship fuel requires two matching commercial legs. The
            // free fleet's standalone donation command cannot bypass custody.
            Op::Invoke(Action::Fly(flight::Action::Donate { .. })) => None,
            Op::Invoke(Action::Fly(a)) => self.space.permit(actor, slot, &Op::Invoke(a.clone())),
            Op::Invoke(Action::Decant { .. } | Action::Capture { .. }) | Op::Claim => {
                self.space.permit(actor, slot, &Op::Claim)
            }
            Op::Release => self.space.permit(actor, slot, &Op::Release),
            _ => None,
        }
    }
    fn phase(a: &Action) -> Phase {
        match a {
            Action::Fly(a) => Physical::phase(a),
            Action::Trade(a) => Market::phase(a),
            Action::Depart(_) => Phase::Start,
            Action::Capture { .. } | Action::Decant { .. } => Phase::Settle,
        }
    }
    fn next(&self, from: i64, limit: i64) -> Result<i64, String> {
        let mut t = self.space.next(from, self.market.next(from, limit)?)?;
        for b in self.stored.values() {
            t = b.model.next(from, t)?
        }
        Ok(t)
    }
    fn arrive(&mut self, from: i64, out: &mut Emit) -> Result<(), String> {
        let before = self.docked_before()?;
        self.space.arrive(from, out)?;
        for bay in self.stored.values_mut() {
            bay.model.arrive(from, out)?
        }
        self.market.arrive(from, out)?;
        self.sync_docked(before)
    }
    fn apply(
        &mut self,
        call: Call<Action>,
        action: &Action,
        out: &mut Emit,
    ) -> Result<&'static str, String> {
        let actor = call.actor;
        let earliest_us = call.earliest_us;
        let slot = call.order.slot;
        let id = Id(slot.entity);
        let cause = &call.order.id;
        match action {
            Action::Fly(a) => {
                let order = rebind(call.order, slot, a.clone());
                self.space.apply(
                    Call {
                        actor,
                        order: &order,
                        earliest_us,
                    },
                    a,
                    out,
                )
            }
            Action::Trade(a) => {
                let before = self.docked_before()?;
                let order = rebind(call.order, market::exchange_slot(actor), a.clone());
                let result = self.market.apply(
                    Call {
                        actor,
                        order: &order,
                        earliest_us,
                    },
                    a,
                    out,
                )?;
                self.sync_docked(before)?;
                Ok(result)
            }
            Action::Depart(request) => self.depart(actor, cause, *request, out),
            Action::Capture { site } => self.capture(actor, cause, id, *site, out),
            Action::Decant { lots, forfeit } => self.decant(
                actor,
                cause,
                market::Decant {
                    ship: id,
                    lots: *lots,
                    forfeit: *forfeit,
                },
                out,
            ),
        }
    }
    fn neutral(value: &Manual) -> bool {
        Fleet::neutral(value)
    }
    fn control(
        &mut self,
        slot: Slot,
        value: Option<&Manual>,
        out: &mut Emit,
    ) -> Result<bool, String> {
        self.space.control(slot, value, out)
    }
    fn resolve(&mut self, phase: Phase, out: &mut Emit) -> Result<(), String> {
        self.space.resolve(phase, out)?;
        for bay in self.stored.values_mut() {
            bay.model.resolve(phase, out)?
        }
        self.market.resolve(phase, out)
    }
}
