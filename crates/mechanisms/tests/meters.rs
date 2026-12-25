use gravity_contact::query::{Purpose, Query};
use gravity_mechanisms::{Command, Effect, Id, Order, Reason, Scenario, Simulation};
use gravity_spatial::{Point, Vec3};

fn piston() -> Scenario {
    serde_json::from_str(include_str!("../../../examples/mechanisms/piston.json")).unwrap()
}

#[test]
fn a_rejected_pressure_operation_does_not_freeze_another_assembly() {
    let mut sc = piston();
    let mut duplicate = sc.model.groups[0].clone();
    for part in &mut duplicate.members {
        part.id += 20;
        part.position_m.y += 10.;
    }
    duplicate.welds = vec![202];
    sc.model.groups.push(duplicate);
    let mut joint = sc.model.joints[0].clone();
    joint.id = 202;
    for port in &mut joint.ports {
        port.0 += 20;
    }
    let p = joint.piston.as_mut().unwrap();
    p.gas.0 += 10;
    p.energy.0 += 10;
    sc.model.joints.push(joint);
    let h = &mut sc.model.harness;
    for (id, p) in h.network.ports.clone() {
        let new = Id(id.0 + 10);
        h.network.ports.insert(new, p);
        h.mounts.insert(new, h.mounts[&id] + 20);
    }
    for (id, mut l) in h.network.links.clone() {
        let new = Id(id.0 + 10);
        l.from.0 += 10;
        l.to.0 += 10;
        h.network.links.insert(new, l);
        h.gates.insert(new, 202);
    }
    sc.model.joints[0].piston.as_mut().unwrap().pump_nj = 1;
    sc.initial_orders.push(Order {
        seq: Id(2),
        command: Command::Prime { joint: 202 },
    });
    let (mut sim, _) = sc.start().unwrap();
    let before = sim.sample().unwrap();
    let events = sim.advance(sim.now() + 1000, &[]).unwrap();
    assert!(events.iter().any(|e| matches!(
        e.effect,
        Effect::Waiting {
            joint: 101,
            reason: Reason::PumpWork
        }
    )));
    assert!(
        events
            .iter()
            .any(|e| matches!(e.effect, Effect::Charged { joint: 202, .. }))
    );
    let after = sim.sample().unwrap();
    assert!(!after.joints[&101].ready && after.joints[&202].ready);
    assert_eq!(after.network.ports[&Id(1)], before.network.ports[&Id(1)]);
    assert_eq!(after.network.ports[&Id(3)], before.network.ports[&Id(3)]);
    assert_eq!(after.audit.gas_residual_mg, 0);
    assert_eq!(after.audit.electrical_residual_nj, 0);
    assert_eq!(after.audit.current.chamber_mg, 250_000);
}

#[test]
fn a_scarce_measured_dose_stops_at_the_last_fully_supplied_microsecond() {
    for hz in [60, 1000, 4000, 16000] {
        let mut sc = piston();
        sc.model.cadence_hz = hz;
        sc.model
            .harness
            .network
            .ports
            .get_mut(&Id(3))
            .unwrap()
            .units = 249_999;
        let (mut sim, _) = sc.start().unwrap();
        let epoch = sim.now();
        sim.advance(epoch + 2_000, &[]).unwrap();
        let stalled = sim.sample().unwrap();
        let latch = stalled.joints[&101];
        assert_eq!(latch.filled_us, 999);
        assert_eq!(latch.waiting, Some(Reason::MissingSupply));
        assert!(!latch.ready && latch.pending);
        assert_eq!(stalled.audit.current.chamber_mg, 249_750);
        assert_eq!(stalled.audit.current.gas_mg, 249);
        assert_eq!(stalled.audit.current.chamber_nj, 49_950_000_000);
        assert_eq!(stalled.audit.gas_residual_mg, 0);
        assert_eq!(stalled.audit.electrical_residual_nj, 0);
        // The last missing unit cannot force unrelated bodies to run
        // at one million Hz when no connected inventory could supply it.
        assert!(stalled.steps < 50, "cadence {hz}, {} steps", stalled.steps);
    }
}

#[test]
fn a_waiting_final_quantum_resumes_on_the_first_microsecond_after_rejoin() {
    let mut sc = piston();
    sc.model.cadence_hz = 60;
    sc.model.groups[0].spin_rad_s = Vec3::zeros();
    let (mut sim, _) = sc.start().unwrap();
    let epoch = sim.now();
    sim.advance(
        epoch + 999,
        &[Order {
            seq: Id(2),
            command: Command::Detach {
                joint: 101,
                powered: false,
            },
        }],
    )
    .unwrap();
    let arrived = epoch + 2_000_999;
    sim.advance(
        arrived,
        &[Order {
            seq: Id(3),
            command: Command::Dock { joint: 101 },
        }],
    )
    .unwrap();
    let held = sim.sample().unwrap();
    assert!(held.steps < 130);
    assert!(held.joints[&101].latched);
    assert_eq!(held.joints[&101].filled_us, 999);
    assert_eq!(held.audit.current.chamber_mg, 249_750);
    let mut replay = Simulation::restore(&sim.cut().unwrap()).unwrap();
    let events = sim.advance(arrived + 10_000, &[]).unwrap();
    assert_eq!(events, replay.advance(arrived + 10_000, &[]).unwrap());
    let completed = events
        .iter()
        .find(|e| matches!(e.effect, Effect::Charged { joint: 101, .. }))
        .unwrap();
    assert_eq!(completed.at_us, arrived + 1);
    let state = sim.sample().unwrap();
    assert_eq!(state.audit.current.chamber_mg, 250_000);
    assert_eq!(state.audit.gas_residual_mg, 0);
    assert_eq!(state.audit.electrical_residual_nj, 0);
    assert_eq!(sim.cut().unwrap(), replay.cut().unwrap());
}

#[test]
fn a_fractional_link_stops_subdividing_when_no_battery_can_power_one_quantum() {
    let mut sc: Scenario =
        serde_json::from_str(include_str!("../../../examples/mechanisms/latch.json")).unwrap();
    sc.model.cadence_hz = 120;
    sc.model.groups[0].spin_rad_s = Vec3::zeros();
    let net = &mut sc.model.harness.network;
    net.ports.get_mut(&Id(1)).unwrap().units = 10_001;
    net.links.get_mut(&Id(1)).unwrap().per_sec += 17;
    let (mut sim, _) = sc.start().unwrap();
    let at = sim.now();
    let events = sim.advance(at + 62_000, &[]).unwrap();
    let stopped = events
        .iter()
        .find(|e| {
            matches!(
                e.effect,
                Effect::Supplied {
                    drive: 91,
                    on: false
                }
            )
        })
        .unwrap();
    assert_eq!(stopped.at_us, at + 4);
    let state = sim.sample().unwrap();
    assert!(state.steps < 20);
    assert_eq!(state.audit.exchange.electronics_nj, 10_000);
    assert_eq!(state.audit.current.bus_nj, 1);
    assert_eq!(state.audit.electrical_residual_nj, 0);
    assert_eq!(state.network.links[&Id(1)].residual, 54_000);
}

#[test]
fn query_reads_only_current_rigid_owners_and_rejects_a_stale_frame() {
    let sc = piston();
    let mut s = Simulation::new(sc.model).unwrap();
    let mut q = Query {
        frame: 17,
        at_us: s.now(),
        layer_mask: 1,
        purpose: Purpose::Physical,
        exclude: None,
        cap: 10,
    };
    let origin = Point::new(4., 0., 0.);
    let ray = |state: &Simulation, q| state.ray(q, origin, -Vec3::x(), 10.);
    let active = ray(&s, q).unwrap();
    assert_eq!(active.hits.len(), 1);
    assert_eq!(active.hits[0].id, 11);
    s.advance(
        s.now() + 1,
        &[Order {
            seq: Id(1),
            command: Command::Detach {
                joint: 101,
                powered: false,
            },
        }],
    )
    .unwrap();
    assert!(ray(&s, q).is_err());
    q.at_us = s.now();
    let split = ray(&s, q).unwrap();
    assert_eq!(
        split.hits.iter().map(|h| h.id).collect::<Vec<_>>(),
        vec![22, 11]
    );
    let restored = Simulation::restore(&s.cut().unwrap()).unwrap();
    let replay = ray(&restored, q).unwrap();
    assert_eq!(replay.hits[0].distance_m, split.hits[0].distance_m);
}

#[test]
fn geometry_time_and_pressure_inputs_reject_unsafe_ranges() {
    let mut sc = piston();
    sc.model.pgs_iterations = 0;
    assert!(sc.start().is_err());
    sc.model.pgs_iterations = 65;
    assert!(sc.start().is_err());
    sc.model.pgs_iterations = 1;
    sc.model.extra_solver_iterations = 65;
    assert!(sc.start().is_err());
    sc.model.extra_solver_iterations = 0;
    sc.model
        .harness
        .network
        .links
        .get_mut(&Id(1))
        .unwrap()
        .per_sec = 1 << 53;
    assert!(sc.start().is_err());
    let mut sc = piston();
    sc.model.groups[0].members[0].position_m.x = 0.75;
    assert!(sc.start().is_err());
    let mut sc = piston();
    sc.model.groups[0].members[0].orientation_xyzw = [0.; 4];
    assert!(sc.start().is_err());
    let mut sc = piston();
    sc.model.epoch_us = i64::MAX - 1;
    assert!(sc.run().is_err());
}
