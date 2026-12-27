use gravity_cosmos::{
    System,
    factory::{
        BodySettings, Climate, Kind, Liquid, Made, Scale, Settings, Spin, Stage, StarClass, Wish,
        Zone,
    },
};
use gravity_environment::planet::polar;

const SOL: &[u8] = include_bytes!("../../../examples/systems/sol.json");
const YEAR_US: i64 = 31_557_600_000_000;

fn sol() -> Settings {
    Settings::read(SOL).unwrap()
}
fn body<'a>(made: &'a Made, name: &str) -> &'a gravity_cosmos::factory::Body {
    made.bodies.iter().find(|b| b.name == name).unwrap()
}
/// Name, climate and mean temperature as measured.
const KNOWN: [(&str, Climate, f64); 13] = [
    ("Mercury", Climate::Airless, 440.),
    ("Venus", Climate::Greenhouse, 737.),
    ("Earth", Climate::Temperate, 288.),
    ("Moon", Climate::Airless, 250.),
    ("Mars", Climate::Thin, 210.),
    ("Jupiter", Climate::Gas, 165.),
    ("Io", Climate::Airless, 110.),
    ("Ganymede", Climate::Airless, 110.),
    ("Saturn", Climate::Gas, 134.),
    ("Titan", Climate::Cryogenic, 94.),
    ("Neptune", Climate::Gas, 72.),
    ("Triton", Climate::Thin, 38.),
    ("Pluto", Climate::Thin, 44.),
];

#[test]
fn the_solar_system_comes_out_as_measured() {
    let made = sol().make().unwrap();
    for (name, climate, kelvin) in KNOWN {
        let b = body(&made, name);
        assert_eq!(b.climate, climate, "{name}");
        let off = (b.mean_k / kelvin - 1.).abs();
        assert!(off < 0.22, "{name}: {:.0} K, measured {kelvin}", b.mean_k);
        assert!(b.exceptions.is_empty(), "{name}: {:?}", b.exceptions);
    }
    for (name, g) in [
        ("Earth", 9.82),
        ("Mars", 3.73),
        ("Moon", 1.62),
        ("Titan", 1.35),
    ] {
        assert!((body(&made, name).gravity_m_s2 - g).abs() < 0.02, "{name}");
    }
    let earth = body(&made, "Earth");
    assert!(earth.life && earth.liquid == Some(Liquid::Water));
    let air = earth.air.as_ref().unwrap();
    assert!((air.density_kg_m3 - 1.24).abs() < 0.03 && (air.top_m - 117_000.).abs() < 4000.);
    assert_eq!(body(&made, "Titan").liquid, Some(Liquid::Methane));
    assert!(body(&made, "Io").activity > 0.9 && body(&made, "Moon").activity < 0.25);
}

/// With only orbit, mass and bulk given, the rules still tell the bodies apart.
#[test]
fn the_rules_find_the_solar_system_alone() {
    let mut set = sol();
    set.star.stage = None;
    for p in &mut set.planets {
        {
            let b = &mut *p;
            (b.radius_km, b.air, b.water, b.life) = (None, None, None, None);
            (b.spin_h, b.tilt_deg, b.albedo) = (None, None, None);
        }
        for b in &mut p.moons {
            (b.radius_km, b.air, b.water, b.albedo) = (None, None, None, None);
        }
    }
    let made = set.make().unwrap();
    for (name, climate, _) in KNOWN {
        assert_eq!(body(&made, name).climate, climate, "{name}");
    }
    let real = sol().make().unwrap();
    for (a, b) in made.bodies.iter().zip(&real.bodies) {
        let off = (a.radius_m / b.radius_m - 1.).abs();
        assert!(off < 0.2, "{}: radius {off:.2} off", a.name);
    }
    for b in &made.bodies {
        let expected = match b.name.as_str() {
            "Mercury" => Spin::ThreeToTwo,
            _ if b.parent.is_some() => Spin::Locked,
            _ => Spin::Free,
        };
        assert_eq!(b.spin, expected, "{}", b.name);
    }
}

#[test]
fn what_cannot_be_is_refused_unless_explained() {
    let refused = |change: &dyn Fn(&mut Settings), part: &str| {
        let mut set = sol();
        change(&mut set);
        let error = set.make().unwrap_err();
        assert!(error.contains(part), "{error}");
    };
    refused(
        &|s| s.planets[0].kind = Some(Kind::Ice),
        "Ice of this mass at",
    );
    refused(&|s| s.planets[1].water = Some(0.001), "water this close");
    refused(&|s| s.planets[8].life = Some(true), "life");
    refused(
        &|s| s.planets[2].moons[0].air = s.planets[1].air.clone(),
        "Moon: not possible here: 9200000 Pa of air",
    );
    refused(
        &|s| s.planets[2].moons[0].orbit.distance_km = 5000.,
        "a moon here must stay",
    );
    refused(&|s| s.planets[2].orbit.distance_km = 8e5, "inside its star");
    refused(&|s| s.planets[2].mass_earth = f64::NAN, "mass_earth");
    refused(
        &|s| s.planets[1].name = "Earth".into(),
        "two bodies are called Earth",
    );
    refused(&|s| s.scale.orbits = 0., "scale");

    refused(
        &|s| s.planets[2].radius_km = Some(100.),
        "Earth: not possible here: a radius",
    );
    refused(&|s| s.planets[8].mean_k = Some(5000.), "a mean of 5000 K");
    refused(&|s| s.planets[5].spin_h = Some(3.), "tear it apart");
    refused(
        &|s| s.planets[4].moons[0].orbit.eccentricity = 0.9,
        "must stay",
    );
    refused(&|s| s.planets[0].orbit.eccentricity = -0.1, "eccentricity");
    refused(
        &|s| s.planets[2].moons[0].mass_earth = 5.,
        "lighter than 1/8",
    );

    // The Moon with its measured turn stays locked.
    let mut set = sol();
    set.planets[2].moons[0].spin_h = Some(655.72);
    assert_eq!(body(&set.make().unwrap(), "Moon").spin, Spin::Locked);

    // Heat from below and the sky keep a world without a sun above zero.
    let mut set = sol();
    set.star.mass_sun = 40.;
    set.star.age_gy = 1.;
    set.planets.truncate(1);
    set.belts.clear();
    let made = set.make().unwrap();
    assert_eq!(made.star.stage, Stage::BlackHole);
    assert!((3.0..60.).contains(&made.bodies[0].mean_k));
    made.definition(0, 1).unwrap();

    let mut set = sol();
    set.planets[0].kind = Some(Kind::Ice);
    set.planets[0].because = Some("towed there last week".into());
    let made = set.make().unwrap();
    assert!(made.bodies[0].exceptions[0].ends_with("towed there last week"));

    let mut text: serde_json::Value = serde_json::from_slice(SOL).unwrap();
    text["star"]["colour"] = "green".into();
    assert!(Settings::read(text.to_string().as_bytes()).is_err());
}

#[test]
fn stars_follow_mass_and_age() {
    let star = |mass, age| {
        let mut set = sol().star;
        (set.mass_sun, set.age_gy) = (mass, age);
        gravity_cosmos::factory::Star::of(&set).unwrap()
    };
    let sun = star(1., 4.57);
    assert_eq!((sun.stage, sun.class), (Stage::MainSequence, StarClass::G));
    assert!((sun.luminosity_sun - 1.).abs() < 0.001 && (sun.surface_k - 5772.).abs() < 5.);
    assert!((sun.water_au[0] - 0.75).abs() < 0.01 && (sun.water_au[1] - 1.77).abs() < 0.01);
    assert!((star(1., 0.05).luminosity_sun - 0.7).abs() < 0.05);
    assert_eq!(star(1., 11.).stage, Stage::Giant);
    assert_eq!(star(1., 13.).stage, Stage::WhiteDwarf);
    assert_eq!(star(15., 1.).stage, Stage::NeutronStar);
    assert_eq!(star(40., 1.).stage, Stage::BlackHole);
    assert_eq!(star(0.05, 1.).stage, Stage::BrownDwarf);
    let red = star(0.12, 5.);
    assert_eq!((red.stage, red.class), (Stage::MainSequence, StarClass::M));
    assert!(red.water_au[1] < 0.1);
    assert_eq!(star(2.1, 0.4).class, StarClass::A);
}

#[test]
fn scaling_keeps_what_a_player_feels() {
    let made = sol().make().unwrap();
    let mut earlier = 0.;
    for b in &made.bodies {
        let p = made.placed(b);
        assert!((p.mu_m3_s2 / p.radius_m.powi(2) / b.gravity_m_s2 - 1.).abs() < 1e-12);
        if b.parent == Some(500) {
            assert!(
                p.distance_m > earlier && p.distance_m > 1.5 * 9.1e6,
                "{}",
                b.name
            );
            earlier = p.distance_m;
        }
    }
    let earth = body(&made, "Earth");
    let small = made.placed(earth);
    assert!((small.radius_m - 1e6).abs() < 1.);
    // The spin takes the same share off the weight at the equator.
    let share = |r: f64, s: f64| r / (s * s);
    let a = share(earth.radius_m, earth.spin_s);
    assert!((share(small.radius_m, small.spin_s) / a - 1.).abs() < 1e-12);

    let mut set = sol();
    set.scale = Scale::TRUE;
    let made = set.make().unwrap();
    let year = made.placed(body(&made, "Earth")).orbit_s / 86_400.;
    let month = made.placed(body(&made, "Moon")).orbit_s / 86_400.;
    assert!(
        (year - 365.25).abs() < 0.1 && (month - 27.45).abs() < 0.1,
        "{year} {month}"
    );
}

#[test]
fn every_seed_makes_a_system_that_ships_can_fly_in() {
    let mut climates = std::collections::BTreeSet::new();
    for seed in 0..250 {
        let home = seed % 2 == 0;
        let set = Settings::generate("X", seed, Wish { home }).unwrap();
        let made = set.make().unwrap();
        climates.extend(made.bodies.iter().map(|b| b.climate));
        if home {
            assert!(
                made.bodies.iter().any(|b| b.life && b.sea > 0.3),
                "seed {seed}"
            );
        }
        for b in &made.bodies {
            assert!(b.exceptions.is_empty());
            if let (Some(air), true) = (&b.air, b.kind.has_ground()) {
                assert!(air.pressure_pa <= b.limits.air_max_pa);
                assert!(air.density_kg_m3 <= 100.);
            }
            assert!(
                b.mean_k.is_finite()
                    && (b.pole_k <= b.equator_k || b.seasons.tilt_deg.to_radians().sin() > 0.75)
                    && b.swing_k >= 0.
            );
            assert!((0. ..=1.).contains(&b.sea) && (0. ..=1.).contains(&b.ice));
            assert!(b.place.zone != Zone::Hot || b.liquid != Some(Liquid::Water));
        }
        for f in made.fields() {
            assert!(f.inner_m < f.outer_m);
        }
        let system = System::new(made.definition(0, YEAR_US).unwrap()).unwrap();
        system.frame(made.bodies[0].id, YEAR_US / 2).unwrap();

        // The file holds all of it, and the same seed writes the same file.
        let text = serde_json::to_vec(&set).unwrap();
        assert_eq!(Settings::read(&text).unwrap().make().unwrap(), made);
        assert_eq!(Settings::generate("X", seed, Wish { home }).unwrap(), set);
    }
    assert_eq!(climates.len(), 10, "{climates:?}");
}

#[test]
fn an_edit_stays_where_it_is() {
    let set = Settings::generate("X", 7, Wish { home: true }).unwrap();
    let mut other = set.clone();
    other.planets[1].mass_earth *= 1.1;
    let (a, b) = (set.make().unwrap(), other.make().unwrap());
    let changed = a.bodies.iter().zip(&b.bodies).filter(|(a, b)| a != b);
    assert!(changed.into_iter().all(|(a, _)| a.id / 100 == 2));
}

#[test]
fn tilt_and_orbit_make_the_seasons() {
    let made = sol().make().unwrap();
    let earth = body(&made, "Earth").seasons;
    // North pole at midsummer, equator over the year (Hartmann, 2016).
    assert!((earth.light(90., 0.) * 340. - 524.).abs() < 12.);
    assert_eq!(earth.light(80., 0.5), 0.);
    assert!((earth.yearly(0.) * 340. - 417.).abs() < 6.);
    assert!((earth.yearly(90.) * 340. - 173.).abs() < 6.);
    // The whole ground gets the mean.
    let all: f64 = (0..90)
        .map(|i| (f64::from(i) + 0.5) / 45. - 1.)
        .map(|z| earth.yearly(z.asin().to_degrees()))
        .sum();
    assert!((all / 90. - 1.).abs() < 0.01, "{}", all / 90.);
    // Mars is near the Sun in the south's summer, which is hotter and shorter.
    let mars = body(&made, "Mars").seasons;
    let south = mars.light(-60., 0.5) / mars.light(60., 0.);
    assert!((1.3..1.5).contains(&south), "{south}");
    // Titan has the seasons of Saturn. The Moon follows the orbit of the Earth.
    let titan = body(&made, "Titan").seasons;
    assert!(titan.tilt_deg > 25. && titan.year_s > 29. * 365. * 86_400.);
    assert!(body(&made, "Moon").seasons.tilt_deg < 1.);
    // On its side, the poles of Uranus get more than the equator.
    let uranus = body(&made, "Uranus");
    assert!(uranus.seasons.yearly(90.) > uranus.seasons.yearly(0.));
    assert!(uranus.pole_k > uranus.equator_k);
    let moon = body(&made, "Moon");
    assert!(moon.pole_k < 0.75 * moon.equator_k);
}

#[test]
fn ice_at_the_poles_follows_from_star_distance_and_tilt() {
    let made = |change: &dyn Fn(&mut BodySettings)| {
        let mut settings = sol();
        let earth = settings.planets.iter_mut().find(|p| p.name == "Earth");
        change(earth.unwrap());
        body(&settings.make().unwrap(), "Earth").clone()
    };
    let earth = made(&|_| {});
    assert!(
        (298. ..302.).contains(&earth.equator_k),
        "{}",
        earth.equator_k
    );
    assert!((254. ..260.).contains(&earth.pole_k), "{}", earth.pole_k);
    // About a tenth of the Earth is under ice, and the sea is open to 65 degrees.
    assert!((0.03..0.15).contains(&earth.ice), "{}", earth.ice);
    let ends = [earth.equator_k, earth.pole_k];
    let pack = |degrees: f64| {
        let [yearly_k, _] = earth.seasons.warmth(ends, degrees.to_radians().sin());
        polar::pack(yearly_k).share
    };
    assert!(pack(60.) == 0. && pack(74.) > 0.2 && pack(86.) > 0.9);

    // Further from the star the ice comes down, nearer it goes.
    let far = made(&|b| b.orbit.distance_km *= 1.04);
    let near = made(&|b| b.orbit.distance_km *= 0.97);
    assert!(far.ice > 1.5 * earth.ice, "{} {}", far.ice, earth.ice);
    assert!(near.ice < 0.7 * earth.ice, "{} {}", near.ice, earth.ice);
    // An upright planet has colder poles, one on its side the warmer ones.
    let upright = made(&|b| b.tilt_deg = Some(0.));
    assert!(upright.pole_k < earth.pole_k - 3. && upright.ice > earth.ice);
    let lying = made(&|b| b.tilt_deg = Some(85.));
    assert!(lying.pole_k > lying.equator_k + 5.);
}

/// What our own system has must also come out of a seed, or it hangs on values
/// that somebody wrote into its file.
#[test]
fn seeds_reach_the_strange_worlds_of_our_own_system() {
    let (mut plutos, mut tritons, mut charons, mut seas) = (0, 0, 0, 0);
    for seed in 0..150 {
        let set = Settings::generate("X", seed, Wish::default()).unwrap();
        let moons = set.planets.iter().flat_map(|p| &p.moons);
        tritons += moons.filter(|m| m.orbit.inclination_deg > 90.).count();
        let made = set.make().unwrap();
        for b in &made.bodies {
            let parent = made.bodies.iter().find(|p| Some(p.id) == b.parent);
            let frozen = b.kind == Kind::Ice && b.climate == Climate::Thin && b.mean_k < 65.;
            plutos += usize::from(frozen);
            charons += usize::from(
                parent.is_some_and(|p| p.kind == Kind::Ice && b.radius_m > 0.3 * p.radius_m),
            );
            seas += usize::from(b.kind == Kind::Ocean);
        }
    }
    let all = [plutos, tritons, charons, seas];
    assert!(all.iter().all(|n| *n > 10), "{all:?}");
}
