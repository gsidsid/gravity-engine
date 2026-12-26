//! Several joints of one body breaking in the same step.
use gravity_mechanisms::{
    Cause, Command, Effect, Event, Failure, FieldLoad, FieldSample, Group, Harness, Id, Order,
    Port, Scenario, Simulation, Socket,
};
use gravity_spatial::{Point, Vec3};
use std::collections::BTreeSet;

const STEP_US: i64 = 1000;

fn socket(x: f64) -> Socket {
    Socket {
        kind: "spline".into(),
        offset_m: Point::new(0.6 * x, 0., 0.),
        outward: Vec3::x() * x,
    }
}

/// Rows of parts along x. Part IDs count along a row, then on to the next.
/// The joint between parts n and n+1 has the ID n. Every part fractures at
/// 400 K.
fn rows(count: u64, length: u64) -> Scenario {
    let mut sc: Scenario =
        serde_json::from_str(include_str!("../../../examples/mechanisms/latch.json")).unwrap();
    sc.initial_orders.clear();
    sc.model.harness = Harness::default();
    sc.model.drives.clear();
    let member = sc.model.groups[0].members[0].clone();
    let joint = sc.model.joints[0].clone();
    sc.model.groups.clear();
    sc.model.joints.clear();
    for row in 0..count {
        let mut group = Group {
            members: Vec::new(),
            welds: Vec::new(),
            velocity_m_s: Vec3::new(3., -2., 1.),
            spin_rad_s: Vec3::new(0.02, 0.1, 0.3),
        };
        for k in 0..length {
            let id = row * length + k + 1;
            let mut p = member.clone();
            p.id = id;
            p.position_m = Vec3::new(k as f64 * 1.2, row as f64 * 5., 0.);
            p.dry_kg = 10. + (id % 5) as f64;
            p.core_limit_k = 400.;
            p.failure = Failure::Fracture;
            p.sockets = [(1, socket(1.)), (2, socket(-1.))].into();
            group.members.push(p);
            if k + 1 < length {
                let mut j = joint.clone();
                j.id = id;
                j.ports = [Port(id, 1), Port(id + 1, 2)];
                sc.model.joints.push(j);
                group.welds.push(id);
            }
        }
        sc.model.groups.push(group);
    }
    sc
}

/// Heat the given parts to their limit within one step.
fn fracture(sim: &mut Simulation, parts: impl IntoIterator<Item = u64>) -> Vec<Event> {
    let state = sim.sample().unwrap();
    let loads = parts
        .into_iter()
        .map(|member| FieldLoad {
            member,
            point_m: Point::origin(),
            force_n: Vec3::zeros(),
            torque_nm: Vec3::zeros(),
            heat_mw: 1_000_000_000_000,
        })
        .collect();
    let field = FieldSample::from_snapshot(&state, loads);
    sim.advance_with_fields(sim.now() + STEP_US, &field, &[])
        .unwrap()
}

/// Joint and bodies of each split event, in order.
fn splits(events: &[Event]) -> Vec<(u64, [u64; 2])> {
    events
        .iter()
        .filter_map(|e| match e.effect {
            Effect::Split {
                joint,
                children,
                cause: Cause::Fracture,
                ..
            } => Some((joint, children)),
            _ => None,
        })
        .collect()
}

fn check_balance(sim: &Simulation) {
    let a = sim.audit().unwrap();
    let x = a.exchange;
    assert!(a.mass_residual_kg.abs() < 1e-9);
    assert!(a.momentum_residual_ns.norm() < 1e-8);
    assert!(a.angular_residual_nms.norm() < 1e-4 * a.start.angular_momentum_nms.norm());
    assert!(x.peak_edit_mass_error_kg < 1e-10);
    assert!(x.peak_edit_momentum_error_ns < 1e-9);
    assert!(x.peak_edit_angular_error_nms < 1e-6);
    assert!(x.peak_edit_work_error_j < 1e-6);
}

#[test]
fn a_long_turned_chain_breaks_at_every_joint_in_one_step() {
    let n = 60;
    let mut sim = Simulation::new(rows(1, n).model).unwrap();
    // Turn the chain first, so that its attitude has rounding of its own.
    for _ in 0..5 {
        sim.advance(sim.now() + 16_000, &[]).unwrap();
    }
    let before = sim.sample().unwrap();
    let events = fracture(&mut sim, 1..=n);
    let expected = (1..n).map(|id| (id, [id, id + 1])).collect::<Vec<_>>();
    assert_eq!(splits(&events), expected);
    let after = sim.sample().unwrap();
    assert_eq!(after.bodies.len() as u64, n);
    // One for the failures and one for each joint.
    assert_eq!(after.revision, before.revision + n);
    assert!(after.joints.values().all(|j| j.broken && !j.latched));
    check_balance(&sim);
}

#[test]
fn a_partial_breakup_reports_joints_in_order_and_restores() {
    // The first row loses four joints and the second row loses one.
    let mut sim = Simulation::new(rows(2, 12).model).unwrap();
    let events = fracture(&mut sim, [3, 8, 24]);
    assert_eq!(
        splits(&events),
        [
            (2, [1, 3]),
            (3, [3, 4]),
            (7, [4, 8]),
            (8, [8, 9]),
            (23, [13, 24])
        ]
    );
    let failures = events
        .iter()
        .filter(|e| matches!(e.effect, Effect::Failure { .. }))
        .map(|e| e.id)
        .collect::<BTreeSet<_>>();
    assert!(
        events
            .iter()
            .filter(|e| matches!(e.effect, Effect::Split { .. }))
            .all(|e| failures.contains(&e.parent.unwrap()))
    );
    let bodies = sim.sample().unwrap().bodies;
    let members = bodies.iter().map(|b| b.members.len()).collect::<Vec<_>>();
    assert_eq!(members, [2, 1, 4, 1, 4, 11, 1]);
    check_balance(&sim);

    let saved = sim.cut().unwrap();
    let mut resumed = Simulation::restore(&saved).unwrap();
    assert_eq!(resumed.cut().unwrap(), saved);
    for _ in 0..20 {
        let until = sim.now() + 16_000;
        assert_eq!(
            sim.advance(until, &[]).unwrap(),
            resumed.advance(until, &[]).unwrap()
        );
        assert_eq!(sim.cut().unwrap(), resumed.cut().unwrap());
    }
}

#[test]
fn one_break_gives_the_same_bodies_as_an_order() {
    let model = rows(1, 12).model;
    let mut broken = Simulation::new(model.clone()).unwrap();
    let mut released = Simulation::new(model).unwrap();
    // Only the last part fails, which costs one joint.
    let events = fracture(&mut broken, [12]);
    assert_eq!(splits(&events), [(11, [1, 12])]);
    let at = events[0].at_us;
    let order = Order {
        seq: Id(1),
        command: Command::Detach {
            joint: 11,
            powered: false,
        },
    };
    released.advance(at, &[order]).unwrap();
    released.advance(broken.now(), &[]).unwrap();
    assert_eq!(
        broken.sample().unwrap().bodies,
        released.sample().unwrap().bodies
    );
}
