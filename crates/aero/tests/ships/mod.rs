//! Reference craft made of plain parts, +X nose, +Y up, +Z right, in metres.
//! Sizes come from the reports named in docs/design/aerodynamics.md. Shapes
//! are simplified: a few convex pieces each, with sharp edges.
#![allow(dead_code)]
use gravity_aero::hull::{Block, Hull, Reading};
use gravity_assembly::{Form, Pose};
use gravity_environment::Air;
use gravity_spatial::{Point, Rotation, Vec3};
use std::f64::consts::{FRAC_PI_2, TAU};

pub struct Ship {
    pub name: &'static str,
    pub blocks: Vec<Block>,
    pub area_m2: f64,
    pub length_m: f64,
}

pub fn convex(id: u32, points: Vec<Vec3>, lifting: bool) -> Block {
    let middle = points.iter().sum::<Vec3>() / points.len() as f64;
    Block {
        id,
        pose: Pose::translation(middle.x, middle.y, middle.z),
        half_extents_m: Vec3::repeat(1.),
        form: Some(Form::Convex {
            vertices_m: points.iter().map(|p| Point::from(p - middle)).collect(),
        }),
        lifting,
    }
}
/// Solid of revolution about X through (x, radius) pairs.
pub fn turned(id: u32, profile: &[(f64, f64)], sides: usize) -> Block {
    let mut points = vec![];
    for &(x, r) in profile {
        if r == 0. {
            points.push(Vec3::x() * x);
            continue;
        }
        for i in 0..sides {
            let (s, c) = (TAU * i as f64 / sides as f64).sin_cos();
            points.push(Vec3::new(x, r * c, r * s));
        }
    }
    convex(id, points, false)
}
pub fn tube(id: u32, from: f64, to: f64, radius_m: f64) -> Block {
    Block {
        id,
        pose: Pose::from_parts(
            Vec3::new(0.5 * (from + to), 0., 0.).into(),
            Rotation::from_scaled_axis(Vec3::z() * -FRAC_PI_2),
        ),
        half_extents_m: Vec3::repeat(1.),
        form: Some(Form::CylinderY {
            half_height_m: 0.5 * (to - from),
            radius_m,
        }),
        lifting: false,
    }
}
pub fn slab(id: u32, center: [f64; 3], half: [f64; 3], lifting: bool) -> Block {
    Block {
        id,
        pose: Pose::translation(center[0], center[1], center[2]),
        half_extents_m: half.into(),
        form: None,
        lifting,
    }
}
/// Both faces of a flat outline, given as (x, along span) with a half
/// thickness, mapped to three axes.
fn plate(outline: &[(f64, f64, f64)], map: impl Fn(f64, f64, f64) -> Vec3) -> Vec<Vec3> {
    let both = outline
        .iter()
        .flat_map(|&(x, s, t)| [(x, s, t), (x, s, -t)]);
    both.map(|(x, s, t)| map(x, s, t)).collect()
}

/// Apollo command module. It flies with -X first.
pub fn capsule() -> Ship {
    let (round, half) = (4.694, 23_f64.to_radians());
    let mut profile = vec![(0., 0.)];
    for a in [8_f64.to_radians(), 16_f64.to_radians(), half] {
        profile.push((round * (1. - a.cos()), round * a.sin()));
    }
    let edge = round * (1. - half.cos()) + 0.2;
    profile.push((edge, 1.956));
    profile.push((edge + (1.956 - 0.3) / 33_f64.to_radians().tan(), 0.3));
    Ship {
        name: "capsule",
        blocks: vec![turned(1, &profile, 24)],
        area_m2: 12.017,
        length_m: 3.912,
    }
}

/// Space Shuttle orbiter.
pub fn glider() -> Ship {
    let (half, floor) = (3.4, -3.1);
    // Flat underside, rounded top.
    let ring = |x: f64, w: f64, bottom: f64, top: f64| {
        let side = bottom + 0.45 * (top - bottom);
        [
            (w, bottom),
            (w, side),
            (0.8 * w, bottom + 0.8 * (top - bottom)),
            (0.35 * w, top),
        ]
        .into_iter()
        .flat_map(move |(z, y)| [Vec3::new(x, y, z), Vec3::new(x, y, -z)])
    };
    let nose = ring(9., half, floor, 3.1)
        .chain(ring(13.5, 2.5, floor, 1.6))
        .chain(ring(17., 0.8, -2.4, -0.6));
    let body = ring(9., half, floor, 3.1).chain(ring(-15.8, half, floor, 3.1));
    // Exposed wing: root chord 14.28 m, tip 3.5 m, 8.5 m from body to tip.
    let outline = [
        (-0.6, 0., 0.7),
        (-14.9, 0., 0.15),
        (-13.4, 8.5, 0.1),
        (-9.9, 8.5, 0.2),
    ];
    let wing = |side: f64| {
        plate(&outline, |x, s, t| {
            Vec3::new(x, floor + 0.7 + t + 0.06 * s, side * (half + s))
        })
    };
    // Engine pods beside the tail, pointed at the front.
    let pod = |id, side: f64| {
        let corners = [
            (-8., 0.1, 1.5, 0.1),
            (-10.5, 1., 1.2, 0.8),
            (-16., 1.1, 1.1, 0.9),
        ];
        let points = corners.into_iter().flat_map(|(x, w, y, h)| {
            [(0., -h), (0., h), (w, -h), (w, 0.6 * h)]
                .map(|(z, up)| Vec3::new(x, y + 0.6 + up, side * (half + z)))
        });
        convex(id, points.collect(), false)
    };
    let tail = [
        (-8.5, 0., 0.35),
        (-15.4, 0., 0.1),
        (-19.2, 8., 0.05),
        (-16.4, 8., 0.15),
    ];
    Ship {
        name: "glider",
        blocks: vec![
            convex(1, body.collect(), false),
            convex(2, nose.collect(), false),
            convex(3, wing(1.), true),
            convex(4, wing(-1.), true),
            convex(5, plate(&tail, |x, s, t| Vec3::new(x, 3.1 + s, t)), true),
            pod(6, 1.),
            pod(7, -1.),
        ],
        area_m2: 249.91,
        length_m: 32.77,
    }
}

/// Saturn V without its fins and escape tower.
pub fn booster() -> Ship {
    let parts = vec![
        tube(1, 0., 42., 5.03),
        tube(2, 42., 66.8, 5.03),
        turned(3, &[(66.8, 5.03), (72.6, 3.3)], 48),
        tube(4, 72.6, 85.5, 3.3),
        turned(5, &[(85.5, 3.3), (94., 1.956)], 48),
        tube(6, 94., 101., 1.956),
        turned(7, &[(101., 1.956), (104.3, 0.2)], 48),
    ];
    Ship {
        name: "booster",
        blocks: parts,
        area_m2: 79.46,
        length_m: 104.3,
    }
}

/// HL-20 lifting body in its full size of 8.61 m.
pub fn lifter() -> Ship {
    let ring = |x: f64, w: f64, bottom: f64, top: f64| {
        [
            (w, bottom + 0.15),
            (0.8 * w, bottom),
            (0.75 * w, 0.6 * top),
            (0.35 * w, top),
        ]
        .into_iter()
        .flat_map(move |(z, y)| [Vec3::new(x, y, z), Vec3::new(x, y, -z)])
    };
    let body = ring(-3.9, 2.115, -0.55, 0.95)
        .chain(ring(-1., 2.0, -0.7, 1.1))
        .chain(ring(2.5, 1.3, -0.6, 0.7))
        .chain(ring(4.7, 0.3, -0.1, 0.25));
    let fin = [
        (-1.6, 0., 0.12),
        (-3.9, 0., 0.05),
        (-4.6, 1.9, 0.03),
        (-3.4, 1.9, 0.06),
    ];
    let (s50, c50) = 50_f64.to_radians().sin_cos();
    let side = |k: f64| {
        plate(&fin, |x, s, t| {
            Vec3::new(x, -0.3 + s50 * s + c50 * t, k * (2.02 + c50 * s - s50 * t))
        })
    };
    let center = [
        (-1.6, 0., 0.1),
        (-3.8, 0., 0.05),
        (-4.2, 1.2, 0.03),
        (-3.3, 1.2, 0.05),
    ];
    Ship {
        name: "lifter",
        blocks: vec![
            convex(1, body.collect(), true),
            convex(2, side(1.), true),
            convex(3, side(-1.), true),
            convex(4, plate(&center, |x, s, t| Vec3::new(x, 0.95 + s, t)), true),
        ],
        area_m2: 26.61,
        length_m: 8.61,
    }
}

/// Single-stage cone of 12 m with a base of 4.1 m and four folded legs.
pub fn stage() -> Ship {
    let mut blocks = vec![
        turned(1, &[(0., 2.05), (9.5, 0.95)], 48),
        turned(2, &[(9.5, 0.95), (11.2, 0.55), (12., 0.)], 32),
    ];
    for i in 0..4 {
        let (s, c) = (TAU * (i as f64 + 0.5) / 4.).sin_cos();
        blocks.push(slab(3 + i, [1.2, 2.2 * c, 2.2 * s], [1.1, 0.2, 0.2], false));
    }
    Ship {
        name: "stage",
        blocks,
        area_m2: 13.2,
        length_m: 12.,
    }
}

pub fn all() -> Vec<Ship> {
    vec![capsule(), glider(), booster(), lifter(), stage()]
}

pub const SOUND: f64 = 300.;
pub fn air(density_kg_m3: f64) -> Air {
    Air {
        density_kg_m3,
        sound_m_s: SOUND,
        temperature_k: 250.,
        velocity_m_s: Vec3::zeros(),
        until_us: i64::MAX,
    }
}
/// Direction of travel with the nose `degrees` above it. 180 is tail first.
pub fn flow(degrees: f64) -> Vec3 {
    let (s, c) = degrees.to_radians().sin_cos();
    Vec3::new(c, -s, 0.)
}
pub fn at(hull: &Hull, flow: Vec3, mach: f64, about: Vec3) -> Reading {
    let air = air(0.5);
    hull.read([&air; 3], flow * mach * SOUND, Vec3::zeros(), about, None)
        .unwrap()
}
/// Lift, drag and pitching moment coefficients. Pitch is positive nose up.
pub fn polar(ship: &Ship, hull: &Hull, degrees: f64, mach: f64, about: Vec3) -> [f64; 3] {
    let d = flow(degrees);
    let r = at(hull, d, mach, about);
    let scale = r.dynamic_pressure_pa * ship.area_m2;
    let up = Vec3::new(-d.y, d.x, 0.);
    [
        r.load.force_n.dot(&up) / scale,
        -r.load.force_n.dot(&d) / scale,
        r.load.torque_nm.z / (scale * ship.length_m),
    ]
}
