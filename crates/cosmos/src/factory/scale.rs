//! From true size to the size of the game, and to a [`Definition`] that ships
//! can fly in.
use super::{AU_KM, Body, G, Made, SUN_KG, SUN_M};
use crate::generation::{Address, Definition, Manifest, Orbit, World};
use rand::Rng;
use serde::{Deserialize, Serialize};

/// How the game shrinks a system. Gravity at the ground, light, warmth and the
/// height of the air stay true.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields, default)]
pub struct Scale {
    /// Radii of planets and moons.
    pub bodies: f64,
    /// Radius of the star, which keeps its gravity too. With `orbits` it sets how
    /// wide the star looks in the sky, and how fast planets go round.
    pub stars: f64,
    /// Distances from the star. A year shrinks by `orbits.powf(1.5) / stars`.
    pub orbits: f64,
    /// Distances of moons and rings in radii of their planet are raised to this
    /// power, so near ones stay near and far ones come closer. 1 keeps them.
    pub moons: f64,
}
impl Default for Scale {
    /// The Earth gets a radius of 1,000 km, and the Sun looks as wide as it is.
    fn default() -> Self {
        Self {
            bodies: 1. / 6.371,
            stars: 0.02,
            orbits: 0.02,
            moons: 0.75,
        }
    }
}
impl Scale {
    pub const TRUE: Self = Self {
        bodies: 1.,
        stars: 1.,
        orbits: 1.,
        moons: 1.,
    };
    pub(super) fn check(&self) -> Result<(), String> {
        let ratio = |x: f64| (1e-4..=1.).contains(&x);
        if ratio(self.bodies)
            && ratio(self.stars)
            && ratio(self.orbits)
            && (0.5..=1.).contains(&self.moons)
        {
            Ok(())
        } else {
            Err("scale: ratios must be 0.0001 to 1, and moons 0.5 to 1".into())
        }
    }
}

/// The numbers of one body at the size of the game.
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub struct Placed {
    pub radius_m: f64,
    pub mu_m3_s2: f64,
    pub distance_m: f64,
    pub orbit_s: f64,
    /// Shortened so that the pull of the spin keeps its share of gravity. A
    /// locked body turns with its orbit.
    pub spin_s: f64,
}

/// A belt or ring at the size of the game, for the asteroid step.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Field {
    pub name: String,
    /// The planet of a ring. A belt goes round the star.
    pub parent: Option<u16>,
    pub inner_m: f64,
    pub outer_m: f64,
    /// Share of ice, the rest is rock.
    pub ice: f64,
    pub mean_k: f64,
    /// Share of light stopped by a ring, 0 for a belt.
    pub cover: f64,
}

impl Made {
    pub fn star_mu(&self) -> f64 {
        G * self.star.mass_sun * SUN_KG * self.settings.scale.stars.powi(2)
    }

    fn parent(&self, body: &Body) -> Option<&Body> {
        let id = body.parent?;
        self.bodies.iter().find(|b| b.id == id)
    }

    pub fn placed(&self, body: &Body) -> Placed {
        let scale = &self.settings.scale;
        let radius_m = body.radius_m * scale.bodies;
        let mu_m3_s2 = body.gravity_m_s2 * radius_m * radius_m;
        let (distance_m, host) = match self.parent(body) {
            None => (body.distance_m * scale.orbits, self.star_mu()),
            Some(p) => {
                let small = p.radius_m * scale.bodies;
                (
                    small * (body.distance_m / p.radius_m).powf(scale.moons),
                    p.gravity_m_s2 * small * small,
                )
            }
        };
        let orbit_s = std::f64::consts::TAU * (distance_m.powi(3) / host).sqrt();
        let spin_s = match body.spin {
            super::Spin::Free => body.spin_s * scale.bodies.sqrt(),
            super::Spin::Locked => orbit_s,
            super::Spin::ThreeToTwo => orbit_s / 1.5,
        };
        Placed {
            radius_m,
            mu_m3_s2,
            distance_m,
            orbit_s,
            spin_s,
        }
    }

    /// Radius of the sphere in which a body has the say over ships. Spheres of
    /// neighbours never touch, whatever their phase.
    fn reach(&self, body: &Body) -> f64 {
        let at = self.placed(body);
        let host = self
            .parent(body)
            .map_or(self.star_mu(), |p| self.placed(p).mu_m3_s2);
        let gap = self
            .bodies
            .iter()
            .filter(|b| b.parent == body.parent && b.id != body.id)
            .map(|b| (self.placed(b).distance_m - at.distance_m).abs())
            .fold(f64::INFINITY, f64::min);
        let tidal = at.distance_m * (at.mu_m3_s2 / (3. * host)).cbrt();
        (0.94 * tidal).min(0.47 * gap)
    }

    /// The first body whose sphere would end inside its own ground or air.
    pub fn cramped(&self) -> Option<&Body> {
        self.bodies.iter().find(|b| {
            let air = b.air.as_ref().map_or(0., |a| a.top_m.min(2e6));
            self.reach(b) <= self.placed(b).radius_m + air
        })
    }

    pub fn fields(&self) -> Vec<Field> {
        let scale = &self.settings.scale;
        let mut out: Vec<Field> = self
            .settings
            .belts
            .iter()
            .map(|belt| {
                let au = 0.5 * (belt.inner_km + belt.outer_km) / AU_KM;
                Field {
                    name: belt.name.clone(),
                    parent: None,
                    inner_m: belt.inner_km * 1e3 * scale.orbits,
                    outer_m: belt.outer_km * 1e3 * scale.orbits,
                    ice: if au > self.star.frost_au { 0.6 } else { 0.05 },
                    mean_k: 270. * self.star.light(au).powf(0.25),
                    cover: 0.,
                }
            })
            .collect();
        for body in &self.bodies {
            if let Some(r) = body.rings {
                let radius = body.radius_m * scale.bodies;
                out.push(Field {
                    name: format!("Rings of {}", body.name),
                    parent: Some(body.id),
                    inner_m: radius * r.inner.powf(scale.moons),
                    outer_m: radius * r.outer.powf(scale.moons),
                    ice: r.ice,
                    mean_k: 0.95 * body.place.bare_k,
                    cover: r.cover,
                });
            }
        }
        out
    }

    /// The system as [`crate::System`] flies it, on circles. Planets keep their
    /// ids. The star is 1.
    pub fn definition(&self, epoch_us: i64, valid_until_us: i64) -> Result<Definition, String> {
        let dense = |b: &&Body| {
            b.air
                .as_ref()
                .is_some_and(|a| a.density_kg_m3 > super::planet::MOST_KG_M3)
        };
        if let Some(b) = self.bodies.iter().find(dense) {
            return Err(format!(
                "{} has air over 100 kg/m³, which no ship can fly in",
                b.name
            ));
        }
        let mut worlds = vec![World {
            id: 1,
            orbit: None,
            mu_m3_s2: self.star_mu(),
            // The pull at the surface of a dead star is beyond the model. Its
            // border lies where that pull is still 10,000 g.
            radius_m: (self.star.radius_sun * SUN_M * self.settings.scale.stars)
                .max((self.star_mu() / 0.98e5).sqrt()),
            atmosphere_m: 0.,
            surface_density_kg_m3: 0.,
            surface_k: self.star.surface_k.max(1.),
            reference_m: 0.,
            reserve_units: 0,
            decoration: 0,
            surface_key: 0,
        }];
        for body in &self.bodies {
            let at = self.placed(body);
            let orbit = self.settings_of(body);
            let (atmosphere_m, surface_density_kg_m3) = body
                .air
                .as_ref()
                .map_or((0., 0.), |a| (a.top_m.min(2e6), a.density_kg_m3));
            let mut key = super::chance(self.settings.seed, body.id, "surface");
            worlds.push(World {
                id: body.id,
                orbit: Some(Orbit {
                    parent: body.parent.unwrap_or(1),
                    radius_m: at.distance_m,
                    phase_rad: orbit.phase_deg.to_radians(),
                    inclination_rad: orbit.inclination_deg.to_radians(),
                    node_rad: orbit.node_deg.to_radians(),
                }),
                mu_m3_s2: at.mu_m3_s2,
                radius_m: at.radius_m,
                atmosphere_m,
                surface_density_kg_m3,
                surface_k: body.mean_k,
                reference_m: self.reach(body),
                reserve_units: 0,
                decoration: key.r#gen(),
                surface_key: key.r#gen(),
            });
        }
        let made = Definition {
            schema: 1,
            manifest: Manifest::default(),
            origin: Address::default(),
            address: Address::default(),
            epoch_us,
            valid_until_us,
            attempt: 0,
            worlds,
        };
        // Name the body: the general check cannot.
        if let Some(body) = self.cramped() {
            return Err(format!(
                "{} has no room of its own at this scale",
                body.name
            ));
        }
        made.validate().map_err(|e| {
            let n = (2..=made.worlds.len()).find(|&n| {
                let part = made.worlds[..n].to_vec();
                Definition {
                    worlds: part,
                    ..made.clone()
                }
                .validate()
                .is_err()
            });
            format!(
                "{e}: {}",
                n.map_or("the star", |n| self.bodies[n - 2].name.as_str())
            )
        })?;
        Ok(made)
    }

    fn settings_of(&self, body: &Body) -> &super::OrbitSettings {
        let planet = &self.settings.planets[usize::from(body.id / 100) - 1];
        match body.id % 100 {
            0 => &planet.orbit,
            moon => &planet.moons[usize::from(moon) - 1].orbit,
        }
    }
}
