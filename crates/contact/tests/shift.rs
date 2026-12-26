//! A fight that gets an origin of its own must not feel it.
use gravity_contact::{Island, Wrench};
use gravity_spatial::{Motion, Rotation, Vec3};

/// Balls that are pressed together around the point where the first one began.
fn step(island: &mut Island, middle: Vec3) -> f64 {
    let pull = |id| {
        let at = island.observe(id).unwrap().motion.position_m.coords;
        let load = Wrench {
            force_n: (middle - at) * 80.,
            torque_nm: Vec3::zeros(),
        };
        (id, load)
    };
    let loads = island.ids().map(pull).collect();
    let hits = island.step(16_667, &loads).unwrap();
    hits.iter().map(|h| h.impulse_ns).sum()
}

#[test]
fn a_new_origin_keeps_distances_speeds_and_impulses() {
    let mut own = Island::new(1, 0);
    for id in 1..=6_u64 {
        let angle = id as f64 * 2.399963;
        let start = Motion {
            frame: 1,
            at_us: 0,
            position_m: (Vec3::new(angle.cos(), angle.sin(), 0.2 * id as f64) * 1.5).into(),
            velocity_m_s: Vec3::zeros(),
        };
        let still = (Rotation::identity(), Vec3::zeros());
        own.promote(id, start, 0.5, 10., still.0, still.1).unwrap();
    }
    for _ in 0..240 {
        step(&mut own, Vec3::zeros());
    }
    for by in [Vec3::new(3., -2., 1.), Vec3::new(-40_000., 900., 7_000.)] {
        let mut own = own.clone();
        let mut moved = own.clone();
        moved.shift(by, Vec3::zeros()).unwrap();
        assert_eq!(
            moved.manifolds().unwrap().len(),
            own.manifolds().unwrap().len()
        );
        for tick in 0..60 {
            let (a, b) = (step(&mut own, Vec3::zeros()), step(&mut moved, by));
            assert!(a > 0. && (a - b).abs() < 1e-6 * a, "tick {tick}: {a} {b}");
            for id in own.ids() {
                let [x, y] = [&own, &moved].map(|i| i.observe(id).unwrap().motion);
                let gap = (y.position_m - x.position_m - by).norm();
                assert!(gap < 1e-8, "tick {tick}, ball {id}: {gap}");
            }
        }
    }
    let mut fast = own.clone();
    fast.shift(Vec3::zeros(), Vec3::x() * 7.).unwrap();
    for id in own.ids() {
        let [x, y] = [&own, &fast].map(|i| i.observe(id).unwrap().motion.velocity_m_s);
        assert!((y - x - Vec3::x() * 7.).norm() < 1e-12);
    }
    own.shift(Vec3::repeat(f64::NAN), Vec3::zeros())
        .unwrap_err();
}
