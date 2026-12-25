use super::*;

const MICROS: u64 = 1_000_000;
impl Cause {
    pub fn validate(&self) -> Result<()> {
        if self.actor == 0
            || !(1..=96).contains(&self.command.len())
            || self.command.chars().any(char::is_control)
        {
            return Err(Error::Invalid);
        }
        Ok(())
    }
}
impl Claim {
    fn transition(&mut self, at: i64, status: Status) -> Result<()> {
        self.version = self.version.checked_add(1).ok_or(Error::Overflow)?;
        self.changed_us = at;
        self.status = status;
        Ok(())
    }
    fn work_due(&self, now: i64) -> Result<i64> {
        if self.status != Status::Working {
            return Ok(self.expires_us);
        }
        let Purpose::Work { rate, .. } = self.purpose else {
            return Err(Error::State);
        };
        if rate.numerator == 0
            || rate.denominator != MICROS
            || rate.residual >= MICROS
            || self.remaining == 0
        {
            return Err(Error::State);
        }
        let n = u128::from(self.remaining) * u128::from(MICROS) - u128::from(rate.residual);
        let dt = n.div_ceil(u128::from(rate.numerator));
        Ok((i128::from(now) + dt as i128).min(i128::from(self.expires_us)) as i64)
    }
}

impl Book {
    pub(super) fn validate_claims(&self) -> Result<()> {
        let mut active = 0;
        for (&id, c) in &self.claims {
            c.issuer.validate()?;
            if id.0 == 0
                || c.version == 0
                || c.opened_us > c.changed_us
                || c.changed_us > self.now
                || c.changed_us > c.expires_us
                || c.opened_us >= c.expires_us
                || c.requested > MAX_AMOUNT
                || c.requested < c.admitted
                || c.admitted == 0
                || c.remaining > c.admitted
                || c.status.active() && (c.expires_us <= self.now || c.remaining == 0)
                || (c.status == Status::Completed || c.status == Status::Limited)
                    != (c.remaining == 0)
                || c.status == Status::Limited && c.requested == c.admitted
                || c.status == Status::Expired && c.changed_us != c.expires_us
            {
                return Err(Error::State);
            }
            if c.status.active() {
                active += 1;
            }
            match &c.purpose {
                Purpose::Hold => {
                    if !matches!(
                        c.status,
                        Status::Held
                            | Status::Completed
                            | Status::Released
                            | Status::Expired
                            | Status::Interrupted
                    ) {
                        return Err(Error::State);
                    }
                }
                Purpose::Agreement {
                    required,
                    signatures,
                } => {
                    if required.len() < 2
                        || !signatures.contains_key(&c.issuer.actor)
                        || c.requested != 1
                        || signatures.iter().any(|(a, e)| {
                            !required.contains(a)
                                || e.at_us < c.opened_us
                                || e.at_us >= c.expires_us
                                || e.at_us > self.now
                                || e.command.is_empty()
                        })
                        || !matches!(
                            c.status,
                            Status::Offered
                                | Status::Accepted
                                | Status::Completed
                                | Status::Expired
                                | Status::Released
                                | Status::Interrupted
                        )
                        || c.status != Status::Interrupted
                            && (signatures.len() == required.len())
                                != matches!(c.status, Status::Accepted | Status::Completed)
                    {
                        return Err(Error::State);
                    }
                }
                Purpose::Work {
                    recipe,
                    version,
                    ports,
                    rate,
                    on_loss,
                } => {
                    let recipe_def = self.catalog.recipes.get(recipe).ok_or(Error::Unknown)?;
                    if rate.numerator != recipe_def.lots_per_second
                        || rate.denominator != MICROS
                        || rate.residual >= MICROS
                        || *version != recipe_def.version
                        || *on_loss != recipe_def.on_loss
                        || !matches!(
                            c.status,
                            Status::Working
                                | Status::Paused
                                | Status::Completed
                                | Status::Limited
                                | Status::Expired
                                | Status::Interrupted
                                | Status::Released
                        )
                        || !c.batch.assignments.is_empty()
                        || c.status.active()
                            && self.recipe_batch(*recipe, ports)?.legs != c.batch.legs
                    {
                        return Err(Error::State);
                    }
                }
            }
            if c.status.locked() {
                let batch = self.quote(c.batch.legs.clone(), c.batch.assignments.clone())?;
                if !batch.versions.keys().eq(c.batch.versions.keys()) {
                    return Err(Error::Version);
                }
                let parties = self.participants(&batch)?;
                match &c.purpose {
                    Purpose::Agreement { required, .. } if *required != parties => {
                        return Err(Error::NotAllowed);
                    }
                    Purpose::Agreement { .. } => {}
                    _ if parties != [c.issuer.actor].into() => return Err(Error::NotAllowed),
                    _ => {}
                }
            }
        }
        if active > MAX_ACTIVE {
            return Err(Error::Limit);
        }
        Ok(())
    }

    pub(super) fn record(
        &mut self,
        cause: &Cause,
        claim: Option<Id>,
        status: Status,
        lots: u64,
        postings: Vec<Posting>,
        versions: Versions,
    ) -> Result<Entry> {
        self.serial = self.serial.checked_add(1).ok_or(Error::Overflow)?;
        Ok(Entry {
            site: self.site,
            serial: self.serial,
            at_us: self.now,
            cause: cause.clone(),
            participants: claim
                .and_then(|id| self.claims.get(&id))
                .map(Claim::participants)
                .unwrap_or_else(|| [cause.actor].into()),
            claim,
            status,
            lots,
            postings,
            versions,
        })
    }
    /// Business rejections leave the entire book unchanged. The host owns
    /// authenticated command deduplication, including durable negative receipts.
    pub fn execute(&mut self, cause: &Cause, action: &Action) -> Result<Entry> {
        cause.validate()?;
        let mut next = self.clone();
        let entry = next.decide(cause, action)?;
        next.validate()?;
        *self = next;
        Ok(entry)
    }
    fn single(&self, cause: &Cause, batch: &Batch) -> Result<()> {
        if self.participants(batch)? != [cause.actor].into() {
            return Err(Error::NotAllowed);
        }
        Ok(())
    }
    fn decide(&mut self, cause: &Cause, action: &Action) -> Result<Entry> {
        let (id, batch, expires_us, purpose, requested, admitted, exclusive, status) = match action
        {
            Action::Exchange(batch) => {
                self.single(cause, batch)?;
                self.available(batch, 1, false)?;
                let postings = self.post(batch, 1)?;
                let versions = self.bump(&batch.versions)?;
                return self.record(cause, None, Status::Completed, 1, postings, versions);
            }
            Action::Reserve {
                id,
                batch,
                lots,
                exclusive,
                expires_us,
            } => {
                self.single(cause, batch)?;
                self.available(batch, *lots, *exclusive)?;
                (
                    *id,
                    batch.clone(),
                    *expires_us,
                    Purpose::Hold,
                    *lots,
                    *lots,
                    *exclusive,
                    Status::Held,
                )
            }
            Action::Offer { id, batch, due_us } => {
                let required = self.participants(batch)?;
                if required.len() < 2 || !required.contains(&cause.actor) {
                    return Err(Error::NotAllowed);
                }
                self.available(batch, 1, false)?;
                let signatures = [(
                    cause.actor,
                    Acceptance {
                        at_us: self.now,
                        command: cause.command.clone(),
                    },
                )]
                .into();
                (
                    *id,
                    batch.clone(),
                    *due_us,
                    Purpose::Agreement {
                        required,
                        signatures,
                    },
                    1,
                    1,
                    false,
                    Status::Offered,
                )
            }
            Action::Start {
                id,
                job,
                expires_us,
            } => {
                if !(1..=MAX_AMOUNT).contains(&job.lots) {
                    return Err(Error::Invalid);
                }
                let recipe = self
                    .catalog
                    .recipes
                    .get(&job.recipe)
                    .ok_or(Error::Unknown)?;
                let batch = self.recipe_batch(job.recipe, &job.ports)?;
                if recipe.version != job.version || batch.versions != job.versions {
                    return Err(Error::Version);
                }
                self.single(cause, &batch)?;
                let accepted = if job.allow_partial {
                    self.prefix(&batch, job.lots)?
                } else {
                    self.available(&batch, job.lots, false)?;
                    job.lots
                };
                let purpose = Purpose::Work {
                    recipe: job.recipe,
                    version: job.version,
                    ports: job.ports.clone(),
                    rate: Scale {
                        numerator: recipe.lots_per_second,
                        denominator: MICROS,
                        residual: 0,
                    },
                    on_loss: recipe.on_loss,
                };
                (
                    *id,
                    batch,
                    *expires_us,
                    purpose,
                    job.lots,
                    accepted,
                    false,
                    Status::Working,
                )
            }
            Action::Accept { id, version }
            | Action::Take { id, version, .. }
            | Action::Pause { id, version }
            | Action::Resume { id, version }
            | Action::Cancel { id, version } => {
                let mut c = self.claim(*id)?.clone();
                if c.version != *version {
                    return Err(Error::Version);
                }
                if !c.status.active() {
                    return Err(Error::State);
                }
                let mut refresh = false;
                let mut lots = 0;
                let status = match action {
                    Action::Accept { .. } if c.status == Status::Offered => {
                        let Purpose::Agreement {
                            required,
                            signatures,
                        } = &mut c.purpose
                        else {
                            return Err(Error::State);
                        };
                        if !required.contains(&cause.actor) || signatures.contains_key(&cause.actor)
                        {
                            return Err(Error::NotAllowed);
                        }
                        if *required != self.participants(&c.batch)? {
                            return Err(Error::Version);
                        }
                        signatures.insert(
                            cause.actor,
                            Acceptance {
                                command: cause.command.clone(),
                                at_us: self.now,
                            },
                        );
                        if signatures.len() == required.len() {
                            self.available(&c.batch, 1, false)?;
                            refresh = true;
                            Status::Accepted
                        } else {
                            Status::Offered
                        }
                    }
                    _ if cause.actor != c.issuer.actor => return Err(Error::NotAllowed),
                    Action::Take { lots: n, .. }
                        if c.status == Status::Held && *n > 0 && *n <= c.remaining =>
                    {
                        lots = *n;
                        c.remaining -= lots;
                        refresh = true;
                        if c.remaining == 0 {
                            Status::Completed
                        } else {
                            Status::Held
                        }
                    }
                    Action::Cancel { .. } if c.status != Status::Accepted => {
                        refresh = c.status.locked();
                        Status::Released
                    }
                    Action::Pause { .. } if c.status == Status::Working => Status::Paused,
                    Action::Resume { .. } if c.status == Status::Paused => Status::Working,
                    _ => return Err(Error::State),
                };
                let postings = if lots > 0 {
                    self.post(&c.batch, lots)?
                } else {
                    vec![]
                };
                let versions = if refresh {
                    self.bump(&c.batch.versions)?
                } else {
                    Versions::new()
                };
                c.transition(self.now, status)?;
                self.claims.insert(*id, c);
                return self.record(cause, Some(*id), status, lots, postings, versions);
            }
        };
        if id.0 == 0 || self.claims.contains_key(&id) {
            return Err(Error::Conflict);
        }
        if expires_us <= self.now {
            return Err(Error::Clock);
        }
        let versions = if status.locked() {
            self.bump(&batch.versions)?
        } else {
            Versions::new()
        };
        let claim = Claim {
            issuer: cause.clone(),
            version: 1,
            opened_us: self.now,
            changed_us: self.now,
            expires_us,
            purpose,
            status,
            requested,
            admitted,
            remaining: admitted,
            batch,
            exclusive: exclusive
                || matches!(action,Action::Reserve{batch,..}|Action::Offer{batch,..} if !batch.assignments.is_empty()),
        };
        self.claims.insert(id, claim);
        self.record(cause, Some(id), status, 0, vec![], versions)
    }

    /// Exact deadlines including work completion and fractional-lot residuals.
    pub fn next_boundary(&self, upper: i64) -> Result<i64> {
        if upper <= self.now {
            return Err(Error::Clock);
        }
        let mut next = upper;
        for c in self.claims.values().filter(|c| c.status.active()) {
            next = next.min(c.work_due(self.now)?);
        }
        if next <= self.now {
            return Err(Error::Clock);
        }
        Ok(next)
    }
    /// No wall time. Work on [now, target) settles before expiry at target.
    pub fn advance(&mut self, target: i64) -> Result<Vec<Entry>> {
        if target < self.now {
            return Err(Error::Clock);
        }
        if target == self.now {
            return Ok(vec![]);
        }
        if !self.claims.values().any(|c| c.status.active()) {
            self.now = target;
            return Ok(vec![]);
        }
        let mut next = self.clone();
        let mut entries = vec![];
        let mut budget = MAX_ACTIVE + 1;
        while next.now < target {
            budget -= 1;
            let end = next.next_boundary(target)?;
            let dt = next.now.abs_diff(end);
            next.now = end;
            let ids = next
                .claims
                .iter()
                .filter_map(|(&id, c)| c.status.active().then_some(id))
                .collect::<Vec<_>>();
            for id in ids {
                if let Some(entry) = next.accrue(id, dt)? {
                    entries.push(entry);
                }
            }
            if budget == 0 && end < target {
                return Err(Error::Limit);
            }
        }
        next.validate()?;
        *self = next;
        Ok(entries)
    }
    fn accrue(&mut self, id: Id, dt: u64) -> Result<Option<Entry>> {
        let mut c = self.claim(id)?.clone();
        let deadline = c.expires_us == self.now;
        let lots = match (&mut c.purpose, c.status) {
            (Purpose::Work { rate, .. }, Status::Working) => rate.convert(dt)?.min(c.remaining),
            (Purpose::Agreement { .. }, Status::Accepted) if deadline => 1,
            _ => 0,
        };
        if lots == 0 && !deadline {
            self.claims.insert(id, c);
            return Ok(None);
        }
        let versions = if c.status.locked() {
            self.bump(&c.batch.versions)?
        } else {
            Versions::new()
        };
        let postings = if lots > 0 {
            self.post(&c.batch, lots)?
        } else {
            vec![]
        };
        c.remaining -= lots;
        let status = if c.remaining == 0 {
            if c.admitted == c.requested {
                Status::Completed
            } else {
                Status::Limited
            }
        } else if deadline {
            Status::Expired
        } else {
            c.status
        };
        c.transition(self.now, status)?;
        let entry = self.record(&c.issuer, Some(id), status, lots, postings, versions)?;
        self.claims.insert(id, c);
        Ok(Some(entry))
    }
    /// Close all outstanding obligations on terminal retirement. Delivered
    /// quantities remain in the retained accounts for final reconciliation.
    pub fn retire(&mut self) -> Result<Vec<Entry>> {
        let mut next = self.clone();
        let mut events = vec![];
        for (&id, c) in &self.claims {
            if !c.status.active() {
                continue;
            }
            let versions = if c.status.locked() {
                next.bump(&c.batch.versions)?
            } else {
                Versions::new()
            };
            next.claims
                .get_mut(&id)
                .unwrap()
                .transition(self.now, Status::Interrupted)?;
            events.push(next.record(
                &c.issuer,
                Some(id),
                Status::Interrupted,
                0,
                vec![],
                versions,
            )?);
        }
        next.validate()?;
        *self = next;
        Ok(events)
    }
    /// Apply a physical loss *after* preceding work. Paused processes retain
    /// their exact residual and reservation. Cancelled ones return unused lots.
    pub fn loss(&mut self) -> Result<Vec<Entry>> {
        let mut next = self.clone();
        let mut events = vec![];
        for (&id, c) in &self.claims {
            let Purpose::Work { on_loss, .. } = c.purpose else {
                continue;
            };
            let status = match (c.status, on_loss) {
                (Status::Working, Loss::Pause) => Status::Paused,
                (Status::Working | Status::Paused, Loss::Cancel) => Status::Interrupted,
                _ => continue,
            };
            let versions = if status.locked() {
                Versions::new()
            } else {
                next.bump(&c.batch.versions)?
            };
            next.claims
                .get_mut(&id)
                .unwrap()
                .transition(self.now, status)?;
            events.push(next.record(&c.issuer, Some(id), status, 0, vec![], versions)?);
        }
        next.validate()?;
        *self = next;
        Ok(events)
    }
}
