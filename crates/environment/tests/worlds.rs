//! One engine, very different worlds. Only the definition changes.
use gravity_environment::{
    Air,
    column::{Column, Layer},
    medium::{Gas, Medium, Substance},
    planet::{Climate, Definition, Kind, Placed, Planet, Systems, VERSION, Weather},
    skin::{Flow, Frost, Patch},
};
use gravity_spatial::Vec3;
use std::collections::BTreeMap;

struct World {
    radius_m: f64,
    gravity_m_s2: f64,
    temperature_k: f64,
    pressure_pa: f64,
    /// J/(kg K).
    gas_constant: f64,
    gas: Gas,
    condensate: Option<Substance>,
    humidity: f64,
    wind_m_s: f64,
}

const MARS: World = World {
    radius_m: 3_389_500.,
    gravity_m_s2: 3.71,
    temperature_k: 215.,
    pressure_pa: 700.,
    gas_constant: 188.9,
    gas: Gas::CARBON_DIOXIDE,
    condensate: Some(Substance::WATER),
    humidity: 0.05,
    wind_m_s: 8.,
};
const TITAN: World = World {
    radius_m: 2_575_000.,
    gravity_m_s2: 1.352,
    temperature_k: 94.,
    pressure_pa: 146_700.,
    gas_constant: 296.8,
    gas: Gas::NITROGEN,
    condensate: Some(Substance::METHANE),
    humidity: 0.6,
    wind_m_s: 1.,
};
/// Not a real planet: crushing, hot and stormy, with nothing to rain.
const FURNACE: World = World {
    radius_m: 8_000_000.,
    gravity_m_s2: 14.,
    temperature_k: 700.,
    pressure_pa: 9e6,
    gas_constant: 188.9,
    gas: Gas::CARBON_DIOXIDE,
    condensate: None,
    humidity: 0.9,
    wind_m_s: 100.,
};

impl World {
    /// Still air in balance at one temperature, up to ten scale heights.
    fn air(&self) -> Column {
        let scale = self.gas_constant * self.temperature_k / self.gravity_m_s2;
        let ground = self.pressure_pa / (self.gas_constant * self.temperature_k);
        let layers = (0..=10).map(|i| Layer {
            height_m: f64::from(i) * scale,
            density_kg_m3: if i == 10 {
                0.
            } else {
                ground * (-f64::from(i)).exp()
            },
            temperature_k: self.temperature_k,
            sound_m_s: (self.gas.heat_ratio * self.gas_constant * self.temperature_k).sqrt(),
            wind_m_s: Vec3::zeros(),
        });
        Column {
            layers: layers.collect(),
        }
    }

    /// With one storm at its height over the place at +X.
    fn definition(&self, kind: Kind) -> Definition {
        let air = self.air();
        let medium = Medium::new(self.gas, self.condensate, self.gravity_m_s2, &air.layers[0]);
        Definition {
            version: VERSION,
            seed: 5,
            radius_m: self.radius_m,
            spin_rad_s: 1e-5,
            relief_m: 2000.,
            range_m: 20_000.,
            sea_fraction: 0.,
            climate: Climate {
                seed: 11,
                equator_k: self.temperature_k,
                pole_k: self.temperature_k * 0.97,
                lapse_k_per_km: 1.,
                humidity: self.humidity,
                wind_east_m_s: self.wind_m_s,
                wind_north_m_s: 0.,
                gust_m_s: 0.2 * self.wind_m_s,
                cell_m: 5000.,
                mixing_height_m: 12_000.,
            },
            air,
            grades: vec![],
            landform: None,
            roads: None,
            weather: Some(Systems {
                biomes: BTreeMap::new(),
                placed: vec![Placed {
                    kind,
                    severity: 1.,
                    direction: [1., 0., 0.],
                    radius_m: 20_000.,
                    drift_m_s: [0.; 2],
                    from_us: 0,
                    until_us: 7_200_000_000,
                }],
                ..Systems::temperate(40_000.)
            }),
            medium: Some(medium),
            globe: None,
            places: vec![],
            seasons: None,
            veil: None,
            facing: None,
        }
    }

    fn planet(&self, kind: Kind) -> Planet {
        self.definition(kind).build().unwrap()
    }
}

/// Halfway through the storm, 200 m above the ground and 4 km off its centre.
const MIDDLE: i64 = 3_600_000_000;
fn storm(planet: &Planet) -> (Air, Weather, Vec3) {
    let d = planet.definition();
    let (s, c) = (4000. / d.radius_m).sin_cos();
    let ground = Vec3::new(c, s, 0.);
    let (s, c) = (d.spin_rad_s * MIDDLE as f64 * 1e-6).sin_cos();
    let up = Vec3::new(c * ground.x - s * ground.y, s * ground.x + c * ground.y, 0.);
    let height = planet.surface(ground).unwrap().height_m + 200.;
    let (air, weather) = planet.observe(up * (d.radius_m + height), MIDDLE).unwrap();
    (air, weather, ground)
}

fn roof() -> Patch {
    Patch {
        offset_m: Vec3::zeros(),
        normal: Vec3::y(),
        area_m2: 4.,
        radius_m: 2.,
        rating_pa: 50_000.,
    }
}
/// A cold ship that stands in this weather for some minutes.
fn stand(planet: &Planet, air: &Air, w: &Weather, minutes: usize) -> Frost {
    let flow = Flow::new(air, Vec3::x() * 0.5, Vec3::y())
        .in_medium(planet.definition().medium())
        .in_weather(w, Vec3::zeros());
    let mut frost = Frost::default();
    for _ in 0..minutes * 6 {
        frost = frost
            .advance(&roof(), &flow, Vec3::zeros(), air.temperature_k, 10.)
            .unwrap()
            .0;
    }
    frost
}

#[test]
fn a_world_without_air_has_no_weather_at_all() {
    for kind in [
        Kind::Rain,
        Kind::Snow,
        Kind::Dust,
        Kind::Gale,
        Kind::Thunder,
    ] {
        let mut d = MARS.definition(kind);
        d.air = Column::default();
        let planet = d.build().unwrap();
        let (air, w, ground) = storm(&planet);
        assert_eq!(air.density_kg_m3, 0.);
        assert_eq!((w.wind_m_s, w.steady_m_s), ([0.; 3], [0.; 3]));
        for v in [
            w.cloud,
            w.precipitation,
            w.rain_mm_h,
            w.snow_mm_h,
            w.dust_kg_m3,
            w.water_kg_m3,
            w.snow_kg_m3,
            w.turbulence_m_s,
            w.severity,
            w.humidity,
        ] {
            assert_eq!(v, 0., "{kind:?}");
        }
        let left = planet.ground_weather(ground, MIDDLE, 1000.).unwrap();
        assert_eq!((left.wet, left.water_mm, left.snow_m), (0., 0., 0.));
        assert_eq!(stand(&planet, &air, &w, 5), Frost::default());
    }
}

#[test]
fn thin_cold_air_carries_dust_but_no_liquid() {
    let (air, w, _) = storm(&MARS.planet(Kind::Dust));
    println!(
        "Mars, dust: {:.4} kg/m3, sees {:.0} m",
        air.density_kg_m3, w.visibility_m
    );
    assert!(air.density_kg_m3 < 0.02);
    assert!(w.dust_kg_m3 > 1e-4 && w.visibility_m < 100.);
    assert!(w.wind_m_s[0].hypot(w.wind_m_s[2]) > 10.);
    let (_, w, _) = storm(&MARS.planet(Kind::Rain));
    assert_eq!(w.rain_mm_h, 0.);
}

#[test]
fn methane_rains_at_94_kelvin_and_wets_a_ship_without_ice() {
    let planet = TITAN.planet(Kind::Rain);
    let (air, w, ground) = storm(&planet);
    let medium = planet.definition().medium();
    let frost = stand(&planet, &air, &w, 10);
    let left = planet.ground_weather(ground, MIDDLE, 0.).unwrap();
    println!(
        "Titan: {:.1} K, {:.2} kg/m3, rain {:.1} mm/h at {:.2} m/s, snow {:.3} mm/h, sees {:.0} m, {frost:?}, {left:?}",
        air.temperature_k,
        air.density_kg_m3,
        w.rain_mm_h,
        medium.rain_m_s,
        w.snow_mm_h,
        w.visibility_m
    );
    assert!((88. ..96.).contains(&air.temperature_k));
    assert!(w.rain_mm_h > 5. && w.snow_mm_h < 0.05 * w.rain_mm_h);
    // The largest drops fall at 1.6 m/s there and at 9.2 m/s on Earth (Lorenz,
    // 1993). Earth's rain falls at 6 m/s here.
    assert!((medium.rain_m_s / 6. / (1.6 / 9.2) - 1.).abs() < 0.15);
    assert!(frost.wet > 0.3 && frost.ice_m < 1e-5, "{frost:?}");
    assert!(left.wet > 0.3 && left.snow_m < 1e-3, "{left:?}");

    // The same storm and air, but with water in it, brings no liquid.
    let water = World {
        condensate: Some(Substance::WATER),
        ..TITAN
    };
    let (_, w, _) = storm(&water.planet(Kind::Rain));
    assert!(w.rain_mm_h < 1e-6, "{}", w.rain_mm_h);
}

#[test]
fn a_warm_ship_boils_methane_off_and_a_colder_one_ices_up() {
    let planet = TITAN.planet(Kind::Rain);
    let (air, w, _) = storm(&planet);
    let flow = Flow::new(&air, Vec3::x() * 0.5, Vec3::y())
        .in_medium(planet.definition().medium())
        .in_weather(&w, Vec3::zeros());
    let after = |skin_k: f64| {
        let mut frost = Frost::default();
        for _ in 0..60 {
            frost = frost
                .advance(&roof(), &flow, Vec3::zeros(), skin_k, 10.)
                .unwrap()
                .0;
        }
        frost
    };
    let (warm, cold) = (after(200.), after(85.));
    println!("skin at 200 K: {warm:?}, at 85 K: {cold:?}");
    assert!(warm.wet < 0.01 && warm.ice_m == 0.);
    assert!(cold.ice_m > 1e-4 && cold.wet < 0.05);
    // Water does the same on Earth: a film stays at 350 K and is gone at 390 K.
    let film = |skin_k: f64| {
        let flow = Flow {
            density_kg_m3: 1.2,
            temperature_k: 295.,
            humidity: 0.9,
            up: Vec3::y(),
            ..Flow::default()
        };
        let wet = Frost {
            wet: 1.,
            ..Frost::default()
        };
        let next = wet.advance(&roof(), &flow, Vec3::zeros(), skin_k, 5.);
        next.unwrap().0.wet
    };
    assert!(film(350.) > 0.5 && film(390.) == 0.);
    // An unheated tile takes the temperature of the air, not that of Earth.
    let load = roof().load(&flow, Vec3::zeros());
    let around = planet.definition().medium().around_k;
    let tile = roof().surface_in(load.as_ref(), air.temperature_k, 5., around);
    assert!((tile - air.temperature_k).abs() < 5., "{tile}");
}

#[test]
fn a_dense_hot_world_storms_without_rain() {
    let planet = FURNACE.planet(Kind::Thunder);
    let (air, w, ground) = storm(&planet);
    println!(
        "Furnace: {:.0} kg/m3, {:.0} K, wind {:?}, severity {:.2}",
        air.density_kg_m3, air.temperature_k, w.wind_m_s, w.severity
    );
    assert!(air.density_kg_m3 > 50. && w.severity > 0.5);
    assert!(w.wind_m_s[0].hypot(w.wind_m_s[2]) > 50.);
    for v in [
        w.rain_mm_h,
        w.snow_mm_h,
        w.water_kg_m3,
        w.snow_kg_m3,
        w.cloud,
        w.humidity,
    ] {
        assert_eq!(v, 0.);
    }
    let left = planet.ground_weather(ground, MIDDLE, 1000.).unwrap();
    assert_eq!((left.wet, left.snow_m), (0., 0.));
}

#[test]
fn nothing_condenses_in_air_too_hot_or_too_thin_for_the_liquid() {
    let water = Some(Substance::WATER);
    let world = |temperature_k, pressure_pa, condensate| World {
        temperature_k,
        pressure_pa,
        condensate,
        humidity: 0.9,
        ..TITAN
    };
    // Each with and without its own storms.
    let both = |w: &World| {
        let mut d = w.definition(Kind::Rain);
        let stormy = d.clone().build().unwrap();
        d.weather = None;
        [stormy, d.build().unwrap()]
    };
    for w in [
        world(700., 1e5, water),
        world(735., 92e5, water),
        world(150., 1.47e5, Some(Substance::METHANE)),
        world(300., 1000., water),
        world(285., 500., water),
    ] {
        for planet in both(&w) {
            let (_, now, ground) = storm(&planet);
            for v in [
                now.rain_mm_h,
                now.snow_mm_h,
                now.precipitation,
                now.cloud,
                now.humidity,
                now.water_kg_m3,
                now.snow_kg_m3,
            ] {
                assert_eq!(v, 0., "{} K, {} Pa", w.temperature_k, w.pressure_pa);
            }
            let left = planet.ground_weather(ground, MIDDLE, 0.).unwrap();
            assert_eq!((left.water_mm, left.snow_m), (0., 0.));
        }
    }
    // Cooler or denser air of the same worlds still rains.
    for w in [
        world(300., 1e5, water),
        world(400., 92e5, water),
        world(94., 1.47e5, Some(Substance::METHANE)),
    ] {
        for planet in both(&w) {
            let now = storm(&planet).1;
            println!(
                "{} K, {} Pa: {:.1} mm/h",
                w.temperature_k, w.pressure_pa, now.rain_mm_h
            );
            assert!(now.rain_mm_h > 1. && now.cloud > 0.5);
        }
    }
}

#[test]
fn the_gas_sets_the_heat_of_entry() {
    let flow = |gas| {
        Flow {
            velocity_m_s: Vec3::x() * 5000.,
            density_kg_m3: 1e-4,
            temperature_k: 180.,
            mach: 20.,
            ..Flow::default()
        }
        .in_medium(Medium {
            gas,
            ..Medium::EARTH
        })
    };
    let heat = |gas| flow(gas).stagnation_w_m2();
    let hydrogen = Gas {
        heat_ratio: 1.4,
        heat_j_kg_k: 14_300.,
        entry_heating: 0.0395 / (2. * 101_325_f64.sqrt()),
    };
    // Table III of Sutton and Graves.
    for (gas, k) in [
        (Gas::AIR, 0.1113),
        (Gas::NITROGEN, 0.1112),
        (Gas::CARBON_DIOXIDE, 0.1210),
        (hydrogen, 0.0395),
    ] {
        let from_table = k / (2. * 101_325_f64.sqrt()) * 1e-2 * 5000_f64.powi(3);
        assert!((heat(gas) / from_table - 1.).abs() < 0.005);
        // The patch follows the same law, less what recovery loses.
        let nose = Patch {
            normal: Vec3::x(),
            radius_m: 1.,
            ..roof()
        };
        let load = nose.load(&flow(gas), Vec3::zeros()).unwrap();
        let ratio = load.heat_w(180.) / nose.area_m2 / heat(gas);
        assert!((ratio - 0.9).abs() < 0.01, "{ratio}");
    }
}

#[test]
fn earth_is_the_default_and_bad_media_are_refused() {
    let mut d = MARS.definition(Kind::Rain);
    d.medium = None;
    assert_eq!(d.medium(), Medium::EARTH);
    // Files from before there was a medium still load.
    let mut old = serde_json::to_value(&d).unwrap();
    assert!(old.as_object_mut().unwrap().remove("medium").is_some());
    let old: Definition = serde_json::from_value(old).unwrap();
    assert_eq!(old.medium, None);
    let mut flow = serde_json::to_value(Flow::default()).unwrap();
    assert!(flow.as_object_mut().unwrap().remove("medium").is_some());
    let flow: Flow = serde_json::from_value(flow).unwrap();
    assert_eq!(flow, Flow::default());
    let ground = Layer {
        height_m: 0.,
        density_kg_m3: 1.2,
        temperature_k: 288.,
        sound_m_s: 340.,
        wind_m_s: Vec3::zeros(),
    };
    let same = Medium::new(Gas::AIR, Some(Substance::WATER), 9.80665, &ground);
    assert!((same.rain_m_s - 6.).abs() < 1e-9 && (same.snow_m_s - 1.).abs() < 1e-9);
    assert!((same.around_k[0] - 230.).abs() < 1. && (same.around_k[1] - 280.).abs() < 1.);

    let good = TITAN.definition(Kind::Rain);
    let text = serde_json::to_string(&good).unwrap();
    let back: Definition = serde_json::from_str(&text).unwrap();
    assert_eq!(back.medium, good.medium);
    let spoil: [fn(&mut Medium); 5] = [
        |m| m.gas.heat_ratio = 1.,
        |m| m.gas.entry_heating = f64::NAN,
        |m| m.rain_m_s = 0.,
        |m| m.around_k[0] = 0.,
        |m| m.condensate.as_mut().unwrap().over_solid[1] = 10.,
    ];
    for f in spoil {
        let mut d = good.clone();
        f(d.medium.as_mut().unwrap());
        assert!(d.build().is_err());
    }
}
