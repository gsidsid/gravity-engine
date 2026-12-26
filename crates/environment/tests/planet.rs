use gravity_environment::{
    Atmosphere,
    column::{Column, Layer},
    planet::{
        Climate, Definition, Face, Grade, TileKey, VERSION,
        water::{Sea, Wave},
    },
};
use gravity_spatial::Vec3;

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
        weather: None,
        medium: None,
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
