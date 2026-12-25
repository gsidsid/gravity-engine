use super::*;
use gravity_authority::{Call, Emit, Model, Op, Permit};
use gravity_runtime::Phase;
use std::result::Result as HostResult;

pub fn exchange_slot(actor: Actor) -> Slot {
    Slot {
        entity: u64::from(actor),
        channel: 1,
    }
}
impl EventKind {
    fn code(self) -> &'static str {
        match self {
            Self::OrderExpired => "ORDER_EXPIRED",
            Self::OfferExpired => "OFFER_EXPIRED",
            Self::Default => "CARRIER_DEFAULT",
            Self::Arrived => "ARRIVED",
            Self::ServiceComplete => "SERVICE_COMPLETE",
            Self::ClaimExpired => "CLAIM_EXPIRED",
            Self::SponsorExpired => "SPONSOR_EXPIRED",
        }
    }
}
impl Model for Market {
    type Action = Action;
    type Control = ();
    fn validate(&self, at: i64) -> HostResult<(), String> {
        if self.now() != at {
            return Err("exchange clock disagreement".into());
        }
        self.validate().map_err(|e| e.to_string())
    }
    fn permit(&self, actor: Actor, slot: Slot, op: &Op<Action>) -> Option<Permit> {
        (matches!(op, Op::Invoke(_))
            && self.state.profile.participants.contains_key(&actor)
            && slot == exchange_slot(actor))
        .then_some(Permit {
            epoch: 1,
            config: 1,
            lease_required: false,
        })
    }
    fn phase(action: &Action) -> Phase {
        match action {
            Action::CancelOrder { .. }
            | Action::CancelOffer { .. }
            | Action::Release { .. }
            | Action::StopService { .. }
            | Action::Forfeit { .. } => Phase::Cancel,
            _ => Phase::Start,
        }
    }
    fn next(&self, from: i64, limit: i64) -> HostResult<i64, String> {
        if from != self.now() {
            return Err("exchange start mismatch".into());
        }
        self.state.next_edge(limit).map_err(|e| e.to_string())
    }
    fn arrive(&mut self, _from: i64, out: &mut Emit) -> HostResult<(), String> {
        for e in self.advance(out.at()).map_err(|e| e.to_string())? {
            if e.at_us != out.at() {
                return Err("unsealed market event".into());
            }
            out.to(e.actor, e.reference.0, e.kind.code(), "", b"")?;
        }
        Ok(())
    }
    fn apply(
        &mut self,
        call: Call<Action>,
        action: &Action,
        out: &mut Emit,
    ) -> HostResult<&'static str, String> {
        let known = self
            .receipts
            .contains_key(&(call.actor, call.order.id.clone()));
        let outcome = match self.execute(call.actor, &call.order.id, action) {
            Err(Error::Corrupt) => return Err("exchange invariant failure".into()),
            Err(e) => return Ok(e.code()),
            Ok(_) if known => return Ok("APPLIED"),
            Ok(o) => o,
        };
        match action {
            Action::Accept { contract, .. } | Action::Forfeit { contract } => {
                let issuer = self.state.contracts[contract].issuer;
                let kind = if matches!(action, Action::Accept { .. }) {
                    "CARRIER_ACCEPTED"
                } else {
                    "CARRIER_DEFAULT"
                };
                out.to(issuer, contract.0, kind, "", b"")?;
            }
            _ => (),
        }
        // A maker sees a fill on their own order. No taker command key.
        let (subject, kind) = match outcome {
            Outcome::Order { order, fills, .. } => {
                for f in fills {
                    let actor = self.state.orders[&f.maker].actor;
                    out.to(actor, f.maker.0, "MAKER_FILL", "", &f.lots.to_le_bytes())?;
                }
                (order.0, "ORDER_ACCEPTED")
            }
            Outcome::Metered { .. } | Outcome::Decanted { .. } => {
                return Err("trusted telemetry on player channel".into());
            }
            Outcome::Refueling(s) => (s.id.0, "REFUELING"),
            Outcome::Contract(id) => (id.0, "OFFERED"),
            Outcome::Delivered(p) => {
                out.to(p.customer, p.contract.0, "RECEIVED", "", b"")?;
                (p.contract.0, "DELIVERED")
            }
            Outcome::Launched { voyage, .. } => (voyage.0, "DEPARTED"),
            Outcome::Salvage(Salvage::Reserved { claim, .. }) => (claim.0, "CLAIM_ACTIVE"),
            Outcome::Salvage(_) | Outcome::Applied => (call.order.slot.entity, "APPLIED"),
        };
        out.to(call.actor, subject, kind, &call.order.id, b"")?;
        Ok("APPLIED")
    }
    fn neutral(_: &()) -> bool {
        true
    }
    fn control(
        &mut self,
        _slot: Slot,
        value: Option<&()>,
        _out: &mut Emit,
    ) -> HostResult<bool, String> {
        Ok(value.is_none())
    }
}
