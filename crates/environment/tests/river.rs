//! Rivers in the ground that the game stands on: the same from any tile, at
//! any level and in any order, on worlds of very different size.
use gravity_environment::{
    column::{Column, Layer},
    planet::{
        Climate, Definition, Face, Memo, Nature, Planet, Rivers, Shape, Surface, TileKey, VERSION,
    },
};
use gravity_spatial::Vec3;

struct World {
    radius_m: f64,
    relief_m: f64,
    range_m: f64,
    gravity_m_s2: f64,
    air_kg_m3: f64,
    age: f64,
    strata_m: f64,
    sea: f64,
    seed: u32,
}
const WORLDS: [World; 4] = [
    // Mountains on Earth, down to a sea.
    World {
        radius_m: 6.371e6,
        relief_m: 3100.,
        range_m: 7100.,
        gravity_m_s2: 9.81,
        air_kg_m3: 1.2,
        age: 0.3,
        strata_m: 0.,
        sea: 0.23,
        seed: 7,
    },
    // Beds of hard and soft rock.
    World {
        radius_m: 6.371e6,
        relief_m: 2050.,
        range_m: 4700.,
        gravity_m_s2: 9.81,
        air_kg_m3: 1.2,
        age: 0.3,
        strata_m: 110.,
        sea: 0.23,
        seed: 11,
    },
    // Methane rain on a cold moon.
    World {
        radius_m: 2.575e6,
        relief_m: 900.,
        range_m: 8000.,
        gravity_m_s2: 1.35,
        air_kg_m3: 5.4,
        age: 0.6,
        strata_m: 0.,
        sea: 0.,
        seed: 21,
    },
    // A tiny world with craters.
    World {
        radius_m: 6e4,
        relief_m: 1200.,
        range_m: 5000.,
        gravity_m_s2: 0.3,
        air_kg_m3: 0.05,
        age: 1.,
        strata_m: 0.,
        sea: 0.,
        seed: 3,
    },
];

impl World {
    fn build(&self, rivers: bool) -> Planet {
        let knot = |height_m, density_kg_m3| Layer {
            height_m,
            density_kg_m3,
            temperature_k: 270.,
            sound_m_s: 330.,
            wind_m_s: Vec3::zeros(),
        };
        let nature = Nature {
            radius_m: self.radius_m,
            gravity_m_s2: self.gravity_m_s2,
            air_kg_m3: self.air_kg_m3,
            liquid: 0.6,
            age: self.age,
        };
        let shape = Shape {
            strata_m: self.strata_m,
            ridged: false,
            rivers: rivers.then(|| Rivers::of(nature).unwrap().unwrap()),
            ..Shape::of(nature).unwrap()
        };
        Definition {
            version: VERSION,
            radius_m: self.radius_m,
            spin_rad_s: 0.,
            relief_m: self.relief_m,
            range_m: self.range_m,
            sea_fraction: self.sea,
            seed: self.seed,
            climate: Climate {
                seed: 5,
                equator_k: 291.,
                pole_k: 280.,
                lapse_k_per_km: 3.,
                humidity: 0.4,
                wind_east_m_s: 6.,
                wind_north_m_s: 3.,
                gust_m_s: 5.,
                cell_m: 4500.,
                mixing_height_m: 9000.,
            },
            air: Column {
                layers: vec![knot(0., 1.2), knot(60_000., 0.001), knot(100_000., 0.)],
            },
            grades: vec![],
            landform: Some(shape),
            weather: None,
            roads: None,
            medium: None,
            globe: None,
            places: vec![],
            seasons: None,
            veil: None,
            facing: None,
        }
        .build()
        .unwrap()
    }
    /// A place some metres from a middle, along two lines across it.
    fn place(&self, middle: Vec3, x: f64, y: f64) -> Vec3 {
        let e = middle.cross(&Vec3::new(0.2, 0.3, 0.9)).normalize();
        let f = middle.cross(&e).normalize();
        (middle.normalize() * self.radius_m + e * x + f * y).normalize()
    }
}
/// A face, a corner of the cube and a pole.
fn middles() -> [Vec3; 3] {
    [
        Vec3::new(1., 0.1, 0.2),
        Vec3::new(1., 1., 1.),
        Vec3::new(0., 0., 1.),
    ]
}
fn mean(a: &Surface, b: &Surface) -> f64 {
    let (a, b) = (a.cover.layers(), b.cover.layers());
    (0..8).fold(0.0_f64, |s, i| s.max((a[i] - b[i]).abs()))
}

#[test]
fn a_place_has_the_same_river_in_any_order_and_level() {
    let mut digest = 0xcbf2_9ce4_8422_2325_u64;
    for world in &WORLDS {
        let p = world.build(true);
        for middle in middles() {
            let at = |i: i32| {
                let t = f64::from(i);
                let step = 0.01 * world.range_m;
                world.place(middle, step * t, step * (0.3 * t + 9. * (t % 7.)))
            };
            let mut memo = Memo::default();
            let there: Vec<_> = (0..120)
                .map(|i| p.view(at(i), 8., &mut memo).unwrap())
                .collect();
            // From the other end, after a coarse and a fine look at each place.
            let mut memo = Memo::default();
            for i in (0..120).rev() {
                p.view(at(i), 90., &mut memo).unwrap();
                p.view(at(i), 1., &mut memo).unwrap();
                let s = p.view(at(i), 8., &mut memo).unwrap();
                assert_eq!(s, there[i as usize]);
                for v in [s.height_m, s.above_m] {
                    digest = (digest ^ v.to_bits()).wrapping_mul(0x0100_0000_01b3);
                }
            }
            // Alone.
            let alone = p.view(at(61), 8., &mut Memo::default()).unwrap();
            assert_eq!(alone, there[61]);
        }
    }
    // The same on every machine. A change here moves every stored world that
    // has rivers.
    assert_eq!(digest, 10_239_483_090_659_514_420);
}

#[test]
fn tiles_beside_each_other_share_every_bit_of_their_edge() {
    for world in &WORLDS {
        let p = world.build(true);
        // Tiles of about 2 km, on both sides of an edge of the cube.
        let level = (world.radius_m / 1300.).log2().ceil() as u8;
        let last = (1_u32 << level) - 1;
        let y = last / 2 + 5;
        let segments = 16;
        let tile = |face, x| {
            let key = TileKey { face, level, x, y };
            let t = p.tile(key, segments).unwrap();
            let all = (0..=segments).flat_map(|j| (0..=segments).map(move |i| [i, j]));
            all.map(|cell| key.direction(cell, segments).unwrap())
                .zip(t.samples)
                .collect::<Vec<_>>()
        };
        // How many samples both have, after checking that those are equal.
        let shared = |a: &[(Vec3, Surface)], b: &[(Vec3, Surface)]| {
            let mut count = 0;
            for (at, s) in a {
                for (_, o) in b.iter().filter(|(o, _)| o == at) {
                    assert_eq!(s, o);
                    count += 1;
                }
            }
            count
        };
        assert_eq!(shared(&tile(Face::PosX, 40), &tile(Face::PosX, 41)), 17);
        // One of these two lies across the edge of the cube.
        let edge = tile(Face::PosX, last);
        let across = [last, 0].map(|x| shared(&edge, &tile(Face::PosY, x)));
        assert!(across.contains(&17), "{across:?}");
    }
}

#[test]
fn ground_and_cover_have_no_steps_beside_a_river() {
    for world in &WORLDS {
        let p = world.build(true);
        let (mut wet, mut near) = (0, 0);
        let mut memo = Memo::default();
        // The lowest places beside water in a square of land.
        let middle = Vec3::new(1., 1., 1.);
        let step = 0.012 * world.range_m;
        let mut low: Vec<_> = (0..3600)
            .map(|i| {
                let (x, y) = (step * f64::from(i % 60), step * f64::from(i / 60));
                let at = world.place(middle, x, y);
                (p.view(at, 8., &mut memo).unwrap().above_m, x, y)
            })
            .collect();
        low.sort_by(|a, b| a.0.total_cmp(&b.0));
        for (k, (_, x0, y0)) in low.into_iter().take(12).enumerate() {
            let (along, side) = if k % 2 == 0 { (1., 0.4) } else { (0.3, -1.) };
            let mut look = |t: f64| {
                let at = world.place(middle, x0 + along * t, y0 + side * t);
                p.view(at, 0.2, &mut memo).unwrap()
            };
            let mut last = (-200., look(-200.));
            for i in 1..400 {
                let x = f64::from(i) - 200.;
                let next = (x, look(x));
                wet += i32::from(next.1.above_m < 0.);
                near += i32::from(next.1.above_m < 60.);
                // Close in on the greater half of any change. Only a step is
                // still there within a millimetre.
                let size = |a: &Surface, b: &Surface| {
                    ((a.height_m - b.height_m).abs() / 0.1)
                        .max((a.above_m - b.above_m).abs() / 0.1)
                        .max(mean(a, b) / 0.02)
                };
                let (mut a, mut b) = (last, next);
                while size(&a.1, &b.1) > 1. && b.0 - a.0 > 1e-3 {
                    let x = 0.5 * (a.0 + b.0);
                    let m = (x, look(x));
                    if size(&m.1, &a.1) > size(&m.1, &b.1) {
                        b = m;
                    } else {
                        a = m;
                    }
                }
                // The shore of the sea has an edge of its own.
                let shore = a.1.height_m.min(b.1.height_m) == 0.;
                assert!(shore || size(&a.1, &b.1) <= 1., "{a:?} {b:?}");
                last = next;
            }
        }
        assert!(near > 300 && wet > 3, "{near} {wet}");
    }
}

#[test]
fn plants_follow_the_water() {
    // The same places with and without rivers. What grows by the water needs
    // no name of a biome.
    let world = &WORLDS[0];
    let (p, dry) = (world.build(true), world.build(false));
    let (mut memo, mut other) = (Memo::default(), Memo::default());
    let mut sums = [[0.; 3]; 2];
    for i in 0..80 {
        for j in 0..80 {
            let at = world.place(
                Vec3::new(1., 0.1, 0.2),
                90. * f64::from(i),
                90. * f64::from(j),
            );
            let s = p.view(at, 8., &mut memo).unwrap();
            let o = dry.view(at, 8., &mut other).unwrap();
            assert_eq!(o.above_m, 60.);
            if s.above_m >= 0. && s.above_m < 5. {
                sums[0][0] += 1.;
                sums[0][1] += s.cover.riparian;
                sums[0][2] += o.cover.riparian;
            } else if s.above_m > 40. {
                sums[1][0] += 1.;
                sums[1][1] += s.cover.riparian;
            }
        }
    }
    let [[n, by, before], [m, far, _]] = sums;
    assert!(n > 30. && m > 1000., "{sums:?}");
    assert!(
        by / n > 0.4 && by > 1.5 * before && by / n > 5. * far / m,
        "{sums:?}"
    );
}

#[test]
fn a_world_without_running_liquid_has_no_rivers() {
    let nature = Nature {
        radius_m: 1.7e6,
        gravity_m_s2: 1.6,
        air_kg_m3: 0.,
        liquid: 0.5,
        age: 1.,
    };
    assert_eq!(Rivers::of(nature), Ok(None));
    let shape = Shape::of(nature).unwrap();
    assert!(shape.rivers.is_none());
}
