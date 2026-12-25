//! Bilinear elevations over one authority-owned metre lattice. Never samples render LOD.
use gravity_spatial::Vec3;
use std::collections::BTreeMap;

#[derive(Clone, Copy, Debug)]
pub struct Sample {
    pub height_m: f64,
    pub normal: Vec3,
    pub velocity_m_s: Vec3,
}
pub trait Surface {
    fn sample(&self, x: f64, y: f64, t_us: i64) -> Result<Sample, String>;
}

pub struct Terrain {
    cells: BTreeMap<(i32, i32), [f64; 4]>,
    points: BTreeMap<(i32, i32), i32>,
    epoch_us: i64,
    velocity_m_s: Vec3,
}
impl Terrain {
    pub fn new(epoch_us: i64, velocity_m_s: Vec3) -> Result<Self, String> {
        if !velocity_m_s.norm().is_finite() {
            return Err("invalid surface motion".into());
        }
        Ok(Self {
            cells: BTreeMap::new(),
            points: BTreeMap::new(),
            epoch_us,
            velocity_m_s,
        })
    }
    /// Input has 17 by 17 vertices in row-major order, matching the region generator.
    pub fn tile(&mut self, x: i32, y: i32, heights_mm: &[i32]) -> Result<(), String> {
        if heights_mm.len() != 289 || x.unsigned_abs() > 1_000_000 || y.unsigned_abs() > 1_000_000 {
            return Err("invalid terrain tile extent".into());
        }
        let point = |i: usize| (x * 16 + (i % 17) as i32, y * 16 + (i / 17) as i32);
        for (i, h) in heights_mm.iter().enumerate() {
            if self.points.get(&point(i)).is_some_and(|v| v != h) {
                return Err(format!("terrain seam mismatch at {:?}", point(i)));
            }
        }
        for (i, &h) in heights_mm.iter().enumerate() {
            self.points.insert(point(i), h);
            if i % 17 < 16 && i / 17 < 16 {
                self.cells.insert(
                    point(i),
                    [i, i + 1, i + 17, i + 18].map(|k| heights_mm[k] as f64 / 1000.),
                );
            }
        }
        Ok(())
    }
    fn offset(&self, t: i64) -> Result<Vec3, String> {
        let us = t
            .checked_sub(self.epoch_us)
            .filter(|v| (0..=3_600_000_000).contains(v))
            .ok_or("terrain validity exceeded")?;
        Ok(self.velocity_m_s * (us as f64 / 1e6))
    }
    /// Bound a translating body-fixed cell. Bilinear extrema occur at the four corners.
    pub fn ceiling_m(&self, cell: (i32, i32), from: i64, to: i64) -> Result<f64, String> {
        if from > to {
            return Err("negative interval".into());
        }
        let h = self.cells.get(&cell).ok_or("missing terrain")?;
        Ok(h.iter().copied().fold(f64::NEG_INFINITY, f64::max)
            + self.offset(from)?.z.max(self.offset(to)?.z))
    }
}

impl Surface for Terrain {
    fn sample(&self, x: f64, y: f64, t_us: i64) -> Result<Sample, String> {
        let offset = self.offset(t_us)?;
        let (x, y) = (x - offset.x, y - offset.y);
        if !x.is_finite() || !y.is_finite() {
            return Err("invalid terrain coordinates".into());
        }
        let key = (x.floor() as i32, y.floor() as i32);
        let &[a, b, c, d] = self.cells.get(&key).ok_or("missing terrain")?;
        let u = x - x.floor();
        let v = y - y.floor();
        let dx = (1. - v) * (b - a) + v * (d - c);
        let dy = (1. - u) * (c - a) + u * (d - b);
        let height_m = (1. - v) * (a + (b - a) * u) + v * (c + (d - c) * u) + offset.z;
        Ok(Sample {
            height_m,
            normal: Vec3::new(-dx, -dy, 1.).normalize(),
            velocity_m_s: self.velocity_m_s,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn moving_seam_and_missing_physics() {
        let mut t = Terrain::new(0, Vec3::new(2., 0., 3.)).unwrap();
        let row = |base| (0..289).map(|i| (i % 17 + base) * 100).collect::<Vec<_>>();
        t.tile(0, 0, &row(0)).unwrap();
        assert!(t.sample(18., 0., 1000000).is_err());
        assert!(t.tile(1, 0, &row(17)).is_err());
        t.tile(1, 0, &row(16)).unwrap();
        let left = t.sample(18. - 1e-9, 1., 1000000).unwrap();
        let right = t.sample(18., 1., 1000000).unwrap();
        assert!((left.height_m - right.height_m).abs() < 1e-9);
        assert!((left.normal - right.normal).norm() < 1e-9);
        assert_eq!(right.height_m, 4.6);
        assert!(t.ceiling_m((16, 1), 0, 1000000).unwrap() >= right.height_m);
    }
}

/// One shared vertex per lattice coordinate. Contact queries on the emitted
/// mesh use piecewise planar interpolation. The legacy `Surface` sampler
/// describes the smooth bilinear surface on the same lattice.
pub struct PhysicsMesh {
    pub vertices_m: Vec<Vec3>,
    pub triangles: Vec<[u32; 3]>,
    /// Oriented exterior edges, useful for closing a raised tile against a datum.
    pub boundary: Vec<[u32; 2]>,
}

impl Terrain {
    pub fn mesh(&self, at_us: i64) -> Result<PhysicsMesh, String> {
        if self.cells.is_empty() || self.cells.len() > 65_536 {
            return Err("missing terrain or oversized collision mesh".into());
        }
        let offset = self.offset(at_us)?;
        let mut vertices_m = Vec::with_capacity(self.points.len());
        let mut indices = BTreeMap::new();
        for (&key, &h) in &self.points {
            indices.insert(key, vertices_m.len() as u32);
            vertices_m.push(Vec3::new(key.0 as f64, key.1 as f64, h as f64 / 1e3) + offset);
        }
        let mut triangles = Vec::with_capacity(self.cells.len() * 2);
        let mut boundary = Vec::new();
        for &(x, y) in self.cells.keys() {
            let [a, b, c, d] =
                [(x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1)].map(|p| indices[&p]);
            triangles.extend([[a, b, d], [a, d, c]]);
            for (neighbor, edge) in [
                ((x - 1, y), [c, a]),
                ((x + 1, y), [b, d]),
                ((x, y - 1), [a, b]),
                ((x, y + 1), [d, c]),
            ] {
                if !self.cells.contains_key(&neighbor) {
                    boundary.push(edge);
                }
            }
        }
        Ok(PhysicsMesh {
            vertices_m,
            triangles,
            boundary,
        })
    }

    /// Include every lattice cell in the swept rectangle, after allowing for
    /// translation of the surface. Unknown cells and work limits fail closed.
    /// Both triangulated and bilinear heights lie in the corner range.
    pub fn corridor_m(
        &self,
        xy_min: [f64; 2],
        xy_max: [f64; 2],
        from: i64,
        to: i64,
    ) -> Result<[f64; 2], String> {
        if to < from {
            return Err("negative terrain interval".into());
        }
        let a = self.offset(from)?;
        let b = self.offset(to)?;
        let mut ranges = [(0, 0); 2];
        for i in 0..2 {
            let lo = (xy_min[i] - a[i].max(b[i])).floor();
            let hi = (xy_max[i] - a[i].min(b[i])).floor();
            if !(xy_min[i] <= xy_max[i] && lo >= -2e7 && hi <= 2e7 && hi - lo <= 65535.) {
                return Err("invalid terrain corridor".into());
            }
            ranges[i] = (lo as i32, hi as i32);
        }
        let [(x0, x1), (y0, y1)] = ranges;
        if i64::from(x1 - x0 + 1) * i64::from(y1 - y0 + 1) > 65536 {
            return Err("terrain corridor budget".into());
        }
        let mut lo = f64::INFINITY;
        let mut hi = f64::NEG_INFINITY;
        for x in x0..=x1 {
            for y in y0..=y1 {
                for &z in self.cells.get(&(x, y)).ok_or("missing corridor terrain")? {
                    lo = lo.min(z);
                    hi = hi.max(z);
                }
            }
        }
        Ok([lo + a.z.min(b.z), hi + a.z.max(b.z)])
    }
}

#[cfg(test)]
mod mesh_tests {
    use super::*;
    #[test]
    fn shared_vertices_order_independence_bounded_moving_corridor() {
        let mut t = Terrain::new(30, Vec3::new(1., 0., 2.)).unwrap();
        let row = |x| {
            (0..289)
                .map(|i| (x * 16 + i % 17) * 100)
                .collect::<Vec<i32>>()
        };
        t.tile(1, 0, &row(1)).unwrap();
        assert!(t.corridor_m([16., 0.], [17., 1.], 30, 1_000_030).is_err());
        t.tile(0, 0, &row(0)).unwrap();
        let mesh = t.mesh(30).unwrap();
        assert_eq!(mesh.vertices_m.len(), 33 * 17);
        assert_eq!(mesh.boundary.len(), 2 * (32 + 16));
        assert_eq!(mesh.triangles.len(), 2 * 32 * 16);
        let range = t.corridor_m([16., 0.], [17., 1.], 30, 1_000_030).unwrap();
        assert_eq!(range, [1.5, 3.8]);
        let mut other = Terrain::new(30, Vec3::zeros()).unwrap();
        other.tile(0, 0, &row(0)).unwrap();
        other.tile(1, 0, &row(1)).unwrap();
        let reverse = other.mesh(30).unwrap();
        assert_eq!(mesh.vertices_m, reverse.vertices_m);
        assert_eq!(mesh.triangles, reverse.triangles);
        assert_eq!(mesh.boundary, reverse.boundary);
    }
}
