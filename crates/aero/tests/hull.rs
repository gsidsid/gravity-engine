//! Air on craft of any shape, built from their parts alone.
mod ships;
use gravity_aero::hull::{Block, Condition, Hinge, Hull, Loss, PATCHES};
use gravity_assembly::Pose;
use gravity_environment::Air;
use gravity_spatial::{Rotation, Vec3};
use ships::*;
use std::collections::BTreeSet;
use std::time::Instant;

fn compile(ship: &Ship) -> Hull {
    Hull::compile(ship.blocks.clone()).unwrap()
}
fn directions(n: usize) -> impl Iterator<Item = Vec3> {
    (0..n).map(move |i| {
        let z = 1. - (2. * i as f64 + 1.) / n as f64;
        let (s, c) = (i as f64 * 2.399963).sin_cos();
        Vec3::new(c, s, 0.) * (1. - z * z).sqrt() + Vec3::z() * z
    })
}
fn after(loss: &Loss) -> Condition<'_> {
    Condition {
        loss: Some(loss),
        ..Default::default()
    }
}
/// Force and moment over dynamic pressure about the design origin.
fn read(hull: &Hull, d: Vec3, mach: f64) -> [Vec3; 2] {
    let r = at(hull, d, mach, Vec3::zeros());
    [
        r.load.force_n / r.dynamic_pressure_pa,
        r.load.torque_nm / r.dynamic_pressure_pa,
    ]
}

/// Published coefficients that the model must stay near. Share of the lift
/// and of the drag that it may miss, with the reason in the design.
#[test]
fn capsule_matches_the_flight_tables() {
    let ship = capsule();
    let hull = compile(&ship);
    // Mach, tilt from heat shield first, lift, drag. NASA 19740072778, table 2.
    let table = [
        (0.4, 12.12, 0.229, 0.856),
        (0.9, 17.09, 0.303, 1.074),
        (1.2, 23.32, 0.454, 1.175),
        (2., 25.2, 0.516, 1.302),
        (3., 24.14, 0.461, 1.252),
        (4., 22.41, 0.424, 1.241),
        (6., 18.55, 0.368, 1.316),
    ];
    for (mach, tilt, lift, drag) in table {
        let [l, d, _] = polar(&ship, &hull, 180. - tilt, mach, Vec3::zeros());
        println!(
            "Mach {mach}: lift {:.3} of {lift}, drag {d:.3} of {drag}",
            l.abs()
        );
        let near = if mach >= 3. { 0.1 } else { 0.35 };
        assert!((l.abs() / lift - 1.).abs() < near);
        assert!((d / drag - 1.).abs() < 0.08);
    }
}

/// Without this a capsule would settle at the wrong angle, or tumble.
#[test]
fn capsule_trims_near_its_flight_angles() {
    let ship = capsule();
    let hull = compile(&ship);
    // Mass centre 41.6 in from the bond line of the heat shield, which lies
    // about 2 in inside its outer face, and 5.57 in off the axis.
    let center = Vec3::new(1.1, -0.1415, 0.);
    let moment = |tilt: f64, mach| at(&hull, flow(180. - tilt), mach, center).load.torque_nm.z;
    // Tilt in flight, NASA 19740072778, table 2.
    for (mach, flight) in [
        (0.4, 12.12),
        (0.7, 14.49),
        (0.9, 17.09),
        (1.1, 23.4),
        (1.2, 23.32),
        (1.65, 25.29),
        (2., 25.2),
        (3., 24.14),
        (4., 22.41),
        (6., 18.55),
        (10., 18.55),
    ] {
        let tilt = (0..80)
            .map(|i| i as f64 * 0.5)
            .find(|&a| moment(a, mach) * moment(a + 0.5, mach) <= 0.);
        println!("Mach {mach}: trims at {tilt:?} of {flight}");
        let tilt = tilt.unwrap();
        assert!((tilt - flight).abs() < 5.);
        // Stable: the air turns it back from both sides.
        assert!(moment(tilt - 2., mach) < 0. && moment(tilt + 2., mach) > 0.);
    }
}

#[test]
fn glider_matches_flight_and_entry_data() {
    let ship = glider();
    let hull = compile(&ship);
    // Enterprise, Mach 0.4: 0.0446 per degree, least drag 0.061, best ratio 4.7.
    let slow = |a: f64| polar(&ship, &hull, a, 0.4, Vec3::zeros());
    let slope = (slow(8.)[0] - slow(2.)[0]) / 6.;
    let best = (0..40)
        .map(|i| slow(i as f64 * 0.5))
        .map(|p| p[0] / p[1])
        .fold(0., f64::max);
    let least = (0..40).map(|i| slow(i as f64 * 0.5)[1]).fold(9., f64::min);
    println!("slope {slope:.4}, least drag {least:.4}, best ratio {best:.2}");
    assert!((slope / 0.0446 - 1.).abs() < 0.25);
    assert!((least / 0.061 - 1.).abs() < 0.3 && (best / 4.7 - 1.).abs() < 0.3);
    // Entry fit used by the Dymos reentry example, 20 to 40 degrees.
    for (a, lift, drag) in [
        (20., 0.378, 0.204),
        (30., 0.670, 0.453),
        (40., 0.963, 0.826),
    ] {
        let [l, d, _] = polar(&ship, &hull, a, 20., Vec3::zeros());
        println!("{a} degrees: lift {l:.3} of {lift}, drag {d:.3} of {drag}");
        assert!((l / lift - 1.).abs() < 0.25 && (d / drag - 1.).abs() < 0.15);
    }
}

/// Air presses harder near the leading edge of a tilted face. That belongs to
/// each face alone and fades along a long one.
#[test]
fn only_short_faces_shift_their_pressure() {
    let d = flow(60.);
    for (length, radius) in [(100., 2.), (50., 4.5)] {
        let hull = Hull::compile(vec![tube(1, -length / 2., length / 2., radius)]).unwrap();
        for mach in [0.3, 0.9, 2., 10.] {
            let [force, moment] = read(&hull, d, mach);
            let shift = moment.z / force.y / length;
            println!("tube of {length} m, Mach {mach}: {:.2}%", 100. * shift);
            assert!(shift.abs() < 0.01);
        }
    }
    let plate = |id, x| slab(id, [x, 0., 0.], [1., 0.05, 1.], false);
    let apart = Hull::compile(vec![plate(1, -10.), plate(2, 10.)]).unwrap();
    let [rear, front] = [-10., 10.].map(|x| Hull::compile(vec![plate(1, x)]).unwrap());
    for mach in [0.3, 0.9, 2., 10.] {
        let [a, b, both] = [&rear, &front, &apart].map(|h| read(h, d, mach));
        let force = both[0].norm();
        let miss = [0, 1].map(|i| (a[i] + b[i] - both[i]).norm() / force);
        println!("two plates, Mach {mach}: {miss:.4?}");
        assert!(miss[0] < 0.005 && miss[1] < 0.05);
    }
}

#[test]
fn booster_and_lifting_body_are_near_their_wind_tunnel_values() {
    let ship = booster();
    let hull = compile(&ship);
    // Normal force per radian of a similar vehicle, NASA TP-3704 table 6:
    // 4.3 to 5.2 from Mach 0.8 to 5. The shapes differ, so the band is wide.
    for mach in [0.7, 0.9, 1.2, 2., 3., 4.] {
        let r = read(&hull, flow(4.), mach)[0];
        let slope = r.y / ship.area_m2 / 4_f64.to_radians();
        println!("booster Mach {mach}: {slope:.2} per radian");
        assert!((3.2..7.2).contains(&slope));
    }
    let ship = lifter();
    let hull = compile(&ship);
    // HL-20 without control deflection, NASA TM-107580.
    for (a, lift, drag) in [
        (10.01, 0.311, 0.105),
        (15.67, 0.528, 0.170),
        (20.51, 0.686, 0.252),
    ] {
        let [l, d, _] = polar(&ship, &hull, a, 0.3, Vec3::zeros());
        println!("lifting body {a}: lift {l:.3} of {lift}, drag {d:.3} of {drag}");
        assert!((l / lift - 1.).abs() < 0.3 && (d / drag - 1.).abs() < 0.4);
    }
}

#[test]
fn a_wing_with_several_faces_on_each_side_lies_in_its_mirror_plane() {
    // Deepest ahead of the middle, so no front face has its like behind.
    let edges = [(3., 0.02), (1., 0.5), (-3., 0.05)];
    let points = edges.into_iter().flat_map(|(x, half)| {
        [(half, 4.), (-half, 4.), (half, -4.), (-half, -4.)].map(|(y, z)| Vec3::new(x, y, z))
    });
    let hull = Hull::compile(vec![ships::convex(1, points.collect(), true)]).unwrap();
    let wing = hull.wing(0).unwrap();
    assert!((wing.normal.y.abs() - 1.).abs() < 1e-9 && (wing.forward.x - 1.).abs() < 1e-9);
    let force = read(&hull, flow(0.), 0.3)[0];
    assert!(force.y.abs() < 1e-3 * force.x.abs());
}

#[test]
fn symmetric_craft_fly_straight_and_attitude_has_no_favourite_side() {
    for ship in all() {
        let hull = compile(&ship);
        for mach in [0.4, 1.1, 8.] {
            for d in directions(60) {
                let a = read(&hull, d, mach);
                let b = read(&hull, Vec3::new(d.x, d.y, -d.z), mach);
                let scale = ship.area_m2;
                let mirror = Vec3::new(b[0].x, b[0].y, -b[0].z);
                assert!(
                    (a[0] - mirror).norm() < 0.02 * scale,
                    "{} {mach}",
                    ship.name
                );
                // Air only slows a craft down.
                assert!(a[0].dot(&d) < 0.);
            }
        }
    }
}

#[test]
fn the_table_and_the_patches_agree() {
    for ship in all() {
        let hull = compile(&ship);
        let fine = Hull::compile_with(ship.blocks.clone(), 8. * PATCHES).unwrap();
        let mut worst = [0_f64; 2];
        let mut square = [0.; 4];
        let list: Vec<Vec3> = directions(150).collect();
        for &d in &list {
            let (table, exact, fine) = (read(&hull, d, 4.), hull.exact(d, 4.), fine.exact(d, 4.));
            let size = fine[0].norm();
            for (i, v) in [table[0] - exact[0], exact[0] - fine[0]].iter().enumerate() {
                worst[i] = worst[i].max(v.norm() / size);
                square[i] += (v.norm() / size).powi(2);
            }
            let arm = size * 0.5 * ship.length_m;
            square[2] += ((table[1] - exact[1]).norm() / arm).powi(2);
            square[3] += ((exact[1] - fine[1]).norm() / arm).powi(2);
        }
        let rms = square.map(|v| 100. * (v / list.len() as f64).sqrt());
        println!(
            "{}: {} patches, {} sections; table {:.1}% rms {:.1}% worst, moment {:.1}%; patches {:.1}% rms {:.1}% worst, moment {:.1}%",
            ship.name,
            hull.patches().len(),
            hull.sections().len(),
            rms[0],
            100. * worst[0],
            rms[2],
            rms[1],
            100. * worst[1],
            rms[3]
        );
        assert!(rms[0] < 3. && rms[1] < 3. && rms[2] < 2. && rms[3] < 2.);
        assert!(worst[0] < 0.12 && worst[1] < 0.12);
    }
}

#[test]
fn cutting_a_part_in_two_changes_nothing() {
    let whole = Hull::compile(vec![tube(1, -10., 10., 1.5)]).unwrap();
    let halves = Hull::compile(vec![tube(1, -10., 3., 1.5), tube(2, 3., 10., 1.5)]).unwrap();
    for d in directions(80) {
        for mach in [0.5, 1.2, 6.] {
            let (a, b) = (read(&whole, d, mach), read(&halves, d, mach));
            assert!((a[0] - b[0]).norm() < 0.02 * a[0].norm());
            assert!((a[1] - b[1]).norm() < 0.02 * a[0].norm() * 10.);
        }
    }
}

#[test]
fn a_lost_part_bares_the_face_behind_it() {
    let ship = booster();
    let hull = compile(&ship);
    let nose = BTreeSet::from([3, 4, 5, 6, 7]);
    let loss = hull.lose(&nose);
    let air = air(0.5);
    let drag = |h: &Hull, loss| {
        let r = h
            .read(
                [&air; 3],
                Vec3::x() * 900.,
                Vec3::zeros(),
                Vec3::zeros(),
                loss,
            )
            .unwrap();
        -r.load.force_n.x / r.dynamic_pressure_pa / ship.area_m2
    };
    let (before, now) = (drag(&hull, Condition::default()), drag(&hull, after(&loss)));
    assert!(
        !loss.bared.is_empty() && now > 3. * before,
        "{before} {now}"
    );
    // The craft that is left, built from nothing, has the same drag.
    let left = Hull::compile(ship.blocks[..2].to_vec()).unwrap();
    assert!((now / drag(&left, Condition::default()) - 1.).abs() < 0.03);
    let sections: Vec<u32> = hull.sections().iter().map(|s| s.first).collect();
    let rebuilt = hull.rebuilt(&loss);
    assert!(
        (drag(&rebuilt, Condition::default()) / drag(&left, Condition::default()) - 1.).abs()
            < 0.01
    );
    assert_eq!(
        sections,
        rebuilt
            .sections()
            .iter()
            .map(|s| s.first)
            .collect::<Vec<_>>()
    );

    // Error of the quick answer after the loss of any one part.
    for ship in [glider(), booster(), stage()] {
        let mut worst = (0_f64, 0);
        let mut mean = (0., 0.);
        for block in &ship.blocks {
            let hull = compile(&ship);
            let loss = hull.lose(&BTreeSet::from([block.id]));
            let quick: Vec<Vec3> = directions(40)
                .map(|d| {
                    hull.read(
                        [&air; 3],
                        d * 1500.,
                        Vec3::zeros(),
                        Vec3::zeros(),
                        after(&loss),
                    )
                    .unwrap()
                })
                .map(|r| r.load.force_n)
                .collect();
            let hull = hull.rebuilt(&loss);
            for (d, quick) in directions(40).zip(quick) {
                let exact = hull
                    .read(
                        [&air; 3],
                        d * 1500.,
                        Vec3::zeros(),
                        Vec3::zeros(),
                        Default::default(),
                    )
                    .unwrap();
                let miss = (quick - exact.load.force_n).norm() / exact.load.force_n.norm();
                if miss > worst.0 {
                    worst = (miss, block.id);
                }
                mean = (mean.0 + miss, mean.1 + 1.);
            }
        }
        println!(
            "{} after a loss: mean {:.1}%, worst {:.0}% without part {}",
            ship.name,
            100. * mean.0 / mean.1,
            100. * worst.0,
            worst.1
        );
        assert!(mean.0 / mean.1 < 0.1);
    }
}

#[test]
fn spin_is_damped_and_wind_and_vacuum_are_felt() {
    let air_ = air(0.5);
    for ship in [booster(), glider(), stage()] {
        let hull = compile(&ship);
        let center = Vec3::x() * hull.sections()[0].at_m.x;
        let torque = |spin: Vec3| {
            hull.read(
                [&air_; 3],
                Vec3::x() * 600.,
                spin,
                center,
                Default::default(),
            )
            .unwrap()
            .load
            .torque_nm
        };
        for axis in [Vec3::y(), Vec3::z()] {
            let push = torque(axis * 0.2) - torque(axis * -0.2);
            assert!(push.dot(&axis) < 0., "{} {axis}", ship.name);
        }
    }
    let hull = compile(&stage());
    let wind = Air {
        velocity_m_s: Vec3::y() * 40.,
        ..air_
    };
    let read = |air: &Air, v| {
        hull.read(
            [air; 3],
            v,
            Vec3::zeros(),
            Vec3::zeros(),
            Default::default(),
        )
        .unwrap()
    };
    let (gust, moving) = (read(&wind, Vec3::zeros()), read(&air_, Vec3::y() * -40.));
    assert_eq!(gust.load.force_n, moving.load.force_n);
    assert!(gust.load.force_n.y > 0.);
    let none = read(&air(0.), Vec3::x() * 7000.);
    assert_eq!(
        (none.load.force_n, none.load.torque_nm),
        (Vec3::zeros(), Vec3::zeros())
    );
    // In very thin gas only the shadow counts.
    let thin = read(&air(1e-10), Vec3::x() * 7800.);
    let round = std::f64::consts::PI * 2.05_f64.powi(2) + 4. * 0.05;
    let drag = -thin.load.force_n.x / thin.dynamic_pressure_pa;
    assert!((drag / (2.1 * round) - 1.).abs() < 0.12, "{drag}");
}

#[test]
fn the_force_never_exceeds_its_bound() {
    let mut closest = 0_f64;
    let far = [0.3, -0.35, 0.35, 0.3, 0.3, 0.3];
    let turned_far = Condition {
        loss: None,
        turns_rad: &far,
    };
    for ship in all().into_iter().chain([steered(), finned()]) {
        let hull = compile(&ship);
        let first = BTreeSet::from([ship.blocks[ship.blocks.len() / 2].id]);
        let loss = hull.lose(&first);
        for density in [1e-9, 1e-5, 1.2, 60.] {
            let air = air(density);
            for speed in [5., 150., 290., 330., 420., 900., 3000., 20_000.] {
                for d in directions(150) {
                    for (spin, now) in [
                        (0., Condition::default()),
                        (0.5, Condition::default()),
                        (0., after(&loss)),
                        (0., turned_far),
                    ] {
                        let spin = Vec3::new(0.3, 0.8, 0.52).normalize() * spin;
                        let most = speed + spin.norm() * hull.length_m();
                        let r = hull
                            .read([&air; 3], d * speed, spin, Vec3::zeros(), now)
                            .unwrap();
                        let share = r.load.force_n.norm() / hull.most_force_n(density, most);
                        assert!(share <= 1., "{} {density} {speed}", ship.name);
                        closest = closest.max(share);
                    }
                }
            }
        }
    }
    println!("largest share of the bound: {closest:.2}");
    assert!(closest > 0.05);
}

#[test]
fn large_craft_keep_at_most_sixteen_sections() {
    let mut blocks = vec![];
    for i in 0..256 {
        let at = [(i % 16) as f64, (i / 64) as f64, (i / 16 % 4) as f64];
        blocks.push(slab(256 - i, at, [0.5, 0.5, 0.5], false));
    }
    for i in 0..4 {
        blocks.push(slab(
            300 + i,
            [i as f64 * 4., 4.5, 1.5],
            [1., 1., 0.05],
            true,
        ));
    }
    let start = Instant::now();
    let hull = Hull::compile(blocks).unwrap();
    let compiled = start.elapsed();
    let start = Instant::now();
    let bytes = hull.fill();
    println!(
        "260 parts: {} patches, compiled in {compiled:.0?}, all of the table in {:.0?}, {} kB",
        hull.patches().len(),
        start.elapsed(),
        bytes / 1000
    );
    assert!(hull.sections().len() <= 16);
    assert!(hull.sections().windows(2).all(|w| w[0].first < w[1].first));
    assert!(hull.sections().iter().filter(|s| s.lifting).count() >= 1);
    // A solid block of 16 by 4 by 4 with four thin fins.
    let area: f64 = hull
        .patches()
        .iter()
        .filter(|p| p.covers.is_empty())
        .map(|p| p.area_m2)
        .sum();
    assert!(
        (area - (2. * (16. * 4. * 2. + 16.) + 4. * 8.4)).abs() < 1.,
        "{area}"
    );
}

#[test]
fn bad_parts_are_refused() {
    assert!(Hull::compile(vec![]).is_err());
    let part = slab(1, [0.; 3], [1.; 3], false);
    assert!(Hull::compile(vec![part.clone(), part.clone()]).is_err());
    let round = Block {
        lifting: true,
        hinge: None,
        ..tube(2, 0., 1., 1.)
    };
    assert!(Hull::compile(vec![round]).is_err());
    let across = slab(3, [0.; 3], [0.1, 1., 1.], true);
    assert!(Hull::compile(vec![across]).is_err());
    let flat = Block {
        half_extents_m: Vec3::new(1., 0., 1.),
        ..part
    };
    assert!(Hull::compile(vec![flat]).is_err());
}

#[test]
fn turning_the_whole_design_turns_the_force() {
    let turn = Rotation::from_scaled_axis(Vec3::new(0.4, -0.7, 0.9));
    let ship = stage();
    let turned: Vec<Block> = ship
        .blocks
        .iter()
        .map(|b| Block {
            pose: Pose::from_parts(Vec3::zeros().into(), turn) * b.pose,
            ..b.clone()
        })
        .collect();
    let (a, b) = (compile(&ship), Hull::compile(turned).unwrap());
    for d in directions(60) {
        let (x, y) = (read(&a, d, 3.), read(&b, turn * d, 3.));
        assert!((turn * x[0] - y[0]).norm() < 0.06 * x[0].norm());
    }
}

/// Angles of all hinged parts for a stick.
fn angles(ship: &Ship, hull: &Hull, center: Vec3, stick: Vec3) -> Vec<f64> {
    let hinges = ship.blocks.iter().filter_map(|b| b.hinge);
    let mixes = hull.mixes(center).unwrap();
    let turn = |(h, mix)| {
        Hinge {
            mix: Some(mix),
            ..h
        }
        .target(stick)
    };
    hinges.zip(mixes).map(turn).collect()
}

#[test]
fn hinged_parts_turn_the_craft_the_way_the_stick_asks() {
    for (ship, center, attitudes) in [
        (steered(), Vec3::new(-4.3, -0.5, 0.), [2., 10., 30.]),
        (finned(), Vec3::new(22., 0., 0.), [0., 2., 5.]),
    ] {
        let hull = compile(&ship);
        for mach in [0.3, 0.9, 2., 6.] {
            for tilt in attitudes {
                // A stalled wing no longer answers its flap.
                if mach < 1. && tilt > 20. {
                    continue;
                }
                let d = flow(tilt);
                let torque = |stick| {
                    let turns = angles(&ship, &hull, center, stick);
                    let now = Condition {
                        loss: None,
                        turns_rad: &turns,
                    };
                    let r = hull
                        .read([&air(0.5); 3], d * mach * SOUND, Vec3::zeros(), center, now)
                        .unwrap();
                    r.load.torque_nm / (r.dynamic_pressure_pa * ship.area_m2 * ship.length_m)
                };
                let rest = torque(Vec3::zeros());
                for axis in 0..3 {
                    let up = torque(Vec3::ith(axis, 1.)) - rest;
                    let down = torque(Vec3::ith(axis, -1.)) - rest;
                    println!(
                        "{} Mach {mach}, {tilt} degrees, stick {axis}: {:.4?} {:.4?}",
                        ship.name,
                        up.as_slice(),
                        down.as_slice()
                    );
                    // A fin behind the body loses its air at a high angle.
                    if axis == 1 && tilt > 5. && mach > 2. {
                        continue;
                    }
                    assert!(up[axis] > 0. && down[axis] < 0.);
                    // Roll and pitch do not disturb each other, as long as
                    // both sides of an elevon work. Far above the speed of
                    // sound only the side that faces the flow does.
                    if axis != 1 && mach < 3. {
                        let other = 2 - axis;
                        let own = torque(Vec3::ith(other, 1.)) - rest;
                        assert!(up[other].abs() < 0.2 * own[other]);
                    }
                }
            }
        }
    }
}

#[test]
fn stored_angles_agree_with_a_craft_built_at_that_angle() {
    for ship in [steered(), finned()] {
        let hull = compile(&ship);
        let count = ship.blocks.iter().filter(|b| b.hinge.is_some()).count();
        let mut square = 0.;
        let mut worst = 0_f64;
        let list: Vec<Vec3> = directions(100).collect();
        for share in [-1., -0.5, 0.5, 1.] {
            let turns: Vec<f64> = (0..count)
                .map(|i| if i % 2 == 0 { 0.3 } else { -0.3 } * share)
                .collect();
            let mut built = ship.blocks.clone();
            let hinged = built.iter_mut().filter(|b| b.hinge.is_some());
            for (b, a) in hinged.zip(&turns) {
                let h = b.hinge.take().unwrap();
                let turn = h.rotation(*a);
                let at = h.pivot_m + turn * (b.pose.translation.vector - h.pivot_m);
                b.pose = Pose::from_parts(at.into(), turn * b.pose.rotation);
            }
            let built = Hull::compile(built).unwrap();
            let now = Condition {
                loss: None,
                turns_rad: &turns,
            };
            for d in &list {
                let get = |hull: &Hull, now| {
                    let v = d * 6. * SOUND;
                    let r = hull.read([&air(0.5); 3], v, Vec3::zeros(), Vec3::zeros(), now);
                    r.unwrap().load.force_n
                };
                let (a, b) = (get(&hull, now), get(&built, Condition::default()));
                let miss = (a - b).norm() / b.norm();
                square += miss * miss;
                worst = worst.max(miss);
            }
        }
        let rms = (square / 400.).sqrt();
        println!(
            "{} turned: {:.1}% rms, {:.1}% worst",
            ship.name,
            100. * rms,
            100. * worst
        );
        assert!(rms < 0.03 && worst < 0.15);
    }
}

#[test]
fn bad_hinges_are_refused() {
    let with = |change: &dyn Fn(&mut Hinge)| {
        let mut ship = steered();
        change(
            ship.blocks
                .iter_mut()
                .find_map(|b| b.hinge.as_mut())
                .unwrap(),
        );
        Hull::compile(ship.blocks)
    };
    assert!(with(&|_| ()).is_ok());
    assert!(with(&|h| h.axis *= 2.).is_err());
    assert!(with(&|h| h.pivot_m.x = f64::NAN).is_err());
    assert!(with(&|h| h.travel_rad = [0.1, 0.3]).is_err());
    assert!(with(&|h| h.travel_rad = [0., 0.]).is_err());
    assert!(with(&|h| h.rate_rad_s = 0.).is_err());
    assert!(with(&|h| h.mix = Some(Vec3::repeat(2.))).is_err());
    // A flap must turn about its span.
    assert!(with(&|h| h.axis = Vec3::x()).is_err());
    let hinge = steered().blocks.iter().find_map(|b| b.hinge);
    let only = Block {
        hinge,
        ..slab(1, [0.; 3], [1.; 3], false)
    };
    assert!(Hull::compile(vec![only]).is_err());
}

/// Force and moment that hinged parts add, over dynamic pressure.
fn added(hull: &Hull, d: Vec3, mach: f64, about: Vec3, turns: &[f64]) -> [Vec3; 2] {
    let [now, rest] = [turns, &[]].map(|turns_rad| {
        let now = Condition {
            loss: None,
            turns_rad,
        };
        let v = d * mach * SOUND;
        let r = hull.read([&air(0.5); 3], v, Vec3::zeros(), about, now);
        let r = r.unwrap();
        [
            r.load.force_n / r.dynamic_pressure_pa,
            r.load.torque_nm / r.dynamic_pressure_pa,
        ]
    });
    [now[0] - rest[0], now[1] - rest[1]]
}

/// NASA TP-1779, figures 5 and 7: flight, tunnel and data book, per degree.
#[test]
fn elevons_are_near_the_measured_ones() {
    let ship = steered();
    let hull = compile(&ship);
    let (area, chord, span) = (ship.area_m2, 12.06, 23.79);
    // 65% of the body length behind the nose.
    let about = Vec3::new(17. - 0.65 * ship.length_m, -0.5, 0.);
    let angle = 5_f64.to_radians();
    for mach in [0.4, 0.6] {
        for tilt in [2., 6., 10.] {
            let turned = |right: f64, left: f64| {
                let [f, m] = added(&hull, flow(tilt), mach, about, &[right, left]);
                (
                    f.y / area / 5.,
                    m.z / area / chord / 5.,
                    m.x / area / span / 5.,
                )
            };
            // Which way each elevon lifts.
            let [a, b] = [turned(angle, 0.).0, turned(0., angle).0].map(f64::signum);
            let (normal, pitch, _) = turned(a * angle, b * angle);
            let roll = turned(a * angle, -b * angle).2.abs();
            println!(
                "elevon Mach {mach}, {tilt} degrees: normal {normal:.4}, pitch {pitch:.4}, roll {roll:.4}"
            );
            // Measured: 0.014 to 0.019, 0.0034 to 0.0041 and about -0.0088.
            assert!((0.014..0.025).contains(&normal));
            assert!((0.0034..0.0052).contains(&roll));
            assert!((-0.0100..-0.0070).contains(&pitch));
        }
    }
}

#[test]
fn a_flap_acts_at_its_own_place_along_the_span() {
    let wing = |out: f64, flaps: &[(f64, f64)]| {
        let mut blocks = vec![slab(1, [0.; 3], [8., 1., 1.], false)];
        let middle = 0.5 * (1. + out);
        blocks.push(slab(2, [0.5, 0., middle], [1.5, 0.1, middle - 1.], true));
        for (i, (from, to)) in flaps.iter().enumerate() {
            let hinge = Hinge {
                pivot_m: Vec3::new(-1., 0., *from),
                axis: Vec3::z(),
                travel_rad: [-0.35, 0.35],
                rate_rad_s: 1.,
                mix: None,
            };
            let at = [-1.51, 0., 0.5 * (from + to)];
            blocks.push(Block {
                hinge: Some(hinge),
                ..slab(3 + i as u32, at, [0.5, 0.05, 0.5 * (to - from)], true)
            });
        }
        Hull::compile(blocks).unwrap()
    };
    let gain = |flaps: &[(f64, f64)]| {
        let hull = wing(7., flaps);
        let turns = vec![0.1; flaps.len()];
        let [f, m] = added(&hull, Vec3::x(), 0.3, Vec3::zeros(), &turns);
        println!("flaps {flaps:?}: lift {:.3}, {:.2} m out", f.y, -m.x / f.y);
        (f.y, -m.x / f.y)
    };
    let (full, inner, outer) = (gain(&[(1., 7.)]), gain(&[(1., 4.)]), gain(&[(4., 7.)]));
    let both = gain(&[(1., 4.), (4., 7.)]);
    // The body takes a small part of the lift, at its own middle.
    assert!((1.8..2.5).contains(&inner.1) && (4.4..5.5).contains(&outer.1));
    assert!((inner.0 / full.0 - 0.5).abs() < 0.03 && (outer.0 / full.0 - 0.5).abs() < 0.03);
    assert!((both.0 / full.0 - 1.).abs() < 0.03 && (both.1 - full.1).abs() < 0.05);

    // Without its flap the wing is as large as one that never had any.
    let hull = wing(7., &[(1., 7.)]);
    let loss = hull.lose(&BTreeSet::from([3]));
    let plain = wing(7., &[]);
    let lift = |hull: &Hull, now| {
        let v = flow(4.) * 0.3 * SOUND;
        let r = hull.read([&air(0.5); 3], v, Vec3::zeros(), Vec3::zeros(), now);
        r.unwrap().load
    };
    let (left, never) = (
        lift(&hull, after(&loss)),
        lift(&plain, Condition::default()),
    );
    assert!((left.force_n - never.force_n).norm() < 0.02 * never.force_n.norm());
    assert!((left.torque_nm - never.torque_nm).norm() < 0.02 * never.torque_nm.norm());
    let had = lift(&hull, Condition::default()).force_n.y;
    assert!(had > 1.1 * never.force_n.y);
}
