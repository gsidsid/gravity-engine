//! Pilots around a body that is not round: flight, forecast and a planned rendezvous.
use gravity_dynamics::{
    Body,
    attractor::Attractor,
    irregular::{Definition, Irregular, Mesh, Spin},
};
use gravity_fleet::{Action, Contact, Observation};
use gravity_flight::{Burn, Engine, Plan, Power, Vehicle};
use gravity_forecast::{
    Cache, Limits, Stage,
    flight::{Extrapolation, Flight, Pursuit, Target, Unseen},
};
use gravity_guidance::{
    Controller, Outcome, Trigger,
    fleet::{Context, Rendezvous},
};
use gravity_runtime::Id;
use gravity_spatial::Vec3;
use std::sync::Arc;

const T: i64 = 9_007_199_254_740_993;
const MU: f64 = 5000.;

/// Two lobes, one turn in about nine hours.
fn asteroid() -> Arc<Irregular> {
    let lobes = [(1500., 1700.), (-1300., 1450f64)];
    let mesh = Mesh::star(1, |u| {
        lobes
            .iter()
            .map(|(x, r)| {
                let d = u.x * x;
                let inside = d * d - x * x + r * r;
                if inside < 0. { 0. } else { d + inside.sqrt() }
            })
            .fold(0., f64::max)
    })
    .unwrap();
    let spin = Spin {
        epoch_us: T,
        attitude_xyzw: [0., 0., 0., 1.],
        spin_rad_s: Vec3::zeros(),
        precession_rad_s: Vec3::z() * 1.9e-4,
    };
    Arc::new(
        Irregular::new(Definition {
            mu_m3_s2: MU,
            mesh,
            spin,
        })
        .unwrap(),
    )
}
fn ship(r_m: Vec3, v_m_s: Vec3) -> Vehicle {
    let engine = Engine {
        id: "main".into(),
        flow_mg_s: 50_000,
        exhaust_m_s: 2000.,
        capacity_mg: 80_000_000,
    };
    let body = Body {
        r_m,
        v_m_s,
        mass_kg: 1000.,
    };
    Vehicle::new("rock", MU, T, body, engine, 40_000_000).unwrap()
}
fn burn(id: &str, start_us: i64, duration_us: i64, axis: Vec3) -> Burn {
    Burn {
        id: id.into(),
        start_us: T + start_us,
        duration_us,
        reserve_mg: 0,
        power: Power {
            axis: axis.normalize(),
            throttle_ppm: 400_000,
        },
    }
}

#[test]
fn a_craft_flies_the_real_field_at_any_cadence_and_after_a_restart() {
    let rock = asteroid();
    let start = ship(Vec3::new(0., 4600., 0.), Vec3::new(1.02, 0., 0.1));
    let plan = Plan {
        id: "p".into(),
        legs: [
            burn("a", 60_234_567, 4_000_000, Vec3::x()),
            burn("b", 1_800_000_000, 2_345_678, Vec3::new(0.2, -1., 0.4)),
        ]
        .into(),
    };
    let fly = |step: i64, restart: bool| {
        let mut craft = start.clone();
        craft.arm(plan.clone(), T + 1).unwrap();
        let mut records = vec![];
        let mut at = T;
        while at < T + 3_600_000_000 {
            at = (at + step).min(T + 3_600_000_000);
            craft.advance_in(at, rock.as_ref(), &mut records).unwrap();
            if restart {
                craft = bincode::deserialize(&bincode::serialize(&craft).unwrap()).unwrap();
            }
        }
        craft.validate().unwrap();
        assert_eq!(records.len(), 4);
        craft
    };
    let whole = fly(3_600_000_000, false);
    let ticks = fly(49_999, false);
    assert_eq!(fly(7_000_003, false), fly(7_000_003, true));
    let (a, b) = (whole.state().unwrap(), ticks.state().unwrap());
    println!("{:.1e} m apart", (a.r_m - b.r_m).norm());
    assert!((a.r_m - b.r_m).norm() < 1e-5 && (a.v_m_s - b.v_m_s).norm() < 1e-8);
    assert_eq!(whole.spent_mg(), ticks.spent_mg());
    // The shape matters: a point of the same mass sends the craft elsewhere.
    let mut point = start.clone();
    point.arm(plan.clone(), T + 1).unwrap();
    point.advance(T + 3_600_000_000, &mut vec![]).unwrap();
    let miss = (point.state().unwrap().r_m - a.r_m).norm();
    println!("a point mass puts it {miss:.0} m away");
    assert!(miss > 10.);
}

#[test]
fn a_two_body_coast_cannot_turn_into_a_real_one_halfway() {
    let rock = asteroid();
    let mut craft = ship(Vec3::new(0., 4600., 0.), Vec3::x());
    craft.advance(T + 1_000_000, &mut vec![]).unwrap();
    let before = craft.clone();
    assert!(
        craft
            .advance_in(T + 2_000_000, rock.as_ref(), &mut vec![])
            .is_err()
    );
    assert_eq!(craft, before);
    assert!(Flight::new(craft, None).unwrap().around(rock).is_err());
    let other = ship(Vec3::new(0., 4600., 0.), Vec3::x());
    let mut heavy = asteroid().definition().clone();
    heavy.mu_m3_s2 *= 2.;
    let heavy = Arc::new(Irregular::new(heavy).unwrap());
    assert!(Flight::new(other, None).unwrap().around(heavy).is_err());
}

fn view(rock: &Irregular) -> Observation {
    // The target is a few hundred metres ahead on a slightly different path.
    let (r, v) = (Vec3::new(0., 4600., 0.), Vec3::new(1.02, 0., 0.1));
    let far = Body {
        r_m: Vec3::new(700., 4560., 80.),
        v_m_s: Vec3::new(1.01, -0.16, 0.1),
        mass_kg: 1.,
    };
    assert!(rock.ground(T, far.r_m).altitude_m > 500.);
    Observation {
        subject: 1,
        epoch: 1,
        ship: ship(r, v),
        contacts: vec![Contact {
            handle: 7,
            r_m: far.r_m,
            v_m_s: far.v_m_s,
            flux_w_m2: 1.,
        }],
        valid_until: T + 500_000,
        truncated: false,
    }
}

#[test]
fn a_planned_rendezvous_works_when_flown() {
    let rock = asteroid();
    let view = view(&rock);
    let ctx = Context {
        actor: 1,
        generation: Id(4),
        rules: "r".into(),
        content: "c".into(),
    };
    let goal = Rendezvous {
        handle: Id(7),
        offset_rtn_m: Vec3::new(0., -30., 0.),
        lead_us: 5_000_000,
        transfer_us: 1_200_000_000,
        pulse_us: 20_000_000,
        reserve_mg: 1_000_000,
        // Inside the outer radius, so the real ground decides.
        exclusion_m: 1500.,
        corrections: 6,
    };
    let job = |allowance| {
        Controller::new(Trigger::Once { at_us: T })
            .unwrap()
            .issue(ctx.cut(&view).unwrap(), T, None, allowance)
            .unwrap()
            .unwrap()
    };
    let found = goal.solve_in(&job(1_000_000), &ctx, &view, rock.clone());
    println!("{} units of work", found.work);
    let Outcome::Ready(plan) = &found.outcome else {
        panic!("{:?}", found.outcome)
    };
    assert_eq!(
        found,
        goal.solve_in(&job(1_000_000), &ctx, &view, rock.clone())
    );
    // Fly it on ticks, as a server would. The target coasts.
    let target = view.contacts[0].clone();
    let fly = |plan: Plan| {
        let mut craft = view.ship.clone();
        craft.admit(plan, T + 1).unwrap();
        let mut at = T;
        while at < found_end(&goal) {
            at = (at + 49_999).min(found_end(&goal));
            craft.advance_in(at, rock.as_ref(), &mut vec![]).unwrap();
        }
        let seconds = (at - T) as f64 / 1e6;
        let seen = Body {
            r_m: target.r_m,
            v_m_s: target.v_m_s,
            mass_kg: 1.,
        };
        let goal = rock.coast(T, seen, seconds).unwrap();
        let end = craft.state().unwrap();
        (
            end.r_m,
            (end.r_m - goal.r_m).norm(),
            (end.v_m_s - goal.v_m_s).norm(),
        )
    };
    let (_, gap, speed) = fly(plan.plan.clone());
    println!("arrives {gap:.3} m away at {speed:.4} m/s");
    assert!((gap - 30.).abs() < 0.06 && speed < 0.02);
    // The two-body planner is content with its own answer, which ends up elsewhere.
    let Outcome::Ready(naive) = goal.solve(&job(1_000_000), &ctx, &view).outcome else {
        panic!("no two-body answer")
    };
    let miss = (fly(naive.plan).0 - naive.predicted_m).norm();
    println!("the two-body plan ends {miss:.1} m from its goal");
    assert!(miss > 5.);
    // A pilot's forecast of the order agrees with the plan.
    let Action::Arm { plan: order, .. } = plan.action(&view) else {
        panic!("expected a schedule")
    };
    let trace = view
        .forecast_in(Some(rock.as_ref()), Some(order), &[plan.arrival_us])
        .unwrap();
    assert!((trace[0].body.r_m - plan.predicted_m).norm() < 1e-6);
    // A path that must stay outside a ball larger than the orbit is refused.
    let wide = Rendezvous {
        exclusion_m: 4700.,
        ..goal
    };
    let refused = wide.solve_in(&job(1_000_000), &ctx, &view, rock.clone());
    assert!(
        matches!(refused.outcome, Outcome::Rejected(_)),
        "{refused:?}"
    );
}
fn found_end(goal: &Rendezvous) -> i64 {
    T + goal.lead_us + goal.transfer_us
}

#[test]
fn forecasts_do_not_share_a_cache_across_fields() {
    let rock = asteroid();
    let view = view(&rock);
    let ctx = Context {
        actor: 1,
        generation: Id(4),
        rules: "r".into(),
        content: "c".into(),
    };
    let source = ctx.cut(&view).unwrap().source;
    let target = Target {
        handle: Id(7),
        frame: "rock".into(),
        observed_us: T,
        valid_until_us: T + 500_000,
        position_m: view.contacts[0].r_m,
        velocity_m_s: view.contacts[0].v_m_s,
        uncertainty_m: 1.,
        unseen: Some(Unseen {
            velocity_m_s: 0.,
            acceleration_m_s2: 0.,
        }),
    };
    let point = Pursuit {
        flight: Flight::new(view.ship.clone(), None).unwrap(),
        target: Some(target),
    };
    let real = Pursuit {
        flight: point.flight.clone().around(rock.clone()).unwrap(),
        target: point.target.clone(),
    };
    let stages = [Stage {
        at_us: T + 1_800_000_000,
        edit: None,
    }];
    let mut cache = Cache::default();
    let mut run = |p: &Pursuit| cache.run(&source, p, &stages, Limits::default()).unwrap();
    let (a, b, c) = (run(&point), run(&real), run(&real));
    assert_eq!((a.reused, b.reused, c.reused), (0, 0, 1));
    let end = rock.coast(T, view.ship.state().unwrap(), 1800.).unwrap();
    assert!((b.readings[0].own.position_m - end.r_m).norm() < 1e-9);
    assert!((a.readings[0].own.position_m - end.r_m).norm() > 10.);
    let within = |r: &gravity_forecast::flight::View| r.relative.as_ref().unwrap().extrapolation;
    assert!(matches!(
        within(&a.readings[0]),
        Extrapolation::Within { .. }
    ));
    assert_eq!(within(&b.readings[0]), Extrapolation::Unknown);
}
