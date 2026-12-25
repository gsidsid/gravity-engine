use gravity_contact::Island;
use gravity_spatial::{Motion, Point, Vec3};
use rapier3d_f64::prelude::{Isometry, SharedShape};
use std::collections::BTreeMap;

#[test]
fn moving_platform_impulse_and_restored_contact() {
    for flipped in [false, true] {
        let mut world = Island::new(41, 0);
        let (station, load) = if flipped { (2, 1) } else { (1, 2) };
        world
            .kinematic(
                station,
                Isometry::translation(0., -0.2, 0.),
                SharedShape::compound(vec![
                    (
                        Isometry::translation(3., 0., 0.),
                        SharedShape::cuboid(0.3, 0.2, 1.),
                    ),
                    (Isometry::identity(), SharedShape::cuboid(1., 0.2, 1.)),
                ]),
                1,
                Vec3::y() * 0.5,
                Vec3::zeros(),
            )
            .unwrap();
        world
            .add_sphere(
                load,
                Motion {
                    frame: 41,
                    at_us: 0,
                    position_m: Point::new(0., 0.51, 0.),
                    velocity_m_s: -Vec3::y(),
                },
                0.5,
                4.,
            )
            .unwrap();
        let mut impulse = 0.;
        for _ in 0..5 {
            world.step(10_000, &BTreeMap::new()).unwrap();
            let contacts = world.manifolds().unwrap();
            let indexed = world.indexed_manifolds().unwrap();
            assert_eq!(contacts.len(), indexed.len());
            for (_, indices) in &indexed {
                assert_eq!(*indices, if flipped { [0, 1] } else { [1, 0] });
            }
            for p in &contacts {
                assert_eq!(p.ids, [1, 2]);
                let up = if flipped { -p.normal } else { p.normal };
                assert!(up.y > 0.999 && p.point_m.y.abs() < 0.05);
                impulse += p.impulse_ns;
            }
            let restored = Island::restore(&world.cut().unwrap()).unwrap();
            assert_eq!(restored.manifolds().unwrap(), contacts);
            assert_eq!(restored.indexed_manifolds().unwrap(), indexed);
        }
        assert!(impulse > 5.5, "missing impulse {impulse}");
        assert!(world.observe(load).unwrap().motion.velocity_m_s.y > 0.45);
    }
}
