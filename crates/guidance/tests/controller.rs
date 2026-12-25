use gravity_forecast::Source;
use gravity_guidance::{Controller, Cut, Outcome, Trigger};
use gravity_runtime::Id;
fn cut(at_us: i64, signal: u32) -> Cut {
    Cut::new(
        Source {
            scope: "observer".into(),
            generation: Id(1),
            subject: Id(2),
            owner_epoch: Id(1),
            config: Id(8),
            revision: Id(4),
            rules: "sensor.1".into(),
            content: "line.2".into(),
            at_us,
            valid_until_us: at_us + 50,
        },
        &signal,
    )
    .unwrap()
}
#[test]
fn event_job_is_superseded_restorable_and_cut_specific() {
    let mut c = Controller::new(Trigger::Event { after: Id(2) }).unwrap();
    assert!(c.issue(cut(30, 10), 30, Some(Id(2)), 8).unwrap().is_none());
    let prior = c.issue(cut(30, 10), 30, Some(Id(3)), 8).unwrap().unwrap();
    let current = c.issue(cut(30, 11), 30, Some(Id(4)), 8).unwrap().unwrap();
    let mut restored: Controller = bincode::deserialize(&bincode::serialize(&c).unwrap()).unwrap();
    let plan = |job: &gravity_guidance::Job| {
        job.evaluate(|budget| {
            budget.charge(4)?;
            Ok(Some(5))
        })
    };
    assert_eq!(restored.accept(plan(&prior), &prior.cut, 30), None);
    assert_eq!(restored.accept(plan(&current), &prior.cut, 30), None);
    assert_eq!(restored.accept(plan(&current), &current.cut, 31), None);
    assert_eq!(
        restored.accept(plan(&current), &current.cut, 30),
        Some(Outcome::Ready(5))
    );
    assert_eq!(restored.accept(plan(&current), &current.cut, 30), None);
    assert!(restored.issue(cut(21, 12), 21, Some(Id(5)), 8).is_err());
    assert!(
        restored
            .issue(cut(31, 12), 31, Some(Id(5)), 8)
            .unwrap()
            .is_some()
    );
}
#[test]
fn periodic_overrun_discards_partial_progress() {
    let mut c = Controller::new(Trigger::Periodic {
        next_us: 20,
        period_us: 23,
    })
    .unwrap();
    for at in [20, 43, 66] {
        let job = c.issue(cut(at, 9), at, None, 3).unwrap().unwrap();
        let result = job.evaluate(|work| {
            work.charge(1)?;
            let _ = work.charge(8);
            Ok(Some(1))
        });
        assert_eq!(c.accept(result, &job.cut, at), Some(Outcome::Exhausted));
    }
    assert!(c.issue(cut(90, 9), 90, None, 3).is_err());
    assert!(
        Controller::new(Trigger::Periodic {
            next_us: 0,
            period_us: 0
        })
        .is_err()
    );
}
