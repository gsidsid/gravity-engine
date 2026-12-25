use gravity_effects::Failure;
use gravity_interception::{Report, Scenario, run, run_json};

const DOCUMENT: &[u8] = include_bytes!("../../../examples/interception/engagement.json");
fn fixture() -> Scenario {
    serde_json::from_slice(DOCUMENT).unwrap()
}
fn validated(s: &Scenario) -> Report {
    let r = run(s).unwrap();
    assert_eq!(r.sealed_steps + 1, r.replayed_cuts);
    assert_eq!(r.restored_cuts + 20, r.replayed_cuts);
    assert_eq!(
        r.committed_until_us,
        s.epoch_us + i64::from(r.sealed_steps) * 10_000
    );
    assert_eq!(r.recording_sha256.len(), 64);
    assert!(r.work < s.sweep_work);
    if let Some(c) = r.contact {
        assert!((r.committed_until_us..=r.committed_until_us + 10_000).contains(&c.local.at_us));
        assert!((0.0..1.).contains(&c.local.fractional_us));
        assert!(c.angular_relative < 1e-4);
        assert!(c.momentum_error_ns < 1e-8);
        assert!(
            (c.pre_kinetic_j - c.post_kinetic_j - c.local.heat_j - c.other_heat_j).abs() < 1e-8
        );
        let effect = r.component.unwrap();
        assert_eq!(effect.member, c.local.member);
        assert_eq!(effect.received_j, c.local.heat_j);
        assert_eq!(effect.impulse_ns, c.local.impulse_ns);
    } else {
        assert_eq!(r.committed_until_us, s.epoch_us + 12_000_000);
        assert!(r.component.is_none());
    }
    r
}
#[test]
fn scoped_defense_fires_after_delivery_and_seals_only_pre_contact_time() {
    let s = fixture();
    let r = validated(&s);
    assert_eq!(run_json(DOCUMENT).unwrap(), r);
    assert_eq!(r.outcome, "defense_contact");
    let hit = r.contact.unwrap();
    assert!(hit.impact_speed_m_s > 80. && hit.impact_speed_m_s < 90.);
    assert_eq!(hit.local.source.map(|rev| rev.body), [2, 3]);
    assert_eq!(hit.local.member, 40);
    assert!(hit.target_spin_rad_s.norm() > 0.1);
    assert!(hit.local.impulse_ns.iter().all(|v| v.abs() > 1.));
    assert_eq!(r.component.unwrap().failure, Some(Failure::Thermal));
    assert!(r.component.unwrap().skin_k > 1000.);
    assert_eq!(r.decisions.len(), 3);
    for record in &r.decisions {
        assert!(record.observed);
        assert_eq!(record.outcome, "scheduled");
        assert_eq!(record.delivered_us - record.sample_us, 200_000);
        assert!(r.burns.iter().any(|b| b.state == "IGNITED"
            && b.actor == record.actor
            && b.at_us == record.delivered_us + 400_000));
    }
    for actor in [2, 3] {
        let proposed: u64 = r
            .decisions
            .iter()
            .filter(|d| d.actor == actor)
            .map(|d| d.proposed_mg.as_ref().unwrap().parse::<u64>().unwrap())
            .sum();
        assert_eq!(r.fuel_spent_mg[&actor], proposed.to_string());
    }
    let value = serde_json::to_value(&r).unwrap();
    assert!(value["committed_until_us"].is_string());
    assert!(value["contact"]["local"]["at_us"].is_string());
}
#[test]
fn first_pass_cannot_read_private_plan_and_reacquisition_matters() {
    let mut s = fixture();
    s.point_defense = false;
    s.reacquire = false;
    s.evasive_burn = false;
    let exposed = validated(&s);
    assert_eq!(exposed.outcome, "carrier_contact");
    s.evasive_burn = true;
    let evaded = validated(&s);
    assert_eq!(evaded.outcome, "clear");
    assert_eq!(exposed.decisions, evaded.decisions);
    s.reacquire = true;
    let corrected = validated(&s);
    assert_eq!(corrected.decisions[0], evaded.decisions[0]);
    assert_eq!(corrected.decisions.len(), 2);
    assert_eq!(corrected.outcome, "carrier_contact");
    let effect = corrected.component.unwrap();
    assert_eq!(effect.member, 10);
    assert_eq!(effect.failure, Some(Failure::Both));
    assert_eq!(effect.skin_k, 285. + effect.received_j / 30.);
}
#[test]
fn observed_only_and_no_control_on_occlusion_expiry_or_deterministic_work_hold() {
    let mut s = fixture();
    s.optical_screen = true;
    let screened = validated(&s);
    assert_eq!(screened.outcome, "clear");
    assert!(
        screened
            .decisions
            .iter()
            .all(|d| !d.observed && d.outcome == "no_track" && d.work == 0)
    );
    assert_eq!(screened.fuel_spent_mg[&2], "0");
    assert_eq!(screened.fuel_spent_mg[&3], "0");
    s.optical_screen = false;
    s.latency_ms = 500;
    let expired = validated(&s);
    assert_eq!(expired.outcome, "clear");
    assert!(
        expired
            .decisions
            .iter()
            .all(|d| d.outcome == "stale" && d.work == 0)
    );
    s.latency_ms = 200;
    s.seeker_work = 0;
    s.defender_work = 0;
    let overrun = validated(&s);
    assert_eq!(overrun.outcome, "clear");
    assert!(
        overrun
            .decisions
            .iter()
            .all(|d| d.observed && d.outcome == "budget_hold" && d.work == 0)
    );
    assert!(overrun.burns.iter().all(|b| b.actor == 1));
}
#[test]
fn no_defense_if_reserve_or_solver_denied() {
    let mut s = fixture();
    s.defender_work = 0;
    let paused = validated(&s);
    assert_eq!(paused.outcome, "carrier_contact");
    assert_eq!(paused.decisions.last().unwrap().outcome, "budget_hold");
    assert_eq!(paused.fuel_spent_mg[&3], "0");
    s.defender_fuel_mg = 0;
    s.defender_work = 10_000;
    let depleted = validated(&s);
    assert_eq!(depleted.outcome, "carrier_contact");
    assert!(
        depleted
            .decisions
            .last()
            .unwrap()
            .outcome
            .contains("reserve")
    );
    assert_eq!(depleted.fuel_spent_mg[&3], "0");
    assert_eq!(depleted.contact, paused.contact);
}
#[test]
fn invalid_profile_and_unresolved_physics_do_not_report_safe_flight() {
    let mut s = fixture();
    s.sweep_work = 2;
    assert!(run(&s).unwrap_err().contains("budget"));
    s.latency_ms = 17;
    assert!(run(&s).is_err());
    s.latency_ms = 200;
    s.epoch_us = i64::MAX - 1000;
    assert!(run(&s).is_err());
    let mut value: serde_json::Value = serde_json::from_slice(DOCUMENT).unwrap();
    value["outcome"] = "clear".into();
    assert!(run_json(&serde_json::to_vec(&value).unwrap()).is_err());
    assert!(run_json(&vec![0; 65537]).is_err());
}
