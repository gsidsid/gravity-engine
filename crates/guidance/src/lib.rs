//! A planner receives only the same permitted observation as a typed client.
//! No domain, store, session grants or mutation hooks enter a planner job.
use gravity_forecast::Source;
use gravity_runtime::Id;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

pub mod director;
#[cfg(feature = "exploration")]
#[path = "../../../examples/exploration/consumer.rs"]
pub mod exploration;
#[cfg(feature = "fleet")]
pub mod fleet;
#[cfg(feature = "fleet")]
pub mod transfers;

/// One authorized observation cut, including a digest of its visible contents
/// so two revisions with changed sensory data cannot alias one another.
#[derive(Clone, Debug, Eq, PartialEq, Serialize, Deserialize)]
pub struct Cut {
    pub source: Source,
    pub digest: [u8; 32],
}
impl Cut {
    pub fn new(source: Source, visible: &impl Serialize) -> Result<Self, String> {
        if source.at_us >= source.valid_until_us
            || [&source.scope, &source.rules, &source.content]
                .iter()
                .any(|s| s.is_empty() || s.len() > 256 || s.chars().any(char::is_control))
            || bincode::serialized_size(visible).map_err(|e| e.to_string())? > 1_048_576
        {
            return Err("invalid observation cut".into());
        }
        let bytes = bincode::serialize(visible).map_err(|e| e.to_string())?;
        Ok(Self {
            source,
            digest: Sha256::digest(bytes).into(),
        })
    }
}
#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize, Deserialize)]
pub enum Trigger {
    Once { at_us: i64 },
    Periodic { next_us: i64, period_us: i64 },
    Event { after: Id },
    Done,
}
#[derive(Clone, Debug, Eq, PartialEq, Serialize, Deserialize)]
pub struct Job {
    pub id: Id,
    pub cut: Cut,
    #[serde(with = "gravity_runtime::instant")]
    pub decision_us: i64,
    pub allowance: u32,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub enum Outcome<T> {
    Ready(T),
    Hold,
    Exhausted,
    Rejected(String),
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Decision<T> {
    pub job: Job,
    pub work: u32,
    pub outcome: Outcome<T>,
}

/// Compiled policy code charges deterministic units before doing work. If an
/// operation overruns, the entire proposal becomes a hold, including any partial
/// solution an optimizer may have found. No wall clock influences replay.
pub struct Work {
    left: u32,
    exhausted: bool,
}
impl Work {
    pub fn remaining(&self) -> u32 {
        self.left
    }
    pub fn charge(&mut self, cost: u32) -> Result<(), String> {
        if self.exhausted || cost > self.left {
            self.exhausted = true;
            return Err("planner budget".into());
        }
        self.left -= cost;
        Ok(())
    }
}
impl Job {
    pub fn evaluate<T>(
        &self,
        planner: impl FnOnce(&mut Work) -> Result<Option<T>, String>,
    ) -> Decision<T> {
        let mut work = Work {
            left: self.allowance,
            exhausted: false,
        };
        let result = planner(&mut work);
        let outcome = if work.exhausted {
            Outcome::Exhausted
        } else {
            match result {
                Ok(Some(intent)) => Outcome::Ready(intent),
                Ok(None) => Outcome::Hold,
                Err(e) => Outcome::Rejected(e.chars().take(256).collect()),
            }
        };
        Decision {
            job: self.clone(),
            work: self.allowance - work.left,
            outcome,
        }
    }
}

/// Compact checkpointable trigger state, driven by the caller's existing
/// scheduler. Newer jobs supersede old results without changing the world.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Controller {
    trigger: Trigger,
    sequence: u64,
    last_decision_us: Option<i64>,
    pending: Option<Job>,
}
impl Controller {
    pub fn new(trigger: Trigger) -> Result<Self, String> {
        if matches!(trigger,Trigger::Periodic{period_us,..} if period_us<=0) {
            return Err("invalid decision cadence".into());
        }
        Ok(Self {
            trigger,
            sequence: 0,
            last_decision_us: None,
            pending: None,
        })
    }
    pub fn trigger(&self) -> Trigger {
        self.trigger
    }
    pub fn pending(&self) -> Option<&Job> {
        self.pending.as_ref()
    }
    pub fn issue(
        &mut self,
        cut: Cut,
        decision_us: i64,
        event: Option<Id>,
        allowance: u32,
    ) -> Result<Option<Job>, String> {
        if !(cut.source.at_us..cut.source.valid_until_us).contains(&decision_us)
            || self.last_decision_us.is_some_and(|t| t > decision_us)
            || allowance > 2_000_000
        {
            return Err("invalid decision window or allowance".into());
        }
        let next = match (self.trigger, event) {
            (Trigger::Once { at_us }, None) if decision_us == at_us => Trigger::Done,
            (Trigger::Periodic { next_us, period_us }, None) if decision_us == next_us => {
                Trigger::Periodic {
                    next_us: next_us
                        .checked_add(period_us)
                        .ok_or("decision time overflow")?,
                    period_us,
                }
            }
            (Trigger::Event { after }, Some(id)) if id > after => Trigger::Event { after: id },
            (Trigger::Once { at_us } | Trigger::Periodic { next_us: at_us, .. }, _)
                if decision_us > at_us =>
            {
                return Err("missed decision boundary".into());
            }
            _ => return Ok(None),
        };
        let sequence = self
            .sequence
            .checked_add(1)
            .ok_or("job sequence exhausted")?;
        let job = Job {
            id: Id(sequence),
            cut,
            decision_us,
            allowance,
        };
        self.pending = Some(job.clone());
        self.sequence = sequence;
        self.last_decision_us = Some(decision_us);
        self.trigger = next;
        Ok(Some(job))
    }
    /// Called at the decision boundary with a freshly authorized observation.
    /// Only an exact match consumes the pending result. The returned proposal
    /// still has to pass normal command validation, ownership and physical checks.
    pub fn accept<T>(
        &mut self,
        decision: Decision<T>,
        current: &Cut,
        now: i64,
    ) -> Option<Outcome<T>> {
        let job = &decision.job;
        if self.pending.as_ref() != Some(job)
            || &job.cut != current
            || now != job.decision_us
            || now >= current.source.valid_until_us
            || decision.work > job.allowance
        {
            return None;
        }
        self.pending = None;
        Some(decision.outcome)
    }
}
