mod common;
use common::*;
use gravity_aero::{Control, Effect, Failure, Jet, Providers, Simulation, Steering, ThermalLink};
use gravity_dynamics::PointMass;
use gravity_environment::{Air, RotatingAir};
use gravity_spatial::{Rotation, Vec3, canonical, rotation};

const ZERO: PointMass = PointMass(0.);
fn air(rho: f64) -> RotatingAir {
    RotatingAir {
        origin: Air {
            density_kg_m3: rho,
            sound_m_s: 320.,
            temperature_k: 300.,
            velocity_m_s: Vec3::zeros(),
            until_us: i64::MAX,
        },
        omega_rad_s: Vec3::zeros(),
    }
}
fn sources(air: &RotatingAir) -> Providers<'_> {
    Providers {
        gravity: &ZERO,
        air,
    }
}

#[test]
fn vacuum_rocket_equation_and_last_fractional_microsecond() {
    let mut sc = isolated();
    sc.initial.fuel_mg = 100_000_001;
    let initial = 0.000001 * sc.initial.fuel_mg as f64 + 1400.;
    let expected = 2900. * (initial / 1400.).ln();
    let mut flight = sc.start().unwrap();
    let start = flight.now();
    let cmd = Control {
        throttle_ppm: 1_000_000,
        ..Default::default()
    };
    let events = flight
        .advance_in(start + 5_000_000, &cmd, sources(&air(0.)))
        .unwrap();
    assert_eq!(events[1].effect, Effect::FuelExhausted);
    assert_eq!(events[1].at_us - start, 4_166_667);
    let frame = flight.sample().unwrap();
    assert_eq!(frame.mass_kg, 1400.);
    assert!((frame.velocity_m_s - Vec3::x() * expected).norm() < 1e-9);
    assert_eq!(flight.balance().unwrap().spent_mg, sc.initial.fuel_mg);
    assert!(flight.balance().unwrap().momentum_residual_ns.norm() < 1e-6);
}

#[test]
fn analytic_quadratic_drag_and_integrated_stagnation_heat() {
    let mut sc = isolated();
    let f = sc.model.craft.cells[0].facet.as_mut().unwrap();
    f.curve.truncate(1);
    f.curve[0].drag = 1.;
    f.area_m2 = 2.;
    f.heat_coefficient = 0.001;
    sc.initial.velocity_m_s = Vec3::x() * 230.;
    let (mass, initial, dt) = (1500., 230_f64, 2.);
    let beta = 1. / mass;
    let end = initial / (1. + beta * initial * dt);
    let distance = (initial / end).ln() / beta;
    let heat = 0.002 * (initial.powi(2) - end.powi(2)) / (2. * beta);
    for hz in [60, 120, 240] {
        sc.model.cadence_hz = hz;
        let mut sim = sc.start().unwrap();
        sim.advance_in(
            sim.now() + 2_000_000,
            &Control::default(),
            sources(&air(1.)),
        )
        .unwrap();
        let r = sim.sample().unwrap();
        assert!((r.velocity_m_s.x - end).abs() < 1e-8);
        assert!((r.position_m.x - sc.initial.position_m.x - distance).abs() < 1e-7);
        let b = sim.balance().unwrap();
        assert!((b.flux.aerodynamic_j - heat).abs() < 1e-5);
        assert!(b.heat_residual_j.abs() < 1e-6);
    }
}

#[test]
fn commanded_gimbal_slews_and_transmits_finite_off_axis_torque() {
    let mut sc = isolated();
    sc.model.craft.gimbal_rate_rad_s = 0.2;
    let mut sim = sc.start().unwrap();
    let cmd = Control {
        throttle_ppm: 100_000,
        gimbal_rad: [0., 0.15],
        ..Default::default()
    };
    let start = sim.now();
    sim.advance_in(start + 500_000, &cmd, sources(&air(0.)))
        .unwrap();
    let s = sim.sample().unwrap();
    assert!((s.gimbal_rad[1] - 0.1).abs() < 1e-10);
    let expected = -1.4 * 6960. * (1. - 0.1_f64.cos()) / 0.2;
    let balance = sim.balance().unwrap();
    assert!((balance.flux.external_torque_nms.z - expected).abs() < 1e-7);
    assert!(balance.spin_residual_nms.norm() < 1e-9 && s.spin_rad_s.z < 0.);
    assert!(balance.flux.transported_spin_nms.z < 0.);
}

#[test]
fn angular_momentum_energy_and_attitude_of_an_asymmetric_free_body() {
    let mut sc = isolated();
    sc.initial.spin_rad_s = Vec3::new(0.3, 0.8, -0.6);
    sc.model.craft.members[0].half_extents_m = Vec3::new(2., 0.7, 0.5);
    sc.model.craft.members[0].orientation_xyzw = Some(canonical(&Rotation::from_scaled_axis(
        Vec3::new(0.1, 0.3, -0.7),
    )));
    sc.model.cadence_hz = 240;
    let mut sim = sc.start().unwrap();
    let s = sim.sample().unwrap();
    assert!(s.inertia_kg_m2[(0, 1)].abs() > 1.);
    sim.advance(sim.now() + 10_000_000, &Control::default())
        .unwrap();
    let t = sim.sample().unwrap();
    assert_eq!(s.angular_momentum_nms, t.angular_momentum_nms);
    let initial = s.angular_momentum_nms.dot(&s.spin_rad_s) * 0.5;
    let final_e = t.angular_momentum_nms.dot(&t.spin_rad_s) * 0.5;
    assert!(((final_e - initial) / initial).abs() < 1e-9);
    assert!((t.spin_rad_s - s.spin_rad_s).norm() > 0.1);
    assert!((rotation(t.attitude_xyzw).unwrap().norm() - 1.).abs() < 1e-12);
}

#[test]
fn wheel_bank_conserves_spin_and_energy_then_loses_power() {
    let mut sc = isolated();
    let w = sc.model.craft.wheel.as_mut().unwrap();
    w.energy_mj = 1_500_001;
    w.power_mw = 10_000_000;
    w.momentum_nms = 20.;
    let rotor = w.rotor_inertia_kg_m2;
    let mut sim = sc.start().unwrap();
    let start = sim.now();
    let cmd = Control {
        steering: Steering::Manual(Vec3::z()),
        ..Default::default()
    };
    let events = sim
        .advance_in(start + 400_000, &cmd, sources(&air(0.)))
        .unwrap();
    let end = sim.sample().unwrap();
    assert!(events.iter().any(|e| e.effect == Effect::WheelLimited));
    assert!(
        events
            .iter()
            .any(|e| e.effect == Effect::BatteryExhausted && e.at_us - start == 150_001)
    );
    assert_eq!(end.battery_mj, 0.);
    assert!(!end.wheel_available);
    assert!(end.angular_momentum_nms.norm() < 1e-10);
    assert!((end.wheel_body_nms.z + 20.).abs() < 1e-10);
    let kinetic = 0.5 * end.spin_rad_s.z.powi(2) * end.inertia_kg_m2[(2, 2)]
        + 0.5 * end.wheel_body_nms.norm_squared() / rotor;
    let spent = 1500.001;
    assert!((spent - sim.balance().unwrap().stored_heat_change_j - kinetic).abs() < 1e-6);
    let before = end.spin_rad_s;
    sim.advance_in(
        start + 500_000,
        &Control {
            steering: Steering::Rate(Vec3::zeros()),
            ..Default::default()
        },
        sources(&air(0.)),
    )
    .unwrap();
    assert!((before - sim.sample().unwrap().spin_rad_s).norm() < 1e-10);
}

#[test]
fn common_feed_balances_mismatched_outlets_and_rejects_overbooking() {
    let mut sc = isolated();
    let jet = Jet {
        slot: 1,
        axis: Vec3::y(),
        flow_limit_ppm: 50_000,
        offset_m: Vec3::x(),
        exhaust_m_s: 1500.,
    };
    sc.model.craft.jets = vec![
        jet,
        Jet {
            slot: 0,
            axis: -Vec3::y(),
            offset_m: -Vec3::x(),
            exhaust_m_s: 3000.,
            ..jet
        },
    ];
    let mut sim = sc.start().unwrap();
    let mut cmd = Control::default();
    cmd.jets_ppm[1] = 50_000;
    cmd.jets_ppm[0] = 25_000;
    let start = sim.now();
    sim.advance_in(start + 100_000, &cmd, sources(&air(0.)))
        .unwrap();
    let p = sim.sample().unwrap();
    assert!(p.velocity_m_s.norm() < 1e-12 && p.spin_rad_s.z > 0.1);
    assert!((p.propulsion_body_nm.z - 3600.).abs() < 1e-8);
    assert!((sim.balance().unwrap().flux.external_torque_nms.z - 360.).abs() < 1e-8);
    assert_eq!(sim.vehicle().spent_mg(), 180000);
    let saved = sim.cut().unwrap();
    // A cut of 0.1.0 starts with the version of its model.
    let mut old = saved[4..].to_vec();
    assert_eq!(old[..4], [1, 0, 0, 0]);
    let refused = |cut: &[u8]| Simulation::restore(cut).err().unwrap();
    assert!(refused(&old).contains("version 1"));
    old.truncate(3);
    assert!(refused(&old).contains("truncated"));
    cmd.throttle_ppm = 925_001;
    assert!(sim.advance(start + 200_000, &cmd).is_err());
    assert_eq!(sim.cut().unwrap(), saved);
    cmd.throttle_ppm = 925_000;
    sim.advance_in(start + 200_000, &cmd, sources(&air(0.)))
        .unwrap();
    assert_eq!(sim.vehicle().spent_mg(), 2_580_000);
    assert!(sim.sample().unwrap().velocity_m_s.x > 4.);
}

#[test]
fn progressive_ablation_then_thermal_soak_with_ordered_edges() {
    let mut sc = isolated();
    sc.initial.velocity_m_s = Vec3::x() * 100.;
    let k = &mut sc.model.craft.cells[0];
    k.skin_j_k = 100.;
    k.core_j_k = 100.;
    k.skin_limit_k = 293.;
    k.failure = Failure::LoseFacet;
    k.coating = Some(gravity_aero::Coating {
        mass_kg: 0.001,
        activation_k: 291.,
        latent_j_kg: 100_000.,
        inertia_radius_m: 0.5,
    });
    let p = k.facet.as_mut().unwrap();
    p.curve.truncate(1);
    p.curve[0].drag = 0.;
    p.heat_coefficient = 0.001;
    p.area_m2 = 1.;
    let mut sim = sc.start().unwrap();
    let t = sim.now();
    let events = sim
        .advance_in(t + 500_000, &Control::default(), sources(&air(1.)))
        .unwrap();
    assert!(matches!(events[0].effect, Effect::AblationBegan { .. }));
    assert!(matches!(events[1].effect, Effect::CoatingExhausted { .. }));
    assert!(matches!(events[2].effect, Effect::ThermalLimit { .. }));
    for (e, dt) in events.iter().zip([100000, 200000, 400000]) {
        assert!((e.at_us - t - dt).abs() <= 1);
    }
    let balance = sim.balance().unwrap();
    assert_eq!(balance.latent_j, 100.);
    assert!(balance.heat_residual_j.abs() < 1e-7);
    assert_eq!(sim.sample_in(sources(&air(1.))).unwrap().aerodynamic_w, 0.);
    // A separate test pack has no coating. Its hot skin continues to heat
    // the connected core after it enters vacuum.
    let k = &mut sc.model.craft.cells[0];
    k.coating = None;
    k.skin_limit_k = 2000.;
    k.conductance_w_k = 100.;
    let mut second = k.clone();
    second.id = 2;
    second.facet = None;
    second.core_limit_k = 290.15;
    second.failure = Failure::DisconnectFeed;
    sc.model.craft.cells.push(second);
    sc.model.craft.thermal_links.push(ThermalLink {
        cells: [2, 1],
        conductance_w_k: 100.,
    });
    let mut sim = sc.start().unwrap();
    let pulse = sim
        .advance_in(t + 200_000, &Control::default(), sources(&air(1.)))
        .unwrap();
    assert!(pulse.is_empty());
    let facts = sim
        .advance_in(t + 3_000_000, &Control::default(), sources(&air(0.)))
        .unwrap();
    assert_eq!(facts.len(), 1);
    assert!(matches!(
        facts[0].effect,
        Effect::ThermalLimit { cell: 2, .. }
    ));
    assert!(facts[0].at_us > t + 200_000 && !sim.vehicle().connected());
    assert!(sim.balance().unwrap().heat_residual_j.abs() < 1e-6);
    let mut reversed = sc.clone();
    reversed.model.craft.cells.reverse();
    let mut other = reversed.start().unwrap();
    other
        .advance_in(t + 200_000, &Control::default(), sources(&air(1.)))
        .unwrap();
    other
        .advance_in(t + 3_000_000, &Control::default(), sources(&air(0.)))
        .unwrap();
    assert_eq!(sim.cut().unwrap(), other.cut().unwrap());
}

#[test]
fn independent_overpressure_and_invalid_field_roll_back_whole_request() {
    let mut sc = isolated();
    sc.model.acceleration_bound_m_s2 = 11.;
    let mut s = sc.start().unwrap();
    let before = s.cut().unwrap();
    let full = Control {
        throttle_ppm: 1_000_000,
        ..Default::default()
    };
    assert!(s.advance(s.now() + 100_000, &full).is_err());
    let mut air = air(0.);
    air.origin.until_us = s.now() + 50_000;
    assert!(
        s.advance_in(s.now() + 100_000, &Control::default(), sources(&air))
            .is_err()
    );
    let bad = Providers {
        gravity: &|_: f64, _: &gravity_dynamics::Body| Vec3::repeat(f64::NAN),
        air: &air,
    };
    assert!(
        s.advance_in(s.now() + 10_000, &Control::default(), bad)
            .is_err()
    );
    assert!(s.advance(s.now() - 1, &Control::default()).is_err());
    assert_eq!(s.cut().unwrap(), before);
    let mut bad = before;
    bad.push(0);
    assert!(Simulation::restore(&bad).is_err());
    sc.model.version += 1;
    assert!(sc.start().is_err());
    sc.model.version -= 1;
    sc.model.epoch_us = i64::MAX;
    assert!(sc.start().is_err());
}

#[test]
fn a_single_thermal_jet_outage_replans_shared_flow_in_the_same_interval() {
    let mut sc = isolated();
    let j = Jet {
        slot: 1,
        axis: Vec3::y(),
        flow_limit_ppm: 50_000,
        offset_m: Vec3::zeros(),
        exhaust_m_s: 1500.,
    };
    sc.model.craft.jets = vec![
        j,
        Jet {
            slot: 0,
            axis: -Vec3::y(),
            exhaust_m_s: 3000.,
            ..j
        },
    ];
    let c = &mut sc.model.craft.cells[0];
    c.core_limit_k = 290.006;
    c.failure = Failure::DisconnectJet(1);
    let mut s = sc.start().unwrap();
    let mut cmd = Control {
        steering: Steering::Manual(Vec3::zeros()),
        ..Default::default()
    };
    cmd.jets_ppm[1] = 50_000;
    cmd.jets_ppm[0] = 25_000;
    let epoch = s.now();
    let events = s
        .advance_in(epoch + 100_000, &cmd, sources(&air(0.)))
        .unwrap();
    let event = events
        .iter()
        .find(|e| matches!(e.effect, Effect::ThermalLimit { .. }))
        .unwrap();
    assert!((event.at_us - epoch - 50000).abs() <= 1);
    let p = s.sample().unwrap();
    assert_eq!(p.lost_jets, 2);
    assert_eq!(p.propulsion_body_n, -1800. * Vec3::y());
    assert!(p.connected && p.velocity_m_s.y < 0.);
    let total_ppm_us = 25_000_u128 * 100_000 + 50_000 * (event.at_us - epoch) as u128;
    assert_eq!(
        s.vehicle().spent_mg() as u128,
        total_ppm_us * 24_000_000 / 1_000_000_000_000
    );
}

#[test]
fn forward_pressure_center_destabilizes_a_small_yaw_error() {
    let mut sc = isolated();
    sc.initial.attitude_xyzw = canonical(&Rotation::from_scaled_axis(0.05 * Vec3::z()));
    sc.initial.velocity_m_s = Vec3::x() * 300.;
    let mut test = |x: f64| {
        sc.model.craft.cells[0].facet.as_mut().unwrap().offset_m = Vec3::x() * x;
        let mut sim = sc.start().unwrap();
        let start = sim.now();
        sim.advance_in(start + 450_000, &Control::default(), sources(&air(1.)))
            .unwrap();
        sim.sample().unwrap()
    };
    let nose = test(1.);
    let aft = test(-1.);
    assert!(nose.spin_rad_s.z > 0.25);
    assert!(rotation(nose.attitude_xyzw).unwrap().angle() > 0.15);
    assert!(rotation(aft.attitude_xyzw).unwrap().angle() < 0.06);
}
