//! A metronome-free counter that integrates a rent rate, for testing
//! without a physics, network, database, graphics or game runtime.
use gravity_authority::*;
use gravity_experiment::*;
use gravity_runtime::Id;
use serde::{Deserialize, Serialize};
#[derive(Clone, Serialize, Deserialize)]
struct Meter {
    rate: u8,
    used: i64,
}
impl Model for Meter {
    type Action = u8;
    type Control = ();
    fn validate(&self, _: i64) -> Result<(), String> {
        if self.rate > 10 {
            Err("bad rate".into())
        } else {
            Ok(())
        }
    }
    fn permit(&self, _: Actor, _: Slot, _: &Op<u8>) -> Option<Permit> {
        Some(Permit {
            epoch: 1,
            config: 1,
            lease_required: false,
        })
    }
    fn arrive(&mut self, start: i64, out: &mut Emit) -> Result<(), String> {
        self.used += (out.at() - start) * i64::from(self.rate);
        Ok(())
    }
    fn apply(&mut self, _: Call<u8>, value: &u8, _: &mut Emit) -> Result<&'static str, String> {
        self.rate = *value;
        Ok("SET")
    }
    fn control(&mut self, _: Slot, _: Option<&()>, _: &mut Emit) -> Result<bool, String> {
        Ok(true)
    }
    fn neutral(_: &()) -> bool {
        true
    }
}
const E: i64 = 9_007_199_254_740_999;
fn root(rate: u8) -> Branch<Meter> {
    let d = Domain::new(E, 1000, Meter { rate, used: 0 }).unwrap();
    Branch::genesis(
        Signature {
            profile: "meter".into(),
            rules: "meter.1".into(),
            content: "home.1".into(),
            seed: Id(17),
        },
        d,
    )
    .unwrap()
}
fn input(rate: u8) -> Sealed<Meter> {
    Input::Command(Request {
        session: Session {
            actor: 2,
            id: "editor".into(),
        },
        order: Order {
            id: "raise".into(),
            op: Op::Invoke(rate),
            slot: Slot {
                entity: 3,
                channel: 4,
            },
            epoch: 1,
            config: 1,
            expires_us: E + 100_000,
            lease: String::new(),
        },
        rtt_us: 0,
        issue: String::new(),
    })
}
#[test]
fn prefix_divergence_paced_identity_and_cut_validation() {
    let save = [4].into();
    let plan = |value| Script::<Meter>::from([(5, vec![input(value)])]);
    let run = |b: &mut Branch<Meter>, value, driver| {
        b.run(
            &plan(value),
            Options {
                through: 12,
                driver,
                budget: Budget::default(),
                save: &save,
            },
            || false,
            |_| Ok(false),
        )
        .unwrap()
    };
    let mut a = root(1);
    let mut b = a.fork().unwrap();
    let first = run(&mut a, 3, Driver::Virtual);
    let second = run(&mut b, 3, Driver::Paced);
    assert_eq!(first.trace, second.trace);
    assert_eq!(a.state().model.used, 26_000);
    let cut = &first.checkpoints[&4];
    let mut c = b.restore(cut).unwrap();
    let variant = run(&mut c, 4, Driver::Virtual);
    assert_eq!(c.state().model.used, 33_000);
    let diff = compare(&first.trace[4..], &variant.trace).unwrap();
    assert_eq!((diff.tick, diff.reason), (5, Reason::Input));
    assert_eq!(common_through::<Meter>(&plan(3), &plan(4), 12).unwrap(), 4);
    assert!(root(2).restore(cut).is_err());
    let mut bytes = cut.as_bytes().to_vec();
    bytes[9] ^= 1;
    assert!(Cut::from_bytes(&bytes, cut.fingerprint()).is_err());
    assert!(a.step(&[input(3)]).is_err());
    let mut c = b.restore(cut).unwrap();
    assert!(c.step(&[input(15)]).is_err());
    assert_eq!(c.proof(), first.trace[3]);
    c.step(&[input(3)]).unwrap();
    assert_eq!(c.proof(), first.trace[4]);
}
#[test]
fn budgets_and_condition_stop_are_exact() {
    for reason in [Stop::Predicate, Stop::Steps, Stop::Cancelled, Stop::Trace] {
        let budget = Budget {
            steps: if reason == Stop::Steps { 4 } else { 8 },
            trace_bytes: if reason == Stop::Trace { 0 } else { 10000 },
            ..Budget::default()
        };
        let mut b = root(2);
        let run = b
            .run(
                &Default::default(),
                Options {
                    through: 20,
                    driver: Driver::Virtual,
                    budget,
                    save: &Default::default(),
                },
                || reason == Stop::Cancelled,
                |frame| Ok(frame.state.model.used == 10_000),
            )
            .unwrap();
        assert_eq!(run.reason, reason);
        assert_eq!(
            b.state().tick,
            match reason {
                Stop::Predicate => 5,
                Stop::Steps => 4,
                _ => 0,
            }
        );
    }
}
