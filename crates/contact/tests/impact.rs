//! The reported push equals the momentum that two hulls exchange, at any speed. A fast
//! approach makes the solver split the step, and every part has to count.
use gravity_contact::{Island, Placed};
use gravity_spatial::{Motion, Point, Rotation, Vec3};
use rapier3d_f64::prelude::SharedShape;
use std::collections::BTreeMap;

const KG: f64 = 960.;
const TICK_US: i64 = 16_667;

/// Two four-metre hulls that meet broadside after `ticks`, `offset_m` off centre.
fn meeting(closing_m_s: f64, offset_m: f64, ticks: f64) -> Island {
    let shape = SharedShape::cuboid(2., 0.25, 0.25);
    let inertia = shape.mass_properties(KG / shape.mass_properties(1.).mass());
    let gap = 0.5 + closing_m_s * ticks * TICK_US as f64 * 1e-6;
    let mut island = Island::new(1, 0);
    for (id, side) in [(1, -0.5), (2, 0.5)] {
        let center = Motion {
            frame: 1,
            at_us: 0,
            position_m: Point::new(side * offset_m, side * gap, 0.),
            velocity_m_s: Vec3::y() * (-side * closing_m_s),
        };
        let hull = Placed {
            center,
            attitude: Rotation::identity(),
            spin: Vec3::zeros(),
            shape: shape.clone(),
            inertia,
            layers: 1,
            sensor: false,
        };
        island.insert(id, hull).unwrap();
    }
    island
}

#[test]
fn a_push_is_the_momentum_exchanged() {
    for closing in [1., 20., 50., 100., 500., 3_000., 30_000.] {
        for offset in [0., 0.3, 1.7] {
            // Meet early and late in a tick, so the solver splits it differently.
            for ticks in [2.35, 2.8] {
                let mut island = meeting(closing, offset, ticks);
                let speed = |i: &Island| i.observe(1).unwrap().motion.velocity_m_s;
                let mut hits = 0;
                for _ in 0..6 {
                    let before = speed(&island);
                    let facts = island.step(TICK_US, &BTreeMap::new()).unwrap();
                    let exchanged = (speed(&island) - before).norm() * KG;
                    let told: f64 = facts.iter().map(|c| c.impulse_ns).sum();
                    if exchanged > 1. {
                        hits += 1;
                        // Friction is not part of the push. At a coefficient of 0.5 it can
                        // leave the push at 1/sqrt(1.25) = 0.894 of the whole, and no less.
                        let ratio = told / exchanged;
                        assert!(
                            (0.894..1.001).contains(&ratio),
                            "{closing} m/s, {offset} m, {ticks} ticks: told {told} of {exchanged} N s"
                        );
                    }
                }
                assert!(hits > 0, "{closing} m/s, {offset} m, {ticks} ticks: no hit");
            }
        }
    }
}
