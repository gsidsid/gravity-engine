use gravity_mechanisms::{
    Boundary, Command, Effect, Group, Harness, Id, Order, Port, Reason, Scenario, Simulation,
    Socket,
};
use gravity_spatial::{Point, Vec3};

fn latch() -> Scenario {
    serde_json::from_str(include_str!("../../../examples/mechanisms/latch.json")).unwrap()
}
fn piston() -> Scenario {
    serde_json::from_str(include_str!("../../../examples/mechanisms/piston.json")).unwrap()
}
fn order(seq: u64, command: Command) -> Order {
    Order {
        seq: Id(seq),
        command,
    }
}
fn dock(seq: u64) -> Order {
    order(seq, Command::Dock { joint: 101 })
}
fn split(seq: u64) -> Order {
    order(
        seq,
        Command::Detach {
            joint: 101,
            powered: false,
        },
    )
}

fn separate() -> Scenario {
    let mut sc = latch();
    sc.initial_orders.clear();
    let g = sc.model.groups.pop().unwrap();
    for member in g.members {
        sc.model.groups.push(Group {
            members: vec![member],
            welds: Vec::new(),
            velocity_m_s: Vec3::zeros(),
            spin_rad_s: Vec3::zeros(),
        });
    }
    sc
}

#[test]
fn docking_measures_port_velocity_spin_key_and_clearance_independently() {
    for expected in [
        Reason::PointSpeed,
        Reason::RelativeSpin,
        Reason::Misaligned,
        Reason::Incompatible,
    ] {
        let mut sc = separate();
        match expected {
            Reason::PointSpeed => {
                // Equal centroid velocities and rates, opposite tip speeds.
                for g in &mut sc.model.groups {
                    g.spin_rad_s = Vec3::z();
                }
            }
            Reason::RelativeSpin => sc.model.groups[1].spin_rad_s = Vec3::x() * 0.07,
            Reason::Misaligned => sc.model.groups[0].members[0].orientation_xyzw = [1., 0., 0., 0.],
            Reason::Incompatible => {
                sc.model.groups[1].members[0]
                    .sockets
                    .get_mut(&1)
                    .unwrap()
                    .kind = "different".into()
            }
            _ => unreachable!(),
        }
        let (sim, log) = Simulation::initialize(sc.model, &[dock(1)]).unwrap();
        assert_eq!(log.len(), 1);
        assert!(
            matches!(log[0].effect,Effect::Refused{reason} if reason==expected),
            "{log:?}"
        );
        let snapshot = sim.sample().unwrap();
        assert_eq!(snapshot.bodies.len(), 2);
        assert!(!snapshot.network.links[&Id(1)].enabled);
        assert_eq!(snapshot.revision, 0);
        assert_eq!(snapshot.audit.energy_residual_j, 0.);
    }
    let mut sc = separate();
    sc.model.groups[1].members[0].position_m.x = 0.1;
    assert!(Simulation::new(sc.model).is_err());
}

#[test]
fn inelastic_capture_moves_exactly_the_lost_energy_to_the_two_members() {
    let mut sc = separate();
    sc.model.groups[0].velocity_m_s.x = 0.05;
    sc.model.groups[1].velocity_m_s.x = -0.05;
    let (state, events) = Simulation::initialize(sc.model, &[dock(1)]).unwrap();
    let end = state.sample().unwrap();
    let lost = 0.5 * 5. * 0.1_f64.powi(2);
    assert!(
        matches!(events[0].effect,Effect::Joined{speed_m_s,heat_j,..} if (heat_j-lost).abs()<1e-14&&(speed_m_s-0.1).abs()<1e-14)
    );
    assert_eq!(end.bodies.len(), 1);
    assert!(end.bodies[0].velocity_m_s.norm() < 1e-15);
    assert!(end.audit.energy_residual_j.abs() < 1e-9);
    assert!((end.audit.exchange.capture_heat_j - lost).abs() < 1e-14);
    assert!(end.network.links[&Id(1)].enabled);
    for m in end.members.values() {
        assert!((m.core_k - (290. + 0.5 * lost / 400.)).abs() < 1e-10);
    }
}

#[test]
fn power_and_gas_pause_together_on_cut_and_resume_at_the_remaining_fraction() {
    let mut sc = piston();
    let group = &mut sc.model.groups[0];
    group.spin_rad_s = Vec3::zeros();
    let p = sc.model.joints[0].piston.as_mut().unwrap();
    p.dose_mg = 250003;
    p.charge_nj = 50_000_000_011;
    p.pump_nj = 5_000_000_013;
    let full = *p;
    let (mut s, _) = sc.start().unwrap();
    let start = s.now();
    s.advance(start + 333, &[split(2)]).unwrap();
    let before = s.sample().unwrap();
    assert_eq!(before.joints[&101].filled_us, 333);
    assert!(before.joints[&101].pending && !before.joints[&101].ready);
    assert_eq!(before.audit.current.chamber_mg, full.dose_mg * 333 / 1000);
    assert_eq!(before.audit.current.chamber_nj, full.charge_nj * 333 / 1000);
    assert_eq!(before.audit.exchange.pump_nj, full.pump_nj * 333 / 1000);
    let mut resumed = Simulation::restore(&s.cut().unwrap()).unwrap();
    let log = resumed.advance(start + 1333, &[dock(3)]).unwrap();
    assert!(log.iter().any(|e| matches!(
        e.effect,
        Effect::Waiting {
            joint: 101,
            reason: Reason::MissingSupply
        }
    )));
    let rejoined = resumed.sample().unwrap();
    assert_eq!(rejoined.network.ports, before.network.ports);
    assert_eq!(
        rejoined.network.links[&Id(2)].residual,
        before.network.links[&Id(2)].residual
    );
    assert!(rejoined.joints[&101].latched);
    assert_eq!(rejoined.joints[&101].filled_us, 333);
    resumed.advance(start + 1999, &[]).unwrap();
    assert_eq!(resumed.sample().unwrap().joints[&101].filled_us, 999);
    let log = resumed.advance(start + 2500, &[]).unwrap();
    assert!(
        log.iter()
            .any(|e| matches!(e.effect, Effect::Charged { joint: 101, .. })
                && e.at_us == start + 2000)
    );
    let after = resumed.sample().unwrap();
    assert_eq!(after.audit.current.chamber_mg, full.dose_mg);
    assert_eq!(after.audit.current.chamber_nj, full.charge_nj);
    assert_eq!(after.audit.exchange.pump_nj, full.pump_nj);
    assert_eq!(after.audit.gas_residual_mg, 0);
    assert_eq!(after.audit.electrical_residual_nj, 0);
    assert!(after.audit.energy_residual_j.abs() < 1e-8);
}

#[test]
fn metering_does_not_shift_an_assembly_into_a_boundary() {
    let mut sc = piston();
    let g = &mut sc.model.groups[0];
    g.spin_rad_s = Vec3::zeros();
    g.velocity_m_s = Vec3::zeros();
    sc.model.boundaries.push(Boundary {
        id: 3,
        half_extents_m: Vec3::new(0.1, 1., 1.),
        position_m: Vec3::new(1.553, 0., 0.),
        orientation_xyzw: [0., 0., 0., 1.],
        form: None,
    });
    let (mut sim, _) = sc.start().unwrap();
    let initial = sim.sample().unwrap();
    let log = sim.advance(sim.now() + 1000, &[]).unwrap();
    assert!(log.iter().any(|e| matches!(
        e.effect,
        Effect::Waiting {
            reason: Reason::MovingMassClearance,
            ..
        }
    )));
    let state = sim.sample().unwrap();
    assert_eq!(state.audit.current, initial.audit.current);
    assert_eq!(state.network.ports, initial.network.ports);
    assert!(state.contacts.is_empty());
}

#[test]
fn multiple_controllers_obey_shared_feed_priority_and_end_of_lease() {
    let mut sc = latch();
    let mut rival = sc.model.drives[0];
    rival.id = 92;
    rival.force_n = -rival.force_n;
    rival.meter.as_mut().unwrap().priority = 7;
    sc.model.drives.push(rival);
    sc.model
        .harness
        .network
        .links
        .get_mut(&Id(1))
        .unwrap()
        .per_sec = 2_500_000_000;
    sc.initial_orders.push(order(
        2,
        Command::Drive {
            drive: 92,
            level_ppm: 500000,
            duration_us: 5000,
        },
    ));
    sc.initial_orders[0] = order(
        1,
        Command::Drive {
            drive: 91,
            level_ppm: 500000,
            duration_us: 3150,
        },
    );
    let (mut state, _) = sc.start().unwrap();
    let epoch = state.now();
    let log = state.advance(epoch + 6000, &[]).unwrap();
    assert!(log.iter().any(|e| matches!(
        e.effect,
        Effect::Supplied {
            drive: 92,
            on: true
        }
    ) && e.at_us == epoch + 3150));
    let s = state.sample().unwrap();
    assert_eq!(s.drives[&91].consumed_nj, 3150 * 2500);
    assert_eq!(s.drives[&92].consumed_nj, 1850 * 2500);
    assert_eq!(s.audit.electrical_residual_nj, 0);
    assert!((s.audit.exchange.external_impulse_ns.x - 0.065).abs() < 1e-10);
}

#[test]
fn invalid_matters_roll_back_whole_request_and_declared_seal_is_one_shot() {
    let sc = latch();
    let (mut sim, _) = sc.start().unwrap();
    let before = sim.cut().unwrap();
    let at = sim.now();
    let unknown = order(5, Command::Prime { joint: 0 });
    for (time, orders) in [
        (at, vec![split(2)]),
        (at + 2000, vec![split(2), dock(2)]),
        (at + 2000, vec![split(2), unknown]),
        (at + 2000, vec![dock(1)]),
    ] {
        assert!(sim.advance(time, &orders).is_err());
        assert_eq!(sim.cut().unwrap(), before);
    }
    let tape = [dock(3), split(2)];
    let events = sim.advance(at + 2000, &tape).unwrap();
    assert!(matches!(events[0].effect, Effect::Split { .. }));
    assert!(matches!(events[1].effect, Effect::Joined { .. }));
    let after = sim.cut().unwrap();
    let mut resumed = Simulation::restore(&after).unwrap();
    assert!(resumed.advance(at + 3000, &tape).is_err());
    assert_eq!(resumed.cut().unwrap(), after);
    assert!(Simulation::restore(&after[..after.len() - 1]).is_err());
    let mut trailing = after;
    trailing.push(0);
    assert!(Simulation::restore(&trailing).is_err());
}

#[test]
fn reordered_hardware_and_lease_sequences_preserve_tape_and_solver_results() {
    let sc = piston();
    let expected = sc.run().unwrap();
    let mut reversed = sc.clone();
    reversed.model.groups[0].members.reverse();
    for seg in &mut reversed.segments {
        seg.orders.reverse();
    }
    let result = reversed.run().unwrap();
    assert_eq!(result, expected);
    let mut incomplete = sc.clone();
    incomplete.model.harness.gates.remove(&Id(2));
    assert!(incomplete.start().is_err());
    let mut mismatched = sc.clone();
    mismatched
        .model
        .harness
        .network
        .ports
        .get_mut(&Id(3))
        .unwrap()
        .dimension = "nJ".into();
    assert!(mismatched.start().is_err());
    let mut invalid = sc.clone();
    invalid.model.joints[0].piston.as_mut().unwrap().fill_us = 0;
    assert!(invalid.start().is_err());
    let mut malformed = sc;
    malformed.model.groups[0].velocity_m_s.x = f64::NAN;
    assert!(malformed.start().is_err());
}

fn long_tree(n: u64) -> Scenario {
    let mut sc = latch();
    sc.initial_orders.clear();
    sc.model.harness = Harness::default();
    sc.model.drives.clear();
    let joint = sc.model.joints[0].clone();
    let g = &mut sc.model.groups[0];
    g.spin_rad_s = Vec3::new(0.1, 0.3, -0.2);
    let member = g.members[0].clone();
    sc.model.joints.clear();
    g.welds.clear();
    g.members.clear();
    for id in 1..=n {
        let mut p = member.clone();
        p.id = id;
        p.position_m = Vec3::new((id as f64 - 0.5 * (n + 1) as f64) * 1.2, 0., 0.);
        p.sockets.insert(
            2,
            Socket {
                kind: "spline".into(),
                offset_m: Point::new(-0.6, 0., 0.),
                outward: -Vec3::x(),
            },
        );
        g.members.push(p);
        if id < n {
            let mut j = joint.clone();
            j.id = id;
            j.ports = [Port(id, 1), Port(id + 1, 2)];
            sc.model.joints.push(j);
            g.welds.push(id);
        }
    }
    sc
}

#[test]
fn sixty_four_member_tree_separates_into_sixteen_rigid_sections_and_recaptures() {
    let n = 64;
    let sc = long_tree(n);
    let mut shuffled = sc.clone();
    shuffled.model.groups[0].members.reverse();
    shuffled.model.groups[0].welds.reverse();
    shuffled.model.joints.reverse();
    let (mut a, _) = sc.start().unwrap();
    let (mut b, _) = shuffled.start().unwrap();
    let mut actions = (4..n)
        .step_by(4)
        .map(|i| {
            order(
                i,
                Command::Detach {
                    joint: i,
                    powered: false,
                },
            )
        })
        .collect::<Vec<_>>();
    let at = a.now() + 100;
    let facts = a.advance(at, &actions).unwrap();
    actions.reverse();
    assert_eq!(b.advance(at, &actions).unwrap(), facts);
    assert_eq!(a.sample().unwrap(), b.sample().unwrap());
    assert_eq!(a.sample().unwrap().bodies.len(), 16);
    let seal = Simulation::restore(&a.cut().unwrap()).unwrap();
    let relatch = (4..n)
        .step_by(4)
        .map(|i| order(n + i, Command::Dock { joint: i }))
        .collect::<Vec<_>>();
    let mut b = seal;
    assert_eq!(
        a.advance(at + 1, &relatch).unwrap(),
        b.advance(at + 1, &relatch).unwrap()
    );
    let result = a.sample().unwrap();
    assert_eq!(result.bodies.len(), 1);
    assert_eq!(result.bodies[0].members.len(), 64);
    assert_eq!(result.revision, 30);
    assert!(result.audit.exchange.peak_edit_angular_error_nms < 1e-5);
    assert!(result.audit.exchange.peak_edit_work_error_j < 1e-6);
}

#[cfg(feature = "radiation")]
#[test]
fn optional_two_node_material_keeps_cooling_after_structural_release() {
    use gravity_mechanisms::Heat;
    let mut sc = latch();
    let group = &mut sc.model.groups[0];
    group.members[0].heat = Heat::Radiating(gravity_environment::Thermal {
        skin_k: 540.,
        core_k: 290.,
        skin_j_k: 100.,
        core_j_k: 80.,
        conductance_w_k: 10.,
        radiating_m2: 0.5,
    });
    group.members[0].core_limit_k = 292.;
    let mut sim = Simulation::new(sc.model).unwrap();
    let at = sim.now();
    sim.advance(at + 10000, &[split(1)]).unwrap();
    let mut replay = Simulation::restore(&sim.cut().unwrap()).unwrap();
    let events = sim.advance(at + 150000, &[]).unwrap();
    assert_eq!(events, replay.advance(at + 150000, &[]).unwrap());
    let a = sim.sample().unwrap();
    assert!(a.audit.exchange.emitted_j > 100.);
    assert!(a.members[&11].core_k > 292.);
    assert!(a.members[&11].failure.is_some());
    assert!(a.audit.heat_residual_j.abs() < 1e-6);
}
