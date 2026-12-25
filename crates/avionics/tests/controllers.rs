use gravity_aero::{Control, Jet, Steering};
use gravity_avionics::{
    Config, Controller, Observation, Request, Routes, Target,
    experiment::{Experiment, Input, Loop},
};
use gravity_spatial::{Rotation, Vec3, rotation};
use std::f64::consts::FRAC_PI_2;

fn hold() -> Experiment {
    serde_json::from_str(include_str!("../../../examples/avionics/hold.json")).unwrap()
}
fn enabled() -> (Config, Observation) {
    let state = hold().start().unwrap();
    (
        state.controller().config().clone(),
        state.measure().unwrap(),
    )
}
fn outlets() -> Routes {
    Routes {
        main: false,
        jets: true,
        wheel: false,
    }
}
fn demand(torque: Vec3, routes: Routes) -> Request {
    Request {
        routes,
        ..Request::new(Target::Torque(torque))
    }
}

#[test]
fn snapshot_visibility_body_axes_and_sealed_control_windows() {
    let (cfg, mut o) = enabled();
    let mut a = Controller::new(cfg.clone()).unwrap();
    let target = Target::body_turn(&o, Vec3::z() * FRAC_PI_2).unwrap();
    let request = Request::new(target);
    let first = a.decide(&o, &request, 16666).unwrap();
    assert!(a.decide(&o, &request, 16666).is_err());
    let mut t = hold().start().unwrap().flight().sample().unwrap();
    // Excluded state cannot influence the controller.
    t.position_m = Vec3::repeat(9e18);
    t.velocity_m_s = Vec3::repeat(-1e6);
    t.angular_momentum_nms = Vec3::zeros();
    t.cells.clear();
    t.periapsis_m = 42.;
    let identical = Observation::from_telemetry(&t).unwrap();
    assert_eq!(o, identical);
    assert_eq!(
        first,
        Controller::new(cfg)
            .unwrap()
            .decide(&identical, &request, 16666)
            .unwrap()
    );
    o.at_us = first.until_us;
    assert!(a.decide(&o, &request, 0).is_err());
    let bad = Observation {
        inertia_kg_m2: nalgebra::Matrix3::zeros(),
        ..o
    };
    assert!(a.decide(&bad, &request, 16667).is_err());
    a.decide(&o, &request, 16667).unwrap();
    let q = Rotation::from_scaled_axis(Vec3::y() * FRAC_PI_2);
    o.attitude_xyzw = gravity_spatial::canonical(&q);
    let Target::Attitude(result) = Target::body_turn(&o, Vec3::z() * FRAC_PI_2).unwrap() else {
        panic!()
    };
    assert!((rotation(result).unwrap() * Vec3::x() - Vec3::y()).norm() < 1e-12);
}

#[test]
fn mismatched_pair_solves_exact_couple_then_reports_missing_authority() {
    let (mut cfg, mut o) = enabled();
    cfg.tuning.flow_cost = 1e-5;
    cfg.tuning.force_scale_n = 100.;
    cfg.tuning.torque_scale_nm = 100.;
    cfg.jets = vec![
        Jet {
            slot: 0,
            flow_limit_ppm: 20_000,
            offset_m: Vec3::x(),
            axis: Vec3::y(),
            exhaust_m_s: 1000.,
        },
        Jet {
            slot: 1,
            flow_limit_ppm: 15_000,
            offset_m: -Vec3::x(),
            axis: -Vec3::y(),
            exhaust_m_s: 2000.,
        },
    ];
    let request = demand(Vec3::z() * 480., outlets());
    let mut driver = Controller::new(cfg).unwrap();
    let d = driver.decide(&o, &request, 10000).unwrap();
    assert_eq!(&d.control.jets_ppm[..2], &[10000, 5000]);
    assert!(d.residual.force_n.norm() < 1e-9 && d.residual.torque_nm.norm() < 1e-9);
    assert!(d.solver.max_violation < 1e-8 && d.solver.iterations <= 80);
    o.missing_jets = 2;
    o.at_us = d.until_us;
    let one = driver.decide(&o, &request, 10000).unwrap();
    // min f² + (480-f)² has f=240 N.
    assert_eq!(&one.control.jets_ppm[..2], &[10000, 0]);
    assert!((one.expected.force_n.y - 240.).abs() < 1e-8);
    o.missing_jets = 3;
    o.at_us = one.until_us;
    let none = driver.decide(&o, &request, 10000).unwrap();
    assert_eq!(none.solver.status, "NoAuthority");
    assert_eq!(none.expected, Default::default());
    assert_eq!(none.flow_ppm, 0);
    assert_eq!(none.residual, none.demand);
}

#[test]
fn one_feed_constrains_all_quantized_outlets_and_an_exact_reserve() {
    let (mut cfg, mut o) = enabled();
    cfg.jets[0].flow_limit_ppm = 1_000_000;
    cfg.jets[1].flow_limit_ppm = 1_000_000;
    cfg.tuning.force_scale_n = 10_000.;
    cfg.tuning.torque_scale_nm = 10_000.;
    let mut req = demand(Vec3::z() * 1e6, outlets());
    let mut driver = Controller::new(cfg).unwrap();
    let d = driver.decide(&o, &req, 10000).unwrap();
    assert!(d.flow_ppm <= 1_000_000 && d.flow_ppm >= 999_990);
    assert_eq!(d.flow_ppm, d.control.jets_ppm.iter().sum::<u32>());
    req.reserve_mg = 199_880_000;
    o.at_us = d.until_us;
    let partial = driver.decide(&o, &req, 10000).unwrap();
    assert!((499_999..=500_000).contains(&partial.feed_limit_ppm));
    assert!(partial.flow_ppm <= partial.feed_limit_ppm && partial.flow_ppm >= 499_990);
    req.reserve_mg = 200_000_000;
    o.at_us = partial.until_us;
    let empty = driver.decide(&o, &req, 10000).unwrap();
    assert_eq!(empty.flow_ppm, 0);
    assert_eq!(empty.solver.status, "NoAuthority");
}

#[test]
fn measured_centroid_changes_lever_and_wet_inertia_drives_feedback() {
    let (mut cfg, mut o) = enabled();
    assert!((o.center_in_datum_m - Vec3::new(10. / 1200., 87.5 / 1200., 0.)).norm() < 1e-10);
    assert!(o.inertia_kg_m2[(0, 1)].abs() > 1.);
    cfg.gimbal_limit_rad = 0.;
    cfg.gimbal_rate_rad_s = 0.;
    cfg.main_offset_m = Vec3::zeros();
    cfg.tuning.force_scale_n = 100.;
    cfg.tuning.torque_scale_nm = 1e4;
    let mut req = demand(
        Vec3::zeros(),
        Routes {
            main: true,
            jets: false,
            wheel: false,
        },
    );
    req.force_body_n = Vec3::x() * 10_000.;
    let mut driver = Controller::new(cfg).unwrap();
    let base = driver.decide(&o, &req, 10000).unwrap();
    assert_eq!(base.expected.torque_nm, Vec3::zeros());
    o.at_us = base.until_us;
    o.center_in_datum_m += Vec3::y() * 0.25;
    let shifted = driver.decide(&o, &req, 10000).unwrap();
    assert!((shifted.expected.torque_nm.z - 0.25 * shifted.expected.force_n.x).abs() < 1e-9);
    // A zero-rate hold includes Euler compensation, not just a PD moment.
    o.at_us = shifted.until_us;
    let rate = Request::new(Target::Rate(Vec3::zeros()));
    let d = driver.decide(&o, &rate, 10000).unwrap();
    let w = o.rate_body_rad_s;
    assert!(
        (d.demand.torque_nm - (-2. * o.inertia_kg_m2 * w + w.cross(&(o.inertia_kg_m2 * w)))).norm()
            < 1e-8
    );
}

#[test]
fn gimbal_slew_cone_and_integrated_direction_are_feasible() {
    let (cfg, mut o) = enabled();
    let mut driver = Controller::new(cfg.clone()).unwrap();
    let mut r = demand(
        Vec3::new(0., 0., -12000.),
        Routes {
            main: true,
            jets: false,
            wheel: false,
        },
    );
    r.force_body_n = Vec3::new(20000., 5000., 0.);
    for _ in 0..40 {
        let d = driver.decide(&o, &r, 16666).unwrap();
        let g = d.control.gimbal_rad;
        assert!(g[0].hypot(g[1]) <= cfg.gimbal_limit_rad);
        assert!(
            (g[0] - o.gimbal_rad[0]).hypot(g[1] - o.gimbal_rad[1])
                <= cfg.gimbal_rate_rad_s * 0.016666 + 1e-10
        );
        assert!(d.solver.max_violation < 2e-7);
        let mut exact = Vec3::zeros();
        for i in 0..200 {
            let t = (i as f64 + 0.5) / 200. * 0.016666;
            let a = gravity_aero::gimbal_at(o.gimbal_rad, g, cfg.gimbal_rate_rad_s, t);
            exact += gravity_aero::thrust_axis(a) / 200.;
        }
        exact *= cfg.flow_mg_s as f64 * cfg.exhaust_m_s * d.control.throttle_ppm as f64 * 1e-12;
        assert!((exact - d.expected.force_n).norm() < 0.01);
        o.at_us = d.until_us;
        o.gimbal_rad = g;
    }
    assert!(o.gimbal_rad[1] > 0.14);
}

#[test]
fn rotor_limit_energy_and_rotation_without_propellant() {
    let (cfg, mut o) = enabled();
    let rotor = cfg.wheel.unwrap();
    o.connected = false;
    o.rotor_body_nms.x = -rotor.momentum_nms;
    let mut driver = Controller::new(cfg).unwrap();
    let req = demand(Vec3::x() * 500., Routes::default());
    let blocked = driver.decide(&o, &req, 16667).unwrap();
    assert_eq!(blocked.flow_ppm, 0);
    assert!(blocked.expected.torque_nm.x.abs() < 1e-5);
    o.at_us = blocked.until_us;
    let reversed = driver
        .decide(&o, &demand(-Vec3::x() * 500., Routes::default()), 16667)
        .unwrap();
    assert!(reversed.expected.torque_nm.x < -170.);
    o.at_us = reversed.until_us;
    o.wheel_available = false;
    assert_eq!(
        driver.decide(&o, &req, 16667).unwrap().solver.status,
        "NoAuthority"
    );
}

#[test]
fn replay_is_exact_across_raw_and_closed_loop_pulses() {
    let mut a = hold().start().unwrap();
    let start = a.flight().now();
    let raw = Input::Raw(Control {
        steering: Steering::Manual(Vec3::x() * 0.1),
        ..Default::default()
    });
    a.step(start + 10_000, &raw).unwrap();
    let input = a.resolve(hold().intervals[0].input).unwrap();
    for i in 2..=35 {
        a.step(start + i * 10_000, &input).unwrap();
    }
    let saved = a.cut().unwrap();
    let mut b = Loop::restore(&saved).unwrap();
    assert_eq!(saved, b.cut().unwrap());
    let bad = Input::Raw(Control {
        throttle_ppm: 1_000_001,
        ..Default::default()
    });
    assert!(a.step(a.flight().now() + 10_000, &bad).is_err());
    assert_eq!(saved, a.cut().unwrap());
    for i in 36..=80 {
        let t = start + i * 10_000;
        assert_eq!(a.step(t, &input).unwrap(), b.step(t, &input).unwrap());
    }
    assert_eq!(a.cut().unwrap(), b.cut().unwrap());
    let mut old = saved.clone();
    old[0] = 1;
    assert!(Loop::restore(&old).err().unwrap().contains("version 1"));
    let mut extra = saved;
    extra.push(0);
    assert!(Loop::restore(&extra).is_err());
}

#[test]
fn closed_loop_attitude_recovers_unless_an_observed_outage_removes_authority() {
    let active = hold().run().unwrap();
    let failed: Experiment =
        serde_json::from_str(include_str!("../../../examples/avionics/outage.json")).unwrap();
    let failed = failed.run().unwrap();
    assert_eq!(active.statistics.pulses, 1170);
    assert!(active.statistics.max_iterations < 30);
    assert_eq!(active.statistics.reduced_accuracy, 0);
    assert!(
        active.statistics.max_rotor_nms > 99.9 && active.statistics.max_rotor_nms <= 100. + 1e-8
    );
    assert!(active.statistics.max_gimbal_rad > 0.08 && active.statistics.max_gimbal_rad <= 0.18);
    assert!(active.statistics.final_attitude_error_rad.unwrap() < 0.0005);
    assert!(failed.statistics.final_attitude_error_rad.unwrap() > 1.);
    assert!(failed.statistics.no_authority > 1100);
    assert!(!failed.final_state.connected && !failed.final_state.wheel_available);
    assert_eq!(active.trace[0], failed.trace[0]);
    for data in [active, failed] {
        assert!(data.balance.spin_residual_nms.norm() < 1e-7);
        assert!(data.balance.momentum_residual_ns.norm() < 1e-5);
        assert!(data.balance.heat_residual_j.abs() < 1e-5);
    }
}

#[test]
fn seeded_steering_requests_stay_within_available_channels() {
    let (cfg, mut o) = enabled();
    let mut seed = 58931_u64;
    let mut uniform = || {
        seed = seed
            .wrapping_mul(6364136223846793005)
            .wrapping_add(1442695040888963407);
        ((seed >> 11) as f64) / ((1_u64 << 53) as f64)
    };
    let mut a = Controller::new(cfg.clone()).unwrap();
    for i in 0..96 {
        o.connected = i % 7 != 0;
        o.wheel_available = i % 5 != 0;
        o.missing_jets = (uniform() * 8192.) as u16;
        o.rotor_body_nms = Vec3::from_fn(|_, _| (uniform() - 0.5) * 200.);
        let torque = Vec3::from_fn(|_, _| (uniform() - 0.5) * 7000.);
        let mut request = demand(torque, Routes::default());
        request.force_body_n = Vec3::from_fn(|_, _| (uniform() - 0.5) * 20000.);
        let u = a.decide(&o, &request, 10000).unwrap();
        assert!(u.solver.max_violation <= 2e-7);
        assert!(u.flow_ppm <= u.feed_limit_ppm && u.flow_ppm <= 1_000_000);
        if !o.connected {
            assert_eq!(u.flow_ppm, 0);
        }
        if !o.wheel_available {
            assert_eq!(u.wheel_torque_nm, Vec3::zeros());
        }
        for j in &cfg.jets {
            let ppm = u.control.jets_ppm[j.slot as usize];
            assert!(ppm <= j.flow_limit_ppm);
            if o.missing_jets & (1 << j.slot) != 0 {
                assert_eq!(ppm, 0);
            }
        }
        assert!((o.rotor_body_nms - u.wheel_torque_nm * 0.01).amax() <= 100. + 1e-6);
        o.at_us = u.until_us;
        o.gimbal_rad = u.control.gimbal_rad;
    }
}
