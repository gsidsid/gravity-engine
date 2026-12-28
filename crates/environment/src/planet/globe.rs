//! One recipe for a whole globe.
//!
//! A small planet can have one climate and one age. A globe has all of them:
//! mountain belts next to plains, rain at the equator and drought at the
//! tropics. Everything here is a smooth field of place, so there is no border
//! between two biomes that could show as a line. A biome is only a name for a
//! part of these values, for reports and for choosing storms. Nothing is drawn
//! or planted by its name.
//!
//! What reaches a height uses only + - * /, square root and floor.
use super::landform::{Grad, noise, value};
use super::{
    Climate, Cold, Cover, Definition, Dunes, Glaciers, Ice, Magma, Nature, Sand, Season, Shape,
    Shores, Systems, VERSION, Volcanoes, fade, polar,
};
use crate::column::Column;
use serde::{Deserialize, Serialize};

pub(super) type V = [f64; 3];

/// Shares of the land, 0 to 1.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Globe {
    /// How far mountain belts reach.
    pub ranges: f64,
    /// How much dry land can gather sand.
    pub sand: f64,
    /// How much land has young volcanoes.
    pub fire: f64,
}

impl Default for Globe {
    fn default() -> Self {
        Self {
            ranges: 0.28,
            sand: 0.38,
            fire: 0.3,
        }
    }
}

/// The climate of a place at the height of the plains.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct Zone {
    /// Mean of a summer day.
    pub kelvin: f64,
    /// Mean of the year.
    pub yearly_k: f64,
    /// Water that roots can reach over a year, 0 to 1.
    pub moist: f64,
    /// Prevailing wind, east and north.
    pub wind_m_s: [f64; 2],
}

/// What the ground is made of, 0 to 1 each.
#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
pub struct Soil {
    /// Grey to rust red.
    pub iron: f64,
    /// Yellow sulfur around volcanoes.
    #[serde(default)]
    pub sulfur: f64,
    /// Dark basalt or peat to white salt, lime or quartz.
    pub pale: f64,
    /// Clay, silt, sand, gravel.
    pub grain: f64,
    /// Bare ground to a metre of soil or peat.
    pub depth: f64,
    /// Dried clay where water gathers, stands and dries away.
    pub pan: f64,
    /// Glacier ice. It is part of the snow in `Cover`.
    pub ice: f64,
    /// Blown sand.
    pub sand: f64,
    /// Mean temperature of the year, in kelvin.
    pub yearly_k: f64,
    /// Lava and cinders that no soil covers yet.
    #[serde(default)]
    pub lava: f64,
    /// Lava as smooth skin with ropes, or broken into blocks.
    #[serde(default)]
    pub rough: f64,
    /// Loose cinders and ash.
    #[serde(default)]
    pub ash: f64,
    /// Warm ground with steam and sulfur.
    #[serde(default)]
    pub heat: f64,
    /// The colour of bare ground on a world without weather, in linear light and
    /// with a brightness of 1. Without it, `iron` and `sulfur` tell the colour.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub hue: Option<[f64; 3]>,
}

impl Soil {
    /// Share of sunlight that dry ground without plants sends back, as linear red,
    /// green and blue. Worlds without `hue` are grey rock, rust and sulfur.
    pub fn light(&self) -> [f64; 3] {
        let bare = 1. - 0.3 * self.sand;
        if let Some(hue) = self.hue {
            let pale = 0.03 + self.pale * (0.9 + 0.1 * self.pale);
            // Nothing sends back more than it gets.
            let most = hue.iter().fold(1f64, |a, c| a.max(bare * pale * c));
            return hue.map(|c| bare * pale * c / most);
        }
        let tone = bare * (0.3 + 1.4 * self.pale);
        let (grey, rust) = ([0.74, 0.72, 0.7], [0.85, 0.47, 0.27]);
        let sulfur = [0.95, 0.8, 0.38];
        std::array::from_fn(|c| {
            let rock = grey[c] + (rust[c] - grey[c]) * self.iron;
            let on = self.sulfur * (1. - self.iron).max(0.);
            let shown = tone * (rock + (sulfur[c] - rock) * on);
            shown * shown
        })
    }

    pub(super) fn mix(all: [Self; 3], part: impl Fn(f64, f64, f64) -> f64) -> Self {
        let [a, b, c] = all;
        let of = |f: fn(&Self) -> f64| part(f(&a), f(&b), f(&c));
        Self {
            iron: of(|s| s.iron),
            sulfur: of(|s| s.sulfur),
            pale: of(|s| s.pale),
            grain: of(|s| s.grain),
            depth: of(|s| s.depth),
            pan: of(|s| s.pan),
            ice: of(|s| s.ice),
            sand: of(|s| s.sand),
            yearly_k: of(|s| s.yearly_k),
            lava: of(|s| s.lava),
            rough: of(|s| s.rough),
            ash: of(|s| s.ash),
            heat: of(|s| s.heat),
            hue: None,
        }
    }
}

/// Names for reports. See docs/design/biomes.md for what each one means.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Region {
    Sea,
    SeaIce,
    Lake,
    Beach,
    Glacier,
    SnowField,
    PolarDesert,
    DryTundra,
    WetTundra,
    Bog,
    BorealForest,
    AlpineMeadow,
    Rock,
    Scree,
    ConiferRainforest,
    BroadleafForest,
    Prairie,
    ForestSteppe,
    Steppe,
    ColdDesert,
    Shrubland,
    Savanna,
    DryWoodland,
    TropicalForest,
    Swamp,
    SemiDesert,
    StonyDesert,
    SandSea,
    ClayPan,
    RedBeds,
    LavaField,
    AshField,
}

fn scale(p: V, k: f64) -> V {
    [p[0] * k, p[1] * k, p[2] * k]
}
/// Noise with waves of about `length` metres.
pub fn wave(seed: u32, salt: u32, field: V, length: f64) -> Grad {
    let k = 1. / length;
    let q = noise(seed ^ salt.wrapping_mul(0x9e37_79b1), scale(field, k));
    Grad {
        v: q.v,
        g: scale(q.g, k),
    }
}
/// The very same wave when the field does not require a gradient.
pub(super) fn wave_value(seed: u32, salt: u32, field: V, length: f64) -> f64 {
    value(
        seed ^ salt.wrapping_mul(0x9e37_79b1),
        scale(field, 1. / length),
    )
}
fn level(v: f64) -> Grad {
    Grad { v, g: [0.; 3] }
}

impl Globe {
    pub(super) fn validate(self) -> bool {
        [self.ranges, self.sand, self.fire]
            .iter()
            .all(|v| (0. ..=1.).contains(v))
    }

    /// How high the mountains of a place stand, as a share of the tallest.
    pub(super) fn gain(self, seed: u32, radius_m: f64, field: V) -> Grad {
        let belt = wave(seed, 1, field, 0.31 * radius_m)
            .plus(wave(seed, 2, field, 0.1 * radius_m).scale(0.3))
            .soft_abs(0.02)
            .fade(0.12 + 0.3 * self.ranges, 0.02);
        let hills = wave(seed, 4, field, 0.13 * radius_m)
            .plus(wave(seed, 5, field, 38_000.).scale(0.35))
            .fade(0.05, 0.6)
            .scale(0.14)
            .plus(level(0.03));
        if belt.v == 0. {
            return hills;
        }
        // A belt has high groups and low gaps.
        let group = wave(seed, 3, field, 0.06 * radius_m).fade(-0.45, 0.25);
        belt.times(group.scale(0.65).plus(level(0.35)))
            .scale(0.93)
            .plus(hills)
    }

    /// From the warmest to the coldest plain, 0 to 1.
    pub(super) fn cold(self, seed: u32, radius_m: f64, field: V) -> f64 {
        let z = field[2] / radius_m;
        let p = z * z;
        let own = wave_value(seed, 6, field, 0.42 * radius_m) * 0.075
            + wave_value(seed, 7, field, 0.09 * radius_m) * 0.03;
        // Sunlight over a year falls with the square of the sine of latitude.
        (p + own * (1. - 0.4 * p)).clamp(0., 1.)
    }

    /// How far the land of a place lies above the edge of the continents.
    /// Large plates first, then gulfs, bays and headlands.
    pub(super) fn shelf(self, seed: u32, radius_m: f64, field: V) -> f64 {
        let mut length = 0.52 * radius_m;
        let mut part = 0.4;
        let mut sum = 0.;
        for k in 0..8 {
            sum += part * wave_value(seed, 30 + k, field, length);
            length *= 0.47;
            part *= if k == 0 { 0.62 } else { 0.56 };
        }
        sum
    }

    /// The sine of latitude that the winds of a place belong to. Land and sea
    /// bend the belts, so none of them is a straight stripe.
    pub(super) fn belt(self, seed: u32, radius_m: f64, field: V) -> f64 {
        field[2] / radius_m
            + 0.17 * wave_value(seed, 8, field, 0.62 * radius_m)
            + 0.07 * wave_value(seed, 9, field, 0.21 * radius_m)
    }

    /// Water that the air holds and drops over a year, where `rising` tells
    /// how much of it rises. The wind brings it from the sea, `sea` in all
    /// directions, and mountains on the way take it. `step` walks against the
    /// wind.
    pub(super) fn brought(
        self,
        rising: impl Fn(f64) -> f64,
        sea: impl Fn(V) -> f64,
        high: impl Fn(V) -> f64,
        step: impl Fn(V) -> V,
        sine: impl Fn(V) -> f64,
        field: V,
    ) -> f64 {
        const STEPS: usize = 14;
        let mut way = [field; STEPS];
        for k in 1..STEPS {
            way[k] = step(way[k - 1]);
        }
        let (mut held, mut before, mut lift) = (0.45, 0., 0.);
        for at in way.iter().rev() {
            let (wet, top) = (sea(*at), high(*at));
            let up = (top - before).max(0.);
            before = top;
            // What woods breathe out rains again.
            let lost = (1. - wet) * (0.11 - 0.075 * rising(sine(*at)));
            held += wet * 0.42 * (1. - held);
            lift = 0.4 * lift + up * held;
            held *= (1. - lost) * (1. - 0.62 * up).max(0.2);
        }
        let rise = rising(sine(field));
        // Warm wind from the sea rains on the coast even where air sinks.
        let coast = held * held * held;
        0.08 + rise * (0.52 + 0.52 * held) + 0.75 * (1. - rise) * coast + 0.35 * lift
    }

    /// Prevailing wind, east and north: trade winds, westerlies, polar easterlies.
    pub(super) fn wind(self, seed: u32, radius_m: f64, field: V) -> [f64; 2] {
        let s = field[2] / radius_m;
        let a = s.abs();
        let east = -8. + 17. * fade((a - 0.4) / 0.2) - 14. * fade((a - 0.8) / 0.1);
        let north = if s < 0. { 4. } else { -4. } * (1. - 2. * fade((a - 0.4) / 0.2));
        // Continuous at the equator, where the two trade winds meet.
        let north = north * fade(a / 0.1);
        [
            east + 5. * wave_value(seed, 12, field, 0.2 * radius_m),
            north + 5. * wave_value(seed, 13, field, 0.2 * radius_m),
        ]
    }

    /// How much sand a place could gather where the land is open and dry.
    pub(super) fn sandy(self, seed: u32, radius_m: f64, field: V, exposed: f64) -> f64 {
        if exposed == 0. {
            return exposed;
        }
        let at = wave_value(seed, 14, field, 0.17 * radius_m)
            + 0.45 * wave_value(seed, 15, field, 0.055 * radius_m)
            + 0.14 * wave_value(seed, 36, field, 0.016 * radius_m);
        exposed * fade((at + 1.4 * self.sand - 0.38) / 0.26)
    }

    /// Where dry land drains to, 0 to 1. Salt and clay end there.
    pub(super) fn salty(self, seed: u32, radius_m: f64, field: V) -> f64 {
        let at = wave_value(seed, 37, field, 0.085 * radius_m)
            + 0.4 * wave_value(seed, 38, field, 0.027 * radius_m)
            + 0.15 * wave_value(seed, 39, field, 0.009 * radius_m);
        fade((at - 0.3) / 0.12)
    }

    /// How much of the rock lies in soft red beds.
    pub(super) fn bedded(self, seed: u32, radius_m: f64, field: V, moist: f64) -> f64 {
        let dry = 1. - fade((moist - 0.3) / 0.2);
        if dry == 0. {
            return dry;
        }
        let at = wave_value(seed, 18, field, 0.08 * radius_m)
            + 0.4 * wave_value(seed, 19, field, 0.027 * radius_m);
        fade((at - 0.02) / 0.3) * dry
    }

    /// How much hard rock lies below a place, 0 to 1. Most have little of it.
    pub(super) fn hard(self, seed: u32, field: V) -> f64 {
        let at = wave_value(seed, 40, field, 41_000.) + 0.5 * wave_value(seed, 41, field, 13_000.);
        fade((at + 0.05) / 0.6)
    }

    /// How much the crust of a place still rises, 0 to 1. Mountains stand for a
    /// long time after that.
    pub(super) fn young(self, seed: u32, radius_m: f64, field: V) -> f64 {
        fade((wave_value(seed, 42, field, 0.37 * radius_m) + 0.09) / 0.2)
    }

    /// How much iron the rock holds.
    pub(super) fn iron(self, seed: u32, radius_m: f64, field: V) -> f64 {
        fade(
            0.42 + 0.9 * wave_value(seed, 20, field, 0.09 * radius_m)
                + 0.3 * wave_value(seed, 21, field, 0.03 * radius_m),
        )
    }

    /// Where level ground is wet, 0 to 1: along streams, and all over a basin
    /// where more rain falls than the air takes back.
    pub(super) fn soaked(self, seed: u32, field: V, spare: f64) -> f64 {
        let line = wave_value(seed, 24, field, 5200.) + 0.2 * wave_value(seed, 25, field, 900.);
        let stream = 1. - fade(line.abs() / 0.045);
        let bog = if spare > 0. {
            self.basin(seed, field)
        } else {
            0.
        };
        stream.max(bog * fade(spare / 0.12))
    }

    /// Basins of some kilometres without a way out, 0 to 1.
    pub(super) fn basin(self, seed: u32, field: V) -> f64 {
        let at = wave_value(seed, 22, field, 21_000.) + 0.35 * wave_value(seed, 23, field, 5300.);
        fade((at - 0.12) / 0.22)
    }

    /// How much of a sea is under pack ice where the year has a mean of `kelvin`.
    pub fn packed(kelvin: f64) -> f64 {
        polar::pack(kelvin).share
    }

    /// How much ice sheets own the land where a summer day has a mean of
    /// `kelvin`, so that not all of the snow melts.
    pub(super) fn sheet(kelvin: f64) -> f64 {
        1. - fade((kelvin - 268.) / 5.)
    }

    /// Moisture at which half of the fertile land is under trees. Warm air
    /// takes more water back.
    pub fn need(kelvin: f64) -> f64 {
        (0.45 + 0.0115 * (kelvin - 287.)).clamp(0.3, 0.68)
    }

    /// Whether the mean day of the coldest season stays far from frost, where a
    /// summer day has a mean of `summer` and the year one of `year`.
    pub(super) fn frostless(summer: f64, year: f64) -> bool {
        2. * year - summer > 288.
    }

    /// Ground cover by climate. `stand` breaks woods and open land into groves.
    /// From `far` away, 0 to 1, only their mean shows.
    pub(super) fn cover(
        k: f64,
        moist: f64,
        outcrop: f64,
        bank: f64,
        [stand, far]: [f64; 2],
    ) -> Cover {
        let need = Self::need(k);
        let stone = fade((outcrop - 0.36) / 0.53);
        let snow = (1. - stone) * fade((276.5 - k) / 8.) * (0.08 + 0.92 * fade(moist / 0.42));
        let soil = 1. - stone - snow;
        let growing = Cover::growing(k);
        // Bare first, then single shrubs, short grass, tall grass and woods.
        let start = (need - 0.38).max(0.1);
        let desert = soil * (1. - fade((moist - start) / 0.17));
        let usable = soil - desert;
        let riparian = usable * bank * fade((moist - start - 0.12) / 0.3) * growing;
        let lowland = usable - riparian;
        let grassy = fade((moist - need + 0.27) / 0.2);
        let fertile = lowland * grassy * growing;
        let forest = fertile
            * fade((k - 277.) / 5.)
            * fade((moist + 0.3 * (stand - 0.5) - need + 0.05 + 0.1 * far) / (0.16 + 0.2 * far));
        let dry = lowland - fertile;
        // Shrubs have the edge where summers are hot, and grass where they are not.
        let scrub = dry * fade((k - 284.) / 14.) * (0.35 + 0.5 * stand);
        Cover {
            meadow: fertile - forest,
            forest,
            riparian,
            steppe: dry - scrub,
            scrub,
            desert,
            snow,
            stone,
        }
    }
}

#[test]
fn dry_terrain_weights_keep_the_same_bits_at_and_around_zero() {
    let globe = Globe::default();
    for seed in [0, 2026, u32::MAX] {
        for i in 0..128 {
            let p = super::landform::spread_of(seed, i).map(|v| v * RADIUS_M);
            let field = |salt, span| wave(seed, salt, p, span * RADIUS_M).v;
            let beds = field(18, 0.08) + 0.4 * field(19, 0.027);
            let sand = field(14, 0.17) + 0.45 * field(15, 0.055) + 0.14 * field(36, 0.016);
            for moist in [0., 0.3, 0.42, 0.49999999, 0.5, 1.] {
                let dry = 1. - fade((moist - 0.3) / 0.2);
                let expected = fade((beds - 0.02) / 0.3) * dry;
                assert_eq!(
                    globe.bedded(seed, RADIUS_M, p, moist).to_bits(),
                    expected.to_bits()
                );
                let expected = dry * fade((sand + 1.4 * globe.sand - 0.38) / 0.26);
                assert_eq!(
                    globe.sandy(seed, RADIUS_M, p, dry).to_bits(),
                    expected.to_bits()
                );
            }
        }
    }
}

impl super::Surface {
    /// The name of a place, for reports, maps and tests.
    pub fn region(&self, sea_m: Option<f64>) -> Region {
        use Region::*;
        let (c, k, m, s) = (self.cover, self.temperature_k, self.moisture, self.soil);
        if let Some(sea) = sea_m {
            if self.height_m < sea {
                return if Globe::packed(s.yearly_k) > 0.5 {
                    SeaIce
                } else {
                    Sea
                };
            }
            if self.height_m < sea + 6. && s.sand > 0.4 {
                return Beach;
            }
        }
        let need = Globe::need(k);
        // The kinds that no frost ever reaches need a warm winter too.
        let warm = k >= 297. && Globe::frostless(k, s.yearly_k);
        let most = |v: f64| v > 0.5;
        if most(s.ice) {
            Glacier
        } else if most(c.snow) {
            SnowField
        } else if most(s.lava) {
            if most(s.ash) { AshField } else { LavaField }
        } else if most(s.sand) {
            SandSea
        } else if most(s.pan) {
            ClayPan
        } else if self.pool_m > 1.1 {
            Lake
        } else if self.pool_m > -0.3 {
            if k < 279. {
                WetTundra
            } else if k < 286. {
                Bog
            } else {
                Swamp
            }
        } else if most(c.stone) {
            if s.iron > 0.6 && m < 0.35 {
                RedBeds
            } else if most(self.loose) {
                Scree
            } else {
                Rock
            }
        } else if k < 279. {
            if self.uplift > 0.2 {
                AlpineMeadow
            } else if m < 0.2 {
                PolarDesert
            } else if m < 0.45 {
                DryTundra
            } else {
                WetTundra
            }
        } else if most(c.desert) {
            if k < 290. {
                ColdDesert
            } else if s.iron > 0.6 && self.rock > 0.2 {
                RedBeds
            } else {
                StonyDesert
            }
        } else if most(c.riparian) {
            if k < 286. { Bog } else { Swamp }
        } else if c.forest > 0.45 {
            if k < 286.5 {
                if m > need + 0.4 { Bog } else { BorealForest }
            } else if !warm {
                if m > 0.82 {
                    ConiferRainforest
                } else {
                    BroadleafForest
                }
            } else if m > 0.72 {
                TropicalForest
            } else {
                DryWoodland
            }
        } else if c.desert > 0.2 {
            SemiDesert
        } else if c.forest > 0.12 {
            if !warm { ForestSteppe } else { Savanna }
        } else if c.scrub > 0.3 {
            Shrubland
        } else if c.meadow > 0.4 {
            if k < 299. { Prairie } else { Savanna }
        } else {
            Steppe
        }
    }
}

/// Between a small friendly planet and the Earth. All that is as large as a
/// climate or a continent follows it. Single mountains and dunes do not.
pub const RADIUS_M: f64 = 1_000_000.;
pub const GRAVITY_M_S2: f64 = 9.81;
/// One turn in eight hours.
pub const SPIN_RAD_S: f64 = std::f64::consts::TAU / 28_800.;
/// Mean level of its sea above the zero of heights.
pub const SEA_M: f64 = 12.;

/// The Earth's year at a fiftieth of its distance, about 156 days of this globe.
pub const YEAR_S: f64 = 4_500_000.;

/// A globe with the gravity, air and warmth of the Earth.
pub fn terra(seed: u32, air: Column) -> Result<Definition, String> {
    let relief_m = 3900.;
    let gravity_m_s2 = GRAVITY_M_S2;
    let climate = Climate {
        seed: seed ^ 0x3f01_8f92,
        equator_k: 299.,
        pole_k: 257.,
        lapse_k_per_km: 6.3,
        humidity: 0.5,
        wind_east_m_s: 6.,
        wind_north_m_s: 2.,
        gust_m_s: 5.,
        cell_m: 4500.,
        mixing_height_m: 11_500.,
    };
    let volcanoes = Volcanoes::of(
        Nature {
            radius_m: RADIUS_M,
            gravity_m_s2,
            air_kg_m3: 1.22,
            liquid: 0.5,
            age: 0.3,
        },
        Magma {
            viscosity_pa_s: 400_000.,
            supply: 0.68,
        },
    )?
    .map(|v| Volcanoes {
        largest_m: v.largest_m.min(40_000.),
        height_m: v.height_m.min(0.6 * relief_m),
        ..v
    });
    Ok(Definition {
        version: VERSION,
        seed,
        radius_m: RADIUS_M,
        spin_rad_s: SPIN_RAD_S,
        relief_m,
        range_m: 7100.,
        sea_fraction: 0.44,
        climate,
        air,
        grades: vec![],
        landform: Some(Shape {
            wear: 0.3,
            erosion: 0.8,
            gully_m: 1300.,
            strata_m: 110.,
            ridged: true,
            impacts: None,
            scarps: None,
            glaciers: Glaciers::of(
                Cold {
                    ice: Ice::WATER,
                    gravity_m_s2,
                    // Ice melts in summer.
                    equator_k: climate.equator_k + 2.,
                    pole_k: climate.pole_k + 9.,
                    lapse_k_per_km: climate.lapse_k_per_km,
                    snow_m: 0.5,
                    colder_k: 10.,
                },
                relief_m,
            )?,
            volcanoes,
            dunes: Dunes::of(
                Sand {
                    gravity_m_s2,
                    air_kg_m3: 1.22,
                    grain_m: 0.18e-3,
                    grain_kg_m3: 2650.,
                    wind_m_s: 14.6,
                    stirred_m: 1100.,
                    amount: 0.86,
                    turning: 0.27,
                },
                RADIUS_M,
            ),
            rivers: None,
            drained: false,
            shores: Some(Shores {
                level_m: SEA_M,
                reach_m: 24.,
                depth_m: 14.,
                beach: 0.62,
            }),
        }),
        roads: None,
        weather: Some(Systems {
            // Long enough to see one come and go.
            lifetime_s: 10_800.,
            ..Systems::temperate(40_000.)
        }),
        medium: None,
        globe: Some(Globe::default()),
        places: vec![],
        veil: None,
        facing: None,
        seasons: Some(Season {
            year_s: YEAR_S,
            ..Season::EARTH
        }),
    })
}
