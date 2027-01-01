use gravity_environment::{
    column::{Column, Layer},
    planet::{
        Biome, Chance, Climate, Definition, Grade, Ground, Inclemency, Kind, Placed, Planet,
        Systems, VERSION, downburst,
    },
};
use gravity_spatial::{Rotation, Vec3};
use std::collections::BTreeMap;

const SPIN: f64 = 7.292115e-5;
const R: f64 = 1_000_000.;

fn recipe(weather: Option<Systems>) -> Definition {
    let knot = |height_m, density_kg_m3| Layer {
        height_m,
        density_kg_m3,
        temperature_k: 288.,
        sound_m_s: 340.,
        wind_m_s: Vec3::zeros(),
    };
    Definition {
        version: VERSION,
        radius_m: R,
        spin_rad_s: SPIN,
        relief_m: 1500.,
        range_m: 24_000.,
        sea_fraction: 0.3,
        seed: 73,
        climate: Climate {
            seed: 272,
            equator_k: 302.,
            pole_k: 242.,
            lapse_k_per_km: 6.,
            humidity: 0.6,
            wind_east_m_s: 12.,
            wind_north_m_s: -4.,
            gust_m_s: 3.,
            cell_m: 5000.,
            mixing_height_m: 9_000.,
        },
        air: Column {
            layers: vec![knot(0., 1.2), knot(60_000., 0.001), knot(100_000., 0.)],
        },
        grades: Vec::<Grade>::new(),
        landform: None,
        roads: None,
        weather,
        medium: None,
        globe: None,
        places: vec![],
        seasons: None,
        veil: None,
        facing: None,
    }
}
fn turn(v: Vec3, t: i64) -> Vec3 {
    Rotation::from_axis_angle(&Vec3::z_axis(), t as f64 * 1e-6 * SPIN) * v
}
/// Evenly spread directions.
fn directions(n: usize) -> impl Iterator<Item = Vec3> {
    (0..n).map(move |i| {
        let z = 1. - (2. * i as f64 + 1.) / n as f64;
        let (s, c) = (i as f64 * 2.399963229728653).sin_cos();
        let r = (1. - z * z).sqrt();
        Vec3::new(r * c, r * s, z)
    })
}
fn only(kind: Kind, severity: f64) -> Systems {
    Systems {
        biomes: BTreeMap::new(),
        placed: vec![Placed {
            kind,
            severity,
            direction: [1., 0., 0.],
            radius_m: 10_000.,
            drift_m_s: [0.; 2],
            from_us: 0,
            until_us: 3_600_000_000,
        }],
        ..Systems::temperate(40_000.)
    }
}
const NOON: i64 = 1_200_000_000;

fn at(
    p: &Planet,
    east: f64,
    south: f64,
    above: f64,
    t: i64,
) -> gravity_environment::planet::Weather {
    let up = Vec3::new(1., east / R, -south / R).normalize();
    let ground = p.surface(up).unwrap().height_m;
    p.observe(turn(up * (R + ground + above), t), t).unwrap().1
}

#[test]
fn storms_do_not_depend_on_query_order_and_move_with_the_wind() {
    let p = recipe(Some(Systems::temperate(40_000.))).build().unwrap();
    let again = recipe(Some(Systems::temperate(40_000.))).build().unwrap();
    let mut seen = 0;
    let base = 9_007_199_254_740_993_i64;
    for d in directions(60) {
        let list = p.storms(d, 60_000., base).unwrap();
        for s in &list {
            seen += 1;
            // Every other place that can see this storm sees the same one.
            let near = again
                .storms(
                    (Vec3::from(s.direction) + Vec3::repeat(0.004)).normalize(),
                    30_000.,
                    base,
                )
                .unwrap();
            assert!(near.contains(s));
            assert!((0. ..=1.).contains(&s.strength) && s.from_us <= base && base < s.until_us);
            // Its reported velocity is the motion of its centre.
            if s.until_us > base + 1_000_000 {
                let later = p.storms(d, 60_000., base + 1_000_000).unwrap();
                if let Some(n) = later.iter().find(|n| n.id == s.id) {
                    let step = (Vec3::from(n.direction) - Vec3::from(s.direction)).norm() * R;
                    let v = Vec3::from(s.velocity_m_s).norm();
                    assert!((step - v).abs() < 0.01, "{step} {v}");
                }
            }
        }
    }
    assert!(seen > 20, "{seen}");
}

#[test]
fn a_biome_decides_which_storms_form() {
    let systems = |biome, kind| Systems {
        biomes: BTreeMap::from([(
            biome,
            vec![Chance {
                kind,
                odds: 1.,
                severity: [0.5, 1.],
            }],
        )]),
        ..Systems::temperate(40_000.)
    };
    for (biome, kind) in [(Biome::Ocean, Kind::Gale), (Biome::Dune, Kind::Dust)] {
        let mut d = recipe(Some(systems(biome, kind)));
        if biome == Biome::Dune {
            (d.climate.humidity, d.climate.pole_k) = (0.05, 290.);
        }
        let p = d.build().unwrap();
        let mut count = 0;
        for d in directions(60) {
            for s in p.storms(d, 100_000., NOON).unwrap() {
                assert_eq!(s.kind, kind);
                assert!((0.5..=1.).contains(&s.severity));
                // Undo the drift since birth to find the biome of origin.
                let back = p
                    .storms(s.direction.into(), 90_000., s.from_us + 1)
                    .unwrap();
                if let Some(b) = back.iter().find(|b| b.id == s.id) {
                    assert_eq!(p.surface(b.direction.into()).unwrap().biome, biome);
                    count += 1;
                }
            }
        }
        assert!(count > 5, "{biome:?} {count}");
    }
    let none = Systems {
        biomes: BTreeMap::new(),
        ..Systems::temperate(40_000.)
    };
    let p = recipe(Some(none)).build().unwrap();
    assert!(directions(200).all(|d| p.storms(d, 0., NOON).unwrap().is_empty()));
}

#[test]
fn inclemency_has_levels_and_each_kind_differs() {
    let read = |kind, severity| {
        let p = recipe(Some(only(kind, severity))).build().unwrap();
        at(&p, 1500., 0., 300., NOON)
    };
    let calm = read(Kind::Rain, 0.);
    assert_eq!((calm.rain_mm_h, calm.severity, calm.storm), (0., 0., None));
    let (light, heavy) = (read(Kind::Rain, 0.2), read(Kind::Rain, 0.9));
    assert!(light.rain_mm_h > 0.5 && heavy.rain_mm_h > 8. * light.rain_mm_h);
    assert!(heavy.severity > 3. * light.severity && heavy.visibility_m < light.visibility_m);
    assert!(heavy.turbulence_m_s > light.turbulence_m_s);
    assert_eq!(calm.inclemency, Inclemency::Calm);
    assert_eq!(light.inclemency, Inclemency::Light);
    assert!(heavy.inclemency >= Inclemency::Severe);
    let dust = read(Kind::Dust, 1.);
    assert!(dust.dust_kg_m3 > 1e-4 && dust.visibility_m < 100. && dust.rain_mm_h == 0.);
    let gale = read(Kind::Gale, 1.);
    assert!(gale.rain_mm_h + gale.snow_mm_h + gale.dust_kg_m3 == 0.);
    assert!(gale.wind_m_s[0].hypot(gale.wind_m_s[2]) > 20.);
    let thunder = read(Kind::Thunder, 1.);
    assert!(thunder.turbulence_m_s > 6.);
    // The steady wind leaves out the gusts and nothing else.
    let gust = |w: gravity_environment::planet::Weather| {
        (0..3)
            .map(|i| (w.wind_m_s[i] - w.steady_m_s[i]).powi(2))
            .sum::<f64>()
    };
    assert!(gust(thunder) > 0. && gust(thunder).sqrt() < 6. * thunder.turbulence_m_s);

    // The same snowstorm falls as snow only where the air is cold.
    let mut d = recipe(Some(only(Kind::Snow, 1.)));
    d.climate.equator_k = 255.;
    let cold = at(&d.build().unwrap(), 1500., 0., 300., NOON);
    assert!(cold.snow_mm_h > 2. && cold.rain_mm_h == 0. && cold.visibility_m < 1000.);
    let warm = read(Kind::Snow, 1.);
    assert!(warm.rain_mm_h > 1. && warm.snow_mm_h == 0.);
}

#[test]
fn rain_and_snow_end_inside_the_cloud_even_in_the_mixing_layer() {
    // A humid climate produces showers even without a named storm. Sample
    // from the reference sphere, independently of the local ground height.
    for kelvin in [308., 260.] {
        let mut d = recipe(None);
        d.climate.equator_k = kelvin;
        d.climate.pole_k = kelvin;
        d.climate.humidity = 1.;
        let p = d.build().unwrap();
        let up = directions(120)
            .find(|&v| {
                let w = p.observe(turn(v * (R + 100.), NOON), NOON).unwrap().1;
                w.precipitation > 0.35 && w.cloud_top_m < 7000.
            })
            .expect("rain-bearing column");
        let sample = |h| p.observe(turn(up * (R + h), NOON), NOON).unwrap().1;
        let ground = sample(100.);
        let top = ground.cloud_top_m;
        let below = sample(top - 450.);
        let crest = sample(top - 5.);
        let clear = sample(top + 25.);
        assert!(ground.rain_mm_h + ground.snow_mm_h > 0.);
        assert!(below.precipitation > crest.precipitation && crest.precipitation > 0.);
        assert!(crest.precipitation < 0.01 * below.precipitation);
        assert!(clear.cloud > 0. && clear.cloud_top_m < top + 25.);
        assert_eq!(clear.rain_mm_h + clear.snow_mm_h + clear.precipitation, 0.);
        assert_eq!(clear.water_kg_m3 + clear.snow_kg_m3, 0.);
        assert!(clear.visibility_m > below.visibility_m);
    }
}

#[test]
fn a_thunderhead_keeps_its_shape_as_the_observer_descends() {
    let mut d = gravity_environment::planet::terra(2026, recipe(None).air).unwrap();
    d.weather = Some(only(Kind::Thunder, 1.));
    let up = Vec3::x();
    let radius = d.radius_m;
    let spin = d.spin_rad_s;
    let p = d.build().unwrap();
    let direction = Rotation::from_axis_angle(&Vec3::z_axis(), NOON as f64 * 1e-6 * spin) * up;
    let sample = |h: f64| p.observe(direction * (radius + h), NOON).unwrap();
    let (_, low) = sample(300.);
    assert!(low.cloud_top_m > 6000. && low.precipitation > 0.);
    // The aircraft leaves the wet core while the anvil is still visible.
    let (_, within) = sample(4000.);
    let (_, clear) = sample(8000.);
    assert!(within.snow_mm_h > 0. && within.severity > clear.severity);
    assert!(clear.cloud_top_m > 8000. && clear.local_cloud.2 < 8000.);
    assert_eq!(
        clear.precipitation + clear.water_kg_m3 + clear.snow_kg_m3,
        0.
    );
    for h in [
        low.cloud_top_m + 1000.,
        low.cloud_top_m,
        8000.,
        6000.,
        4000.,
        300.,
    ] {
        let (_, w) = sample(h);
        for (actual, expected) in [
            (w.cloud, low.cloud),
            (w.cloud_base_m, low.cloud_base_m),
            (w.cloud_top_m, low.cloud_top_m),
            (w.cloud_kg_m3, low.cloud_kg_m3),
            (w.cloud_cell_m, low.cloud_cell_m),
            (w.layers.anvil, low.layers.anvil),
        ] {
            assert!(
                (actual - expected).abs() < 1e-6,
                "{h} m: {actual} vs {expected}"
            );
        }
        if h >= low.cloud_top_m {
            assert_eq!(w.rain_mm_h + w.snow_mm_h + w.precipitation, 0.);
            assert_eq!(w.water_kg_m3 + w.snow_kg_m3, 0.);
            assert!(w.severity < low.severity);
        }
    }
}

#[test]
fn weather_follows_the_atmosphere() {
    let mut d = recipe(Some(only(Kind::Dust, 1.)));
    d.air.layers.clear();
    let p = d.build().unwrap();
    let r = turn(Vec3::x() * (R + 100.), NOON);
    let (air, w) = p.observe(r, NOON).unwrap();
    assert_eq!((air.density_kg_m3, w.severity, w.storm), (0., 0., None));
    assert!(p.storms(Vec3::x(), 0., NOON).unwrap().is_empty());
    assert_eq!(
        p.ground_weather(Vec3::x(), NOON, 0.).unwrap(),
        Ground::default()
    );

    let thin = |kind| {
        let mut d = recipe(Some(only(kind, 1.)));
        for l in &mut d.air.layers {
            l.density_kg_m3 *= 0.002;
        }
        at(&d.build().unwrap(), 1500., 0., 100., NOON)
    };
    let (rain, dust) = (thin(Kind::Rain), thin(Kind::Dust));
    assert_eq!(rain.rain_mm_h, 0.);
    assert!(dust.dust_kg_m3 > 0. && dust.dust_kg_m3 < 1e-4);
    // Above the mixing height there is no storm.
    let p = recipe(Some(only(Kind::Thunder, 1.))).build().unwrap();
    let high = at(&p, 1500., 0., 20_000., NOON);
    assert_eq!(
        (high.severity, high.turbulence_m_s, high.rain_mm_h),
        (0., 0., 0.)
    );
}

#[test]
fn wind_and_rain_change_smoothly_in_space_and_time() {
    let p = recipe(Some(Systems::temperate(40_000.))).build().unwrap();
    for d in directions(12) {
        let ground = p.surface(d).unwrap().height_m;
        let mut last: Option<gravity_environment::planet::Weather> = None;
        for i in 0..4000_i64 {
            // Half a second and 50 m at a time, over half an hour and 200 km.
            let t = NOON + i * 500_000;
            let side = Vec3::z().cross(&d).normalize();
            let up = (d + side * (i as f64 * 50. / R)).normalize();
            let w = p
                .observe(turn(up * (R + ground.max(0.) + 2500.), t), t)
                .unwrap()
                .1;
            if let Some(l) = last {
                let step = (Vec3::from(w.wind_m_s) - Vec3::from(l.wind_m_s)).norm();
                assert!(step < 8., "{i} {step}");
                assert!((w.rain_mm_h - l.rain_mm_h).abs() < 4., "{i}");
                assert!((w.severity - l.severity).abs() < 0.05, "{i}");
            }
            last = Some(w);
        }
    }
}

#[test]
fn downburst_has_its_stated_peak_and_no_divergence() {
    let (core, peak) = (1000., 25.);
    let mut most: f64 = 0.;
    for i in 1..300 {
        for j in 1..300 {
            let (r, h) = (i as f64 * 10., j as f64);
            let [out, up] = downburst(r, h, core, peak);
            most = most.max(out);
            assert!(up <= 0.);
            // (1/r) d(r u)/dr + dw/dh = 0
            let e = 0.01;
            let flow = |r: f64| r * downburst(r, h, core, peak)[0];
            let a = (flow(r + e) - flow(r - e)) / (2. * e * r);
            let b = (downburst(r, h + e, core, peak)[1] - downburst(r, h - e, core, peak)[1])
                / (2. * e);
            assert!((a + b).abs() < 1e-6, "{r} {h} {a} {b}");
        }
    }
    assert!((most / peak - 1.).abs() < 0.01, "{most}");
    assert_eq!(downburst(500., 0., core, peak), [0., 0.]);
}

#[test]
fn gusts_have_the_reported_strength() {
    let p = recipe(Some(only(Kind::Gale, 1.))).build().unwrap();
    // Compare against the same storm without gusts, by removing the local mean.
    let (mut sum, mut want, mut n) = (0., 0., 0.);
    for i in 0..600 {
        let x = -6000. + 20. * i as f64;
        let w = |dx: f64| at(&p, x + dx, 0., 1500., NOON);
        let mid = w(0.);
        // The structure function at a distance beyond the largest eddy is
        // twice the variance.
        let far = at(&p, x, 2500., 1500., NOON);
        sum += (mid.wind_m_s[1] - far.wind_m_s[1]).powi(2);
        want += mid.turbulence_m_s.powi(2) + far.turbulence_m_s.powi(2);
        n += 1.;
    }
    let ratio = (sum / n / (want / n)).sqrt();
    println!("gust rms over reported: {ratio}");
    assert!((0.7..1.4).contains(&ratio), "{ratio}");

    // The steady wind is the mean of the full wind over many gusts.
    let (mut mean, mut spread, mut n) = ([0.; 3], 0., 0.);
    for i in 0..1600 {
        let (x, z) = (
            -5000. + 250. * (i % 40) as f64,
            -5000. + 250. * (i / 40) as f64,
        );
        let w = at(&p, x, z, 1500., NOON);
        for (k, m) in mean.iter_mut().enumerate() {
            let gust = (w.wind_m_s[k] - w.steady_m_s[k]) / w.turbulence_m_s;
            *m += gust;
            spread += gust * gust / 3.;
        }
        n += 1.;
    }
    let mean = mean.map(|m| m / n);
    let spread = f64::sqrt(spread / n);
    println!("gusts: mean {mean:?}, rms {spread}");
    assert!(mean.iter().all(|m| m.abs() < 0.2), "{mean:?}");
    assert!((0.7..1.4).contains(&spread), "{spread}");
}

#[test]
fn lightning_only_comes_from_thunder_and_windows_join_up() {
    let p = recipe(Some(only(Kind::Thunder, 1.))).build().unwrap();
    let all = p.lightning(Vec3::x(), 0., NOON, NOON + 60_000_000).unwrap();
    assert!((10..120).contains(&all.len()), "{}", all.len());
    let mut parts = vec![];
    for k in 0..60 {
        let t = NOON + k * 1_000_000;
        parts.extend(p.lightning(Vec3::x(), 0., t, t + 1_000_000).unwrap());
    }
    assert_eq!(all, parts);
    assert!(
        all.iter()
            .all(|s| (Vec3::from(s.direction) - Vec3::x()).norm() * R <= 6001.)
    );
    let gale = recipe(Some(only(Kind::Gale, 1.))).build().unwrap();
    assert!(
        gale.lightning(Vec3::x(), 0., NOON, NOON + 60_000_000)
            .unwrap()
            .is_empty()
    );
}

#[test]
fn rain_wets_the_ground_and_dries_after() {
    let p = recipe(Some(only(Kind::Rain, 1.))).build().unwrap();
    let at = |s: f64, sun| p.ground_weather(Vec3::x(), (s * 1e6) as i64, sun).unwrap();
    let wet = at(1800., 0.);
    assert!(
        at(0., 0.).wet < 1e-6 && wet.wet == 1. && wet.water_mm > 1.,
        "{wet:?}"
    );
    assert!(at(20_000., 0.).wet < 1e-6);
    // Drying takes minutes to hours, never jumps, and sun speeds it up.
    let dry_at = |sun| {
        (18..200)
            .map(|i| i as f64 * 100.)
            .find(|s| at(*s, sun).wet < 0.01)
    };
    let (shade, sunny) = (dry_at(0.).unwrap(), dry_at(800.).unwrap());
    println!("dry after {shade} s in shade, {sunny} s in sun");
    assert!(sunny < shade && sunny > 2000.);
    for i in 0..400 {
        let s = i as f64 * 30.;
        let step = (at(s + 1., 200.).wet - at(s, 200.).wet).abs();
        assert!(step < 0.05, "{s}: {step}");
    }
    assert!(p.ground_weather(Vec3::x(), NOON, f64::NAN).is_err());
}

#[test]
fn snow_lies_after_a_storm_and_melts_when_the_sun_comes_out() {
    let world = |equator_k| {
        let mut d = recipe(Some(only(Kind::Snow, 1.)));
        d.climate.equator_k = equator_k;
        d.build().unwrap()
    };
    let at = |p: &Planet, s: f64, sun| p.ground_weather(Vec3::x(), (s * 1e6) as i64, sun).unwrap();
    let gone_at = |p: &Planet, sun| {
        (18..400)
            .map(|i| i as f64 * 50.)
            .find(|s| at(p, *s, sun).snow_m < 0.001)
    };
    // Light frost.
    let p = world(271.);
    let fresh = at(&p, 1800., 0.);
    assert!(fresh.snow_m > 0.005, "{fresh:?}");
    let (shade, sunny) = (gone_at(&p, 0.), gone_at(&p, 900.));
    println!("{fresh:?}, gone after {shade:?} s in shade, {sunny:?} s in sun");
    assert!(sunny.unwrap() > 2000. && shade.is_none_or(|s| s > sunny.unwrap() + 600.));
    // The melt water wets the ground below.
    assert!((36..200).any(|i| at(&p, i as f64 * 50., 900.).wet > 0.5));
    for i in 0..400 {
        let s = i as f64 * 30.;
        let step = (at(&p, s + 1., 900.).snow_m - at(&p, s, 900.).snow_m).abs();
        assert!(step < 0.001, "{s}: {step}");
    }
    // Deep frost takes the heat away as fast as the sun brings it.
    let p = world(235.);
    let (sun, dark) = (at(&p, 3000., 900.), at(&p, 3000., 0.));
    assert!(dark.snow_m > 0.005 && sun.snow_m > 0.9 * dark.snow_m);
}

#[test]
fn definitions_are_checked_and_old_recipes_still_load() {
    let text = serde_json::to_string(&recipe(None)).unwrap();
    // Version 0.1.0 stored a recipe without naming the weather.
    let old = text.replace(",\"weather\":null", "");
    assert_ne!(old, text);
    for stored in [text, old] {
        let back: Definition = serde_json::from_str(&stored).unwrap();
        assert!(back.weather.is_none());
    }
    let full = recipe(Some(Systems::temperate(40_000.)));
    let round: Definition = serde_json::from_str(&serde_json::to_string(&full).unwrap()).unwrap();
    assert_eq!(round.weather, full.weather);
    let bad = |f: fn(&mut Systems)| {
        let mut s = Systems::temperate(40_000.);
        f(&mut s);
        recipe(Some(s)).build().is_err()
    };
    assert!(bad(|s| s.spacing_m = f64::NAN));
    assert!(bad(|s| s.lifetime_s = 1.));
    assert!(bad(
        |s| s.biomes.get_mut(&Biome::Dune).unwrap()[0].odds = 0.99
    ));
    assert!(bad(
        |s| s.biomes.get_mut(&Biome::Dune).unwrap()[0].severity = [0.8, 0.2]
    ));
}
