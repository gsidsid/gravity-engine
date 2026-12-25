//! Data-defined objectives over committed facts. Integer time, no clock, no
//! content vocabulary and no payout. The host seals facts, commits the returned
//! receipts with this state, and decides what a receipt is worth.
//!
//! ```
//! use gravity_processes::{Id, objectives::*};
//! let kinds = [(1, Kind { symbol: "delivered".into(), max: 100 })].into();
//! let mut goals = Objectives::new(0, kinds)?;
//! goals.open(Id(1), Definition {
//!     holder: 7,
//!     scope: Id(50),
//!     require: Require::All,
//!     counters: vec![Counter { kind: 1, subject: None, target: 3 }],
//!     expires_us: 1_000,
//! })?;
//! let fact = Fact { id: Id(10), scope: Id(50), kind: 1, subject: None, at_us: 5, amount: 3 };
//! let report = goals.commit(10, &[fact.clone(), fact.clone()])?;
//! assert_eq!(report.receipts.len(), 1);
//! assert_eq!(goals.commit(20, &[fact])?.stale, [Id(10)]);
//! # Ok::<(), gravity_processes::Error>(())
//! ```
use super::{Actor, Error, Id, MAX_ACTIVE, MAX_AMOUNT, MAX_CLAIMS, Result, instant};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

pub type KindId = u32;
pub const SCHEMA: u32 = 1;
pub const MAX_KINDS: usize = 256;
pub const MAX_COUNTERS: usize = 16;
pub const MAX_FACTS: usize = 4096;
pub const MAX_OPEN: usize = MAX_ACTIVE;
/// Closed objectives stay, so a used ID can never be opened or awarded again.
pub const MAX_RETAINED: usize = MAX_CLAIMS;

/// A declared fact type. `max` bounds the amount in any single fact.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Kind {
    pub symbol: String,
    pub max: u64,
}
/// One committed event. `id` and `at_us` are fixed when the host commits it.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Fact {
    pub id: Id,
    pub scope: Id,
    pub kind: KindId,
    pub subject: Option<Id>,
    #[serde(with = "instant")]
    pub at_us: i64,
    pub amount: u64,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Require {
    All,
    Any,
}
/// Sums the amounts of matching facts. No subject means any subject.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Counter {
    pub kind: KindId,
    pub subject: Option<Id>,
    pub target: u64,
}
/// Facts count strictly after opening and strictly before `expires_us`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Definition {
    pub holder: Actor,
    pub scope: Id,
    pub require: Require,
    pub counters: Vec<Counter>,
    #[serde(with = "instant")]
    pub expires_us: i64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Receipt {
    /// Gapless, in completion order, local to one `Objectives`.
    pub serial: u64,
    pub objective: Id,
    pub holder: Actor,
    pub scope: Id,
    /// The fact that satisfied the requirement, and its instant.
    pub fact: Id,
    #[serde(with = "instant")]
    pub at_us: i64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Status {
    Active,
    Completed(Receipt),
    Expired,
    Cancelled {
        #[serde(with = "instant")]
        at_us: i64,
    },
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Objective {
    pub definition: Definition,
    #[serde(with = "instant")]
    pub opened_us: i64,
    /// One entry per counter, capped at its target.
    pub progress: Vec<u64>,
    pub status: Status,
}
/// What one commit changed. Each receipt appears in exactly one report.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Report {
    pub receipts: Vec<Receipt>,
    pub expired: Vec<Id>,
    /// Facts at or before the previous cut. Redelivered or too late, never counted.
    pub stale: Vec<Id>,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Objectives {
    schema: u32,
    #[serde(with = "instant")]
    now: i64,
    awarded: u64,
    kinds: BTreeMap<KindId, Kind>,
    entries: BTreeMap<Id, Objective>,
}

impl Counter {
    fn matches(&self, fact: &Fact) -> bool {
        self.kind == fact.kind && (self.subject.is_none() || self.subject == fact.subject)
    }
}
impl Objective {
    pub fn satisfied(&self) -> bool {
        let mut met = self
            .definition
            .counters
            .iter()
            .zip(&self.progress)
            .map(|(c, &n)| n >= c.target);
        match self.definition.require {
            Require::All => met.all(|m| m),
            Require::Any => met.any(|m| m),
        }
    }
    /// Returns true when this fact satisfies the requirement.
    fn apply(&mut self, fact: &Fact) -> bool {
        if self.status != Status::Active
            || self.definition.scope != fact.scope
            || fact.at_us <= self.opened_us
            || fact.at_us >= self.definition.expires_us
        {
            return false;
        }
        for (c, n) in self.definition.counters.iter().zip(&mut self.progress) {
            if c.matches(fact) {
                *n = n.saturating_add(fact.amount).min(c.target);
            }
        }
        self.satisfied()
    }
}
impl Objectives {
    pub fn new(now: i64, kinds: BTreeMap<KindId, Kind>) -> Result<Self> {
        let state = Self {
            schema: SCHEMA,
            now,
            awarded: 0,
            kinds,
            entries: BTreeMap::new(),
        };
        state.validate()?;
        Ok(state)
    }
    pub fn now(&self) -> i64 {
        self.now
    }
    pub fn entries(&self) -> &BTreeMap<Id, Objective> {
        &self.entries
    }
    pub fn get(&self, id: Id) -> Result<&Objective> {
        self.entries.get(&id).ok_or(Error::Unknown)
    }
    /// The durable completion record, still available after a lost report.
    pub fn receipt(&self, id: Id) -> Result<Option<&Receipt>> {
        Ok(match &self.get(id)?.status {
            Status::Completed(r) => Some(r),
            _ => None,
        })
    }
    fn active(&self) -> impl Iterator<Item = &Objective> {
        self.entries.values().filter(|o| o.status == Status::Active)
    }
    fn check(&self, d: &Definition) -> Result<()> {
        if d.holder == 0 || d.scope.0 == 0 || d.counters.is_empty() {
            return Err(Error::Invalid);
        }
        if d.counters.len() > MAX_COUNTERS {
            return Err(Error::Limit);
        }
        for c in &d.counters {
            if !self.kinds.contains_key(&c.kind) {
                return Err(Error::Unit);
            }
            if c.subject == Some(Id(0)) || !(1..=MAX_AMOUNT).contains(&c.target) {
                return Err(Error::Invalid);
            }
        }
        Ok(())
    }
    /// Opens at the current cut. IDs are never reusable.
    pub fn open(&mut self, id: Id, definition: Definition) -> Result<()> {
        if id.0 == 0 {
            return Err(Error::Invalid);
        }
        if self.entries.contains_key(&id) {
            return Err(Error::Conflict);
        }
        self.check(&definition)?;
        if definition.expires_us <= self.now {
            return Err(Error::Clock);
        }
        if self.entries.len() >= MAX_RETAINED || self.active().count() >= MAX_OPEN {
            return Err(Error::Limit);
        }
        self.entries.insert(
            id,
            Objective {
                opened_us: self.now,
                progress: vec![0; definition.counters.len()],
                status: Status::Active,
                definition,
            },
        );
        Ok(())
    }
    /// Holder only. Facts through the current cut have already been counted,
    /// so a completion at this instant wins over the cancellation.
    pub fn cancel(&mut self, actor: Actor, id: Id) -> Result<()> {
        let at_us = self.now;
        let o = self.entries.get_mut(&id).ok_or(Error::Unknown)?;
        if o.definition.holder != actor {
            return Err(Error::NotAllowed);
        }
        if o.status != Status::Active {
            return Err(Error::State);
        }
        o.status = Status::Cancelled { at_us };
        Ok(())
    }
    /// The next expiry, or `upper` when nothing expires sooner.
    pub fn next_boundary(&self, upper: i64) -> Result<i64> {
        if upper <= self.now {
            return Err(Error::Clock);
        }
        Ok(self
            .active()
            .map(|o| o.definition.expires_us)
            .fold(upper, i64::min))
    }
    /// Seal the interval `(now, through_us]` with every fact committed in it, in
    /// any order. Facts are applied by `(at_us, id)`. An error changes nothing.
    pub fn commit(&mut self, through_us: i64, facts: &[Fact]) -> Result<Report> {
        if through_us < self.now {
            return Err(Error::Clock);
        }
        if facts.len() > MAX_FACTS {
            return Err(Error::Limit);
        }
        let mut unique = BTreeMap::new();
        for f in facts {
            if f.id.0 == 0 || f.scope.0 == 0 || f.subject == Some(Id(0)) {
                return Err(Error::Invalid);
            }
            let kind = self.kinds.get(&f.kind).ok_or(Error::Unit)?;
            if !(1..=kind.max).contains(&f.amount) {
                return Err(Error::Invalid);
            }
            if f.at_us > through_us {
                return Err(Error::Clock);
            }
            if unique.insert(f.id, f).is_some_and(|old| old != f) {
                return Err(Error::Conflict);
            }
        }
        let mut report = Report::default();
        let mut fresh = Vec::with_capacity(unique.len());
        for (id, f) in unique {
            if f.at_us <= self.now {
                report.stale.push(id);
            } else {
                fresh.push(f);
            }
        }
        fresh.sort_unstable_by_key(|f| (f.at_us, f.id));
        // Everything fallible is above this line.
        for f in fresh {
            for (&id, o) in &mut self.entries {
                if !o.apply(f) {
                    continue;
                }
                self.awarded += 1;
                let receipt = Receipt {
                    serial: self.awarded,
                    objective: id,
                    holder: o.definition.holder,
                    scope: o.definition.scope,
                    fact: f.id,
                    at_us: f.at_us,
                };
                o.status = Status::Completed(receipt.clone());
                report.receipts.push(receipt);
            }
        }
        self.now = through_us;
        for (&id, o) in &mut self.entries {
            if o.status == Status::Active && o.definition.expires_us <= through_us {
                o.status = Status::Expired;
                report.expired.push(id);
            }
        }
        Ok(report)
    }
    /// Call after decoding saved state and before using it.
    pub fn validate(&self) -> Result<()> {
        if self.schema != SCHEMA {
            return Err(Error::Schema);
        }
        if self.kinds.len() > MAX_KINDS
            || self.entries.len() > MAX_RETAINED
            || self.active().count() > MAX_OPEN
        {
            return Err(Error::Limit);
        }
        for (&id, k) in &self.kinds {
            if id == 0
                || !(1..=48).contains(&k.symbol.len())
                || k.symbol.chars().any(char::is_control)
                || !(1..=MAX_AMOUNT).contains(&k.max)
            {
                return Err(Error::Unit);
            }
        }
        let mut receipts = vec![];
        for (&id, o) in &self.entries {
            let d = &o.definition;
            self.check(d)?;
            if id.0 == 0
                || o.opened_us > self.now
                || o.opened_us >= d.expires_us
                || o.progress.len() != d.counters.len()
                || o.progress
                    .iter()
                    .zip(&d.counters)
                    .any(|(&n, c)| n > c.target)
                || o.satisfied() != matches!(o.status, Status::Completed(_))
            {
                return Err(Error::State);
            }
            let sound = match &o.status {
                Status::Active => d.expires_us > self.now,
                Status::Expired => d.expires_us <= self.now,
                Status::Cancelled { at_us } => {
                    (o.opened_us..d.expires_us).contains(at_us) && *at_us <= self.now
                }
                Status::Completed(r) => {
                    receipts.push((r.serial, r.at_us, r.fact, id));
                    r.objective == id
                        && r.holder == d.holder
                        && r.scope == d.scope
                        && r.fact.0 != 0
                        && r.at_us > o.opened_us
                        && r.at_us < d.expires_us
                        && r.at_us <= self.now
                }
            };
            if !sound {
                return Err(Error::State);
            }
        }
        receipts.sort_unstable();
        if receipts.len() as u64 != self.awarded
            || receipts.iter().zip(1..).any(|(r, serial)| r.0 != serial)
            || receipts
                .windows(2)
                .any(|w| (w[0].1, w[0].2, w[0].3) >= (w[1].1, w[1].2, w[1].3))
        {
            return Err(Error::State);
        }
        Ok(())
    }
}
