use gravity_processes::objectives::*;
use gravity_processes::{Error, Id};

// Above 2^53, so a lossy JSON number would be caught.
const T: i64 = 9_007_199_254_740_993;
const END: i64 = T + 100;

fn state() -> Objectives {
    let kind = |symbol: &str, max| Kind {
        symbol: symbol.into(),
        max,
    };
    Objectives::new(
        T,
        [
            (1, kind("alpha", 1_000)),
            (2, kind("beta", i64::MAX as u64)),
        ]
        .into(),
    )
    .unwrap()
}
fn counter(kind: u32, subject: Option<u64>, target: u64) -> Counter {
    Counter {
        kind,
        subject: subject.map(Id),
        target,
    }
}
fn goal(require: Require, counters: Vec<Counter>) -> Definition {
    Definition {
        holder: 7,
        scope: Id(50),
        require,
        counters,
        expires_us: END,
    }
}
fn fact(id: u64, dt: i64, kind: u32, amount: u64) -> Fact {
    Fact {
        id: Id(id),
        scope: Id(50),
        kind,
        subject: Some(Id(9)),
        at_us: T + dt,
        amount,
    }
}
fn json(s: &Objectives) -> String {
    serde_json::to_string(s).unwrap()
}
fn restore(s: &Objectives) -> Objectives {
    let a: Objectives = serde_json::from_str(&json(s)).unwrap();
    let b: Objectives = bincode::deserialize(&bincode::serialize(s).unwrap()).unwrap();
    a.validate().unwrap();
    assert_eq!(a, b);
    a
}
fn permutations(items: &[Fact]) -> Vec<Vec<Fact>> {
    if items.is_empty() {
        return vec![vec![]];
    }
    let mut out = vec![];
    for i in 0..items.len() {
        let mut rest = items.to_vec();
        let head = rest.remove(i);
        for mut tail in permutations(&rest) {
            tail.insert(0, head.clone());
            out.push(tail);
        }
    }
    out
}

#[test]
fn every_order_and_partition_gives_one_identical_award() {
    let mut start = state();
    start
        .open(
            Id(1),
            goal(Require::All, vec![counter(1, None, 5), counter(2, None, 1)]),
        )
        .unwrap();
    start
        .open(
            Id(2),
            goal(Require::Any, vec![counter(1, None, 4), counter(2, None, 9)]),
        )
        .unwrap();
    // Facts 11 and 12 share an instant. 14 arrives after both goals are met.
    let facts = [
        fact(10, 10, 1, 2),
        fact(12, 20, 1, 3),
        fact(11, 20, 2, 1),
        fact(13, 30, 2, 1),
        fact(14, 40, 1, 500),
    ];
    let mut want = start.clone();
    let report = want.commit(T + 60, &facts).unwrap();
    assert_eq!(
        report
            .receipts
            .iter()
            .map(|r| (r.serial, r.objective, r.fact, r.at_us))
            .collect::<Vec<_>>(),
        [(1, Id(1), Id(12), T + 20), (2, Id(2), Id(12), T + 20)]
    );
    let mut runs = 0;
    for order in permutations(&facts) {
        // Each cut splits the timeline in two. Every fact is delivered twice.
        for cut in [0, 10, 15, 20, 30, 45, 60] {
            let mut s = start.clone();
            let mut seen = vec![];
            for (from, to) in [(0, cut), (cut, 60)] {
                let mut batch: Vec<_> = order
                    .iter()
                    .filter(|f| f.at_us > T + from && f.at_us <= T + to)
                    .cloned()
                    .collect();
                batch.extend(batch.clone());
                seen.extend(s.commit(T + to, &batch).unwrap().receipts);
                s = restore(&s);
            }
            assert_eq!(json(&s), json(&want));
            assert_eq!(seen, report.receipts);
            runs += 1;
        }
    }
    assert_eq!(runs, 840);
}

#[test]
fn earlier_facts_decide_even_when_their_ids_are_later() {
    let mut start = state();
    for (id, kind, target) in [(1, 1, 2), (2, 2, 1)] {
        start
            .open(
                Id(id),
                goal(Require::All, vec![counter(kind, None, target)]),
            )
            .unwrap();
    }
    // IDs fall as time rises, so ID order would reverse the two completions.
    let facts = [
        fact(10, 40, 1, 2),
        fact(11, 30, 1, 1),
        fact(12, 20, 2, 1),
        fact(13, 10, 1, 1),
    ];
    let mut whole = start.clone();
    let receipts = whole.commit(T + 50, &facts).unwrap().receipts;
    assert_eq!(
        receipts
            .iter()
            .map(|r| (r.serial, r.objective, r.fact, r.at_us))
            .collect::<Vec<_>>(),
        [(1, Id(2), Id(12), T + 20), (2, Id(1), Id(11), T + 30)]
    );
    // Sealing one instant at a time agrees, and so does a restored save.
    let mut split = start;
    let mut seen = vec![];
    for f in facts.iter().rev() {
        let report = split.commit(f.at_us, std::slice::from_ref(f)).unwrap();
        seen.extend(report.receipts);
    }
    split.commit(T + 50, &[]).unwrap();
    assert_eq!(seen, receipts);
    assert_eq!(json(&restore(&split)), json(&restore(&whole)));
}

#[test]
fn one_instant_holds_one_commit_of_facts() {
    let mut start = state();
    start
        .open(Id(1), goal(Require::All, vec![counter(2, None, 10_000)]))
        .unwrap();
    // Every tenth fact matters to the goal. All share an instant.
    let facts: Vec<_> = (0..5_000)
        .map(|i| fact(10 + i, 5, if i % 10 == 0 { 2 } else { 1 }, 1))
        .collect();
    let before = json(&start);
    let mut s = start.clone();
    assert_eq!(s.commit(T + 5, &facts), Err(Error::Limit));
    assert_eq!(json(&s), before);
    // Splitting the instant seals it early and loses the remainder.
    s.commit(T + 5, &facts[..MAX_FACTS]).unwrap();
    let rest = s.commit(T + 5, &facts[MAX_FACTS..]).unwrap();
    assert_eq!(rest.stale.len(), 5_000 - MAX_FACTS);
    assert_eq!(s.get(Id(1)).unwrap().progress, [410]);
    // Dropping facts no active objective can match keeps all that count.
    let useful: Vec<_> = facts.into_iter().filter(|f| f.kind == 2).collect();
    s = start;
    s.commit(T + 5, &useful).unwrap();
    assert_eq!(s.get(Id(1)).unwrap().progress, [500]);
}

#[test]
fn redelivery_after_the_cut_is_reported_and_never_counted() {
    let mut s = state();
    s.open(Id(1), goal(Require::All, vec![counter(1, None, 3)]))
        .unwrap();
    let f = fact(10, 10, 1, 2);
    s.commit(T + 10, std::slice::from_ref(&f)).unwrap();
    let before = json(&s);
    let again = s.commit(T + 10, std::slice::from_ref(&f)).unwrap();
    assert_eq!((again.stale, json(&s)), (vec![Id(10)], before));
    // A redelivery batched with new work does not block the new work.
    let done = s.commit(T + 20, &[f, fact(11, 20, 1, 1)]).unwrap();
    assert_eq!((done.receipts.len(), done.stale), (1, vec![Id(10)]));
    let receipt = s.receipt(Id(1)).unwrap().unwrap().clone();
    assert_eq!(receipt, done.receipts[0]);
    // More matching facts, the deadline and a restore leave that receipt alone.
    s = restore(&s);
    let later = s.commit(END + 5, &[fact(12, 30, 1, 3)]).unwrap();
    assert_eq!(later, Report::default());
    assert_eq!(s.receipt(Id(1)).unwrap(), Some(&receipt));
    assert_eq!(
        s.open(
            Id(1),
            Definition {
                expires_us: END + 50,
                ..goal(Require::All, vec![counter(1, None, 1)])
            }
        ),
        Err(Error::Conflict)
    );
}

#[test]
fn window_edges_are_exclusive() {
    for (dt, wins) in [(0, false), (1, true), (99, true), (100, false)] {
        let mut s = state();
        s.open(Id(1), goal(Require::All, vec![counter(1, None, 1)]))
            .unwrap();
        assert_eq!(s.next_boundary(END + 9), Ok(END));
        let r = s.commit(END, &[fact(10, dt, 1, 1)]).unwrap();
        assert_eq!(r.receipts.len(), usize::from(wins), "dt {dt}");
        assert_eq!(r.expired.is_empty(), wins, "dt {dt}");
        s.validate().unwrap();
        assert_eq!(s.next_boundary(END + 9), Ok(END + 9));
        assert_eq!(s.next_boundary(END), Err(Error::Clock));
    }
}

#[test]
fn cancellation_is_final_and_loses_to_a_completion_at_the_same_cut() {
    let mut s = state();
    for id in [1, 2] {
        s.open(
            Id(id),
            goal(Require::All, vec![counter(id as u32, None, 1)]),
        )
        .unwrap();
    }
    s.commit(T + 10, &[fact(10, 10, 1, 1)]).unwrap();
    assert_eq!(s.cancel(7, Id(1)), Err(Error::State));
    assert_eq!(s.cancel(8, Id(2)), Err(Error::NotAllowed));
    assert_eq!(s.cancel(7, Id(3)), Err(Error::Unknown));
    s.cancel(7, Id(2)).unwrap();
    s = restore(&s);
    assert_eq!(s.cancel(7, Id(2)), Err(Error::State));
    let r = s.commit(END, &[fact(11, 11, 2, 1)]).unwrap();
    assert_eq!(r, Report::default());
    assert_eq!(
        s.get(Id(2)).unwrap().status,
        Status::Cancelled { at_us: T + 10 }
    );
    assert_eq!(s.receipt(Id(2)), Ok(None));
}

#[test]
fn scope_kind_and_subject_all_filter() {
    let mut s = state();
    s.open(Id(1), goal(Require::All, vec![counter(1, Some(9), 10)]))
        .unwrap();
    let mut wrong = [
        fact(10, 1, 1, 1),
        fact(11, 1, 2, 1),
        fact(12, 1, 1, 1),
        fact(13, 1, 1, 1),
    ];
    wrong[0].scope = Id(51);
    wrong[2].subject = Some(Id(8));
    wrong[3].subject = None;
    s.commit(T + 1, &wrong).unwrap();
    assert_eq!(s.get(Id(1)).unwrap().progress, [0]);
    s.commit(T + 2, &[fact(14, 2, 1, 4)]).unwrap();
    assert_eq!(s.get(Id(1)).unwrap().progress, [4]);
}

#[test]
fn a_bad_commit_changes_nothing() {
    let mut s = state();
    s.open(Id(1), goal(Require::All, vec![counter(1, None, 2)]))
        .unwrap();
    s.commit(T + 5, &[fact(10, 5, 1, 1)]).unwrap();
    let before = json(&s);
    // This alone would complete the goal, so any partial apply is visible.
    let good = fact(11, 6, 1, 1);
    let edit = |f: &dyn Fn(&mut Fact)| {
        let mut bad = fact(12, 7, 1, 1);
        f(&mut bad);
        bad
    };
    let cases = [
        (edit(&|f| f.id = Id(0)), Error::Invalid),
        (edit(&|f| f.scope = Id(0)), Error::Invalid),
        (edit(&|f| f.subject = Some(Id(0))), Error::Invalid),
        (edit(&|f| f.kind = 3), Error::Unit),
        (edit(&|f| f.amount = 0), Error::Invalid),
        (edit(&|f| f.amount = 1_001), Error::Invalid),
        (edit(&|f| f.at_us = T + 51), Error::Clock),
        // The same ID with different content.
        (edit(&|f| f.id = Id(11)), Error::Conflict),
    ];
    for (bad, error) in cases {
        for batch in [[good.clone(), bad.clone()], [bad, good.clone()]] {
            assert_eq!(s.commit(T + 50, &batch), Err(error));
            assert_eq!(json(&s), before);
        }
    }
    let many: Vec<_> = (0..=MAX_FACTS as u64)
        .map(|i| fact(20 + i, 6, 1, 1))
        .collect();
    assert_eq!(s.commit(T + 50, &many), Err(Error::Limit));
    assert_eq!(s.commit(T + 4, &[]), Err(Error::Clock));
    assert_eq!(json(&s), before);
    assert_eq!(s.commit(T + 50, &many[1..]).unwrap().receipts.len(), 1);
}

#[test]
fn a_bad_definition_changes_nothing_and_counts_are_bounded() {
    let one = || vec![counter(1, None, 1)];
    let mut s = state();
    let before = json(&s);
    let ok = goal(Require::All, one());
    let cases = [
        (
            Definition {
                holder: 0,
                ..ok.clone()
            },
            Error::Invalid,
        ),
        (
            Definition {
                scope: Id(0),
                ..ok.clone()
            },
            Error::Invalid,
        ),
        (
            Definition {
                expires_us: T,
                ..ok.clone()
            },
            Error::Clock,
        ),
        (goal(Require::Any, vec![]), Error::Invalid),
        (goal(Require::All, vec![counter(3, None, 1)]), Error::Unit),
        (
            goal(Require::All, vec![counter(1, None, 0)]),
            Error::Invalid,
        ),
        (
            goal(Require::All, vec![counter(1, None, u64::MAX)]),
            Error::Invalid,
        ),
        (
            goal(Require::All, vec![counter(1, Some(0), 1)]),
            Error::Invalid,
        ),
        (
            goal(Require::All, vec![counter(1, None, 1); MAX_COUNTERS + 1]),
            Error::Limit,
        ),
    ];
    for (bad, error) in cases {
        assert_eq!(s.open(Id(1), bad), Err(error));
        assert_eq!(json(&s), before);
    }
    assert_eq!(s.open(Id(0), ok.clone()), Err(Error::Invalid));
    for id in 1..=MAX_OPEN as u64 {
        s.open(Id(id), ok.clone()).unwrap();
    }
    let full = json(&s);
    assert_eq!(s.open(Id(999), ok.clone()), Err(Error::Limit));
    assert_eq!(json(&s), full);
    // Closing one frees an active slot.
    s.cancel(7, Id(1)).unwrap();
    s.open(Id(999), ok).unwrap();
    s.validate().unwrap();
}

#[test]
fn retained_history_is_bounded() {
    let mut s = state();
    let d = goal(Require::All, vec![counter(1, None, 1)]);
    for id in 1..=MAX_RETAINED as u64 {
        s.open(Id(id), d.clone()).unwrap();
        s.cancel(7, Id(id)).unwrap();
    }
    assert_eq!(s.open(Id(9_999), d), Err(Error::Limit));
    s.validate().unwrap();
}

#[test]
fn progress_saturates_at_the_target() {
    let max = i64::MAX as u64;
    let mut s = state();
    s.open(
        Id(1),
        goal(
            Require::All,
            vec![counter(2, None, max), counter(1, None, 1)],
        ),
    )
    .unwrap();
    s.commit(
        T + 1,
        &[
            fact(10, 1, 2, max),
            fact(11, 1, 2, max),
            fact(12, 1, 2, max),
        ],
    )
    .unwrap();
    assert_eq!(s.get(Id(1)).unwrap().progress, [max, 0]);
    s.validate().unwrap();
}

#[test]
fn tampered_saves_are_refused() {
    let mut s = state();
    s.open(Id(1), goal(Require::All, vec![counter(1, None, 1)]))
        .unwrap();
    s.open(Id(2), goal(Require::All, vec![counter(1, None, 5)]))
        .unwrap();
    s.commit(T + 5, &[fact(10, 5, 1, 1)]).unwrap();
    let good = serde_json::to_value(&s).unwrap();
    let cases = [
        ("/schema", serde_json::json!(2), Error::Schema),
        ("/awarded", serde_json::json!(0), Error::State),
        // Reopening a completed goal would allow a second award.
        (
            "/entries/1/status",
            serde_json::json!("Active"),
            Error::State,
        ),
        (
            "/entries/1/status/Completed/serial",
            serde_json::json!(2),
            Error::State,
        ),
        (
            "/entries/1/status/Completed/holder",
            serde_json::json!(8),
            Error::State,
        ),
        ("/entries/2/progress/0", serde_json::json!(6), Error::State),
        // Active with its counter met, and completed with it unmet.
        ("/entries/2/progress/0", serde_json::json!(5), Error::State),
        ("/entries/1/progress/0", serde_json::json!(0), Error::State),
        ("/entries/2/progress", serde_json::json!([]), Error::State),
        (
            "/entries/2/definition/counters/0/kind",
            serde_json::json!(3),
            Error::Unit,
        ),
    ];
    for (path, value, error) in cases {
        let mut bad = good.clone();
        *bad.pointer_mut(path).unwrap() = value;
        let bad: Objectives = serde_json::from_value(bad).unwrap();
        assert_eq!(bad.validate(), Err(error), "{path}");
    }
    let mut extra = good;
    extra["bonus"] = serde_json::json!(1);
    assert!(serde_json::from_value::<Objectives>(extra).is_err());
}
