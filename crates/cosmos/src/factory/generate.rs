//! Writes the settings of a likely system from a seed. A person can then edit
//! the file: nothing downstream knows who wrote it.
use super::{
    AU_KM, BeltSettings, BodySettings, EARTH_KG, OrbitSettings, RingSettings, SUN_KG, Scale,
    Settings, Star, StarSettings, Stock, chance,
};
use rand::Rng;
use rand_chacha::ChaCha8Rng;

/// What the system must have.
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct Wish {
    /// A planet with seas, air and life, around a star like the Sun.
    pub home: bool,
}

const ROMAN: [&str; 14] = [
    "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV",
];

fn between(dice: &mut ChaCha8Rng, least: f64, most: f64) -> f64 {
    (dice.gen_range(least.ln()..most.ln())).exp()
}
fn orbit(dice: &mut ChaCha8Rng, distance_km: f64) -> OrbitSettings {
    OrbitSettings {
        distance_km,
        eccentricity: 0.12 * dice.gen_range(0f64..1.).powi(2),
        inclination_deg: 4. * dice.gen_range(-1f64..1.).powi(3),
        node_deg: dice.gen_range(0.0..360.),
        phase_deg: dice.gen_range(0.0..360.),
    }
}

impl Settings {
    pub fn generate(name: &str, seed: u64, wish: Wish) -> Result<Self, String> {
        let mut dice = chance(seed, 0, "star");
        // Small stars are most common. Every kind gets a fair chance to be seen.
        let mass_sun = if wish.home {
            dice.gen_range(0.75..1.15)
        } else {
            between(&mut dice, 0.12, 2.6)
        };
        let steady = Star::of(&StarSettings {
            mass_sun,
            age_gy: 0.001,
            stage: None,
            luminosity_sun: None,
            radius_sun: None,
        })?;
        // One in eight has left its steady life.
        let old = !wish.home && steady.burns_gy < 12. && dice.gen_bool(0.125);
        let age_gy = if old {
            (steady.burns_gy * dice.gen_range(1.0..1.6)).min(13.)
        } else {
            let most = (0.95 * steady.burns_gy).min(11.);
            dice.gen_range(if wish.home { 0.35 } else { 0.05 }..1.) * most
        };
        let star = StarSettings {
            mass_sun,
            age_gy,
            stage: None,
            luminosity_sun: None,
            radius_sun: None,
        };
        let made = Star::of(&star)?;
        // The habitable place is chosen for the light of today.
        let home_au = (made.water_au[0] * made.water_au[1]).sqrt() * 0.85;
        let clear_au = (3. * made.radius_sun * super::SUN_M / 1e3 / AU_KM).max(0.0);

        let mut au = between(&mut dice, 0.05, 0.4) * steady.luminosity_sun.sqrt().max(0.03);
        // Any closer, and tides would tear them apart.
        au = au.max(clear_au).max(0.011 * made.mass_sun.cbrt());
        let count = dice.gen_range(4..=9);
        // Some clouds had more carbon than oxygen.
        let carbon = chance(seed, 0, "carbon").gen_bool(0.1);
        let mut planets: Vec<BodySettings> = vec![];
        let mut belts = vec![];
        let (mut giants, mut home) = (0, !wish.home);
        for n in 0..count {
            let mut dice = chance(seed, 100 * (n + 1), "planet");
            let here = !home && (au > 0.62 * home_au || n + 1 == count);
            if here {
                au = home_au.max(au);
                home = true;
            }
            let icy = au > made.frost_au;
            // Its star must stay much heavier, also when both are shrunk.
            let most = 600. * made.mass_sun;
            let mass_earth = if here {
                dice.gen_range(0.7..1.3)
            } else if !icy {
                // Now and then a giant has wandered in.
                match dice.gen_range(0..100) {
                    0..4 if !wish.home => between(&mut dice, 45., 900f64.min(most)),
                    4..22 => between(&mut dice, 2.5, 9.),
                    _ => between(&mut dice, 0.03, 2.4),
                }
            } else if giants < 2 && dice.gen_bool(0.7) {
                giants += 1;
                between(&mut dice, 41., 1200f64.min(most))
            } else if giants < 4 && dice.gen_bool(0.7) {
                giants += 1;
                between(&mut dice, 11., 30.)
            } else {
                between(&mut dice, 0.0008, 0.3)
            };
            // A belt is a planet that a giant next door never let grow.
            if icy && giants == 1 && belts.is_empty() && mass_earth > 50. && n > 0 {
                belts.push(BeltSettings {
                    name: format!("{name} belt"),
                    inner_km: 0.52 * au * AU_KM,
                    outer_km: 0.68 * au * AU_KM,
                    mass_earth: between(&mut dice, 1e-4, 1e-2),
                });
                planets.retain(|p| {
                    let d = p.orbit.distance_km / (au * AU_KM);
                    !(0.45..0.75).contains(&d) || p.life == Some(true)
                });
                if planets
                    .iter()
                    .any(|p| p.orbit.distance_km > 0.48 * au * AU_KM)
                {
                    belts.clear();
                }
            }
            let label = char::from(b'b' + n as u8);
            let mut planet = BodySettings {
                name: format!("{name} {label}"),
                orbit: orbit(&mut dice, au * AU_KM),
                mass_earth,
                ..Default::default()
            };
            if !icy && mass_earth < 1.5 && !here && dice.gen_bool(0.12) {
                planet.kind = Some(super::Kind::Iron);
            }
            // Some formed out among the ice and drifted in, with deep seas.
            let cool = au > 1.02 * made.water_au[0];
            let drifted = cool && !icy && !here && (0.15..2.5).contains(&mass_earth);
            if drifted
                && planet.kind.is_none()
                && chance(seed, 100 * (n + 1), "drift").gen_bool(0.3)
            {
                planet.water = Some(between(&mut chance(seed, 100 * (n + 1), "sea"), 0.01, 0.4));
            }
            if !here && (0.1..2.5).contains(&mass_earth) {
                let mut dice = chance(seed, 100 * (n + 1), "stock");
                let boils = au < made.water_au[0];
                planet.stock = match dice.gen_range(0..100) {
                    // The whole system formed from the same cloud.
                    _ if carbon && dice.gen_bool(0.7) => Some(Stock::Carbon),
                    0..14 if mass_earth > 0.9 && !boils => Some(Stock::Hydrogen),
                    14..26 => Some(Stock::Sulfur),
                    26..36 if !icy => Some(Stock::Chlorine),
                    36..48 if !boils => Some(Stock::Ammonia),
                    48..62 if boils => Some(Stock::Steam),
                    _ => None,
                };
            }
            if here {
                planet.orbit.eccentricity *= 0.3;
                planet.water = Some(between(&mut dice, 1.2e-4, 5e-4));
                planet.life = Some(true);
            }
            planets.push(planet);
            // Neighbours stay ten or more mutual reaches apart.
            let reach = (2. * mass_earth * EARTH_KG / (3. * made.mass_sun * SUN_KG)).cbrt();
            au *= dice.gen_range(1.4f64..2.1).max(1. + 6. * reach);
        }
        let mut dwarfs = chance(seed, 0, "dwarfs");
        let cold_au = steady.luminosity_sun.sqrt();
        let mut from = count;
        // A giant of ice that the others flung out there: Neptune.
        let far = between(&mut dwarfs, 17., 32.) * cold_au;
        if giants > 0 && far > 1.2 * au && dwarfs.gen_bool(0.6) {
            let label = char::from(b'b' + from as u8);
            planets.push(BodySettings {
                name: format!("{name} {label}"),
                orbit: orbit(&mut dwarfs, far * AU_KM),
                mass_earth: between(&mut dwarfs, 11., 30.),
                ..Default::default()
            });
            au = 1.3 * far;
            from += 1;
        }
        au = au.max(between(&mut dwarfs, 28., 45.) * cold_au);
        // Small worlds of ice at the edge, so cold that the air itself froze.
        // Many go round leaning, stretched orbits.
        for n in from..from + dwarfs.gen_range(0..=3) {
            let label = char::from(b'b' + n as u8);
            planets.push(BodySettings {
                name: format!("{name} {label}"),
                orbit: OrbitSettings {
                    eccentricity: 0.25 * dwarfs.gen_range(0f64..1.),
                    inclination_deg: dwarfs.gen_range(-25.0..25.),
                    ..orbit(&mut dwarfs, au * AU_KM)
                },
                mass_earth: between(&mut dwarfs, 0.0006, 0.02),
                ..Default::default()
            });
            au *= dwarfs.gen_range(1.35..1.7);
        }
        let far = au * AU_KM;
        belts.push(BeltSettings {
            name: format!("{name} outer belt"),
            inner_km: far,
            outer_km: 1.5 * far,
            mass_earth: between(&mut dice, 1e-3, 0.1),
        });

        let mut settings = Self {
            version: 1,
            name: name.into(),
            seed,
            scale: Scale::default(),
            star,
            planets,
            belts,
        };
        settings.add_moons()?;
        // The planets of a small star lie close. Shrink their orbits less, until
        // every body has room.
        loop {
            // A system ends at 1e12 m, moons and all.
            let most_km = 0.95e9 / settings.scale.orbits;
            settings.planets.retain(|p| p.orbit.distance_km < most_km);
            let made = settings.make()?;
            match made.definition(0, 1) {
                Ok(_) => return Ok(settings),
                // Tall air can fill the whole reach of a small moon.
                Err(_) if made.cramped().is_some_and(|b| b.parent.is_some()) => {
                    let id = made.cramped().unwrap().id;
                    let planet = &mut settings.planets[usize::from(id / 100) - 1];
                    planet.moons.remove(usize::from(id % 100) - 1);
                }
                Err(e) if settings.scale.orbits > 0.3 => return Err(e),
                Err(_) => settings.scale.orbits *= 1.5,
            }
        }
    }

    /// Moons and rings from what each planet has room for.
    fn add_moons(&mut self) -> Result<(), String> {
        let made = self.make()?;
        for (planet, body) in self.planets.iter_mut().zip(&made.bodies) {
            let mut dice = chance(self.seed, body.id, "moons");
            let reach =
                body.distance_m * (body.mass_kg / (3. * made.star.mass_sun * SUN_KG)).cbrt();
            let radii = 0.4 * reach / body.radius_m;
            let giant = !body.kind.has_ground();
            let icy = body.place.bare_k < 170.;
            if giant && dice.gen_bool(0.6) {
                let ice = if icy { dice.gen_range(0.6..1.) } else { 0. };
                let edge = 2.6 * (body.density() / (2500. - 2000. * ice)).cbrt();
                let outer = edge * dice.gen_range(0.75..0.98);
                if outer > 1.4 {
                    planet.rings = Some(RingSettings {
                        inner: 1.1 + 0.3 * (outer - 1.2) * dice.gen_range(0.0..1.),
                        outer,
                        ice,
                        cover: between(&mut dice, 0.002, 0.9),
                    });
                }
            }
            // Giants grow moons of about 1/10,000 of their mass in all. A small
            // planet gets one from a great impact.
            let masses: Vec<f64> = if giant {
                let count = dice.gen_range(2..=6);
                let all = planet.mass_earth * between(&mut dice, 0.6e-4, 2e-4);
                let parts: Vec<f64> = (0..count).map(|_| between(&mut dice, 0.05, 1.)).collect();
                let sum: f64 = parts.iter().sum();
                parts.iter().map(|p| all * p / sum).collect()
            } else if icy && planet.mass_earth < 0.03 && dice.gen_bool(0.6) {
                // Two dwarfs hit each other slowly and stayed together.
                vec![planet.mass_earth * between(&mut dice, 0.04, 0.121)]
            } else if dice.gen_bool(if planet.life == Some(true) { 0.8 } else { 0.35 }) {
                vec![planet.mass_earth * between(&mut dice, 0.003, 0.05)]
            } else {
                vec![]
            };
            let mut at = if giant {
                dice.gen_range(4.5..7.5)
            } else {
                dice.gen_range(12.0..50.)
            };
            for (i, mass_earth) in masses.into_iter().enumerate() {
                // Too small to be round: a matter for the asteroid step.
                if at > radii || i >= ROMAN.len() || mass_earth < 1e-5 {
                    continue;
                }
                planet.moons.push(BodySettings {
                    name: format!("{} {}", planet.name, ROMAN[i]),
                    orbit: orbit(&mut dice, at * body.radius_m / 1e3),
                    mass_earth,
                    ..Default::default()
                });
                let moon = planet.moons.last_mut().unwrap();
                moon.orbit.eccentricity = between(&mut dice, 1e-4, 0.02);
                // Pairs that drift together often stay where one goes round
                // twice while the other goes once.
                at *= if dice.gen_bool(0.4) {
                    2f64.powf(2. / 3.) * dice.gen_range(0.998..1.004)
                } else {
                    dice.gen_range(1.5..2.0)
                };
            }
            // A dwarf that came too near was caught. It runs backwards, and it
            // threw out the moons near its path.
            let mut caught = chance(self.seed, body.id, "caught");
            if giant && icy && caught.gen_bool(0.45) {
                let near = caught.gen_range(10.0..20.);
                let mass_earth = between(&mut caught, 0.001, 0.008);
                let clear = [0.6, 1.7].map(|k| k * near * body.radius_m / 1e3);
                planet
                    .moons
                    .retain(|m| !(clear[0]..clear[1]).contains(&m.orbit.distance_km));
                if near < radii && mass_earth < 0.05 * planet.mass_earth {
                    planet.moons.push(BodySettings {
                        name: format!("{} {}", planet.name, ROMAN[planet.moons.len()]),
                        orbit: OrbitSettings {
                            eccentricity: 1e-4,
                            inclination_deg: caught.gen_range(100.0..175.),
                            ..orbit(&mut caught, near * body.radius_m / 1e3)
                        },
                        mass_earth,
                        ..Default::default()
                    });
                }
                for (i, moon) in planet.moons.iter_mut().enumerate() {
                    moon.name = format!("{} {}", planet.name, ROMAN[i]);
                }
            }
        }
        Ok(())
    }
}
