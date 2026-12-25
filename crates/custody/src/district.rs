use super::*;

impl District {
    /// Every physical assembly has exactly one book, even when empty. All
    /// transferable domains share the same epoch and cadence. The profile owns
    /// preallocated observation aliases, compatible hardware and route policy.
    pub fn create(
        name: &str,
        frame: &str,
        hz: u32,
        physical: Physical,
        books: BTreeMap<u64, Book>,
        routes: BTreeMap<String, Route>,
    ) -> Sim<Domain<Self>> {
        let epoch_us = physical.now();
        if !checked_name(name)
            || !gravity_flight::identifier(frame)
            || !(1..=240).contains(&hz)
            || routes.len() > 128
        {
            return Err("invalid domain configuration".into());
        }
        for (dest, route) in &routes {
            if !checked_name(dest) || name == dest {
                return Err("invalid destination".into());
            }
            match &route.law {
                Law::Drift { duration_us, .. } if !(1..=604_800_000_000).contains(duration_us) => {
                    return Err("invalid route interval".into());
                }
                Law::Jump(j) => {
                    j.validate()?;
                    if j.source != frame || j.source_mu != physical.reference.mu {
                        return Err("invalid jump field".into());
                    }
                }
                _ => {}
            }
        }
        Domain::new(
            epoch_us,
            hz,
            Self {
                name: name.into(),
                frame: frame.into(),
                epoch_us,
                hz,
                tick: 0,
                physical,
                books,
                routes,
                preparing: BTreeMap::new(),
                chain: vec![0; 32],
                changes: Default::default(),
            },
        )
    }
    pub fn inventory(&self, actor: Actor, root: u64) -> Option<gravity_processes::View> {
        self.books.get(&root)?.view(actor)
    }
    /// Privileged projection used by simulation, operators and acceptance tests.
    pub fn book(&self, root: u64) -> Option<&Book> {
        self.books.get(&root)
    }
    pub fn name(&self) -> &str {
        &self.name
    }
    pub fn frame(&self) -> &str {
        &self.frame
    }
    pub fn route(&self, destination: &str) -> Option<&Route> {
        self.routes.get(destination)
    }
    pub fn preparing(&self, entity: u64) -> Option<(&str, i64)> {
        self.preparing
            .get(&entity)
            .map(|spool| (spool.destination.as_str(), spool.started_us))
    }
    pub(super) fn stage(&mut self, change: Change) -> Sim<()> {
        let payload = bytes(&change)?;
        if self.changes.len() >= MAX_CHANGES || payload.len() > MAX_TRANSFER {
            return Err("linked effect budget".into());
        }
        self.chain = chain(&self.chain, self.tick, self.changes.len(), &payload);
        let transfer = match &change {
            Change::Departure(ticket) => Some((bytes(ticket)?, ticket.initial_status()?)),
            Change::Transition {
                ticket,
                disposition,
                ..
            } => Some((bytes(ticket)?, disposition.clone())),
            Change::Stock(_) => None,
        };
        std::sync::Arc::make_mut(&mut self.changes).push(Staged {
            change,
            payload,
            chain: self.chain.clone(),
            transfer,
        });
        Ok(())
    }
    pub(super) fn entries(
        &mut self,
        entries: impl IntoIterator<Item = Entry>,
        out: &mut Emit,
    ) -> Sim<()> {
        for entry in entries {
            record(&entry, out)?;
            self.stage(Change::Stock(entry))?;
        }
        Ok(())
    }
    fn exchange(
        &mut self,
        root: u64,
        to: u64,
        epoch: u64,
        parcel: &Parcel,
        cause: &Cause,
        out: &mut Emit,
    ) -> Sim<&'static str> {
        let fleet = &self.physical.fleet;
        let Some(receiver) = fleet.ships.get(&to) else {
            return Ok("UNAVAILABLE");
        };
        if root == to
            || self.physical.is_active(root)
            || self.physical.is_active(to)
            || receiver.epoch != epoch
            || !matches!(fleet.access, gravity_fleet::Access::SharedService)
            || (receiver.owner != cause.actor && !receiver.service.contains(&cause.actor))
        {
            return Ok("UNAVAILABLE");
        }
        let donor = &fleet.ships[&root];
        let (a, b) = (donor.vehicle.state()?, receiver.vehicle.state()?);
        if (a.r_m - b.r_m).norm() > 20. || (a.v_m_s - b.v_m_s).norm() > 10. {
            return Ok("OUT_OF_REACH");
        }
        let mut source = self.books[&root].clone();
        let mut destination = self.books[&to].clone();
        let entries = match source.deliver(&mut destination, cause, parcel) {
            Ok(entries) => entries,
            Err(e) => return Ok(e.code()),
        };
        let mg = donor
            .vehicle
            .cargo_mg
            .checked_sub(source.mass_mg().map_err(txt)?)
            .ok_or("unbalanced shipment")?;
        if receiver.vehicle.cargo_mg.checked_add(mg) != Some(destination.mass_mg().map_err(txt)?) {
            return Err("unbalanced receipt".into());
        }
        if mg > 0 {
            let (mut debit, mut credit) = (donor.vehicle.clone(), receiver.vehicle.clone());
            if debit.post_cargo(-(mg as i64), a.v_m_s).is_err()
                || credit.post_cargo(mg as i64, a.v_m_s).is_err()
            {
                return Ok("MASS_LIMIT");
            }
            let heat = 0.5
                * (mg as f64 / 1e6)
                * (b.mass_kg / credit.mass_kg())
                * (a.v_m_s - b.v_m_s).norm_squared();
            self.physical.fleet.transfer_heat_j += heat;
            self.physical.fleet.ships.get_mut(&root).unwrap().vehicle = debit;
            self.physical.fleet.ships.get_mut(&to).unwrap().vehicle = credit;
        }
        self.books.insert(root, source);
        self.books.insert(to, destination);
        self.entries(entries, out)?;
        Ok("DELIVERED")
    }
    pub(super) fn valid_spool(&self, id: u64, s: &Spool) -> bool {
        let Some(ship) = self.physical.fleet.ships.get(&id) else {
            return false;
        };
        let v = &ship.vehicle;
        s.revision == v.revision
            && s.epoch == ship.epoch
            && !v.burning()
            && !v.scheduled()
            && !self.physical.rigs[&id].failed
            && self.physical.rigs[&id].powered
            && !self.physical.is_active(id)
    }
    fn pilot_permit(&self, actor: Actor, slot: Slot, op: &Op<Pilot>) -> Option<Permit> {
        self.physical.permit(actor, slot, op)
    }
}
impl Model for District {
    type Action = Action;
    type Control = Manual;
    fn validate(&self, at: i64) -> Sim<()> {
        self.physical.validate(at)?;
        if Clock::new(self.epoch_us, self.hz)?.boundary(self.tick)? != at
            || self.books.len() != self.physical.rigs.len()
            || self.chain.len() != 32
            || self
                .preparing
                .iter()
                .any(|(&root, spool)| !self.valid_spool(root, spool) || spool.started_us > at)
        {
            return Err("bad registry, clock or preparation".into());
        }
        for (&id, ship) in &self.physical.fleet.ships {
            if ship.vehicle.frame != self.frame {
                return Err("inconsistent inertial frame".into());
            }
            check_book(
                self.books.get(&id).ok_or("missing inventory")?,
                id,
                ship,
                at,
            )?;
        }
        Ok(())
    }
    fn permit(&self, actor: Actor, slot: Slot, op: &Op<Action>) -> Option<Permit> {
        match op {
            Op::Claim => self.pilot_permit(actor, slot, &Op::Claim),
            Op::Release => self.pilot_permit(actor, slot, &Op::Release),
            Op::Invoke(Action::Pilot(p)) => self.pilot_permit(actor, slot, &Op::Invoke(p.clone())),
            Op::Invoke(Action::Stock(_)) => {
                let b = self.books.get(&slot.entity)?;
                let access=b.accounts().values().any(|a|actor==a.custodian || actor==a.owner) ||
                    b.claims().values().any(|c|matches!(&c.purpose,gravity_processes::Purpose::Agreement{required,..} if c.status.active() && required.contains(&actor)));
                let s = self.physical.fleet.ships.get(&slot.entity)?;
                (slot == stock_slot(slot.entity) && actor > 0 && access).then_some(Permit {
                    epoch: s.epoch,
                    config: s.vehicle.config,
                    lease_required: false,
                })
            }
            Op::Invoke(Action::Gate(_)) => {
                (actor == 0 && slot == Slot::default()).then_some(Permit {
                    epoch: 1,
                    config: 1,
                    lease_required: false,
                })
            }
            _ => self.pilot_permit(actor, slot, &Op::Claim),
        }
    }
    fn phase(action: &Action) -> Phase {
        match action {
            Action::Pilot(p) => Physical::phase(p),
            Action::Stock(Stock::Cancel { .. } | Stock::Pause { .. }) => Phase::Cancel,
            _ => Phase::Settle,
        }
    }
    fn next(&self, from: i64, mut limit: i64) -> Sim<i64> {
        for book in self.books.values() {
            limit = book.next_boundary(limit).map_err(txt)?;
        }
        self.physical.next(from, limit)
    }
    fn arrive(&mut self, from: i64, out: &mut Emit) -> Sim<()> {
        let clock = Clock::new(self.epoch_us, self.hz)?;
        let current = clock.boundary(self.tick)?;
        if from == current {
            self.changes = Default::default();
            self.tick = self.tick.checked_add(1).ok_or("clock overflow")?;
        }
        if out.at() > clock.boundary(self.tick)? {
            return Err("cadence mismatch".into());
        }
        self.physical.arrive(from, out)?;
        let mut entries = vec![];
        for book in self.books.values_mut() {
            entries.extend(book.advance(out.at()).map_err(txt)?);
        }
        self.entries(entries, out)
    }
    fn apply(&mut self, call: Call<Action>, action: &Action, out: &mut Emit) -> Sim<&'static str> {
        let root = call.order.slot.entity;
        let cause = Cause {
            actor: call.actor,
            command: call.order.id.clone(),
        };
        match action {
            Action::Pilot(p) => {
                let order = Order {
                    id: call.order.id.clone(),
                    slot: call.order.slot,
                    epoch: call.order.epoch,
                    config: call.order.config,
                    lease: call.order.lease.clone(),
                    expires_us: call.order.expires_us,
                    op: Op::Invoke(p.clone()),
                };
                self.physical.apply(
                    Call {
                        actor: call.actor,
                        earliest_us: call.earliest_us,
                        order: &order,
                    },
                    p,
                    out,
                )
            }
            Action::Stock(a) => {
                if self.physical.rigs[&root].failed
                    && matches!(a, Stock::Start { .. } | Stock::Resume { .. })
                {
                    return Ok("REPAIR_REQUIRED");
                }
                let book = self.books.get_mut(&root).unwrap();
                match book.execute(&cause, a) {
                    Err(e) => Ok(e.code()),
                    Ok(entry) => {
                        self.entries([entry], out)?;
                        Ok("APPLIED")
                    }
                }
            }
            Action::Deliver { to, epoch, parcel } => {
                self.exchange(root, *to, *epoch, parcel, &cause, out)
            }
            Action::Prepare { destination } => {
                if !matches!(
                    self.routes.get(destination).map(|r| &r.law),
                    Some(Law::Jump(_))
                ) {
                    return Ok("UNKNOWN_ROUTE");
                }
                let ship = &self.physical.fleet.ships[&root];
                let spool = Spool {
                    destination: destination.clone(),
                    started_us: out.at(),
                    revision: ship.vehicle.revision,
                    epoch: ship.epoch,
                };
                if !self.valid_spool(root, &spool) {
                    return Ok("NOT_READY");
                }
                self.preparing.insert(root, spool);
                out.to(
                    cause.actor,
                    root,
                    "CHARGING",
                    &cause.command,
                    destination.as_bytes(),
                )?;
                Ok("CHARGING")
            }
            Action::Depart { destination } => self.depart(root, destination, &cause, out),
            Action::Gate(decision) => self.receive(decision, out),
        }
    }
    fn neutral(value: &Manual) -> bool {
        Physical::neutral(value)
    }
    fn control(&mut self, slot: Slot, value: Option<&Manual>, out: &mut Emit) -> Sim<bool> {
        self.physical.control(slot, value, out)
    }
    fn resolve(&mut self, phase: Phase, out: &mut Emit) -> Sim<()> {
        self.physical.resolve(phase, out)?;
        if phase == Phase::Invalidate {
            let mut entries = vec![];
            for (&id, rig) in &self.physical.rigs {
                if rig.failed {
                    entries.extend(self.books.get_mut(&id).unwrap().loss().map_err(txt)?);
                }
            }
            self.entries(entries, out)?;
        }
        if phase == Phase::Settle {
            for (id, s) in std::mem::take(&mut self.preparing) {
                if self.valid_spool(id, &s) {
                    self.preparing.insert(id, s);
                } else if let Some(ship) = self.physical.fleet.ships.get(&id) {
                    out.to(ship.owner, id, "CHARGE_INTERRUPTED", "", b"")?;
                }
            }
        }
        Ok(())
    }
}
