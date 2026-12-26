//! What people decide for single places: it holds where it should, blends into
//! the land around it, and leaves everything else as it was to the last bit.
use gravity_environment::{
    column::{Column, Layer},
    planet::{Definition, Place, Planet, Surface, terra},
};
use gravity_spatial::Vec3;

fn globe(places: &str) -> Definition {
    let layer = |height_m, density_kg_m3| Layer {
        height_m,
        density_kg_m3,
        temperature_k: 288.,
        sound_m_s: 340.,
        wind_m_s: Vec3::zeros(),
    };
    let air = Column {
        layers: vec![layer(0., 1.22), layer(120_000., 0.)],
    };
    Definition {
        places: serde_json::from_str(places).unwrap(),
        ..terra(2026, air).unwrap()
    }
}
/// The land some metres east of a place, along the ground.
fn east(p: &Planet, at: [f64; 2], x: f64) -> Surface {
    let ((s, c), (y, z)) = (at[0].to_radians().sin_cos(), at[1].to_radians().sin_cos());
    let up = Vec3::new(c * z, c * y, s);
    let east = Vec3::new(-y, z, 0.);
    let r = p.definition().radius_m;
    p.surface((up * r + east * x).normalize()).unwrap()
}
/// A meadow and a wood of the globe.
const MEADOW: [f64; 2] = [38.0527, -1.3704];
const WOOD: [f64; 2] = [46.1522, 86.0270];

fn with(at: [f64; 2], rest: &str) -> Planet {
    globe(&format!(
        r#"[{{"id":"a","kind":"land","at":{at:?},"area":{{"round_m":4000,"edge_m":3000}},{rest}}}]"#
    ))
    .build()
    .unwrap()
}

#[test]
fn a_place_changes_nothing_beyond_its_edge() {
    let wild = globe("[]").build().unwrap();
    for rest in [
        r#""ground":{"level":{"height_m":300}}"#,
        r#""ground":{"raise":{"by_m":120}}"#,
        r#""ground":{"mountain":{"height":0.9}}"#,
        r#""ground":{"crater":{"depth_m":600,"rim_m":150}}"#,
        r#""climate":{"kelvin":262,"moist":0.9,"wind_m_s":[12,0]}"#,
        r#""sown":{"trees":0,"grass":0,"rocks":0}"#,
    ] {
        let p = with(MEADOW, rest);
        for x in [-31_000., -7600., 7600., 12_000., 80_000.] {
            assert_eq!(east(&p, MEADOW, x), east(&wild, MEADOW, x), "{rest} at {x}");
        }
        assert_ne!(east(&p, MEADOW, 300.), east(&wild, MEADOW, 300.), "{rest}");
        // No step anywhere on the way in.
        let mut last = east(&p, MEADOW, 0.).height_m;
        for i in 1..1800 {
            let h = east(&p, MEADOW, 4. * f64::from(i)).height_m;
            assert!((h - last).abs() < 14., "{rest}: {last} to {h}");
            last = h;
        }
    }
}

#[test]
fn level_ground_keeps_its_height_and_a_crater_has_a_rim() {
    let p = with(MEADOW, r#""ground":{"level":{"height_m":300}}"#);
    for x in [-3990., 0., 2000., 3990.] {
        assert_eq!(east(&p, MEADOW, x).height_m, 300.);
    }
    let p = with(MEADOW, r#""ground":{"crater":{"depth_m":600,"rim_m":150}}"#);
    // The land here is too low for its full depth.
    let floor = east(&p, MEADOW, 0.).height_m;
    let rim = (30..55)
        .map(|k| east(&p, MEADOW, 100. * f64::from(k)))
        .max_by(|a, b| a.height_m.total_cmp(&b.height_m))
        .unwrap();
    assert!(rim.height_m > floor + 200., "{floor} to {}", rim.height_m);
    assert!(rim.crest > 0.5);
}

#[test]
fn mountains_rise_where_they_are_asked_for() {
    let top = |p: &Planet| {
        (-20..=20)
            .map(|k| east(p, MEADOW, 200. * f64::from(k)).height_m)
            .fold(0., f64::max)
    };
    let wild = top(&globe("[]").build().unwrap());
    let high = top(&with(MEADOW, r#""ground":{"mountain":{"height":1}}"#));
    assert!(high > wild + 700., "{wild} to {high}");
}

#[test]
fn a_fixed_climate_brings_its_own_plants_and_snow() {
    let p = with(MEADOW, r#""climate":{"kelvin":262,"moist":0.7}"#);
    let s = east(&p, MEADOW, 0.);
    assert!(s.temperature_k < 268. && s.cover.snow > 0.5, "{s:?}");
    let p = with(MEADOW, r#""climate":{"kelvin":308,"moist":0}"#);
    let s = east(&p, MEADOW, 0.);
    assert!(s.cover.desert + s.cover.stone > 0.9, "{s:?}");
}

#[test]
fn trees_make_room_for_grass() {
    let wild = globe("[]").build().unwrap();
    let p = with(WOOD, r#""sown":{"trees":0}"#);
    let mut woods = 0;
    for k in -10..=10 {
        let x = 390. * f64::from(k);
        let (a, b) = (east(&wild, WOOD, x), east(&p, WOOD, x));
        woods += i32::from(a.cover.forest > 0.4);
        assert_eq!(b.cover.forest, 0.);
        assert!((b.cover.layers().iter().sum::<f64>() - 1.).abs() < 1e-9);
        assert_eq!(a.height_m, b.height_m);
    }
    assert!(woods > 3);
}

#[test]
fn the_list_has_no_order_and_survives_every_format() {
    let one = r#"{"id":"b","kind":"land","at":[38.0527,-1.3704],"area":{"round_m":900,"edge_m":3000},
        "ground":{"level":{"height_m":300}},"data":{"look":["x",1.5]}}"#;
    let two = r#"{"id":"a","kind":"land","at":[38.06,-1.36],"turn_deg":30,"area":{"half_m":[2000,100],"edge_m":2000},
        "ground":{"raise":{"by_m":90}},"weather":{"storms":{"thunder":0},"fog":4}}"#;
    let spec = globe(&format!("[{one},{two}]"));
    let bytes = bincode::serialize(&spec).unwrap();
    let stored: Definition = bincode::deserialize(&bytes).unwrap();
    assert_eq!(stored.places, spec.places);
    let sent: Definition = serde_json::from_str(&serde_json::to_string(&spec).unwrap()).unwrap();
    let a = globe(&format!("[{two},{one}]")).build().unwrap();
    for other in [spec, stored, sent] {
        let b = other.build().unwrap();
        for k in -12..12 {
            let x = 317. * f64::from(k);
            assert_eq!(east(&a, MEADOW, x), east(&b, MEADOW, x));
        }
    }
    let up = a.places().iter().find(|p| p.id == "a").unwrap().direction();
    let weather = a.places().weather_at(up);
    assert_eq!((weather.storm("thunder"), weather.storm("snow")), (0., 1.));
    assert_eq!((weather.fog, weather.dust), (4., 1.));
}

/// Mean cloud, middle cloud, high ice, fog and rain of 60 days, metres east of
/// a place and 1,500 m up.
fn sky(p: &Planet, at: [f64; 2], x: f64) -> [f64; 5] {
    let ((s, c), (y, z)) = (at[0].to_radians().sin_cos(), at[1].to_radians().sin_cos());
    let (up, east) = (Vec3::new(c * z, c * y, s), Vec3::new(-y, z, 0.));
    let d = p.definition();
    let r = (up * d.radius_m + east * x).normalize() * (d.radius_m + 1500.);
    // Whole turns, so that the place is where it was at the start.
    let day = (std::f64::consts::TAU / d.spin_rad_s * 1e6).round() as i64;
    let mut sum = [0.; 5];
    for i in 0..60 {
        let w = p.observe(r, i * day).unwrap().1;
        let now = [
            w.cloud,
            w.layers.middle.cover,
            w.cirrus,
            w.fog,
            w.rain_mm_h + w.snow_mm_h,
        ];
        for (s, v) in sum.iter_mut().zip(now) {
            *s += v / 60.;
        }
    }
    sum
}

#[test]
fn a_place_decides_its_weather() {
    let list = |rest: &str| {
        globe(&format!(
            r#"[{{"id":"a","kind":"land","at":{WOOD:?},"area":{{"round_m":60000,"edge_m":20000}},
            "weather":{{{rest}}}}}]"#
        ))
        .build()
        .unwrap()
    };
    let plain = globe("[]").build().unwrap();
    let clear = list(
        r#""clouds":{"low":0,"middle":0,"veil":0},"fog":0,
        "storms":{"rain":0,"thunder":0,"snow":0,"gale":0,"dust":0}"#,
    );
    let grey = list(r#""clouds":{"low":4},"fog":5"#);
    let usual = sky(&plain, WOOD, 0.);
    assert!(usual[0] > 0.3 && usual[4] > 0., "{usual:?}");
    // Storms from outside may still drift in.
    let [cloud, rest @ ..] = sky(&clear, WOOD, 0.);
    assert!(cloud < 0.01 && rest == [0.; 4], "{cloud} {rest:?}");
    let more = sky(&grey, WOOD, 0.);
    assert!(
        more[0] > usual[0] + 0.1 && more[3] > usual[3],
        "{usual:?} {more:?}"
    );
    assert_eq!(more[1..3], usual[1..3]);
    // It fades out, and beyond its reach the sky is the one of the climate.
    let edge = sky(&grey, WOOD, 70_000.);
    assert!(edge[0] > sky(&plain, WOOD, 70_000.)[0] && edge[0] < more[0] + 0.2);
    assert_eq!(sky(&grey, WOOD, 82_000.), sky(&plain, WOOD, 82_000.));
}

#[test]
fn weather_that_no_one_knows_is_refused() {
    for (rest, good) in [
        (r#""clouds":{"veil":2}"#, true),
        (r#""clouds":{"velvet":2}"#, false),
        (r#""storms":{"dust":2}"#, true),
        (r#""storms":{"frogs":2}"#, false),
        (r#""fog":11"#, false),
    ] {
        let list = format!(
            r#"[{{"id":"a","kind":"land","at":[1,2],"area":{{"round_m":900,"edge_m":3000}},"weather":{{{rest}}}}}]"#
        );
        assert_eq!(globe(&list).build().is_ok(), good, "{rest}");
    }
}

#[test]
fn a_mistake_in_the_list_is_refused() {
    let good = r#"{"id":"a","kind":"land","at":[1,2],"area":{"round_m":900,"edge_m":3000}}"#;
    assert!(globe(&format!("[{good}]")).build().is_ok());
    assert!(globe(&format!("[{good},{good}]")).build().is_err());
    for (from, to) in [
        ("[1,2]", "[91,2]"),
        ("\"edge_m\":3000", "\"edge_m\":0"),
        ("900", "900000"),
        ("\"a\"", "\"\""),
    ] {
        let bad = good.replace(from, to);
        assert!(globe(&format!("[{bad}]")).build().is_err(), "{bad}");
    }
    assert!(serde_json::from_str::<Place>(&good.replace("\"at\"", "\"where\":1,\"at\"")).is_err());
}
