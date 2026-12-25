//! One ticket owns one welded assembly. A solver-held assembly cannot leave.
//! Drift uses the actual coupled model. Jump owns translation independently,
//! with standby, thermal, spin and work continuing on the same absolute clock.
use super::*;

#[derive(Clone, Serialize, Deserialize)]
struct Crossing {
    profile: Box<Jump>,
    exit: Arrival,
    ship: Ship,
    rig: Rig,
    hardware: Hardware,
}
impl Crossing {
    fn next(&self, from: i64, limit: i64) -> Sim<i64> {
        let mut dt = self
            .rig
            .next_power_edge(&self.hardware, (limit - from).min(16_667))?;
        if self.exit.at_us > from {
            dt = dt.min(self.exit.at_us - from);
        }
        if !self.rig.failed {
            let requested = (self.rig.remainder + self.hardware.standby_mw * dt as u64) / 1_000_000;
            let mj = requested.min(self.rig.bus.ports[&self.hardware.source].units);
            let watts = mj as f64 * 1000. / (dt as f64 * self.rig.cells.len() as f64);
            for mut c in self.rig.cells.iter().copied() {
                if let Some(edge) = c.advance(dt, watts, self.hardware.failure_k)? {
                    dt = dt.min(edge.max(1));
                }
            }
        }
        Ok(from + dt)
    }
    fn advance(&mut self, root: u64, from: i64, out: &mut Emit) -> Sim<()> {
        let dt = out.at() - from;
        if self.rig.spin.norm_squared() > 0. {
            self.rig.orientation =
                nalgebra::UnitQuaternion::from_scaled_axis(self.rig.spin * (dt as f64 / 1e6))
                    * self.rig.orientation;
            self.rig.orientation.renormalize();
        }
        if let Some(reason) = self.rig.advance(&self.hardware, dt, 0.)?
            && !self.rig.failed
        {
            self.rig.failed = true;
            self.ship.vehicle.set_feed(false, &mut vec![])?;
            out.to(self.ship.owner, root, reason, "", b"")?;
        }
        Ok(())
    }
}
#[derive(Clone, Serialize, Deserialize)]
enum Path {
    Drift(Box<Physical>),
    Jump(Box<Crossing>),
}
#[derive(Clone, Serialize, Deserialize)]
pub(super) struct Carrier {
    root: u64,
    path: Path,
    pub(super) book: Book,
    #[serde(skip)]
    entries: Vec<Entry>,
}
impl Carrier {
    pub(super) fn parts(&self) -> (&Ship, &Rig, &Hardware) {
        match &self.path {
            Path::Drift(world) => {
                let rig = &world.rigs[&self.root];
                (
                    &world.fleet.ships[&self.root],
                    rig,
                    &world.definitions[&rig.hardware],
                )
            }
            Path::Jump(c) => (&c.ship, &c.rig, &c.hardware),
        }
    }
    fn children(&self) -> BTreeSet<(i16, u64)> {
        self.parts()
            .2
            .dry
            .parts()
            .keys()
            .map(|&key| (1, key))
            .chain(self.book.accounts().keys().map(|key| (2, key.0)))
            .collect()
    }
    fn stops(&mut self) -> Sim<Vec<gravity_flight::Record>> {
        let ship = match &mut self.path {
            Path::Drift(w) => w.fleet.ships.get_mut(&self.root).ok_or("missing carrier")?,
            Path::Jump(c) => &mut c.ship,
        };
        let mut records = vec![];
        ship.vehicle.cancel(None, "RETIRED", &mut records)?;
        self.entries.extend(self.book.retire().map_err(txt)?);
        Ok(records)
    }
}
impl Model for Carrier {
    type Action = ();
    type Control = ();
    fn validate(&self, at: i64) -> Sim<()> {
        match &self.path {
            Path::Drift(w) => {
                w.validate(at)?;
                if w.rigs.len() != 1 || !w.rigs.contains_key(&self.root) || w.is_active(self.root) {
                    return Err("transfer contains unsupported dependencies".into());
                }
            }
            Path::Jump(c) => {
                c.profile.validate()?;
                c.ship.vehicle.validate()?;
                c.hardware.validate()?;
                c.rig.validate(&c.hardware)?;
                let v = &c.ship.vehicle;
                if v.now() > at
                    || v.burning()
                    || v.scheduled()
                    || v.frame != c.profile.source
                    || v.mu_m3_s2 != c.profile.source_mu
                    || v.now().checked_add(c.profile.transit_us) != Some(c.exit.at_us)
                    || v.mass_kg() != c.exit.body.mass_kg
                {
                    return Err("incompatible jump continuation".into());
                }
            }
        }
        check_book(&self.book, self.root, self.parts().0, at)
    }
    fn permit(&self, _: Actor, _: Slot, _: &Op<()>) -> Option<Permit> {
        None
    }
    fn apply(&mut self, _: Call<()>, _: &(), _: &mut Emit) -> Sim<&'static str> {
        Err("sealed ticket".into())
    }
    fn control(&mut self, _: Slot, _: Option<&()>, _: &mut Emit) -> Sim<bool> {
        Ok(false)
    }
    fn neutral(_: &()) -> bool {
        true
    }
    fn next(&self, from: i64, limit: i64) -> Sim<i64> {
        let limit = self.book.next_boundary(limit).map_err(txt)?;
        match &self.path {
            Path::Drift(w) => w.next(from, limit),
            Path::Jump(c) => c.next(from, limit),
        }
    }
    fn arrive(&mut self, from: i64, out: &mut Emit) -> Sim<()> {
        match &mut self.path {
            Path::Drift(w) => w.arrive(from, out)?,
            Path::Jump(c) => c.advance(self.root, from, out)?,
        }
        self.entries
            .extend(self.book.advance(out.at()).map_err(txt)?);
        Ok(())
    }
    fn resolve(&mut self, phase: Phase, out: &mut Emit) -> Sim<()> {
        if let Path::Drift(w) = &mut self.path {
            w.resolve(phase, out)?;
        }
        if phase == Phase::Invalidate && self.parts().1.failed {
            self.entries.extend(self.book.loss().map_err(txt)?);
        }
        Ok(())
    }
}

fn radius(def: &Hardware) -> Sim<f64> {
    let b = def.dry.compound()?.compute_local_bounding_sphere();
    Ok(b.radius + (b.center - def.dry.properties()?.center_m).norm())
}
impl Ticket {
    pub(super) fn initial_status(&self) -> Sim<Disposition> {
        Ok(Disposition::Waiting {
            reason: "IN_TRANSIT".into(),
            notice: self.notice()?,
        })
    }
    pub(super) fn notice(&self) -> Sim<Notice> {
        let now = self.anchor.now;
        let mut limit = self
            .anchor
            .boundary(self.anchor.tick.checked_add(1).ok_or("clock exhausted")?)?;
        if self.maturity_us > now {
            limit = limit.min(self.maturity_us);
        }
        let next_us = self.anchor.model.next(now, limit)?;
        Ok(Notice {
            id: self.id.clone(),
            destination: self.destination.clone(),
            version: self.version,
            revision: self.revision,
            digest: digest(&bytes(self)?),
            next_us,
        })
    }
    pub(super) fn validate(&self) -> Sim<()> {
        if self.version != VERSION
            || self.revision == 0
            || self.anchor.now < self.departed_us
            || self.maturity_us <= self.departed_us
            || self.anchor.model.root != self.root
            || self.source == self.destination
            || !checked_name(&self.source)
            || !checked_name(&self.destination)
            || !self.anchor.leases.is_empty()
        {
            return Err("incompatible ticket".into());
        }
        self.anchor.validate()?;
        let (ship, _, _) = self.anchor.model.parts();
        if ship.epoch.checked_sub(1) != Some(self.departing_epoch)
            || self.children != self.anchor.model.children()
        {
            return Err("ticket member or epoch conflict".into());
        }
        Ok(())
    }
    pub(super) fn compatible(&self, frame: &str, mu: f64, hz: u32, epoch: i64) -> bool {
        if self.anchor.hz != hz || self.anchor.epoch_us != epoch {
            return false;
        }
        match &self.anchor.model.path {
            Path::Drift(w) => {
                self.anchor.model.parts().0.vehicle.frame == frame && w.reference.mu == mu
            }
            Path::Jump(c) => c.profile.destination == frame && c.profile.destination_mu == mu,
        }
    }
}

impl District {
    pub(super) fn depart(
        &mut self,
        root: u64,
        destination: &str,
        cause: &Cause,
        out: &mut Emit,
    ) -> Sim<&'static str> {
        let Some(route) = self.routes.get(destination) else {
            return Ok("UNKNOWN_ROUTE");
        };
        let mut world = self.physical.clone();
        if world.is_active(root) {
            return Ok("CONTACT_CUSTODY");
        }
        let v = &mut world.fleet.ships.get_mut(&root).unwrap().vehicle;
        let manual = v.burning() && v.active().is_none();
        if manual {
            v.set_manual(None)?;
        }
        let (mut ship, mut rig) = match world.withdraw(root) {
            Ok(craft) => craft,
            Err(_) => return Ok("DEPENDENCY_CONFLICT"),
        };
        if rig.failed || !rig.powered {
            return Ok("REPAIR_REQUIRED");
        }
        let def = &world.definitions[&rig.hardware];
        let departing_epoch = ship.epoch;
        if departing_epoch.checked_add(2).is_none() {
            return Ok("EPOCH_LIMIT");
        }
        ship.epoch += 1;
        let at = out.at();
        let (maturity_us, cost, exit) = match &route.law {
            Law::Drift {
                duration_us,
                cost_mj,
            } => (
                at.checked_add(*duration_us).ok_or("maturity overflow")?,
                *cost_mj,
                None,
            ),
            Law::Jump(profile) => {
                let Some(spool) = self
                    .preparing
                    .get(&root)
                    .filter(|s| s.destination == destination && self.valid_spool(root, s))
                else {
                    return Ok("NOT_READY");
                };
                if profile.radius_m < radius(def)? {
                    return Ok("HULL_ENVELOPE");
                }
                let elapsed = at
                    .checked_sub(spool.started_us)
                    .ok_or("preparation overflow")?;
                let arrival = match profile.depart(
                    &self.frame,
                    world.reference.mu,
                    ship.vehicle.state()?,
                    at,
                    elapsed,
                ) {
                    Ok(value) => value,
                    Err(_) => return Ok("NOT_READY"),
                };
                (
                    arrival.at_us,
                    arrival.cost_mj,
                    Some((profile.clone(), arrival)),
                )
            }
        };
        let supply = rig.bus.ports.get_mut(&def.source).ok_or("missing supply")?;
        if cost > supply.units
            || cost == supply.units && (rig.remainder != 0 || def.standby_mw != 0)
        {
            return Ok("INSUFFICIENT_CHARGE");
        }
        supply.units -= cost;
        rig.consumed_mj = rig.consumed_mj.checked_add(cost).ok_or("charge overflow")?;
        let path = if let Some((profile, exit)) = exit {
            Path::Jump(Box::new(Crossing {
                profile,
                exit,
                ship,
                rig,
                hardware: def.clone(),
            }))
        } else {
            let reference = Reference {
                epoch: at,
                orbit: ship.vehicle.state()?,
                mu: world.reference.mu,
            };
            let fleet = Fleet::assemble(
                world.fleet.access,
                world.fleet.primary_radius_m,
                [(root, ship)].into(),
                BTreeMap::new(),
            )?;
            let physical = Physical::new(
                fleet,
                reference,
                [(rig.hardware, def.clone())].into(),
                [(root, rig)].into(),
            )?;
            Path::Drift(Box::new(physical))
        };
        let carrier = Carrier {
            root,
            path,
            book: self.books[&root].clone(),
            entries: vec![],
        };
        let children = carrier.children();
        let anchor = Domain {
            epoch_us: self.epoch_us,
            hz: self.hz,
            tick: self.tick,
            now: at,
            model: carrier,
            leases: BTreeMap::new(),
            cursors: BTreeMap::new(),
        };
        let id = format!("{}-{}", cause.actor, cause.command);
        let ticket = Ticket {
            version: VERSION,
            revision: 1,
            id: id.clone(),
            source: self.name.clone(),
            destination: destination.into(),
            root,
            departing_epoch,
            departed_us: at,
            maturity_us,
            spent_mj: cost,
            failure: route.on_failure,
            children,
            anchor,
        };
        ticket.validate()?;
        if bytes(&ticket)?.len() > MAX_TRANSFER / 2 {
            return Ok("TRANSFER_BUDGET");
        }
        self.stage(Change::Departure(Box::new(ticket)))?;
        self.books.remove(&root);
        self.preparing.remove(&root);
        self.physical = world;
        out.to(
            cause.actor,
            root,
            "DEPARTED",
            &cause.command,
            &bytes(&(id, at, maturity_us, cost, manual))?,
        )?;
        Ok("DEPARTED")
    }

    /// Placement runs against the destination after its preceding interval.
    /// No transfer can overwrite a preexisting solver or silently change a hull.
    fn place(&mut self, t: &Ticket) -> Sim<std::result::Result<u64, &'static str>> {
        let (ship, rig, def) = t.anchor.model.parts();
        let world = &mut self.physical;
        let Some(installed) = world.definitions.get(&rig.hardware) else {
            return Ok(Err("NO_HARDWARE"));
        };
        if bytes(installed)? != bytes(def)? {
            return Ok(Err("HARDWARE_VERSION"));
        }
        if world.fleet.ships.contains_key(&t.root) || self.books.contains_key(&t.root) {
            return Ok(Err("OCCUPIED_ID"));
        }
        if world.rigs.len() >= 128 {
            return Ok(Err("DOMAIN_FULL"));
        }
        let mut exclusions = vec![];
        for (&root, r) in &world.rigs {
            let p = world.fleet.ships[&root].vehicle.state()?;
            exclusions.push(Exclusion {
                center_m: p.r_m,
                radius_m: radius(&world.definitions[&r.hardware])?,
            });
        }
        let mut next = ship.clone();
        if let Path::Jump(c) = &t.anchor.model.path {
            let body = match c.profile.admit(&c.exit, t.anchor.now, &exclusions) {
                Ok(body) => body,
                Err(_) => return Ok(Err("QUARANTINE")),
            };
            next.vehicle.reframe_coast(
                t.anchor.now,
                &self.frame,
                world.reference.mu,
                body.r_m,
                body.v_m_s,
            )?;
        }
        let p = next.vehicle.state()?;
        let extent = radius(def)?;
        if p.r_m.norm() <= world.fleet.primary_radius_m + extent
            || world
                .survey
                .as_ref()
                .is_some_and(|s| p.r_m.norm() + extent >= s.min_radius_m)
            || exclusions
                .iter()
                .any(|e| (e.center_m - p.r_m).norm() <= e.radius_m + extent)
        {
            return Ok(Err("PLACEMENT"));
        }
        next.epoch = next.epoch.checked_add(1).ok_or("epoch exhausted")?;
        let epoch = next.epoch;
        world.install(t.root, next, rig.clone())?;
        self.books.insert(t.root, t.anchor.model.book.clone());
        Ok(Ok(epoch))
    }

    pub(super) fn receive(&mut self, decision: &Decision, out: &mut Emit) -> Sim<&'static str> {
        if decision.anchor.len() > MAX_TRANSFER {
            return Err("ticket budget".into());
        }
        let mut ticket: Ticket = decode(&decision.anchor).map_err(txt)?;
        ticket.validate()?;
        if ticket.destination != self.name
            || !ticket.compatible(
                &self.frame,
                self.physical.reference.mu,
                self.hz,
                self.epoch_us,
            )
            || ticket.anchor.tick >= self.tick
        {
            return Err("wrong destination or frontier".into());
        }
        let prior = ticket.notice()?;
        let root = ticket.root;
        let owner = ticket.anchor.model.parts().0.owner;
        let target = self
            .tick
            .min(ticket.anchor.tick.saturating_add(MAX_CATCHUP));
        let mut events = vec![];
        let mut retired = false;
        while ticket.anchor.tick < target {
            let (next, effects) = ticket.anchor.propose(&[])?;
            ticket.anchor = next;
            events.extend(effects.events);
            if ticket.failure == Failure::Retire && ticket.anchor.model.parts().1.failed {
                retired = true;
                for r in ticket.anchor.model.stops()? {
                    out.to(owner, root, &r.state, &r.plan, &bytes(&r)?)?;
                }
            }
            self.entries(std::mem::take(&mut ticket.anchor.model.entries), out)?;
            if retired || self.changes.len() + events.len() >= MAX_CHANGES / 2 {
                break;
            }
        }
        for event in &events {
            out.to(
                event.actor,
                root,
                "IN_TRANSIT",
                &event.cause,
                &bytes(event)?,
            )?;
        }
        ticket.revision = ticket
            .revision
            .checked_add(1)
            .ok_or("ticket version exhausted")?;
        ticket.validate()?;
        let at = ticket.anchor.now;
        let mut code = "WAITING";
        let status = if retired {
            code = "RETIRED";
            Disposition::Retired {
                at_us: at,
                entity: root,
                epoch: ticket.departing_epoch + 2,
            }
        } else {
            let result = if at < out.at() {
                Err("CATCHING_UP")
            } else if at < ticket.maturity_us {
                Err("IMMATURE")
            } else if !decision.admit {
                Err("DELAYED")
            } else {
                self.place(&ticket)?
            };
            match result {
                Ok(epoch) => {
                    code = "INSTALLED";
                    Disposition::Installed {
                        at_us: at,
                        entity: root,
                        epoch,
                    }
                }
                Err(reason) => Disposition::Waiting {
                    reason: reason.into(),
                    notice: ticket.notice()?,
                },
            }
        };
        let reason = match &status {
            Disposition::Waiting { reason, .. } => reason.as_str(),
            _ => "",
        };
        out.to(owner, root, code, &ticket.id, &bytes(&(at, reason))?)?;
        self.stage(Change::Transition {
            prior,
            ticket: Box::new(ticket),
            disposition: status,
            events,
        })?;
        Ok(code)
    }
}
