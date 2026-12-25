use gravity_mechanisms::{
    Boundary, Cause, Command, Effect, Failure, Form, Harness, Id, Order, Phase, Reason, Scenario,
    Simulation,
};
use gravity_spatial::{Point, Vec3};

fn impact() -> Scenario {
    serde_json::from_str(include_str!("../../../examples/mechanisms/impact.json")).unwrap()
}
fn latch() -> Scenario {
    serde_json::from_str(include_str!("../../../examples/mechanisms/latch.json")).unwrap()
}
fn order(seq: u64, command: Command) -> Order {
    Order {
        seq: Id(seq),
        command,
    }
}
fn detach(seq: u64) -> Order {
    order(
        seq,
        Command::Detach {
            joint: 101,
            powered: false,
        },
    )
}

#[test]
fn verified_manifold_selects_the_actual_member_even_when_body_order_flips() {
    for wall in [1, 50] {
        let mut sc = impact();
        sc.model.boundaries[0].id = wall;
        let mut state = Simulation::new(sc.model).unwrap();
        let end = state.now() + 100001;
        let events = state.advance(end, &[detach(1)]).unwrap();
        let snapshot = state.sample().unwrap();
        let first = events
            .iter()
            .find(|e| matches!(e.effect, Effect::Touch { .. }))
            .unwrap();
        let damaged = events
            .iter()
            .find(|e| matches!(e.effect, Effect::Failure { .. }))
            .unwrap();
        let split = events
            .iter()
            .find(|e| matches!(e.effect, Effect::Split { .. }))
            .unwrap();
        let refused = events
            .iter()
            .find(|e| {
                matches!(
                    e.effect,
                    Effect::Refused {
                        reason: Reason::NotAttached
                    }
                )
            })
            .unwrap();
        let mut expected = [22, wall];
        expected.sort();
        assert!(
            matches!(first.effect,Effect::Touch{members,normal,closing_m_s,..}
            if members==expected&&normal.x*(if wall==1{-1.}else{1.})>0.999&&(closing_m_s-5.).abs()<1e-9)
        );
        assert!(matches!(
            damaged.effect,
            Effect::Failure {
                member: 22,
                cause: Cause::EnergyLimit,
                effect: Failure::Fracture,
                ..
            }
        ));
        assert!(matches!(
            split.effect,
            Effect::Split {
                cause: Cause::Fracture,
                ..
            }
        ));
        assert_eq!(first.phase, Phase::Contact);
        assert_eq!(split.phase, Phase::Consequences);
        assert_eq!(refused.phase, Phase::Orders);
        assert!(first.id < damaged.id && damaged.id < split.id && split.id < refused.id);
        assert_eq!(damaged.parent, Some(first.id));
        assert_eq!(split.parent, Some(damaged.id));
        assert_eq!(snapshot.members[&11].damage_j, 0.);
        let absorbed = snapshot.members[&22].damage_j;
        assert!((absorbed - 125.).abs() < 1e-8);
        assert_eq!(snapshot.audit.exchange.contact_heat_j, absorbed);
        assert!((snapshot.audit.exchange.boundary_impulse_ns + 50. * Vec3::x()).norm() < 1e-5);
        assert!(snapshot.audit.energy_residual_j.abs() < 1e-6);
        let fragment = state.cluster(22).unwrap();
        assert_eq!(fragment.parts()[&22].last_contact, Some(first.id));
        assert_eq!(fragment.parts()[&22].damage_j, absorbed);
        assert!(!snapshot.network.links[&Id(1)].enabled);
        assert_eq!(snapshot.contacts.len(), 1);
        assert_eq!(snapshot.contacts[0].episode, first.id);
        let mut reboot = Simulation::restore(&state.cut().unwrap()).unwrap();
        let later = state.advance(end + 10000, &[]).unwrap();
        assert_eq!(later, reboot.advance(end + 10000, &[]).unwrap());
        assert_eq!(state.sample().unwrap(), reboot.sample().unwrap());
        assert!(!later.iter().any(|e| matches!(
            e.effect,
            Effect::Touch { .. } | Effect::Split { .. } | Effect::Failure { .. }
        )));
        assert_eq!(
            state.sample().unwrap().members[&22].last_contact,
            Some(first.id)
        );
    }
}

#[test]
fn simultaneous_planar_impulses_converge_at_the_same_event_time() {
    assert_eq!(latch().model.pgs_iterations, 16);
    let mut previous = f64::INFINITY;
    for passes in [1, 4, 8, 16, 32] {
        let mut sc = impact();
        sc.model.pgs_iterations = passes;
        let mut sim = Simulation::new(sc.model).unwrap();
        let at = sim.now();
        let log = sim.advance(at + 100_001, &[]).unwrap();
        let contact = log
            .iter()
            .find(|e| matches!(e.effect, Effect::Touch { .. }))
            .unwrap();
        assert!((100_000..=100_001).contains(&(contact.at_us - at)));
        let ledger = sim.audit().unwrap();
        let error = (ledger.exchange.boundary_impulse_ns + 50. * Vec3::x()).norm();
        assert!(error < previous, "passes {passes}, error {error}");
        assert!(ledger.energy_residual_j.abs() < 1e-6);
        previous = error;
    }
    assert!(previous < 1e-8);
}

#[test]
fn shock_fractures_a_rated_joint_without_changing_part_strength() {
    let mut sc = impact();
    sc.model.groups[0].members[1].damage_limit_j = 1e6;
    sc.model.joints[0].impulse_limit_ns = 10.;
    let result = sc.run().unwrap();
    assert!(
        result
            .final_state
            .members
            .values()
            .all(|p| p.failure.is_none())
    );
    let link = result.final_state.joints[&101];
    assert!(link.broken && !link.latched);
    assert!((23.0..27.).contains(&link.peak.impulse_ns));
    assert!(result.events.iter().any(|e| matches!(
        e.effect,
        Effect::Split {
            cause: Cause::Overload,
            ..
        }
    )));
}

#[test]
fn both_hits_on_one_compound_arrive_before_either_failure() {
    let mut sc = impact();
    for (i, m) in sc.model.groups[0].members.iter_mut().enumerate() {
        let s = if i == 0 { 1. } else { -1. };
        m.position_m = Vec3::new(-0.4, -s * 0.4, 0.);
        m.sockets.get_mut(&1).unwrap().offset_m = Point::new(0., s * 0.4, 0.);
        m.sockets.get_mut(&1).unwrap().outward = Vec3::y() * s;
        m.damage_limit_j = 5.;
        m.failure = Failure::Fracture;
    }
    sc.model.joints[0].key.as_mut().unwrap().tangents = [Vec3::x(); 2];
    let mut sim = Simulation::new(sc.model).unwrap();
    let log = sim.advance(sim.now() + 100001, &[]).unwrap();
    let impacts = log
        .iter()
        .filter(|e| matches!(e.effect, Effect::Touch { .. }))
        .collect::<Vec<_>>();
    let failures = log
        .iter()
        .filter(|e| matches!(e.effect, Effect::Failure { .. }))
        .collect::<Vec<_>>();
    assert_eq!(impacts.len(), 2);
    assert_eq!(failures.len(), 2);
    assert!(impacts[1].id < failures[0].id);
    assert_eq!(failures[0].at_us, impacts[0].at_us);
    assert_eq!(
        log.iter()
            .filter(|e| matches!(e.effect, Effect::Split { .. }))
            .count(),
        1
    );
    let state = sim.sample().unwrap();
    let damage = state.members.values().map(|p| p.damage_j).sum::<f64>();
    assert!((120.0..=125.0).contains(&damage));
    assert!((damage - state.audit.exchange.contact_heat_j).abs() < 1e-9);
}

#[test]
fn loaded_support_retains_episode_across_split_and_checkpoint() {
    let mut sc = latch();
    sc.model.acceleration_m_s2 = Vec3::new(0., -9.81, 0.);
    let g = &mut sc.model.groups[0];
    g.spin_rad_s = Vec3::zeros();
    g.velocity_m_s = Vec3::zeros();
    for p in &mut g.members {
        p.position_m.y = 0.3;
    }
    sc.model.boundaries.push(Boundary {
        id: 30,
        position_m: Vec3::new(0., -0.1, 0.),
        half_extents_m: Vec3::new(10., 0.1, 10.),
        orientation_xyzw: [0., 0., 0., 1.],
        form: None,
    });
    let mut witness = g.clone();
    witness.welds.clear();
    witness.members.truncate(1);
    witness.members[0].id = 25;
    witness.members[0].position_m.x = 4.;
    sc.model.groups.push(witness);
    let mut sim = Simulation::new(sc.model).unwrap();
    let start = sim.now();
    sim.advance(start + 19000, &[]).unwrap();
    let mut control = sim.clone();
    let old = sim.sample().unwrap();
    assert_eq!(old.contacts.len(), 3);
    sim.advance(start + 20000, &[detach(1)]).unwrap();
    let after = sim.sample().unwrap();
    assert_eq!(after.bodies.len(), 3);
    for (key, p) in &old.members {
        assert_eq!(p.last_contact, after.members[key].last_contact);
    }
    let mut restored = Simulation::restore(&sim.cut().unwrap()).unwrap();
    let end = start + 150000;
    let a = sim.advance(end, &[]).unwrap();
    let b = restored.advance(end, &[]).unwrap();
    assert_eq!(a, b);
    assert_eq!(sim.sample().unwrap(), restored.sample().unwrap());
    control.advance(end, &[]).unwrap();
    let cut = sim.sample().unwrap();
    let parallel = control.sample().unwrap();
    let w = &cut.members[&25];
    assert_eq!(w.last_contact, old.members[&25].last_contact);
    assert!((w.position_m - parallel.members[&25].position_m).norm() < 1e-5);
    for p in cut.members.values() {
        assert!((p.position_m.y - 0.3).abs() < 0.002);
        assert!(p.velocity_m_s.norm() < 0.01);
        assert_eq!(p.last_contact, old.members[&p.id].last_contact);
    }
    assert!(cut.audit.exchange.boundary_impulse_ns.y > 43.);
}

#[test]
fn high_speed_crossing_hits_a_millimeter_wall_but_near_miss_causes_no_damage() {
    for miss in [false, true] {
        let mut sc = impact();
        let g = &mut sc.model.groups[0];
        g.welds.clear();
        g.members.truncate(1);
        let p = &mut g.members[0];
        p.position_m = Vec3::new(-0.5, if miss { 0.131 } else { 0. }, 0.);
        p.form = Some(Form::Sphere { radius_m: 0.03 });
        p.dry_kg = 0.1;
        p.damage_limit_j = 5.;
        g.velocity_m_s.x = 500.;
        let wall = &mut sc.model.boundaries[0];
        wall.position_m.x = 0.;
        wall.half_extents_m = Vec3::new(0.0005, 0.1, 0.1);
        sc.model.harness = Harness::default();
        sc.model.drives.clear();
        sc.model.joints.clear();
        sc.model.cadence_hz = 60;
        let mut sim = Simulation::new(sc.model).unwrap();
        let log = sim.advance(sim.now() + 2500, &[]).unwrap();
        let s = sim.sample().unwrap();
        let part = &s.members[&11];
        if miss {
            assert_eq!(part.damage_j, 0.);
            assert!(log.is_empty());
            assert!(part.position_m.x > 0.7);
        } else {
            assert!(part.position_m.x < 0.);
            assert_eq!(part.failure, Some(Cause::EnergyLimit));
            assert!(part.damage_j > 10000.);
            assert!(log.iter().any(|e| matches!(e.effect, Effect::Touch { .. })));
        }
    }
}
