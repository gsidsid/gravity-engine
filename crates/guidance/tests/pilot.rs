#![cfg(feature = "exploration")]
use gravity_authority::{Domain, Input, Op, Request, Session};
use gravity_fleet::{Action, Contact, Fleet, Observation};
use gravity_guidance::{
    Controller, Outcome, Trigger,
    exploration::{Intervention, Scenario, run},
    fleet::{Context, order},
};
use gravity_runtime::Id;
use gravity_spatial::Vec3;
use gravity_transport::{Adapter, parse_order, wire};
use gravity_universe::{Orbital, flight::v1 as flight, orbit::v1 as api, pilot, vector};
use prost::Message;

fn fixture() -> Scenario {
    serde_json::from_str(include_str!("../../../examples/exploration/convoy.json")).unwrap()
}
fn context() -> Context {
    Context {
        actor: 1,
        generation: Id(4),
        rules: Orbital.rules().into(),
        content: Orbital.content().into(),
    }
}
fn vec(v: flight::Vec3) -> Vec3 {
    Vec3::new(v.x.unwrap(), v.y.unwrap(), v.z.unwrap())
}
/// Recreate the typed cut using only the projection published to a pilot. This
/// code must never inspect the source fleet to reconstruct a missing property.
fn from_messages(domain: &Domain<Fleet>) -> Observation {
    let mut sections = Orbital.project(domain, 1).unwrap();
    let own = api::OwnShip::decode(sections.remove("ship").unwrap().data.as_slice()).unwrap();
    let contacts = sections
        .values()
        .map(|msg| {
            let hit = api::Measurement::decode(msg.data.as_slice()).unwrap();
            assert_eq!(hit.frame, own.frame);
            assert_eq!(hit.observed_us, own.observed_us);
            assert_eq!(hit.valid_until_us, own.valid_until_us);
            Contact {
                handle: hit.handle,
                r_m: vec(hit.position_m.unwrap()),
                v_m_s: vec(hit.velocity_m_s.unwrap()),
                flux_w_m2: hit.flux_w_m2,
            }
        })
        .collect();
    Observation {
        subject: own.subject,
        epoch: own.owner_epoch,
        ship: bincode::deserialize(&own.prediction_v1).unwrap(),
        contacts,
        valid_until: own.valid_until_us,
        truncated: own.contact_limit,
    }
}
#[test]
fn projected_inputs_hidden_world_equivalence_and_typed_command_parity() {
    let s = fixture();
    let (domain, _) = s.world().unwrap();
    let view = domain.model.observe(1, 1).unwrap();
    assert_eq!(view, from_messages(&domain));
    let mut shadow = domain.clone();
    let mut secret = shadow.model.ships[&2].clone();
    secret.owner = 3;
    secret.service.clear();
    secret.beacon_w = 1e19;
    shadow.model.ships.insert(53, secret);
    shadow
        .model
        .ships
        .get_mut(&2)
        .unwrap()
        .vehicle
        .arm(
            gravity_flight::Plan {
                id: "private".into(),
                legs: [gravity_flight::Burn {
                    id: "undisclosed".into(),
                    start_us: domain.now + 3_000_000,
                    duration_us: 800_000,
                    reserve_mg: 0,
                    power: gravity_flight::Power {
                        axis: Vec3::z(),
                        throttle_ppm: 930_000,
                    },
                }]
                .into(),
            },
            domain.now + 1,
        )
        .unwrap();
    shadow.model.fuel_endowment_mg = shadow.model.accounted_mg().unwrap();
    shadow.validate().unwrap();
    assert_eq!(
        Orbital.project(&domain, 1).unwrap(),
        Orbital.project(&shadow, 1).unwrap()
    );
    assert_eq!(view, from_messages(&shadow));
    let ctx = context();
    let mut controller = Controller::new(Trigger::Once { at_us: domain.now }).unwrap();
    let job = controller
        .issue(ctx.cut(&view).unwrap(), domain.now, None, 30_000)
        .unwrap()
        .unwrap();
    let goal = s.objective(&view, domain.model.primary_radius_m).unwrap();
    let decision = goal.solve(&job, &ctx, &view);
    let second = goal.solve(&job, &ctx, &from_messages(&shadow));
    assert_eq!(decision, second);
    let Outcome::Ready(trajectory) = decision.outcome else {
        panic!("no solution")
    };
    let action = trajectory.action(&view);
    let canonical = order(&view, "escort", "scope-1", Op::Invoke(action.clone())).unwrap();
    let Action::Arm {
        frame,
        engine,
        plan,
    } = action
    else {
        panic!("expected schedule")
    };
    let burns = plan
        .legs
        .iter()
        .map(|leg| flight::Burn {
            burn_id: leg.id.clone(),
            start_us: Some(leg.start_us),
            duration_us: Some(leg.duration_us),
            engine_group_id: engine.clone(),
            thrust_axis: Some(vector(leg.power.axis)),
            frame_id: frame.clone(),
            throttle_ppm: Some(leg.power.throttle_ppm),
            reserve_mg: Some(leg.reserve_mg),
        })
        .collect();
    let op = pilot::invoke(api::action::Operation::Arm(api::Schedule {
        plan: plan.id,
        burns,
    }));
    let mut wire_order = pilot::order("escort", 1, domain.now, "scope-1", op);
    wire_order.expires_us = Some(view.valid_until);
    let raw = wire_order.encode_to_vec();
    let pilot_command =
        parse_order(&Orbital, wire::Command::decode(raw.as_slice()).unwrap()).unwrap();
    assert_eq!(canonical, pilot_command);
    let session = Session {
        actor: 1,
        id: "pilot".into(),
    };
    let send = |d: &Domain<Fleet>, cmd, actor| {
        d.propose(&[Input::Command(Request {
            session: Session {
                actor,
                ..session.clone()
            },
            order: cmd,
            issue: String::new(),
            rtt_us: 10_000,
        })])
        .unwrap()
    };
    assert_eq!(
        send(&domain, canonical.clone(), 1).1.receipts[0].outcome,
        "LEASE_REQUIRED"
    );
    assert_eq!(
        send(&domain, canonical.clone(), 2).1.receipts[0].outcome,
        "FORBIDDEN"
    );
    let (leased, _) = domain
        .propose(&[Input::Command(Request {
            session: session.clone(),
            order: order(&view, "claim", "", Op::Claim).unwrap(),
            issue: "scope-1".into(),
            rtt_us: 10_000,
        })])
        .unwrap();
    let mut expired = canonical.clone();
    expired.expires_us = leased.now;
    assert_eq!(send(&leased, expired, 1).1.receipts[0].outcome, "EXPIRED");
    let mut stale = canonical.clone();
    stale.config += 1;
    assert_eq!(
        send(&leased, stale, 1).1.receipts[0].outcome,
        "STALE_CONFIG"
    );
    let autonomous = send(&leased, canonical, 1);
    let human = send(&leased, pilot_command, 1);
    assert_eq!(autonomous.1.receipts[0].outcome, "SCHEDULED");
    assert_eq!(
        bincode::serialize(&autonomous).unwrap(),
        bincode::serialize(&human).unwrap()
    );
}
#[test]
fn budgets_use_identical_fallback_and_recorded_commands_replay() {
    let mut s = fixture();
    let baseline = run(&s).unwrap();
    assert_eq!(baseline.outcome, "scheduled");
    assert!(
        baseline.replayed_from_genesis
            && baseline.replayed_from_checkpoint
            && baseline.restored_during_burn
    );
    assert!(baseline.final_position_error_m < 0.01 && baseline.final_velocity_error_m_s < 1e-4);
    assert!(baseline.prediction_error_m.unwrap() < 1e-5);
    assert_eq!(
        baseline
            .facts
            .iter()
            .filter(|e| e.kind == "FINISHED")
            .count(),
        2
    );
    for work in [baseline.work, baseline.work + 10, 2_000_000] {
        s.work = work;
        assert_eq!(run(&s).unwrap(), baseline);
    }
    let mut previous = None;
    for work in [0, 1, 250, baseline.work - 1] {
        s.work = work;
        let hold = run(&s).unwrap();
        assert_eq!(hold.outcome, "budget_hold");
        assert_eq!(hold.spent_mg, "0");
        assert!(hold.replayed_from_genesis && hold.replayed_from_checkpoint);
        assert!(!hold.restored_during_burn);
        if let Some(digest) = previous {
            assert_eq!(digest, hold.recording_sha256);
        }
        previous = Some(hold.recording_sha256);
    }
}
#[test]
fn predictions_are_conditional_and_fuel_is_finite() {
    let mut s = fixture();
    s.intervention = Intervention::LeaderBurn;
    let diverted = run(&s).unwrap();
    assert!(diverted.final_position_error_m > 20.);
    assert!(diverted.prediction_error_m.unwrap() < 0.001);
    assert_eq!(
        diverted
            .facts
            .iter()
            .filter(|f| f.kind == "SCHEDULED")
            .count(),
        1
    );
    s.intervention = Intervention::FeedLoss;
    let interrupted = run(&s).unwrap();
    assert!(interrupted.facts.iter().any(|f| f.kind == "INTERRUPTED"));
    assert!(interrupted.facts.iter().any(|f| f.kind == "SKIPPED"));
    assert!(interrupted.final_position_error_m > 10.);
    s.intervention = Intervention::None;
    s.reserve_mg = 39_900_000;
    let reserve = run(&s).unwrap();
    assert_eq!(reserve.spent_mg, "0");
    assert!(reserve.outcome.contains("hold"));
    s.initial_gap_m = 10000.;
    s.reserve_mg = 0;
    assert!(run(&s).unwrap().outcome.contains("finite thrust"));
}
#[test]
fn active_correction_improves_a_larger_transfer() {
    let mut s = fixture();
    s.pulse_s = 9;
    s.transfer_s = 110;
    s.initial_gap_m = 1_875.;
    let (domain, _) = s.world().unwrap();
    let view = domain.model.observe(1, 1).unwrap();
    let ctx = context();
    let mut c = Controller::new(Trigger::Once { at_us: domain.now }).unwrap();
    let job = c
        .issue(ctx.cut(&view).unwrap(), domain.now, None, 100_000)
        .unwrap()
        .unwrap();
    let mut goal = s.objective(&view, domain.model.primary_radius_m).unwrap();
    goal.corrections = 0;
    let seed = goal.solve(&job, &ctx, &view);
    assert!(
        matches!(seed.outcome,Outcome::Rejected(ref e) if e.contains("converge")),
        "{seed:?}"
    );
    goal.corrections = 4;
    let corrected = goal.solve(&job, &ctx, &view);
    assert!(corrected.work > seed.work);
    let Outcome::Ready(solution) = corrected.outcome else {
        panic!("{corrected:?}")
    };
    assert!(solution.position_error_m <= 0.05 && solution.velocity_error_m_s <= 0.002);
}
