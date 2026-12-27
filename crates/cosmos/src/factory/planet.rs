//! The planet step, used for every round body a player can go to. Star and orbit
//! give [`Place`]. Place and mass give [`Limits`]. A body is made within them.
use super::air::{ground_k, thermostat_pa};
use super::tides::{Kin, heat_w_m2 as tide_w_m2};
use super::{
    AU_KM, Air, BodySettings, EARTH_KG, EARTH_M, G, GY_S, Gas, Liquid, RingSettings, SUN_KG,
    Seasons, Star, Stock, chance, season,
};
use gravity_environment::planet::{Facing, polar};
use rand::Rng;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

/// What the bulk of a body is. The surface is a separate matter, see [`Climate`].
#[derive(Clone, Copy, Debug, Eq, PartialEq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Kind {
    /// Mostly core, as Mercury.
    Iron,
    /// Stone over a metal core: Earth, Mars, the Moon, Io.
    Rock,
    /// Stone under a sea without any land.
    Ocean,
    /// Half ice, half stone: Ganymede, Titan, Pluto.
    Ice,
    /// A small core under deep hydrogen, common around other stars.
    GasDwarf,
    /// Uranus, Neptune.
    IceGiant,
    /// Jupiter, Saturn.
    GasGiant,
}
impl Kind {
    pub fn has_ground(self) -> bool {
        self <= Kind::Ice
    }
    /// Masses that this kind can have, in Earths.
    pub fn masses(self) -> [f64; 2] {
        match self {
            Kind::Iron | Kind::Rock => [1e-6, 12.],
            Kind::Ocean => [0.05, 12.],
            Kind::Ice => [1e-6, 10.],
            Kind::GasDwarf => [1.5, 25.],
            Kind::IceGiant => [8., 60.],
            Kind::GasGiant => [30., 4132.],
        }
    }
    /// Radius for a mass, both in Earths.
    pub(super) fn radius(self, mass: f64, bare_k: f64) -> f64 {
        let stone = if mass > 0.05 {
            mass.powf(0.27)
        } else {
            0.445 * (mass / 0.05).cbrt()
        };
        // Hydrogen swells close to a star.
        let hot = 1. + 0.3 * ((bare_k - 1000.) / 1000.).clamp(0., 1.);
        match self {
            Kind::Iron => 0.82 * stone,
            Kind::Rock => stone,
            Kind::Ocean => 1.1 * stone,
            Kind::Ice => 1.2 * stone,
            Kind::GasDwarf => 2.4 * (mass / 6.).powf(0.3) * hot,
            Kind::IceGiant => 3.9 * (mass / 16.).powf(0.25) * hot,
            Kind::GasGiant if mass < 318. => 11. * (mass / 318.).powf(0.15) * hot,
            Kind::GasGiant => 11. * (mass / 318.).powf(-0.04) * hot,
        }
    }
}

/// The state of the surface that follows from place, mass and air.
#[derive(Clone, Copy, Debug, Eq, PartialEq, PartialOrd, Ord, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Climate {
    /// No ground to stand on.
    Gas,
    /// Seas of molten rock.
    Molten,
    /// No air: craters, dust and black sky.
    Airless,
    /// A trace of air, enough for dust and frost.
    Thin,
    /// Thick air, no liquid, hot: Venus.
    Greenhouse,
    /// Air without open water.
    Dry,
    /// Air and open water.
    Temperate,
    /// Air over frozen water.
    Frozen,
    /// Seas of something else than water, though it is not very cold.
    Foreign,
    /// So cold that methane or nitrogen is the liquid.
    Cryogenic,
}

/// From this warmth at a star on, air holds the vapour of sodium and potassium.
pub(super) const HOT_AIR_K: f64 = 750.;

#[derive(Clone, Copy, Debug, Eq, PartialEq, PartialOrd, Ord, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Zone {
    /// Water boils away into space.
    Hot,
    Habitable,
    Cold,
    /// Ice was solid while the planets formed.
    Icy,
}

/// What the star gives at one distance.
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub struct Place {
    pub au: f64,
    pub zone: Zone,
    /// Sunlight at the Earth is 1.
    pub light: f64,
    /// Light that strips air, summed over the star's youth. The Earth got 1.
    pub stripping: f64,
    /// Mean temperature of a black ball.
    pub bare_k: f64,
}
impl Place {
    pub fn around_star(star: &Star, distance_km: f64) -> Result<Self, String> {
        let au = distance_km / AU_KM;
        if !(1e-4..=1e4).contains(&au) {
            return Err("distance from the star outside model range".into());
        }
        if distance_km * 1e3 < 1.5 * star.radius_sun * super::SUN_M {
            return Err("inside its star".into());
        }
        let light = star.light(au);
        Ok(Self {
            au,
            zone: match au {
                d if d < star.water_au[0] => Zone::Hot,
                d if d < star.water_au[1] => Zone::Habitable,
                d if d < star.frost_au => Zone::Cold,
                _ => Zone::Icy,
            },
            light,
            // Small stars give off more of their light as X-rays (Zahnle and
            // Catling, 2017).
            stripping: star.young_luminosity_sun.powf(0.4) / (au * au),
            // The sky itself has 2.7 K, which matters around a black hole.
            bare_k: (278.3f64.powi(4) * light + 2.7f64.powi(4)).powf(0.25),
        })
    }
}

/// What a body of this mass can be at this place.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Limits {
    pub kinds: Vec<Kind>,
    /// Escape speed to the fourth power over stripping light, km⁴/s⁴. Below
    /// 1,000 no air stays, above 2,500 thick air does. Mars has 1,500.
    pub hold: f64,
    pub air_max_pa: f64,
    /// Whether water can stay at all, as a sea or as ice.
    pub water: bool,
    /// Whether ground life as on the Earth has had the time and warmth to start.
    pub life: bool,
}
impl Limits {
    pub fn of(star: &Star, place: &Place, mass_earth: f64, escape_m_s: f64) -> Self {
        let hold = (escape_m_s / 1e3).powi(4) / place.stripping.max(1e-12);
        let kinds = [
            Kind::Iron,
            Kind::Rock,
            Kind::Ocean,
            Kind::Ice,
            Kind::GasDwarf,
            Kind::IceGiant,
            Kind::GasGiant,
        ]
        .into_iter()
        .filter(|kind| {
            let [least, most] = kind.masses();
            (least..=most).contains(&mass_earth)
                && match kind {
                    Kind::Iron => place.zone < Zone::Icy,
                    Kind::Ocean => place.zone > Zone::Hot && hold > 1000.,
                    Kind::Ice => place.bare_k < 210.,
                    // Close in, a small core loses its hydrogen.
                    Kind::GasDwarf => hold > 4000.,
                    Kind::IceGiant => hold > 20_000.,
                    _ => true,
                }
        })
        .collect();
        Self {
            kinds,
            hold,
            air_max_pa: match hold {
                h if h < 1000. => 1.,
                h if h < 2500. => 5000.,
                _ => 3e7,
            },
            water: place.zone > Zone::Hot,
            life: place.zone == Zone::Habitable
                && hold > 2500.
                && star.age_gy > 0.5
                && star.stage == super::Stage::MainSequence,
        }
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Spin {
    Free,
    /// One face always towards the star, or towards the planet for a moon.
    Locked,
    /// Three turns in two orbits, as Mercury.
    ThreeToTwo,
}

/// A finished planet or moon at true size.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Body {
    pub id: u16,
    /// The planet of a moon.
    pub parent: Option<u16>,
    pub name: String,
    pub kind: Kind,
    pub climate: Climate,
    pub place: Place,
    pub limits: Limits,
    pub mass_kg: f64,
    pub radius_m: f64,
    pub gravity_m_s2: f64,
    pub escape_m_s: f64,
    pub distance_m: f64,
    pub orbit_s: f64,
    pub spin: Spin,
    /// One turn against the stars. Negative turns backwards.
    pub spin_s: f64,
    /// Against its own orbit.
    pub tilt_deg: f64,
    /// Against the star.
    pub seasons: Seasons,
    pub albedo: f64,
    pub mean_k: f64,
    /// Means of the year at the height of the plains.
    pub equator_k: f64,
    pub pole_k: f64,
    /// From the coldest to the warmest hour of a day.
    pub swing_k: f64,
    pub air: Option<Air>,
    pub stock: Option<Stock>,
    pub liquid: Option<Liquid>,
    /// Share of the ground under that liquid, and under ice.
    pub sea: f64,
    pub ice: f64,
    pub life: bool,
    pub activity: f64,
    /// How far tides once split its crust, 0 to 1. The moon may be cold today.
    pub kneaded: f64,
    /// Share of the craters of the Moon that wind, rain and lava left.
    pub craters: f64,
    pub rings: Option<RingSettings>,
    /// Settings outside the limits, with the reason that was given.
    pub exceptions: Vec<String>,
}

/// The densest air that the flight model takes.
pub(super) const MOST_KG_M3: f64 = 100.;

fn range(what: &str, value: Option<f64>, least: f64, most: f64) -> Result<(), String> {
    match value {
        Some(v) if !(least..=most).contains(&v) => {
            Err(format!("{what} must be from {least} to {most}, not {v}"))
        }
        _ => Ok(()),
    }
}

impl Body {
    pub(super) fn of(
        set: &BodySettings,
        star: &Star,
        place: &Place,
        (parent, kin): (Option<&Body>, Kin),
        seed: u64,
        id: u16,
    ) -> Result<Self, String> {
        if set.name.is_empty() || set.name.len() > 64 {
            return Err("a body needs a name of up to 64 bytes".into());
        }
        range("mass_earth", Some(set.mass_earth), 1e-6, 4132.)?;
        range("eccentricity", Some(set.orbit.eccentricity), 0., 0.9)?;
        range(
            "inclination_deg",
            Some(set.orbit.inclination_deg),
            -180.,
            180.,
        )?;
        range("node_deg", Some(set.orbit.node_deg), -360., 360.)?;
        range("phase_deg", Some(set.orbit.phase_deg), -360., 360.)?;
        range("radius_km", set.radius_km, 100., 200_000.)?;
        range("water", set.water, 0., 0.7)?;
        range("tilt_deg", set.tilt_deg, 0., 180.)?;
        range("near_phase", set.near_phase, 0., 1.)?;
        range("albedo", set.albedo, 0., 0.95)?;
        range("mean_k", set.mean_k, 2., 5000.)?;
        range("activity", set.activity, 0., 1.)?;
        range("spin_h", set.spin_h.map(f64::abs), 1., 1e6)?;

        let mass_kg = set.mass_earth * EARTH_KG;
        let size = |kind: Kind| {
            set.radius_km
                .map_or(EARTH_M * kind.radius(set.mass_earth, place.bare_k), |km| {
                    km * 1e3
                })
        };
        let speed = |kind: Kind| (2. * G * mass_kg / size(kind)).sqrt();
        let limits_of = |kind| Limits::of(star, place, set.mass_earth, speed(kind));
        let mut dice = chance(seed, id, "body");
        let drawn_water = 10f64.powf(dice.gen_range(-4.6..-2.));
        let kind = set.kind.unwrap_or_else(|| {
            let deep = match set.water {
                Some(water) => water > 0.002,
                None => place.zone == Zone::Habitable && drawn_water > 0.002,
            };
            let wish = match set.mass_earth {
                m if m > 40. => Kind::GasGiant,
                m if m > 10. => Kind::IceGiant,
                m if m > 2.5 => Kind::GasDwarf,
                _ if place.zone == Zone::Icy => Kind::Ice,
                _ if deep => Kind::Ocean,
                _ => Kind::Rock,
            };
            if limits_of(wish).kinds.contains(&wish) {
                wish
            } else {
                Kind::Rock
            }
        });
        let radius_m = size(kind);
        let gravity_m_s2 = G * mass_kg / (radius_m * radius_m);
        let escape_m_s = speed(kind);
        let limits = limits_of(kind);

        let mut outside = vec![];
        if let Some(km) = set.radius_km {
            let usual = EARTH_M * kind.radius(set.mass_earth, place.bare_k) / 1e3;
            if !(0.75..=1.35).contains(&(km / usual)) {
                outside.push(format!(
                    "a radius of {km} km where about {usual:.0} km is usual"
                ));
            }
        }
        if !limits.kinds.contains(&kind) {
            outside.push(format!("{kind:?} of this mass at {:.0} K", place.bare_k));
        }
        if set.water.is_some_and(|w| w > 0.) && !limits.water {
            outside.push("water this close to the star".into());
        }
        if set.life == Some(true) && !limits.life {
            outside.push("life outside the habitable zone, or around this star".into());
        }
        if kind.has_ground()
            && let Some(air) = &set.air
            && air.pressure_pa > limits.air_max_pa
        {
            outside.push(format!(
                "{:.0} Pa of air where at most {:.0} Pa stays",
                air.pressure_pa, limits.air_max_pa
            ));
        }

        // Orbit and tides.
        let distance_m = set.orbit.distance_km * 1e3;
        let host_kg = parent.map_or(star.mass_sun * SUN_KG, |p| p.mass_kg);
        if let Some(p) = parent {
            // Half of the reach of the planet is safe for a moon that goes round
            // with it.
            let reach = p.distance_m * (p.mass_kg / (3. * star.mass_sun * SUN_KG)).cbrt();
            if mass_kg >= p.mass_kg / 8. {
                return Err(format!("a moon must be lighter than 1/8 of {}", p.name));
            }
            let torn = 1.26 * p.radius_m * (p.density() / density(mass_kg, radius_m)).cbrt();
            let far = set.orbit.eccentricity;
            if distance_m * (1. - far) < torn.max(1.05 * p.radius_m)
                || distance_m * (1. + far) > 0.5 * reach
            {
                return Err(format!(
                    "a moon here must stay {:.0} to {:.0} km from its planet",
                    torn.max(1.05 * p.radius_m) / 1e3,
                    0.5 * reach / 1e3
                ));
            }
        }
        let turn = std::f64::consts::TAU;
        let orbit_s = turn * (distance_m.powi(3) / (G * (host_kg + mass_kg))).sqrt();
        let lock_s = {
            let start = turn / (13. * 3600.);
            let inertia = 0.4 * mass_kg * radius_m * radius_m;
            // Q / k2: stone about 300, gas about 1e5.
            let stiff = if kind.has_ground() { 330. } else { 1e5 };
            start * distance_m.powi(6) * inertia * stiff
                / (3. * G * host_kg * host_kg * radius_m.powi(5))
        };
        let spin = match set.spin_h {
            // Written out as measured, it must stay locked at any scale.
            Some(h) if (3600. * h / orbit_s - 1.).abs() < 0.01 => Spin::Locked,
            Some(_) => Spin::Free,
            None if lock_s > star.age_gy * GY_S => Spin::Free,
            None if parent.is_none() && set.orbit.eccentricity > 0.1 => Spin::ThreeToTwo,
            None => Spin::Locked,
        };
        let free_h = if kind.has_ground() {
            dice.gen_range(8.0..40.)
        } else {
            dice.gen_range(9.0..18.)
        };
        let spin_s = match spin {
            Spin::Locked => orbit_s,
            Spin::ThreeToTwo => orbit_s / 1.5,
            Spin::Free => 3600. * set.spin_h.unwrap_or(free_h),
        };
        let share = (turn / spin_s).powi(2) * radius_m / gravity_m_s2;
        if share > 0.9 {
            return Err(format!(
                "one turn in {:.1} h would tear it apart",
                spin_s.abs() / 3600.
            ));
        }
        let drawn_tilt = dice.gen_range(0.0f64..6.).powi(2);
        let tilt_deg = set
            .tilt_deg
            .unwrap_or_else(|| season::tilt(kind, spin, drawn_tilt, seed, id));
        let seasons = Seasons::of(set, star, parent, tilt_deg, distance_m, (seed, id));

        // Heat from below: what is left of the start, and tides. A cold moon, which
        // counts for locking above, is stiffer.
        let tide = tide_w_m2(orbit_s, radius_m, set.orbit.eccentricity);
        // Ice gives way at a third of the heat that rock needs.
        let soft = if kind == Kind::Ice { 2. * tide } else { 0. };
        let left = 0.09 * set.mass_earth.powf(0.46) * (0.17 * (4.57 - star.age_gy)).exp();
        // A large moon that runs backwards was caught, and the tides that made its
        // orbit round melted it not long ago: Triton. That heat has left the ground
        // but still moves it.
        let caught = parent.is_some() && set.orbit.inclination_deg > 90. && radius_m > 5e5;
        let caught = if caught { 0.1 } else { 0. };
        let heat_w_m2 = if kind.has_ground() { left + tide } else { 0. };
        let activity = set.activity.unwrap_or({
            let moves = heat_w_m2 + caught + soft;
            moves / (moves + 0.06)
        });

        // Air, water and warmth.
        let water = set.water.unwrap_or(match kind {
            Kind::Ice => 0.4,
            Kind::Ocean => drawn_water.max(0.005),
            Kind::Rock if place.zone == Zone::Habitable => drawn_water,
            Kind::Rock if limits.water => 1e-5,
            _ => 0.,
        });
        // The Earth covers 0.7 with 0.00023.
        let cover = if water < 1e-5 {
            0.
        } else {
            (0.7 * (water / 0.00023).powf(0.3)).min(1.)
        };
        let goal_k = dice.gen_range(281.0..292.);
        let thick = 10f64.powf(dice.gen_range(-0.3..0.4));
        let guess = |albedo: f64| {
            (place.bare_k.powi(4) * (1. - albedo) + heat_w_m2 / 5.670_4e-8).powf(0.25)
        };
        let life_wish = set
            .life
            .unwrap_or(limits.life && cover > 0. && dice.gen_bool(0.5));
        let auto_air = || -> (f64, BTreeMap<Gas, f64>) {
            use Gas::*;
            let all = |list: &[(Gas, f64)]| list.iter().copied().collect::<BTreeMap<_, _>>();
            let nitrogen = |k: f64, most: f64| most.min(0.5 * Liquid::Nitrogen.vapour_pa(k));
            match kind {
                Kind::GasGiant => {
                    return (
                        1e5,
                        all(&[(Hydrogen, 0.86), (Helium, 0.137), (Methane, 0.003)]),
                    );
                }
                Kind::IceGiant => {
                    return (
                        1e5,
                        all(&[(Hydrogen, 0.81), (Helium, 0.165), (Methane, 0.025)]),
                    );
                }
                Kind::GasDwarf => {
                    return (
                        1e5,
                        all(&[(Hydrogen, 0.8), (Helium, 0.15), (WaterVapour, 0.05)]),
                    );
                }
                _ => {}
            }
            let cold = guess(0.3);
            if cold > 1100. {
                return (10., all(&[(Sodium, 1.)]));
            }
            if limits.hold < 1000. || cold > 60. && limits.hold < 2500. && place.zone == Zone::Icy {
                return (0., BTreeMap::new());
            }
            if limits.hold < 2500. {
                return if cold < 60. {
                    (
                        nitrogen(cold, 20.),
                        all(&[(Nitrogen, 0.99), (Methane, 0.01)]),
                    )
                } else {
                    (
                        600. * thick,
                        all(&[(CarbonDioxide, 0.96), (Nitrogen, 0.04)]),
                    )
                };
            }
            if let Some(stock) = set.stock {
                let (usual_pa, gases) = stock.air(cold);
                return (usual_pa * thick * set.mass_earth.min(4.), all(gases));
            }
            match place.zone {
                Zone::Hot => (
                    9e6 * set.mass_earth * thick,
                    all(&[(CarbonDioxide, 0.965), (Nitrogen, 0.035)]),
                ),
                _ if cold < 120. => (
                    nitrogen(cold, 1.4e5 * thick),
                    all(&[(Nitrogen, 0.95), (Methane, 0.05)]),
                ),
                Zone::Habitable if cover > 0. => {
                    let base = 1e5 * set.mass_earth.min(3.) * thick;
                    let carbon = thermostat_pa(guess(0.3), goal_k, gravity_m_s2, cover);
                    let oxygen = if life_wish { 0.21 } else { 0. };
                    (
                        base + carbon,
                        all(&[
                            (Nitrogen, base * (1. - oxygen)),
                            (Oxygen, base * oxygen),
                            (CarbonDioxide, carbon),
                        ]),
                    )
                }
                _ => (2e4 * thick, all(&[(CarbonDioxide, 0.6), (Nitrogen, 0.4)])),
            }
        };
        let (mut pressure_pa, mut gases) = match &set.air {
            Some(air) => {
                range("air.pressure_pa", Some(air.pressure_pa), 0., 1e8)?;
                (air.pressure_pa, air.gases.clone())
            }
            None => {
                let (pressure_pa, gases) = auto_air();
                let most = if kind.has_ground() {
                    limits.air_max_pa
                } else {
                    1e5
                };
                (pressure_pa.min(most), gases)
            }
        };
        let sum: f64 = gases.values().sum();
        if gases.values().any(|s| !(0. ..=1e9).contains(s)) || pressure_pa > 0. && sum <= 0. {
            return Err("air needs gases with positive shares".into());
        }
        gases.retain(|_, share| {
            *share /= sum;
            *share > 0.
        });
        let haze = gases.get(&Gas::CarbonDioxide).copied().unwrap_or(0.) * pressure_pa > 1e6;
        let albedo = set.albedo.unwrap_or(match kind {
            k if !k.has_ground() => 0.33,
            // Metal vapour keeps hot air dark, and no droplet lasts there.
            _ if haze && place.bare_k > HOT_AIR_K => 0.15,
            _ if haze => 0.75,
            Kind::Ice if pressure_pa > 1e4 => 0.25,
            // Frost of nitrogen and methane comes back every winter.
            Kind::Ice if pressure_pa > 0. && place.bare_k < 65. => 0.65,
            // Old ice is dark with dust. Heat from below and snow from a sister
            // moon make it bright again.
            Kind::Ice => {
                let luck = chance(seed, id, "albedo").gen_range(0.7..1.3);
                let fresh = 0.75 * (activity - 0.25).max(0.) + 0.2 * kin.kneaded;
                (luck * 0.14 + fresh + 0.45 * kin.snow).min(0.82)
            }
            _ if set.water.is_some_and(|w| w > 0.02) && place.bare_k < 200. && activity > 0.4 => {
                0.6
            }
            _ if pressure_pa < 100. => 0.12,
            _ if pressure_pa < 5000. => 0.25,
            _ => 0.3,
        });
        let bare_k = guess(albedo);
        let model = |pressure_pa: f64, gases: &BTreeMap<Gas, f64>| {
            if kind.has_ground() {
                ground_k(bare_k, pressure_pa, gases, gravity_m_s2, cover)
            } else {
                // Heat from within, at the 1 bar level.
                (1.5 * bare_k).max(65.)
            }
        };
        let mean = |pressure_pa: f64, gases: &BTreeMap<Gas, f64>| {
            set.mean_k.unwrap_or_else(|| model(pressure_pa, gases))
        };
        let make_air = |pressure_pa, mean_k, gases: &BTreeMap<Gas, f64>| {
            Air::of(pressure_pa, gases.clone(), mean_k, gravity_m_s2)
        };
        if set.air.is_none() && set.stock.is_some() && kind.has_ground() && pressure_pa > 0. {
            // What is too much for this warmth snows out and lies on the ground.
            for _ in 0..30 {
                let k = mean(pressure_pa, &gases);
                let held: BTreeMap<Gas, f64> = gases
                    .iter()
                    .map(|(gas, share)| {
                        let most = gas
                            .freezes()
                            .map_or(f64::INFINITY, |s| 0.8 * s.vapour_pa(k));
                        (*gas, (share * pressure_pa).min(most))
                    })
                    .collect();
                let sum: f64 = held.values().sum();
                if sum > 0.999 * pressure_pa || sum <= 0. {
                    break;
                }
                // Half way, so that it settles.
                pressure_pa = 0.5 * (pressure_pa + sum);
                gases = held.into_iter().map(|(g, p)| (g, p / sum)).collect();
            }
        }
        if set.air.is_none() && pressure_pa > 0. {
            // Ships can fly in no denser air than this.
            for _ in 0..20 {
                let dense = make_air(pressure_pa, mean(pressure_pa, &gases), &gases).density_kg_m3;
                if dense > MOST_KG_M3 {
                    pressure_pa *= 0.95 * MOST_KG_M3 / dense;
                }
            }
        }
        let mean_k = mean(pressure_pa, &gases);
        if let Some(k) = set.mean_k {
            let usual = model(pressure_pa, &gases);
            if !(0.75..=1.35).contains(&(k / usual)) {
                outside.push(format!("a mean of {k} K where about {usual:.0} K follows"));
            }
        }
        let air = (pressure_pa > 0.).then(|| make_air(pressure_pa, mean_k, &gases));

        // The more air, the more even: from pole to equator and from day to night.
        let even = (pressure_pa / 600.).sqrt();
        let noon_k = 1.41 * bare_k;
        let night_k = 95. * (noon_k / 390.).powf(0.2);
        let slow = (spin_s.abs() / 86_400.).clamp(0.3, 4.).sqrt();
        let day = if spin == Spin::Locked && parent.is_none() {
            4.
        } else {
            slow
        };
        let swing_k = (noon_k - night_k.min(0.8 * noon_k)) * (day / (day + even));
        // The Earth comes out at 300 K and 257 K, as in the balance of North.
        let spread = mean_k * 0.24 * seasons.contrast() / (1. + 0.0036 * even * even);
        let (equator_k, pole_k) = (mean_k + 0.35 * spread, mean_k - 0.65 * spread);

        // One side that always sees the star can hold a sea while the rest is frozen.
        let facing = (spin == Spin::Locked && parent.is_none())
            .then(|| super::ground::noon_and_night(mean_k, swing_k));
        let warmest_k = facing.map_or(equator_k.max(pole_k), |f| f[0]);
        let liquid = if !kind.has_ground() {
            None
        } else if mean_k > 1400. || warmest_k > 1650. {
            Some(Liquid::Rock)
        } else if cover > 0. && Liquid::Water.stays(warmest_k, pressure_pa) {
            Some(Liquid::Water)
        } else {
            [
                (Liquid::Ammonia, Gas::Ammonia),
                (Liquid::CarbonDioxide, Gas::CarbonDioxide),
                (Liquid::Sulfur, Gas::SulfurDioxide),
                (Liquid::Methane, Gas::Methane),
                (Liquid::Ethane, Gas::Methane),
                (Liquid::Nitrogen, Gas::Nitrogen),
            ]
            .into_iter()
            .find(|(l, gas)| {
                l.stays(mean_k, pressure_pa)
                    && air.as_ref().is_some_and(|a| a.gases.get(gas) > Some(&0.01))
            })
            .map(|(l, _)| l)
        };
        // Seas freeze from the poles.
        // On a world that lies on its side, from the equator.
        let cold_k = pole_k.min(equator_k);
        let on = |ice: &dyn Fn(f64, f64) -> f64| match facing {
            // Every slice of a ball across its axis has the same area.
            Some([noon_k, night_k]) => {
                let slices = (0..40).map(|i| f64::from(i) / 20. - 0.975);
                let warm = slices.map(|x| Facing { noon_k, night_k }.at(x));
                warm.map(|k| ice(k, k)).sum::<f64>() / 40.
            }
            None => seasons.over([equator_k, pole_k], ice),
        };
        let (floes, sheets) = (
            on(&|k, _| polar::pack(k).share),
            on(&|k, warmest| polar::sheet(k, warmest)),
        );
        let (sea, ice) = match liquid {
            Some(Liquid::Water) => (cover, cover * floes + (1. - cover) * sheets),
            Some(Liquid::Rock) => (0.6, 0.),
            // Little of it lies in the open on Titan.
            Some(_) if set.stock.is_none() => (0.02 * thick, 1.),
            Some(_) => {
                let sea = chance(seed, id, "sea").gen_range(0.08..0.7);
                (sea, if kind == Kind::Ice { 1. } else { 0. })
            }
            None if kind == Kind::Ice => (0., 1.),
            None if limits.water && cold_k < 271. => (0., cover * floes),
            None => (0., 0.),
        };
        let climate = match liquid {
            _ if !kind.has_ground() => Climate::Gas,
            Some(Liquid::Rock) => Climate::Molten,
            _ if pressure_pa < 0.01 => Climate::Airless,
            _ if pressure_pa < 5000. && liquid.is_none() => Climate::Thin,
            Some(Liquid::Water) => Climate::Temperate,
            Some(_) if mean_k > 190. => Climate::Foreign,
            Some(_) => Climate::Cryogenic,
            None if mean_k > 330. => Climate::Greenhouse,
            None if mean_k < 130. => Climate::Cryogenic,
            None if ice > 0.5 => Climate::Frozen,
            None => Climate::Dry,
        };
        let life = life_wish && liquid == Some(Liquid::Water) && (265. ..325.).contains(&mean_k);
        if set.life == Some(true) && !life {
            outside.push(format!("life at {mean_k:.0} K without open water"));
        }
        let wear = match liquid {
            Some(_) => 0.03,
            None => 1. / (1. + (pressure_pa / 3000.).sqrt()),
        };
        let craters = if kind.has_ground() {
            wear * (1. - activity).powi(2) * (1. - 0.4 * kin.kneaded)
        } else {
            0.
        };
        if let Some(r) = &set.rings {
            range("rings.ice", Some(r.ice), 0., 1.)?;
            range("rings.cover", Some(r.cover), 0., 1.)?;
            if !(1.02..r.outer).contains(&r.inner) || r.outer > 100. {
                return Err("rings must start above the planet and end further out".into());
            }
            // Beyond this, pieces gather into moons.
            let grain = 2500. - 2000. * r.ice;
            let edge = 2.6 * (density(mass_kg, radius_m) / grain).cbrt();
            if r.outer > edge {
                outside.push(format!("rings beyond {edge:.1} radii"));
            }
        }
        let exceptions = match (&set.because, outside.is_empty()) {
            (_, true) => vec![],
            (Some(why), _) if !why.trim().is_empty() => {
                outside.iter().map(|o| format!("{o}: {why}")).collect()
            }
            _ => {
                return Err(format!(
                    "not possible here: {}. Change it, or say why in `because`",
                    outside.join(", ")
                ));
            }
        };
        Ok(Self {
            id,
            parent: parent.map(|p| p.id),
            name: set.name.clone(),
            kind,
            climate,
            place: *place,
            limits,
            mass_kg,
            radius_m,
            gravity_m_s2,
            escape_m_s,
            distance_m,
            orbit_s,
            spin,
            spin_s,
            tilt_deg,
            seasons,
            albedo,
            mean_k,
            equator_k,
            pole_k,
            swing_k,
            air,
            stock: set.stock,
            liquid,
            sea,
            ice,
            life,
            activity,
            kneaded: kin.kneaded,
            craters,
            rings: set.rings,
            exceptions,
        })
    }

    pub fn density(&self) -> f64 {
        density(self.mass_kg, self.radius_m)
    }
}

fn density(mass_kg: f64, radius_m: f64) -> f64 {
    mass_kg / (4.18879 * radius_m.powi(3))
}
