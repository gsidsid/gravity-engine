//! Gravity of a uniform polyhedron. Close in, the closed form of Werner and Scheeres
//! (1996). Farther out, solid harmonics integrated over the same mesh.
//! Logarithms and angles come from `libm`, so every machine gets the same bits.
use super::shape::{Shape, solid_angle};
use crate::Vec3;

const DEGREE: usize = 32;
/// Share of the pull that the series may leave out.
const REST: f64 = 1e-10;
const SIZE: usize = (DEGREE + 2) * (DEGREE + 3) / 2;

const fn slot(n: usize, m: usize) -> usize {
    n * (n + 1) / 2 + m
}

#[derive(Clone, Copy, Debug)]
struct Edge {
    ends: [u32; 2],
    length: f64,
    /// Per adjacent face, its normal and the outward normal of the edge in its plane.
    sides: [(Vec3, Vec3); 2],
}

#[derive(Clone, Debug)]
pub struct Pull {
    mu: f64,
    /// Gravitational parameter per cubic metre.
    dense: f64,
    outer: f64,
    edges: Vec<Edge>,
    faces: Vec<([u32; 3], Vec3)>,
    points: Vec<Vec3>,
    /// Nearest distance at which each degree may end the series, in outer radii squared.
    reach: Vec<f64>,
    c: Vec<f64>,
    s: Vec<f64>,
}

/// Pull per unit mass and the potential, which is positive and falls off with distance.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Sample {
    pub acceleration_m_s2: Vec3,
    pub potential_m2_s2: f64,
}

impl Pull {
    pub fn new(shape: &Shape, mu: f64) -> Result<Self, String> {
        if !(mu.is_finite() && mu > 0.) {
            return Err("invalid gravitational parameter".into());
        }
        let mut half = std::collections::BTreeMap::new();
        let points = shape.vertices_m();
        let mut edges = vec![];
        for (k, &[a, b, c]) in shape.triangles().iter().enumerate() {
            let n = shape.normals()[k];
            for (from, to) in [(a, b), (b, c), (c, a)] {
                let along = points[to as usize] - points[from as usize];
                let side = (n, along.cross(&n).normalize());
                if let Some(other) = half.remove(&(to, from)) {
                    edges.push(Edge {
                        ends: [from, to],
                        length: along.norm(),
                        sides: [side, other],
                    });
                } else {
                    half.insert((from, to), side);
                }
            }
        }
        let (c, s) = moments(shape);
        // A term of degree n is at most n + 1 times (outer / r)^n of the pull.
        let reach = (0..=DEGREE)
            .map(|n| {
                let ratio = libm::pow(REST / (n + 2) as f64, 1. / (n + 1) as f64);
                (1. / ratio).powi(2)
            })
            .collect();
        Ok(Self {
            mu,
            dense: mu / shape.volume_m3(),
            outer: shape.outer_radius_m(),
            edges,
            faces: shape
                .triangles()
                .iter()
                .copied()
                .zip(shape.normals().iter().copied())
                .collect(),
            points: points.to_vec(),
            reach,
            c,
            s,
        })
    }
    /// Pull at a point in body axes about the mass center. Valid everywhere, inside too.
    pub fn at(&self, r: Vec3) -> Sample {
        let ratio = r.norm_squared() / (self.outer * self.outer);
        match self.reach.iter().position(|&far| ratio >= far) {
            Some(degree) => self.series(r, degree),
            None => self.exact(r),
        }
    }
    pub fn exact(&self, r: Vec3) -> Sample {
        let seen: Vec<(Vec3, f64)> = self
            .points
            .iter()
            .map(|p| {
                let d = p - r;
                (d, d.norm())
            })
            .collect();
        let (mut pull, mut potential) = (Vec3::zeros(), 0.);
        for e in &self.edges {
            let (p, a) = seen[e.ends[0] as usize];
            let b = seen[e.ends[1] as usize].1;
            let sum = a + b;
            // On the edge itself the factor below goes to zero faster than the
            // logarithm grows.
            let gap = (sum - e.length).max(1e-15 * e.length);
            let line = libm::log((sum + e.length) / gap);
            for (n, out) in &e.sides {
                let part = out.dot(&p) * line;
                pull += n * part;
                potential += n.dot(&p) * part;
            }
        }
        for (t, n) in &self.faces {
            let corner = t.map(|k| seen[k as usize].0);
            let height = n.dot(&corner[0]);
            let part = height * solid_angle(corner);
            pull -= n * part;
            potential -= height * part;
        }
        Sample {
            acceleration_m_s2: pull * -self.dense,
            potential_m2_s2: 0.5 * self.dense * potential,
        }
    }
    /// Cartesian recurrences of Cunningham. They have no pole.
    fn series(&self, r: Vec3, degree: usize) -> Sample {
        let square = r.norm_squared();
        let scale = self.outer / square;
        let (x, y, z) = (r.x * scale, r.y * scale, r.z * scale);
        let shrink = self.outer * scale;
        let (mut v, mut w) = ([0.; SIZE], [0.; SIZE]);
        v[0] = self.outer / square.sqrt();
        for m in 0..=degree + 1 {
            if m > 0 {
                let (i, j, k) = (slot(m, m), slot(m - 1, m - 1), (2 * m - 1) as f64);
                v[i] = k * (x * v[j] - y * w[j]);
                w[i] = k * (x * w[j] + y * v[j]);
            }
            for n in m + 1..=degree + 1 {
                let (i, j) = (slot(n, m), slot(n - 1, m));
                let down = 1. / (n - m) as f64;
                let k = (2 * n - 1) as f64 * down * z;
                v[i] = k * v[j];
                w[i] = k * w[j];
                if n > m + 1 {
                    let (j, k) = (slot(n - 2, m), (n + m - 1) as f64 * down * shrink);
                    v[i] -= k * v[j];
                    w[i] -= k * w[j];
                }
            }
        }
        let (mut pull, mut potential) = (Vec3::zeros(), 0.);
        // The smallest terms go first.
        for n in (0..=degree).rev() {
            for m in (0..=n).rev() {
                let (c, s) = (self.c[slot(n, m)], self.s[slot(n, m)]);
                let i = slot(n, m);
                potential += c * v[i] + s * w[i];
                let k = (n - m + 1) as f64;
                let zero = slot(n + 1, m);
                pull.z -= k * (c * v[zero] + s * w[zero]);
                let up = slot(n + 1, m + 1);
                if m == 0 {
                    pull.x -= c * v[up];
                    pull.y -= c * w[up];
                } else {
                    let down = slot(n + 1, m - 1);
                    let k = 0.5 * k * (n - m + 2) as f64;
                    pull.x += k * (c * v[down] + s * w[down]) - 0.5 * (c * v[up] + s * w[up]);
                    pull.y += k * (s * v[down] - c * w[down]) + 0.5 * (s * v[up] - c * w[up]);
                }
            }
        }
        let strength = self.mu / self.outer;
        Sample {
            acceleration_m_s2: pull * (strength / self.outer),
            potential_m2_s2: potential * strength,
        }
    }
}

/// Unnormalized harmonic coefficients of the filled mesh, in units of its outer radius.
fn moments(shape: &Shape) -> (Vec<f64>, Vec<f64>) {
    let outer = shape.outer_radius_m();
    let (mut c, mut s) = (vec![0.; SIZE], vec![0.; SIZE]);
    let (mut p, mut q) = ([0.; SIZE], [0.; SIZE]);
    let mut rules = std::collections::BTreeMap::new();
    for k in 0..shape.triangles().len() {
        let [a, b, d] = shape.corners(k).map(|v| v / outer);
        let edge = (b - a).norm().max((d - a).norm()).max((d - b).norm());
        // Each harmonic is a polynomial on the face. Small faces need fewer points
        // than the exact rule, because high powers of the edge vanish.
        let points = (2..DEGREE / 2 + 2)
            .find(|&n| {
                (1..=2 * n).fold(1., |x, i| x * (edge * DEGREE as f64 * 0.5) / i as f64) < 1e-14
            })
            .unwrap_or(DEGREE / 2 + 2);
        let rule = rules.entry(points).or_insert_with(|| gauss(points));
        // Six times the volume of the tetrahedron from the center, over that of the body.
        let six = a.dot(&b.cross(&d)) * outer.powi(3) / shape.volume_m3();
        for &(u, wu) in rule.iter() {
            for &(t, wt) in rule.iter() {
                let at = a + (b - a) * u + (d - b) * (u * t);
                regular(at, &mut p, &mut q);
                let weight = six * wu * wt * u;
                for n in 0..=DEGREE {
                    let share = weight / (n + 3) as f64;
                    for i in slot(n, 0)..=slot(n, n) {
                        c[i] += share * p[i];
                        s[i] += share * q[i];
                    }
                }
            }
        }
    }
    // 2 (n - m)! / (n + m)! turns the integrals into coefficients.
    for n in 0..=DEGREE {
        for m in 0..=n {
            let mut factor = if m == 0 { 1. } else { 2. };
            for k in n - m + 1..=n + m {
                factor /= k as f64;
            }
            c[slot(n, m)] *= factor;
            s[slot(n, m)] *= factor;
        }
    }
    (c, s)
}

/// Regular solid harmonics r^n P_nm (cos, sin)(m λ).
fn regular(r: Vec3, p: &mut [f64; SIZE], q: &mut [f64; SIZE]) {
    let square = r.norm_squared();
    p[0] = 1.;
    q[0] = 0.;
    for m in 0..=DEGREE {
        if m > 0 {
            let (i, j, k) = (slot(m, m), slot(m - 1, m - 1), (2 * m - 1) as f64);
            (p[i], q[i]) = (k * (r.x * p[j] - r.y * q[j]), k * (r.x * q[j] + r.y * p[j]));
        }
        for n in m + 1..=DEGREE {
            let (i, j) = (slot(n, m), slot(n - 1, m));
            let down = 1. / (n - m) as f64;
            let k = (2 * n - 1) as f64 * down * r.z;
            (p[i], q[i]) = (k * p[j], k * q[j]);
            if n > m + 1 {
                let (j, k) = (slot(n - 2, m), (n + m - 1) as f64 * down * square);
                p[i] -= k * p[j];
                q[i] -= k * q[j];
            }
        }
    }
}

/// Gauss-Legendre nodes and weights on 0 to 1.
fn gauss(n: usize) -> Vec<(f64, f64)> {
    (0..n)
        .map(|i| {
            let mut x = libm::cos(std::f64::consts::PI * (i as f64 + 0.75) / (n as f64 + 0.5));
            let mut slope = 1.;
            for _ in 0..8 {
                let (mut a, mut b) = (1., x);
                for k in 2..=n {
                    let next = ((2 * k - 1) as f64 * x * b - (k - 1) as f64 * a) / k as f64;
                    (a, b) = (b, next);
                }
                slope = n as f64 * (x * b - a) / (x * x - 1.);
                x -= b / slope;
            }
            (0.5 * (1. - x), 1. / ((1. - x * x) * slope * slope))
        })
        .collect()
}
