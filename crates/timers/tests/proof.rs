use gravity_runtime::*;
use gravity_timers::*;
fn pair() -> Vec<Request> {
    serde_json::from_str(include_str!("../../../architecture/edits.json")).unwrap()
}
#[test]
fn private_rehearsal_cancels_without_modifying_live_state() {
    let q = &pair()[0];
    let mut live = q.build(Id(17)).unwrap();
    live.advance(q.instant("20100").unwrap(), 4).unwrap();
    let cut = snapshot(&live).unwrap();
    let mut branch = live.fork().unwrap();
    branch
        .admit(q.instant("20200").unwrap(), Phase::Cancel, Id(1), "cancel")
        .unwrap();
    branch.advance(q.instant("20801").unwrap(), 8).unwrap();
    assert_eq!(row(&q.id, &branch).remaining_units, 3000);
    assert_eq!(row(&q.id, &branch).events.last().unwrap().1, "cancel");
    assert_eq!(snapshot(&live).unwrap(), cut);
    assert!(
        live.admit(live.time().now(), Phase::Cancel, Id(1), "cancel")
            .is_err()
    );
    live.until(q.instant("20801").unwrap(), 8, |w| {
        w.sample().actuator.mode == Mode::Interrupted
    })
    .unwrap();
    assert_eq!(live.time().now(), q.instant("20500").unwrap());
    assert_eq!(live.sample().store.units, 0);
}
#[test]
fn invalid_cuts_and_failed_trials_never_commit() {
    let q = &pair()[0];
    let mut w = q.build(Id(1)).unwrap();
    let cut = w.cut();
    let stop = q.instant("20801").unwrap();
    assert!(w.advance(stop, 1).is_err());
    assert_eq!(w.time(), &cut.time);
    let mut bad = cut.clone();
    bad.manifest.remove("gravity.timers");
    assert!(Engine::restore(Timers, bad).is_err());
    let mut bad = cut;
    bad.state.actuator.store = Id(9);
    assert!(Engine::restore(Timers, bad).is_err());
    let mut invalid = q.clone();
    invalid.loss_units = 9000;
    let mut failed = invalid.build(Id(2)).unwrap();
    assert!(failed.advance(stop, 10).is_err());
    assert_eq!(w.time(), failed.time());
    let mut json = serde_json::to_value(q).unwrap();
    json.as_object_mut().unwrap().remove("cut_us");
    assert!(serde_json::from_value::<Request>(json).is_err());
}
#[test]
fn depletion_and_ties_at_every_cut() {
    let mut q = pair().remove(0);
    for loss in [19999, 20000, 20001, 20200, 20400, 20799, 20800, 20801] {
        q.loss_us = Some(loss.to_string());
        for units in [10, 1000, 2000, 5000, 7990, 8000, 9000] {
            q.loss_units = units;
            q.cut_us = None;
            let expected = q.run();
            for cut in [
                0, 19999, 20000, 20001, 20200, 20499, 20500, 20799, 20800, 20801,
            ] {
                q.cut_us = Some(cut.to_string());
                let actual = q.run();
                assert_eq!(actual, expected, "{q:?}");
                if let Ok(actual) = actual {
                    assert!(actual.remaining_units >= 0)
                }
            }
        }
    }
}

#[test]
fn inconsistent_checkpoint_history_is_rejected() {
    let q = &pair()[0];
    let mut w = q.build(Id(17)).unwrap();
    w.advance(q.instant("20200").unwrap(), 4).unwrap();
    let cut = serde_json::to_value(w.cut()).unwrap();
    for change in [
        "mode",
        "balance",
        "pending",
        "revision",
        "negative epoch",
        "parent",
        "duplicate",
    ] {
        let mut candidate = cut.clone();
        match change {
            "mode" => candidate["state"]["actuator"]["mode"] = "complete".into(),
            "balance" => candidate["state"]["store"]["units"] = 3100.into(),
            "pending" => candidate["time"]["pending"]
                .as_array_mut()
                .unwrap()
                .retain(|e| e["kind"] != "interrupt"),
            "revision" => candidate["time"]["revisions"]["2"] = "4".into(),
            "negative epoch" => candidate["time"]["epoch"] = "-9223372036854775808".into(),
            "parent" => candidate["time"]["pending"][0]["parent"] = "999999".into(),
            "duplicate" => {
                let mut e = candidate["time"]["pending"][0].clone();
                e["id"] = "7".into();
                candidate["time"]["next"] = "8".into();
                candidate["time"]["pending"].as_array_mut().unwrap().push(e);
            }
            _ => unreachable!(),
        }
        assert!(
            restore(&serde_json::to_vec(&candidate).unwrap()).is_err(),
            "{change}"
        );
    }
    assert!(
        w.admit(
            q.instant("20500").unwrap(),
            Phase::Finish,
            Id(1),
            "interrupt"
        )
        .is_err()
    );
}
