//! From a body of the factory to ground that a ship can stand on.
use gravity_cosmos::factory::{
    AirSettings, BodySettings, Climate, Gas, Kind, Liquid, Made, Settings, Stock, Wish,
};
use gravity_environment::{
    medium::Substance,
    planet::{Biome, Memo, Planet, Surface, Veil},
};
use gravity_spatial::Vec3;

fn sol() -> Made {
    let text = include_bytes!("../../../examples/systems/sol.json");
    Settings::read(text).unwrap().make().unwrap()
}
fn planet(made: &Made, name: &str) -> Planet {
    let body = made.bodies.iter().find(|b| b.name == name).unwrap();
    made.ground(body).unwrap().build().unwrap()
}
/// `n` places spread evenly over the sphere.
fn around(n: usize) -> impl Iterator<Item = Vec3> {
    (0..n).map(move |i| {
        let z = 1. - (2. * i as f64 + 1.) / n as f64;
        let (s, c) = (i as f64 * 2.399_963).sin_cos();
        Vec3::new(c, s, 0.) * (1. - z * z).sqrt() + Vec3::z() * z
    })
}
fn slope(planet: &Planet, up: Vec3, at: Surface, step: f64) -> f64 {
    let east = Vec3::z().cross(&up).normalize();
    let mut memo = Memo::default();
    let rise = |d: Vec3, memo: &mut Memo| {
        let p = (up + d * (step / planet.definition().radius_m)).normalize();
        (planet.view(p, 8., memo).unwrap().height_m - at.height_m) / step
    };
    rise(east, &mut memo).hypot(rise(up.cross(&east), &mut memo))
}

#[test]
fn every_body_but_the_giants_gets_ground() {
    let made = sol();
    let mut done = 0;
    for body in &made.bodies {
        let ground = made.ground(body);
        if !body.kind.has_ground() {
            assert!(ground.unwrap_err().contains(&body.name));
            continue;
        }
        done += 1;
        let at = made.placed(body);
        let ground = ground.unwrap();
        assert_eq!(ground.radius_m, at.radius_m);
        assert_eq!(ground.air.layers.is_empty(), body.air.is_none());
        // The same settings give the same ground, from a file too.
        let text = serde_json::to_string(&ground).unwrap();
        let again = serde_json::to_string(&made.ground(body).unwrap()).unwrap();
        assert_eq!(text, again);
        let planet = ground.build().unwrap();
        let relief_m = planet.definition().relief_m;
        let mut pressed = 0;
        for up in around(100) {
            let s = planet.surface(up).unwrap();
            assert!((0.0..=relief_m).contains(&s.height_m), "{}", body.name);
            // From here up, heights bend towards the limit.
            pressed += usize::from(s.height_m > 0.7 * relief_m);
        }
        println!("{} {pressed}%", body.name);
        assert!(pressed < 30, "{}: {pressed}%", body.name);
    }
    assert!(done >= 18, "{done}");
}

#[test]
fn other_star_systems_get_ground_too() {
    let mut done = 0;
    for seed in 0..25 {
        let made = Settings::generate("Test", seed, Wish::default())
            .and_then(|s| s.make())
            .unwrap();
        for body in &made.bodies {
            if body.kind.has_ground() {
                let built = made.ground(body).and_then(|d| d.build());
                let planet = built.unwrap_or_else(|e| panic!("{seed} {}: {e}", body.name));
                let top = 0.7 * planet.definition().relief_m;
                let pressed = around(60)
                    .filter(|up| planet.surface(*up).unwrap().height_m > top)
                    .count();
                assert!(pressed < 18, "{seed} {}: {pressed} of 60", body.name);
                done += 1;
            }
        }
    }
    assert!(done > 40, "{done}");
}

#[test]
fn dunes_lie_on_the_land_and_do_not_lift_it() {
    let made = sol();
    let mars = planet(&made, "Mars").definition().clone();
    let mut bare = mars.clone();
    bare.landform.as_mut().unwrap().dunes = None;
    let (mars, bare) = (mars.build().unwrap(), bare.build().unwrap());
    let mut all = vec![];
    for up in around(4000) {
        let s = mars.surface(up).unwrap();
        if s.soil.sand > 0.1 {
            all.push(s.height_m - bare.surface(up).unwrap().height_m);
        }
    }
    all.sort_by(f64::total_cmp);
    let at = |part: f64| all[(part * all.len() as f64) as usize];
    println!(
        "{} places, {:.0} {:.0} {:.0} m",
        all.len(),
        at(0.02),
        at(0.5),
        at(0.98)
    );
    assert!(all.len() > 50 && at(0.02) > -120. && at(0.98) < 250.);
}

#[test]
fn a_very_small_scale_works() {
    let mut set: Settings =
        Settings::read(include_bytes!("../../../examples/systems/sol.json")).unwrap();
    set.scale.bodies = 0.003;
    let made = set.make().unwrap();
    for name in ["Moon", "Europa", "Mercury"] {
        planet(&made, name);
    }
}

#[test]
fn a_trace_of_air_on_a_small_body_is_no_trouble() {
    let mut set: Settings =
        Settings::read(include_bytes!("../../../examples/systems/sol.json")).unwrap();
    for pressure_pa in [0.002, 0.05, 0.9, 1.1, 40.] {
        for planet in &mut set.planets {
            for moon in &mut planet.moons {
                if ["Mimas", "Miranda", "Charon", "Moon"].contains(&moon.name.as_str()) {
                    let gases = [(Gas::Nitrogen, 1.)].into();
                    moon.air = Some(AirSettings { pressure_pa, gases });
                    moon.because = Some("a test".into());
                }
            }
        }
        let made = set.make().unwrap();
        for body in &made.bodies {
            if body.kind.has_ground() {
                let built = made.ground(body).and_then(|d| d.build());
                built.unwrap_or_else(|e| panic!("{pressure_pa} Pa: {e}"));
            }
        }
    }
}

#[test]
fn a_moon_is_all_craters_and_has_room_to_land() {
    let made = sol();
    let moon = planet(&made, "Moon");
    let shape = moon.definition().landform.unwrap();
    assert!(shape.impacts.unwrap().share > 0.8);
    assert!(shape.volcanoes.is_none() && shape.dunes.is_none() && shape.erosion == 0.);
    let slopes: Vec<_> = around(1500)
        .map(|up| {
            let s = moon.surface(up).unwrap();
            assert_eq!(s.biome, Biome::Basalt);
            slope(&moon, up, s, 16.)
        })
        .collect();
    let share = |most: f64| slopes.iter().filter(|s| **s < most).count() as f64 / 1500.;
    println!("below 5°: {:.2}, 30°: {:.2}", share(0.087), share(0.577));
    assert!(share(0.087) > 0.35 && share(0.577) > 0.94);
    // Io makes new ground faster than craters fall.
    let io = planet(&made, "Io").definition().landform.unwrap();
    assert!(io.impacts.unwrap().share == 0. && io.volcanoes.is_some());
}

/// Lava plains are dark, level and younger than the highlands around them.
#[test]
fn the_moon_has_dark_plains_among_worn_highlands() {
    let made = sol();
    let moon = planet(&made, "Moon");
    let (mut plains, mut lands, mut bright) = (vec![], vec![], 0);
    for up in around(3000) {
        let s = moon.surface(up).unwrap();
        let steep = slope(&moon, up, s, 16.).atan().to_degrees();
        if s.soil.pale < 0.38 {
            plains.push(steep);
        } else {
            lands.push(steep);
        }
        bright += usize::from(s.soil.pale > 0.7);
    }
    let middle = |v: &mut Vec<f64>| {
        v.sort_by(f64::total_cmp);
        v[v.len() / 2]
    };
    let share = plains.len() as f64 / 3000.;
    let (low, high) = (middle(&mut plains), middle(&mut lands));
    println!("plains {share:.2}, slopes {low:.1}° and {high:.1}°, {bright} in rays");
    assert!((0.1..0.3).contains(&share) && bright > 3);
    // Measured over 17 m: 2.0° and 7.5° (Rosenburg and others, 2011).
    assert!((1. ..4.).contains(&low) && (4. ..11.).contains(&high));
}

#[test]
fn mars_is_dry_dusty_and_neither_white_nor_green() {
    let made = sol();
    let mars = planet(&made, "Mars");
    let shape = mars.definition().landform.unwrap();
    assert!(shape.dunes.is_some() && shape.volcanoes.is_some() && shape.impacts.is_some());
    let mut dusty = 0;
    for up in around(1500) {
        let s = mars.surface(up).unwrap();
        assert!(matches!(s.biome, Biome::Dune | Biome::Basalt), "{s:?}");
        let c = s.cover;
        assert!(c.snow + c.forest + c.meadow + c.steppe + c.scrub + c.riparian < 1e-9);
        assert!((c.desert + c.stone - 1.).abs() < 1e-9);
        assert_eq!(s.moisture, 0.);
        dusty += usize::from(s.biome == Biome::Dune);
    }
    assert!(dusty > 900, "{dusty}");
    // Ice lies on both poles and nowhere else, and it is not a step.
    for z in [-1., 1.] {
        let soil = mars.surface(Vec3::new(0., 0., z)).unwrap().soil;
        assert!(soil.pale > 0.7 && soil.iron < 0.2, "{soil:?}");
        let mut last = None;
        for i in 0..40_000 {
            let a = f64::from(i) * 1e-5;
            let s = mars.surface(Vec3::new(a.sin(), 0., z * a.cos())).unwrap();
            let rise = last.map_or(0., |h: f64| (s.height_m - h).abs());
            assert!(rise < 12., "{rise} m in 5 m at {i}");
            last = Some(s.height_m);
        }
    }
    assert!(mars.surface(Vec3::x()).unwrap().soil.iron > 0.7);
    // The air at the ground is that of the body, not that of the lowest pit.
    let body = made.bodies.iter().find(|b| b.name == "Mars").unwrap();
    let mean = around(400)
        .map(|up| {
            let height = mars.surface(up).unwrap().height_m;
            let at = up * (mars.definition().radius_m + height);
            mars.observe(at, 0).unwrap().0.density_kg_m3
        })
        .sum::<f64>()
        / 400.;
    let whole = body.air.as_ref().unwrap().density_kg_m3;
    assert!((mean / whole - 1.).abs() < 0.12, "{mean} of {whole}");
    // Somewhere on the planet a dust storm blows, and nothing rains.
    let storms: Vec<_> = around(400)
        .map(|up| {
            let height = mars.surface(up).unwrap().height_m + 300.;
            mars.observe(up * (mars.definition().radius_m + height), 0)
        })
        .map(|o| o.unwrap().1)
        .collect();
    println!(
        "dust {:?}",
        storms.iter().map(|w| w.dust_kg_m3).fold(0., f64::max)
    );
    assert!(storms.iter().any(|w| w.dust_kg_m3 > 1e-5));
    assert!(
        storms
            .iter()
            .all(|w| w.rain_mm_h + w.snow_mm_h + w.cloud == 0.)
    );
}

#[test]
fn thin_air_is_in_balance() {
    let made = sol();
    let body = made.bodies.iter().find(|b| b.name == "Mars").unwrap();
    let column = made.column(body, 0.);
    column.validate().unwrap();
    let ground = column.layers[0];
    let air = body.air.as_ref().unwrap();
    assert!((ground.density_kg_m3 / air.density_kg_m3 - 1.).abs() < 1e-9);
    // Viking measured about a third of the ground density 12 km up.
    let at = |h: f64| {
        let i = column.layers.iter().rposition(|l| l.height_m <= h).unwrap();
        let (a, b) = (column.layers[i], column.layers[i + 1]);
        let t = (h - a.height_m) / (b.height_m - a.height_m);
        a.density_kg_m3 * (b.density_kg_m3 / a.density_kg_m3).powf(t)
    };
    let share = at(12_000.) / ground.density_kg_m3;
    assert!((0.28..0.42).contains(&share), "{share}");
}

#[test]
fn a_cap_of_any_width_ends_without_a_cliff() {
    let made = sol();
    let body = made.bodies.iter().find(|b| b.name == "Mars").unwrap();
    let mut spec = made.ground(body).unwrap();
    for (cap, cut) in [(0.5, 0.), (0.7, 1.), (0.957, 1.)] {
        let land = spec.landform.as_mut().unwrap();
        // Gullies have rare steps of their own, on worlds without caps too.
        land.erosion = 0.;
        let history = land.impacts.as_mut().unwrap().history.as_mut().unwrap();
        (history.cap, history.cut) = (cap, cut);
        let planet = spec.clone().build().unwrap();
        let mut memo = Memo::default();
        // From one pole to the other along some meridians, two metres apart at
        // the places where the height changes most.
        for lon in 0..12 {
            let (s, c) = (f64::from(lon) * 0.52 + 0.1).sin_cos();
            let mut at = |t: f64| {
                let (z, r) = t.sin_cos();
                let n = Vec3::new(r * c, r * s, z);
                planet.view(n, 0., &mut memo).unwrap().height_m
            };
            let half = std::f64::consts::FRAC_PI_2;
            let step = 2. * half / 600.;
            for i in 0..600 {
                let mut low = f64::from(i) * step - half;
                let mut wide = step;
                // Halve towards the steeper side.
                for _ in 0..24 {
                    wide *= 0.5;
                    let [a, b, c] = [low, low + wide, low + 2. * wide].map(&mut at);
                    if (c - b).abs() > (b - a).abs() {
                        low += wide;
                    }
                }
                let jump = (at(low + wide) - at(low)).abs();
                assert!(jump < 0.3, "cap {cap}: {jump} m at {low}, line {lon}");
            }
        }
    }
}

#[test]
fn a_moon_caught_from_elsewhere_has_young_ground() {
    let made = sol();
    let body = |name: &str| made.bodies.iter().find(|b| b.name == name).unwrap();
    let history = |name: &str| {
        let ground = made.ground(body(name)).unwrap();
        ground.landform.unwrap().impacts.unwrap().history.unwrap()
    };
    // Triton runs backwards around Neptune. Pluto, as cold and as large, was
    // never caught.
    assert!(body("Triton").craters < 0.3 * body("Pluto").craters);
    assert!(history("Triton").dimple_m > 0. && history("Pluto").dimple_m == 0.);
    // Winds cut the ice of Mars, those of Triton are too thin.
    assert!(history("Triton").cap < 1. && history("Triton").cut == 0.);
    assert!(history("Mars").cap < 1. && history("Mars").cut == 1.);
}

#[test]
fn what_lies_on_a_moon_follows_from_where_it_is() {
    let made = sol();
    let history = |name: &str| {
        let body = made.bodies.iter().find(|b| b.name == name).unwrap();
        let ground = made.ground(body).unwrap();
        ground.landform.unwrap().impacts.unwrap().history.unwrap()
    };
    let stain = |name: &str| history(name).stains.into_iter().flatten().next();
    // Tar around the equator of Pluto, at the poles of its moon, on the side of
    // Iapetus that flies ahead and on the side of Europa that trails.
    assert!(stain("Pluto").unwrap().belt);
    assert_eq!(stain("Charon").unwrap().axis, [0., 0., 1.]);
    assert_eq!(stain("Iapetus").unwrap().axis, [0., 1., 0.]);
    assert_eq!(stain("Europa").unwrap().axis, [0., -1., 0.]);
    for name in ["Moon", "Mercury", "Callisto", "Rhea", "Triton", "Oberon"] {
        assert!(stain(name).is_none(), "{name}");
    }
    // Ice split where a moon was warm for a while, and only there.
    for (name, split) in [
        ("Ganymede", true),
        ("Callisto", false),
        ("Enceladus", false),
    ] {
        assert_eq!(history(name).lanes.is_some(), split, "{name}");
    }
    // Pluto has plains of bright ice, the Moon has dark ones.
    assert!(history("Pluto").dark < 0. && history("Moon").dark > 0.);
}

/// Dark plains, bright plains and red snow are ground of their own.
#[test]
fn another_colour_is_another_kind_of_ground() {
    let made = sol();
    // Mean height and slope of the places that a test of the colour picks, and
    // of all others.
    let compare = |name: &str, own: &dyn Fn(Vec3, Surface) -> Option<bool>| {
        let planet = planet(&made, name);
        let mut sums = [[0.; 3]; 2];
        for up in around(3000) {
            let s = planet.surface(up).unwrap();
            if let Some(own) = own(up, s) {
                let sum = &mut sums[usize::from(!own)];
                sum[0] += 1.;
                sum[1] += s.height_m;
                sum[2] += slope(&planet, up, s, 200.);
            }
        }
        sums.map(|[n, height, steep]| {
            assert!(n > 60., "{name}: only {n} places");
            [height / n, steep / n]
        })
    };
    let [sea, land] = compare("Moon", &|_, s| Some(s.soil.pale < 0.38));
    println!("Moon {sea:.3?} {land:.3?}");
    assert!(sea[0] < land[0] - 100. && sea[1] < 0.6 * land[1]);
    let [ice, land] = compare("Pluto", &|_, s| Some(s.soil.pale > 0.88));
    println!("Pluto {ice:.3?} {land:.3?}");
    assert!(ice[0] < land[0] && ice[1] < 0.6 * land[1]);
    let [red, land] = compare("Charon", &|up, s| {
        // The other side was made anew, so only the north counts.
        let hue = s.soil.hue.unwrap();
        (up.z > 0.5).then_some(hue[0] > 1.5 * hue[2])
    });
    println!("Charon {red:.3?} {land:.3?}");
    assert!(red[1] < 0.9 * land[1]);
}

/// None of this is written in the file of the system.
#[test]
fn moons_are_warm_where_tides_knead_them_and_bright_where_snow_falls() {
    let made = sol();
    let body = |name: &str| made.bodies.iter().find(|b| b.name == name).unwrap();
    let ice = |b: &&gravity_cosmos::factory::Body| b.kind == Kind::Ice;
    let file: serde_json::Value =
        serde_json::from_str(include_str!("../../../examples/systems/sol.json")).unwrap();
    fn set(value: &serde_json::Value, name: &str) -> bool {
        match value {
            serde_json::Value::Array(all) => all.iter().any(|v| set(v, name)),
            serde_json::Value::Object(all) => {
                (all.get("name").is_some_and(|n| n == name)
                    && ["albedo", "activity"]
                        .iter()
                        .any(|k| all.get(*k).is_some_and(|v| !v.is_null())))
                    || all.values().any(|v| set(v, name))
            }
            _ => false,
        }
    }
    for b in made.bodies.iter().filter(ice) {
        assert!(!set(&file, &b.name), "{} is set by hand", b.name);
    }
    let warm = |name: &str| body(name).activity;
    assert!(warm("Io") > 0.6 && warm("Europa") > 0.4 && warm("Enceladus") > 0.4);
    assert!(warm("Callisto") < 0.2 && warm("Oberon") < 0.2 && warm("Mimas") < 0.2);
    let bright = |name: &str| body(name).albedo;
    assert!(bright("Enceladus") > bright("Rhea"));
    assert!(bright("Rhea") > bright("Callisto"));
    assert!(bright("Europa") > bright("Ganymede"));
}

#[test]
fn worlds_of_other_stars_are_made_of_different_things() {
    let (mut molten, mut salt, mut plain, mut giant) = (0, 0, 0, 0);
    for seed in 1..12 {
        let made = Settings::generate("Test", seed, Wish::default())
            .and_then(|s| s.make())
            .unwrap();
        for body in &made.bodies {
            if body.climate != Climate::Airless {
                continue;
            }
            let ground = made.ground(body).unwrap();
            let history = ground.landform.unwrap().impacts.unwrap().history.unwrap();
            let glows = history.faults.iter().flatten().any(|f| f.dark == -1.);
            if body.kind == Kind::Rock && body.mean_k > 950. && body.ice < 0.5 {
                // Lava shines through the cracks of a black crust.
                assert!(glows && history.pale < 0.3, "{seed} {}", body.name);
                molten += 1;
            } else {
                assert!(!glows, "{seed} {}", body.name);
            }
            // White basins on rusty land are those of dried seas. No sea lasts
            // on small or cold bodies.
            if body.kind == Kind::Rock && history.dark < 0. {
                assert!(
                    body.gravity_m_s2 > 3. && body.mean_k > 280.,
                    "{seed} {}",
                    body.name
                );
                salt += 1;
            }
            plain += usize::from(history.pale == 0.5);
            if history.giant_m > 0. {
                assert!(
                    body.kind == Kind::Ice && body.radius_m < 9e5,
                    "{seed} {}",
                    body.name
                );
                giant += 1;
            }
        }
    }
    println!("{molten} molten, {salt} salt, {plain} plain, {giant} giant");
    assert!(molten > 0 && salt > 0 && plain > 0 && giant > 0);
}

#[test]
fn the_moon_of_the_game_is_the_one_of_the_factory() {
    let made = sol();
    let body = made.bodies.iter().find(|b| b.name == "Moon").unwrap();
    let file: serde_json::Value =
        serde_json::from_slice(include_bytes!("../../../worlds/moon.json")).unwrap();
    // If this fails, write the file anew: examples/planet.rs says how.
    let near = |a: &serde_json::Value, b: f64| (a.as_f64().unwrap() / b - 1.).abs() < 1e-9;
    let at = made.placed(body);
    assert!(near(&file["radius_m"], at.radius_m));
    assert!(near(&file["orbit"]["radius_m"], at.distance_m));
    assert!(near(&file["orbit"]["period_s"], at.orbit_s));
    let ground = serde_json::to_value(made.ground(body).unwrap()).unwrap();
    assert_eq!(file["definition"]["landform"], ground["landform"]);
}

#[test]
fn the_planets_in_the_sky_are_those_of_the_factory() {
    let made = sol();
    let file: serde_json::Value =
        serde_json::from_slice(include_bytes!("../../../worlds/sky.json")).unwrap();
    // If this fails, write the file anew: examples/sky.rs says how.
    let near = |a: &serde_json::Value, b: f64| (a.as_f64().unwrap() / b - 1.).abs() < 1e-3;
    let planets = file["planets"].as_array().unwrap();
    assert_eq!(planets.len(), 8);
    for planet in planets.iter().chain([&file["home"]]) {
        let body = made.bodies.iter().find(|b| planet["name"] == b.name);
        let at = made.placed(body.unwrap());
        assert!(near(&planet["radius_m"], at.radius_m));
        assert!(near(&planet["orbit"]["radius_m"], at.distance_m));
        assert!(near(&planet["orbit"]["period_s"], at.orbit_s));
    }
}

/// Colours follow from causes, and one body has several.
#[test]
fn bodies_have_the_colours_of_what_they_are_made_of() {
    let made = sol();
    // Red and blue against green, for all places as a mean, and how far red goes.
    let look = |name: &str| {
        let planet = planet(&made, name);
        let all: Vec<_> = around(600)
            .map(|up| planet.surface(up).unwrap().soil)
            .map(|s| s.light())
            .collect();
        let share = |i: usize| all.iter().map(|c| c[i]).sum::<f64>();
        let mut red: Vec<_> = all.iter().map(|c| c[0] / c[1]).collect();
        red.sort_by(f64::total_cmp);
        let spread = red[570] - red[30];
        (share(0) / share(1), share(2) / share(1), spread)
    };
    let names = "Io Europa Ganymede Callisto Tethys Titania Pluto Moon Mercury Mars";
    let seen: Vec<_> = names.split(' ').map(|n| (n, look(n))).collect();
    let of = |name: &str| seen.iter().find(|s| s.0 == name).unwrap().1;

    assert!(of("Io").1 < 0.45, "sulfur is yellow: {seen:?}");
    assert!(of("Ganymede").0 > 1.3 && of("Callisto").0 > 1.3, "{seen:?}");
    assert!(of("Pluto").0 > 1.3 && of("Pluto").1 < 0.75, "{seen:?}");
    assert!(of("Europa").1 > of("Ganymede").1 + 0.1, "{seen:?}");
    assert!(of("Mars").0 > 1.4 && of("Mars").1 < 0.7, "{seen:?}");
    for grey in ["Tethys", "Titania", "Moon", "Mercury"] {
        let (red, blue, _) = of(grey);
        assert!((0.9..1.25).contains(&red) && (0.75..1.15).contains(&blue));
    }
    for (name, (_, _, spread)) in &seen {
        assert!(*spread > 0.04, "{name} has one tint: {spread}");
    }
}

/// Light that comes up from a planet at noon, with its mean clouds.
fn seen(veil: &Veil) -> [f64; 3] {
    veil.over([0.1; 3], [1., 1.], |i| veil.decks[i].cover, [0., 1.])
}

#[test]
fn the_skies_of_our_own_system_follow_from_their_gases() {
    let made = sol();
    let veil = |name: &str| {
        let body = made.bodies.iter().find(|b| b.name == name).unwrap();
        made.ground(body).unwrap().veil
    };
    assert!(veil("Moon").is_none() && veil("Mars").is_none());
    // Water clouds from about a kilometre up, over a blue sky.
    let earth = veil("Earth").unwrap();
    let low = earth.decks[0];
    assert!(low.substance == Substance::WATER && low.lands);
    assert!((400. ..2500.).contains(&low.base_m), "{}", low.base_m);
    assert!((0.4..0.75).contains(&low.cover) && earth.haze.is_none());
    assert!((0.08..0.12).contains(&earth.scatters[1]));
    // Venus: a closed sky of acid whose lowest clouds hang 48 km up.
    let venus = veil("Venus").unwrap();
    let acid = venus.decks.last().unwrap();
    assert!(acid.substance == Substance::SULFURIC_ACID && !acid.lands);
    assert!(acid.cover > 0.95 && (4e4..6.5e4).contains(&acid.base_m));
    // Titan: few methane clouds under orange smoke.
    let titan = veil("Titan").unwrap();
    assert!(titan.decks[0].substance == Substance::METHANE && titan.decks[0].cover < 0.3);
    let [red, green, blue] = seen(&titan);
    assert!(
        red > 1.15 * green && green > 1.3 * blue,
        "{red} {green} {blue}"
    );
}

#[test]
fn what_a_world_is_rich_in_makes_its_sky_and_its_seas() {
    // A planet like the Earth without water, at another place.
    let world = |stock: Option<Stock>, distance_km: f64| {
        let mut set = sol().settings;
        let old = set.planets.iter().find(|p| p.name == "Earth").unwrap();
        let mut orbit = old.orbit;
        orbit.distance_km = distance_km;
        set.planets = vec![BodySettings {
            name: "New".into(),
            orbit,
            mass_earth: 1.,
            water: Some(0.),
            stock,
            ..Default::default()
        }];
        set.belts.clear();
        let made = set.make().unwrap();
        let ground = made.ground(&made.bodies[0]).unwrap();
        (made.bodies[0].clone(), ground)
    };
    let blue = |stock| {
        let [_, green, blue] = seen(&world(stock, 1.8e8).1.veil.unwrap());
        blue / green
    };
    // Methane swallows red light and chlorine blue.
    let hydrogen = world(Some(Stock::Hydrogen), 1.8e8).1.veil.unwrap();
    assert!(hydrogen.swallows[0] > 5. * hydrogen.swallows[2]);
    let (chlorine, usual) = (blue(Some(Stock::Chlorine)), blue(None));
    assert!(chlorine < 0.85 * usual, "{chlorine} {usual}");

    // Seas are flat, of their own colour, and as wide as the body says.
    let (body, ground) = world(Some(Stock::Sulfur), 1.1e8);
    assert_eq!(body.liquid, Some(Liquid::Sulfur), "{} K", body.mean_k);
    let planet = ground.build().unwrap();
    let all: Vec<_> = around(400)
        .map(|up| (planet.surface(up).unwrap(), planet.plain_m(up)))
        .collect();
    let sea: Vec<_> = (all.iter().filter(|s| s.0.biome == Biome::Ocean)).collect();
    let wet = sea.len() as f64 / all.len() as f64;
    assert!((wet - body.sea).abs() < 0.08, "{wet} for {}", body.sea);
    assert!(sea.iter().all(|(s, _)| s.height_m == 0.));
    // The floor shows through near the coast only.
    let deep: Vec<_> = sea.iter().filter(|(_, floor_m)| *floor_m < -500.).collect();
    assert!(deep.len() * 10 > sea.len() * 7, "{}", deep.len());
    for (s, _) in deep {
        let [red, _, blue] = s.soil.light();
        assert!(red > 4. * blue, "{red} {blue}");
    }
}

#[test]
fn a_star_that_never_moves_keeps_one_side_open_and_the_other_frozen() {
    let world = |mean_k: Option<f64>, distance_km: f64, water: f64| {
        let mut set = sol().settings;
        let old = set.planets.iter().find(|p| p.name == "Earth").unwrap();
        let mut orbit = old.orbit;
        orbit.distance_km = distance_km;
        set.planets = vec![BodySettings {
            name: "New".into(),
            orbit,
            mass_earth: 1.,
            water: Some(water),
            // A day as long as the year.
            spin_h: Some(8766.15 * (distance_km / 1.496e8).powf(1.5)),
            mean_k,
            ..Default::default()
        }];
        set.belts.clear();
        let made = set.make().unwrap();
        let ground = made.ground(&made.bodies[0]).unwrap();
        (made.bodies[0].clone(), ground)
    };
    let (body, ground) = world(Some(275.), 1.5e8, 0.0005);
    assert_eq!(body.liquid, Some(Liquid::Water));
    let facing = ground.facing.unwrap();
    assert!(facing.noon_k > 280. && facing.night_k < 262., "{facing:?}");
    let planet = ground.clone().build().unwrap();
    let share = |day: bool, biome: Biome| {
        let side: Vec<_> = (around(400))
            .filter(|n| if day { n.x > 0.6 } else { n.x < -0.6 })
            .map(|n| planet.surface(n).unwrap().biome)
            .collect();
        side.iter().filter(|b| **b == biome).count() as f64 / side.len() as f64
    };
    assert!(share(true, Biome::Ocean) > 0.6 && share(true, Biome::SeaIce) == 0.);
    assert!(share(false, Biome::Ocean) == 0. && share(false, Biome::SeaIce) > 0.4);
    // Moist air rises under the star.
    let veil = ground.veil.unwrap();
    let over = |x: f64| {
        let all: Vec<_> = (around(2000))
            .filter(|n| (n.x - x).abs() < 0.2)
            .map(|n| veil.cloudy(7, n, 0))
            .collect();
        all.iter().sum::<f64>() / all.len() as f64
    };
    assert!(over(0.9) > over(-0.3) + 0.3, "{} {}", over(0.9), over(-0.3));

    // Close to the star rock melts on one side, and the other keeps its crust.
    let (body, ground) = world(None, 2.5e6, 0.);
    assert_eq!(body.liquid, Some(Liquid::Rock), "{} K", body.mean_k);
    let planet = ground.build().unwrap();
    let heat = |day: bool| {
        (around(600))
            .filter(|n| if day { n.x > 0.6 } else { n.x < -0.9 })
            .map(|n| planet.surface(n).unwrap().soil.heat)
            .fold(0., f64::max)
    };
    assert!(
        heat(true) > 0.7 && heat(false) < 0.2,
        "{} {}",
        heat(true),
        heat(false)
    );
}

#[test]
fn winds_order_clouds_and_smoke_without_changing_how_much_there_is() {
    let made = sol();
    let veil = |name: &str| {
        let body = made.bodies.iter().find(|b| b.name == name).unwrap();
        made.ground(body).unwrap().veil.unwrap()
    };
    let (earth, titan) = (veil("Earth"), veil("Titan"));
    let mean = |of: &dyn Fn(gravity_spatial::Vec3) -> f64| {
        let all: Vec<_> = around(3000).map(of).collect();
        assert!(all.iter().all(|v| v.is_finite() && *v >= 0.));
        all.iter().sum::<f64>() / all.len() as f64
    };
    let clouds = mean(&|n| earth.cloudy(7, n, 0).min(1.));
    let cover = earth.decks[0].cover;
    assert!((clouds - cover).abs() < 0.2, "{clouds} for {cover}");
    let smoke = mean(&|n| titan.hazy(n));
    assert!((0.7..1.5).contains(&smoke), "{smoke}");
    // Six belts on the Earth, and a flow from pole to pole on slow Titan.
    let belts = [&earth, &titan].map(|v| v.flow.unwrap().belts);
    assert!((5. ..7.).contains(&belts[0]) && belts[1] < 2.5, "{belts:?}");
    // The Earth has a core that turns, and oxygen to shine green.
    let [red, green, blue] = earth.aurora.unwrap().glow;
    assert!(green > 1.3 * red && green > 1.3 * blue);
    assert!(titan.haze.unwrap().aloft.is_some() && earth.dust.is_none());
}

#[test]
fn no_substance_boils_near_absolute_zero() {
    for of in [
        Substance::WATER,
        Substance::NITROGEN,
        Substance::SULFURIC_ACID,
    ] {
        let near = [0., 0.4, 0.6, 5.].map(|k| of.vapour_pa(k));
        assert!(near.iter().all(|p| (0. ..1e-9).contains(p)), "{near:?}");
    }
}

#[test]
fn coasts_run_as_the_lands_say() {
    let made = sol();
    let earth = made.bodies.iter().find(|b| b.name == "Earth").unwrap();
    let ground = made.ground(earth).unwrap();
    // Only bodies with a sea have coasts.
    let lands = |g: &gravity_environment::planet::Definition| {
        let impacts = g.landform.unwrap().impacts.unwrap();
        impacts.history.unwrap().lands
    };
    let moon = made.bodies.iter().find(|b| b.name == "Moon").unwrap();
    assert!(lands(&made.ground(moon).unwrap()).is_none());
    // How often land and sea change places along lines around the world.
    let coasts = |many: f64, ragged: f64| {
        let mut ground = ground.clone();
        let shape = ground.landform.as_mut().unwrap();
        let history = shape.impacts.as_mut().unwrap().history.as_mut().unwrap();
        let mut lands = history.lands.unwrap();
        (lands.many, lands.ragged, lands.lean) = (many, ragged, [0.; 3]);
        history.lands = Some(lands);
        ground.sea_fraction = 0.5;
        let planet = ground.build().unwrap();
        let mut changes = 0;
        for row in -3..=3 {
            let (z, mut last) = (f64::from(row) * 0.25, None);
            for i in 0..=360 {
                let (s, c) = f64::from(i).to_radians().sin_cos();
                let r = (1. - z * z).sqrt();
                let sea = planet.plain_m(Vec3::new(r * c, r * s, z)) < 0.;
                changes += u32::from(last.is_some_and(|l| l != sea));
                last = Some(sea);
            }
        }
        changes
    };
    let (one, islands, bays) = (coasts(1., 0.), coasts(7., 0.), coasts(1., 1.));
    assert!(islands > 2 * one, "{one} {islands}");
    assert!(bays > one, "{one} {bays}");
}
