//! A canonical set of cube tiles for a swept, body-fixed footprint.
//! The provider supplies every sample. The authority never advances a
//! different patch merely because a craft crossed its previous centre.
use gravity_environment::planet::{Face, Planet, TileKey};
use gravity_spatial::Vec3;
use rapier3d_f64::prelude::{Point, SharedShape, TriMeshFlags};
use std::collections::{BTreeMap, BTreeSet};
use std::sync::Arc;

const FACES: [Face; 6] = [
    Face::PosX,
    Face::NegX,
    Face::PosY,
    Face::NegY,
    Face::PosZ,
    Face::NegZ,
];
const MAX_CELLS: usize = 4096;

#[derive(Clone, Copy, Debug, Eq, Ord, PartialEq, PartialOrd)]
struct Address(u8, u32, u32);

pub(crate) struct Mesh {
    pub origin: Vec3,
    pub geometry: SharedShape,
}

/// At most one cut's working set. Discarded on save. Sorting the tile
/// addresses also fixes the origin, triangle order and seam ownership.
#[derive(Clone, Default)]
pub(crate) struct Cache(BTreeMap<Vec<Address>, Arc<Mesh>>);

pub(crate) struct Cover {
    keys: BTreeSet<Address>,
    level: u8,
    segments: u32,
}

impl Cover {
    pub fn new(planet: &Planet) -> Self {
        let d = planet.definition();
        let mut level = 0;
        let mut segments = 4;
        while 2. * (d.radius_m + d.relief_m) > 4. * f64::from(segments << level) {
            if level < 24 {
                level += 1;
            } else {
                segments *= 2;
            }
        }
        Self {
            keys: BTreeSet::new(),
            level,
            segments,
        }
    }

    /// Project a bounding ball onto *all* intersected cube faces, including
    /// exact ties at edges and corners. The box of numerator/denominator
    /// intervals encloses its perspective projection.
    pub fn add(&mut self, p: Vec3, r: f64) -> Result<(), String> {
        if !(r > 0. && r * 4. < p.norm() && p.norm().is_finite()) {
            return Err("surface extent outside tile budget".into());
        }
        let side = 1_u32 << self.level;
        let max = MAX_CELLS / (self.segments * self.segments) as usize;
        let [x, y, z] = p.into();
        for (face, (w, u, v)) in [
            (x, y, z),
            (-x, -y, z),
            (y, -x, z),
            (-y, x, z),
            (z, y, -x),
            (-z, y, x),
        ]
        .into_iter()
        .enumerate()
        {
            if w <= r || w + 2. * r < u.abs().max(v.abs()) {
                continue;
            }
            let bounds = |a: f64| {
                let index = |x: f64| ((x.clamp(-1., 1.) + 1.) * (side as f64 * 0.5)).floor() as u32;
                let lo = (a - r) / (if a < r { w - r } else { w + r });
                let hi = (a + r) / (if a > -r { w - r } else { w + r });
                index(lo).min(side - 1)..=index(hi).min(side - 1)
            };
            for i in bounds(u) {
                for j in bounds(v) {
                    self.keys.insert(Address(face as u8, i, j));
                    if self.keys.len() > max {
                        return Err("surface tile budget".into());
                    }
                }
            }
        }
        Ok(())
    }

    pub fn mesh(self, planet: &Planet, old: &Cache, new: &mut Cache) -> Result<Arc<Mesh>, String> {
        let keys: Vec<_> = self.keys.into_iter().collect();
        if let Some(m) = new.0.get(&keys) {
            return Ok(m.clone());
        }
        if let Some(m) = old.0.get(&keys) {
            new.0.insert(keys, m.clone());
            return Ok(m.clone());
        }
        let mut triangles = Vec::new();
        let mut points = Vec::new();
        let mut origin = None;
        let n = self.segments + 1;
        for &Address(face, x, y) in &keys {
            let key = TileKey {
                face: FACES[face as usize],
                level: self.level,
                x,
                y,
            };
            let tile = planet.tile(key, self.segments)?;
            let start = points.len() as u32;
            for j in 0..n {
                for i in 0..n {
                    let k = i + n * j;
                    let d = key.direction([i, j], self.segments)?;
                    let p = d * (planet.definition().radius_m + tile.samples[k as usize].height_m);
                    let anchor = *origin.get_or_insert(p);
                    points.push(Point::from(p - anchor));
                    if i + 1 < n && j + 1 < n {
                        let v = start + k;
                        triangles.push([v, v + 1, v + n]);
                        triangles.push([v + n + 1, v + n, v + 1]);
                    }
                }
            }
        }
        // FIX_INTERNAL_EDGES merges exact shared vertices and gives edges
        // adjacent face normals, preventing catches on internal diagonals.
        let geometry =
            SharedShape::trimesh_with_flags(points, triangles, TriMeshFlags::FIX_INTERNAL_EDGES)
                .map_err(|e| e.to_string())?;
        let m = Arc::new(Mesh {
            origin: origin.ok_or("empty terrain cover")?,
            geometry,
        });
        new.0.insert(keys, m.clone());
        Ok(m)
    }
}
