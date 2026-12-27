//! Craters, volcanoes, glaciers and dunes in the same ground. Each has its own
//! tests. These ask what happens where they meet.
use gravity_environment::{
    column::{Column, Layer},
    planet::{
        Biome, Climate, Cold, Definition, Dunes, Glaciers, Ice, Magma, Memo, Nature, Planet, Sand,
        Scarps, Shape, Systems, VERSION, Volcanoes,
    },
};
use gravity_spatial::Vec3;

struct World {
    nature: Nature,
    magma: Magma,
    sand: Sand,
    /// Mean at the plains of the equator.
    warm_k: f64,
    lapse_k_per_km: f64,
    relief_m: f64,
    range_m: f64,
    sea: f64,
}
/// Water, volcanoes like those above a sinking plate, and valley glaciers.
const EARTH: World = World {
    nature: Nature {
        radius_m: 6.371e6,
        gravity_m_s2: 9.81,
        air_kg_m3: 1.22,
        liquid: 0.7,
        age: 0.35,
    },
    magma: Magma {
        viscosity_pa_s: 2e4,
        supply: 0.45,
    },
    sand: Sand {
        gravity_m_s2: 9.81,
        air_kg_m3: 1.22,
        grain_m: 0.18e-3,
        grain_kg_m3: 2650.,
        wind_m_s: 14.,
        stirred_m: 1000.,
        amount: 0.7,
        turning: 0.3,
    },
    warm_k: 276.,
    lapse_k_per_km: 6.5,
    relief_m: 9000.,
    range_m: 14_000.,
    sea: 0.,
};
/// Dry, with craters of every size and dunes of a kilometre.
const MARS: World = World {
    nature: Nature {
        radius_m: 3.39e6,
        gravity_m_s2: 3.72,
        air_kg_m3: 0.02,
        liquid: 0.,
        age: 0.8,
    },
    magma: Magma {
        viscosity_pa_s: 50.,
        supply: 0.25,
    },
    sand: Sand {
        gravity_m_s2: 3.72,
        air_kg_m3: 0.02,
        grain_m: 0.1e-3,
        grain_kg_m3: 3000.,
        wind_m_s: 40.,
        stirred_m: 3000.,
        amount: 0.7,
        turning: 0.3,
    },
    warm_k: 268.,
    lapse_k_per_km: 2.5,
    relief_m: 26_000.,
    range_m: 20_000.,
    sea: 0.,
};
/// A moon where all of it is crowded together and stands steep.
const MOON: World = World {
    nature: Nature {
        radius_m: 2.5e5,
        gravity_m_s2: 1.3,
        air_kg_m3: 0.4,
        liquid: 0.2,
        age: 0.5,
    },
    magma: Magma {
        viscosity_pa_s: 1e3,
        supply: 0.6,
    },
    sand: Sand {
        gravity_m_s2: 1.3,
        air_kg_m3: 0.4,
        grain_m: 0.18e-3,
        grain_kg_m3: 1500.,
        wind_m_s: 8.,
        stirred_m: 1000.,
        amount: 0.7,
        turning: 0.3,
    },
    warm_k: 272.,
    lapse_k_per_km: 2.5,
    relief_m: 6000.,
    range_m: 9000.,
    sea: 0.,
};

/// The wet world with a sea. Its coast runs through mountains.
const COAST: World = World { sea: 0.4, ..EARTH };
/// No air, so no sand and no plants, but ice, craters and volcanoes.
const BARE: World = World {
    nature: Nature {
        radius_m: 1.2e6,
        gravity_m_s2: 0.62,
        air_kg_m3: 0.,
        liquid: 0.,
        age: 0.6,
    },
    ..MOON
};

impl World {
    fn shape(&self) -> Shape {
        let cold = Cold {
            ice: Ice::WATER,
            gravity_m_s2: self.nature.gravity_m_s2,
            equator_k: self.warm_k,
            pole_k: self.warm_k - 24.,
            lapse_k_per_km: self.lapse_k_per_km,
            snow_m: 0.5,
            colder_k: 11.,
        };
        Shape {
            volcanoes: Volcanoes::of(self.nature, self.magma).unwrap(),
            glaciers: Glaciers::of(cold, self.relief_m).unwrap(),
            dunes: Dunes::of(self.sand, self.nature.radius_m).filter(|_| self.airy()),
            ..Shape::of(self.nature).unwrap()
        }
    }
    fn airy(&self) -> bool {
        self.nature.air_kg_m3 > 0.
    }
    fn build(&self, seed: u32, shape: Shape) -> Planet {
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
            radius_m: self.nature.radius_m,
            spin_rad_s: 0.,
            relief_m: self.relief_m,
            range_m: self.range_m,
            sea_fraction: self.sea,
            seed,
            climate: Climate {
                seed: 5,
                equator_k: 296.,
                pole_k: 290.,
                lapse_k_per_km: 0.,
                humidity: 0.2,
                wind_east_m_s: 6.,
                wind_north_m_s: 3.,
                gust_m_s: 5.,
                cell_m: 4500.,
                mixing_height_m: 9000.,
            },
            air: Column {
                layers: if self.airy() {
                    vec![knot(0., 1.2), knot(60_000., 0.001), knot(100_000., 0.)]
                } else {
                    vec![]
                },
            },
            grades: vec![],
            landform: Some(shape),
            weather: None,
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
}

/// The place where volcanoes raise the ground the most.
fn volcano(with: &Planet, without: &Planet) -> Vec3 {
    let (mut a, mut b) = (Memo::default(), Memo::default());
    let mut best = (f64::MIN, Vec3::x());
    for i in 0..3000 {
        let z = 1. - 2. * (f64::from(i) + 0.5) / 3000.;
        let r = (1. - z * z).sqrt();
        let (s, c) = (2.399_963_229_728_653 * f64::from(i)).sin_cos();
        let at = Vec3::new(r * c, r * s, z);
        let rise = with.view(at, 3000., &mut a).unwrap().height_m
            - without.view(at, 3000., &mut b).unwrap().height_m;
        if rise > best.0 {
            best = (rise, at);
        }
    }
    assert!(best.0 > 100., "no volcano");
    best.1
}

/// Closes in on the greater half of a rise between two places. Only a step
/// keeps its height down to a millimetre. A rise below `least` is let go.
fn rise(at: &mut impl FnMut(f64) -> f64, a: (f64, f64), b: (f64, f64), least: f64) -> f64 {
    let (mut a, mut b) = (a, b);
    while (a.1 - b.1).abs() > least && b.0 - a.0 > 1e-3 {
        let x = 0.5 * (a.0 + b.0);
        let m = (x, at(x));
        if (m.1 - a.1).abs() > (m.1 - b.1).abs() {
            b = m;
        } else {
            a = m;
        }
    }
    (a.1 - b.1).abs()
}

/// Walks lines around a volcano on a world that has every landform.
fn walk(world: &World, seeds: [u32; 2]) {
    let shape = world.shape();
    assert!(shape.volcanoes.is_some() && shape.glaciers.is_some());
    assert!(shape.dunes.is_some() == world.airy() && shape.impacts.is_some());
    let radius_m = world.nature.radius_m;
    let (mut ice, mut sand, mut sea) = (0, 0, 0);
    let mut slopes = vec![];
    for seed in seeds {
        let p = world.build(seed, shape);
        let calm = Shape {
            volcanoes: None,
            ..shape
        };
        let up = volcano(&p, &world.build(seed, calm));
        let east = up.cross(&Vec3::new(0.1, 0.2, 1.)).normalize();
        let north = up.cross(&east);
        let mut memo = Memo::default();
        for row in 0..6 {
            let y = (0.9 * f64::from(row) - 2.5) * world.range_m;
            let mut at = |x: f64| {
                let place = (up * radius_m + east * x + north * y).normalize();
                let s = p.view(place, 8., &mut memo).unwrap();
                assert!((s.cover.layers().iter().sum::<f64>() - 1.).abs() < 1e-12);
                ice += i32::from(s.biome == Biome::Glacier);
                sand += i32::from(s.cover.desert > 0.8);
                sea += i32::from(s.biome == Biome::Ocean);
                s.height_m
            };
            let step = (8. * world.range_m).min(0.5 * radius_m) / 1500.;
            let start = -750. * step;
            let mut last = (start, at(start));
            for i in 1..=1500 {
                let x = start + f64::from(i) * step;
                let next = (x, at(x));
                if i % 3 == 0 {
                    slopes.push((at(x + 1.) - next.1).abs());
                }
                let gap = rise(&mut at, last, next, 0.1);
                assert!(gap <= 0.1, "seed {seed}: {gap} m near {x} {y}");
                last = next;
            }
        }
    }
    assert!(ice > 500 && (sand > 100 || !world.airy()), "{ice} {sand}");
    assert!(sea > 500 || world.sea == 0., "{sea}");
    slopes.sort_by(f64::total_cmp);
    let part = |k: usize| slopes[(slopes.len() - 1) * k / 1000];
    // Walls of rock stand up to 3 or so. The edge of the ice on a steep wall is
    // steeper in a few places.
    let steep = [990, 999, 1000].map(part);
    assert!(
        steep[0] < 2.5 && steep[1] < 5. && steep[2] < 18.,
        "{steep:?}"
    );
}

#[test]
fn landforms_meet_without_steps_on_a_wet_world() {
    walk(&EARTH, [15_838, 23_757]);
}
#[test]
fn landforms_meet_without_steps_on_a_dry_world() {
    walk(&MARS, [7919, 31_676]);
}
#[test]
fn landforms_meet_without_steps_on_a_small_moon() {
    walk(&MOON, [7919, 15_838]);
}

#[test]
fn landforms_meet_without_steps_on_a_coast() {
    walk(&COAST, [15_838, 7919]);
}
#[test]
fn landforms_meet_without_steps_on_a_world_without_air() {
    walk(&BARE, [7919, 15_838]);
}

/// Sand once stood in walls of up to 190 m here. Large dunes lean on the slope
/// of the land, and that had an edge where a crater's floor met its wall and
/// along the top of a cliff.
#[test]
fn dunes_have_no_walls_at_crater_floors_and_cliffs() {
    let low = World {
        relief_m: 4000.,
        ..MARS
    };
    let cliffs = Scarps {
        height_m: 300.,
        spacing_m: 12_000.,
    };
    for (seed, line, x, scarps) in [
        (71_271, 10, 3879., None),
        (71_271, 10, 24_079., None),
        (23_757, 3, 14_894., Some(cliffs)),
        (7919, 5, 3424., Some(cliffs)),
    ] {
        let shape = Shape {
            ridged: true,
            volcanoes: None,
            glaciers: None,
            scarps,
            ..low.shape()
        };
        assert!(shape.dunes.is_some() && shape.impacts.is_some());
        let p = low.build(seed, shape);
        let i = f64::from(line * 37 + 11);
        let (z, a) = (1. - 2. * (i + 0.5) / 997., 2.399_963_229_728_653 * i);
        let r = (1. - z * z).sqrt();
        let up = Vec3::new(r * a.cos(), r * a.sin(), z);
        let east = up.cross(&Vec3::new(0.1, 0.2, 1.)).normalize();
        let mut memo = Memo::default();
        let mut at = |x: f64| {
            let t = x / low.nature.radius_m;
            let place = up * t.cos() + east * t.sin();
            p.view(place, 8., &mut memo).unwrap().height_m
        };
        let mut last = (x - 1000., at(x - 1000.));
        for i in 1..=400 {
            let there = x - 1000. + 5. * f64::from(i);
            let next = (there, at(there));
            let gap = rise(&mut at, last, next, 0.1);
            assert!(gap <= 0.4, "seed {seed}: {gap} m near {there}");
            last = next;
        }
    }
}

/// Places all over a world.
fn places() -> impl Iterator<Item = Vec3> {
    (0..4000).map(|i| {
        let q = 2.399_963_229_728_653 * f64::from(i);
        let z = 1. - (2. * f64::from(i) + 1.) / 4000.;
        let r = (1. - z * z).sqrt();
        Vec3::new(r * q.cos(), r * q.sin(), z)
    })
}

#[test]
fn ice_and_sand_end_at_the_sea_and_sand_at_the_woods() {
    let shape = COAST.shape();
    let with = COAST.build(7919, shape);
    let without = COAST.build(
        7919,
        Shape {
            glaciers: None,
            dunes: None,
            ..shape
        },
    );
    let (mut a, mut b) = (Memo::default(), Memo::default());
    let (mut sea, mut sand, mut wet) = (0, 0, 0);
    for up in places() {
        let s = with.view(up, 8., &mut a).unwrap();
        let plain = without.view(up, 8., &mut b).unwrap();
        sand += i32::from(s.biome == Biome::Dune && s.cover.desert > plain.cover.desert + 0.3);
        if s.height_m == 0. && plain.height_m == 0. {
            sea += 1;
            // Snow and stone. The plants may differ, as valley beds are wetter.
            for (a, b) in s.cover.layers().iter().zip(plain.cover.layers()).skip(6) {
                assert!((a - b).abs() < 0.25, "{s:?} {plain:?}");
            }
            assert!(matches!(s.biome, Biome::Ocean | Biome::SeaIce));
        } else if s.height_m > 0. && s.moisture > 0.33 && s.cover.desert > 0.5 {
            // Too wet for a desert, so this is blown sand.
            wet += 1;
            assert_eq!(s.biome, Biome::Dune);
        }
    }
    // Where it rains enough, plants hold the soil down.
    assert!(sea > 500 && sand > 40 && wet < 6, "{sea} {sand} {wet}");
}

#[test]
fn ice_is_a_glacier_without_air_too() {
    let p = BARE.build(7919, BARE.shape());
    let mut memo = Memo::default();
    let mut ice = 0;
    for s in places().map(|up| p.view(up, 8., &mut memo).unwrap()) {
        // Nothing else is white there.
        let white = s.cover.snow > 0.5;
        assert!(!white || s.biome == Biome::Glacier, "{s:?}");
        ice += i32::from(white);
    }
    assert!(ice > 100, "{ice}");
}

#[test]
fn a_place_with_every_landform_has_the_same_bits_in_any_order() {
    let mut digest = 0xcbf2_9ce4_8422_2325_u64;
    for world in [EARTH, MARS, MOON] {
        let p = world.build(15_838, world.shape());
        let at = |i: i32| {
            let t = 97.3 * f64::from(i);
            Vec3::new(world.nature.radius_m, t, 0.37 * t).normalize()
        };
        let mut memo = Memo::default();
        let there: Vec<_> = (0..1500)
            .map(|i| p.view(at(i), 8., &mut memo).unwrap())
            .collect();
        let mut memo = Memo::default();
        for i in (0..1500).rev() {
            let s = p.view(at(i), 8., &mut memo).unwrap();
            assert_eq!(s, there[i as usize]);
            digest = (digest ^ s.height_m.to_bits()).wrapping_mul(0x0100_0000_01b3);
        }
    }
    // The same on every machine. A change here moves every stored world that
    // has these landforms.
    assert_eq!(digest, 5_969_078_600_837_610_986);
}

/// A planet remembers land between questions about its weather. Neither that
/// nor the number of askers may show in an answer.
#[test]
fn weather_is_the_same_for_a_new_planet_and_for_many_askers() {
    let mut stormy = MOON.build(7919, MOON.shape()).definition().clone();
    stormy.weather = Some(Systems::temperate(40_000.));
    let ask = |p: &Planet, i: u32| {
        // Places in pairs 40 m apart, so that some land is asked for twice.
        let q = 2.4 * f64::from(i / 2) + 40. / MOON.nature.radius_m * f64::from(i % 2);
        let up = Vec3::new(0.8 * q.cos(), 0.8 * q.sin(), 0.6);
        let ground = p.surface(up).unwrap();
        let at = up * (MOON.nature.radius_m + ground.height_m + 30.);
        let t = 5_000_000_000 + i64::from(i) * 250_000;
        let wet = i
            .is_multiple_of(8)
            .then(|| p.ground_weather(up, t, 300.).unwrap());
        // Debug text has every digit of a number.
        format!("{ground:?} {:?} {wet:?}", p.observe(at, t).unwrap())
    };
    let fresh: Vec<String> = (0..40)
        .map(|i| ask(&stormy.clone().build().unwrap(), i))
        .collect();
    let shared = stormy.build().unwrap();
    std::thread::scope(|threads| {
        for first in 0..8 {
            let (shared, fresh, ask) = (&shared, &fresh, &ask);
            threads.spawn(move || {
                for i in 0..40 {
                    let i = (first * 5 + i * (2 * first + 1)) % 40;
                    assert_eq!(ask(shared, i), fresh[i as usize], "question {i}");
                }
            });
        }
    });
}

#[test]
fn a_shape_stored_before_a_landform_existed_still_loads() {
    let shape = Shape::of(EARTH.nature).unwrap();
    let text = serde_json::to_string(&shape).unwrap();
    let mut old = text.clone();
    for name in ["volcanoes", "glaciers", "dunes"] {
        old = old.replace(&format!(",\"{name}\":null"), "");
        assert!(!old.contains(name), "{old}");
    }
    let back: Shape = serde_json::from_str(&old).unwrap();
    assert_eq!(serde_json::to_string(&back).unwrap(), text);
    let all = serde_json::to_string(&EARTH.shape()).unwrap();
    let back: Shape = serde_json::from_str(&all).unwrap();
    assert!(back.volcanoes.is_some() && back.glaciers.is_some() && back.dunes.is_some());
}
