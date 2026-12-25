use bevy_ecs::prelude::*;
use gravity_runtime::*;
use std::collections::BTreeMap;
use std::time::Duration;

#[test]
fn paced_and_virtual_boundaries_agree_for_a_million_ticks() {
    let c = Clock::new(9007199254740993, 60).unwrap();
    for n in 0..=1_000_000 {
        let us = n * 1_000_000 / 60;
        assert_eq!(c.boundary(n), c.paced(Duration::from_micros(us)));
    }
    assert_eq!(
        c.boundary(1_000_000).unwrap() - c.boundary(0).unwrap(),
        16_666_666_666
    );
    assert!(Clock::new(0, 0).is_err());
    assert!(Clock::new(i64::MAX, 60).unwrap().boundary(1).is_err());
    assert!(c.boundary(u64::MAX).is_err());
}
const BASE: Module = Module {
    name: "counter",
    version: 1,
    requires: &[],
    writes: &["count"],
    fields: &[],
};
#[test]
fn composition_checks_ownership_versions_cycles_and_removal() {
    let a = Module {
        name: "sensor",
        requires: &[("counter", 1)],
        writes: &[],
        ..BASE
    };
    assert!(
        compose(std::slice::from_ref(&a))
            .unwrap_err()
            .contains("counter@1")
    );
    assert!(compose(&[a.clone(), Module { version: 2, ..BASE }]).is_err());
    assert!(
        compose(&[
            a.clone(),
            Module {
                requires: &[("sensor", 1)],
                ..BASE
            }
        ])
        .is_err()
    );
    assert!(
        compose(&[
            BASE,
            Module {
                name: "second",
                ..BASE
            }
        ])
        .unwrap_err()
        .contains("count")
    );
    assert_eq!(compose(&[a.clone(), BASE]), compose(&[BASE, a]));
}
#[test]
fn candidates_ignore_completion_order_and_dirty_dependencies() {
    let mut time = Timeline::new(0);
    time.revisions.insert(Id(1), Id(8));
    let candidate = |job, rev| Candidate {
        at: 1,
        job: Id(job),
        reads: BTreeMap::from([(Id(1), Id(rev))]),
        value: job,
    };
    for ids in [[2, 3, 1], [1, 3, 2], [3, 2, 1]] {
        let jobs = ids
            .into_iter()
            .map(|i| candidate(i, if i == 3 { 7 } else { 8 }))
            .collect();
        let order = merge(jobs, &time)
            .unwrap()
            .into_iter()
            .map(|c| c.value)
            .collect::<Vec<_>>();
        assert_eq!(order, [1, 2])
    }
    assert!(merge(vec![candidate(1, 8), candidate(1, 8)], &time).is_err());
}
#[derive(Resource)]
struct Count(u32);
#[derive(Clone)]
struct Counter {
    observe: bool,
    limit: u32,
}
impl Profile for Counter {
    type State = u32;
    fn modules(&self) -> Vec<Module> {
        vec![BASE]
    }
    fn save(&self, w: &World) -> u32 {
        w.resource::<Count>().0
    }
    fn install(&self, w: &mut World, s: &mut Schedule, n: u32) -> Result<(), String> {
        w.insert_resource(Count(n));
        let limit = self.limit;
        s.add_systems(
            (move |mut t: ResMut<Timeline>, mut c: ResMut<Count>| {
                for edge in t.due.clone() {
                    c.0 += 1;
                    let f = t.record(&edge, "increment").unwrap();
                    if c.0 < limit {
                        t.enqueue(edge.at, Phase::External, edge.target, "propagate", Some(f))
                            .unwrap();
                    }
                }
            })
            .in_set(Phase::External),
        );
        if self.observe {
            s.add_systems(
                (|count: Res<Count>| {
                    std::hint::black_box(count.0);
                })
                .in_set(Phase::Publish),
            );
        }
        Ok(())
    }
}
#[test]
fn independent_plugin_rollback_closure_and_optional_observer() {
    let mut time = Timeline::new(77);
    time.enqueue(80, Phase::External, Id(9), "increment", None)
        .unwrap();
    let build =
        |observe, limit| Engine::new(Counter { observe, limit }, Id(17), 0, time.clone()).unwrap();
    let mut runaway = build(false, 100);
    assert!(runaway.advance(100, 512).unwrap_err().contains("converge"));
    assert_eq!(runaway.time(), &time);
    assert_eq!(runaway.sample(), 0);
    let mut plain = build(false, 3);
    plain.advance(100, 20).unwrap();
    let mut display = build(true, 3);
    for t in 78..=100 {
        display.advance(t, 20).unwrap();
    }
    assert_eq!(plain.time(), display.time());
    assert_eq!(plain.sample(), 3);
    assert_eq!(plain.time().facts()[2].round, 2);
    assert!(plain.advance(99, 1).is_err());
}
