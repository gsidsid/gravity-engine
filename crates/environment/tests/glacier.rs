use gravity_environment::{
    column::{Column, Layer},
    planet::{Biome, Climate, Cold, Definition, Glaciers, Ice, Memo, Planet, Shape, VERSION},
};
use gravity_spatial::Vec3;

const EARTH_M: f64 = 6_371_000.;
const RECORDED: u64 = 16_882_182_590_354_409_769;
const RECORDED_ICE: u64 = 2_039_700_939_755_176_648;
const WATERED: Shape = Shape {
    wear: 0.15,
    erosion: 0.85,
    gully_m: 2400.,
    strata_m: 0.,
    ridged: false,
    impacts: None,
    scarps: None,
    glaciers: None,
    volcanoes: None,
    dunes: None,
    rivers: None,
    drained: false,
    shores: None,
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
        roads: None,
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
        weather: None,
        medium: None,
        globe: None,
        places: vec![],
        seasons: None,
        veil: None,
        facing: None,
        landform: Some(shape),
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

fn digest(p: &Planet) -> u64 {
    let mut memo = Memo::default();
    let mut digest = 0xcbf2_9ce4_8422_2325_u64;
    for i in 0..4000 {
        let s = p.view(scattered(i), 8., &mut memo).unwrap();
        for v in [s.height_m, s.rock, s.crest, s.uplift] {
            digest = (digest ^ v.to_bits()).wrapping_mul(0x0100_0000_01b3);
        }
    }
    digest
}

#[test]
fn heights_stay_as_recorded() {
    // Bits recorded on land without any of the newer landforms.
    assert_eq!(digest(&world(7, EARTH_M, WATERED)), RECORDED);
    // A server and a browser have to agree on the ice as well.
    assert_eq!(digest(&icy(7)), RECORDED_ICE);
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
    assert!(ice > 350 && bare > 3000, "{ice} {bare}");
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

/// The ice worlds: a name, a radius in metres and the cold that made them.
fn cold_worlds() -> Vec<(&'static str, f64, Glaciers)> {
    let of = |ice: Ice, gravity_m_s2, warm: f64, lapse_k_per_km| {
        let cold = Cold {
            ice,
            gravity_m_s2,
            equator_k: warm + 4.,
            pole_k: warm - 20.,
            lapse_k_per_km,
            snow_m: 0.5,
            colder_k: 0.04 * ice.melt_k,
        };
        Glaciers::of(cold, 3100.).unwrap().unwrap()
    };
    let (water, dry) = (Ice::WATER, Ice::CARBON_DIOXIDE);
    vec![
        ("Earth", EARTH_M, of(water, 9.81, 272., 6.5)),
        ("Mars", 3_390_000., of(water, 3.72, 264., 2.5)),
        ("Mars, dry ice", 3_390_000., of(dry, 3.72, 143., 2.5)),
        ("Pluto", 1_188_000., of(Ice::NITROGEN, 0.62, 59., 0.6)),
        ("heavy", 12_000_000., of(water, 25., 272., 12.)),
    ]
}

/// Walks east from `from` and closes in on every sudden rise. In ground without
/// a gap the rise shrinks with the distance. Returns the gaps.
fn gaps(p: &Planet, radius_m: f64, [from, north]: [f64; 2], steps: i32) -> Vec<(f64, f64)> {
    let mut memo = Memo::default();
    let mut at = |x: f64| {
        let h = p.view(place(radius_m, x, north), 8., &mut memo).unwrap();
        assert!(h.height_m.is_finite() && h.height_m >= 0.);
        h.height_m
    };
    let line: Vec<_> = (0..steps)
        .map(|i| from + f64::from(i) * 8.)
        .map(|x| (x, at(x)))
        .collect();
    let mut out = vec![];
    for w in line.windows(4) {
        let rise = |i: usize| w[i + 1].1 - w[i].1;
        if (rise(1) - 0.5 * (rise(0) + rise(2))).abs() < 0.2 {
            continue;
        }
        let (mut a, mut b) = (w[1], w[2]);
        while b.0 - a.0 > 1e-3 && (a.1 - b.1).abs() > 0.1 {
            let x = 0.5 * (a.0 + b.0);
            let m = (x, at(x));
            if (m.1 - a.1).abs() > (m.1 - b.1).abs() {
                b = m;
            } else {
                a = m;
            }
        }
        if b.0 - a.0 <= 1e-3 {
            out.push(((a.1 - b.1).abs(), a.0));
        }
    }
    out
}

#[test]
fn ice_and_its_walls_have_no_steps() {
    let mut worlds = cold_worlds();
    worlds.push(("Alps", EARTH_M, ALPS));
    for (name, radius_m, ice) in worlds {
        for seed in [7, 39, 63352] {
            let shape = Shape {
                glaciers: Some(ice),
                ..WATERED
            };
            let p = world(seed, radius_m, shape);
            for north in [-12_000., -3_700., 8_100.] {
                let found = gaps(&p, radius_m, [-8_000., north], 2000);
                assert!(found.is_empty(), "{name}, {seed}, {north}: {found:?}");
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
    const N: usize = 260;
    let level = |all: &[f64]| all.iter().filter(|s| **s < 6.).count();
    for (name, radius_m, ice) in cold_worlds() {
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
        assert!(b[top] < 80., "{name}: {}", b[top]);
        assert!(b[top * 999 / 1000] < 72., "{name}");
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
