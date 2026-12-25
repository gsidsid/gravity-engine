//! A candidate advances in chronological order and publishes only after all
//! closures, physical checks and integer inventory balances have succeeded.
use crate::{
    Cause, Command, DriveState, Effect, FieldSample, Id, Interior, JointState, Journal, Model,
    Order, Phase, Reason, Report, Scenario, Simulation, Spec, Totals, VERSION, fields::FieldSource,
    loads::Stresses, topology::misaligned,
};
use bincode::Options;
use gravity_contact::Island;
use gravity_runtime::Clock;
use std::collections::{BTreeMap, BTreeSet};

const MAX_CUT: u64 = 64 * 1024 * 1024;
const MAX_STEPS: u64 = 1_000_000;
const MAX_US: i64 = 86_400_000_000;

impl Simulation {
    pub fn new(model: Model) -> Result<Self, String> {
        Ok(Self::initialize(model, &[])?.0)
    }
    pub fn initialize(
        mut model: Model,
        initial: &[Order],
    ) -> Result<(Self, Vec<crate::Event>), String> {
        let spec = Spec::compile(&model)?;
        let mut state = Self {
            island: Island::new(spec.frame, spec.epoch_us),
            bodies: BTreeMap::new(),
            roots: BTreeMap::new(),
            members: spec
                .members
                .iter()
                .map(|(&id, p)| {
                    (
                        id,
                        Interior {
                            heat: p.heat,
                            roundoff_k: 0.,
                            damage_j: 0.,
                            failure: None,
                            last_contact: None,
                        },
                    )
                })
                .collect(),
            joints: spec
                .joints
                .keys()
                .copied()
                .map(|k| (k, JointState::default()))
                .collect(),
            drives: spec
                .drives
                .keys()
                .copied()
                .map(|k| {
                    (
                        k,
                        DriveState {
                            expires_us: spec.epoch_us,
                            ..Default::default()
                        },
                    )
                })
                .collect(),
            contacts: BTreeMap::new(),
            bus: spec.harness.network.clone(),
            last_order: Id(0),
            last_event: 0,
            steps: 0,
            revision: 0,
            start: Totals::default(),
            exchange: Default::default(),
            spec,
        };
        let gas = state.gas(&state.bus, &BTreeSet::new(), 0)?;
        for g in &mut model.groups {
            g.members.sort_by_key(|p| p.id);
        }
        model.groups.sort_by_key(|g| g.members[0].id);
        for g in model.groups {
            let parts = g
                .members
                .iter()
                .map(|p| p.part(p.dry_kg + gas[&p.id] as f64 * 1e-6))
                .collect::<Result<Vec<_>, _>>()?;
            let mut links = Vec::new();
            for &id in &g.welds {
                let j = state
                    .spec
                    .joints
                    .get(&id)
                    .ok_or_else(|| format!("undefined initial weld {id}"))?;
                links.push(j.ports);
                state.joints.get_mut(&id).unwrap().latched = true;
            }
            let body = state
                .spec
                .compile_cluster(parts, links, g.velocity_m_s, g.spin_rad_s)?;
            for id in g.welds {
                if misaligned(&body, &body, &state.spec.joints[&id])?.is_some() {
                    return Err(format!("misaligned initial latching key {id}"));
                }
            }
            state.install(body)?;
        }
        for (&id, wall) in &state.spec.boundaries {
            let (pose, shape) = wall.shape()?;
            state.island.fixed(id, pose, shape, 1)?;
        }
        state.check_initial_clearance()?;
        state.refresh_routes();
        state.start = state.totals()?;
        let mut journal = Journal::default();
        let stress = state.stress_at(&state.island, &state.enabled()?, &[])?;
        state.resolve(stress, initial, FieldSource::EMPTY, &mut journal)?;
        state.validate()?;
        Ok((state, journal.events))
    }

    pub fn cut(&self) -> Result<Vec<u8>, String> {
        self.validate()?;
        bincode::DefaultOptions::new()
            .with_fixint_encoding()
            .with_limit(MAX_CUT)
            .serialize(self)
            .map_err(|e| e.to_string())
    }
    /// Same-build, trusted local checkpoint. Carries exact solver memory,
    /// threshold states, link residuals, effective controls and contact IDs.
    pub fn restore(bytes: &[u8]) -> Result<Self, String> {
        if bytes.len() as u64 > MAX_CUT {
            return Err("oversized mechanism cut".into());
        }
        let result: Self = bincode::DefaultOptions::new()
            .with_fixint_encoding()
            .with_limit(MAX_CUT)
            .reject_trailing_bytes()
            .deserialize(bytes)
            .map_err(|e| e.to_string())?;
        result.validate()?;
        Ok(result)
    }

    pub fn validate(&self) -> Result<(), String> {
        self.spec.validate()?;
        if self.island.frame() != self.spec.frame
            || self.now() < self.spec.epoch_us
            || !self.members.keys().eq(self.spec.members.keys())
            || !self.roots.keys().eq(self.members.keys())
            || !self.joints.keys().eq(self.spec.joints.keys())
            || !self.drives.keys().eq(self.spec.drives.keys())
            || !self
                .bus
                .ports
                .keys()
                .eq(self.spec.harness.network.ports.keys())
            || !self
                .bus
                .links
                .keys()
                .eq(self.spec.harness.network.links.keys())
            || self.bodies.len() > self.members.len()
        {
            return Err("mismatched mechanism bindings or frontier".into());
        }
        let mut ids = self
            .spec
            .boundaries
            .keys()
            .copied()
            .collect::<BTreeSet<_>>();
        ids.extend(self.bodies.keys());
        if !self.island.ids().eq(ids) {
            return Err("mismatched physical ownership".into());
        }
        self.bus.clone().step(1, &[])?;
        for (id, p) in &self.bus.ports {
            let original = &self.spec.harness.network.ports[id];
            if p.capacity != original.capacity
                || p.dimension != original.dimension
                || p.units > original.units
            {
                return Err("ambiguous inventory".into());
            }
        }
        for (id, l) in &self.bus.links {
            let h = &self.spec.harness;
            let initial = &h.network.links[id];
            let live = initial.enabled
                && h.gates.get(id).is_none_or(|g| self.joints[g].latched)
                && [initial.from, initial.to]
                    .iter()
                    .all(|k| self.members[&h.mounts[k]].failure.is_none());
            if l.enabled != live
                || l.to != initial.to
                || l.from != initial.from
                || l.per_sec != initial.per_sec
            {
                return Err("stale resource path".into());
            }
        }
        let gas = self.gas(&self.bus, &BTreeSet::new(), 0)?;
        let mut occupied = BTreeSet::new();
        let mut present = BTreeSet::new();
        for (&id, g) in &self.bodies {
            g.verify(&self.spec, &self.island, id)?;
            let rebuild = crate::Assembly::new(g.local.clone())?;
            if (rebuild.mass - g.mass).abs() > 1e-9 * g.mass
                || (rebuild.center - g.center).norm() > 1e-8
                || (rebuild.inertia - g.inertia).norm() > 1e-9 * g.inertia.norm()
                || g.centers != rebuild.centers
                || g.radius != rebuild.radius
            {
                return Err("stale compound properties".into());
            }
            for &member in &g.ids {
                let state = self.members[&member];
                let spec = &self.spec.members[&member];
                state.heat.validate()?;
                if !present.insert(member)
                    || self.roots[&member] != id
                    || g.local.parts()[&member].mass_kg != spec.dry_kg + gas[&member] as f64 * 1e-6
                    || !(0.0..=1e24).contains(&state.damage_j)
                    || !(0.0..=f64::EPSILON * state.heat.core_k()).contains(&state.roundoff_k.abs())
                    || state
                        .last_contact
                        .is_some_and(|i| i == 0 || i > self.last_event)
                    || state.failure.is_none()
                        && (state.damage_j >= spec.damage_limit_j
                            || state.heat.core_k() >= spec.core_limit_k)
                {
                    return Err(format!("invalid member state {member}"));
                }
            }
            for edge in g.local.links() {
                let k = self.spec.edges.get(edge).ok_or("unrated joint")?;
                if !occupied.insert(*k) {
                    return Err("multiple physical joint owners".into());
                }
            }
        }
        if !present.iter().eq(self.members.keys()) {
            return Err("unowned member".into());
        }
        for (id, j) in &self.joints {
            j.peak.validate()?;
            if let Some(p) = self.spec.joints[id].piston {
                if !(0..=p.fill_us).contains(&j.filled_us) || j.ready != (j.filled_us == p.fill_us)
                {
                    return Err("invalid charge state".into());
                }
            } else if j.filled_us != 0 {
                return Err("unowned charge".into());
            }
            if j.latched != occupied.contains(id)
                || j.latched && j.broken
                || j.pending && (j.ready || j.broken)
                || !j.pending && j.waiting.is_some()
                || (j.spent_mg > 0 || j.pending || j.ready) && self.spec.joints[id].piston.is_none()
            {
                return Err(format!("inconsistent coupler {id}"));
            }
        }
        for (k, t) in &self.contacts {
            if k != &t.members
                || k[0] >= k[1]
                || t.began_us > self.now()
                || t.episode == 0
                || t.episode > self.last_event
                || k.iter()
                    .any(|i| !self.members.contains_key(i) && !self.spec.boundaries.contains_key(i))
                || self.body_of(k[0]) == self.body_of(k[1])
                || ![t.impulse_ns, t.heat_j, t.max_closing_m_s]
                    .iter()
                    .all(|v| (0.0..=1e30).contains(v))
            {
                return Err("stale contact history".into());
            }
        }
        let supplied = self.enabled()?;
        for (id, d) in &self.drives {
            if d.level_ppm > 1_000_000
                || d.level_ppm > 0 && d.expires_us <= self.now()
                || d.supplied != supplied.contains(id)
            {
                return Err("unsettled drive state".into());
            }
        }
        let audit = self.audit()?;
        if audit.gas_residual_mg != 0
            || audit.electrical_residual_nj != 0
            || audit.mass_residual_kg.abs() > 1e-9 * audit.start.mass_kg.max(1.)
            || ![
                audit.mass_residual_kg,
                audit.energy_residual_j,
                audit.heat_residual_j,
                audit.momentum_residual_ns.norm(),
                audit.angular_residual_nms.norm(),
            ]
            .iter()
            .all(|x| x.is_finite())
        {
            return Err("mechanical ledger imbalance".into());
        }
        Ok(())
    }

    fn consequence(
        &mut self,
        loads: Stresses,
        parent: Option<u64>,
        log: &mut Journal,
    ) -> Result<Option<u64>, String> {
        let mut changes = BTreeMap::new();
        let mut last = None;
        for (&id, &s) in &loads {
            let state = self.joints.get_mut(&id).ok_or("unregistered reaction")?;
            if !state.latched {
                continue;
            }
            state.peak.combine(s);
            if self.spec.joints[&id].exceeds(s) {
                let event = self.event(
                    log,
                    Phase::Consequences,
                    parent,
                    Effect::Overload { joint: id, load: s },
                )?;
                changes.insert(id, (Cause::Overload, event));
            }
        }
        let failures = self
            .members
            .iter()
            .filter_map(|(&id, m)| {
                let def = &self.spec.members[&id];
                if m.failure.is_some() {
                    return None;
                }
                if m.damage_j >= def.damage_limit_j {
                    Some((id, Cause::EnergyLimit))
                } else if m.heat.core_k() >= def.core_limit_k {
                    Some((id, Cause::CoreLimit))
                } else {
                    None
                }
            })
            .collect::<Vec<_>>();
        for (id, cause) in failures {
            let state = self.members.get_mut(&id).unwrap();
            state.failure = Some(cause);
            let current = *state;
            let failure = self.spec.members[&id].failure;
            let effect = Effect::Failure {
                member: id,
                cause,
                damage_j: current.damage_j,
                core_k: current.heat.core_k(),
                effect: failure,
            };
            let origin = if cause == Cause::EnergyLimit {
                current.last_contact.or(parent)
            } else {
                parent
            };
            let event = self.event(log, Phase::Consequences, origin, effect)?;
            last = Some(event);
            for (&key, d) in &self.spec.drives {
                if d.member == id {
                    self.drives.get_mut(&key).unwrap().level_ppm = 0;
                }
            }
            for (&key, j) in &self.spec.joints {
                if j.owner() == id {
                    let state = self.joints.get_mut(&key).unwrap();
                    state.pending = false;
                    state.waiting = None;
                }
                if failure == crate::Failure::Fracture
                    && j.ports.iter().any(|p| p.0 == id)
                    && self.joints[&key].latched
                {
                    changes.entry(key).or_insert((Cause::Fracture, event));
                }
            }
        }
        if last.is_some() {
            self.update_revision()?;
        }
        // Every break was selected against the same parent configuration.
        // Unpowered rigid splits commute and inherit the same velocity field.
        for (id, (cause, event)) in changes {
            last = Some(self.split(id, cause, false, Some(event), log)?);
        }
        Ok(last)
    }

    fn closure(
        &mut self,
        mut parent: Option<u64>,
        source: FieldSource<'_>,
        log: &mut Journal,
    ) -> Result<(), String> {
        loop {
            let on = self.enabled()?;
            let (fields, _) = source.sample(self)?;
            let loads = self.stress_at(&self.island, &on, &fields)?;
            let needed = self.overloaded(&loads)
                || self.members.iter().any(|(id, state)| {
                    state.failure.is_none()
                        && (state.damage_j >= self.spec.members[id].damage_limit_j
                            || state.heat.core_k() >= self.spec.members[id].core_limit_k)
                });
            if needed {
                log.round = log
                    .round
                    .checked_add(1)
                    .filter(|n| *n <= 2048)
                    .ok_or("mechanism consequence budget")?;
                parent = self.consequence(loads, parent, log)?;
                if parent.is_none() {
                    return Err("nonprogressing mechanical closure".into());
                }
            } else {
                for (id, s) in loads {
                    self.joints.get_mut(&id).unwrap().peak.combine(s);
                }
                return Ok(());
            }
        }
    }

    fn apply(&mut self, c: Command, log: &mut Journal) -> Result<Result<u64, Reason>, String> {
        let effect = match c {
            Command::Stop { drive } => {
                self.drives
                    .get_mut(&drive)
                    .ok_or("unknown drive")?
                    .level_ppm = 0;
                Effect::Stopped { drive }
            }
            Command::CancelPrime { joint } => {
                let s = self.joints.get_mut(&joint).ok_or("unknown piston")?;
                s.pending = false;
                s.waiting = None;
                Effect::Cancelled { joint }
            }
            Command::Prime { joint } => {
                let j = self.spec.joints.get(&joint).ok_or("unknown joint")?;
                let state = self.joints.get_mut(&joint).unwrap();
                if j.piston.is_none() {
                    return Ok(Err(Reason::NoPiston));
                }
                if state.broken || self.members[&j.owner()].failure.is_some() {
                    return Ok(Err(Reason::Failed));
                }
                if state.ready {
                    return Ok(Err(Reason::AlreadyCharged));
                }
                if state.pending {
                    return Ok(Err(Reason::AlreadyRequested));
                }
                state.pending = true;
                Effect::Priming { joint }
            }
            Command::Drive {
                drive,
                level_ppm,
                duration_us,
            } => {
                if !(1..=1_000_000).contains(&level_ppm) || !(1..=MAX_US).contains(&duration_us) {
                    return Err("invalid drive level or duration".into());
                }
                let d = self.spec.drives.get(&drive).ok_or("unknown drive")?;
                if self.members[&d.member].failure.is_some() {
                    return Ok(Err(Reason::Failed));
                }
                let until = self
                    .now()
                    .checked_add(duration_us)
                    .ok_or("drive expiry overflow")?;
                let s = self.drives.get_mut(&drive).unwrap();
                s.level_ppm = level_ppm;
                s.expires_us = until;
                Effect::Started { drive, level_ppm }
            }
            Command::Detach { joint, powered } => {
                let j = self.spec.joints.get(&joint).ok_or("unknown joint")?;
                let state = self.joints[&joint];
                if !state.latched {
                    return Ok(Err(Reason::NotAttached));
                }
                if powered {
                    if j.piston.is_none() {
                        return Ok(Err(Reason::NoPiston));
                    }
                    if self.members[&j.owner()].failure.is_some() {
                        return Ok(Err(Reason::Failed));
                    }
                    if !state.ready {
                        return Ok(Err(Reason::Uncharged));
                    }
                }
                return self
                    .split(joint, Cause::Release, powered, None, log)
                    .map(Ok);
            }
            Command::Dock { joint } => {
                if !self.joints.contains_key(&joint) {
                    return Err("unknown joint".into());
                }
                return self.dock(joint, log);
            }
        };
        self.event(log, Phase::Orders, None, effect).map(Ok)
    }

    fn resolve(
        &mut self,
        loads: Stresses,
        orders: &[Order],
        source: FieldSource<'_>,
        log: &mut Journal,
    ) -> Result<(), String> {
        if orders.len() > 1024 {
            return Err("too many simultaneous orders".into());
        }
        let mut latest = self.consequence(loads, None, log)?;
        if latest.is_some() {
            self.closure(latest, source, log)?;
        }
        let now = self.now();
        let elapsed = self
            .drives
            .iter()
            .filter_map(|(&id, d)| (d.level_ppm > 0 && d.expires_us == now).then_some(id))
            .collect::<Vec<_>>();
        for drive in elapsed {
            self.drives.get_mut(&drive).unwrap().level_ppm = 0;
            latest = Some(self.event(log, Phase::Orders, None, Effect::Stopped { drive })?);
        }
        let mut ordered = orders.iter().collect::<Vec<_>>();
        ordered.sort_by_key(|o| o.seq);
        for order in &ordered {
            if order.seq <= self.last_order {
                return Err("stale or duplicate admission sequence".into());
            }
            self.last_order = order.seq;
        }
        ordered.sort_by_key(|o| match o.command {
            Command::Stop { .. } | Command::CancelPrime { .. } => 0,
            Command::Detach { .. } | Command::Dock { .. } => 1,
            Command::Drive { .. } | Command::Prime { .. } => 2,
        });
        for order in ordered {
            log.order = Some(order.seq);
            match self.apply(order.command, log)? {
                Ok(event) => {
                    latest = Some(event);
                    if matches!(order.command, Command::Detach { .. } | Command::Dock { .. }) {
                        self.closure(latest, source, log)?;
                    }
                }
                Err(reason) => {
                    self.event(log, Phase::Orders, None, Effect::Refused { reason })?;
                }
            }
            log.order = None;
        }
        self.closure(latest, source, log)?;
        let on = self.enabled()?;
        let changed = self
            .drives
            .iter()
            .filter_map(|(&id, d)| (d.supplied != on.contains(&id)).then_some(id))
            .collect::<Vec<_>>();
        for drive in changed {
            let supplied = on.contains(&drive);
            self.drives.get_mut(&drive).unwrap().supplied = supplied;
            self.event(
                log,
                Phase::Settlement,
                latest,
                Effect::Supplied {
                    drive,
                    on: supplied,
                },
            )?;
        }
        Ok(())
    }

    fn evolve(
        &mut self,
        until: i64,
        orders: &[Order],
        source: FieldSource<'_>,
        log: &mut Journal,
    ) -> Result<(), String> {
        if until
            .checked_sub(self.now())
            .is_none_or(|d| !(1..=MAX_US).contains(&d))
        {
            return Err("unsealed mechanical interval required".into());
        }
        let clock = Clock::new(self.spec.epoch_us, self.spec.cadence_hz)?;
        let initial = self.steps;
        while self.now() < until {
            if self.steps - initial >= MAX_STEPS {
                return Err("mechanism work budget".into());
            }
            log.round = 0;
            let elapsed = self
                .now()
                .checked_sub(self.spec.epoch_us)
                .ok_or("clock displacement overflow")?;
            let tick = ((elapsed as u128 + 1) * self.spec.cadence_hz as u128).div_ceil(1_000_000);
            let (fields, valid_until) = source.sample(self)?;
            let boundary = clock
                .boundary(tick.try_into().map_err(|_| "tick overflow")?)?
                .min(valid_until)
                .min(until);
            let mut service = self.plan_service(
                self.approach_cap(self.motion_cap(boundary - self.now())?)?,
                &fields,
            )?;
            let f = self.forces(&service.on, &fields)?;
            let mut c = self.trial(service.us, &service.on, &f, &fields)?;
            // A reaction crossed its rating or a new contact carried load. Replay
            // trials against the last committed solver cut to find its edge.
            if service.us > 1 && self.needs_refinement(&c)? {
                let (mut lo, mut hi) = (0, service.us);
                while hi - lo > 1 {
                    let mid = lo + (hi - lo) / 2;
                    let test = self.trial(mid, &service.on, &f, &fields)?;
                    if self.needs_refinement(&test)? {
                        hi = mid;
                        c = test;
                    } else {
                        lo = mid;
                    }
                }
                if hi < service.us {
                    let shorter = self.plan_service(hi, &fields)?;
                    if shorter.us != hi || shorter.on != service.on {
                        return Err("inconsistent supply under load refinement".into());
                    }
                    service = shorter;
                }
            }
            let contacts = self.contacts_for(&c, &f, service.us)?;
            self.island = c.island;
            self.steps = self.steps.checked_add(1).ok_or("step history exhausted")?;
            self.apply_service(service, &contacts.roots, log)?;
            self.apply_contacts(&contacts, log)?;
            for (id, shock) in contacts.shocks {
                c.loads.entry(id).or_default().combine(shock);
            }
            if self.now() == until {
                self.resolve(c.loads, orders, FieldSource::EMPTY, log)?;
            } else {
                self.resolve(c.loads, &[], source, log)?;
            }
        }
        Ok(())
    }

    /// Admit orders on the right edge only. A physical refusal is an event.
    /// Invalid data or a solver failure rolls back the complete transaction.
    pub fn advance(
        &mut self,
        until_us: i64,
        orders: &[Order],
    ) -> Result<Vec<crate::Event>, String> {
        self.transaction(until_us, orders, FieldSource::EMPTY)
    }

    /// Keep this qualified external observation on its member for exactly
    /// one interval, even when the member changes rigid owner or fails.
    pub fn advance_with_fields(
        &mut self,
        until_us: i64,
        fields: &FieldSample,
        orders: &[Order],
    ) -> Result<Vec<crate::Event>, String> {
        self.transaction(
            until_us,
            orders,
            FieldSource::held(self, Some(fields), until_us)?,
        )
    }

    /// Reevaluate a deterministic, side-effect free field on every
    /// physical substep and after structural changes. A trial may be
    /// rejected. Never commit external side effects inside the provider.
    pub fn advance_with_provider(
        &mut self,
        until_us: i64,
        provider: &dyn Fn(&Simulation) -> Result<FieldSample, String>,
        orders: &[Order],
    ) -> Result<Vec<crate::Event>, String> {
        self.transaction(until_us, orders, FieldSource::Provider(provider))
    }

    fn transaction(
        &mut self,
        until_us: i64,
        orders: &[Order],
        source: FieldSource<'_>,
    ) -> Result<Vec<crate::Event>, String> {
        let mut pending = self.clone();
        let mut log = Journal::default();
        pending.evolve(until_us, orders, source, &mut log)?;
        pending.validate()?;
        *self = pending;
        Ok(log.events)
    }
}

impl Scenario {
    pub fn start(&self) -> Result<(Simulation, Vec<crate::Event>), String> {
        if self.segments.len() > 16384 {
            return Err("mechanism tape too long".into());
        }
        let mut total = 0i64;
        let mut records = 0usize;
        for (i, s) in self.segments.iter().enumerate() {
            if s.duration_us <= 0 {
                return Err("empty segment".into());
            }
            total = total
                .checked_add(s.duration_us)
                .filter(|n| *n <= MAX_US)
                .ok_or("mechanism horizon exceeded")?;
            if self.trace_every > 0 && (i + 1).is_multiple_of(self.trace_every as usize) {
                records += 1;
            }
        }
        if records > 8192
            || records
                * self
                    .model
                    .groups
                    .iter()
                    .map(|g| g.members.len())
                    .sum::<usize>()
                > 100_000
        {
            return Err("excessive mechanism history".into());
        }
        Simulation::initialize(self.model.clone(), &self.initial_orders)
    }
    pub fn run(&self) -> Result<Report, String> {
        self.run_inner(None)
    }
    pub(crate) fn run_inner(
        &self,
        inputs: Option<&[Option<FieldSample>]>,
    ) -> Result<Report, String> {
        let (mut state, events) = self.start()?;
        let mut journal = Journal {
            events,
            ..Default::default()
        };
        let initial = state.sample()?;
        let mut trace = Vec::new();
        for (i, s) in self.segments.iter().enumerate() {
            let until = state
                .now()
                .checked_add(s.duration_us)
                .ok_or("mechanical duration overflow")?;
            let source = FieldSource::held(&state, inputs.and_then(|t| t[i].as_ref()), until)?;
            state
                .evolve(until, &s.orders, source, &mut journal)
                .map_err(|e| format!("segment {i} at {}: {e}", state.now()))?;
            if state.steps > MAX_STEPS {
                return Err("mechanism recording work budget".into());
            }
            if self.trace_every > 0 && (i + 1).is_multiple_of(self.trace_every as usize) {
                trace.push(state.sample()?);
            }
        }
        state.validate()?;
        Ok(Report {
            version: VERSION,
            initial,
            final_state: state.sample()?,
            events: journal.events,
            trace,
        })
    }
}
