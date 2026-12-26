use gravity_environment::{
    column::{Column, Layer},
    planet::{Biome, Climate, Cold, Definition, Glaciers, Ice, Memo, Planet, Shape, VERSION},
};
use gravity_spatial::Vec3;

const EARTH_M: f64 = 6_371_000.;
const RECORDED: u64 = 4_289_013_508_572_976_332;
const WATERED: Shape = Shape {
    wear: 0.15,
    erosion: 0.85,
    gully_m: 2400.,
    strata_m: 0.,
    impacts: None,
    scarps: None,
    glaciers: None,
    volcanoes: None,
    dunes: None,
};
/// Water ice on Earth, with tongues that end in the valleys.
const ALPS: Glaciers = Glaciers {
    flow_m: 11.1,
    snow_m: [1000., 300.],
    past_m: [-200., -900.],
};

fn world(seed: u32, radius_m: f64, shape: Shape) -> Planet {
    let knot = |height_m, density_kg_m3| Layer {
        height_m,
        density_kg_m3,
        temperature_k: 270.,
        sound_m_s: 330.,
        wind_m_s: Vec3::zeros(),
    };
    Definition {
        version: VERSION,
        radius_m,
        spin_rad_s: 0.,
        relief_m: 3100.,
        range_m: 7100.,
        sea_fraction: 0.,
        seed,
        climate: Climate {
            seed: 5,
            equator_k: 286.,
            pole_k: 244.,
            lapse_k_per_km: 7.,
            humidity: 0.6,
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
    }
    .build()
    .unwrap()
}
fn icy(seed: u32) -> Planet {
    world(
        seed,
        EARTH_M,
        Shape {
            glaciers: Some(ALPS),
            ..WATERED
        },
    )
}
/// A place some metres east and north of a fixed point.
fn place(radius_m: f64, east: f64, north: f64) -> Vec3 {
    Vec3::new(radius_m, east, north).normalize()
}
fn scattered(i: i32) -> Vec3 {
    let t = f64::from(i);
    place(
        EARTH_M,
        (t * 1711.3) % 40_000. - 20_000.,
        (t * 2283.9) % 40_000. - 20_000.,
    )
}

#[test]
fn a_world_without_glaciers_keeps_its_heights() {
    // Bits recorded before there were glaciers.
    let p = world(7, EARTH_M, WATERED);
    let mut memo = Memo::default();
    let mut digest = 0xcbf2_9ce4_8422_2325_u64;
    for i in 0..4000 {
        let s = p.view(scattered(i), 8., &mut memo).unwrap();
        for v in [s.height_m, s.rock, s.crest, s.uplift] {
            digest = (digest ^ v.to_bits()).wrapping_mul(0x0100_0000_01b3);
        }
    }
    assert_eq!(digest, RECORDED);
}

#[test]
fn ice_leaves_nothing_where_it_never_lay() {
    let cold = Cold {
        ice: Ice::WATER,
        gravity_m_s2: 9.81,
        equator_k: 288.,
        pole_k: 250.,
        lapse_k_per_km: 6.5,
        snow_m: 1.,
        colder_k: 7.,
    };
    let of = |cold| Glaciers::of(cold, 3100.).unwrap();
    let earth = of(cold).unwrap();
    assert!((10. ..12.).contains(&earth.flow_m));
    assert!(earth.past_m[0] < earth.snow_m[0] && earth.snow_m[1] < earth.snow_m[0]);
    // More snow keeps ice lower down.
    let wetter = of(Cold { snow_m: 4., ..cold });
    assert!(wetter.unwrap().snow_m[0] < earth.snow_m[0]);
    // A dry world and a hot one have no glaciers at all.
    assert_eq!(of(Cold { snow_m: 0., ..cold }), None);
    let hot = Cold {
        equator_k: 700.,
        pole_k: 690.,
        ..cold
    };
    assert_eq!(of(hot), None);
    assert!(
        Glaciers::of(
            Cold {
                gravity_m_s2: f64::NAN,
                ..cold
            },
            3100.
        )
        .is_err()
    );
    // The snow line may also lie above every summit of a world that has them.
    let above = Glaciers {
        flow_m: 11.,
        snow_m: [9000.; 2],
        past_m: [9000.; 2],
    };
    let bare = world(7, EARTH_M, WATERED);
    let high = world(
        7,
        EARTH_M,
        Shape {
            glaciers: Some(above),
            ..WATERED
        },
    );
    let (mut a, mut b) = (Memo::default(), Memo::default());
    for i in 0..2000 {
        let at = scattered(i);
        assert_eq!(
            bare.view(at, 8., &mut a).unwrap(),
            high.view(at, 8., &mut b).unwrap()
        );
    }
}

#[test]
fn ice_lies_in_the_valleys_and_melts_lower_down() {
    let p = icy(7);
    let mut memo = Memo::default();
    let (mut ice, mut bare, mut lowest) = (0, 0, f64::MAX);
    for i in 0..6000 {
        let s = p.view(scattered(i), 8., &mut memo).unwrap();
        assert!((s.cover.layers().iter().sum::<f64>() - 1.).abs() < 1e-12);
        if s.biome == Biome::Glacier {
            ice += 1;
            lowest = lowest.min(s.height_m);
            assert!(s.cover.snow + s.cover.stone > 0.5);
        } else {
            bare += 1;
        }
    }
    assert!(ice > 400 && bare > 3000, "{ice} {bare}");
    // Tongues reach well below the snow line, but not down to the plain.
    assert!((200. ..1000.).contains(&lowest), "{lowest}");
}

#[test]
fn glaciers_answer_alike_in_any_order() {
    let p = icy(7);
    let mut memo = Memo::default();
    let there: Vec<_> = (0..3000)
        .map(|i| p.view(scattered(i), 8., &mut memo).unwrap())
        .collect();
    let mut memo = Memo::default();
    for i in (0..3000).rev() {
        let s = p.view(scattered(i), 8., &mut memo).unwrap();
        assert_eq!(s, there[i as usize]);
        // The same place alone, without what the walk remembered.
        if i % 40 == 0 {
            assert_eq!(s, p.surface(scattered(i)).unwrap());
        }
    }
}

#[test]
fn ice_and_its_walls_have_no_steps() {
    for seed in [1, 7, 39, 4_000_000_000] {
        let p = icy(seed);
        let mut memo = Memo::default();
        for row in 0..12 {
            let north = f64::from(row) * 2300. - 13_000.;
            let mut last = 0.;
            for i in 0..12_000 {
                let at = place(EARTH_M, f64::from(i) * 2. - 12_000., north);
                let h = p.view(at, 8., &mut memo).unwrap().height_m;
                assert!(h.is_finite() && h >= 0.);
                let step = if i == 0 { 0. } else { (h - last).abs() };
                assert!(step < 24., "seed {seed} at {i} {north}: {step} m");
                last = h;
            }
        }
    }
}

/// Heights in rows of `n`, `gap` metres apart.
fn window(p: &Planet, radius_m: f64, n: i32, gap: f64, spacing: f64) -> Vec<f64> {
    let mut memo = Memo::default();
    let at = |k: i32| (f64::from(k) - 0.5 * f64::from(n)) * gap;
    (0..n * n)
        .map(|k| {
            let at = place(radius_m, at(k % n), at(k / n));
            p.view(at, spacing, &mut memo).unwrap().height_m
        })
        .collect()
}
/// Slopes of such a window in degrees, sorted.
fn slopes(h: &[f64], n: usize, gap: f64) -> Vec<f64> {
    let mut all: Vec<_> = (0..n * n - n)
        .filter(|k| k % n < n - 1)
        .map(|k| (h[k + 1] - h[k]).hypot(h[k + n] - h[k]) / gap)
        .map(|s| s.atan().to_degrees())
        .collect();
    all.sort_by(f64::total_cmp);
    all
}

#[test]
fn valleys_get_flat_floors_and_keep_steep_walls_with_any_ice() {
    let cold = |ice, gravity_m_s2, warm: f64, lapse_k_per_km| Cold {
        ice,
        gravity_m_s2,
        equator_k: warm + 4.,
        pole_k: warm - 20.,
        lapse_k_per_km,
        snow_m: 0.5,
        colder_k: 0.04 * ice.melt_k,
    };
    let worlds = [
        ("Earth", EARTH_M, cold(Ice::WATER, 9.81, 272., 6.5)),
        ("Mars", 3_390_000., cold(Ice::WATER, 3.72, 264., 2.5)),
        (
            "Mars, dry ice",
            3_390_000.,
            cold(Ice::CARBON_DIOXIDE, 3.72, 143., 2.5),
        ),
        ("Pluto", 1_188_000., cold(Ice::NITROGEN, 0.62, 59., 0.6)),
        ("heavy", 12_000_000., cold(Ice::WATER, 25., 272., 12.)),
    ];
    const N: usize = 260;
    let level = |all: &[f64]| all.iter().filter(|s| **s < 6.).count();
    for (name, radius_m, cold) in worlds {
        let ice = Glaciers::of(cold, 3100.).unwrap().unwrap();
        let shape = |glaciers| Shape {
            glaciers,
            ..WATERED
        };
        let heights = |shape| window(&world(7, radius_m, shape), radius_m, N as i32, 60., 30.);
        let (before, after) = (heights(shape(None)), heights(shape(Some(ice))));
        let moved = before.iter().zip(&after).filter(|(a, b)| a != b).count();
        assert!(moved * 4 > N * N, "{name}: {moved}");
        let (a, b) = (slopes(&before, N, 60.), slopes(&after, N, 60.));
        // Any ice opens the valleys out. Ice too thin to dig deep, such as dry
        // ice or water ice on a heavy world, adds no more level floor than the
        // rivers had left.
        let half = b.len() / 2;
        assert!(b[half] < a[half] - 1., "{name}: {} {}", a[half], b[half]);
        if ice.flow_m > 10. {
            assert!(level(&b) > level(&a), "{name}: {} {}", level(&a), level(&b));
        }
        // Neither rock nor ice stands steeper than in the land before.
        let top = b.len() - 1;
        assert!(b[top] < 78., "{name}: {}", b[top]);
        assert!(b[top * 99 / 100] < a[top * 99 / 100] + 6., "{name}");
    }
}

#[test]
fn glaciers_fade_out_of_coarse_views_and_reject_bad_shapes() {
    let (a, b) = (icy(7), world(7, EARTH_M, WATERED));
    assert_eq!(
        window(&a, EARTH_M, 40, 900., 900.),
        window(&b, EARTH_M, 40, 900., 900.)
    );
    for bad in [
        Glaciers { flow_m: 0., ..ALPS },
        Glaciers {
            flow_m: f64::NAN,
            ..ALPS
        },
        Glaciers {
            snow_m: [f64::INFINITY; 2],
            ..ALPS
        },
        // The coldest age cannot have had less snow than now.
        Glaciers {
            past_m: [1200., 300.],
            ..ALPS
        },
    ] {
        let mut d = b.definition().clone();
        d.landform = Some(Shape {
            glaciers: Some(bad),
            ..WATERED
        });
        assert!(d.build().is_err());
    }
}
