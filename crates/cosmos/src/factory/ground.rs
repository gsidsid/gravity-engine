//! The world step for bodies without liquid and with little or no air: a
//! [`Body`] becomes the settings of real ground, air and weather.
//!
//! Only processes that could have worked there are switched on. All numbers go
//! into the definition, so a later rule never moves a stored world.
use super::{Body, Climate, Gas, Kind, Made, chance};
use gravity_environment::{
    column::{Column, Layer},
    medium::{self, Medium},
    planet::{self, Biome, Definition, Dunes, Impacts, Magma, Nature, Sand, Shape, Systems},
};
use gravity_spatial::Vec3;
use rand::Rng;

const GAS_J_MOL_K: f64 = 8.314_46;
/// Mean fall of temperature with height, as a share of that in rising dry air.
const LAPSE: f64 = 0.65;
/// Air with less pressure counts as none.
const LEAST_PA: f64 = 1.;
/// Relief for each metre of the deepest crater.
const ROOM: f64 = 6.;
/// Highest relief, as a share of the radius.
const MOST_RELIEF: f64 = 0.1;
/// Air at the ground of the Earth.
const EARTH_KG_M3: f64 = 1.22;

impl Made {
    /// The ground of an airless or thin-aired body at the size of the game.
    /// Other climates are refused for now.
    pub fn ground(&self, body: &Body) -> Result<Definition, String> {
        if !matches!(body.climate, Climate::Airless | Climate::Thin) {
            return Err(format!(
                "{}: no ground yet for a {:?} body, only for airless and thin ones",
                body.name, body.climate
            ));
        }
        self.land(body).map_err(|e| format!("{}: {e}", body.name))
    }

    fn land(&self, body: &Body) -> Result<Definition, String> {
        // Less than this lifts no dust and slows no ship.
        let air = body.air.as_ref().filter(|a| a.pressure_pa >= LEAST_PA);
        let at = self.placed(body);
        let (radius_m, small) = (at.radius_m, self.settings.scale.bodies);
        let g = body.gravity_m_s2;
        let mut dice = chance(self.settings.seed, body.id, "ground");
        let ground_kg_m3 = air.map_or(0., |a| a.density_kg_m3);
        let nature = Nature {
            radius_m,
            gravity_m_s2: g,
            air_kg_m3: ground_kg_m3,
            liquid: 0.,
            age: body.craters.clamp(0., 1.),
        };
        let first = Shape::of(nature)?;

        // Mountains stand as high as rock carries: 9 km on the Earth, and no
        // more than a share of a small body. Heights shrink as widths do. Any
        // taller, and the body no longer looks round from orbit.
        let land_m = (90_000. / g).min(0.008 * body.radius_m) * small;
        // Craters keep the look they have at true size: on the Moon the bowls
        // end and the flat floors begin at 19 km, here at 3 km.
        let impacts = first.impacts.map(|i| {
            let mut all = Impacts {
                share: (1.2 * nature.age).min(1.),
                largest_m: (0.2 * radius_m).max(i.smallest_m),
                simple_m: (i.simple_m * small).max(100.),
                ..i
            };
            // Weak gravity leaves deep bowls. The deepest must fit into the
            // relief with room to spare, or the ground is pressed flat.
            while ROOM * all.depth(all.largest_m) > MOST_RELIEF * radius_m
                && 0.95 * all.largest_m > all.smallest_m
            {
                all.largest_m *= 0.95;
            }
            all
        });
        let deepest = impacts.map_or(0., |i| i.depth(i.largest_m));
        let relief_m = land_m
            .max(ROOM * deepest)
            .clamp(50., MOST_RELIEF * radius_m);

        let magma = Magma {
            // Basalt, or water with ammonia, which is as stiff.
            viscosity_pa_s: if body.kind == Kind::Ice { 1e3 } else { 100. },
            // Below this the crust is too thick to break.
            supply: ((body.activity - 0.2) / 0.8).clamp(0., 1.),
        };
        let volcanoes = planet::Volcanoes::of(nature, magma)?.map(|v| {
            // Height and foot shrink alike, so a shield stays a shield.
            let k = (0.4 * land_m / v.height_m).min(1.);
            let largest_m = (v.largest_m * k).max(v.smallest_m);
            planet::Volcanoes {
                height_m: v.height_m * k,
                largest_m,
                cinder_m: v.cinder_m.min(largest_m),
                ..v
            }
        });

        // Thin air must blow harder to be felt. Dust storms on Mars reach 40 m/s.
        let strong_m_s = if ground_kg_m3 > 0. {
            (14. * (EARTH_KG_M3 / ground_kg_m3).powf(0.25)).min(60.)
        } else {
            0.
        };
        let scale_m = air.map_or(0., |a| a.scale_height_m);
        let dunes = Dunes::of(
            Sand {
                gravity_m_s2: g,
                air_kg_m3: ground_kg_m3,
                grain_m: 0.12e-3,
                grain_kg_m3: if body.kind == Kind::Ice { 950. } else { 2900. },
                wind_m_s: strong_m_s,
                // The ground stirs a fifth of a scale height of thin air by day.
                stirred_m: 0.2 * scale_m,
                amount: dice.gen_range(0.3..0.6),
                turning: dice.gen_range(0.1..0.7),
            },
            radius_m,
        );
        // Under thin air on a body that could keep water, rivers once ran.
        let ran = body.climate == Climate::Thin && body.limits.water && body.kind == Kind::Rock;
        let landform = Shape {
            // Billions of years without new chains leave no sharp crests.
            wear: 0.6,
            erosion: if ran { 0.3 } else { 0. },
            gully_m: 1800.,
            // Beds show in cliffs. On these gentle slopes, cut by small
            // gullies, they would draw a maze.
            strata_m: 0.,
            ridged: true,
            impacts,
            volcanoes,
            dunes,
            drained: true,
            ..first
        };

        let heading = dice.gen_range(0.0..std::f64::consts::TAU);
        let wind = strong_m_s / 3.;
        let weather = (ground_kg_m3 > 0.).then(|| {
            // Nothing but dust and wind.
            let mut all = Systems::temperate((0.1 * radius_m).clamp(1000., 40_000.));
            all.biomes.retain(|b, _| *b == Biome::Dune);
            all
        });
        let mut made = Definition {
            version: planet::VERSION,
            seed: dice.r#gen(),
            radius_m,
            spin_rad_s: std::f64::consts::TAU / at.spin_s,
            relief_m,
            // Without plates that push, no chains fold up: the land only
            // swells and sinks, and craters and volcanoes give it its shape.
            range_m: 0.35 * radius_m,
            sea_fraction: 0.,
            climate: planet::Climate {
                seed: dice.r#gen(),
                equator_k: body.equator_k,
                pole_k: body.pole_k,
                lapse_k_per_km: air.map_or(0., |a| LAPSE * a.lapse_k_per_km),
                // None of it falls, so nothing is wet or white.
                humidity: 0.,
                wind_east_m_s: wind * heading.cos(),
                wind_north_m_s: wind * heading.sin(),
                gust_m_s: wind,
                cell_m: 4500.,
                mixing_height_m: scale_m.clamp(1., 1e6),
            },
            air: Column::default(),
            grades: vec![],
            landform: Some(landform),
            roads: None,
            weather,
            medium: None,
            globe: None,
            places: vec![],
            seasons: None,
        };
        if let Some(air) = air {
            // Dry worlds have no sea level. What the body gives holds at the
            // mean height of its ground, so air and warmth reach below that.
            let level_m = mean_height(&made)?;
            let warmer = LAPSE * air.lapse_k_per_km * level_m * 1e-3;
            made.climate.equator_k += warmer;
            made.climate.pole_k += warmer;
            made.climate.mixing_height_m = (scale_m + level_m).clamp(1., 1e6);
            made.air = self.column(body, level_m);
            made.medium = Some(Medium::new(gas(air), None, g, &made.air.layers[0]));
        }
        made.build().map(|planet| planet.definition().clone())
    }

    /// Air in balance, from zero height up. `level_m` is the height at which the
    /// pressure and temperature of the body hold. It cools as it rises, down to three quarters of the
    /// temperature at the ground, and ends where flight feels nothing.
    pub fn column(&self, body: &Body, level_m: f64) -> Column {
        let Some(air) = &body.air else {
            return Column::default();
        };
        const STEPS: u32 = 16;
        let r = GAS_J_MOL_K / air.molar_kg;
        let step = air.top_m / f64::from(STEPS);
        let lapse = LAPSE * air.lapse_k_per_km * 1e-3;
        let level_k = air.pressure_pa / (r * air.density_kg_m3);
        let ground_k = level_k + lapse * level_m;
        let kelvin = |height: f64| (ground_k - lapse * height).max(0.75 * level_k);
        let below = body.gravity_m_s2 * level_m / (r * 0.5 * (level_k + ground_k));
        let mut pressure = air.pressure_pa * below.exp();
        let layers = (0..=STEPS).map(|i| {
            let height_m = f64::from(i) * step;
            let k = kelvin(height_m);
            if i > 0 {
                let mean = kelvin(height_m - 0.5 * step);
                pressure *= (-body.gravity_m_s2 * step / (r * mean)).exp();
            }
            Layer {
                height_m,
                density_kg_m3: if i == STEPS { 0. } else { pressure / (r * k) },
                temperature_k: k,
                sound_m_s: (air.heat_ratio * r * k).sqrt(),
                wind_m_s: Vec3::zeros(),
            }
        });
        Column {
            layers: layers.collect(),
        }
    }
}

/// Mean height of the ground over the whole body.
fn mean_height(ground: &Definition) -> Result<f64, String> {
    const PLACES: u32 = 400;
    let planet = ground.clone().build()?;
    // Only the large forms matter for a mean.
    let wide_m = 0.002 * ground.radius_m;
    let mut memo = planet::Memo::default();
    let mut sum = 0.;
    for i in 0..PLACES {
        let z = 1. - (2. * f64::from(i) + 1.) / f64::from(PLACES);
        let (s, c) = (f64::from(i) * 2.399_963).sin_cos();
        let r = (1. - z * z).sqrt();
        sum += planet
            .view(Vec3::new(r * c, r * s, z), wide_m, &mut memo)?
            .height_m;
    }
    Ok(sum / f64::from(PLACES))
}

/// The mixture as one gas. Heating by entry is that of its parts by mass, from
/// table III of Sutton and Graves (NASA TR R-376, 1971).
fn gas(air: &super::Air) -> medium::Gas {
    let heating: f64 = air
        .gases
        .iter()
        .map(|(gas, share)| {
            let k = match gas {
                Gas::Hydrogen => 0.0395,
                Gas::Helium => 0.0797,
                Gas::Argon => 0.1495,
                Gas::CarbonDioxide => 0.121,
                Gas::Ammonia => 0.0990,
                Gas::Methane => 0.0807,
                _ => 0.1112,
            };
            k * share * gas.nature().0 / air.molar_kg
        })
        .sum();
    medium::Gas {
        heat_ratio: air.heat_ratio,
        heat_j_kg_k: air.heat_ratio / (air.heat_ratio - 1.) * GAS_J_MOL_K / air.molar_kg,
        entry_heating: heating / (2. * 101_325_f64.sqrt()),
    }
}
