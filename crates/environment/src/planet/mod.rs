//! Versioned, body-fixed surface and weather fields.
//!
//! A definition is small enough to persist with a world. Resolve its authoring
//! operations once, then sample any terrain tile in any order. Weather is a
//! function of the same epoch used by the flight model. No renderer, clock,
//! mutable random stream, global tile cache or graphics detail setting enters
//! an authoritative query.
mod ecology;
mod patch;
mod storm;
pub mod water;
mod weather;

use crate::{column::Column, medium::Medium};
pub use ecology::Cover;
use gravity_spatial::Vec3;
use noise::{NoiseFn, Perlin};
pub use patch::{Contact, Detail, Face, Patch, Relief, Tile, TileKey};
use serde::{Deserialize, Serialize};
pub use storm::{Chance, Ground, Kind, Placed, Storm, Strike, Systems, downburst};
pub use weather::{Climate, Cloud, Inclemency, Weather};

pub const VERSION: u16 = 1;

/// Coordinates are unit directions in the body frame, east positive about +Z.
/// The rectangle is in a tangent chart, centred at `direction`. Its local X
/// points east at zero heading and turns toward local south with positive yaw.
/// Low-priority grades are applied first. Higher (priority,id) wins overlaps.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Grade {
    pub id: u32,
    pub priority: i16,
    pub direction: [f64; 3],
    pub yaw_rad: f64,
    pub half_extent_m: [f64; 2],
    pub shoulder_m: f64,
    pub elevation_m: f64,
}

/// Persist the revision and matching inputs. Seeds are local to this terrain
/// definition and independent of weather and rendering choices.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Definition {
    pub version: u16,
    pub seed: u32,
    pub radius_m: f64,
    pub spin_rad_s: f64,
    /// Upper bound on physical relief. Water is a surface at zero elevation.
    pub relief_m: f64,
    /// Approximate wavelength of a mountain chain near sea level.
    pub range_m: f64,
    /// Continental shelf threshold from 0 (dry) through 1 (mostly water).
    pub sea_fraction: f64,
    pub climate: Climate,
    pub air: Column,
    pub grades: Vec<Grade>,
    /// Storms by biome. Without this the air has only the climate's own wind,
    /// clouds and showers.
    #[serde(default)]
    pub weather: Option<Systems>,
    /// The gas, and what rains and freezes. Without this it is Earth's air
    /// and water. The ground does not depend on it.
    // Never skip a field when writing: a flight cut is binary and has no names.
    #[serde(default)]
    pub medium: Option<Medium>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Biome {
    Ocean,
    SeaIce,
    Coast,
    Dune,
    Steppe,
    Woodland,
    Rainforest,
    Tundra,
    Alpine,
    Glacier,
    Basalt,
    Paved,
}

/// Continuous attributes are for blending materials. A biome is a stable
/// classification, independent of today's weather or transient snow cover.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Surface {
    pub height_m: f64,
    pub temperature_k: f64,
    pub moisture: f64,
    pub rock: f64,
    pub biome: Biome,
    pub cover: Cover,
    pub site: Option<u32>,
}

#[derive(Clone, Copy)]
struct Chart {
    up: Vec3,
    east: Vec3,
    south: Vec3,
    radius: f64,
}

impl Chart {
    fn new(axis: Vec3, radius: f64) -> Result<Self, String> {
        if !(0.999999..=1.000001).contains(&axis.norm_squared()) {
            return Err("expected a finite unit direction".into());
        }
        let up = axis.normalize();
        // The pole has no unique longitude. The X meridian defines the basis.
        let east = Vec3::z()
            .cross(&up)
            .try_normalize(1e-12)
            .unwrap_or_else(Vec3::y);
        Ok(Self {
            up,
            east,
            south: east.cross(&up),
            radius,
        })
    }
    fn direction(self, x: f64, z: f64) -> Vec3 {
        (self.up * self.radius + self.east * x + self.south * z).normalize()
    }
    fn offset(self, p: Vec3) -> Option<[f64; 2]> {
        let d = p.dot(&self.up);
        (d > 0.).then(|| {
            [
                p.dot(&self.east) * self.radius / d,
                p.dot(&self.south) * self.radius / d,
            ]
        })
    }
}

pub struct Planet {
    spec: Definition,
    land: Perlin,
    moisture: Perlin,
    weather: Perlin,
    charts: Vec<Chart>,
}

fn fade(x: f64) -> f64 {
    let x = x.clamp(0., 1.);
    x * x * (3. - 2. * x)
}
fn noise(field: &Perlin, p: Vec3) -> f64 {
    field.get([p.x, p.y, p.z]).clamp(-1., 1.)
}
fn rotate(v: Vec3, theta: f64) -> Vec3 {
    let (s, c) = theta.sin_cos();
    Vec3::new(c * v.x - s * v.y, s * v.x + c * v.y, v.z)
}

impl Definition {
    pub fn medium(&self) -> Medium {
        self.medium.unwrap_or_default()
    }

    /// Resolve once when accepting a recipe. Duplicate authored identities,
    /// unsupported revisions and unbounded work are rejected before use.
    pub fn build(mut self) -> Result<Planet, String> {
        if self.version != VERSION
            || !(1000. ..=1e9).contains(&self.radius_m)
            || !(0. ..=self.radius_m * 0.12).contains(&self.relief_m)
            || !(100. ..=self.radius_m).contains(&self.range_m)
            || !(0. ..=1.).contains(&self.sea_fraction)
            || !(-0.1..=0.1).contains(&self.spin_rad_s)
            || self.grades.len() > 128
        {
            return Err("unsupported planet revision, dimensions or grade count".into());
        }
        self.air.validate()?;
        self.climate.validate()?;
        if let Some(w) = &self.weather {
            w.validate(self.radius_m)?;
        }
        self.medium().validate()?;
        let mut ids = std::collections::BTreeSet::new();
        self.grades.sort_by_key(|g| (g.priority, g.id));
        let mut charts = Vec::with_capacity(self.grades.len());
        for g in &self.grades {
            if g.id == 0
                || !ids.insert(g.id)
                || !g.yaw_rad.is_finite()
                || !g
                    .half_extent_m
                    .iter()
                    .all(|s| (0.1..=self.radius_m * 0.25).contains(s))
                || !(0.1..=self.radius_m * 0.25).contains(&g.shoulder_m)
                || !(0. ..=self.relief_m).contains(&g.elevation_m)
            {
                return Err("invalid or duplicate terrain grade".into());
            }
            charts.push(Chart::new(g.direction.into(), self.radius_m)?);
        }
        Ok(Planet {
            land: Perlin::new(self.seed),
            moisture: Perlin::new(self.seed ^ 0x3f01_4852),
            weather: Perlin::new(self.climate.seed),
            spec: self,
            charts,
        })
    }
}

impl Planet {
    pub fn definition(&self) -> &Definition {
        &self.spec
    }

    /// Query a continuous design field. Contact uses the accepted patch
    /// triangles to keep the rigid body, shared edge samples and image aligned.
    pub fn surface(&self, direction: Vec3) -> Result<Surface, String> {
        Ok(self.sample(Chart::new(direction, self.spec.radius_m)?.up))
    }

    /// Tree-free global field in XYZ. Neighboring tiles sample the exact same
    /// direction, including across cube edges, poles and the longitude seam.
    fn sample(&self, n: Vec3) -> Surface {
        self.classify(n).0
    }

    /// The surface, and the biome that would be there without paving.
    fn classify(&self, n: Vec3) -> (Surface, Biome) {
        let d = &self.spec;
        let wet = &self.moisture;
        let land = &self.land;
        let continental = 0.50
            + 0.46 * noise(land, n * 2.45 + Vec3::new(1.87, 3.1, -0.28))
            + 0.16 * noise(land, n * 8.73 + Vec3::new(0.23, -4.7, 1.52));
        let shelf = continental - d.sea_fraction;
        let p = n * (d.radius_m / d.range_m);
        let w = p + Vec3::new(
            noise(wet, p * 0.84),
            noise(land, p * 0.73),
            noise(wet, p * 0.68 + Vec3::repeat(7.51)),
        ) * 0.29;
        let massif = 0.5 + 0.5 * noise(land, w * 0.283);
        let mut sum = 0.;
        let mut amplitude = 0.534;
        let mut weight = 1.;
        let mut q = w;
        let mut rock = 0.;
        for octave in 0..6 {
            let v = noise(land, q);
            let ridge = (1. - v.abs()).powi(2);
            sum += amplitude * ridge * weight;
            weight = (1.5 * ridge).clamp(0.22, 1.);
            if octave == 3 {
                rock = v.abs();
            }
            amplitude *= 0.475;
            q = q * 2.117 + Vec3::new(3.31, -1.925, 7.13);
        }
        // Dissect the uplands, taper valleys into the continental shelves.
        let uplift = (sum - 0.315).max(0.) * 1.25 * (0.41 + massif * massif);
        let valley = 0.022 + 0.093 * shelf + 0.017 * noise(wet, w * 3.5);
        let relief = (valley + uplift + rock * 0.013).clamp(0., 1.);
        // Erode a network of interleaved gullies through the uplands. Low
        // valleys locally retain water. Break up the rock faces in metres,
        // independently of the size of this planet or its mountain ranges.
        let field = n * d.radius_m;
        let groove =
            noise(wet, w * 1.82 + Vec3::new(5.2, 3.6, 6.1)) + 0.095 * noise(land, w * 10.8);
        let bank = (1. - fade(groove.abs() / 0.134)) * (1. - fade(relief / 0.48));
        let shelf_gain = fade(shelf / 0.19);
        let outcrop = (rock * 0.88 + 0.83 * uplift).clamp(0., 1.);
        let broken = noise(land, field / 89.2 + Vec3::new(7.23, 1.59, -0.4));
        let rubble = noise(wet, field / 21.33 + Vec3::new(1.89, 4.3, 2.3));
        let stand = (0.5
            + 0.57 * noise(wet, field / 322.7 + Vec3::new(1.8, 9.4, 4.1))
            + 0.26 * noise(land, field / 113.5))
        .clamp(0., 1.);
        let detail = (broken * 4.9 + rubble * 1.63) * (0.28 + 1.8 * outcrop);
        let erosion = bank * d.relief_m.min(3500.) * 0.009;
        let mut height =
            shelf_gain * (d.relief_m * relief + detail - erosion).clamp(0., d.relief_m);
        let mut site = None;
        for (g, chart) in d.grades.iter().zip(&self.charts) {
            if let Some([x, z]) = chart.offset(n) {
                let (s, c) = g.yaw_rad.sin_cos();
                let a = ((c * x + s * z).abs() - g.half_extent_m[0]).max(0.);
                let b = ((c * z - s * x).abs() - g.half_extent_m[1]).max(0.);
                let distance = (a * a + b * b).sqrt();
                if distance >= g.shoulder_m {
                    continue;
                }
                let blend = fade(distance / g.shoulder_m);
                height = g.elevation_m + (height - g.elevation_m) * blend;
                if distance == 0. {
                    site = Some(g.id);
                }
            }
        }
        let climate = d.climate;
        let polar = n.z * n.z;
        let moisture = (climate.humidity
            + 0.29 * noise(wet, n * 4.79)
            + 0.21 * noise(wet, w * 0.34)
            + 0.23 * bank
            + 0.23 * (stand - 0.5)
            - 0.21 * relief)
            .clamp(0., 1.);
        let temperature = (climate.equator_k + (climate.pole_k - climate.equator_k) * polar
            - climate.lapse_k_per_km * height * 0.001
            + 3.5 * noise(wet, n * 9.7)
            + 2.1 * broken)
            .max(1.);
        let natural = if d.air.layers.is_empty() {
            Biome::Basalt
        } else if height == 0. && shelf <= 0. {
            if temperature < 271. {
                Biome::SeaIce
            } else {
                Biome::Ocean
            }
        } else if temperature <= 265. {
            Biome::Glacier
        } else if temperature < 276. && relief > 0.26 {
            Biome::Alpine
        } else if temperature < 279. {
            Biome::Tundra
        } else if shelf < 0.04 {
            Biome::Coast
        } else if moisture < 0.23 {
            Biome::Dune
        } else if moisture < 0.47 {
            Biome::Steppe
        } else if temperature > 295. && moisture > 0.74 {
            Biome::Rainforest
        } else {
            Biome::Woodland
        };
        let cover = Cover::resolve(
            temperature,
            moisture,
            outcrop,
            bank,
            stand,
            d.air.layers.is_empty(),
        );
        let biome = if site.is_some() {
            Biome::Paved
        } else {
            natural
        };
        let surface = Surface {
            height_m: height,
            temperature_k: temperature,
            moisture,
            rock: outcrop,
            cover,
            site,
            biome,
        };
        (surface, natural)
    }
}
