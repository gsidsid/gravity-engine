use gravity_environment::{
    Air, RotatingAir,
    wing::{Flap, Wing, lift_slope},
};
use gravity_spatial::{Motion, Rotation, Vec3};
use std::f64::consts::PI;

fn wing() -> Wing {
    Wing {
        offset_m: Vec3::zeros(),
        normal: Vec3::y(),
        forward: Vec3::x(),
        area_m2: 10.,
        aspect_ratio: 6.,
        camber: 0.,
        stall_rad: 0.26,
        drag: 0.01,
        flap: Some(Flap {
            effectiveness: 0.5,
            limit_rad: 0.4,
            rate_rad_s: 1.,
            mix: None,
        }),
    }
}
fn field(density_kg_m3: f64) -> RotatingAir {
    RotatingAir {
        origin: Air {
            density_kg_m3,
            sound_m_s: 340.,
            temperature_k: 288.,
            velocity_m_s: Vec3::zeros(),
            until_us: i64::MAX,
        },
        omega_rad_s: Vec3::zeros(),
    }
}
fn moving(v: Vec3) -> Motion {
    Motion {
        position_m: Vec3::zeros().into(),
        velocity_m_s: v,
        frame: 1,
        at_us: 0,
    }
}
fn load(w: &Wing, rho: f64, v: Vec3, spin: Vec3, flap: f64) -> gravity_contact::Wrench {
    w.sample(&field(rho), &moving(v), Rotation::identity(), spin, flap)
        .unwrap()
        .exchange
        .load
}

#[test]
fn lift_slope_meets_its_known_limits() {
    // A very long wing approaches the thin-aerofoil value, a very short one
    // the slender-body value.
    assert!((lift_slope(50., 0.) / (2. * PI) - 1.).abs() < 0.05);
    assert!((lift_slope(0.1, 0.) / (0.05 * PI) - 1.).abs() < 0.01);
    // Ackeret for a long wing at Mach 2.
    assert!((lift_slope(50., 2.) / (4. / 3_f64.sqrt()) - 1.).abs() < 0.01);
    for ar in [0.5, 2., 6., 20.] {
        let mut last = lift_slope(ar, 0.);
        for i in 1..=600 {
            let next = lift_slope(ar, i as f64 * 0.01);
            assert!(next > 0. && (next - last).abs() < 0.35, "{ar} {i}");
            last = next;
        }
    }
}

#[test]
fn lift_drag_and_stall_match_hand_calculation() {
    let w = wing();
    let a = 0.08_f64;
    let v = 60. * Vec3::new(a.cos(), -a.sin(), 0.);
    let f = load(&w, 1.2, v, Vec3::zeros(), 0.).force_n;
    let q = 0.5 * 1.2 * 3600.;
    let m2 = (60_f64 / 340.).powi(2);
    let slope = 12. * PI / (2. + (4. + 36. * (1. - m2)).sqrt());
    let cl = slope * a.sin();
    let cd = 0.01 + cl * cl / (PI * 0.8 * 6.);
    let along = v.normalize();
    assert!((f.dot(&-along) / (q * 10. * cd) - 1.).abs() < 1e-9);
    let up = Vec3::new(a.sin(), a.cos(), 0.);
    assert!((f.dot(&up) / (q * 10. * cl) - 1.).abs() < 1e-9);

    // Lift peaks near the stall, drops past it and vanishes at 90 degrees.
    let at = |deg: f64| w.coefficients(deg.to_radians(), 0., 0.2);
    let peak = at(16.).0;
    assert!(peak > 1. && at(26.).0 < 0.8 * peak && at(90.).0.abs() < 1e-9);
    assert!(at(26.).2 == 1. && at(14.).2 == 0. && (at(90.).1 - 1.228).abs() < 1e-9);
    // A short plate holds less air than a long one, and both near 1.1 to 2.
    let across = |aspect_ratio| {
        let w = Wing {
            aspect_ratio,
            ..wing()
        };
        w.coefficients(PI / 2., 0., 0.2).1 - 0.01
    };
    assert!((across(0.34) - 1.116).abs() < 1e-3 && (across(50.) - 2.01).abs() < 1e-9);
    // The curve has no jump, forwards or backwards.
    for i in -1800..1800 {
        let (a, b) = (at(i as f64 * 0.1), at((i + 1) as f64 * 0.1));
        assert!((a.0 - b.0).abs() < 0.05 && (a.1 - b.1).abs() < 0.05, "{i}");
    }
}

#[test]
fn a_wing_only_takes_energy_from_the_air_and_needs_air() {
    let w = wing();
    for i in 0..360 {
        let a = (i as f64).to_radians();
        for speed in [30., 250., 400., 1500.] {
            let v = speed * Vec3::new(a.cos(), a.sin(), 0.3);
            assert!(load(&w, 1., v, Vec3::zeros(), 0.).force_n.dot(&v) <= 0.);
        }
    }
    let none = load(&w, 0., Vec3::x() * 5000., Vec3::z(), 0.3);
    assert_eq!(none.force_n, Vec3::zeros());
    assert_eq!(none.torque_nm, Vec3::zeros());
}

#[test]
fn flaps_push_the_way_the_stick_asks_and_rolling_is_damped() {
    let v = Vec3::x() * 80.;
    let put = |offset_m, normal| Wing {
        offset_m,
        normal,
        ..wing()
    };
    // Tail, left and right wing (+Z is right) and fin.
    let parts = [
        put(-Vec3::x() * 5., Vec3::y()),
        put(-Vec3::z() * 4., Vec3::y()),
        put(Vec3::z() * 4., Vec3::y()),
        put(-Vec3::x() * 5., Vec3::z()),
    ];
    for axis in 0..3 {
        for sign in [1., -1.] {
            let stick = Vec3::ith(axis, sign);
            let torque: Vec3 = parts
                .iter()
                .map(|w| load(w, 1.2, v, Vec3::zeros(), w.target(stick)).torque_nm)
                .sum();
            assert!(torque[axis] * sign > 1000., "{axis} {torque}");
            assert_eq!(torque.iamax(), axis);
        }
    }
    let rolling: Vec3 = parts
        .iter()
        .map(|w| load(w, 1.2, v, Vec3::x(), 0.).torque_nm)
        .sum();
    assert!(rolling.x < -1000.);

    let w = wing();
    assert!((w.deflect(0., 0.4, 0.1) - 0.1).abs() < 1e-15);
    assert_eq!(w.deflect(0.39, 0.4, 0.1), 0.4);
    assert_eq!(parts[0].target(Vec3::z() * -1.), 0.4);
}
