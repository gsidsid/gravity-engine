use gravity_mechanisms::{
    Cause, Command, Effect, Failure, Heat, Id, Order, Phase, Reason, Scenario, Simulation,
};
use gravity_spatial::{Vec3, rotation};

fn load(name: &str) -> Scenario {
    let file = match name {
        "latch" => include_str!("../../../examples/mechanisms/latch.json"),
        "piston" => include_str!("../../../examples/mechanisms/piston.json"),
        "overload" => include_str!("../../../examples/mechanisms/overload.json"),
        "impact" => include_str!("../../../examples/mechanisms/impact.json"),
        _ => unreachable!(),
    };
    serde_json::from_str(file).unwrap()
}
fn action(seq: u64, command: Command) -> Order {
    Order {
        seq: Id(seq),
        command,
    }
}
fn release(seq: u64, powered: bool) -> Order {
    action(
        seq,
        Command::Detach {
            joint: 101,
            powered,
        },
    )
}
fn dock(seq: u64) -> Order {
    action(seq, Command::Dock { joint: 101 })
}

#[test]
fn all_recordings_resume_with_the_same_results_events_and_counters() {
    for name in ["piston", "latch", "impact", "overload"] {
        let sc = load(name);
        let batch = sc.run().unwrap();
        let (mut sim, mut log) = sc.start().unwrap();
        assert_eq!(batch.initial, sim.sample().unwrap());
        for (i, segment) in sc.segments.iter().enumerate() {
            let bytes = sim.cut().unwrap();
            let mut resumed = Simulation::restore(&bytes).unwrap();
            assert_eq!(resumed.cut().unwrap(), bytes);
            let end = sim.now() + segment.duration_us;
            let facts = sim.advance(end, &segment.orders).unwrap();
            assert_eq!(
                resumed.advance(end, &segment.orders).unwrap(),
                facts,
                "{name} phase {i}"
            );
            assert_eq!(sim.sample().unwrap(), batch.trace[i]);
            assert_eq!(
                sim.cut().unwrap(),
                resumed.cut().unwrap(),
                "{name} phase {i}"
            );
            log.extend(facts);
            sim = resumed;
        }
        assert_eq!(batch.final_state, sim.sample().unwrap());
        assert_eq!(batch.events, log);
        let a = sim.audit().unwrap();
        assert_eq!(a.gas_residual_mg, 0);
        assert_eq!(a.electrical_residual_nj, 0);
        assert!(a.heat_residual_j.abs() < 1e-7);
        assert!(a.exchange.peak_edit_mass_error_kg < 1e-10);
        assert!(a.exchange.peak_edit_momentum_error_ns < 1e-10);
        assert!(a.exchange.peak_edit_angular_error_nms < 1e-9);
        assert!(a.exchange.peak_edit_work_error_j < 1e-8);
    }
}

#[test]
fn split_preserves_subthreshold_drift_and_spin_across_slow_solver_time() {
    let mut sc = load("latch");
    sc.model.cadence_hz = 60;
    let g = &mut sc.model.groups[0];
    g.velocity_m_s = Vec3::new(0.03, -0.02, 0.01);
    g.spin_rad_s = Vec3::new(0.04, 0., 0.);
    let (mut sim, _) = Simulation::initialize(sc.model, &[release(1, false)]).unwrap();
    let start = sim.sample().unwrap();
    sim.advance(sim.now() + 3_000_000, &[]).unwrap();
    let mut resumed = Simulation::restore(&sim.cut().unwrap()).unwrap();
    let end = start.at_us + 10_000_000;
    sim.advance(end, &[dock(2)]).unwrap();
    resumed.advance(end, &[dock(2)]).unwrap();
    let a = sim.sample().unwrap();
    assert_eq!(resumed.sample().unwrap(), a);
    assert!(a.joints[&101].latched);
    for (&id, p) in &a.members {
        assert!(
            (p.position_m - start.members[&id].position_m - 10. * p.velocity_m_s).norm() < 1e-10
        );
        assert!((rotation(p.attitude_xyzw).unwrap().angle() - 0.4).abs() < 1e-11);
    }
    assert!((a.bodies[0].spin_rad_s.x - 0.04).abs() < 1e-12);
}

#[test]
fn all_stages_inherit_the_parent_field_at_high_rate_without_double_ignition() {
    let mut sc = load("latch");
    sc.model.groups[0].spin_rad_s = Vec3::new(95., 0., 0.);
    sc.model.cadence_hz = 10_000;
    let mut sim = Simulation::new(sc.model).unwrap();
    let start = sim.sample().unwrap();
    let n = 80;
    for i in 0..n {
        let a = sim
            .advance(sim.now() + 100, &[release(2 * i + 1, false)])
            .unwrap();
        assert_eq!(a.len(), 1);
        let split = sim.sample().unwrap();
        assert_eq!(split.bodies.len(), 2);
        assert!(!split.network.links[&Id(1)].enabled);
        let b = sim.advance(sim.now() + 100, &[dock(2 * i + 2)]).unwrap();
        assert!(matches!(b[0].effect,Effect::Joined{heat_j,..} if heat_j<1e-8));
        if i % 17 == 0 {
            sim = Simulation::restore(&sim.cut().unwrap()).unwrap();
        }
    }
    let end = sim.sample().unwrap();
    assert_eq!(end.revision, n * 2);
    assert_eq!(end.steps, n * 2);
    assert_eq!(end.last_event, n * 2);
    assert!(end.joints[&101].latched && end.network.links[&Id(1)].enabled);
    assert_eq!(start.bodies[0].members, end.bodies[0].members);
    assert!(end.audit.angular_residual_nms.norm() < 1e-7);
    assert!(end.audit.momentum_residual_ns.norm() < 1e-8);
    assert!(end.audit.energy_residual_j.abs() < 1e-6);
    let pose = rotation(end.members[&11].attitude_xyzw).unwrap();
    assert!((pose.angle() - n as f64 * 200e-6 * 95.).abs() < 1e-9);
}

#[test]
fn metered_partition_depletion_and_exact_order_expiry() {
    let sc = load("latch");
    let report = sc.run().unwrap();
    let a = report.final_state.audit;
    assert_eq!(a.exchange.electronics_nj, (10000 + 13000 + 8000) * 2500);
    assert_eq!(a.current.bus_nj, a.start.bus_nj - a.exchange.electronics_nj);
    assert!((a.exchange.external_impulse_ns.x - 1.55).abs() < 1e-10);
    assert_eq!(report.trace[0].drives[&91].level_ppm, 500_000);
    assert!(!report.trace[0].drives[&91].supplied);
    assert!(report.trace[1].drives[&91].supplied);
    assert_eq!(report.final_state.drives[&91].level_ppm, 0);
    let mut sc = load("latch");
    sc.model
        .harness
        .network
        .ports
        .get_mut(&Id(1))
        .unwrap()
        .units = 4183 * 2500 + 2400;
    let (mut sim, _) = sc.start().unwrap();
    let at = sim.now();
    let events = sim.advance(at + 9500, &[]).unwrap();
    assert!(events.iter().any(|e| e.at_us == at + 4183
        && matches!(
            e.effect,
            Effect::Supplied {
                drive: 91,
                on: false
            }
        )));
    let state = sim.sample().unwrap();
    assert_eq!(state.audit.current.bus_nj, 2400);
    assert_eq!(state.audit.exchange.electronics_nj, 4183 * 2500);
    assert!((state.audit.exchange.external_impulse_ns.x - 50. * 4183e-6).abs() < 1e-10);
    assert_eq!(state.audit.electrical_residual_nj, 0);
}

#[test]
fn piston_closes_its_gas_and_work_balance_and_stays_empty_after_cut() {
    let sc = load("piston");
    let (mut sim, _) = sc.start().unwrap();
    let epoch = sim.now();
    sim.advance(epoch + 1000, &[]).unwrap();
    let wet = sim.sample().unwrap();
    assert_eq!(wet.audit.current.gas_mg, 750_000);
    assert_eq!(wet.audit.current.chamber_mg, 250_000);
    assert_eq!(wet.audit.current.chamber_nj, 50_000_000_000);
    assert!(wet.joints[&101].ready);
    assert_eq!(wet.members[&11].mass_kg, 14.75);
    assert_eq!(wet.members[&22].mass_kg, 23.25);
    assert!((wet.audit.exchange.pump_work_j + wet.audit.exchange.pump_heat_j - 5.).abs() < 1e-12);
    let events = sim.advance(epoch + 5000, &[release(2, true)]).unwrap();
    assert!(events.iter().any(
        |e| matches!(e.effect,Effect::Split{work_j,heat_j,impulse_on_second_ns,..}
        if (work_j-32.).abs()<1e-10&&(heat_j-18.).abs()<1e-10&&impulse_on_second_ns.norm()>20.)
    ));
    let released = sim.sample().unwrap();
    assert!(!released.joints[&101].ready);
    assert_eq!(released.audit.current.spent_mg, 250_000);
    assert_eq!(released.audit.current.chamber_mg, 0);
    assert_eq!(released.audit.current.chamber_nj, 0);
    assert_eq!(released.audit.exchange.stroke_nj, 50_000_000_000);
    assert_eq!(released.audit.electrical_residual_nj, 0);
    assert_eq!(released.network.links[&Id(2)].residual, 15000);
    let mut sim = Simulation::restore(&sim.cut().unwrap()).unwrap();
    let calls = sim
        .advance(
            epoch + 6000,
            &[release(3, true), action(4, Command::Prime { joint: 101 })],
        )
        .unwrap();
    assert!(calls.iter().any(|e| matches!(
        e.effect,
        Effect::Refused {
            reason: Reason::NotAttached
        }
    )));
    let more = sim.advance(epoch + 7000, &[]).unwrap();
    assert!(more.iter().any(|e| matches!(
        e.effect,
        Effect::Waiting {
            reason: Reason::MissingSupply,
            ..
        }
    )));
    assert_eq!(sim.network(), &released.network);
    assert_eq!(
        sim.audit().unwrap().exchange.stroke_nj,
        released.audit.exchange.stroke_nj
    );
}

#[test]
fn low_pump_work_and_missing_inputs_do_not_create_free_motion_or_partial_delivery() {
    for case in 0..3 {
        let mut sc = load("piston");
        let mut reason = Reason::MissingSupply;
        match case {
            0 => {
                sc.model
                    .harness
                    .network
                    .ports
                    .get_mut(&Id(3))
                    .unwrap()
                    .units = 0
            }
            1 => {
                sc.model
                    .harness
                    .network
                    .ports
                    .get_mut(&Id(1))
                    .unwrap()
                    .units = 0
            }
            _ => {
                sc.model.joints[0].piston.as_mut().unwrap().pump_nj = 1;
                reason = Reason::PumpWork;
            }
        }
        let (mut sim, _) = sc.start().unwrap();
        let before = sim.sample().unwrap();
        let events = sim.advance(sim.now() + 2000, &[release(2, true)]).unwrap();
        let after = sim.sample().unwrap();
        assert!(
            events
                .iter()
                .any(|e| matches!(e.effect,Effect::Waiting{reason:r,..} if r==reason))
        );
        assert!(events.iter().any(|e| matches!(
            e.effect,
            Effect::Refused {
                reason: Reason::Uncharged
            }
        )));
        assert_eq!(after.network.ports, before.network.ports);
        assert!(after.joints[&101].latched);
        assert_eq!(after.audit.current.mass_kg, before.audit.current.mass_kg);
        assert_eq!(after.audit.exchange.pump_nj, 0);
    }
}

#[test]
fn insulated_limit_at_an_exact_microsecond_is_stable_across_cadence_and_restore() {
    for hz in [60, 240, 1_000, 5_000, 10_000, 100_000] {
        let mut sc = load("latch");
        sc.model.cadence_hz = hz;
        let m = &mut sc.model.groups[0].members[0];
        m.heat = Heat::Insulated {
            temperature_k: 290.,
            capacity_j_k: 2.5,
        };
        m.core_limit_k = 290.01;
        let (mut state, _) = sc.start().unwrap();
        let at = state.now();
        let mut unbroken = Simulation::restore(&state.cut().unwrap()).unwrap();
        state.advance(at + 9_999, &[]).unwrap();
        assert_eq!(state.sample().unwrap().members[&11].failure, None);
        let mut restored = Simulation::restore(&state.cut().unwrap()).unwrap();
        for sim in [&mut state, &mut restored, &mut unbroken] {
            let log = sim.advance(at + 12_000, &[]).unwrap();
            let limit = log
                .iter()
                .find(|e| {
                    matches!(
                        e.effect,
                        Effect::Failure {
                            member: 11,
                            cause: Cause::CoreLimit,
                            ..
                        }
                    )
                })
                .unwrap();
            assert_eq!(limit.at_us, at + 10_000, "cadence {hz}");
            assert_eq!(sim.audit().unwrap().exchange.electronics_nj, 25_000_000);
        }
        assert_eq!(state.cut().unwrap(), restored.cut().unwrap());
    }
}

#[test]
fn exact_thermal_limit_precedes_new_control_and_follows_the_member() {
    let mut sc = load("latch");
    let m = &mut sc.model.groups[0].members[0];
    m.heat = Heat::Insulated {
        temperature_k: 290.,
        capacity_j_k: 2.5,
    };
    m.core_limit_k = 290.0123454;
    m.failure = Failure::Fracture;
    let (mut sim, _) = sc.start().unwrap();
    let at = sim.now();
    let rejected = action(
        2,
        Command::Drive {
            drive: 91,
            level_ppm: 1_000_000,
            duration_us: 1000,
        },
    );
    let events = sim.advance(at + 12_346, &[rejected]).unwrap();
    let state = sim.sample().unwrap();
    assert_eq!(state.members[&11].failure, Some(Cause::CoreLimit));
    assert_eq!(state.members[&22].failure, None);
    assert_eq!(state.audit.exchange.electronics_nj, 12_346 * 2500);
    assert!(!state.network.links[&Id(1)].enabled);
    assert!(state.joints[&101].broken);
    assert!(matches!(
        events[0].effect,
        Effect::Failure { member: 11, .. }
    ));
    assert!(events.iter().all(|e| e.at_us == at + 12_346));
    assert_eq!(events[0].phase, Phase::Consequences);
    assert!(matches!(
        events[1].effect,
        Effect::Split {
            cause: Cause::Fracture,
            ..
        }
    ));
    assert_eq!(events[1].parent, Some(events[0].id));
    assert!(events.iter().any(|e| matches!(
        e.effect,
        Effect::Refused {
            reason: Reason::Failed
        }
    )));
}

#[test]
fn rotating_overload_has_an_independent_first_crossing_and_inherited_point_motion() {
    let inertia = 20. * ((0.4_f64.powi(2) + 0.3_f64.powi(2)) / 3. + 0.6_f64.powi(2));
    let alpha = 300. / inertia;
    let t = ((215_f64 / 6.).powi(2) - alpha.powi(2)).sqrt().sqrt() / alpha;
    let us = (t * 1e6).ceil() as i64;
    for hz in [60, 120, 240, 1000, 5000] {
        let mut sc = load("overload");
        sc.model.cadence_hz = hz;
        let (mut sim, _) = sc.start().unwrap();
        let at = sim.now();
        let log = sim.advance(at + us + 100, &[]).unwrap();
        let overload = log
            .iter()
            .find(|e| matches!(e.effect, Effect::Overload { joint: 101, .. }))
            .unwrap();
        assert_eq!(overload.at_us, at + us);
        let a = sim.sample().unwrap();
        assert!(a.joints[&101].broken);
        assert_eq!(a.bodies.len(), 2);
        for body in &a.bodies {
            assert!((body.spin_rad_s.z - alpha * us as f64 * 1e-6).abs() < 1e-8);
            assert!((body.velocity_m_s.norm() - body.spin_rad_s.z * 0.6).abs() < 1e-9);
        }
        assert_eq!(a.audit.exchange.electronics_nj, us as u64 * 2500);
        assert!(a.audit.energy_residual_j.abs() < 1e-7);
    }
}
