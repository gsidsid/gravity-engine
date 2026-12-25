use gravity_forecast::Source;
use gravity_guidance::{
    Controller, Cut, Decision, Job, Outcome,
    director::{
        Action, Candidate, Director, Limits, MAX_CANDIDATES, Notice, Phase, Plan, Proposal, Reason,
        Rules, Settled, State, Ticket, Trigger, View,
    },
};
use gravity_runtime::Id;
use std::collections::{BTreeMap, BTreeSet};

const EPOCH: i64 = 9_007_199_254_740_993;
const SCOPE: &str = "watch";

fn rules(regions: &[(u64, u16, i64)]) -> Rules {
    Rules {
        regions: regions
            .iter()
            .map(|&(id, capacity, cooldown_us)| {
                (
                    Id(id),
                    Limits {
                        capacity,
                        cooldown_us,
                    },
                )
            })
            .collect(),
        confirm_us: 10,
        memory_us: 1_000,
    }
}
fn candidate(trigger: u64, region: u64, claims: &[u64]) -> Candidate {
    Candidate {
        rank: 5,
        trigger: Trigger {
            at_us: EPOCH,
            id: Id(trigger),
        },
        region: Id(region),
        action: Action::Dispatch {
            origin: Id(900),
            travel_us: 40,
        },
        brief: Id(7),
        claims: claims.iter().copied().map(Id).collect(),
    }
}
fn view(regions: &[u64], candidates: impl IntoIterator<Item = Candidate>) -> View {
    View {
        regions: regions.iter().copied().map(Id).collect(),
        candidates: candidates.into_iter().collect(),
    }
}
fn job(at_us: i64, view: &View, allowance: u32) -> Job {
    let source = Source {
        scope: SCOPE.into(),
        generation: Id(1),
        subject: Id(2),
        owner_epoch: Id(1),
        config: Id(1),
        revision: Id(1),
        rules: "encounter.1".into(),
        content: "fixture.1".into(),
        at_us,
        valid_until_us: at_us + 50,
    };
    Job {
        id: Id(1),
        cut: Cut::new(source, view).unwrap(),
        decision_us: at_us,
        allowance,
    }
}
fn decide(d: &Director, v: &View) -> Decision<Plan> {
    d.plan(&job(d.now_us(), v, 2_560), v)
}
fn ready(decision: Decision<Plan>) -> Plan {
    match decision.outcome {
        Outcome::Ready(plan) => plan,
        other => panic!("expected a plan, got {other:?}"),
    }
}
/// Plan and reserve at the current instant.
fn step(d: &mut Director, v: &View) -> Plan {
    let plan = ready(decide(d, v));
    d.reserve(&plan).unwrap();
    plan
}
fn triggers(plan: &Plan) -> Vec<u64> {
    plan.proposals
        .iter()
        .map(|p| p.candidate.trigger.id.0)
        .collect()
}
fn reasons(plan: &Plan) -> Vec<(u64, Reason)> {
    plan.held
        .iter()
        .map(|h| (h.candidate.trigger.id.0, h.reason))
        .collect()
}
fn accept(p: &Proposal) -> Notice {
    Notice::Accept {
        arrive_us: p.arrive_us,
    }
}
fn reopen(d: &Director) -> Director {
    let json = serde_json::to_string(d.state()).unwrap();
    let bytes = bincode::serialize(d.state()).unwrap();
    let state: State = serde_json::from_str(&json).unwrap();
    assert_eq!(state, bincode::deserialize::<State>(&bytes).unwrap());
    let restored = Director::restore(SCOPE, &rules_of(&json), state).unwrap();
    assert_eq!(&restored, d);
    restored
}
fn rules_of(json: &str) -> Rules {
    let value: serde_json::Value = serde_json::from_str(json).unwrap();
    serde_json::from_value(value["rules"].clone()).unwrap()
}

#[test]
fn unseen_region_stays_private() {
    // Same visible region, different hidden rules and history.
    let quiet = Director::new(SCOPE, rules(&[(1, 2, 0)]), EPOCH).unwrap();
    let mut busy = Director::new(SCOPE, rules(&[(1, 2, 0), (2, 3, 500)]), EPOCH).unwrap();
    let hidden = step(&mut busy, &view(&[2], [candidate(50, 2, &[800])]));
    busy.settle(hidden.proposals[0].ticket, accept(&hidden.proposals[0]))
        .unwrap();

    // Region 2 is hidden and region 3 does not exist. Neither can be told apart.
    let seen = view(
        &[1],
        [
            candidate(10, 1, &[]),
            candidate(11, 2, &[]),
            candidate(12, 3, &[]),
        ],
    );
    let decision = decide(&quiet, &seen);
    assert_eq!(decision, decide(&busy, &seen));
    let plan = ready(decision);
    assert_eq!(triggers(&plan), [10]);
    assert_eq!(plan.proposals[0].ticket.serial, Id(1), "no global sequence");
    assert_eq!(
        reasons(&plan),
        [(11, Reason::Unavailable), (12, Reason::Unavailable)]
    );
    // The projection omits both, even when the observer names them.
    let visible = BTreeSet::from([Id(1), Id(3)]);
    assert_eq!(busy.open(&visible).count(), 0);
    assert_eq!(busy.open(&BTreeSet::from([Id(2)])).count(), 1);

    // A cut from another observer cannot be planned against this history.
    let mut foreign = job(EPOCH, &seen, 100);
    foreign.cut.source.scope = "other".into();
    assert!(matches!(
        busy.plan(&foreign, &seen).outcome,
        Outcome::Rejected(_)
    ));
    // Contents that differ from the authorized cut are refused as well.
    let wider = view(&[1, 2], seen.candidates.clone());
    assert!(matches!(
        busy.plan(&job(EPOCH, &seen, 100), &wider).outcome,
        Outcome::Rejected(_)
    ));
}

#[test]
fn simultaneous_candidates_have_stable_order() {
    let d = Director::new(SCOPE, rules(&[(1, 8, 0), (2, 8, 0)]), EPOCH + 5).unwrap();
    let mut urgent = candidate(40, 2, &[70]);
    urgent.rank = 1;
    let mut older = candidate(30, 1, &[71]);
    older.trigger.at_us = EPOCH - 1;
    let all = [
        candidate(20, 1, &[70]),
        candidate(21, 2, &[71]),
        candidate(22, 1, &[72, 73]),
        candidate(23, 2, &[73]),
        older,
        urgent,
    ];
    let expected = decide(&d, &view(&[1, 2], all.clone()));
    for turn in 0..all.len() {
        let mut order = all.to_vec();
        order.rotate_left(turn);
        assert_eq!(decide(&d, &view(&[1, 2], order.clone())), expected);
        order.reverse();
        assert_eq!(decide(&d, &view(&[1, 2], order)), expected);
    }
    let plan = ready(expected);
    // Rank, then age, then ID. A claim goes to the first in that order.
    assert_eq!(triggers(&plan), [40, 30, 22]);
    assert_eq!(
        reasons(&plan),
        [
            (20, Reason::Claimed),
            (21, Reason::Claimed),
            (23, Reason::Claimed)
        ]
    );
}

#[test]
fn declined_and_unanswered_proposals_release_everything() {
    for silent in [false, true] {
        let mut d = Director::new(SCOPE, rules(&[(1, 1, 200), (2, 1, 0)]), EPOCH).unwrap();
        let first = step(&mut d, &view(&[1], [candidate(10, 1, &[70])]));
        let ticket = first.proposals[0].ticket;
        // Slot, cooldown, claim and trigger are all held while undecided.
        let rival = view(
            &[1, 2],
            [
                candidate(10, 2, &[]),
                candidate(11, 1, &[]),
                candidate(12, 2, &[70]),
            ],
        );
        assert_eq!(
            reasons(&ready(decide(&d, &rival))),
            [
                (10, Reason::Duplicate),
                (11, Reason::Capacity),
                (12, Reason::Claimed)
            ]
        );
        if silent {
            assert!(d.advance(EPOCH + 9).unwrap().is_empty());
            assert_eq!(d.next_boundary(), Some(EPOCH + 10));
            assert_eq!(d.advance(EPOCH + 10).unwrap(), [ticket]);
            // The host's late acceptance has no effect and tells it not to act.
            let before = d.clone();
            let late = d.settle(ticket, accept(&first.proposals[0]));
            assert_eq!(late, Ok(Settled::Unchanged));
            assert_eq!(d, before);
        } else {
            assert_eq!(d.settle(ticket, Notice::Decline), Ok(Settled::Applied));
            assert_eq!(d.settle(ticket, Notice::Decline), Ok(Settled::Unchanged));
        }
        let again = step(&mut d, &view(&[1], [candidate(10, 1, &[70])]));
        assert_eq!(triggers(&again), [10]);
        assert_eq!(again.proposals[0].ticket.serial, Id(2));
        reopen(&d);
    }
}

#[test]
fn duplicate_inputs_cannot_dispatch_twice() {
    let mut d = Director::new(SCOPE, rules(&[(1, 4, 0), (2, 4, 0)]), EPOCH).unwrap();
    let v = view(&[1, 2], [candidate(10, 1, &[]), candidate(10, 2, &[])]);
    let plan = ready(decide(&d, &v));
    assert_eq!(triggers(&plan), [10]);
    assert_eq!(reasons(&plan), [(10, Reason::Duplicate)]);
    d.reserve(&plan).unwrap();
    let held = d.clone();
    assert!(d.reserve(&plan).is_err(), "same plan twice");
    assert_eq!(d, held);

    let p = &plan.proposals[0];
    assert_eq!(d.settle(p.ticket, accept(p)), Ok(Settled::Applied));
    let accepted = d.clone();
    assert_eq!(d.settle(p.ticket, accept(p)), Ok(Settled::Unchanged));
    let changed = Notice::Accept {
        arrive_us: p.arrive_us + 1,
    };
    assert!(d.settle(p.ticket, changed).is_err());
    assert!(d.settle(p.ticket, Notice::Decline).is_err());
    assert_eq!(d, accepted);

    // The trigger stays spent after closing, whatever the resubmission claims.
    d.settle(p.ticket, Notice::Close).unwrap();
    assert_eq!(d.settle(p.ticket, Notice::Close), Ok(Settled::Unchanged));
    let mut moved = candidate(10, 2, &[]);
    moved.trigger.at_us -= 1;
    for at in [EPOCH, EPOCH + 999, EPOCH + 1_000, EPOCH + 5_000] {
        d.advance(at).unwrap();
        let late = ready(decide(&d, &view(&[1, 2], [candidate(10, 1, &[])])));
        assert!(late.proposals.is_empty(), "at {}", at - EPOCH);
        let late = ready(decide(&d, &view(&[1, 2], [moved.clone()])));
        assert!(late.proposals.is_empty(), "at {}", at - EPOCH);
    }
}

#[test]
fn a_superseded_plan_reserves_nothing() {
    let mut d = Director::new(SCOPE, rules(&[(1, 2, 0), (2, 1, 0)]), EPOCH).unwrap();
    let stale = ready(decide(
        &d,
        &view(&[1, 2], [candidate(10, 1, &[]), candidate(11, 2, &[])]),
    ));
    step(&mut d, &view(&[2], [candidate(12, 2, &[])]));
    let before = d.clone();
    assert!(d.reserve(&stale).is_err(), "region 2 filled in between");
    assert_eq!(d, before, "region 1 must not be half reserved");
    // The controller already drops results for a job it has replaced.
    let v = view(&[1], [candidate(13, 1, &[])]);
    let mut c = Controller::new(gravity_guidance::Trigger::Event { after: Id(0) }).unwrap();
    let cut = job(EPOCH, &v, 9).cut;
    let old = c
        .issue(cut.clone(), EPOCH, Some(Id(1)), 9)
        .unwrap()
        .unwrap();
    let new = c
        .issue(cut.clone(), EPOCH, Some(Id(2)), 9)
        .unwrap()
        .unwrap();
    assert_eq!(c.accept(d.plan(&old, &v), &cut, EPOCH), None);
    let Some(Outcome::Ready(plan)) = c.accept(d.plan(&new, &v), &cut, EPOCH) else {
        panic!("current job")
    };
    d.reserve(&plan).unwrap();
}

#[test]
fn delayed_arrival_keeps_its_slot_until_closed() {
    let mut d = Director::new(SCOPE, rules(&[(1, 1, 0)]), EPOCH).unwrap();
    let p = step(&mut d, &view(&[1], [candidate(10, 1, &[70])])).proposals[0].clone();
    assert!(d.settle(p.ticket, Notice::Arrive).is_err());
    d.settle(p.ticket, accept(&p)).unwrap();
    assert_eq!(d.next_boundary(), Some(EPOCH + 40));
    // Transit outlives the 50 us observation window that caused it.
    let later = Notice::Delay {
        arrive_us: EPOCH + 90,
    };
    assert_eq!(d.settle(p.ticket, later), Ok(Settled::Applied));
    assert_eq!(d.settle(p.ticket, later), Ok(Settled::Unchanged));
    let superseded = Notice::Delay {
        arrive_us: EPOCH + 60,
    };
    assert_eq!(d.settle(p.ticket, superseded), Ok(Settled::Unchanged));
    d.advance(EPOCH + 89).unwrap();
    assert!(d.settle(p.ticket, Notice::Arrive).is_err());
    let mut d = reopen(&d);
    let next = |d: &Director| {
        let mut c = candidate(11, 1, &[70]);
        c.trigger.at_us = d.now_us();
        ready(decide(d, &view(&[1], [c])))
    };
    assert_eq!(reasons(&next(&d)), [(11, Reason::Claimed)]);
    d.advance(EPOCH + 90).unwrap();
    assert_eq!(d.settle(p.ticket, Notice::Arrive), Ok(Settled::Applied));
    assert_eq!(d.settle(p.ticket, Notice::Arrive), Ok(Settled::Unchanged));
    assert_eq!(d.settle(p.ticket, later), Ok(Settled::Unchanged));
    let phase = d.open(&BTreeSet::from([Id(1)])).next().unwrap().phase;
    assert_eq!(
        phase,
        Phase::Present {
            quoted_us: EPOCH + 40,
            arrived_us: EPOCH + 90
        }
    );
    let mut d = reopen(&d);
    assert!(next(&d).proposals.is_empty());
    d.settle(p.ticket, Notice::Close).unwrap();
    assert_eq!(triggers(&next(&d)), [11]);
}

#[test]
fn work_is_capped_on_a_stable_prefix() {
    let mut d = Director::new(SCOPE, rules(&[(1, 64, 0)]), EPOCH).unwrap();
    let v = view(&[1], (0..10).map(|i| candidate(10 + i, 1, &[100 + i])));
    assert_eq!(v.cost(), 30);
    let full = d.plan(&job(EPOCH, &v, 30), &v);
    assert_eq!(full.work, 30);
    let full = ready(full);
    assert_eq!((full.proposals.len(), full.deferred), (10, 0));
    // The scan is all or nothing. After it, whole candidates are covered.
    let starved = d.plan(&job(EPOCH, &v, 9), &v);
    assert_eq!((starved.work, starved.outcome), (0, Outcome::Exhausted));
    for allowance in 10..30 {
        let part = d.plan(&job(EPOCH, &v, allowance), &v);
        assert!(part.work <= allowance);
        let part = ready(part);
        let n = (allowance as usize - 10) / 2;
        assert_eq!(part.proposals, full.proposals[..n]);
        assert_eq!(part.deferred as usize, 10 - n);
    }
    // Deferred work proceeds on the next decision.
    let part = ready(d.plan(&job(EPOCH, &v, 16), &v));
    d.reserve(&part).unwrap();
    let rest = step(&mut d, &v);
    assert_eq!(triggers(&rest), (13..20).collect::<Vec<_>>());

    let crowd = view(
        &[1],
        (0..=MAX_CANDIDATES as u64).map(|i| candidate(i, 1, &[])),
    );
    assert!(matches!(decide(&d, &crowd).outcome, Outcome::Rejected(_)));
}

#[test]
fn restoring_mid_cooldown_reproduces_the_sequence() {
    // One new trigger every 7 us against capacity 2 and a 25 us cooldown.
    let run = |save_every: Option<i64>| {
        let mut d = Director::new(SCOPE, rules(&[(1, 2, 25), (2, 1, 0)]), EPOCH).unwrap();
        let mut log = vec![];
        for t in 0..400 {
            let now = EPOCH + t;
            d.advance(now).unwrap();
            let due: Vec<_> = d
                .open(&BTreeSet::from([Id(1), Id(2)]))
                .map(|e| (e.proposal.ticket, e.phase))
                .collect();
            for (ticket, phase) in due {
                match phase {
                    Phase::Transit { arrive_us, .. } if arrive_us <= now => {
                        d.settle(ticket, Notice::Arrive).unwrap();
                    }
                    Phase::Present { arrived_us, .. } if arrived_us + 15 <= now => {
                        d.settle(ticket, Notice::Close).unwrap();
                    }
                    _ => {}
                }
            }
            if save_every.is_some_and(|n| t % n == 0) {
                d = reopen(&d);
            }
            let v = view(
                &[1, 2],
                (0..=t / 7).map(|i| {
                    let mut c = candidate(100 + i as u64, 1 + (i % 3 == 0) as u64, &[]);
                    c.trigger.at_us += i * 7;
                    c
                }),
            );
            let plan = step(&mut d, &v);
            for p in &plan.proposals {
                d.settle(p.ticket, accept(p)).unwrap();
            }
            log.push(plan);
        }
        (log, d)
    };
    let (log, end) = run(None);
    for every in [1, 3, 13] {
        assert_eq!(run(Some(every)), (log.clone(), end.clone()));
    }
    let issued: Vec<_> = log
        .iter()
        .flat_map(|p| &p.proposals)
        .filter(|p| p.ticket.region == Id(1))
        .map(|p| p.issued_us)
        .collect();
    assert!(issued.len() > 5);
    assert!(issued.windows(2).all(|w| w[1] - w[0] >= 25));
    assert!(
        log.iter()
            .flat_map(|p| &p.held)
            .any(|h| h.reason == Reason::Cooling)
    );

    // Exact boundary, restored between acceptance and expiry.
    let mut d = Director::new(SCOPE, rules(&[(1, 2, 25)]), EPOCH).unwrap();
    let p = step(&mut d, &view(&[1], [candidate(1, 1, &[])])).proposals[0].clone();
    d.settle(p.ticket, accept(&p)).unwrap();
    d.advance(EPOCH + 24).unwrap();
    let mut d = reopen(&d);
    assert_eq!(d.next_boundary(), Some(EPOCH + 25));
    let v = view(&[1], [candidate(2, 1, &[])]);
    assert_eq!(reasons(&ready(decide(&d, &v))), [(2, Reason::Cooling)]);
    d.advance(EPOCH + 25).unwrap();
    assert_eq!(triggers(&ready(decide(&d, &v))), [2]);
}

#[test]
fn closing_after_trigger_memory_ends_can_be_restored() {
    let mut r = rules(&[(1, 1, 0)]);
    r.memory_us = 100;
    for age in [99, 100, 101] {
        let mut d = Director::new(SCOPE, r.clone(), EPOCH).unwrap();
        let v = view(&[1], [candidate(10, 1, &[])]);
        let p = step(&mut d, &v).proposals[0].clone();
        d.settle(p.ticket, accept(&p)).unwrap();
        d.advance(EPOCH + age).unwrap();
        d.settle(p.ticket, Notice::Arrive).unwrap();
        let mut d = reopen(&d);
        d.settle(p.ticket, Notice::Close).unwrap();
        // Saved before time moves again. The trigger is still ineligible.
        let d = reopen(&d);
        let reason = if age < 100 {
            Reason::Duplicate
        } else {
            Reason::Stale
        };
        assert_eq!(reasons(&ready(decide(&d, &v))), [(10, reason)]);
    }
}

#[test]
fn full_trigger_memory_reports_when_it_frees() {
    let mut d = Director::new(SCOPE, rules(&[1, 2, 3, 4].map(|id| (id, 64, 0))), EPOCH).unwrap();
    for batch in 0..16 {
        assert_eq!(d.next_boundary(), None);
        let v = view(
            &[1, 2, 3, 4],
            (0..256).map(|i| candidate(batch * 256 + i, 1 + i % 4, &[])),
        );
        for p in step(&mut d, &v).proposals {
            d.settle(p.ticket, accept(&p)).unwrap();
            d.settle(p.ticket, Notice::Close).unwrap();
        }
    }
    let mut late = candidate(9_999, 1, &[]);
    d.advance(EPOCH + 999).unwrap();
    late.trigger.at_us = EPOCH + 999;
    let v = view(&[1], [late]);
    assert_eq!(reasons(&ready(decide(&d, &v))), [(9_999, Reason::Full)]);
    assert_eq!(d.next_boundary(), Some(EPOCH + 1_000));
    d.advance(EPOCH + 1_000).unwrap();
    assert_eq!(triggers(&ready(decide(&d, &v))), [9_999]);
}

#[test]
fn malformed_input_changes_nothing() {
    let r = rules(&[(1, 2, 25)]);
    let mut d = Director::new(SCOPE, r.clone(), EPOCH).unwrap();
    let mut future = candidate(1, 1, &[]);
    future.trigger.at_us += 1;
    let mut backward = candidate(1, 1, &[]);
    backward.action = Action::Spawn { delay_us: -1 };
    let mut endless = candidate(1, 1, &[]);
    endless.action = Action::Spawn { delay_us: i64::MAX };
    let greedy = candidate(1, 1, &[1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for bad in [future, backward, endless, greedy] {
        assert!(matches!(
            decide(&d, &view(&[1], [bad])).outcome,
            Outcome::Rejected(_)
        ));
    }
    assert_eq!(decide(&d, &view(&[1], [])).outcome, Outcome::Hold);
    let v = view(&[1], [candidate(1, 1, &[])]);
    assert!(matches!(
        d.plan(&job(EPOCH + 1, &v, 9), &v).outcome,
        Outcome::Rejected(_)
    ));

    let plan = step(&mut d, &v);
    let ticket = plan.proposals[0].ticket;
    let before = d.clone();
    let unknown = |region, serial| Ticket {
        region: Id(region),
        serial: Id(serial),
    };
    for t in [unknown(1, 0), unknown(1, 2), unknown(9, 1)] {
        assert!(d.settle(t, Notice::Close).is_err());
    }
    for arrive_us in [EPOCH - 1, i64::MAX] {
        assert!(d.settle(ticket, Notice::Accept { arrive_us }).is_err());
    }
    assert!(d.settle(ticket, Notice::Close).is_err());
    assert!(d.advance(EPOCH - 1).is_err());
    assert!(d.advance(i64::MAX).is_err());
    let mut forged = plan.clone();
    forged.proposals[0].candidate = candidate(2, 1, &[]);
    assert!(d.reserve(&forged).is_err());
    assert_eq!(d, before);

    for bad in [
        rules(&[(1, 65, 0)]),
        rules(&[(1, 1, -1)]),
        Rules {
            confirm_us: 0,
            ..r.clone()
        },
        Rules {
            memory_us: i64::MAX,
            ..r.clone()
        },
    ] {
        assert!(Director::new(SCOPE, bad, EPOCH).is_err());
    }
    // Checkpoints are bound to scope and rules, and are checked when decoded.
    assert!(Director::restore("other", &r, d.state().clone()).is_err());
    assert!(Director::restore(SCOPE, &rules(&[(1, 2, 24)]), d.state().clone()).is_err());
    let json = serde_json::to_value(d.state()).unwrap();
    for (path, value) in [
        ("/version", serde_json::json!(2)),
        ("/regions/1/next", serde_json::json!("1")),
        (
            "/regions/1/ready_us",
            serde_json::json!(i64::MAX.to_string()),
        ),
        (
            "/regions/1/open/1/proposal/ticket/region",
            serde_json::json!("4"),
        ),
        (
            "/regions/1/open/1/proposal/issued_us",
            serde_json::json!(i64::MIN.to_string()),
        ),
        ("/seen/1/open", serde_json::json!(false)),
        ("/seen", serde_json::json!({})),
    ] {
        let mut bad = json.clone();
        *bad.pointer_mut(path).unwrap() = value;
        let state = serde_json::from_value::<State>(bad).unwrap();
        assert!(Director::restore(SCOPE, &r, state).is_err(), "{path}");
    }
}

/// A plain list of accepted and pending work, kept without the director's indexes.
#[derive(Clone)]
struct Row {
    p: Proposal,
    accepted: bool,
    open: bool,
}
#[test]
fn random_histories_match_an_independent_ledger() {
    let limits: BTreeMap<u64, (usize, i64)> =
        BTreeMap::from([(1, (1, 30)), (2, (3, 0)), (3, (2, 11)), (4, (0, 0))]);
    let r = rules(
        &limits
            .iter()
            .map(|(&id, &(n, c))| (id, n as u16, c))
            .collect::<Vec<_>>(),
    );
    let (mut issued, mut declined, mut expired, mut outlived) = (0, 0, 0, 0);
    // The short memory ends while many encounters are still open.
    for (seed, memory_us) in (1..=40u64).flat_map(|seed| [(seed, 1_000), (seed, 60)]) {
        let mut x = seed.wrapping_mul(0x9E37_79B9_7F4A_7C15);
        let mut roll = move |n: u64| {
            x ^= x << 13;
            x ^= x >> 7;
            x ^= x << 17;
            x % n
        };
        let r = Rules {
            memory_us,
            ..r.clone()
        };
        let mut d = Director::new(SCOPE, r, EPOCH).unwrap();
        let mut rows: Vec<Row> = vec![];
        let mut now = EPOCH;
        for _ in 0..250 {
            now += roll(6) as i64;
            let gone = d.advance(now).unwrap();
            d = reopen(&d);
            expired += gone.len();
            let due: Vec<_> = rows
                .iter()
                .filter(|r| r.open && !r.accepted && r.p.issued_us + 10 <= now)
                .map(|r| r.p.ticket)
                .collect();
            assert_eq!(BTreeSet::from_iter(gone), BTreeSet::from_iter(due.clone()));
            rows.retain(|r| !due.contains(&r.p.ticket));
            for i in (0..rows.len()).rev() {
                if !rows[i].open || roll(4) != 0 {
                    continue;
                }
                let ticket = rows[i].p.ticket;
                if rows[i].accepted {
                    assert_eq!(d.settle(ticket, Notice::Close), Ok(Settled::Applied));
                    rows[i].open = false;
                    outlived += (rows[i].p.candidate.trigger.at_us + memory_us <= now) as u32;
                } else if roll(3) == 0 {
                    assert_eq!(d.settle(ticket, Notice::Decline), Ok(Settled::Applied));
                    rows.remove(i);
                    declined += 1;
                } else {
                    let arrive_us = now + roll(50) as i64;
                    let notice = Notice::Accept { arrive_us };
                    assert_eq!(d.settle(ticket, notice), Ok(Settled::Applied));
                    rows[i].accepted = true;
                }
                d = reopen(&d);
            }
            let visible: Vec<u64> = (1..=5).filter(|_| roll(4) != 0).collect();
            let v = view(
                &visible,
                (0..roll(6)).map(|_| {
                    let age = roll(80).min((now - EPOCH) as u64);
                    let id = (now - EPOCH) as u64 - age;
                    let claims: Vec<_> = (0..roll(3)).map(|_| 600 + roll(6)).collect();
                    let mut c = candidate(id, 1 + roll(5), &claims);
                    c.trigger.at_us += id as i64;
                    c.rank = roll(3) as u32;
                    c
                }),
            );
            let Outcome::Ready(plan) = decide(&d, &v).outcome else {
                assert!(v.candidates.is_empty());
                continue;
            };
            // Re-arbitrate from the ledger, in documented order.
            let mut order: Vec<_> = v.candidates.iter().cloned().collect();
            order.sort_by_key(|c| (c.rank, c.trigger.at_us, c.trigger.id, c.region));
            let mut expected = vec![];
            for c in order {
                let open = |r: &&Row| r.open;
                let same = |r: &&Row| r.p.candidate.region == c.region;
                let Some(&(capacity, cooldown)) = limits.get(&c.region.0) else {
                    continue;
                };
                if visible.contains(&c.region.0)
                    && now < c.trigger.at_us + memory_us
                    && rows.iter().all(|r| r.p.candidate.trigger != c.trigger)
                    && rows
                        .iter()
                        .filter(open)
                        .all(|r| r.p.candidate.claims.is_disjoint(&c.claims))
                    && rows.iter().filter(open).filter(same).count() < capacity
                    && rows
                        .iter()
                        .filter(same)
                        .all(|r| cooldown == 0 || now - r.p.issued_us >= cooldown)
                {
                    let p = plan
                        .proposals
                        .iter()
                        .find(|p| p.candidate == c)
                        .unwrap_or_else(|| panic!("seed {seed}: missing {c:?}"));
                    expected.push(p.clone());
                    rows.push(Row {
                        p: p.clone(),
                        accepted: false,
                        open: true,
                    });
                }
            }
            assert_eq!(plan.proposals, expected, "seed {seed}");
            assert_eq!(plan.held.len() + expected.len(), v.candidates.len());
            d.reserve(&plan).unwrap();
            d = reopen(&d);
            issued += expected.len();
            let every = (1..=5).map(Id).collect();
            assert_eq!(
                d.open(&every).count(),
                rows.iter().filter(|r| r.open).count()
            );
        }
    }
    // Guard against a vacuous run.
    assert!(issued > 1_000 && declined > 100 && expired > 50 && outlived > 100);
    println!("issued {issued} declined {declined} expired {expired} outlived {outlived}");
}
