use gravity_forecast::*;
use gravity_runtime::Id;
use serde::Serialize;

#[derive(Clone, Serialize)]
struct Tank(u32);
impl Predictor for Tank {
    type Edit = u32;
    type Reading = u32;
    fn validate(&self, _: &Source) -> Result<(), String> {
        Ok(())
    }
    fn step(&mut self, s: &Stage<u32>, meter: &mut Meter<'_>) -> Result<u32, String> {
        meter.charge(3)?;
        self.0 = self
            .0
            .checked_sub(s.edit.unwrap_or_default())
            .ok_or("EXHAUSTED")?;
        Ok(self.0)
    }
}
fn source() -> Source {
    Source {
        scope: "reactor".into(),
        subject: Id(1),
        generation: Id(1),
        owner_epoch: Id(3),
        config: Id(2),
        revision: Id(8),
        rules: "demo.1".into(),
        content: "pump.1".into(),
        at_us: 0,
        valid_until_us: 100,
    }
}
fn path(values: [u32; 3]) -> Vec<Stage<u32>> {
    values
        .into_iter()
        .enumerate()
        .map(|(i, x)| Stage {
            at_us: i as i64,
            edit: Some(x),
        })
        .collect()
}
#[test]
fn prefix_and_all_dependency_changes_are_local() {
    let mut cache = Cache::default();
    let src = source();
    let root = Tank(10);
    let mut run = |s: &Source, r: &Tank, p| cache.run(s, r, &path(p), Limits::default()).unwrap();
    let trace = run(&src, &root, [1, 2, 3]);
    assert_eq!(trace.work, 12);
    assert_eq!(trace.readings, vec![9, 7, 4]);
    assert_eq!(run(&src, &root, [1, 2, 1]).reused, 2);
    assert_eq!(run(&src, &root, [1, 0, 1]).reused, 1);
    assert_eq!(run(&src, &Tank(11), [1, 0, 1]).reused, 0);
    let mut changed = src.clone();
    changed.content = "new".into();
    assert_eq!(run(&changed, &Tank(11), [1, 0, 1]).reused, 0);
    changed.owner_epoch.0 += 1;
    assert_eq!(run(&changed, &Tank(11), [1, 0, 1]).reused, 0);
    assert_eq!(root.0, 10);
}
#[test]
fn cancelled_or_failed_branch_never_damages_a_cache() {
    let mut cache = Cache::default();
    let src = source();
    let root = Tank(10);
    let a = path([2, 2, 2]);
    let ok = cache.run(&src, &root, &a, Limits::default()).unwrap();
    assert!(
        cache
            .run(&src, &root, &path([2, 3, 10]), Limits::default())
            .unwrap_err()
            .contains("stage 2 at 2: EXHAUSTED")
    );
    let mut count = 0;
    let cancelled = cache.run_if(&src, &root, &path([5, 0, 2]), Limits::default(), || {
        count += 1;
        count > 3
    });
    assert!(cancelled.unwrap_err().contains("CANCELLED"));
    assert_eq!(
        cache
            .run(&src, &root, &a, Limits::default())
            .unwrap()
            .reused,
        3
    );
    assert!(
        cache
            .run(
                &src,
                &root,
                &a,
                Limits {
                    work: 2,
                    ..Limits::default()
                }
            )
            .unwrap_err()
            .contains("WORK_LIMIT")
    );
    assert!(
        cache
            .run(
                &src,
                &root,
                &a,
                Limits {
                    output_bytes: 1,
                    ..Limits::default()
                }
            )
            .unwrap_err()
            .contains("OUTPUT_LIMIT")
    );
    let cold = cache
        .run(
            &src,
            &root,
            &a,
            Limits {
                cache_bytes: 0,
                ..Limits::default()
            },
        )
        .unwrap();
    assert_eq!(cold.readings, ok.readings);
    assert_eq!(cold.retained_bytes, 0);
    assert_eq!(cold.reused, 0);
}
