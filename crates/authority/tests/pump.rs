//! Standalone control consumer. No orbital or SQL dependency.
use gravity_authority::*;
use serde::{Deserialize, Serialize};
#[derive(Clone, Serialize, Deserialize)]
struct Pump {
    level: u32,
    delivered: u64,
    epoch: u64,
}
impl Model for Pump {
    type Action = bool;
    type Control = u32;
    fn validate(&self, _: i64) -> Result<(), String> {
        if self.level > 100 {
            return Err("invalid setting".into());
        }
        Ok(())
    }
    fn permit(&self, actor: Actor, slot: Slot, _: &Op<bool>) -> Option<Permit> {
        (actor == 1 && slot == SLOT).then_some(Permit {
            epoch: self.epoch,
            config: 1,
            lease_required: true,
        })
    }
    fn arrive(&mut self, from: i64, out: &mut Emit) -> Result<(), String> {
        self.delivered += (out.at() - from) as u64 * self.level as u64;
        Ok(())
    }
    fn apply(
        &mut self,
        _: Call<bool>,
        rotate: &bool,
        _: &mut Emit,
    ) -> Result<&'static str, String> {
        if *rotate {
            self.epoch += 1;
            Ok("MOVED")
        } else {
            Err("injected failure".into())
        }
    }
    fn neutral(value: &u32) -> bool {
        *value == 0
    }
    fn control(&mut self, _: Slot, value: Option<&u32>, _: &mut Emit) -> Result<bool, String> {
        self.level = value.copied().unwrap_or(0);
        Ok(true)
    }
}
const SLOT: Slot = Slot {
    entity: 100,
    channel: 3,
};
const E: i64 = 9_007_199_254_740_993;
fn session() -> Session {
    Session {
        actor: 1,
        id: "a".into(),
    }
}
fn action(op: Op<bool>) -> Sealed<Pump> {
    Input::Command(Request {
        session: session(),
        issue: "lease".into(),
        rtt_us: 200_000,
        order: Order {
            id: "command".into(),
            slot: SLOT,
            epoch: 1,
            config: 1,
            lease: "lease".into(),
            expires_us: E + 1_000_000,
            op,
        },
    })
}
fn sample(seq: u64, value: u32, generation: u64, issued: i64) -> Sealed<Pump> {
    Input::Sample(Sample {
        session: session(),
        slot: SLOT,
        lease: "lease".into(),
        generation,
        sequence: seq,
        issued_us: issued,
        value,
    })
}
fn setup() -> Domain<Pump> {
    let d = Domain::new(
        E,
        60,
        Pump {
            level: 0,
            delivered: 0,
            epoch: 1,
        },
    )
    .unwrap();
    let (d, fx) = d.propose(&[action(Op::Claim)]).unwrap();
    assert_eq!(fx.receipts[0].earliest_us, d.now + 450_000);
    let d = d.propose(&[sample(1, 100, 1, d.now)]).unwrap().0;
    assert_eq!(d.model.level, 0);
    let d = d.propose(&[sample(2, 0, 1, d.now)]).unwrap().0;
    assert_eq!(d.leases[&SLOT].applied, 2);
    d.propose(&[sample(5, 10, 1, d.now), sample(4, 99, 1, d.now)])
        .unwrap()
        .0
}
#[test]
fn control_and_exact_watchdog_across_restore() {
    let d = setup();
    let bytes = bincode::serialize(&d).unwrap();
    let mut restored: Domain<Pump> = bincode::deserialize(&bytes).unwrap();
    let deadline = d.leases[&SLOT].deadline.unwrap();
    assert_eq!(d.model.level, 10);
    let mut all = vec![];
    while restored.now <= deadline {
        let (next, fx) = restored.propose(&[]).unwrap();
        all.extend(fx.events);
        restored = next;
    }
    assert_eq!(all.len(), 1);
    assert_eq!(all[0].at_us, deadline);
    assert_eq!(restored.model.level, 0);
    assert_eq!(restored.model.delivered, (deadline - d.now) as u64 * 10);
    let d = restored
        .propose(&[
            sample(6, 0, 1, restored.now),
            sample(7, 88, 2, restored.now),
        ])
        .unwrap()
        .0;
    assert_eq!(d.leases[&SLOT].applied, 5);
    let d = d.propose(&[sample(8, 0, 2, d.now)]).unwrap().0;
    assert_eq!(
        d.propose(&[sample(9, 88, 2, d.now)]).unwrap().0.model.level,
        88
    );
}
#[test]
fn failed_candidate_never_publishes_and_epoch_revokes() {
    let d = setup();
    let before = bincode::serialize(&d).unwrap();
    assert!(d.propose(&[action(Op::Invoke(false))]).is_err());
    assert_eq!(before, bincode::serialize(&d).unwrap());
    let (moved, fx) = d.propose(&[action(Op::Invoke(true))]).unwrap();
    assert_eq!(fx.events.last().unwrap().kind, "REVOKED");
    assert!(moved.leases.is_empty());
    assert_eq!(moved.model.level, 0);
    assert_eq!(
        moved.propose(&[action(Op::Claim)]).unwrap().1.receipts[0].outcome,
        "STALE_OWNER"
    );
}

#[test]
fn host_hold_is_exclusive_and_resumes_through_neutral() {
    let d = setup();
    let hold = Input::Hold {
        wall_us: 675_451,
        audience: vec![1, 7],
    };
    assert!(d.propose(&[hold.clone(), sample(6, 1, 1, d.now)]).is_err());
    assert!(
        d.propose(&[Input::Hold {
            wall_us: 1,
            audience: vec![1, 1]
        }])
        .is_err()
    );
    let (f, events) = d.propose(&[hold]).unwrap();
    assert_eq!(f.tick, d.tick + 1);
    assert_eq!(f.now, d.boundary(d.tick + 1).unwrap());
    assert_eq!(f.model.delivered, d.model.delivered);
    assert_eq!(f.model.level, 0);
    assert_eq!(
        events.events.iter().map(|e| e.actor).collect::<Vec<_>>(),
        [1, 7]
    );
    assert!(
        events.events.iter().all(|e| e.at_us == d.now
            && e.kind == "HOST_HOLD"
            && e.detail == 675451u64.to_le_bytes())
    );
    assert_eq!(f.leases[&SLOT].generation, 2);
    assert_eq!(f.leases[&SLOT].deadline, None);
    let f = f
        .propose(&[sample(6, 0, 1, f.now), sample(7, 9, 2, f.now)])
        .unwrap()
        .0;
    assert_eq!(f.model.level, 0);
    assert_eq!(f.leases[&SLOT].applied, 5);
    let f = f.propose(&[sample(8, 0, 2, f.now)]).unwrap().0;
    let f = f.propose(&[sample(9, 9, 2, f.now)]).unwrap().0;
    assert_eq!(f.model.level, 9);
}
