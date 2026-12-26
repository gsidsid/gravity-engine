//! A closed triangle mesh about its own mass center, filled at constant density.
use crate::Vec3;
use nalgebra::Matrix3;
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;

pub const MAX_TRIANGLES: usize = 20_000;

/// Author's input, in body axes and metres. Triangles wind counterclockwise from outside.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Mesh {
    pub vertices_m: Vec<Vec3>,
    pub triangles: Vec<[u32; 3]>,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Foot {
    /// Closest place on the surface, in body axes about the mass center.
    pub point_m: Vec3,
    /// Outward normal of the triangle that holds it.
    pub normal: Vec3,
    /// Distance to the surface. Negative inside the body.
    pub altitude_m: f64,
}

#[derive(Clone, Debug)]
pub struct Shape {
    vertices_m: Vec<Vec3>,
    triangles: Vec<[u32; 3]>,
    normals: Vec<Vec3>,
    origin_m: Vec3,
    volume_m3: f64,
    inner_m: f64,
    outer_m: f64,
    inertia_m2: Matrix3<f64>,
}

impl Shape {
    /// Refuses open, inside-out, degenerate and oversized meshes. It does not look for
    /// triangles that cut through each other.
    pub fn new(mesh: &Mesh) -> Result<Self, String> {
        let count = mesh.vertices_m.len();
        if !(4..=MAX_TRIANGLES).contains(&mesh.triangles.len()) || count > MAX_TRIANGLES {
            return Err("triangle count outside 4 to 20000".into());
        }
        if !mesh
            .vertices_m
            .iter()
            .all(|v| v.iter().all(|x| x.abs() <= 1e9))
        {
            return Err("vertex outside 1e9 m".into());
        }
        let mut open = BTreeSet::new();
        for &[a, b, c] in &mesh.triangles {
            if [a, b, c].iter().any(|&k| k as usize >= count) {
                return Err("triangle names a missing vertex".into());
            }
            for (from, to) in [(a, b), (b, c), (c, a)] {
                if from == to || !open.insert((from, to)) {
                    return Err("edge used twice in one direction".into());
                }
            }
        }
        if !open.iter().all(|&(a, b)| open.contains(&(b, a))) {
            return Err("mesh is not closed".into());
        }
        // Sum tetrahedra from a point near the mesh, not from a distant author origin.
        let near = mesh.vertices_m.iter().sum::<Vec3>() / count as f64;
        let corner = |k: u32| mesh.vertices_m[k as usize] - near;
        let (mut six_volumes, mut moment, mut second) = (0., Vec3::zeros(), Matrix3::zeros());
        for t in &mesh.triangles {
            let [a, b, c] = t.map(corner);
            let six = a.dot(&b.cross(&c));
            let sum = a + b + c;
            six_volumes += six;
            moment += sum * six;
            for v in [a, b, c, sum] {
                second += v * v.transpose() * six;
            }
        }
        let volume_m3 = six_volumes / 6.;
        if !(volume_m3.is_finite() && volume_m3 > 0.) {
            return Err("mesh encloses no volume or winds inward".into());
        }
        let center = moment / (24. * volume_m3);
        let second = second / (120. * volume_m3) - center * center.transpose();
        let origin_m = near + center;
        let vertices_m: Vec<Vec3> = mesh.vertices_m.iter().map(|v| v - origin_m).collect();
        let outer_m = vertices_m.iter().map(Vec3::norm).fold(0., f64::max);
        let mut normals = Vec::with_capacity(mesh.triangles.len());
        for t in &mesh.triangles {
            let [a, b, c] = t.map(|k| vertices_m[k as usize]);
            let n = (b - a).cross(&(c - a));
            if n.norm() <= 1e-12 * outer_m * outer_m {
                return Err("degenerate triangle".into());
            }
            normals.push(n.normalize());
        }
        let mut shape = Self {
            vertices_m,
            triangles: mesh.triangles.clone(),
            normals,
            origin_m,
            volume_m3,
            inner_m: 0.,
            outer_m,
            inertia_m2: Matrix3::identity() * second.trace() - second,
        };
        shape.inner_m = shape.foot(Vec3::zeros()).altitude_m.min(0.).abs();
        Ok(shape)
    }
    pub fn vertices_m(&self) -> &[Vec3] {
        &self.vertices_m
    }
    pub fn triangles(&self) -> &[[u32; 3]] {
        &self.triangles
    }
    pub fn normals(&self) -> &[Vec3] {
        &self.normals
    }
    /// Mass center in the author's axes. Subtract it from anything placed with the mesh.
    pub fn origin_m(&self) -> Vec3 {
        self.origin_m
    }
    pub fn volume_m3(&self) -> f64 {
        self.volume_m3
    }
    /// The largest ball about the mass center that fits inside. Zero when the center
    /// lies outside the body.
    pub fn inner_radius_m(&self) -> f64 {
        self.inner_m
    }
    /// The smallest ball about the mass center that holds the body.
    pub fn outer_radius_m(&self) -> f64 {
        self.outer_m
    }
    /// Radius of a ball of the same volume.
    pub fn mean_radius_m(&self) -> f64 {
        libm::cbrt(self.volume_m3 * 0.75 / std::f64::consts::PI)
    }
    /// Inertia about the mass center for one kilogram of the body.
    pub fn inertia_m2(&self) -> Matrix3<f64> {
        self.inertia_m2
    }
    pub(super) fn corners(&self, triangle: usize) -> [Vec3; 3] {
        self.triangles[triangle].map(|k| self.vertices_m[k as usize])
    }
    /// Closest place on the surface to a point in body axes. Visits every triangle.
    pub fn foot(&self, point: Vec3) -> Foot {
        let (mut best, mut at, mut face) = (f64::INFINITY, Vec3::zeros(), 0);
        for k in 0..self.triangles.len() {
            let q = closest(point, self.corners(k));
            let square = (point - q).norm_squared();
            if square < best {
                (best, at, face) = (square, q, k);
            }
        }
        let distance = best.sqrt();
        Foot {
            point_m: at,
            normal: self.normals[face],
            altitude_m: if self.holds(point) {
                -distance
            } else {
                distance
            },
        }
    }
    /// Whether a point is inside, from the solid angle that the surface covers.
    pub fn holds(&self, point: Vec3) -> bool {
        if point.norm() > self.outer_m {
            return false;
        }
        let turn: f64 = (0..self.triangles.len())
            .map(|k| solid_angle(self.corners(k).map(|v| v - point)))
            .sum();
        turn > 2. * std::f64::consts::PI
    }
}

/// Signed solid angle of a triangle seen from the origin, by Van Oosterom and Strackee.
pub(super) fn solid_angle([a, b, c]: [Vec3; 3]) -> f64 {
    let (x, y, z) = (a.norm(), b.norm(), c.norm());
    let down = x * y * z + a.dot(&b) * z + b.dot(&c) * x + c.dot(&a) * y;
    2. * libm::atan2(a.dot(&b.cross(&c)), down)
}

/// Closest point of a triangle, by regions of its corners, edges and interior.
fn closest(p: Vec3, [a, b, c]: [Vec3; 3]) -> Vec3 {
    let (ab, ac) = (b - a, c - a);
    let (d1, d2) = (ab.dot(&(p - a)), ac.dot(&(p - a)));
    if d1 <= 0. && d2 <= 0. {
        return a;
    }
    let (d3, d4) = (ab.dot(&(p - b)), ac.dot(&(p - b)));
    if d3 >= 0. && d4 <= d3 {
        return b;
    }
    let vc = d1 * d4 - d3 * d2;
    if vc <= 0. && d1 >= 0. && d3 <= 0. {
        return a + ab * (d1 / (d1 - d3));
    }
    let (d5, d6) = (ab.dot(&(p - c)), ac.dot(&(p - c)));
    if d6 >= 0. && d5 <= d6 {
        return c;
    }
    let vb = d5 * d2 - d1 * d6;
    if vb <= 0. && d2 >= 0. && d6 <= 0. {
        return a + ac * (d2 / (d2 - d6));
    }
    let va = d3 * d6 - d5 * d4;
    if va <= 0. && d4 - d3 >= 0. && d5 - d6 >= 0. {
        return b + (c - b) * ((d4 - d3) / ((d4 - d3) + (d5 - d6)));
    }
    let all = va + vb + vc;
    a + ab * (vb / all) + ac * (vc / all)
}

impl Mesh {
    /// A body whose surface is `radius(direction)` from an inner point, as an
    /// icosahedron split `level` times into 20 · 4^level triangles.
    pub fn star(level: u32, radius: impl Fn(Vec3) -> f64) -> Result<Self, String> {
        if level > 4 {
            return Err("star level above 4".into());
        }
        let g = 0.5 * (1. + 5f64.sqrt());
        let mut points: Vec<Vec3> = vec![];
        for (a, b) in [(-1., g), (1., g), (-1., -g), (1., -g)] {
            points.push(Vec3::new(a, b, 0.));
        }
        for (a, b) in [(-1., g), (1., g), (-1., -g), (1., -g)] {
            points.push(Vec3::new(0., a, b));
        }
        for (a, b) in [(-1., g), (1., g), (-1., -g), (1., -g)] {
            points.push(Vec3::new(b, 0., a));
        }
        points.iter_mut().for_each(|p| *p = p.normalize());
        let mut triangles: Vec<[u32; 3]> = vec![
            [0, 11, 5],
            [0, 5, 1],
            [0, 1, 7],
            [0, 7, 10],
            [0, 10, 11],
            [1, 5, 9],
            [5, 11, 4],
            [11, 10, 2],
            [10, 7, 6],
            [7, 1, 8],
            [3, 9, 4],
            [3, 4, 2],
            [3, 2, 6],
            [3, 6, 8],
            [3, 8, 9],
            [4, 9, 5],
            [2, 4, 11],
            [6, 2, 10],
            [8, 6, 7],
            [9, 8, 1],
        ];
        for _ in 0..level {
            let mut middle = std::collections::BTreeMap::new();
            let mut next = Vec::with_capacity(triangles.len() * 4);
            for [a, b, c] in triangles {
                let [ab, bc, ca] = [(a, b), (b, c), (c, a)].map(|(i, j)| {
                    *middle.entry((i.min(j), i.max(j))).or_insert_with(|| {
                        points.push((points[i as usize] + points[j as usize]).normalize());
                        points.len() as u32 - 1
                    })
                });
                next.extend([[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]]);
            }
            triangles = next;
        }
        let vertices_m = points.into_iter().map(|p| p * radius(p)).collect();
        Ok(Self {
            vertices_m,
            triangles,
        })
    }
}
