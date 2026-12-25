//! A server compares the saved bytes of every step when it replays a world, so
//! an island read back from a save must keep writing the same bytes.
use gravity_contact::{Island, Wrench};
use gravity_spatial::{Motion, Point, Rotation, Vec3};
use std::collections::BTreeMap;

/// Balls that gather, meet, and drift apart again when the pull turns around.
fn gather(balls: u64) -> Island {
    let mut island = Island::new(1, 0);
    for id in 1..=balls {
        let angle = id as f64 * 2.399963;
        let out = Vec3::new(angle.cos(), angle.sin(), id as f64 / balls as f64 - 0.5);
        let start = Motion {
            frame: 1,
            at_us: 0,
            position_m: Point::from(out * (1. + 0.4 * id as f64)),
            velocity_m_s: Vec3::zeros(),
        };
        island
            .promote(id, start, 0.5, 10., Rotation::identity(), Vec3::zeros())
            .unwrap();
    }
    island
}

fn pull(island: &Island, step: u64) -> BTreeMap<u64, Wrench> {
    let sign = if step % 240 < 150 { -1. } else { 1. };
    island
        .ids()
        .map(|id| {
            let at = island.observe(id).unwrap().motion.position_m.coords;
            let load = Wrench {
                force_n: at * (sign * 60.),
                torque_nm: Vec3::zeros(),
            };
            (id, load)
        })
        .collect()
}

fn bytes(island: &Island) -> Vec<u8> {
    bincode::serialize(&island.cut().unwrap()).unwrap()
}

#[test]
fn a_restored_island_keeps_writing_the_same_bytes() {
    for balls in [5, 9] {
        // One world clones itself before each step, as a server does.
        for clones in [false, true] {
            let mut running = gather(balls);
            let mut restored: Vec<Island> = Vec::new();
            let mut touched = false;
            for step in 0..200 {
                if step % 30 == 0 {
                    restored.push(Island::restore(&running.cut().unwrap()).unwrap());
                    // The older copy has already agreed for a while.
                    if restored.len() > 2 {
                        restored.remove(0);
                    }
                }
                let loads = pull(&running, step);
                for island in restored.iter_mut().chain([&mut running]) {
                    if clones {
                        *island = island.clone();
                    }
                    touched |= !island.step(16_667, &loads).unwrap().is_empty();
                }
                let expected = bytes(&running);
                for island in &restored {
                    assert!(
                        bytes(island) == expected,
                        "{balls} balls: a restored copy differs after step {step}"
                    );
                }
            }
            assert!(touched, "the balls never met");
        }
    }
}
