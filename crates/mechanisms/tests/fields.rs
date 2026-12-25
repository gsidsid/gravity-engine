use gravity_mechanisms::{
    Cause, Effect, FieldLoad, FieldSample, FieldTape, Harness, Id, Report, Scenario, Simulation,
};
use gravity_spatial::{Point, Vec3};

fn exposure() -> FieldTape {
    serde_json::from_str(include_str!("../../../examples/mechanisms/exposure.json")).unwrap()
}

fn load(member: u64) -> FieldLoad {
    FieldLoad {
        member,
        point_m: Point::origin(),
        force_n: Vec3::zeros(),
        torque_nm: Vec3::zeros(),
        heat_mw: 0,
    }
}

fn sample(sim: &Simulation, loads: Vec<FieldLoad>) -> FieldSample {
    FieldSample::from_snapshot(&sim.sample().unwrap(), loads)
}

#[test]
fn three_sections_keep_mass_spin_and_field_exposure_through_a_thermal_break() {
    for hz in [60, 240, 1_000, 4_000] {
        let mut tape = exposure();
        tape.scenario.model.cadence_hz = hz;
        let report = tape.run().unwrap();
        let at = report.initial.at_us;
        let failed = report
            .events
            .iter()
            .find(|e| {
                matches!(
                    e.effect,
                    Effect::Failure {
                        member: 22,
                        cause: Cause::CoreLimit,
                        ..
                    }
                )
            })
            .unwrap();
        assert_eq!(failed.at_us - at, 20_000);
        let splits = report
            .events
            .iter()
            .filter(|e| {
                matches!(
                    e.effect,
                    Effect::Split {
                        cause: Cause::Fracture,
                        ..
                    }
                )
            })
            .collect::<Vec<_>>();
        assert_eq!(splits.len(), 2);
        assert!(
            splits
                .iter()
                .all(|e| e.parent == Some(failed.id) && e.at_us == failed.at_us)
        );
        let unpowered = report
            .events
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
        assert!(unpowered.id > splits[1].id && unpowered.at_us == failed.at_us);
        let s = report.final_state;
        assert_eq!(s.bodies.len(), 3);
        assert!(!s.network.links[&Id(1)].enabled);
        assert_eq!(s.network.ports[&Id(3)].units, 1_000_000);
        assert_eq!(s.members[&22].core_k, 315.);
        assert_eq!(s.members[&11].core_k, 290.000125);
        let ix = 10. * (0.3_f64.powi(2) + 0.2_f64.powi(2)) / 3.;
        for (body, force) in s.bodies.iter().zip([-180., -90., -30.]) {
            let v = 20. - 250. * 0.02 / 30. + force * 0.03 / 10.;
            let spin =
                20. + 2. * 0.02 / (3. * ix) + if body.id == 22 { 2. * 0.03 / ix } else { 0. };
            assert!((body.mass_kg - 10.).abs() < 1e-10);
            assert!((body.velocity_m_s - Vec3::x() * v).norm() < 1e-9);
            assert!((body.spin_rad_s - Vec3::x() * spin).norm() < 1e-9);
        }
        let a = s.audit;
        assert_eq!(a.exchange.external_heat_nj, 10_000_000_000_000);
        assert_eq!(a.exchange.electronics_nj, 50_000_000);
        assert!((a.exchange.external_impulse_ns + Vec3::x() * 14.).norm() < 1e-10);
        assert!((a.exchange.external_moment_nms - Vec3::x() * 0.1).norm() < 1e-10);
        assert!(a.energy_residual_j.abs() < 1e-7 && a.heat_residual_j.abs() < 1e-7);
        assert!(a.angular_residual_nms.norm() < 1e-8 && a.momentum_residual_ns.norm() < 1e-8);
        assert_eq!(a.gas_residual_mg, 0);
        assert_eq!(a.electrical_residual_nj, 0);
        assert_eq!(report.trace[0].audit.exchange, a.exchange);
    }
}

#[test]
fn restored_fields_replay_once_and_do_not_leak_into_a_coast() {
    let tape = exposure();
    let expected = tape.run().unwrap();
    let (mut s, mut log) = tape.start().unwrap();
    for (segment, observation) in tape.scenario.segments.iter().zip(&tape.inputs) {
        let mut branch = Simulation::restore(&s.cut().unwrap()).unwrap();
        let end = branch.now() + segment.duration_us;
        let step = |state: &mut Simulation| match observation {
            Some(obs) => state
                .advance_with_fields(end, obs, &segment.orders)
                .unwrap(),
            None => state.advance(end, &segment.orders).unwrap(),
        };
        let facts = step(&mut branch);
        assert_eq!(facts, step(&mut s));
        assert_eq!(s.cut().unwrap(), branch.cut().unwrap());
        log.extend(facts);
        s = branch;
    }
    assert_eq!(s.sample().unwrap(), expected.final_state);
    assert_eq!(log, expected.events);
}

#[test]
fn reexposure_follows_the_connected_components_and_provider_errors_discard_the_step() {
    let tape = exposure();
    let (mut state, _) = tape.start().unwrap();
    let before = state.cut().unwrap();
    let end = state.now() + 50_000;
    let observation = tape.inputs[0].clone().unwrap();
    let provider = |sim: &Simulation| -> Result<FieldSample, String> {
        let loads = if sim.body_of(22) == sim.body_of(11) {
            observation.loads.clone()
        } else {
            vec![FieldLoad {
                heat_mw: 250_000_000,
                ..load(33)
            }]
        };
        Ok(sample(sim, loads))
    };
    let rejected = |sim: &Simulation| {
        if sim.body_of(22) != sim.body_of(11) {
            return Err("provider geometry unavailable".to_string());
        }
        provider(sim)
    };
    assert!(state.advance_with_provider(end, &rejected, &[]).is_err());
    assert_eq!(before, state.cut().unwrap());
    let mut branch = Simulation::restore(&before).unwrap();
    let log = state.advance_with_provider(end, &provider, &[]).unwrap();
    assert_eq!(
        log,
        branch.advance_with_provider(end, &provider, &[]).unwrap()
    );
    assert_eq!(state.cut().unwrap(), branch.cut().unwrap());
    let final_state = state.sample().unwrap();
    assert_eq!(final_state.members[&22].core_k, 300.);
    assert_eq!(final_state.members[&33].core_k, 308.75);
    assert_eq!(
        final_state.audit.exchange.external_heat_nj,
        11_500_000_000_000
    );
    assert!((final_state.audit.exchange.external_impulse_ns.x + 5.).abs() < 1e-10);
    assert!(final_state.audit.heat_residual_j.abs() < 1e-7);
    assert!(final_state.audit.energy_residual_j.abs() < 1e-7);
}

#[test]
fn field_load_above_the_rating_severs_at_the_first_open_instant() {
    let mut tape = exposure();
    tape.scenario.initial_orders.clear();
    tape.scenario.model.joints[0].force_limit_n = 40.;
    let (mut sim, _) = tape.start().unwrap();
    let at = sim.now();
    let obs = sample(
        &sim,
        vec![FieldLoad {
            force_n: Vec3::x() * -900.,
            ..load(11)
        }],
    );
    let log = sim.advance_with_fields(at + 1_000, &obs, &[]).unwrap();
    let limit = log
        .iter()
        .find(|e| {
            matches!(e.effect,
                Effect::Overload {joint: 101, load} if (load.force_n-600.).abs()<1e-8
            )
        })
        .unwrap();
    assert_eq!(limit.at_us, at + 1);
    let s = sim.sample().unwrap();
    assert!(s.joints[&101].broken);
    assert!(s.joints[&102].latched);
    assert_eq!(s.bodies.len(), 2);
    assert!((s.audit.exchange.external_impulse_ns.x + 0.9).abs() < 1e-10);
}

fn single(spin: f64) -> Simulation {
    let mut sc: Scenario = exposure().scenario;
    sc.model.groups[0].members.truncate(1);
    sc.model.groups[0].welds.clear();
    sc.model.groups[0].spin_rad_s = Vec3::z() * spin;
    sc.model.groups[0].velocity_m_s = Vec3::zeros();
    sc.model.groups[0].members[0].position_m = Vec3::zeros();
    let a = std::f64::consts::FRAC_1_SQRT_2;
    sc.model.groups[0].members[0].orientation_xyzw = [0., 0., a, a];
    sc.model.harness = Harness::default();
    sc.model.drives.clear();
    sc.model.joints.clear();
    Simulation::new(sc.model).unwrap()
}

#[test]
fn force_is_inertial_and_the_moment_arm_rotates_with_the_member() {
    let mut sim = single(0.);
    let fields = sample(
        &sim,
        vec![FieldLoad {
            point_m: Point::new(0.3, 0., 0.),
            force_n: Vec3::x() * 20.,
            torque_nm: Vec3::z(),
            ..load(11)
        }],
    );
    sim.advance_with_fields(sim.now() + 500, &fields, &[])
        .unwrap();
    let s = sim.sample().unwrap();
    let b = &s.bodies[0];
    // The rotated arm is +0.3 m along Y, giving 1 - 6 = -5 N·m.
    assert!((b.spin_rad_s + 0.003 * Vec3::z()).norm() < 1e-10);
    assert!((b.velocity_m_s - 0.001 * Vec3::x()).norm() < 1e-10);
    assert!((s.audit.exchange.external_moment_nms.z + 0.0025).abs() < 1e-12);

    let mut tumbling = single(30.);
    let fields = sample(
        &tumbling,
        vec![FieldLoad {
            force_n: Vec3::x() * 20.,
            ..load(11)
        }],
    );
    tumbling
        .advance_with_fields(tumbling.now() + 150_000, &fields, &[])
        .unwrap();
    let s = tumbling.sample().unwrap();
    assert!((s.bodies[0].velocity_m_s - 0.3 * Vec3::x()).norm() < 1e-10);
    assert!((s.bodies[0].spin_rad_s - 30. * Vec3::z()).norm() < 1e-9);
}

#[test]
fn malformed_and_stale_observations_cannot_modify_a_sealed_branch() {
    let tape = exposure();
    let (mut sim, _) = tape.start().unwrap();
    let bytes = sim.cut().unwrap();
    let end = sim.now() + 10_000;
    for issue in 0..8 {
        let mut obs = tape.inputs[0].clone().unwrap();
        match issue {
            0 => obs.frame += 1,
            1 => obs.at_us -= 1,
            2 => obs.revision += 1,
            3 => obs.loads[0].member = 99,
            4 => obs.loads[0].member = 22,
            5 => obs.loads[1].heat_mw = 1_000_000_000_001,
            6 => obs.loads[1].torque_nm.z = f64::NAN,
            _ => obs.loads[1].point_m.x = f64::INFINITY,
        };
        assert!(sim.advance_with_fields(end, &obs, &[]).is_err());
        assert_eq!(sim.cut().unwrap(), bytes);
    }
    let mut short = tape.clone();
    short.inputs.pop();
    assert!(short.run().is_err());
    let mut wrong = tape;
    wrong.version += 1;
    assert!(wrong.start().is_err());
}

#[test]
fn inert_samples_preserve_solver_cuts_and_legacy_scenario_reports() {
    let mut tape = exposure();
    let expected = tape.scenario.run().unwrap();
    let (mut a, _) = tape.start().unwrap();
    let mut b = Simulation::restore(&a.cut().unwrap()).unwrap();
    let inert = sample(&a, vec![load(33), load(22), load(11)]);
    let end = a.now() + 50_000;
    assert_eq!(
        a.advance(end, &[]).unwrap(),
        b.advance_with_fields(end, &inert, &[]).unwrap()
    );
    assert_eq!(a.cut().unwrap(), b.cut().unwrap());
    tape.inputs[0] = Some(inert);
    assert_eq!(tape.run().unwrap(), expected);
}

#[test]
fn an_expiring_provider_renews_between_cadence_edges_without_extrapolation() {
    let mut sim = single(0.);
    let at = sim.now();
    let provider = |s: &Simulation| {
        let mut f = sample(s, vec![]);
        if s.now() < at + 271 {
            f.valid_until_us = at + 271;
            f.loads.push(FieldLoad {
                force_n: Vec3::x() * 20.,
                heat_mw: 1234,
                ..load(11)
            });
        }
        Ok(f)
    };
    let held = provider(&sim).unwrap();
    let bytes = sim.cut().unwrap();
    assert!(sim.advance_with_fields(at + 272, &held, &[]).is_err());
    assert_eq!(sim.cut().unwrap(), bytes);
    sim.advance_with_provider(at + 1_000, &provider, &[])
        .unwrap();
    let s = sim.sample().unwrap();
    assert_eq!(s.steps, 2);
    assert_eq!(s.audit.exchange.external_heat_nj, 1234 * 271);
    assert!((s.audit.exchange.external_impulse_ns.x - 20. * 0.000271).abs() < 1e-12);
}

#[test]
fn incident_heat_above_the_exact_json_range_roundtrips_as_decimal_nanojoules() {
    let mut tape = exposure();
    tape.inputs[0].as_mut().unwrap().loads[1].heat_mw = 900_000_000_001;
    let report = tape.run().unwrap();
    let value = report.final_state.audit.exchange.external_heat_nj;
    assert_eq!(value, 900_000_000_001 * 50_000);
    assert!(value > 1 << 53);
    let mut encoded = serde_json::to_value(&report).unwrap();
    assert_eq!(
        encoded["final_state"]["audit"]["exchange"]["external_heat_nj"],
        value.to_string()
    );
    let recovered: Report = serde_json::from_value(encoded.clone()).unwrap();
    assert_eq!(recovered.final_state.audit.exchange.external_heat_nj, value);
    encoded["final_state"]["audit"]["exchange"]["external_heat_nj"] = "001".into();
    assert!(serde_json::from_value::<Report>(encoded).is_err());
}

#[test]
fn fracture_during_a_transfer_keeps_each_fraction_on_its_physical_owner() {
    use gravity_mechanisms::{Command, Failure, Order, Reason};
    for hz in [60, 4000, 16000] {
        let mut sc: Scenario =
            serde_json::from_str(include_str!("../../../examples/mechanisms/piston.json")).unwrap();
        sc.model.cadence_hz = hz;
        let source = &mut sc.model.groups[0].members[1];
        source.core_limit_k = 291.;
        source.failure = Failure::Fracture;
        let (mut sim, _) = sc.start().unwrap();
        let at = sim.now();
        let field = sample(
            &sim,
            vec![FieldLoad {
                heat_mw: 800_000_000,
                ..load(22)
            }],
        );
        let release = Order {
            seq: Id(2),
            command: Command::Detach {
                joint: 101,
                powered: true,
            },
        };
        let facts = sim
            .advance_with_fields(at + 1000, &field, &[release])
            .unwrap();
        let failure = facts
            .iter()
            .find(|e| matches!(e.effect, Effect::Failure { member: 22, .. }))
            .unwrap();
        assert_eq!(failure.at_us, at + 500);
        assert!(facts.iter().any(|e| matches!(
            e.effect,
            Effect::Refused {
                reason: Reason::NotAttached
            }
        )));
        let s = sim.sample().unwrap();
        assert_eq!(s.members[&22].core_k, 292.);
        assert_eq!(s.bodies.len(), 2);
        assert!((s.members[&11].mass_kg - 14.625).abs() < 1e-12);
        assert!((s.members[&22].mass_kg - 23.375).abs() < 1e-12);
        assert_eq!(s.joints[&101].filled_us, 500);
        assert!(s.joints[&101].broken && !s.joints[&101].pending);
        assert!(s.network.links.values().all(|l| !l.enabled));
        assert_eq!(s.audit.current.chamber_mg, 125_000);
        assert_eq!(s.audit.current.gas_mg, 875_000);
        assert_eq!(s.audit.current.chamber_nj, 25_000_000_000);
        assert_eq!(s.audit.exchange.pump_nj, 2_500_000_000);
        assert_eq!(s.audit.exchange.stroke_nj, 0);
        assert_eq!(s.audit.exchange.external_heat_nj, 800_000_000_000);
        assert_eq!(s.audit.gas_residual_mg, 0);
        assert_eq!(s.audit.electrical_residual_nj, 0);
        let mut branch = Simulation::restore(&sim.cut().unwrap()).unwrap();
        branch.advance(at + 3000, &[]).unwrap();
        let later = branch.sample().unwrap();
        assert_eq!(later.network, s.network);
        assert_eq!(later.audit.current.chamber_mg, s.audit.current.chamber_mg);
        assert_eq!(
            later.audit.exchange.external_heat_nj,
            s.audit.exchange.external_heat_nj
        );
    }
}

#[test]
fn a_force_through_the_datum_of_an_offset_hull_exchanges_orbit_and_spin_once() {
    use gravity_mechanisms::Form;
    let mut model = exposure().scenario.model;
    model.drives.clear();
    model.harness = Harness::default();
    model.joints.clear();
    let g = &mut model.groups[0];
    g.welds.clear();
    g.members.truncate(1);
    g.velocity_m_s = Vec3::zeros();
    g.spin_rad_s = Vec3::zeros();
    let mut vertices_m = vec![];
    for x in [-0.4, 0.4] {
        for y in [-0.2, 0.4] {
            for z in [-0.2, 0.2] {
                vertices_m.push(Point::new(x, y, z));
            }
        }
    }
    g.members[0].form = Some(Form::Convex { vertices_m });
    g.members[0].position_m = Vec3::zeros();
    let mut sim = Simulation::new(model).unwrap();
    assert!((sim.sample().unwrap().bodies[0].center_m.y - 0.1).abs() < 1e-10);
    let field = sample(
        &sim,
        vec![FieldLoad {
            force_n: Vec3::x() * 20.,
            ..load(11)
        }],
    );
    sim.advance_with_fields(sim.now() + 1_000, &field, &[])
        .unwrap();
    let s = sim.sample().unwrap();
    // A 2 N·m torque about the center supplies +0.002 N·m·s of spin.
    // The center's translation contributes -0.002 N·m·s about the origin.
    assert!((s.bodies[0].spin_rad_s.z - 0.0024).abs() < 1e-9);
    assert!(s.audit.exchange.external_moment_nms.norm() < 1e-10);
    assert!(s.audit.current.angular_momentum_nms.norm() < 1e-9);
    assert!(s.audit.energy_residual_j.abs() < 1e-8);
}
