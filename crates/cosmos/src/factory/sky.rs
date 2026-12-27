//! Clouds, haze and colour of thick air, from its gases and how warm it is.
//!
//! A vapour rises with the air, cools and condenses at the height where the air
//! can hold no more of it. Each substance does so on its own, so one planet can
//! have several kinds of cloud above each other.
use super::{Body, Climate, Gas, Kind, Liquid, Made, Spin, Stock, chance, planet::HOT_AIR_K};
use gravity_environment::{
    medium::Substance,
    planet::{Aloft, Aurora, Deck, Dust, Flow, Haze, Veil},
};
use rand::Rng;

/// Mean fall of temperature with height, as a share of that in rising dry air.
pub(super) const LAPSE: f64 = 0.65;

type Light = [f64; 3];

/// Colour of a thick cloud, in linear light.
const WATER: Light = [0.93, 0.94, 0.95];
const ICE: Light = [0.9, 0.93, 0.96];
const AMMONIA: Light = [0.9, 0.84, 0.72];
const METHANE: Light = [0.82, 0.88, 0.9];
const ACID: Light = [0.93, 0.83, 0.58];
const SULFUR: Light = [0.86, 0.66, 0.16];
const SALT: Light = [0.7, 0.68, 0.66];
const ROCK: Light = [0.42, 0.33, 0.27];
/// Smoke that sunlight makes from methane, brown, and from sulfur, yellow.
const TAR: Light = [0.78, 0.42, 0.1];
const YELLOW: Light = [0.9, 0.76, 0.34];

/// Temperature high above the ground, where air only cools by its own glow.
pub(super) fn upper_k(body: &Body) -> f64 {
    let ground_k = body.mean_k;
    let bare = body.place.bare_k * (1. - body.albedo).powf(0.25);
    (0.84 * bare).clamp(0.2 * ground_k, 0.9 * ground_k)
}

/// Pressure and temperature at a height over the mean ground.
fn at(body: &Body, height_m: f64) -> (f64, f64) {
    let air = body.air.as_ref().expect("only for bodies with air");
    let lapse = LAPSE * air.lapse_k_per_km * 1e-3;
    let (ground_k, cold_k) = (body.mean_k, upper_k(body));
    let turn_m = (ground_k - cold_k) / lapse;
    // Below, the temperature falls evenly, above it stays.
    let power = ground_k / (lapse * air.scale_height_m);
    let low = height_m.min(turn_m);
    let k = ground_k - lapse * low;
    let mut pa = air.pressure_pa * (k / ground_k).powf(power);
    if height_m > turn_m {
        pa *= (-(height_m - turn_m) * ground_k / (air.scale_height_m * cold_k)).exp();
    }
    (pa, k)
}

/// A vapour: what it is, its share of the air at the ground, the colour and the
/// share of the sky that its clouds take.
struct Vapour {
    of: Substance,
    share: f64,
    hue: Light,
    cover: f64,
}

impl Made {
    /// What hangs over the ground of a body with thick air.
    pub(super) fn veil(&self, body: &Body) -> Option<Veil> {
        let air = body.air.as_ref()?;
        if !body.kind.has_ground() || air.pressure_pa < 5000. {
            return None;
        }
        let mut dice = chance(self.settings.seed, body.id, "veil");
        let share = |gas| air.gases.get(&gas).copied().unwrap_or(0.);
        let ground_k = body.mean_k;
        let luck = dice.gen_range(0.75..1.25);

        let mut vapours = vec![];
        let mut add = |of, share: f64, hue, cover: f64| {
            if share > 0. {
                // Where air sinks the sky is clear, unless it boils below.
                let most = if cover > 0.9 { 1. } else { 0.78 };
                let cover = (cover * luck).clamp(0.02, most);
                vapours.push(Vapour {
                    of,
                    share,
                    hue,
                    cover,
                });
            }
        };
        // Over a sea the air is nearly full of its vapour. Over ice it is not,
        // and little of it gets far inland.
        let full = |l: Liquid, wet: f64| {
            let most = l.substance().vapour_pa(ground_k) / air.pressure_pa;
            (most * (0.45 + 0.35 * wet)).min(1.)
        };
        let wet = |sea: f64| 0.18 + 0.5 * sea;
        let water = match body.liquid {
            Some(Liquid::Water) => full(Liquid::Water, body.sea),
            _ if share(Gas::WaterVapour) > 0. => share(Gas::WaterVapour),
            _ if body.limits.water && body.ice > 0.05 => full(Liquid::Water, 0.),
            _ => 0.,
        };
        let sea = |l| if body.liquid == Some(l) { body.sea } else { 0. };
        let steam = share(Gas::WaterVapour) > 0.3;
        add(
            Substance::WATER,
            water,
            if ground_k < 262. { ICE } else { WATER },
            if steam { 0.95 } else { wet(sea(Liquid::Water)) },
        );
        for (gas, liquid, hue) in [
            (Gas::Ammonia, Liquid::Ammonia, AMMONIA),
            (Gas::Methane, Liquid::Methane, METHANE),
            (Gas::CarbonDioxide, Liquid::CarbonDioxide, ICE),
            (Gas::Nitrogen, Liquid::Nitrogen, METHANE),
        ] {
            // No air holds more than its warmth allows.
            let held = share(gas).min(full(liquid, sea(liquid)).max(0.));
            add(liquid.substance(), held, hue, 0.15 + 0.6 * sea(liquid));
        }
        // Sunlight turns sulfur dioxide and a little water into acid. Rain over
        // seas washes it out.
        let fumes = share(Gas::SulfurDioxide) > 0.001 || share(Gas::CarbonDioxide) > 0.5;
        let dry = body.liquid != Some(Liquid::Water) && !steam;
        // Heat splits it again.
        if fumes && dry && ground_k > 220. && upper_k(body) < 700. {
            let thick = (air.pressure_pa / 1e6).min(1.);
            add(Substance::SULFURIC_ACID, 2e-5, ACID, 0.25 + 0.9 * thick);
        }
        if share(Gas::SulfurDioxide) + share(Gas::HydrogenSulfide) > 0.01 {
            add(Substance::SULFUR, 3e-5, SULFUR, 0.35);
        }
        if ground_k > 800. {
            add(Substance::SALT, 2e-5, SALT, 0.4);
        }
        if body.liquid == Some(Liquid::Rock) {
            add(Substance::ROCK, full(Liquid::Rock, 1.), ROCK, 0.5);
        }

        let column = air.pressure_pa / body.gravity_m_s2;
        let mut decks: Vec<Deck> = vapours
            .iter()
            .filter_map(|v| self.deck(body, v, column))
            .collect();
        decks.sort_by(|a, b| a.base_m.total_cmp(&b.base_m));

        // Molecules over a square metre, against the Earth.
        let over = column / 10_330. * 0.028_97 / air.molar_kg;
        let scatter: f64 = air.gases.iter().map(|(g, s)| s * size(*g)).sum();
        let swallow = |c: usize| -> f64 {
            over * air.gases.iter().map(|(g, s)| s * tint(*g)[c]).sum::<f64>()
        };
        let h = air.scale_height_m;
        // Vapour of sodium, potassium and metal oxides makes hot giants the darkest
        // planets known, and leaves them a deep blue. The glow of the
        // ground leaks through thick air in red, as it does on Venus in infrared.
        let hot = ((body.place.bare_k - HOT_AIR_K) / 200.).clamp(0., 1.) * over.min(1.);
        let shines = ((ground_k - 1000.) / 1500.).clamp(0., 1.) * over.min(1.);
        Some(Veil {
            glow: [0.2, 0.05, 0.008].map(|v| v * shines * shines),
            decks,
            haze: self.haze(body, h, over),
            flow: Some(self.flow(body)),
            dust: self.dust(body, h),
            aurora: self.aurora(body),
            gas_m: h,
            scatters: [0.045, 0.098, 0.22].map(|v| v * over * scatter),
            swallows: std::array::from_fn(swallow),
            fumes: [0.95, 0.86, 0.52].map(|v| v * hot),
        })
    }

    /// Where this vapour turns into cloud, if anywhere.
    fn deck(&self, body: &Body, v: &Vapour, column: f64) -> Option<Deck> {
        const STEP: f64 = 0.02;
        let air = body.air.as_ref()?;
        let h = air.scale_height_m;
        let base = (0..400)
            .map(|i| (f64::from(i) + 0.5) * STEP * h)
            .find(|z| {
                let (pa, k) = at(body, *z);
                pa * v.share >= v.of.vapour_pa(k)
            })?;
        let (pa, base_k) = at(body, base);
        // It ends where most of the vapour is gone.
        let end = |z: &f64| {
            let (pa, k) = at(body, *z);
            v.of.vapour_pa(k) < 0.05 * pa * v.share || pa < 0.05 * air.pressure_pa.min(1e5)
        };
        let top = (1..60).map(|i| base + f64::from(i) * STEP * h).find(end);
        let top_m = top.unwrap_or(base + 0.8 * h).max(base + 0.04 * h);
        // A hundredth of the vapour above the base hangs there as drops of
        // about ten micrometres.
        let molar = 8.314_46 / v.of.gas_constant;
        let vapour = column * pa / air.pressure_pa * v.share * molar / air.molar_kg;
        let depth = 1500. * 0.01 * vapour / (v.of.liquid_kg_m3 * 1e-3);
        (depth > 0.02).then(|| Deck {
            substance: v.of,
            base_m: base,
            top_m,
            base_k,
            cover: v.cover,
            depth: depth.clamp(0.3, 80.),
            hue: v.hue,
            // Drops fall a few kilometres before they are gone, further in air
            // that is nearly full.
            lands: base < 0.3 * h,
        })
    }

    /// Winds. What turns fast, or is wide, has many belts (Rhines, 1975). What
    /// hardly turns has one great flow from the equator to each pole.
    fn flow(&self, body: &Body) -> Flow {
        let mut dice = chance(self.settings.seed, body.id, "flow");
        let days = body.spin_s.abs() / 86_400.;
        let wide = body.radius_m / 6.371e6;
        let belts = (6. * (wide / days).sqrt()).clamp(2., 18.);
        // Storms need air that turns and warmth that differs, and wet air feeds them.
        let fed = if body.liquid.is_some() { 1. } else { 0.4 };
        let uneven = ((body.equator_k - body.pole_k) / 40.).clamp(0.2, 1.);
        let turns = (2. / days).min(1.);
        let storms = 8. * fed * uneven * turns * dice.gen_range(0.3..1.4);
        Flow {
            seed: dice.r#gen(),
            belts,
            uneven: ((0.25 + 0.035 * belts) * dice.gen_range(0.5..1.6)).min(1.),
            storms: storms.round().clamp(0., 12.) as u8,
            // About as wide as the winds turn within a day.
            storm_rad: (0.19 * (6. / belts) * dice.gen_range(0.7..1.3)).clamp(0.06, 0.6),
            // Moist air rises under the star. Rock and salt boil off there and only
            // turn to cloud where the night cools them.
            noon: match (faces_star(body), body.mean_k > 800.) {
                (true, true) => -1.,
                (true, false) => 1.,
                _ => 0.,
            },
        }
    }

    /// Storms of dust on ground that has no sea to hold it down.
    fn dust(&self, body: &Body, h: f64) -> Option<Dust> {
        let air = body.air.as_ref()?;
        let bare = body.liquid.is_none() && body.ice < 0.3 && body.kind == Kind::Rock;
        // Under very thick air the wind at the ground only creeps.
        if !bare || air.pressure_pa > 1.5e6 {
            return None;
        }
        let mut dice = chance(self.settings.seed, body.id, "dust");
        // In some years a storm grows until it covers all.
        let cover = if dice.gen_bool(0.2) {
            0.95
        } else {
            dice.gen_range(0.05..0.6)
        };
        Some(Dust {
            top_m: 1.5 * h,
            depth: dice.gen_range(1.5..6.),
            cover,
            hue: match body.stock {
                Some(Stock::Carbon) => [0.16, 0.14, 0.13],
                Some(Stock::Sulfur) => [0.72, 0.56, 0.2],
                Some(Stock::Chlorine) => [0.78, 0.75, 0.68],
                _ => [0.68, 0.4, 0.2],
            },
        })
    }

    /// A field from a molten core that turns, a star that blows, and a gas to shine.
    fn aurora(&self, body: &Body) -> Option<Aurora> {
        let air = body.air.as_ref()?;
        let days = body.spin_s.abs() / 86_400.;
        let core = body.activity * (body.mass_kg / super::EARTH_KG).sqrt() / days.max(0.3).sqrt();
        if core < 0.12 {
            return None;
        }
        let mut dice = chance(self.settings.seed, body.id, "aurora");
        let share = |gas| air.gases.get(&gas).copied().unwrap_or(0.);
        // Sunlight and wind of a star both thin out with distance.
        let wind = body.place.light.clamp(0.02, 30.).powf(0.35);
        let (lean, side) = (
            dice.gen_range(0.05..0.5f64),
            dice.gen_range(0.0..std::f64::consts::TAU),
        );
        let hue = [
            (share(Gas::Oxygen) * 5., [0.18, 1., 0.32]),
            (share(Gas::CarbonDioxide), [0.32, 0.5, 1.]),
            (share(Gas::Nitrogen) * 0.6, [0.55, 0.3, 1.]),
            (share(Gas::Hydrogen) * 1.5, [1., 0.25, 0.5]),
            (share(Gas::SulfurDioxide) * 2., [0.3, 0.7, 1.]),
            (share(Gas::Chlorine) * 2., [0.75, 1., 0.3]),
            (0.01, [1., 0.6, 0.5]),
        ];
        let all: f64 = hue.iter().map(|h| h.0).sum();
        let strong = (0.14 * wind * dice.gen_range(0.3..1.6)).min(0.6);
        Some(Aurora {
            axis: [lean.sin() * side.cos(), lean.sin() * side.sin(), lean.cos()],
            // A strong wind pushes the ring towards the equator.
            ring_rad: (0.34 * (wind / core.max(0.1)).powf(0.3)).clamp(0.2, 0.9),
            wide_rad: 0.07,
            glow: std::array::from_fn(|c| {
                (strong * hue.iter().map(|(s, l)| s * l[c]).sum::<f64>() / all).min(1.)
            }),
        })
    }

    /// Smoke from sunlight on the gases.
    fn haze(&self, body: &Body, h: f64, over: f64) -> Option<Haze> {
        let air = body.air.as_ref()?;
        let share = |gas| air.gases.get(&gas).copied().unwrap_or(0.);
        let luck = chance(self.settings.seed, body.id, "haze").gen_range(-1.0..1.0f64);
        // How hard the star shines in the far ultraviolet, and how soon smoke
        // clumps and falls, differ far more between worlds than their gases do.
        let luck = (1.3 * luck).exp();
        // Oxygen burns it, water washes it out, and hydrogen stops the chains
        // from growing.
        let clean = 1. + 200. * share(Gas::Oxygen) + 6. * share(Gas::Hydrogen);
        let washed = if body.liquid == Some(Liquid::Water) {
            0.25
        } else {
            1.
        };
        let light = body.place.light.clamp(0.005, 2.).powf(0.15);
        let tar = share(Gas::Methane) + 0.1 * share(Gas::CarbonMonoxide);
        let tar = 5. * (tar / 0.05).sqrt() * over.min(1.4).sqrt() * light * washed / clean;
        let sulfur = share(Gas::SulfurDioxide) + share(Gas::HydrogenSulfide);
        // Sulfur stays a vapour where the air above is not cold enough.
        let cold = 1. / (1. + (upper_k(body) / 265.).powi(8));
        let sulfur = 4. * (sulfur / 0.25).sqrt() * light * cold / clean;
        let all = (tar + sulfur) * luck;
        // It comes from above, and stays where the air is thin and cold.
        if all <= 0.05 || body.climate == Climate::Molten {
            return None;
        }
        let mut dice = chance(self.settings.seed, body.id, "hood");
        // One great flow carries smoke to the pole that has winter: Titan. Where
        // many belts stand in its way it stays where the sun makes it.
        let carried = body.spin_s.abs() > 3. * 86_400.;
        let tilt = body.seasons.tilt_deg;
        let season = dice.gen_range(-1.0..1.0) * (tilt.to_radians().sin().abs() + 0.15);
        let poles = [season, -season].map(|s: f64| {
            if carried {
                (0.6 + 3. * s).max(-0.5)
            } else {
                (-0.75 + 0.8 * s).clamp(-1., 0.)
            }
        });
        let hue: Light =
            std::array::from_fn(|c| (tar * TAR[c] + sulfur * YELLOW[c]) / (tar + sulfur));
        // Smoke that floats for long under a harsh star cooks from cream over
        // orange to a dark brick red, and with little hydrogen left to soot.
        let cooked = dice.gen_range(0.35..2.1) * light.max(0.6);
        let soot = if body.stock == Some(Stock::Carbon) {
            0.45
        } else {
            1.
        };
        let hue = hue.map(|v| v.powf(cooked) * soot);
        Some(Haze {
            poles,
            // Small grains far up scatter blue light. Below them warm air is clear.
            aloft: (all > 0.25).then(|| Aloft {
                height_m: h * dice.gen_range(7.0..12.0),
                shine: dice.gen_range(0.25..0.9),
                hue: std::array::from_fn(|c| 0.4 * hue[c] + 0.6 * [0.45, 0.55, 0.9][c]),
            }),
            base_m: 0.,
            top_m: 6. * h,
            depth: [0.55, 1., 1.9].map(|c| c * all),
            hue,
        })
    }
}

/// Whether its star never moves in its sky.
pub(super) fn faces_star(body: &Body) -> bool {
    body.spin == Spin::Locked && body.parent.is_none()
}

/// How well a molecule scatters light, against the air of the Earth.
fn size(gas: Gas) -> f64 {
    match gas {
        Gas::Hydrogen => 0.21,
        Gas::Helium => 0.015,
        Gas::Methane => 2.1,
        Gas::Ammonia => 1.7,
        Gas::WaterVapour => 0.7,
        Gas::Nitrogen | Gas::Oxygen | Gas::Argon => 1.,
        Gas::CarbonMonoxide => 1.25,
        Gas::CarbonDioxide => 2.4,
        Gas::SulfurDioxide => 4.8,
        Gas::HydrogenSulfide => 4.5,
        Gas::Chlorine => 7.,
        Gas::Sodium => 0.,
    }
}

/// Depth of what a gas swallows, for as many molecules as the Earth has.
fn tint(gas: Gas) -> Light {
    match gas {
        Gas::Methane => [1.2, 0.16, 0.01],
        Gas::Chlorine => [0.05, 0.9, 9.],
        Gas::SulfurDioxide => [0., 0.02, 0.25],
        Gas::Sodium => [0.3, 0.5, 0.],
        _ => [0.; 3],
    }
}

/// Colour of a deep sea, in linear light.
pub(super) fn sea(body: &Body) -> Option<Light> {
    Some(match body.liquid? {
        Liquid::Water if body.stock == Some(Stock::Sulfur) => [0.05, 0.075, 0.03],
        Liquid::Water if body.stock == Some(Stock::Chlorine) => [0.035, 0.085, 0.05],
        Liquid::Water => [0.012, 0.04, 0.075],
        // Tar from the sky floats in it.
        Liquid::Methane | Liquid::Ethane if body.kind == Kind::Ice => [0.02, 0.014, 0.008],
        Liquid::Methane | Liquid::Ethane => [0.035, 0.022, 0.012],
        Liquid::Nitrogen => [0.05, 0.065, 0.08],
        Liquid::Ammonia => [0.03, 0.05, 0.085],
        Liquid::CarbonDioxide => [0.05, 0.075, 0.08],
        // Yellow just above melting, dark red when hotter.
        Liquid::Sulfur if body.mean_k < 440. => [0.5, 0.3, 0.03],
        Liquid::Sulfur => [0.2, 0.03, 0.012],
        Liquid::Rock => [0.95, 0.2, 0.03],
    })
}
