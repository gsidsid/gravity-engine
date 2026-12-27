//! The world step for bodies without liquid and with little or no air: a
//! [`Body`] becomes the settings of real ground, air and weather.
//!
//! Only processes that could have worked there are switched on. All numbers go
//! into the definition, so a later rule never moves a stored world.
use super::hue::{self, Marks};
use super::sky::{self, LAPSE};
use super::{Body, Climate, Gas, Kind, Liquid, Made, Spin, Stock, chance, planet::MOST_KG_M3};
use crate::interest::{Interest, survey};
use gravity_environment::{
    column::{Column, Layer},
    medium::{self, Medium},
    planet::{
        self, Basins, Biome, Brine, Definition, Dunes, Facing, Faults, History, Impacts, Lands,
        Lanes, Magma, Nature, Renewed, Sand, Shape, Stain, Systems,
    },
};
use gravity_spatial::Vec3;
use rand::Rng;

const GAS_J_MOL_K: f64 = 8.314_46;
/// Air with less pressure counts as none.
const LEAST_PA: f64 = 1.;
/// Relief for each metre of the deepest crater.
const ROOM: f64 = 6.;
/// Highest relief, as a share of the radius.
const MOST_RELIEF: f64 = 0.1;
/// Rock melts on the day side of a body with this mean.
const MELTS_K: f64 = 950.;
/// Air at the ground of the Earth.
const EARTH_KG_M3: f64 = 1.22;

/// What the plain ground of a rocky body is made of.
#[derive(Clone, Copy, Debug, PartialEq)]
pub(super) enum Crust {
    /// Grey dust from impacts, as on the Moon.
    Dust,
    Sulfur,
    /// Rusty land around white basins of dried seas.
    Salt,
    Basalt,
    Carbon,
    Molten,
}

impl Crust {
    fn iron(self) -> f64 {
        match self {
            Self::Salt => 0.75,
            Self::Sulfur => 0.3,
            Self::Basalt => 0.18,
            Self::Molten => 0.3,
            Self::Dust => 0.1,
            Self::Carbon => 0.,
        }
    }
}

impl Made {
    /// The shapes of the lands of a body with a sea.
    fn lands(&self, body: &Body) -> Option<Lands> {
        body.liquid?;
        let mut dice = chance(self.settings.seed, body.id, "lands");
        let plates = folded(body);
        // Plates gather their light rock into a few lands and grow arcs of
        // islands along their edges. Where nothing moves, only swells of the
        // crust rise from the sea, many and small.
        let few: f64 = dice.gen_range(0.9..2.6);
        let many: f64 = dice.gen_range(1.8..6.5);
        let kind: f64 = dice.gen_range(-1.0..1.);
        let chains = if body.kind == Kind::Ice {
            // Rain eats ice along its cracks, which leaves a maze of straits.
            -0.9 * kind.abs()
        } else {
            kind * (0.45 + 0.5 * plates * kind.max(0.))
        };
        // Most worlds keep more land on one side. Little liquid gathers where
        // it falls and stays, at the pole with the colder summer, as on Titan.
        let lean = if body.sea < 0.2 {
            let side = if dice.gen_bool(0.5) { 0.8 } else { -0.8 };
            lean(&mut dice, 0.3).map(|v| side * v)
        } else {
            [0; 3].map(|_| dice.gen_range(-0.45..0.45))
        };
        Some(Lands {
            many: many + (few - many) * plates,
            // Rivers and plates cut bays, a still crust has round shores.
            ragged: (0.4 + 0.4 * plates + dice.gen_range(-0.2..0.4)).clamp(0., 1.),
            chains,
            bent: (0.3 + 0.5 * plates + dice.gen_range(-0.2..0.3)).clamp(0., 1.),
            lean,
        })
    }

    /// The ground of a body at the size of the game, with its seas and its sky.
    pub fn ground(&self, body: &Body) -> Result<Definition, String> {
        if !body.kind.has_ground() {
            return Err(format!("{}: a giant has no ground", body.name));
        }
        self.land(body).map_err(|e| format!("{}: {e}", body.name))
    }

    /// Up to `each` places for every purpose, see [`crate::interest`].
    pub fn interests(&self, body: &Body, each: usize) -> Result<Vec<Interest>, String> {
        let planet = self.ground(body)?.build()?;
        survey(&planet, body.kind == Kind::Ice || cracked(body), each)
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
        // Ground too young for craters still has a history.
        let some = Impacts {
            share: 0.,
            largest_m: 0.2 * radius_m,
            smallest_m: 30.,
            simple_m: 15_000.,
            history: None,
        };
        let impacts = {
            let i = first.impacts.unwrap_or(some);
            let mut all = Impacts {
                // Larger ones keep small ones away, so ask for many.
                share: if first.impacts.is_some() {
                    (1.6 * nature.age).min(1.)
                } else {
                    0.
                },
                largest_m: (0.2 * radius_m).max(i.smallest_m),
                simple_m: if body.kind == Kind::Ice || cracked(body) {
                    // Ice slumps far sooner than rock: at 2.5 km on Ganymede and
                    // 6 km on Charon.
                    (2500. * (1.43 / g).powf(0.55) * small).max(100.)
                } else {
                    (i.simple_m * small).max(100.)
                },
                history: None,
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
        };
        let crust = self.crust(body);
        // Water and thin air rust the dust.
        let iron = match body.kind {
            Kind::Rock if ground_kg_m3 > 0. => 0.85,
            Kind::Rock if crust != Crust::Dust => crust.iron(),
            // The sunlight of the inner system bakes dark ice brown.
            Kind::Ice if body.mean_k > 90. => 0.3 * (1. - body.albedo),
            // A little of the tar lies everywhere.
            Kind::Ice if frosted(body) && !soft(body) => 0.3,
            Kind::Ice => 0.05,
            // Sulfur from many volcanoes: Io.
            Kind::Rock if hot(body) => 0.3,
            _ => 0.1,
        };
        // Where dust drives the ice off one side, it brightens the other.
        let bright = match crust {
            _ if self.dusted(body) => 0.6,
            Crust::Dust | Crust::Sulfur => pale(body),
            Crust::Salt => 0.42,
            Crust::Basalt => 0.12,
            Crust::Carbon => 0.07,
            Crust::Molten => 0.16,
        };
        let history = History {
            sea: body.liquid.zip(sky::sea(body)).map(|(liquid, hue)| Brine {
                hue,
                // Salt keeps it open a little longer.
                freezes_k: 0.992 * liquid.substance().melt_k,
                glows_k: if liquid == Liquid::Rock {
                    body.mean_k
                } else {
                    0.
                },
            }),
            lands: self.lands(body),
            flood: 0.,
            flood_m: 0.,
            // The lava of Mercury has little iron, and dust lies on that of
            // Mars.
            dark: match body.kind {
                _ if frosted(body) => -1.,
                _ if crust == Crust::Salt => -0.8,
                _ if ground_kg_m3 > 0. => 0.3,
                Kind::Iron => 0.3,
                // Flows of sulfur are no darker than what they cover.
                _ if crust == Crust::Sulfur => 0.25,
                // Lava plains on the Moon send back half as much light as the
                // highlands. Photos often show more.
                _ => 0.72,
            },
            // Wind and frost cover bright rays.
            rays: match () {
                () if hot(body) => 0.,
                () if ground_kg_m3 > 0. => 0.,
                () if cracked(body) => 0.08,
                // Clean ice or rock from below shows best on dark ground.
                () if body.kind == Kind::Rock => 0.6,
                () => 0.5 * (0.9 - body.albedo).max(0.2),
            },
            swell: 1.,
            iron,
            // Dark ground differs less than bright ground does.
            patchy: match crust {
                _ if ground_kg_m3 > 0. => 1.,
                Crust::Dust if body.kind == Kind::Ice => 0.8 * (2. * bright).min(1.).powf(0.6),
                Crust::Dust | Crust::Sulfur if !hot(body) => 0.4,
                _ => (2. * bright).min(1.).powf(0.6),
            },
            // Air stops the plumes that throw rings of ash.
            vents: if hot(body) && ground_kg_m3 < 0.05 {
                0.6
            } else {
                0.
            },
            sulfur: if crust == Crust::Sulfur { 1. } else { 0. },
            cap: cap(body),
            cut: cut(body),
            // Most small old moons were nearly broken by one impact: Mimas.
            giant_m: if body.kind == Kind::Ice && body.craters > 0.8 && body.radius_m < 9e5 {
                chance(self.settings.seed, body.id, "giant").gen_range(0.45..0.75) * radius_m
            } else {
                0.
            },
            pale: bright,
            splash: if body.kind == Kind::Ice && ground_kg_m3 == 0. {
                // Where the ground gets warm, ice leaves dark dirt and freezes
                // again on open walls: Callisto.
                let warm = ((body.mean_k - 65.) / 45.).clamp(0., 1.);
                (0.4 + 0.5 * warm) * (1. - 1.5 * body.albedo).max(0.)
            } else if matches!(body.kind, Kind::Rock | Kind::Iron) && ground_kg_m3 == 0. {
                // Sunlight darkens bare rock, so fresh rubble stands out.
                0.3
            } else {
                0.
            },
            stains: self.stains(body, small),
            basins: self.basins(body, radius_m, land_m),
            renewed: self.renewed(body, land_m),
            settled: 0.6,
            // Bright ice is fresh ice. On rock dust hides most of it.
            varied: if body.kind == Kind::Ice { 0.8 } else { 0.4 },
            hues: Some(self.hues(body, crust)),
            lanes: lanes(body, radius_m),
            // Blobs of soft ice that rose through the crust, 35 km apart.
            dimple_m: if soft(body) { 35e3 * small } else { 0. },
            faults: faults(body, small, iron, &self.marks(body), self.torn(body)),
        };
        let mut impacts = Impacts {
            history: Some(history),
            ..impacts
        };
        let relief_m = land_m
            .max(ROOM * impacts.deepest())
            .clamp(50., MOST_RELIEF * radius_m);
        // From orbit a planet is smooth: its land rises less than a hundredth
        // of the radius over hundreds of kilometres.
        // Where plates push, chains of mountains fold up.
        let folded = folded(body);
        // They do not shrink with the size of the world as far as all else, or
        // a chain on a large one would be a row of hills. Those of the home
        // globe stand near their true height too.
        // But from orbit the world must still look round.
        let plain_m = (0.3 + 0.3 * folded) * land_m;
        let chains_m = ((0.3 + 1.5 * folded) * land_m).min(0.0026 * radius_m);
        let swell = (chains_m.max(plain_m) / relief_m).min(1.);
        impacts.history = Some(History { swell, ..history });

        let magma = Magma {
            // Basalt, or water with ammonia, which is as stiff.
            viscosity_pa_s: if body.kind == Kind::Ice { 1e3 } else { 100. },
            // Below this the crust is too thick to break.
            supply: ((body.activity - 0.2) / 0.8).clamp(0., 1.),
        };
        let volcanoes = planet::Volcanoes::of(nature, magma)?.map(|v| {
            // Under a thick crust that never moves, a few vents pile up lava for
            // billions of years: Olympus Mons. Others are smaller and many.
            let few = magma.supply < 0.4 && body.kind == Kind::Rock;
            let (height_m, wide, share) = if few {
                ((0.9 * land_m).max(1.), 24., 0.3 * v.share)
            } else {
                let height_m = v.height_m.min(0.4 * land_m).max(1.);
                (height_m, v.largest_m / v.height_m, v.share)
            };
            let largest_m = (wide * height_m).min(0.3 * radius_m).max(v.smallest_m);
            planet::Volcanoes {
                share,
                height_m,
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
                amount: dice.gen_range(0.08..0.18),
                turning: dice.gen_range(0.1..0.7),
            },
            radius_m,
        )
        .map(|d| Dunes {
            // Large ones shrink with the land, or they show from orbit.
            largest_m: (d.largest_m * small)
                .max(1.2 * d.smallest_m)
                .min(d.largest_m),
            ..d
        });
        // Under thin air on a body that could keep water, rivers once ran.
        let ran = body.climate == Climate::Thin && body.limits.water && body.kind == Kind::Rock;
        let landform = Shape {
            // Billions of years without new chains leave no sharp crests.
            wear: 0.6,
            // Rain cuts valleys as long as it falls.
            erosion: match body.liquid {
                Some(Liquid::Rock) => 0.,
                Some(_) => 0.5,
                None if ran => 0.3,
                None => 0.,
            },
            gully_m: 1800.,
            // Beds show in cliffs. On these gentle slopes, cut by small
            // gullies, they would draw a maze.
            strata_m: 0.,
            ridged: true,
            impacts: Some(impacts),
            volcanoes,
            dunes,
            drained: body.liquid.is_none(),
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
            range_m: (0.35 - 0.2 * folded) * radius_m,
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
            veil: self.veil(body),
            facing: facing(body),
            places: vec![],
            seasons: None,
        };
        // Lava filled the low land of rocky bodies while they were warm. What
        // heat is left tells how much of them.
        let flood = if frosted(body) && !soft(body) {
            // Nitrogen ice has filled the lowest basins: Pluto.
            0.3
        } else if body.kind == Kind::Ice || cracked(body) || body.liquid.is_some() {
            // Under a sea nobody would see it.
            0.
        } else if self.crust(body) == Crust::Sulfur {
            0.22
        } else {
            (0.2 + body.activity).min(0.6)
        };
        if body.liquid.is_some() {
            wet(&mut made, body.sea)?;
        }
        let heights = heights(&made, 400)?;
        if let Some(history) = made
            .landform
            .as_mut()
            .and_then(|l| l.impacts.as_mut()?.history.as_mut())
        {
            history.flood = flood;
            // Basins hold it deep down, stiff ice deeper than lava.
            let share = match history.basins {
                Some(_) if history.dark < 0. => 0.35,
                Some(_) => 0.45,
                None => 0.6,
            };
            history.flood_m = heights[(heights.len() as f64 * share) as usize];
        }
        if let Some(air) = air {
            // Dry worlds have no sea level. What the body gives holds at the
            // mean height of its ground, so air and warmth reach below that.
            let level_m = heights.iter().sum::<f64>() / heights.len() as f64;
            let warmer = LAPSE * air.lapse_k_per_km * level_m * 1e-3;
            made.climate.equator_k += warmer;
            made.climate.pole_k += warmer;
            made.climate.mixing_height_m = (scale_m + level_m).clamp(1., 1e6);
            made.air = self.column(body, level_m);
            // What falls out of the lowest clouds lies on the ground.
            let falls = made
                .veil
                .as_ref()
                .and_then(|v| v.decks.iter().find(|d| d.lands));
            let falls = falls.map(|d| d.substance);
            made.medium = Some(Medium::new(gas(air), falls, g, &made.air.layers[0]));
        }
        made.build().map(|planet| planet.definition().clone())
    }

    /// An ice moon so far out around a giant that dust from small caught moons
    /// falls onto the side that flies ahead.
    pub(super) fn dusted(&self, body: &Body) -> bool {
        let parent = self.bodies.iter().find(|b| Some(b.id) == body.parent);
        parent.is_some_and(|p| {
            body.kind == Kind::Ice
                && body.spin == Spin::Locked
                && body.air.is_none()
                && !p.kind.has_ground()
                && body.distance_m > 40. * p.radius_m
        })
    }

    /// What the ground of a rocky body without thick air is made of. It follows
    /// from how hot it is, whether tides boil it, and what it was born with.
    fn crust(&self, body: &Body) -> Crust {
        if !matches!(body.kind, Kind::Rock | Kind::Ocean) || cracked(body) {
            return Crust::Dust;
        }
        match (body.climate, body.stock) {
            (Climate::Airless, _) => {}
            (Climate::Molten, _) => return Crust::Molten,
            (_, Some(Stock::Carbon)) => return Crust::Carbon,
            (_, Some(Stock::Sulfur)) if body.mean_k < 420. => return Crust::Sulfur,
            (_, Some(Stock::Chlorine)) => return Crust::Salt,
            (Climate::Greenhouse, _) if body.mean_k > 450. => return Crust::Basalt,
            _ => return Crust::Dust,
        }
        // Around a giant that kneads it, a moon loses all but its sulfur: Io.
        // That boils away on hotter ones.
        let tides = body.parent.is_some() && hot(body);
        let luck = chance(self.settings.seed, body.id, "crust").gen_range(0.0..1.);
        match body.mean_k {
            k if k > MELTS_K => Crust::Molten,
            k if tides && k < 400. => Crust::Sulfur,
            _ if body.parent.is_some() && !hot(body) => Crust::Dust,
            // Some systems have more carbon than oxygen.
            _ if luck < 0.15 => Crust::Carbon,
            // It had seas once. The hydrogen left, the oxygen rusted the land and
            // the salt stayed in the basins.
            k if (290. ..600.).contains(&k) && body.gravity_m_s2 > 3. && luck < 0.75 => Crust::Salt,
            k if k > 600. || hot(body) => Crust::Basalt,
            _ => Crust::Dust,
        }
    }

    /// The pole of the belt in which the crust of an ice moon tore open. A sea
    /// inside grew as it froze. That takes a moon that was molten once: one
    /// a third as wide as what it orbits was born in a great impact, as Charon was, and
    /// tides have warmed others.
    fn torn(&self, body: &Body) -> Option<[f64; 3]> {
        let parent = self.bodies.iter().find(|b| Some(b.id) == body.parent)?;
        let molten = body.radius_m > 0.3 * parent.radius_m || (0.1..0.7).contains(&body.kneaded);
        (body.kind == Kind::Ice && !cracked(body) && molten && body.radius_m > 3e5).then(|| {
            let mut dice = chance(self.settings.seed, body.id, "torn");
            lean(&mut dice, 0.7)
        })
    }

    /// Where ground was made anew on one whole side.
    fn renewed(&self, body: &Body, land_m: f64) -> Option<Renewed> {
        let mut dice = chance(self.settings.seed, body.id, "renewed");
        if let Some(axis) = self.torn(body) {
            // Water came up through the torn crust and froze into plains.
            return Some(Renewed {
                axis: axis.map(|v| -v),
                edge: dice.gen_range(0.0..0.15),
                drop_m: 0.18 * land_m,
                ragged: dice.gen_range(0.12..0.3),
                left: 0.1,
                pale: 0.08,
            });
        }
        // Where rivers once ran, mud and lava filled the low half: Mars.
        let wet = body.climate == Climate::Thin && body.limits.water && body.kind == Kind::Rock;
        // Nitrogen snow falls on one side and leaves the other: Triton.
        (wet || soft(body)).then(|| {
            let axis = lean(&mut dice, 0.6);
            Renewed {
                axis: if soft(body) { axis.map(|v| -v) } else { axis },
                edge: dice.gen_range(0.05..0.25),
                drop_m: if wet { 0.25 * land_m } else { 0. },
                ragged: 0.6,
                left: 0.3,
                pale: if wet { -0.04 } else { 0.14 },
            }
        })
    }

    /// The widest old impacts. Ground that is made anew all over has none left.
    fn basins(&self, body: &Body, radius_m: f64, land_m: f64) -> Option<Basins> {
        let ice = body.kind == Kind::Ice;
        if hot(body) || cracked(body) || body.craters < 0.2 || (ice && !frosted(body)) {
            return None;
        }
        let mut dice = chance(self.settings.seed, body.id, "basins");
        Some(Basins {
            // Later ones wiped out most of them.
            count: if ice { 2 } else { dice.gen_range(10..=12) },
            largest_m: dice.gen_range(0.75..1.0) * radius_m,
            smallest_m: 0.3 * radius_m,
            depth_m: 0.5 * land_m,
            gather: dice.gen_range(0.6..1.0),
        })
    }

    /// What came from outside or froze out of thin gas.
    fn stains(&self, body: &Body, small: f64) -> [Option<Stain>; 2] {
        let parent = body
            .parent
            .and_then(|id| self.bodies.iter().find(|b| b.id == id));
        let marks = self.marks(body);
        let locked = parent.filter(|_| body.spin == Spin::Locked);
        // The Sun turns methane into red tar. Frost comes and goes at the poles,
        // so it only gathers around the equator: Pluto.
        let belt = (frosted(body) && !soft(body)).then_some(Stain {
            axis: [0., 0., 1.],
            edge: 0.2,
            belt: true,
            pale: 0.2,
            iron: 0.6,
            hue: Some(marks.tar),
            cover: 0.95,
            ragged: 0.45,
            thick_m: 0.,
        });
        // Such a planet loses gas, which freezes to the winter poles of its
        // moon and turns red there: Charon.
        let poles = parent
            .filter(|p| frosted(p) && body.air.is_none())
            .map(|_| Stain {
                axis: [0., 0., 1.],
                edge: 0.88,
                belt: false,
                pale: 0.13,
                iron: 0.6,
                hue: Some(marks.tar),
                cover: 0.95,
                ragged: 0.35,
                // Over billions of winters it has buried all but wide craters.
                thick_m: 1500. * small,
            });
        // Far out around a giant, dust from small caught moons falls inwards and
        // hits the side that flies ahead. Dark ground there gets warm, and its
        // ice moves to the other side: Iapetus.
        let ahead = self.dusted(body).then_some(Stain {
            axis: [0., 1., 0.],
            edge: 0.05,
            belt: false,
            pale: 0.03,
            iron: 0.4,
            hue: Some(marks.dust),
            cover: 1.,
            ragged: 0.6,
            thick_m: 0.,
        });
        // Close to a giant with a strong field, sulfur from its volcanic moon
        // hits the side that trails: Europa.
        let behind = locked
            .filter(|p| {
                cracked(body)
                    && !p.kind.has_ground()
                    && body.distance_m < 15. * p.radius_m
                    && body.mean_k > 90.
            })
            .map(|_| Stain {
                axis: [0., -1., 0.],
                edge: 0.1,
                belt: false,
                pale: 0.4,
                iron: 0.5,
                hue: Some(marks.sulfur),
                cover: 0.65,
                ragged: 1.,
                thick_m: 0.,
            });
        if self.crust(body) == Crust::Molten && body.spin == Spin::Locked {
            // The side that always sees its star is lava under a thin black skin.
            return [
                Some(Stain {
                    axis: [1., 0., 0.],
                    edge: 0.35,
                    belt: false,
                    pale: 0.02,
                    iron: 0.45,
                    hue: Some(hue::CRUST),
                    cover: 0.95,
                    ragged: 0.9,
                    thick_m: 0.,
                }),
                None,
            ];
        }
        // Water, and in greater cold the air itself, freezes out on the night side
        // and never comes back.
        let share = |gas| body.air.as_ref().and_then(|a| a.gases.get(&gas));
        let freezes_k = if body.limits.water && body.liquid != Some(Liquid::Water) {
            Some(262.)
        } else {
            share(super::Gas::CarbonDioxide)
                .filter(|s| **s > 0.1)
                .map(|_| 165.)
        };
        if let (Some(f), Some(k)) = (facing(body), freezes_k)
            && body.kind != Kind::Ice
            && body.liquid.is_none_or(|l| l == Liquid::Water)
            && f.night_k < k
        {
            // Where `Planet::natural_k` reaches that cold.
            let warm = ((k - f.night_k) / (f.noon_k - f.night_k).max(1.)).clamp(0., 1.);
            let t = 0.5 - ((1. - 2. * warm).asin() / 3.).sin();
            return [
                Some(Stain {
                    axis: [-1., 0., 0.],
                    edge: (0.5 - 1.5 * t).clamp(-0.6, 0.98),
                    belt: false,
                    pale: 0.82,
                    iron: 0.02,
                    hue: None,
                    cover: 0.97,
                    ragged: 0.7,
                    thick_m: 600. * small,
                }),
                None,
            ];
        }
        if self.crust(body) == Crust::Sulfur {
            // Sulfur breaks down where fewer volcanoes cover it: Io.
            return [1., -1.].map(|z| {
                Some(Stain {
                    axis: [0., 0., z],
                    edge: 0.72,
                    belt: false,
                    pale: 0.3,
                    iron: 0.5,
                    hue: Some(hue::SULFUR_POLE),
                    cover: 0.6,
                    ragged: 0.8,
                    thick_m: 0.,
                })
            });
        }
        [belt.or(ahead).or(behind), poles]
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
                density_kg_m3: if i == STEPS {
                    0.
                } else {
                    // The deepest ground lies below the mean.
                    (pressure / (r * k)).min(MOST_KG_M3)
                },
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

/// A direction near the north pole. `far` is how much it can lean.
fn lean(dice: &mut impl Rng, far: f64) -> [f64; 3] {
    let [x, y] = [0; 2].map(|_| dice.gen_range(-far..far));
    let k = 1. / (1. + x * x + y * y).sqrt();
    [k * x, k * y, k]
}

/// Sine of the latitude from which water frost lasts all year in thin air.
fn cap(body: &Body) -> f64 {
    const LASTS_K: f64 = 191.5;
    // Its cold side is the far one, not a pole.
    if sky::faces_star(body) {
        return 1.;
    }
    // Under thick air snow falls, and lasts where the year stays cold enough.
    let snows = body.liquid == Some(Liquid::Water) || body.climate == Climate::Frozen;
    if snows && body.ice > 0.01 && body.kind != Kind::Ice {
        let share = (body.equator_k - 262.) / (body.equator_k - body.pole_k).max(0.1);
        return share.clamp(0., 1.).sqrt();
    }
    if body.climate != Climate::Thin || !body.limits.water || body.pole_k >= LASTS_K {
        return 1.;
    }
    let share = (body.equator_k - LASTS_K) / (body.equator_k - body.pole_k);
    share.clamp(0.25, 1.).sqrt()
}

/// Warmth right under a star that never moves, and on the side it never sees.
pub(super) fn noon_and_night(mean_k: f64, swing_k: f64) -> [f64; 2] {
    // Bare ground right under a star gets four times its mean light.
    let noon = (mean_k + 0.42 * swing_k).min(1.42 * mean_k);
    [noon, mean_k - 0.58 * swing_k].map(|k| k.clamp(20., 9_000.))
}

/// Day and night of a planet that keeps one side to its star.
fn facing(body: &Body) -> Option<Facing> {
    let [noon_k, night_k] = noon_and_night(body.mean_k, body.swing_k);
    sky::faces_star(body).then_some(Facing { noon_k, night_k })
}

/// Spirals in polar ice take dust and air that can carry it: Mars, not Triton.
fn cut(body: &Body) -> f64 {
    let pressure_pa = body.air.as_ref().map_or(0., |a| a.pressure_pa);
    if body.kind == Kind::Ice || pressure_pa > 5000. {
        0.
    } else {
        (pressure_pa / 300.).clamp(0., 1.)
    }
}

/// New lava and sulfur cover all that is older: Io.
fn hot(body: &Body) -> bool {
    body.activity > 0.6 && !cracked(body)
}

/// Tides knead a thin shell of ice over water: Europa.
pub(super) fn cracked(body: &Body) -> bool {
    matches!(body.kind, Kind::Ice | Kind::Rock) && body.ice > 0.5 && body.activity > 0.4
}

/// So cold that nitrogen and methane lie there as frost, under a trace of gas.
fn frosted(body: &Body) -> bool {
    body.kind == Kind::Ice && body.climate == Climate::Thin && body.mean_k < 65.
}

/// How bright the plain ground is. Rock dust is much the same everywhere, ice
/// goes from fresh snow to old dark dirt.
fn pale(body: &Body) -> f64 {
    match body.kind {
        Kind::Ice => (0.04 + 0.85 * body.albedo).min(0.72),
        Kind::Iron => 0.4,
        _ if cracked(body) => 0.7,
        _ => 0.5,
    }
}

/// An ice moon that was warm for a while split, and younger ice rose in long
/// lanes. Cold ones never did, and hot ones have lost all trace.
fn lanes(body: &Body, radius_m: f64) -> Option<Lanes> {
    let split = body.kind == Kind::Ice && body.kneaded > 0.5 && !cracked(body);
    // The smaller the body, the fewer and larger the blocks: Miranda.
    let width_m = (0.1 + 45e3 / body.radius_m).min(0.3) * radius_m;
    (split && width_m > 1000.).then(|| Lanes {
        width_m,
        groove_m: 0.01 * width_m,
        ridges: 9.,
        pale: (pale(body) + 0.16).min(0.9),
    })
}

/// So cold that nitrogen lies there as ice, and warm enough inside to move it.
fn soft(body: &Body) -> bool {
    cracked(body) && frosted(body)
}

/// Where the crust of a body broke. Lengths are true ones, made smaller.
fn faults(
    body: &Body,
    small: f64,
    iron: f64,
    marks: &Marks,
    torn: Option<[f64; 3]>,
) -> [Option<Faults>; 3] {
    let radius_km = body.radius_m * 1e-3;
    let k = 1e3 * small;
    // Depth, width, distance and length.
    let line = |[deep, wide, apart, long]: [f64; 4], share: f64, by: Faults| {
        let long = long.min(1.1 * radius_km);
        let wide = wide.min(0.1 * long);
        // On a very small scale the narrow ones are nothing.
        (k * wide >= 1.).then(|| Faults {
            depth_m: k * deep.clamp(-0.06 * wide, 0.06 * wide),
            width_m: k * wide,
            spacing_m: k * apart.max(2.5 * wide),
            length_m: k * long,
            share,
            ..by
        })
    };
    let plain = Faults {
        depth_m: 0.,
        width_m: 0.,
        spacing_m: 0.,
        length_m: 0.,
        share: 0.,
        ragged: 0.,
        winding: 0.,
        loose: 1.,
        twin: 0.,
        dark: 0.,
        iron,
        hue: None,
        around: None,
        belt: None,
    };
    let crack = |dark| Faults {
        twin: 1.,
        dark,
        iron: dark,
        hue: Some(marks.salt),
        ..plain
    };
    let thin = |dark| Faults {
        hue: Some(hue::TAR_THIN),
        ..crack(dark)
    };
    let glow = Faults {
        dark: -1.,
        iron: 1.,
        hue: Some(marks.melt),
        winding: 0.3,
        ..plain
    };
    let ridge = Faults {
        winding: 0.35,
        loose: 0.7,
        ..plain
    };
    let rift = |ragged| Faults {
        ragged,
        loose: 0.25,
        ..plain
    };
    match body.kind {
        // Lava shines through the cracks of a thin crust.
        Kind::Rock if body.mean_k > MELTS_K => [
            line(
                [0.4, 0.03 * radius_km, 0.2 * radius_km, radius_km],
                1.,
                glow,
            ),
            line(
                [0.3, 0.014 * radius_km, 0.08 * radius_km, 0.5 * radius_km],
                1.,
                glow,
            ),
            line(
                [0.2, 0.006 * radius_km, 0.035 * radius_km, 0.25 * radius_km],
                1.,
                glow,
            ),
        ],
        // The same ridges, but frost hides what wells up.
        _ if soft(body) => [
            line([0.5, 16., 420., 1500.], 1., thin(0.12)),
            line([0.3, 9., 260., 900.], 0.7, thin(0.08)),
            None,
        ],
        // Far from the Sun the cracks are clean, and lie side by side where the
        // heat comes out: Enceladus.
        _ if cracked(body) && body.mean_k < 90. => [
            line(
                [0.6, 0.035 * radius_km, 0.17 * radius_km, 0.9 * radius_km],
                1.,
                Faults {
                    loose: 0.,
                    iron: 0.,
                    hue: Some(hue::VEIN),
                    around: Some([0., 0., -1.]),
                    ..crack(0.75)
                },
            ),
            line(
                [0.4, 0.01 * radius_km, 0.12 * radius_km, 0.9 * radius_km],
                0.6,
                Faults {
                    hue: Some(hue::VEIN),
                    ..crack(0.1)
                },
            ),
            None,
        ],
        // Brown salt wells up through the cracks, between two ridges.
        _ if cracked(body) => [
            line([0.4, 38., 210., 1700.], 1., crack(0.85)),
            line([0.3, 14., 100., 1300.], 1., crack(0.7)),
            line([0.2, 4., 28., 420.], 1., crack(0.45)),
        ],
        // Water froze inside and burst the crust: Tethys, Charon.
        Kind::Ice => [
            if torn.is_some() {
                line(
                    [5., 0.075 * radius_km, 0.17 * radius_km, 0.9 * radius_km],
                    1.,
                    Faults {
                        belt: torn,
                        loose: 0.05,
                        ..rift(1.)
                    },
                )
            } else {
                line(
                    [4., 0.1 * radius_km, 1.4 * radius_km, radius_km],
                    0.3,
                    rift(0.7),
                )
            },
            // Where it stayed warm longer, cliffs of clean ice stand along the
            // cracks: Dione.
            if body.kneaded > 0.2 {
                let deep = [1., 0.016 * radius_km, 0.12 * radius_km, 0.9 * radius_km];
                let clean = Faults {
                    dark: -0.9,
                    hue: Some(hue::ICE),
                    ..rift(0.2)
                };
                line(deep, 0.55, clean)
            } else {
                line([0.8, 9., 130., 500.], 0.35, rift(0.2))
            },
            None,
        ],
        // The whole body shrank as its large core cooled.
        Kind::Iron => [
            line([-1.1, 28., 420., 700.], 0.6, ridge),
            line([-0.5, 9., 160., 350.], 0.4, ridge),
            None,
        ],
        // A crust pulled apart by the weight of volcanoes: Mars.
        _ if body.activity > 0.22 => [
            line(
                [7., 230., 0.8 * radius_km, 1.1 * radius_km],
                0.4,
                Faults {
                    dark: 0.3,
                    ..rift(1.)
                },
            ),
            line([1.2, 9., 150., 900.], 0.35, rift(0.15)),
            line([-0.4, 11., 150., 400.], 0.35, ridge),
        ],
        // Lava plains that sank and wrinkled, and rivers of lava that cut into
        // them: the Moon.
        _ => [
            line([-0.3, 9., 190., 420.], 0.5, ridge),
            line(
                [0.3, 3., 260., 260.],
                0.4,
                Faults {
                    winding: 1.,
                    ..plain
                },
            ),
            None,
        ],
    }
}

/// How strongly plates push up chains of mountains, 0 to 1. It takes heat from
/// below and water in the rock, which makes it slip.
fn folded(body: &Body) -> f64 {
    if body.liquid != Some(Liquid::Water) || body.kind == Kind::Ice {
        return 0.;
    }
    ((body.activity - 0.15) / 0.35).clamp(0., 1.)
}

/// Lets the sea in until it covers this share of the ground.
fn wet(made: &mut Definition, share: f64) -> Result<(), String> {
    let (mut low, mut high) = (0., 1.);
    for _ in 0..7 {
        made.sea_fraction = 0.5 * (low + high);
        let all = heights(made, 120)?;
        let under = all.iter().filter(|h| **h <= 0.).count() as f64 / all.len() as f64;
        if under < share {
            low = made.sea_fraction;
        } else {
            high = made.sea_fraction;
        }
    }
    Ok(())
}

/// Heights of the ground at places spread evenly over the body, lowest first.
fn heights(ground: &Definition, places: u32) -> Result<Vec<f64>, String> {
    let planet = ground.clone().build()?;
    // Only the large forms matter.
    let wide_m = 0.002 * ground.radius_m;
    let mut memo = planet::Memo::default();
    let mut all = (0..places)
        .map(|i| {
            let z = 1. - (2. * f64::from(i) + 1.) / f64::from(places);
            let (s, c) = (f64::from(i) * 2.399_963).sin_cos();
            let r = (1. - z * z).sqrt();
            let up = Vec3::new(r * c, r * s, z);
            Ok(planet.view(up, wide_m, &mut memo)?.height_m)
        })
        .collect::<Result<Vec<_>, String>>()?;
    all.sort_by(f64::total_cmp);
    Ok(all)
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
