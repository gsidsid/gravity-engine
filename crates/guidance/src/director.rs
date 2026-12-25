//! Bounded scheduling of world encounters from one observer's permitted view.
//! A plan is pure and budgeted. Reserving it holds capacity, cooldown, exclusive
//! claims and the trigger until the host reports what physically happened.
//! What an encounter contains stays behind an opaque consumer key.
use crate::{Cut, Decision, Job};
use gravity_runtime::Id;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

pub const MAX_REGIONS: usize = 1_024;
pub const MAX_CAPACITY: u16 = 64;
pub const MAX_CANDIDATES: usize = 256;
pub const MAX_CLAIMS: usize = 8;
/// Triggers retained for deduplication. New work waits when this is full.
pub const MAX_TRIGGERS: usize = 4_096;
/// Longest cooldown, lead, confirmation or memory interval.
pub const MAX_SPAN_US: i64 = 366 * 86_400_000_000;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Limits {
    /// Proposed, travelling and present encounters all occupy a slot.
    pub capacity: u16,
    /// Minimum spacing between issue times of accepted encounters.
    pub cooldown_us: i64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Rules {
    pub regions: BTreeMap<Id, Limits>,
    /// An unanswered proposal releases its reservations after this interval.
    pub confirm_us: i64,
    /// Triggers older than this are ineligible, so their identity can be forgotten.
    pub memory_us: i64,
}
impl Rules {
    fn validate(&self) -> Result<(), String> {
        if self.regions.len() > MAX_REGIONS
            || !(1..=MAX_SPAN_US).contains(&self.confirm_us)
            || !(1..=MAX_SPAN_US).contains(&self.memory_us)
            || self
                .regions
                .values()
                .any(|l| l.capacity > MAX_CAPACITY || !(0..=MAX_SPAN_US).contains(&l.cooldown_us))
        {
            return Err("invalid encounter rules".into());
        }
        Ok(())
    }
}

/// Immutable identity of the observed cause. An ID is never reused for another
/// instant within `Rules::memory_us`.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Trigger {
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    pub id: Id,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub enum Action {
    Spawn { delay_us: i64 },
    Dispatch { origin: Id, travel_us: i64 },
}
impl Action {
    fn lead_us(self) -> i64 {
        match self {
            Self::Spawn { delay_us } => delay_us,
            Self::Dispatch { travel_us, .. } => travel_us,
        }
    }
}
/// Field order is the arbitration order. Lower ranks go first, then older
/// triggers, then stable IDs. Presentation order never matters.
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Candidate {
    pub rank: u32,
    pub trigger: Trigger,
    pub region: Id,
    pub action: Action,
    /// Opaque content key. The consumer resolves composition and equipment.
    pub brief: Id,
    /// Exclusive resources, such as a response group or a target.
    pub claims: BTreeSet<Id>,
}
/// The visible input covered by the job's cut. `regions` is disclosed coverage.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct View {
    pub regions: BTreeSet<Id>,
    pub candidates: BTreeSet<Candidate>,
}
impl View {
    /// Allowance that lets a plan consider every candidate.
    pub fn cost(&self) -> u32 {
        self.candidates.iter().map(|c| 1 + cost(c)).sum()
    }
    fn validate(&self, at_us: i64) -> Result<(), String> {
        if self.regions.len() > MAX_REGIONS
            || self.candidates.len() > MAX_CANDIDATES
            || self
                .candidates
                .iter()
                .any(|c| c.trigger.at_us > at_us || !bounded(c))
        {
            return Err("invalid encounter view".into());
        }
        Ok(())
    }
}
fn cost(c: &Candidate) -> u32 {
    1 + c.claims.len() as u32
}
fn bounded(c: &Candidate) -> bool {
    c.claims.len() <= MAX_CLAIMS && (0..=MAX_SPAN_US).contains(&c.action.lead_us())
}

/// Serials count within a region, so a gap says nothing about another region.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Ticket {
    pub region: Id,
    pub serial: Id,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Proposal {
    pub ticket: Ticket,
    pub candidate: Candidate,
    #[serde(with = "gravity_runtime::instant")]
    pub issued_us: i64,
    #[serde(with = "gravity_runtime::instant")]
    pub confirm_by_us: i64,
    /// Intended arrival. The host quotes the actual one on acceptance.
    #[serde(with = "gravity_runtime::instant")]
    pub arrive_us: i64,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Reason {
    /// Outside coverage or not configured. The two are deliberately the same.
    Unavailable,
    Stale,
    Duplicate,
    Claimed,
    Capacity,
    Cooling,
    /// Trigger memory is full.
    Full,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Held {
    pub candidate: Candidate,
    pub reason: Reason,
}
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Plan {
    pub proposals: Vec<Proposal>,
    pub held: Vec<Held>,
    /// Trailing candidates that the allowance did not cover.
    pub deferred: u32,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Phase {
    Proposed,
    Transit {
        #[serde(with = "gravity_runtime::instant")]
        quoted_us: i64,
        #[serde(with = "gravity_runtime::instant")]
        arrive_us: i64,
    },
    Present {
        #[serde(with = "gravity_runtime::instant")]
        quoted_us: i64,
        #[serde(with = "gravity_runtime::instant")]
        arrived_us: i64,
    },
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Encounter {
    pub proposal: Proposal,
    pub phase: Phase,
}
/// Trusted host result, applied at the director's current instant.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Notice {
    Accept {
        #[serde(with = "gravity_runtime::instant")]
        arrive_us: i64,
    },
    /// The host did nothing. The trigger may be proposed again.
    Decline,
    Delay {
        #[serde(with = "gravity_runtime::instant")]
        arrive_us: i64,
    },
    Arrive,
    /// Finished, lost or recalled. Send it once the claims are really free.
    Close,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Settled {
    Applied,
    /// A repeat, a superseded notice or an expired ticket. The host must not act.
    Unchanged,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Region {
    next: Id,
    #[serde(with = "gravity_runtime::instant")]
    ready_us: i64,
    open: BTreeMap<Id, Encounter>,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Seen {
    #[serde(with = "gravity_runtime::instant")]
    at_us: i64,
    open: bool,
}
/// Host checkpoint. Contains every region, so never send it to an observer.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct State {
    version: u32,
    scope: String,
    rules: Rules,
    #[serde(with = "gravity_runtime::instant")]
    now_us: i64,
    regions: BTreeMap<Id, Region>,
    seen: BTreeMap<Id, Seen>,
}
/// One director serves one observation scope.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Director {
    state: State,
    claims: BTreeSet<Id>,
}

/// Uncommitted reservations of the plan being built or checked.
struct Stage<'a> {
    director: &'a Director,
    added: BTreeMap<Id, u16>,
    claims: BTreeSet<Id>,
    triggers: BTreeSet<Id>,
}
impl Stage<'_> {
    fn admit(&mut self, c: &Candidate) -> Result<Proposal, Reason> {
        let s = &self.director.state;
        let limits = s.rules.regions.get(&c.region).ok_or(Reason::Unavailable)?;
        if c.trigger.at_us + s.rules.memory_us <= s.now_us {
            return Err(Reason::Stale);
        }
        if s.seen.contains_key(&c.trigger.id) || self.triggers.contains(&c.trigger.id) {
            return Err(Reason::Duplicate);
        }
        if s.seen.len() + self.triggers.len() >= MAX_TRIGGERS {
            return Err(Reason::Full);
        }
        if c.claims
            .iter()
            .any(|id| self.director.claims.contains(id) || self.claims.contains(id))
        {
            return Err(Reason::Claimed);
        }
        let region = s.regions.get(&c.region);
        let added = self.added.get(&c.region).copied().unwrap_or(0);
        if region.map_or(0, |r| r.open.len()) + added as usize >= limits.capacity as usize {
            return Err(Reason::Capacity);
        }
        let cooling = limits.cooldown_us > 0
            && (added > 0
                || region.is_some_and(|r| {
                    r.ready_us > s.now_us
                        || r.open.values().any(|e| {
                            e.phase == Phase::Proposed
                                && e.proposal.issued_us + limits.cooldown_us > s.now_us
                        })
                }));
        if cooling {
            return Err(Reason::Cooling);
        }
        self.added.insert(c.region, added + 1);
        self.claims.extend(&c.claims);
        self.triggers.insert(c.trigger.id);
        Ok(Proposal {
            ticket: Ticket {
                region: c.region,
                serial: Id(region.map_or(1, |r| r.next.0) + added as u64),
            },
            candidate: c.clone(),
            issued_us: s.now_us,
            confirm_by_us: s.now_us + s.rules.confirm_us,
            arrive_us: s.now_us + c.action.lead_us(),
        })
    }
}

impl Director {
    pub fn new(scope: &str, rules: Rules, now_us: i64) -> Result<Self, String> {
        rules.validate()?;
        if scope.is_empty() || scope.len() > 256 || scope.chars().any(char::is_control) {
            return Err("invalid observation scope".into());
        }
        in_range(now_us)?;
        Ok(Self {
            state: State {
                version: 1,
                scope: scope.into(),
                rules,
                now_us,
                regions: BTreeMap::new(),
                seen: BTreeMap::new(),
            },
            claims: BTreeSet::new(),
        })
    }
    /// Reopen a checkpoint under the same scope and rules.
    pub fn restore(scope: &str, rules: &Rules, state: State) -> Result<Self, String> {
        if state.version != 1 || state.scope != scope || &state.rules != rules {
            return Err("incompatible encounter checkpoint".into());
        }
        rules.validate()?;
        in_range(state.now_us)?;
        let claims = state.audit().ok_or("corrupt encounter checkpoint")?;
        Ok(Self { state, claims })
    }
    pub fn state(&self) -> &State {
        &self.state
    }
    pub fn now_us(&self) -> i64 {
        self.state.now_us
    }
    /// Encounters in disclosed regions. Other regions are silently absent.
    pub fn open<'a>(&'a self, visible: &'a BTreeSet<Id>) -> impl Iterator<Item = &'a Encounter> {
        visible
            .iter()
            .filter_map(|id| self.state.regions.get(id))
            .flat_map(|r| r.open.values())
    }
    /// Next expiry, cooldown end or due arrival. Includes the end of trigger
    /// memory only while that memory is full. Host scheduling only, since it
    /// covers every region.
    pub fn next_boundary(&self) -> Option<i64> {
        let s = &self.state;
        let full = s.seen.len() >= MAX_TRIGGERS;
        let forgotten = s
            .seen
            .values()
            .filter(|t| full && !t.open)
            .map(|t| t.at_us + s.rules.memory_us);
        s.regions
            .iter()
            .flat_map(|(id, r)| {
                let cooldown = s.rules.regions[id].cooldown_us;
                r.open
                    .values()
                    .flat_map(move |e| match e.phase {
                        Phase::Proposed => [
                            Some(e.proposal.confirm_by_us),
                            Some(e.proposal.issued_us + cooldown),
                        ],
                        Phase::Transit { arrive_us, .. } => [Some(arrive_us), None],
                        Phase::Present { .. } => [None, None],
                    })
                    .flatten()
                    .chain([r.ready_us])
            })
            .chain(forgotten)
            .filter(|t| *t > s.now_us)
            .min()
    }
    /// The only operation that moves time. Returns proposals that went
    /// unanswered and no longer hold reservations.
    pub fn advance(&mut self, now_us: i64) -> Result<Vec<Ticket>, String> {
        if now_us < self.state.now_us {
            return Err("encounter time moved backward".into());
        }
        in_range(now_us)?;
        self.state.now_us = now_us;
        let expired: Vec<_> = self
            .state
            .regions
            .values()
            .flat_map(|r| r.open.values())
            .filter(|e| e.phase == Phase::Proposed && e.proposal.confirm_by_us <= now_us)
            .map(|e| e.proposal.ticket)
            .collect();
        for ticket in &expired {
            self.release(*ticket, false);
        }
        let memory = self.state.rules.memory_us;
        self.state
            .seen
            .retain(|_, s| s.open || s.at_us + memory > now_us);
        Ok(expired)
    }
    /// Pure arbitration at the job's decision instant. Advance to it first.
    pub fn plan(&self, job: &Job, view: &View) -> Decision<Plan> {
        job.evaluate(|work| {
            let source = &job.cut.source;
            if source.scope != self.state.scope {
                return Err("observation scope".into());
            }
            if job.decision_us != self.state.now_us
                || !(source.at_us..source.valid_until_us).contains(&job.decision_us)
            {
                return Err("decision window".into());
            }
            view.validate(source.at_us)?;
            if Cut::new(source.clone(), view)? != job.cut {
                return Err("stale observation".into());
            }
            if view.candidates.is_empty() {
                return Ok(None);
            }
            work.charge(view.candidates.len() as u32)?;
            let mut stage = self.stage();
            let mut plan = Plan::default();
            for (i, c) in view.candidates.iter().enumerate() {
                // Stop on a whole candidate. The covered prefix is still valid.
                if work.remaining() < cost(c) {
                    plan.deferred = (view.candidates.len() - i) as u32;
                    break;
                }
                work.charge(cost(c))?;
                let result = if view.regions.contains(&c.region) {
                    stage.admit(c)
                } else {
                    Err(Reason::Unavailable)
                };
                match result {
                    Ok(p) => plan.proposals.push(p),
                    Err(reason) => plan.held.push(Held {
                        candidate: c.clone(),
                        reason,
                    }),
                }
            }
            Ok(Some(plan))
        })
    }
    /// Hold every reservation in an accepted plan, or none. A plan made from an
    /// older state, or reserved twice, no longer matches and is refused. A plan
    /// does not carry coverage, so pass only one that `Controller` accepted.
    pub fn reserve(&mut self, plan: &Plan) -> Result<(), String> {
        if plan.proposals.len() > MAX_CANDIDATES {
            return Err("too many proposals".into());
        }
        let mut stage = self.stage();
        for p in &plan.proposals {
            if !bounded(&p.candidate)
                || p.candidate.trigger.at_us > self.state.now_us
                || stage.admit(&p.candidate).as_ref() != Ok(p)
            {
                return Err("superseded encounter plan".into());
            }
        }
        for p in &plan.proposals {
            let c = &p.candidate;
            self.claims.extend(&c.claims);
            self.state.seen.insert(
                c.trigger.id,
                Seen {
                    at_us: c.trigger.at_us,
                    open: true,
                },
            );
            let region = self.state.regions.entry(c.region).or_insert(Region {
                next: Id(1),
                ready_us: i64::MIN,
                open: BTreeMap::new(),
            });
            region.next = Id(p.ticket.serial.0 + 1);
            region.open.insert(
                p.ticket.serial,
                Encounter {
                    proposal: p.clone(),
                    phase: Phase::Proposed,
                },
            );
        }
        Ok(())
    }
    /// Apply one host result. Act on the world only when this returns `Applied`,
    /// in the same transaction. Errors leave the state unchanged.
    pub fn settle(&mut self, ticket: Ticket, notice: Notice) -> Result<Settled, String> {
        let now = self.state.now_us;
        let region = self
            .state
            .regions
            .get_mut(&ticket.region)
            .filter(|r| (1..r.next.0).contains(&ticket.serial.0))
            .ok_or("unknown encounter")?;
        let Some(e) = region.open.get_mut(&ticket.serial) else {
            return Ok(Settled::Unchanged);
        };
        if let Notice::Accept { arrive_us } | Notice::Delay { arrive_us } = notice
            && arrive_us > now + MAX_SPAN_US
        {
            return Err("arrival outside horizon".into());
        }
        match (e.phase, notice) {
            (Phase::Proposed, Notice::Accept { arrive_us }) => {
                if arrive_us < now {
                    return Err("arrival before acceptance".into());
                }
                e.phase = Phase::Transit {
                    quoted_us: arrive_us,
                    arrive_us,
                };
                let cooldown = self.state.rules.regions[&ticket.region].cooldown_us;
                region.ready_us = region.ready_us.max(e.proposal.issued_us + cooldown);
            }
            (Phase::Proposed, Notice::Decline) => self.release(ticket, false),
            (Phase::Proposed, _) => return Err("encounter not accepted".into()),
            (
                Phase::Transit { quoted_us, .. } | Phase::Present { quoted_us, .. },
                Notice::Accept { arrive_us },
            ) => {
                if quoted_us != arrive_us {
                    return Err("conflicting acceptance".into());
                }
                return Ok(Settled::Unchanged);
            }
            (_, Notice::Decline) => return Err("encounter already accepted".into()),
            (
                Phase::Transit {
                    quoted_us,
                    arrive_us,
                },
                Notice::Delay { arrive_us: later },
            ) if later > arrive_us => {
                if later < now {
                    return Err("arrival in the past".into());
                }
                e.phase = Phase::Transit {
                    quoted_us,
                    arrive_us: later,
                };
            }
            (
                Phase::Transit {
                    quoted_us,
                    arrive_us,
                },
                Notice::Arrive,
            ) => {
                if now < arrive_us {
                    return Err("arrival before its due time".into());
                }
                e.phase = Phase::Present {
                    quoted_us,
                    arrived_us: now,
                };
            }
            (_, Notice::Delay { .. } | Notice::Arrive) => return Ok(Settled::Unchanged),
            (_, Notice::Close) => self.release(ticket, true),
        }
        Ok(Settled::Applied)
    }
    fn stage(&self) -> Stage<'_> {
        Stage {
            director: self,
            added: BTreeMap::new(),
            claims: BTreeSet::new(),
            triggers: BTreeSet::new(),
        }
    }
    /// Slot and pending cooldown follow from the open map. `spent` keeps the
    /// trigger consumed until it is too old to be eligible.
    fn release(&mut self, ticket: Ticket, spent: bool) {
        let Some(e) = self
            .state
            .regions
            .get_mut(&ticket.region)
            .and_then(|r| r.open.remove(&ticket.serial))
        else {
            return;
        };
        let c = e.proposal.candidate;
        for id in &c.claims {
            self.claims.remove(id);
        }
        // `advance` already forgot closed triggers this old.
        let remembered = c.trigger.at_us + self.state.rules.memory_us > self.state.now_us;
        if spent && remembered {
            if let Some(seen) = self.state.seen.get_mut(&c.trigger.id) {
                seen.open = false;
            }
        } else {
            self.state.seen.remove(&c.trigger.id);
        }
    }
}
fn in_range(now_us: i64) -> Result<(), String> {
    if !(-(i64::MAX / 2)..=i64::MAX / 2).contains(&now_us) {
        return Err("encounter time range".into());
    }
    Ok(())
}
impl State {
    /// Check a decoded cut and rebuild its claim index.
    fn audit(&self) -> Option<BTreeSet<Id>> {
        let mut claims = BTreeSet::new();
        let mut open = BTreeSet::new();
        for (id, r) in &self.regions {
            let limits = self.rules.regions.get(id)?;
            if r.next.0 == 0
                || r.open.len() > limits.capacity as usize
                || r.ready_us > self.now_us + limits.cooldown_us
            {
                return None;
            }
            for (serial, e) in &r.open {
                let p = &e.proposal;
                let c = &p.candidate;
                let timely = match e.phase {
                    Phase::Proposed => p.confirm_by_us > self.now_us,
                    Phase::Transit {
                        quoted_us,
                        arrive_us,
                    } => {
                        (p.issued_us..=arrive_us).contains(&quoted_us)
                            && arrive_us <= self.now_us + MAX_SPAN_US
                    }
                    Phase::Present {
                        quoted_us,
                        arrived_us,
                    } => {
                        (p.issued_us..=arrived_us).contains(&quoted_us) && arrived_us <= self.now_us
                    }
                };
                let accepted = e.phase != Phase::Proposed;
                if !timely
                    || !(1..r.next.0).contains(&serial.0)
                    || p.ticket.region != *id
                    || p.ticket.serial != *serial
                    || c.region != *id
                    || !bounded(c)
                    || c.trigger.at_us > p.issued_us
                    || p.issued_us > self.now_us
                    || in_range(p.issued_us).is_err()
                    || p.confirm_by_us != p.issued_us + self.rules.confirm_us
                    || p.arrive_us != p.issued_us + c.action.lead_us()
                    || (accepted && r.ready_us < p.issued_us + limits.cooldown_us)
                    || !open.insert(c.trigger.id)
                    || c.claims.iter().any(|id| !claims.insert(*id))
                    || self
                        .seen
                        .get(&c.trigger.id)
                        .is_none_or(|s| !s.open || s.at_us != c.trigger.at_us)
                {
                    return None;
                }
            }
        }
        let retained = |s: &Seen| {
            s.at_us <= self.now_us && (s.open || s.at_us + self.rules.memory_us > self.now_us)
        };
        (self.seen.len() <= MAX_TRIGGERS
            && self.seen.values().all(retained)
            && self.seen.values().filter(|s| s.open).count() == open.len())
        .then_some(claims)
    }
}
