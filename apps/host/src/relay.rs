//! Public shared apparatus, in integer milliunits. Epochs and end edges are exact.
use crate::wire::{Command, RelayAction, RelayView, relay_action::Verb};
use anyhow::{Result, ensure};
use gravity_runtime::{Clock, Id, Phase};
use prost::Message;
use serde::{Deserialize, Serialize};
use std::collections::VecDeque;

pub const FEATURE: &str = "relay.v1";
pub const EPOCH: i64 = 9_007_199_254_740_993;
pub const HZ: u32 = 60;
pub const WINDOW_US: i64 = 500_000;
pub const CAP: i64 = 10_000_000;
// 2000 energy units per second. No rounding between ticks.
const RATE: i64 = 2;
const DURATION: i64 = 4_000_000;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
pub enum Policy {
    Shared,
    Protected,
}
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Ord, PartialOrd)]
pub enum Actor {
    Alpha,
    Beta,
    Observer,
}
impl Actor {
    pub fn name(self) -> &'static str {
        match self {
            Self::Alpha => "alpha",
            Self::Beta => "beta",
            Self::Observer => "observer",
        }
    }
}
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct Session {
    pub actor: Actor,
    pub id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct Order {
    pub id: String,
    pub owner_epoch: u64,
    pub lease: String,
    pub expires_us: i64,
    pub verb: i32,
}
impl Order {
    pub fn decode(command: Command) -> Result<Self> {
        ensure!(command.feature == FEATURE, "UNSUPPORTED_FEATURE");
        ensure!(
            (1..=64).contains(&command.id.len())
                && command
                    .id
                    .bytes()
                    .all(|c| c.is_ascii_alphanumeric() || c == b'-'),
            "BAD_ID"
        );
        ensure!(
            command.lease.len() <= 64 && command.expires_us > 0 && command.owner_epoch > 0,
            "BAD_GUARD"
        );
        let verb = RelayAction::decode(command.payload.as_slice())?.verb;
        ensure!(
            Verb::try_from(verb).is_ok_and(|v| v != Verb::Unknown),
            "UNKNOWN_ACTION"
        );
        Ok(Self {
            id: command.id,
            owner_epoch: command.owner_epoch,
            lease: command.lease,
            expires_us: command.expires_us,
            verb,
        })
    }
}
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct Reply {
    pub id: String,
    pub at_us: i64,
    pub outcome: String,
}
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub enum Input {
    Resume,
    Join(Session),
    Leave(Session),
    Act {
        session: Session,
        order: Order,
        new_lease: String,
    },
    Control {
        session: Session,
        lease: String,
        seq: u64,
        issued_us: i64,
        level: i32,
    },
}
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct Fact {
    pub id: Id,
    pub at_us: i64,
    pub phase: Phase,
    pub kind: String,
    pub cause: Option<String>,
}
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct Lease {
    pub session: Session,
    pub id: String,
    pub applied_seq: u64,
    pub armed: bool,
    pub level: i32,
    pub deadline: i64,
    pub accept_from: i64,
}
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct Relay {
    pub schema: u32,
    pub policy: Policy,
    pub seed: Id,
    pub tick: u64,
    pub at_us: i64,
    pub owner_epoch: u64,
    pub energy: i64,
    pub end_us: Option<i64>,
    pub cause: Option<String>,
    pub spent: i64,
    pub drained: i64,
    pub refilled: i64,
    pub lease: Option<Lease>,
    pub facts: VecDeque<Fact>,
}
impl Relay {
    pub fn new(seed: u64, policy: Policy) -> Self {
        Self {
            schema: 1,
            seed: Id(seed),
            policy,
            tick: 0,
            at_us: EPOCH,
            owner_epoch: 1,
            energy: CAP,
            end_us: None,
            cause: None,
            spent: 0,
            drained: 0,
            refilled: 0,
            lease: None,
            facts: VecDeque::new(),
        }
    }
    pub fn time(tick: u64) -> Result<i64> {
        Clock::new(EPOCH, HZ)
            .and_then(|clock| clock.boundary(tick))
            .map_err(anyhow::Error::msg)
    }
    pub fn valid(&self) -> Result<()> {
        ensure!(
            self.schema == 1 && self.at_us == Self::time(self.tick)?,
            "incompatible clock or schema"
        );
        ensure!(
            (0..=CAP).contains(&self.energy)
                && self.energy % RATE == 0
                && self.energy as i128 + self.spent as i128 + self.drained as i128
                    == CAP as i128 + self.refilled as i128,
            "energy conservation"
        );
        ensure!(
            self.end_us.is_none_or(|end| end > self.at_us
                && end - self.at_us <= DURATION
                && self.energy > 0)
                && self.cause.is_some() == self.end_us.is_some(),
            "invalid continuation"
        );
        ensure!(
            self.facts.len() <= 32 && self.facts.iter().all(|e| e.at_us <= self.at_us),
            "invalid history"
        );
        Ok(())
    }
    pub fn latest(&self) -> u64 {
        self.facts.back().map_or(0, |f| f.id.0)
    }
    fn fact(&mut self, phase: Phase, kind: &str, cause: Option<String>) {
        let id = Id(self.latest() + 1);
        if self.facts.len() == 32 {
            self.facts.pop_front();
        }
        self.facts.push_back(Fact {
            id,
            at_us: self.at_us,
            phase,
            kind: kind.into(),
            cause,
        });
    }
    fn stop(&mut self, kind: &str) {
        self.end_us = None;
        let cause = self.cause.take();
        let phase = if self
            .facts
            .back()
            .is_some_and(|f| f.at_us == self.at_us && f.phase == Phase::External)
        {
            Phase::Invalidate
        } else {
            Phase::Finish
        };
        self.fact(phase, kind, cause);
    }
    pub fn view(&self) -> RelayView {
        RelayView {
            units: (self.energy / 1000) as u32,
            capacity: (CAP / 1000) as u32,
            occupied: self.lease.is_some(),
            remaining_us: self.end_us.unwrap_or(self.at_us) - self.at_us,
            level: self.lease.as_ref().map_or(0, |l| l.level),
        }
    }
    fn arrive(&mut self) -> Result<()> {
        self.tick = self
            .tick
            .checked_add(1)
            .ok_or_else(|| anyhow::anyhow!("tick overflow"))?;
        let until = Self::time(self.tick)?;
        while self.at_us < until {
            let mut edge = until;
            if let Some(end) = self.end_us {
                edge = edge
                    .min(end)
                    .min(self.at_us.saturating_add(self.energy / RATE));
            }
            if let Some(l) = &self.lease
                && l.armed
            {
                edge = edge.min(l.deadline);
            }
            ensure!(edge > self.at_us, "non-advancing relay");
            if self.end_us.is_some() {
                let spent = (edge - self.at_us) * RATE;
                self.spent += spent;
                self.energy -= spent;
            }
            self.at_us = edge;
            if self.end_us == Some(edge) {
                self.stop("Completed");
            } else if self.energy == 0 && self.end_us.is_some() {
                self.stop("Interrupted");
            }
            if let Some(l) = &mut self.lease
                && l.armed
                && l.deadline == edge
            {
                l.armed = false;
                l.level = 0;
                l.accept_from = edge;
                self.fact(Phase::Cancel, "Safe output", None);
            }
        }
        Ok(())
    }
    fn apply(&mut self, session: &Session, order: &Order, new_lease: &str) -> &'static str {
        if session.actor == Actor::Observer {
            return "DENIED";
        }
        if order.owner_epoch != self.owner_epoch {
            return "STALE_OWNER";
        }
        if order.expires_us <= self.at_us {
            return "EXPIRED";
        }
        if order.expires_us - self.at_us > 5_000_000 {
            return "TOO_FAR";
        }
        let owns = self
            .lease
            .as_ref()
            .is_some_and(|l| l.session == *session && l.id == order.lease);
        let cause = Some(format!("{}:{}", session.actor.name(), order.id));
        match Verb::try_from(order.verb).ok() {
            Some(Verb::Claim) => {
                if self.lease.is_some() {
                    return "OCCUPIED";
                }
                self.lease = Some(Lease {
                    session: session.clone(),
                    id: new_lease.into(),
                    applied_seq: 0,
                    armed: false,
                    level: 0,
                    deadline: 0,
                    accept_from: self.at_us,
                });
                self.fact(Phase::Start, "Claimed", cause);
            }
            Some(Verb::Release) => {
                if !owns {
                    return "STALE_LEASE";
                }
                self.lease = None;
                self.fact(Phase::Cancel, "Released", cause);
            }
            Some(Verb::Run) => {
                if !owns {
                    return "STALE_LEASE";
                }
                if self.end_us.is_some() {
                    return "BUSY";
                }
                if self.energy < RATE * DURATION {
                    return "INSUFFICIENT_ENERGY";
                }
                let Some(end) = self.at_us.checked_add(DURATION) else {
                    return "TIME_LIMIT";
                };
                self.end_us = Some(end);
                self.cause = cause.clone();
                self.fact(Phase::Start, "Started", cause);
            }
            Some(Verb::Drain) => {
                if self.policy == Policy::Protected && !owns {
                    return "DENIED";
                }
                if self.energy < CAP / 2 {
                    return "INSUFFICIENT_ENERGY";
                }
                self.energy -= CAP / 2;
                self.drained += CAP / 2;
                self.fact(Phase::External, "Drained", cause);
                if self.energy == 0 && self.end_us.is_some() {
                    self.stop("Interrupted");
                }
            }
            Some(Verb::Refill) => {
                if self.end_us.is_some() {
                    return "BUSY";
                }
                self.refilled += CAP - self.energy;
                self.energy = CAP;
                self.fact(Phase::Settle, "Refilled", cause);
            }
            _ => return "UNKNOWN_ACTION",
        }
        "APPLIED"
    }
    // Bound inputs to guarantee every public fact generated in one batch is retained.
    pub fn advance(&self, inputs: &[Input]) -> Result<(Self, Vec<Reply>)> {
        ensure!(inputs.len() <= 12, "batch too large");
        let mut next = self.clone();
        let mut replies = Vec::new();
        next.arrive()?;
        // Preserve sealed order for equally ranked requests. Return receipts
        // in admission order, independently of resolution order.
        let mut work = inputs.iter().enumerate().collect::<Vec<_>>();
        work.sort_by_key(|(_, input)| match input {
            Input::Act { order, .. } => match Verb::try_from(order.verb).ok() {
                Some(Verb::Drain) => Phase::External,
                Some(Verb::Release) => Phase::Cancel,
                Some(Verb::Refill) => Phase::Settle,
                _ => Phase::Start,
            },
            Input::Control { .. } => Phase::Start,
            _ => Phase::Cancel,
        });
        for (index, input) in work {
            match input {
                Input::Resume => {
                    next.lease = None;
                    next.fact(Phase::Cancel, "Host resumed", None);
                }
                Input::Join(session) | Input::Leave(session) => {
                    if next.lease.as_ref().is_some_and(|l| {
                        l.session == *session
                            || (matches!(input, Input::Join(_)) && l.session.actor == session.actor)
                    }) {
                        next.lease = None;
                        next.fact(Phase::Cancel, "Released", None);
                    }
                }
                Input::Act {
                    session,
                    order,
                    new_lease,
                } => {
                    let revoked = inputs.iter().any(|input| match input {
                        Input::Leave(s) => s == session,
                        Input::Join(s) => s.actor == session.actor && s.id != session.id,
                        _ => false,
                    });
                    let outcome = if revoked && order.verb == Verb::Claim as i32 {
                        "STALE_LEASE"
                    } else {
                        next.apply(session, order, new_lease)
                    };
                    replies.push((
                        index,
                        Reply {
                            id: order.id.clone(),
                            at_us: next.at_us,
                            outcome: outcome.into(),
                        },
                    ));
                }
                Input::Control {
                    session,
                    lease,
                    seq,
                    issued_us,
                    level,
                } => {
                    if let Some(l) = &mut next.lease
                        && l.session == *session
                        && &l.id == lease
                        && *seq > l.applied_seq
                        && *issued_us >= l.accept_from
                        && *issued_us <= next.at_us
                        && next.at_us - *issued_us < WINDOW_US
                        && (-100..=100).contains(level)
                        && (l.armed || *level == 0)
                    {
                        l.applied_seq = *seq;
                        l.level = *level;
                        l.armed = true;
                        l.deadline = l.deadline.max(issued_us.saturating_add(WINDOW_US));
                    }
                }
            }
        }
        next.valid()?;
        replies.sort_by_key(|r| r.0);
        Ok((next, replies.into_iter().map(|(_, reply)| reply).collect()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn command(verb: Verb) -> Input {
        Input::Act {
            session: Session {
                actor: Actor::Alpha,
                id: "a".into(),
            },
            order: Order {
                id: verb.as_str_name().into(),
                owner_epoch: 1,
                lease: "x".into(),
                expires_us: EPOCH + 1_000_000,
                verb: verb as i32,
            },
            new_lease: "x".into(),
        }
    }
    #[test]
    fn simultaneous_loss_precedes_guard() {
        let relay = Relay::new(42, Policy::Shared);
        let (base, _) = relay.advance(&[command(Verb::Claim)]).unwrap();
        let (drained, receipts) = base
            .advance(&[command(Verb::Run), command(Verb::Drain)])
            .unwrap();
        assert_eq!(drained.energy, CAP / 2);
        assert_eq!(drained.end_us, None);
        assert_eq!(receipts[0].outcome, "INSUFFICIENT_ENERGY");
        assert_eq!(receipts[1].outcome, "APPLIED");
        let (other, _) = base
            .advance(&[command(Verb::Drain), command(Verb::Run)])
            .unwrap();
        assert_eq!(drained, other);
    }
    #[test]
    fn expiry_is_exclusive_and_side_effect_free() {
        let mut input = command(Verb::Claim);
        if let Input::Act { order, .. } = &mut input {
            order.expires_us = Relay::time(1).unwrap();
        }
        let (relay, receipts) = Relay::new(42, Policy::Shared).advance(&[input]).unwrap();
        assert_eq!(receipts[0].outcome, "EXPIRED");
        assert_eq!(relay.lease, None);
        assert_eq!(relay.latest(), 0);
    }
    #[test]
    fn same_boundary_control_release() {
        let mut claim = command(Verb::Claim);
        if let Input::Act { order, .. } = &mut claim {
            order.id = "first".into();
        }
        let (relay, _) = Relay::new(42, Policy::Shared).advance(&[claim]).unwrap();
        let (relay, replies) = relay
            .advance(&[command(Verb::Run), command(Verb::Release)])
            .unwrap();
        assert_eq!(replies[0].outcome, "STALE_LEASE");
        assert_eq!(relay.end_us, None);
        assert_eq!(relay.lease, None);
    }
}
