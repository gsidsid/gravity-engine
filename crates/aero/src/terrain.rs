//! A rotating spherical datum and optional raised tiles. Tangent coordinates
//! x and y are mapped to body +Y and +Z. At the reference epoch the patch's
//! local +X axis points outwards. A common lattice owns all tile seams.
use crate::Planet;
use gravity_contact::Island;
use gravity_dynamics::{attractor::Attractor, irregular::Irregular};
use gravity_environment::terrain::{PhysicsMesh, Terrain};
use gravity_spatial::{Point, Rotation, Vec3, rotation};
use nalgebra::Isometry3;
use rapier3d_f64::parry::{
    query::Ray,
    shape::{SharedShape, TriMeshFlags},
};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

pub(crate) const DATUM: u64 = 1;
pub(crate) const PATCH: u64 = 2;
pub(crate) const BODY: u64 = 3;
pub(crate) const LOCAL: u64 = 4;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Elevation {
    Flat(i32),
    Samples(Vec<i32>),
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Tile {
    pub tile_xy: [i32; 2],
    pub heights_mm: Elevation,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Patch {
    pub orientation_xyzw: [f64; 4],
    pub tiles: Vec<Tile>,
}

/// Physics tile triangles refer to a common, unquantized vertex array.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct TileGeometry {
    pub tile_xy: [i32; 2],
    pub triangles: Vec<[u32; 3]>,
}

/// Surface-only projection of the collision lattice. At epoch, each inertial
/// vertex is origin_m + rotation(orientation_xyzw) * vertices_m[index].
/// Co-rotate the full result about the frame center at later instants.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Geometry {
    pub version: u32,
    pub frame: String,
    #[serde(with = "gravity_runtime::instant")]
    pub epoch_us: i64,
    pub omega_rad_s: Vec3,
    pub origin_m: Vec3,
    pub orientation_xyzw: [f64; 4],
    pub vertices_m: Vec<Vec3>,
    pub tiles: Vec<TileGeometry>,
    pub boundary: Vec<[u32; 2]>,
}

impl Patch {
    fn lattice(&self, r: f64) -> Result<(Rotation, PhysicsMesh), String> {
        if !(1..=64).contains(&self.tiles.len()) {
            return Err("tile count outside surface model".into());
        }
        let anchor = rotation(self.orientation_xyzw)?;
        let mut t = Terrain::new(0, Vec3::zeros())?;
        let mut keys = BTreeSet::new();
        for tile in &self.tiles {
            if !keys.insert(tile.tile_xy) {
                return Err("duplicate collision tile".into());
            }
            let [x, y] = tile.tile_xy;
            match &tile.heights_mm {
                Elevation::Flat(h) => t.tile(x, y, &[*h; 289])?,
                Elevation::Samples(v) => t.tile(x, y, v)?,
            }
        }
        let mesh = t.mesh(0)?;
        for v in &mesh.vertices_m {
            if !(0.001..=r * 0.05).contains(&v.z) || v.x.hypot(v.y) > r * 0.1 {
                return Err("raised patch extent or elevation outside profile".into());
            }
        }
        Ok((anchor, mesh))
    }
}

impl crate::Model {
    /// Export the exact shared top triangles. Collision-only skirts, actor
    /// state, air, material coefficients and commands stay private.
    pub fn terrain_geometry(&self) -> Result<Geometry, String> {
        let p = &self.planet;
        if self.version != crate::VERSION
            || !(1000.0..=1e8).contains(&p.radius_m)
            || !(0.0..=0.1).contains(&p.omega_rad_s.norm())
            || !gravity_flight::identifier(&p.frame)
        {
            return Err("invalid terrain version, frame, radius or angular velocity".into());
        }
        let def = p.terrain.as_ref().ok_or("no raised terrain patch")?;
        let (q, mesh) = def.lattice(p.radius_m)?;
        let mut tiles = BTreeMap::<[i32; 2], Vec<[u32; 3]>>::new();
        for tri in mesh.triangles {
            // Locate each triangle by its interior centroid. Integer
            // division is Euclidean so negative tile coordinates agree.
            let key = [0, 1].map(|d| {
                tri.iter()
                    .map(|&k| mesh.vertices_m[k as usize][d] as i32)
                    .sum::<i32>()
                    .div_euclid(48)
            });
            tiles.entry(key).or_default().push(tri);
        }
        if tiles.len() != def.tiles.len()
            || def.tiles.iter().any(|t| {
                tiles
                    .get(&t.tile_xy)
                    .is_none_or(|indices| indices.len() != 512)
            })
        {
            return Err("terrain index partition".into());
        }
        Ok(Geometry {
            version: crate::VERSION,
            frame: p.frame.clone(),
            epoch_us: self.epoch_us,
            omega_rad_s: p.omega_rad_s,
            origin_m: q * Vec3::new(p.radius_m, 0., 0.),
            orientation_xyzw: gravity_spatial::canonical(&q),
            vertices_m: mesh
                .vertices_m
                .iter()
                .map(|v| Vec3::new(v.z, v.x, v.y))
                .collect(),
            tiles: tiles
                .into_iter()
                .map(|(tile_xy, triangles)| TileGeometry { tile_xy, triangles })
                .collect(),
            boundary: mesh.boundary,
        })
    }
}

pub(crate) struct Ground {
    base: SharedShape,
    patch: Option<SharedShape>,
    /// With the model epoch.
    body: Option<(Irregular, i64)>,
    pub outer_radius_m: f64,
}

/// Room between a ball around the craft and the nearest ground.
pub(crate) struct Room {
    pub gap_m: f64,
    /// Fastest that the ground can close the gap by turning.
    pub ground_m_s: f64,
}

impl Ground {
    pub fn compile(p: &Planet, epoch_us: i64) -> Result<Self, String> {
        if let Some(body) = &p.body {
            let shape = body.shape();
            let points = shape.vertices_m().iter().map(|&v| v.into()).collect();
            let base = SharedShape::trimesh_with_flags(
                points,
                shape.triangles().to_vec(),
                TriMeshFlags::FIX_INTERNAL_EDGES,
            )
            .map_err(|e| format!("collision body: {e}"))?;
            return Ok(Self {
                base,
                patch: None,
                body: Some((body.clone(), epoch_us)),
                outer_radius_m: shape.outer_radius_m(),
            });
        }
        let r = p.radius_m;
        let base = SharedShape::ball(r);
        let Some(def) = &p.terrain else {
            return Ok(Self {
                base,
                patch: None,
                body: None,
                outer_radius_m: r,
            });
        };
        let (anchor, mesh) = def.lattice(r)?;
        let n = mesh.vertices_m.len() as u32;
        let mut points = Vec::<Point>::with_capacity(n as usize * 2);
        let mut outer_radius_m = r;
        for v in &mesh.vertices_m {
            let x = anchor * Vec3::new(r + v.z, v.x, v.y);
            outer_radius_m = outer_radius_m.max(x.norm());
            points.push(x.into());
        }
        for i in 0..n as usize {
            points.push((points[i].coords.normalize() * (r - 1.)).into());
        }
        // Extend the exterior edge below datum. An oblique collision must
        // not pass through the side of the raised patch.
        let mut triangles = mesh.triangles;
        for [a, b] in mesh.boundary {
            triangles.extend([[a, a + n, b + n], [a, b + n, b]]);
        }
        let shape =
            SharedShape::trimesh_with_flags(points, triangles, TriMeshFlags::FIX_INTERNAL_EDGES)
                .map_err(|e| format!("collision terrain: {e}"))?;
        Ok(Self {
            base,
            patch: Some(shape),
            body: None,
            outer_radius_m,
        })
    }
    pub fn pose(&self, p: &Planet, elapsed_s: f64) -> Rotation {
        match &self.body {
            Some((body, epoch_us)) => body.attitude(*epoch_us, elapsed_s),
            None => Rotation::from_scaled_axis(p.omega_rad_s * elapsed_s),
        }
    }
    pub fn install(
        &self,
        island: &mut Island,
        p: &Planet,
        origin: Vec3,
        elapsed_s: f64,
    ) -> Result<(), String> {
        let pose = Isometry3::from_parts((-origin).into(), self.pose(p, elapsed_s));
        for (id, shape) in self.shapes() {
            if p.omega_rad_s == Vec3::zeros() {
                island.fixed(id, pose, shape.clone(), 1)?;
            } else {
                island.kinematic(id, pose, shape.clone(), 1, Vec3::zeros(), p.omega_rad_s)?;
            }
        }
        Ok(())
    }
    pub fn shapes(&self) -> impl Iterator<Item = (u64, &SharedShape)> {
        std::iter::once((DATUM, &self.base)).chain(self.patch.iter().map(|s| (PATCH, s)))
    }
    /// Height of a point. Along the radius on a round primary, and the distance to the
    /// closest ground on a shape.
    pub fn altitude(&self, p: &Planet, r: Vec3, elapsed_s: f64) -> f64 {
        match &self.body {
            Some((body, _)) => {
                let q = self.pose(p, elapsed_s);
                body.shape().foot(q.inverse_transform_vector(&r)).altitude_m
            }
            None => r.norm() - self.radius_at(p, r, elapsed_s),
        }
    }
    pub fn buried(&self, p: &Planet, r: Vec3, elapsed_s: f64) -> bool {
        match &self.body {
            Some(_) => r.norm() < self.outer_radius_m && self.altitude(p, r, elapsed_s) < -0.01,
            None => r.norm() < p.radius_m - 0.01,
        }
    }
    /// Direction that a resting plumb line gives on the closest ground of a shape.
    pub fn up(&self, r: Vec3, elapsed_s: f64) -> Option<Vec3> {
        let (body, epoch_us) = self.body.as_ref()?;
        let at_us = epoch_us.saturating_add((elapsed_s * 1e6).round() as i64);
        let ground = body.ground(at_us, r);
        Some(ground.up.unwrap_or(ground.normal))
    }
    pub fn room(&self, p: &Planet, r: Vec3, hull_m: f64, elapsed_s: f64) -> Room {
        let gap_m = r.norm() - self.outer_radius_m - hull_m;
        if self.body.is_none() || gap_m > 0.01 * self.outer_radius_m {
            return Room {
                gap_m,
                ground_m_s: 0.,
            };
        }
        Room {
            gap_m: self.altitude(p, r, elapsed_s) - hull_m,
            ground_m_s: p.omega_rad_s.norm() * self.outer_radius_m,
        }
    }
    pub fn radius_at(&self, p: &Planet, r: Vec3, elapsed_s: f64) -> f64 {
        let Some(patch) = self.patch.as_ref() else {
            return p.radius_m;
        };
        let dir = self
            .pose(p, elapsed_s)
            .inverse_transform_vector(&r.normalize());
        let start = self.outer_radius_m + 1.;
        let ray = Ray::new((start * dir).into(), -dir);
        patch
            .cast_local_ray(&ray, start - p.radius_m, false)
            .map_or(p.radius_m, |d| (start - d).max(p.radius_m))
    }
}
