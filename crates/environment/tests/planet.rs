use gravity_environment::{
    Atmosphere,
    column::{Column, Layer},
    planet::{
        Biome, Climate, Definition, Face, Grade, Impacts, Memo, Nature, Network, Patch, Planet,
        Road, Scarps, Shape, TileKey, VERSION,
        water::{Sea, Wave},
    },
};
use gravity_spatial::Vec3;

const RECORDED: u64 = 13_542_526_620_704_884_957;

fn recipe() -> Definition {
    let knot = |height_m, density_kg_m3| Layer {
        height_m,
        density_kg_m3,
        temperature_k: 285.,
        sound_m_s: 340.,
        wind_m_s: Vec3::zeros(),
    };
    Definition {
        version: VERSION,
        radius_m: 6_371_000.,
        spin_rad_s: 0.00007292115,
        relief_m: 2400.,
        range_m: 24_000.,
        sea_fraction: 0.17,
        seed: 73,
        climate: Climate {
            seed: 272,
            equator_k: 302.,
            pole_k: 242.,
            lapse_k_per_km: 7.,
            humidity: 0.61,
            wind_east_m_s: 12.,
            wind_north_m_s: -4.,
            gust_m_s: 3.3,
            cell_m: 5000.,
            mixing_height_m: 9_000.,
        },
        air: Column {
            layers: vec![knot(0., 1.2), knot(60_000., 0.001), knot(100_000., 0.)],
        },
        grades: vec![],
        landform: None,
        roads: None,
        weather: None,
        medium: None,
        globe: None,
        places: vec![],
        seasons: None,
        veil: None,
    }
}

fn apron(id: u32, priority: i16, height: f64) -> Grade {
    Grade {
        id,
        priority,
        direction: [1., 0., 0.],
        yaw_rad: 0.,
        half_extent_m: [32., 18.],
        shoulder_m: 24.,
        elevation_m: height,
    }
}

#[test]
fn seeded_tiles_are_independent_of_visit_order_and_lod() {
    let d = recipe();
    let p = d.clone().build().unwrap();
    let pos_x = TileKey {
        face: Face::PosX,
        level: 0,
        x: 0,
        y: 0,
    };
    let tile = p.tile(pos_x, 16).unwrap();
    let east = p
        .tile(
            TileKey {
                face: Face::PosY,
                ..pos_x
            },
            16,
        )
        .unwrap();
    let north = p
        .tile(
            TileKey {
                face: Face::PosZ,
                ..pos_x
            },
            16,
        )
        .unwrap();
    for i in 0..=16 {
        assert_eq!(tile.samples[i * 17 + 16], east.samples[i * 17]);
        assert_eq!(tile.samples[16 * 17 + i], north.samples[i]);
    }
    for (i, k) in pos_x.children().unwrap().iter().enumerate() {
        assert_eq!(k.parent(), Some(pos_x));
        let child = p.tile(*k, 16).unwrap();
        for j in 0..=8 {
            for a in 0..=8 {
                assert_eq!(
                    tile.samples[17 * ((i / 2) * 8 + j) + (i % 2) * 8 + a],
                    child.samples[2 * (j * 17 + a)]
                );
            }
        }
    }
    for s in &tile.samples {
        let w = s.cover.layers();
        assert!(w.iter().all(|v| (0.0..=1.0).contains(v)));
        assert!((w.iter().sum::<f64>() - 1.).abs() < 1e-12);
        assert!((tile.heights_m[0]..=tile.heights_m[1]).contains(&s.height_m));
    }
    assert_eq!(
        d.clone().build().unwrap().tile(pos_x, 16).unwrap().samples,
        tile.samples
    );
    assert_ne!(
        Definition { seed: 74, ..d }
            .build()
            .unwrap()
            .tile(pos_x, 16)
            .unwrap()
            .samples,
        tile.samples
    );
    let last = TileKey {
        level: 24,
        x: (1 << 24) - 1,
        y: 0,
        ..pos_x
    };
    assert!(last.direction([256, 256], 256).is_ok());
    assert!(last.children().is_err());
    assert!(p.tile(pos_x, 255).is_err());
    assert!(
        p.tile(
            TileKey {
                level: 255,
                ..pos_x
            },
            16
        )
        .is_err()
    );
}

#[test]
fn overlapping_grades_are_ordered_and_do_not_change_the_rest_of_the_body() {
    let mut d = recipe();
    let raw = d.clone().build().unwrap();
    d.grades = vec![apron(10, 7, 312.), apron(11, 6, 55.), apron(9, 7, 80.)];
    let a = d.clone().build().unwrap();
    d.grades.reverse();
    let b = d.build().unwrap();
    let at = |x: f64| Vec3::new(6_371_000., x, 0.).normalize();
    for x in [0., 8., 31., 36., 42., 55., 62., 400.] {
        let p = a.surface(at(x)).unwrap();
        assert_eq!(p, b.surface(at(x)).unwrap());
        if x < 32. {
            assert_eq!(p.site, Some(10));
            assert_eq!(p.height_m, 312.);
        }
        if x > 56. {
            assert_eq!(p, raw.surface(at(x)).unwrap())
        }
    }
    let patch = a.patch(Vec3::x(), &[-80., -10., 0., 10., 80.]).unwrap();
    let hit = patch.relief(0.25, 0.9).unwrap().contact(at(1.125)).unwrap();
    assert_eq!(hit.site, Some(10));
    assert!((hit.height_m - 312.).abs() < 1e-9);
}

#[test]
fn survey_and_collision_match_across_snapped_detail_windows() {
    let p = recipe().build().unwrap();
    let patch = p
        .patch(Vec3::x(), &[-3000., -70., -10., 0., 10., 70., 3000.])
        .unwrap();
    let lattice = patch.relief(0.25, 0.7).unwrap();
    let first = lattice.window([0.01, -0.01], 32).unwrap();
    let second = lattice.window([1., -0.5], 32).unwrap();
    assert_eq!(first.samples[16 * 33 + 16], second.samples[18 * 33 + 12]);
    let nested = lattice
        .window_at([1., -0.5], &[-16, -4, 0, 2, 6, 8])
        .unwrap();
    assert_eq!(first.samples[16 * 33 + 16], nested.samples[3 * 6 + 1]);
    let h = |i: usize, j: usize| first.samples[i + 33 * j].height_m;
    let [lo, hi] = lattice.height_bounds_m();
    let bound = patch.ceiling([-5., -5.], [5., 5.]).unwrap();
    for j in 0..32 {
        for i in 0..32 {
            for (u, v) in [(0.22, 0.33), (0.76, 0.55)] {
                let loc = patch
                    .direction(first.east_m[i] + 0.25 * u, first.south_m[j] + 0.25 * v)
                    .unwrap();
                let hit = lattice.contact(loc).unwrap();
                let (a, b, c, d) = (h(i, j), h(i + 1, j), h(i, j + 1), h(i + 1, j + 1));
                let expected = if u + v <= 1. {
                    a * (1. - u - v) + u * b + v * c
                } else {
                    (u + v - 1.) * d + (1. - v) * b + (1. - u) * c
                };
                assert!((expected - hit.height_m).abs() < 1e-8);
                assert!((lo..=hi).contains(&hit.height_m) && hit.height_m <= bound + 0.71);
                assert!((hit.normal.norm() - 1.).abs() < 1e-10 && hit.normal.dot(&loc) > 0.);
                let coarse = patch.contact(loc).unwrap();
                assert!((coarse.height_m - hit.height_m).abs() <= 0.7 + patch.slope_bound() * 0.36);
            }
        }
    }
    assert!(patch.contact(-Vec3::x()).is_err());
    assert!(lattice.window([3000., 0.], 16).is_err());
    assert!(lattice.window_at([0.; 2], &[-5, 0, 0, 5]).is_err());
    assert!(lattice.window([f64::NAN, 0.], 16).is_err());
}

#[test]
fn the_local_weather_and_the_flight_column_share_an_epoch_and_frame() {
    let mut d = recipe();
    let x = Vec3::x() * (d.radius_m + 120.);
    let p = d.clone().build().unwrap();
    let (air, weather) = p.observe(x, 700_000).unwrap();
    let [east, up, south] = weather.wind_m_s;
    let expected = Vec3::z().cross(&x) * d.spin_rad_s + Vec3::new(up, east, -south);
    assert!((air.velocity_m_s - expected).norm() < 1e-9);
    assert_eq!(air.velocity_m_s, p.sample(x, 700_000).unwrap().velocity_m_s);
    assert_ne!(weather, p.observe(x, 55_000_000).unwrap().1);
    assert_eq!(weather, p.observe(x, 700_000).unwrap().1);
    assert_eq!(weather.temperature_k, air.temperature_k);
    assert!(air.density_kg_m3 > 0. && weather.visibility_m > 0.);
    assert!(air.until_us > 700_000);
    let (vacuum, sky) = p.observe(Vec3::x() * (d.radius_m + 101_000.), 0).unwrap();
    assert_eq!(vacuum.density_kg_m3, 0.);
    assert_eq!(sky.wind_m_s, [0.; 3]);
    assert_eq!(sky.cloud + sky.precipitation, 0.);
    d.air = Column::default();
    assert_eq!(
        d.build().unwrap().observe(x, 0).unwrap().0.density_kg_m3,
        0.
    );
}

#[test]
fn swell_derivatives_agree_with_finite_differences() {
    let mut sea = Sea {
        mean_m: 9.,
        gravity_m_s2: 4.,
        waves: vec![
            Wave {
                east: 0.6,
                south: -0.8,
                amplitude_m: 0.9,
                wavelength_m: 31.,
                phase_rad: 2.,
            },
            Wave {
                east: 0.,
                south: 1.,
                amplitude_m: 0.1,
                wavelength_m: 7.,
                phase_rad: 0.5,
            },
        ],
    };
    let [low, high] = sea.height_bounds_m().unwrap();
    let at = |x, z, t| sea.sample(x, z, t).unwrap();
    let eps = 1e-4;
    for k in -12..=12 {
        let x = 1.7 * k as f64;
        let q = at(x, 0., 4.);
        let dx = (at(x + eps, 0., 4.).height_m - at(x - eps, 0., 4.).height_m) / (2. * eps);
        let dz = (at(x, eps, 4.).height_m - at(x, -eps, 4.).height_m) / (2. * eps);
        let dt = (at(x, 0., 4. + eps).height_m - at(x, 0., 4. - eps).height_m) / (2. * eps);
        assert!((q.normal - Vec3::new(-dx, 1., -dz).normalize()).norm() < 1e-7);
        assert!((q.vertical_m_s - dt).abs() < 1e-7);
        assert!((low..=high).contains(&q.height_m));
    }
    assert!(sea.sample(f64::NAN, 0., 0.).is_err());
    sea.waves[0].amplitude_m = 300.;
    assert!(sea.sample(0., 0., 0.).is_err());
    sea.waves[0].amplitude_m = 1.;
    sea.waves[1].east = 1.;
    assert!(sea.validate().is_err());
}

#[test]
fn bad_definitions_and_unbounded_queries_fail_closed() {
    let mut d = recipe();
    d.version += 1;
    assert!(d.build().is_err());
    let mut d = recipe();
    d.climate.wind_east_m_s = f64::NAN;
    assert!(d.build().is_err());
    let mut d = recipe();
    d.grades = vec![apron(1, 0, 11.), apron(1, 9, 12.)];
    assert!(d.build().is_err());
    let p = recipe().build().unwrap();
    assert!(p.surface(Vec3::zeros()).is_err());
    assert!(p.patch(Vec3::x(), &[0., 1., 1.]).is_err());
    assert!(p.patch(Vec3::x(), &[0., f64::NAN, 5.]).is_err());
    assert!(p.observe(Vec3::repeat(f64::INFINITY), 2).is_err());
    let patch = p.patch(Vec3::z(), &[-20., 0., 20.]).unwrap();
    assert!(patch.direction(-21., 0.).is_err());
    assert!(patch.ceiling([-10., 0.], [30., 0.]).is_err());
    assert!(patch.relief(0., 0.).is_err());
    assert!(patch.relief(1., f64::INFINITY).is_err());
}

fn worn(seed: u32, shape: Shape) -> Planet {
    Definition {
        seed,
        relief_m: 3100.,
        range_m: 7100.,
        landform: Some(shape),
        ..recipe()
    }
    .build()
    .unwrap()
}
const ALPINE: Shape = Shape {
    wear: 0.15,
    erosion: 0.85,
    gully_m: 2400.,
    strata_m: 0.,
    ridged: true,
    impacts: None,
    scarps: None,
    glaciers: None,
    volcanoes: None,
    dunes: None,
    rivers: None,
    drained: false,
    shores: None,
};

#[test]
fn a_definition_without_a_landform_keeps_its_heights() {
    // Bits recorded with the generator of version 0.1.0.
    let p = recipe().build().unwrap();
    let mut digest = 0xcbf2_9ce4_8422_2325_u64;
    for i in 0..4000 {
        let t = f64::from(i);
        let n = Vec3::new(
            4. - 0.0011 * t,
            (t * 0.37) % 5. - 2.5,
            (t * 0.73) % 3. - 1.5,
        );
        let s = p.surface(n.normalize()).unwrap();
        for v in [s.height_m, s.temperature_k, s.moisture, s.rock] {
            digest = (digest ^ v.to_bits()).wrapping_mul(0x0100_0000_01b3);
        }
    }
    assert_eq!(digest, RECORDED);
}

#[test]
fn a_lattice_answers_alike_in_any_order_and_bounds_its_facets() {
    let p = worn(7, ALPINE);
    let a = p.lattice(Vec3::x(), 8., 2000).unwrap();
    let b = p.lattice(Vec3::x(), 8., 2000).unwrap();
    let spot = |i: i32| {
        let t = f64::from(i);
        [
            (t * 611.3) % 15_000. - 7500.,
            (t * 1283.9) % 15_000. - 7500.,
        ]
    };
    // More places than the cache holds, forwards and backwards.
    let read = |m: &Patch, i: i32| {
        let [x, z] = spot(i);
        let at = m.direction(x, z).unwrap();
        m.relief(0.25, 0.94).unwrap().contact(at).unwrap().height_m
    };
    let there: Vec<_> = (0..800).map(|i| read(&a, i)).collect();
    let mut back: Vec<_> = (0..800).rev().map(|i| read(&b, i)).collect();
    back.reverse();
    assert_eq!(there, back);
    for i in 0..300 {
        let [x, z] = spot(i);
        let (low, high) = ([x - 12., z - 12.], [x + 12., z + 12.]);
        let steep = a.slope_near(low, high).unwrap();
        let top = a.ceiling(low, high).unwrap();
        let here = a.contact(a.direction(x, z).unwrap()).unwrap().height_m;
        let there = a
            .contact(a.direction(x + 9., z - 7.).unwrap())
            .unwrap()
            .height_m;
        assert!((here - there).abs() <= steep * 9_f64.hypot(7.) + 1e-9);
        assert!(here <= top);
        // The drawn vertices are the vertices of contact.
        let (i, j) = ((x / 8.).floor() as i32, (z / 8.).floor() as i32);
        let s = a.vertex(&mut Memo::default(), i, j, 1).unwrap().height_m;
        let at = a.direction(f64::from(i) * 8., f64::from(j) * 8.).unwrap();
        assert!((a.contact(at).unwrap().height_m - s).abs() < 1e-6);
    }
    assert_eq!(a.slope_near([-900., 0.], [900., 5.]), None);
    assert!(
        a.contact(a.direction(0., 0.).unwrap() - Vec3::x() * 2.)
            .is_err()
    );
    assert!(a.direction(16_001., 0.).is_err());
    assert!(p.lattice(Vec3::x(), 8., 0).is_err());
    assert!(p.lattice(Vec3::x(), f64::NAN, 9).is_err());
}

#[test]
fn worn_land_has_wide_valleys_and_no_needles_for_any_seed() {
    for seed in [1, 7, 39, 1234, 77_777, 4_000_000_000] {
        let m = worn(seed, ALPINE).lattice(Vec3::x(), 8., 2000).unwrap();
        let (mut top, mut worst, mut flat, mut count) = (0.0_f64, 0.0_f64, 0, 0);
        let mut memo = Memo::default();
        // Whole windows, because a spike is one vertex wide.
        const ROW: usize = 160;
        for corner in [[-1900, -1300], [-700, 900], [300, -400], [1400, 1200]] {
            let mut h = Vec::with_capacity(ROW * ROW);
            for j in 0..ROW as i32 {
                for i in 0..ROW as i32 {
                    let s = m.vertex(&mut memo, corner[0] + i, corner[1] + j, 1);
                    h.push(s.unwrap().height_m);
                }
            }
            for k in (1..ROW - 1).flat_map(|j| (1..ROW - 1).map(move |i| j * ROW + i)) {
                let (e, w, s, n) = (h[k + 1], h[k - 1], h[k + ROW], h[k - ROW]);
                worst = worst.max(h[k] - e.max(w).max(s).max(n));
                flat += i32::from((e - w).hypot(s - n) / 16. < 0.36);
                count += 1;
            }
        }
        // The highest ground of the whole patch, from a coarse grid.
        for j in (-1900..1900).step_by(50) {
            for i in (-1900..1900).step_by(50) {
                top = top.max(m.vertex(&mut memo, i, j, 50).unwrap().height_m);
            }
        }
        assert!((1100. ..=3100.).contains(&top), "{seed} {top}");
        assert!(worst < 8., "seed {seed} has a spike of {worst} m");
        assert!(flat * 10 > count, "{seed} {flat} of {count}");
    }
    for bad in [
        Shape {
            wear: 1.1,
            ..ALPINE
        },
        Shape {
            erosion: f64::NAN,
            ..ALPINE
        },
        Shape {
            gully_m: 0.,
            ..ALPINE
        },
        Shape {
            strata_m: 2.,
            ..ALPINE
        },
    ] {
        let d = Definition {
            landform: Some(bad),
            ..recipe()
        };
        assert!(d.build().is_err());
    }
}

/// Heights in rows of `n`, `step` contact cells apart, around a corner.
fn window(m: &Patch, corner: [i32; 2], n: i32, step: i32) -> Vec<f64> {
    let mut memo = Memo::default();
    (0..n * n)
        .map(|k| {
            let (i, j) = (corner[0] + k % n * step, corner[1] + k / n * step);
            m.vertex(&mut memo, i, j, step as u32).unwrap().height_m
        })
        .collect()
}
/// The steepest and the middle slope of such a window, in degrees.
fn slopes(h: &[f64], n: usize, gap: f64) -> [f64; 2] {
    let mut all: Vec<_> = (1..n - 1)
        .flat_map(|j| (1..n - 1).map(move |i| j * n + i))
        .map(|k| (h[k + 1] - h[k]).hypot(h[k + n] - h[k]) / gap)
        .collect();
    all.sort_by(f64::total_cmp);
    [all[all.len() - 1], all[all.len() / 2]].map(|s| s.atan().to_degrees())
}

#[test]
fn an_airless_world_has_craters_and_no_sea_at_any_gravity() {
    for (radius_m, gravity_m_s2) in [(1_737_000., 1.62), (250_000., 0.25), (12_000_000., 25.)] {
        let shape = Shape::of(Nature {
            radius_m,
            gravity_m_s2,
            air_kg_m3: 0.,
            liquid: 1.,
            age: 0.9,
        })
        .unwrap();
        // Liquid cannot last without air.
        assert_eq!(shape.erosion, 0.);
        let impacts = shape.impacts.unwrap();
        let p = Definition {
            radius_m,
            relief_m: (radius_m * 0.1).min(14_000.),
            range_m: 40_000.,
            sea_fraction: 0.,
            air: Column { layers: vec![] },
            landform: Some(shape),
            ..recipe()
        }
        .build()
        .unwrap();
        let mut memo = Memo::default();
        for i in 0..4000 {
            let t = f64::from(i);
            let n = Vec3::new(
                (t * 0.91) % 2. - 1.,
                (t * 0.37) % 2. - 0.9,
                (t * 0.73) % 2. - 1.1,
            );
            let s = p.view(n.normalize(), 8., &mut memo).unwrap();
            assert!(s.height_m > 0. && s.biome == Biome::Basalt, "{s:?}");
            // The same place alone, without what the walk remembered.
            if i % 40 == 0 {
                assert_eq!(s, p.surface(n.normalize()).unwrap());
            }
        }
        let m = p.lattice(Vec3::x(), 8., 2000).unwrap();
        let h = window(&m, [-600, -600], 200, 6);
        let [steepest, middle] = slopes(&h, 200, 48.);
        assert!(
            steepest < 60. && middle > 1.,
            "{gravity_m_s2} {steepest} {middle}"
        );
        // Low gravity lets a wide crater stay a deep bowl.
        assert!(impacts.depth(9000.) > 0.);
    }
    let moon = Impacts {
        share: 1.,
        largest_m: 9000.,
        smallest_m: 30.,
        simple_m: 15_000.,
        history: None,
    };
    let heavy = Impacts {
        simple_m: 1000.,
        ..moon
    };
    assert!(moon.depth(9000.) > 2. * heavy.depth(9000.));
}

#[test]
fn scarps_stand_as_broken_beds_on_level_land() {
    let shape = Shape {
        wear: 1.,
        erosion: 0.,
        scarps: Some(Scarps {
            height_m: 1200.,
            spacing_m: 9000.,
        }),
        ..ALPINE
    };
    let p = Definition {
        relief_m: 9000.,
        range_m: 200_000.,
        sea_fraction: 0.,
        landform: Some(shape),
        ..recipe()
    }
    .build()
    .unwrap();
    let m = p.lattice(Vec3::x(), 8., 9000).unwrap();
    // Samples 40 m apart, five contact cells, over 16 km.
    let n = 400_usize;
    let h = window(&m, [-1000, -1000], n as i32, 5);
    let steps = |k: usize| (h[k + 1] - h[k]) / 40.;
    let (mut faces, mut broken) = (0, 0);
    for row in 0..n {
        let line = &h[row * n..(row + 1) * n];
        // The greatest rise within 1600 m, and how it is made up.
        let Some((from, rise)) = (0..n - 40)
            .map(|i| (i, line[i + 40] - line[i]))
            .max_by(|a, b| a.1.total_cmp(&b.1))
        else {
            continue;
        };
        if rise < 600. {
            continue;
        }
        faces += 1;
        let inside = (from..from + 40).filter(|i| {
            let part = (line[*i] - line[from]) / rise;
            (0.15..0.85).contains(&part) && steps(row * n + i).abs() < 0.5
        });
        broken += usize::from(inside.count() > 0);
    }
    assert!(faces > 40, "{faces}");
    // A wall pulled up from its foot has no ledge on the way.
    assert!(broken * 10 > faces * 8, "{broken} of {faces}");
    let level = (0..n * n - 1).filter(|k| steps(*k).abs() < 0.2).count();
    assert!(level * 2 > n * n, "{level}");
    let near = Scarps {
        spacing_m: 3000.,
        ..shape.scarps.unwrap()
    };
    let bad = Shape {
        scarps: Some(near),
        ..shape
    };
    assert!(
        Definition {
            landform: Some(bad),
            ..recipe()
        }
        .build()
        .is_err()
    );
}

#[test]
fn the_sea_runs_up_the_valleys_of_an_eroded_coast() {
    let p = worn(7, ALPINE);
    let mut memo = Memo::default();
    // Follow meridians until one crosses a coast, then walk along it.
    let (mut coasts, mut changes) = (0, 0);
    for line in 0..60 {
        let turn = f64::from(line) * 0.1047;
        let at = |tilt: f64| Vec3::new(turn.cos(), turn.sin(), tilt).normalize();
        let mut wet = None;
        for step in 0..400 {
            let s = p
                .view(at(-1. + f64::from(step) * 0.005), 500., &mut memo)
                .unwrap();
            let sea = s.height_m == 0.;
            if sea {
                assert!(matches!(s.biome, Biome::Ocean | Biome::SeaIce), "{s:?}");
            }
            coasts += i32::from(wet.is_some_and(|w| w != sea));
            wet = Some(sea);
        }
        // Fine steps over one stretch: the land never jumps at the shore.
        let mut last = p.view(at(0.2), 8., &mut memo).unwrap().height_m;
        for step in 1..400 {
            let h = p
                .view(at(0.2 + f64::from(step) * 1e-6), 8., &mut memo)
                .unwrap()
                .height_m;
            assert!((h - last).abs() < 60., "{h} {last}");
            changes += i32::from(h != last);
            last = h;
        }
    }
    assert!(coasts > 20 && changes > 0, "{coasts} {changes}");
}

#[test]
fn roads_are_built_into_the_land_and_leave_the_rest_of_it() {
    let spec = Definition {
        grades: vec![apron(1, 0, 900.)],
        ..recipe()
    };
    let wild = spec.clone().build().unwrap();
    let at = |x: f64, z: f64| Vec3::new(6_371_000., x, -z).normalize();
    let height = |p: &Planet, x: f64, z: f64| p.surface(at(x, z)).unwrap();
    // A bend that climbs from the natural ground, and a branch that joins it.
    let land = |x: f64, z: f64| height(&wild, x, z).height_m;
    let road = |from, to| Road {
        from,
        to,
        half_m: [15., 15.],
    };
    let network = |roads| Network {
        id: 50,
        direction: [1., 0., 0.],
        roads,
    };
    let bend = [400., 0., land(400., 0.) + 6.];
    let roads = vec![
        road([200., 0., land(200., 0.) - 10.], bend),
        road(bend, [500., 160., land(500., 160.) + 3.]),
        road([560., -40., land(560., -40.) - 4.], bend),
    ];
    let built = Definition {
        roads: Some(network(roads.clone())),
        ..spec.clone()
    };
    let p = built.build().unwrap();
    // The deck is level from side to side and as high as planned.
    let deck = 0.5 * (roads[0].from[2] + bend[2]);
    for (x, z) in [(300., 0.), (300., 14.), (300., -14.)] {
        let s = height(&p, x, z);
        assert!((s.height_m - deck).abs() < 1e-3, "{}", s.height_m);
        assert_eq!(s.site, Some(50));
    }
    // Far from every road, and on the level part of a grade, nothing moves.
    for (x, z) in [(300., 90.), (0., 0.), (31., 17.), (-900., 40.)] {
        assert_eq!(height(&p, x, z), height(&wild, x, z));
    }
    // No walls: neither where roads meet, nor where their banks end.
    let mut memo = Memo::default();
    let mut steepest = 0.0_f64;
    for z in (-140..=260).step_by(2) {
        let mut last = None;
        for x in 160..=660 {
            let h = p.view(at(f64::from(x), f64::from(z)), 8., &mut memo);
            let h = h.unwrap().height_m;
            if let Some(last) = last.replace(h) {
                steepest = steepest.max((h - last).abs());
            }
        }
    }
    assert!((0.1..1.5).contains(&steepest), "{steepest}");
    // Two high banks meet between their roads. Roads are looked up by cells of
    // 128 m, and no border of a cell may show in the ground.
    let high = |x: f64, up: f64| {
        let h = land(x, 0.) + up;
        road([x, -200., h], [x, 200., h])
    };
    let banks = Definition {
        roads: Some(network(vec![high(201., 80.), high(356., 160.)])),
        ..spec.clone()
    };
    let banks = banks.build().unwrap();
    let mut moved = 0;
    for z in (-150..=150).step_by(10).map(f64::from) {
        let [a, b] = [255.99, 256.01].map(|x| height(&banks, x, z).height_m);
        assert!((a - b).abs() < 0.1, "a step of {} m at {z}", (a - b).abs());
        moved += usize::from((a - land(255.99, z)).abs() > 1.);
    }
    assert!(moved > 20, "{moved}");
    // Bad roads are refused before anything is built.
    let bad = |f: fn(&mut Road)| {
        let mut r = roads[0];
        f(&mut r);
        network(vec![r])
    };
    for broken in [
        bad(|r| r.half_m[0] = 0.),
        bad(|r| r.half_m[1] = f64::NAN),
        // Refused before the good road beside it is spread over the planet.
        network(vec![
            roads[0],
            Road {
                half_m: [15., 1e300],
                ..roads[1]
            },
        ]),
        bad(|r| r.to[2] = -1.),
        bad(|r| r.to[0] = 1e9),
        bad(|r| r.from[1] = f64::INFINITY),
        Network {
            id: 1,
            ..network(vec![])
        },
        Network {
            id: 0,
            ..network(vec![])
        },
    ] {
        let spec = Definition {
            roads: Some(broken),
            ..spec.clone()
        };
        assert!(spec.build().is_err());
    }
}

#[test]
fn low_hills_have_ribs_and_gullies_of_their_own_size() {
    // Along the contour of a slope: how far the ground stands from the middle
    // of its two neighbours, 90 m to each side.
    let p = worn(
        7,
        Shape {
            gully_m: 1200.,
            ..ALPINE
        },
    );
    let radius_m = p.definition().radius_m;
    let mut memo = Memo::default();
    let mut bends = vec![];
    for i in 0..4_000 {
        let t = f64::from(i);
        let up = Vec3::new(9., (t * 0.37) % 5. - 2.5, (t * 0.73) % 3. - 1.5).normalize();
        let east = up.cross(&Vec3::z()).normalize();
        let north = up.cross(&east);
        let mut at = |x: f64, y: f64| {
            let place = (up * radius_m + east * x + north * y).normalize();
            let s = p.view(place, 8., &mut memo).unwrap();
            (s.height_m, s.uplift)
        };
        let (h, uplift) = at(0., 0.);
        if !(0.08..0.2).contains(&uplift) {
            continue;
        }
        let g = [
            at(60., 0.).0 - at(-60., 0.).0,
            at(0., 60.).0 - at(0., -60.).0,
        ]
        .map(|d| d / 120.);
        let slope = g[0].hypot(g[1]);
        if slope < 0.3 {
            continue;
        }
        let [x, y] = [-g[1], g[0]].map(|v| 90. * v / slope);
        bends.push((h - 0.5 * (at(x, y).0 + at(-x, -y).0)).abs());
    }
    assert!(bends.len() > 300, "{}", bends.len());
    bends.sort_by(f64::total_cmp);
    let middle = bends[bends.len() / 2];
    assert!(middle > 9., "{middle}");
}

#[test]
fn a_reader_answers_with_the_same_bits() {
    let p = worn(7, ALPINE);
    let patch = p.lattice(Vec3::x(), 8., 1000).unwrap();
    let relief = patch.relief(0.25, 0.94).unwrap();
    let reader = relief.reader(8);
    for k in 0..3000 {
        // Close together, far apart, and on the corners themselves.
        let (t, wide) = (f64::from(k), [3., 200., 9000.][k as usize % 3]);
        let mut at = [t * 611.3, t * 1283.9].map(|v| v % 1. * wide - 0.5 * wide);
        if k % 7 == 0 {
            at = at.map(|v| (v * 4.).round() / 4.);
        }
        let [x, z] = at;
        let broad = patch.contact(patch.direction(x, z).unwrap()).unwrap();
        assert_eq!(reader.stand(x, z), relief.stand(x, z));
        assert_eq!(
            reader.broad(x, z).unwrap().to_bits(),
            broad.height_m.to_bits()
        );
    }
    assert!(reader.stand(9000., 0.).is_err() && reader.broad(0., -9000.).is_err());
}
