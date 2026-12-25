use gravity_contact::Island;
use gravity_spatial::{Motion, Point, Rotation, Vec3};
use std::collections::BTreeMap;

#[test]
fn drifting_in_vacuum_preserves_slow_motion_through_cut() {
    let mut world = Island::new(41, 0);
    let drift = Vec3::new(0.004, -0.003, 0.002);
    let spin = Vec3::new(0.0, 0.0001, 0.0);
    world
        .promote(
            34,
            Motion {
                frame: 41,
                at_us: 0,
                position_m: Point::origin(),
                velocity_m_s: drift,
            },
            0.15,
            20.,
            Rotation::identity(),
            spin,
        )
        .unwrap();
    let initial = world.observe(34).unwrap().kinetic_j;
    for n in 1..=1000 {
        world.step(10_000, &BTreeMap::new()).unwrap();
        if n == 425 {
            world = Island::restore(&world.cut().unwrap()).unwrap();
        }
        let obs = world.observe(34).unwrap();
        assert!(
            (obs.motion.velocity_m_s - drift).norm() < 1e-12,
            "lost drift at {n}"
        );
        assert!((obs.omega_rad_s - spin).norm() < 1e-12, "lost spin at {n}");
        assert!((obs.motion.position_m.coords - drift * (n as f64 * 0.01)).norm() < 1e-11);
        assert!((obs.kinetic_j - initial).abs() < 1e-11);
    }
}

#[test]
fn solver_budget_is_scoped_and_round_trips() {
    let mut world = Island::new(1, 0);
    world
        .add_sphere(
            7,
            Motion {
                frame: 1,
                at_us: 0,
                position_m: Point::origin(),
                velocity_m_s: Vec3::x(),
            },
            1.,
            5.,
        )
        .unwrap();
    let bytes = |w: &Island| bincode::serialize(&w.cut().unwrap()).unwrap();
    let initial = bytes(&world);
    assert!(world.set_additional_solver_iterations(0, 2).is_err());
    assert!(world.set_additional_solver_iterations(7, 65).is_err());
    assert_eq!(bytes(&world), initial);
    world.set_additional_solver_iterations(7, 8).unwrap();
    let changed = world.cut().unwrap();
    assert_ne!(initial, bytes(&world));
    let mut restored = Island::restore(&changed).unwrap();
    assert_eq!(bytes(&restored), bytes(&world));
    restored.set_additional_solver_iterations(7, 0).unwrap();
    assert_eq!(bytes(&restored), initial);
}

#[test]
fn iterative_contact_policy_keeps_the_default_step_identical() {
    let mut world = Island::new(1, 0);
    world
        .add_sphere(
            1,
            Motion {
                frame: 1,
                at_us: 0,
                position_m: Point::origin(),
                velocity_m_s: Vec3::x(),
            },
            0.5,
            3.,
        )
        .unwrap();
    world
        .add_sphere(
            2,
            Motion {
                frame: 1,
                at_us: 0,
                position_m: Point::new(1., 0., 0.),
                velocity_m_s: -Vec3::x(),
            },
            0.5,
            2.,
        )
        .unwrap();
    let mut comparison = world.clone();
    for n in [0, 65] {
        assert!(world.step_with_pgs(10000, &BTreeMap::new(), n).is_err());
        assert_eq!(world.at_us(), 0);
    }
    world.step(10000, &BTreeMap::new()).unwrap();
    comparison
        .step_with_pgs(10000, &BTreeMap::new(), 1)
        .unwrap();
    assert_eq!(
        bincode::serialize(&world.cut().unwrap()).unwrap(),
        bincode::serialize(&comparison.cut().unwrap()).unwrap()
    );
}
