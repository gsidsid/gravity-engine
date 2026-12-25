//! Pure authority adapter for the engine's integer clock. The durable host, tests
//! and replay seal identical batches. World rules never see a socket or wall clock.
use gravity_runtime::{Clock, Phase};
use serde::{Deserialize, Serialize, de::DeserializeOwned};
use std::collections::{BTreeMap, BTreeSet};

pub type Actor = u32;
pub const WINDOW_US: i64 = 500_000;
pub const MAX_INPUTS: usize = 256;
/// The most events one tick may record. Passing it stops the world, so a model must
/// refuse, at the command, any work that could add up to more. For a fleet of 4,096
/// ships see `gravity_flight::START_GAP_US`.
pub const MAX_EVENTS: usize = 65_536;
/// The most separate instants one tick may resolve. The same rule applies.
pub const MAX_INSTANTS: u32 = 65_536;

#[derive(Debug, Copy, Clone, Default, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub struct Slot {
    pub entity: u64,
    pub channel: u32,
}
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Session {
    pub actor: Actor,
    pub id: String,
}
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub enum Op<A> {
    Claim,
    Release,
    Invoke(A),
}
/// The canonical business input. A client retry never acquires a new time or grant.
/// Network session and observed RTT are only part of the sealed decision.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Order<A> {
    pub id: String,
    pub slot: Slot,
    pub epoch: u64,
    pub config: u64,
    pub lease: String,
    pub expires_us: i64,
    pub op: Op<A>,
}
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Request<A> {
    pub session: Session,
    pub order: Order<A>,
    pub issue: String,
    pub rtt_us: u32,
}
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Sample<S> {
    pub session: Session,
    pub slot: Slot,
    pub lease: String,
    pub generation: u64,
    pub sequence: u64,
    pub issued_us: i64,
    pub value: S,
}
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub enum Input<A, S> {
    Command(Request<A>),
    Sample(Sample<S>),
    Leave(Session),
    Resume,
    /// A single-domain operator held all universe deadlines together while
    /// the monotonic host clock advanced. Never accepted on a client wire.
    Hold {
        wall_us: u64,
        audience: Vec<Actor>,
    },
    /// Entities leave for another domain of the universe, before this step moves
    /// anything. Never accepted on a client wire, like [`Self::Arrive`].
    Depart {
        passage: String,
        target: String,
        ids: Vec<u64>,
        /// This domain's own orbit carries them to the other clock. The domain with
        /// the slow clock sets the way, in both directions.
        guide: bool,
    },
    /// The contents of a passage enter, before this step moves anything.
    Arrive {
        passage: String,
        cargo: Vec<u8>,
    },
}
pub type Sealed<M> = Input<<M as Model>::Action, <M as Model>::Control>;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Receipt {
    pub actor: Actor,
    pub id: String,
    pub at_us: i64,
    pub earliest_us: i64,
    pub outcome: String,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Lease {
    pub session: Session,
    pub id: String,
    pub epoch: u64,
    pub generation: u64,
    pub accept_from: i64,
    pub deadline: Option<i64>,
    pub applied: u64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Event {
    pub actor: Actor,
    pub seq: u64,
    pub at_us: i64,
    pub subject: u64,
    pub kind: String,
    pub cause: String,
    pub detail: Vec<u8>,
}
/// Everything that goes along when entities change to a domain with another clock.
#[derive(Clone, Debug, Serialize, Deserialize)]
struct Cargo {
    left_us: i64,
    leases: Vec<(Slot, Lease)>,
    /// A pilot's events keep one numbering across all domains.
    cursors: BTreeMap<Actor, u64>,
    body: Vec<u8>,
}
/// One computed step that is not saved yet.
pub struct Proposal<M> {
    pub next: Domain<M>,
    pub effects: Effects,
    /// The cargo of each [`Input::Depart`], in their order.
    pub cargo: Vec<Vec<u8>>,
}
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Effects {
    pub events: Vec<Event>,
    pub receipts: Vec<Receipt>,
}
pub struct Emit<'a> {
    at: i64,
    cursors: &'a mut BTreeMap<Actor, u64>,
    events: &'a mut Vec<Event>,
}
impl Emit<'_> {
    pub fn at(&self) -> i64 {
        self.at
    }
    /// Allocate IDs after filtering. A suppressed event leaves no sequence hole.
    pub fn to(
        &mut self,
        actor: Actor,
        subject: u64,
        kind: &str,
        cause: &str,
        detail: &[u8],
    ) -> Result<(), String> {
        if kind.is_empty()
            || kind.len() > 80
            || cause.len() > 128
            || detail.len() > 4096
            || self.events.len() >= MAX_EVENTS
        {
            return Err("event budget exceeded".into());
        }
        let seq = self.cursors.entry(actor).or_default();
        *seq = seq.checked_add(1).ok_or("scoped sequence exhausted")?;
        self.events.push(Event {
            actor,
            seq: *seq,
            at_us: self.at,
            subject,
            kind: kind.into(),
            cause: cause.into(),
            detail: detail.into(),
        });
        Ok(())
    }
}
pub struct Call<'a, A> {
    pub actor: Actor,
    pub order: &'a Order<A>,
    pub earliest_us: i64,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Permit {
    pub epoch: u64,
    pub config: u64,
    pub lease_required: bool,
}
/// A feature registers a typed action and complete sampled value. Return None to
/// conceal unavailable subjects identically to missing ones. An Err is a fatal
/// simulation failure. Business rejections are ordinary receipt codes.
pub trait Model: Clone + Serialize + DeserializeOwned + Send + Sync + 'static {
    type Action: Clone + Serialize + DeserializeOwned + PartialEq + Send + Sync;
    type Control: Clone + Serialize + DeserializeOwned + Send + Sync;
    fn validate(&self, at: i64) -> Result<(), String>;
    fn permit(&self, actor: Actor, slot: Slot, op: &Op<Self::Action>) -> Option<Permit>;
    fn phase(_action: &Self::Action) -> Phase {
        Phase::Start
    }
    fn next(&self, _from: i64, limit: i64) -> Result<i64, String> {
        Ok(limit)
    }
    fn arrive(&mut self, from: i64, out: &mut Emit) -> Result<(), String>;
    fn apply(
        &mut self,
        call: Call<Self::Action>,
        action: &Self::Action,
        out: &mut Emit,
    ) -> Result<&'static str, String>;
    fn neutral(value: &Self::Control) -> bool;
    fn control(
        &mut self,
        slot: Slot,
        value: Option<&Self::Control>,
        out: &mut Emit,
    ) -> Result<bool, String>;
    fn resolve(&mut self, _phase: Phase, _out: &mut Emit) -> Result<(), String> {
        Ok(())
    }
    /// Everything that [`Self::depart`] can take.
    fn members(&self) -> Vec<u64> {
        vec![]
    }
    /// How many more entities fit in.
    fn room(&self) -> usize {
        usize::MAX
    }
    /// A world of the same kind without entities, where these can enter at `now`.
    fn region(&self, _now: i64, _ids: &[u64]) -> Result<Self, String> {
        Err("this world has only one domain".into())
    }
    /// Take these entities out, whole, with everybody who gets events about them.
    fn depart(&mut self, _ids: &[u64], _guide: bool) -> Result<(Vec<u8>, Vec<Actor>), String> {
        Err("this world has only one domain".into())
    }
    /// Put in what [`Self::depart`] took out at `left` of another clock. It is `now`
    /// here. Every time that belongs to an entity moves by the difference.
    fn admit(&mut self, _body: &[u8], _left: i64, _now: i64) -> Result<(), String> {
        Err("this world has only one domain".into())
    }
}
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Domain<M> {
    pub epoch_us: i64,
    pub hz: u32,
    pub tick: u64,
    pub now: i64,
    pub model: M,
    pub leases: BTreeMap<Slot, Lease>,
    pub cursors: BTreeMap<Actor, u64>,
}
impl<M: Model> Domain<M> {
    pub fn new(epoch_us: i64, hz: u32, model: M) -> Result<Self, String> {
        let d = Self {
            epoch_us,
            hz,
            tick: 0,
            now: epoch_us,
            model,
            leases: Default::default(),
            cursors: Default::default(),
        };
        d.validate()?;
        Ok(d)
    }
    pub fn boundary(&self, tick: u64) -> Result<i64, String> {
        Clock::new(self.epoch_us, self.hz)?.boundary(tick)
    }
    pub fn validate(&self) -> Result<(), String> {
        if self.now != self.boundary(self.tick)?
            || self.leases.len() > 1024
            || self.cursors.len() > 65_536
            || self.leases.iter().any(|(slot, l)| {
                l.generation == 0
                    || l.accept_from > self.now
                    || l.id.is_empty()
                    || l.deadline
                        .is_some_and(|t| t <= self.now || t > self.now.saturating_add(WINDOW_US))
                    || self
                        .model
                        .permit(l.session.actor, *slot, &Op::Claim)
                        .is_none_or(|p| p.epoch != l.epoch)
            })
        {
            return Err("invalid cursor or lease".into());
        }
        self.model.validate(self.now)
    }
    /// Clone a candidate, never publish intermediate work or a partial failure.
    pub fn propose(&self, inputs: &[Sealed<M>]) -> Result<(Self, Effects), String> {
        self.compute(inputs).map(|p| (p.next, p.effects))
    }
    /// Like [`Self::propose`], and also returns what left for other domains.
    pub fn compute(&self, inputs: &[Sealed<M>]) -> Result<Proposal<M>, String> {
        let mut next = self.clone();
        let mut cargo = Vec::new();
        let effects = next.advance(inputs, &mut cargo)?;
        Ok(Proposal {
            next,
            effects,
            cargo,
        })
    }
    /// Whether these entities could leave now. A refused departure in a step would
    /// stop the world, so ask first.
    pub fn may_depart(&self, ids: &[u64]) -> Result<(), String> {
        self.clone().depart(ids, false).map(|_| ())
    }
    /// Whether these entities could go where others have been before. A new region may take
    /// more, such as entities that touch each other.
    pub fn may_join(&self, ids: &[u64]) -> Result<(), String> {
        self.clone().depart(ids, true).map(|_| ())
    }
    /// Whether this cargo could enter now. The same rule applies.
    pub fn may_arrive(&self, cargo: &[u8]) -> Result<(), String> {
        let mut next = self.clone();
        next.admit(cargo)?;
        next.validate()
    }
    fn depart(&mut self, ids: &[u64], guide: bool) -> Result<Vec<u8>, String> {
        if ids.is_empty() || ids.windows(2).any(|w| w[0] >= w[1]) {
            return Err("invalid departure".into());
        }
        let (body, crew) = self.model.depart(ids, guide)?;
        let (gone, kept) = std::mem::take(&mut self.leases)
            .into_iter()
            .partition::<BTreeMap<_, _>, _>(|(slot, _)| ids.binary_search(&slot.entity).is_ok());
        self.leases = kept;
        let leases = Vec::from_iter(gone);
        let crew = crew
            .into_iter()
            .chain(leases.iter().map(|(_, l)| l.session.actor));
        let cursors = crew
            .filter_map(|actor| self.cursors.get(&actor).map(|&seq| (actor, seq)))
            .collect();
        bincode::serialize(&Cargo {
            left_us: self.now,
            leases,
            cursors,
            body,
        })
        .map_err(|e| e.to_string())
    }
    fn admit(&mut self, cargo: &[u8]) -> Result<(), String> {
        let cargo: Cargo = bincode::deserialize(cargo).map_err(|e| e.to_string())?;
        self.model.admit(&cargo.body, cargo.left_us, self.now)?;
        for (slot, mut lease) in cargo.leases {
            // Controls sent by the other clock end here. The last one stays in force for
            // as long as it had left, so a pilot who answers in time feels nothing.
            lease.generation = lease
                .generation
                .checked_add(1)
                .ok_or("generation exhausted")?;
            lease.accept_from = self.now;
            lease.deadline = lease.deadline.map(|t| t - cargo.left_us + self.now);
            if self.leases.insert(slot, lease).is_some() {
                return Err("a lease exists twice".into());
            }
        }
        for (actor, seq) in cargo.cursors {
            let own = self.cursors.entry(actor).or_default();
            *own = seq.max(*own);
        }
        Ok(())
    }
    fn advance(
        &mut self,
        inputs: &[Sealed<M>],
        cargo: &mut Vec<Vec<u8>>,
    ) -> Result<Effects, String> {
        if inputs.len() > MAX_INPUTS {
            return Err("input budget exceeded".into());
        }
        let tick = self.tick.checked_add(1).ok_or("clock exhausted")?;
        let target = self.boundary(tick)?;
        let mut effects = Effects::default();
        let mut receipt_map = BTreeMap::new();
        let mut seen = BTreeSet::new();
        for input in inputs {
            if let Input::Command(c) = input
                && !seen.insert((c.session.actor, &c.order.id))
            {
                return Err("unresolved duplicate in sealed batch".into());
            }
        }
        for input in inputs {
            match input {
                Input::Depart { ids, guide, .. } => cargo.push(self.depart(ids, *guide)?),
                Input::Arrive { cargo, .. } => self.admit(cargo)?,
                _ => {}
            }
        }
        // A host pause has zero universe duration. Invalidate manual inputs at
        // the recovery barrier, before integrating the very first resumed interval.
        if inputs.iter().any(|i| matches!(i, Input::Resume)) {
            if inputs.len() != 1 {
                return Err("resume must be an exclusive barrier".into());
            }
            let mut out = Emit {
                at: self.now,
                cursors: &mut self.cursors,
                events: &mut effects.events,
            };
            release(&mut self.model, &mut self.leases, &mut out, None)?;
            for actor in out.cursors.keys().copied().collect::<Vec<_>>() {
                out.to(actor, 0, "RESUMED", "", b"")?;
            }
        }
        if let Some(Input::Hold { wall_us, audience }) =
            inputs.iter().find(|i| matches!(i, Input::Hold { .. }))
        {
            if inputs.len() != 1
                || *wall_us == 0
                || audience.len() > 256
                || audience.contains(&0)
                || audience.windows(2).any(|a| a[0] >= a[1])
            {
                return Err("invalid or non-exclusive host hold".into());
            }
            let mut out = Emit {
                at: self.now,
                cursors: &mut self.cursors,
                events: &mut effects.events,
            };
            let mut recipients: BTreeSet<_> = audience.iter().copied().collect();
            for (&slot, l) in &mut self.leases {
                if !self.model.control(slot, None, &mut out)? {
                    return Err("hold neutral refused".into());
                }
                l.deadline = None;
                l.generation = l.generation.checked_add(1).ok_or("generation exhausted")?;
                l.accept_from = self.now;
                recipients.insert(l.session.actor);
            }
            for actor in recipients {
                out.to(actor, 0, "HOST_HOLD", "", &wall_us.to_le_bytes())?;
            }
        }
        let mut remaining = MAX_INSTANTS;
        while self.now < target {
            remaining = remaining
                .checked_sub(1)
                .ok_or("boundary budget exhausted")?;
            let upper = self
                .leases
                .values()
                .filter_map(|l| l.deadline)
                .min()
                .unwrap_or(target)
                .min(target);
            let at = self.model.next(self.now, upper)?;
            if at <= self.now || at > upper {
                return Err("unresolved boundary".into());
            }
            let mut out = Emit {
                at,
                cursors: &mut self.cursors,
                events: &mut effects.events,
            };
            self.model.arrive(self.now, &mut out)?;
            self.now = at;
            let batch = if at == target { inputs } else { &[] };
            for phase in gravity_runtime::PHASES {
                if phase == Phase::Cancel {
                    expire(&mut self.model, &mut self.leases, &mut out)?;
                }
                for (index, input) in batch.iter().enumerate() {
                    match input {
                        Input::Leave(session) if phase == Phase::Cancel => {
                            release(&mut self.model, &mut self.leases, &mut out, Some(session))?;
                        }
                        Input::Command(request) => {
                            let required = match &request.order.op {
                                Op::Claim | Op::Release => Phase::Cancel,
                                Op::Invoke(a) => M::phase(a),
                            };
                            if required == phase {
                                let reply =
                                    decide(&mut self.model, &mut self.leases, request, &mut out)?;
                                receipt_map.insert(index, reply);
                            }
                        }
                        _ => {}
                    }
                }
                if phase == Phase::Start {
                    samples(&mut self.model, &mut self.leases, batch, &mut out)?
                }
                self.model.resolve(phase, &mut out)?;
                if phase == Phase::Invalidate || phase == Phase::Settle {
                    revoke(&mut self.model, &mut self.leases, &mut out)?;
                }
            }
        }
        self.tick = tick;
        effects.receipts.extend(receipt_map.into_values());
        self.validate()?;
        Ok(effects)
    }
}

fn release<M: Model>(
    model: &mut M,
    leases: &mut BTreeMap<Slot, Lease>,
    out: &mut Emit,
    session: Option<&Session>,
) -> Result<(), String> {
    let keys = leases
        .iter()
        .filter(|(_, l)| session.is_none_or(|s| s == &l.session))
        .map(|(k, _)| *k)
        .collect::<Vec<_>>();
    for key in keys {
        disarm(model, leases, key, "RELEASED", out)?
    }
    Ok(())
}
fn revoke<M: Model>(
    model: &mut M,
    leases: &mut BTreeMap<Slot, Lease>,
    out: &mut Emit,
) -> Result<(), String> {
    let keys = leases
        .iter()
        .filter(|(k, l)| {
            model
                .permit(l.session.actor, **k, &Op::Claim)
                .is_none_or(|p| p.epoch != l.epoch)
        })
        .map(|(k, _)| *k)
        .collect::<Vec<_>>();
    for key in keys {
        disarm(model, leases, key, "REVOKED", out)?
    }
    Ok(())
}
fn disarm<M: Model>(
    model: &mut M,
    leases: &mut BTreeMap<Slot, Lease>,
    slot: Slot,
    reason: &str,
    out: &mut Emit,
) -> Result<(), String> {
    if let Some(l) = leases.remove(&slot) {
        if !model.control(slot, None, out)? {
            return Err("neutral control refused".into());
        }
        out.to(l.session.actor, slot.entity, reason, "", b"")?;
    }
    Ok(())
}
fn expire<M: Model>(
    model: &mut M,
    leases: &mut BTreeMap<Slot, Lease>,
    out: &mut Emit,
) -> Result<(), String> {
    for (&slot, l) in leases.iter_mut() {
        if l.deadline.is_some_and(|d| d <= out.at) {
            if !model.control(slot, None, out)? {
                return Err("watchdog neutral refused".into());
            }
            l.deadline = None;
            l.generation = l.generation.checked_add(1).ok_or("generation exhausted")?;
            l.accept_from = out.at;
            out.to(l.session.actor, slot.entity, "WATCHDOG", "", b"")?;
        }
    }
    Ok(())
}
fn decide<M: Model>(
    model: &mut M,
    leases: &mut BTreeMap<Slot, Lease>,
    request: &Request<M::Action>,
    out: &mut Emit,
) -> Result<Receipt, String> {
    let actor = request.session.actor;
    let order = &request.order;
    let slot = order.slot;
    let earliest_us = out
        .at
        .checked_add(250_000.max(2 * i64::from(request.rtt_us) + 50_000))
        .ok_or("lead overflow")?;
    let at_us = out.at;
    let receipt = |result: &str| Receipt {
        actor,
        id: order.id.clone(),
        at_us,
        earliest_us,
        outcome: result.to_owned(),
    };
    let Some(permit) = model.permit(actor, slot, &order.op) else {
        return Ok(receipt("FORBIDDEN"));
    };
    if order.expires_us <= out.at {
        return Ok(receipt("EXPIRED"));
    }
    if order.epoch != permit.epoch {
        return Ok(receipt("STALE_OWNER"));
    }
    if order.config != permit.config {
        return Ok(receipt("STALE_CONFIG"));
    }
    let valid = leases.get(&slot).is_some_and(|l| {
        l.id == order.lease && l.session == request.session && l.epoch == permit.epoch
    });
    match &order.op {
        Op::Claim => {
            if leases.contains_key(&slot) {
                return Ok(receipt("OCCUPIED"));
            }
            if request.issue.is_empty() || leases.len() >= 1024 {
                return Ok(receipt("UNAVAILABLE"));
            }
            leases.insert(
                slot,
                Lease {
                    session: request.session.clone(),
                    id: request.issue.clone(),
                    epoch: permit.epoch,
                    generation: 1,
                    accept_from: out.at,
                    deadline: None,
                    applied: 0,
                },
            );
            out.to(actor, slot.entity, "CLAIMED", &order.id, b"")?;
            Ok(receipt("CLAIMED"))
        }
        Op::Release => {
            if !valid {
                return Ok(receipt("LEASE_REQUIRED"));
            }
            disarm(model, leases, slot, "RELEASED", out)?;
            Ok(receipt("RELEASED"))
        }
        Op::Invoke(a) => {
            if permit.lease_required && !valid {
                return Ok(receipt("LEASE_REQUIRED"));
            }
            let code = model.apply(
                Call {
                    actor,
                    order,
                    earliest_us,
                },
                a,
                out,
            )?;
            Ok(receipt(code))
        }
    }
}
fn samples<M: Model>(
    model: &mut M,
    leases: &mut BTreeMap<Slot, Lease>,
    inputs: &[Sealed<M>],
    out: &mut Emit,
) -> Result<(), String> {
    let mut highest = BTreeMap::<Slot, &Sample<M::Control>>::new();
    for input in inputs {
        let Input::Sample(s) = input else { continue };
        let Some(l) = leases.get(&s.slot) else {
            continue;
        };
        if s.sequence <= l.applied
            || l.session != s.session
            || l.id != s.lease
            || l.generation != s.generation
            || s.issued_us < l.accept_from
            || s.issued_us > out.at
            || s.issued_us
                .checked_add(WINDOW_US)
                .is_none_or(|x| x <= out.at)
            || l.deadline.is_some_and(|d| s.issued_us + WINDOW_US < d)
            || (l.deadline.is_none() && !M::neutral(&s.value))
            || highest
                .get(&s.slot)
                .is_some_and(|prev| prev.sequence >= s.sequence)
        {
            continue;
        }
        highest.insert(s.slot, s);
    }
    for (slot, sample) in highest {
        if model.control(slot, Some(&sample.value), out)? {
            let l = leases.get_mut(&slot).unwrap();
            l.applied = sample.sequence;
            let deadline = sample.issued_us + WINDOW_US;
            l.deadline = Some(l.deadline.map_or(deadline, |old| old.max(deadline)));
        }
    }
    Ok(())
}
