//! Addressable spherical tiles for distant surfaces, and fixed physical
//! triangles for a high-interest area. Render streams do not replace contact.
use super::{Chart, Planet, Surface};
mod detail;
pub use detail::{Detail, Relief};
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize, Deserialize, Hash)]
pub enum Face {
    PosX,
    NegX,
    PosY,
    NegY,
    PosZ,
    NegZ,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize, Deserialize, Hash)]
#[serde(deny_unknown_fields)]
pub struct TileKey {
    pub face: Face,
    pub level: u8,
    pub x: u32,
    pub y: u32,
}

impl TileKey {
    fn valid(self) -> bool {
        self.level <= 24 && self.x < (1u32 << self.level) && self.y < (1u32 << self.level)
    }
    pub fn parent(self) -> Option<Self> {
        (self.valid() && self.level > 0).then(|| Self {
            level: self.level - 1,
            x: self.x / 2,
            y: self.y / 2,
            ..self
        })
    }
    pub fn children(self) -> Result<[Self; 4], String> {
        if !self.valid() || self.level == 24 {
            return Err("invalid or terminal terrain key".into());
        }
        Ok(std::array::from_fn(|i| Self {
            level: self.level + 1,
            x: self.x * 2 + i as u32 % 2,
            y: self.y * 2 + i as u32 / 2,
            ..self
        }))
    }

    /// Build the numerator in integer chart coordinates. Shared samples then
    /// take the same floating-point path even at two different resolutions.
    pub fn direction(self, cell: [u32; 2], segments: u32) -> Result<Vec3, String> {
        if !self.valid()
            || !(1..=256).contains(&segments)
            || !segments.is_power_of_two()
            || cell.iter().any(|&i| i > segments)
        {
            return Err("invalid terrain tile address or resolution".into());
        }
        let side = u64::from(segments) << self.level;
        let coord = |t: u32, i: u32| {
            let n = u64::from(t) * u64::from(segments) + u64::from(i);
            (2. * n as f64 - side as f64) / side as f64
        };
        let u = coord(self.x, cell[0]);
        let v = coord(self.y, cell[1]);
        let p = match self.face {
            Face::PosX => [1., u, v],
            Face::NegX => [-1., -u, v],
            Face::PosY => [-u, 1., v],
            Face::NegY => [u, -1., v],
            Face::PosZ => [-v, u, 1.],
            Face::NegZ => [v, u, -1.],
        };
        Ok(Vec3::from(p).normalize())
    }
}

pub struct Tile {
    pub key: TileKey,
    pub segments: u32,
    /// Includes the shared outer row and column. Row-major from the low corner.
    pub samples: Vec<Surface>,
    pub heights_m: [f64; 2],
}

#[derive(Debug, Clone, Copy)]
pub struct Contact {
    pub height_m: f64,
    pub normal: Vec3,
    pub site: Option<u32>,
}

pub struct Patch {
    chart: Chart,
    axis: Vec<f64>,
    vertices: Vec<Surface>,
    bounds: [f64; 2],
    slope_bound: f64,
    grain: noise::Perlin,
    max_m: f64,
}

impl Planet {
    pub fn tile(&self, key: TileKey, segments: u32) -> Result<Tile, String> {
        key.direction([0, 0], segments)?;
        let mut samples = Vec::with_capacity((segments as usize + 1).pow(2));
        let mut heights_m = [f64::INFINITY, 0.0_f64];
        for j in 0..=segments {
            for i in 0..=segments {
                let s = self.sample(key.direction([i, j], segments)?);
                heights_m[0] = heights_m[0].min(s.height_m);
                heights_m[1] = heights_m[1].max(s.height_m);
                samples.push(s)
            }
        }
        Ok(Tile {
            key,
            segments,
            samples,
            heights_m,
        })
    }
    /// Set the canonical contact mesh independently of visual LOD. `axis_m`
    /// is shared by east and south. Non-uniform spacing permits a finer apron.
    pub fn patch(&self, center: Vec3, axis_m: &[f64]) -> Result<Patch, String> {
        let chart = Chart::new(center, self.spec.radius_m)?;
        let n = axis_m.len();
        if !(2..=513).contains(&n)
            || axis_m
                .iter()
                .any(|x| !x.is_finite() || x.abs() > chart.radius * 0.25)
            || axis_m.windows(2).any(|p| p[1] - p[0] < 0.01)
        {
            return Err("invalid terrain patch spacing or extent".into());
        }
        let mut vertices = Vec::<Surface>::with_capacity(n * n);
        let mut bounds = [f64::INFINITY, 0.0_f64];
        let mut steep = [0.0_f64; 2];
        for (j, &z) in axis_m.iter().enumerate() {
            for (i, &x) in axis_m.iter().enumerate() {
                let s = self.sample(chart.direction(x, z));
                let k = vertices.len();
                if i > 0 {
                    steep[0] = steep[0]
                        .max((s.height_m - vertices[k - 1].height_m).abs() / (x - axis_m[i - 1]));
                }
                if j > 0 {
                    steep[1] = steep[1]
                        .max((s.height_m - vertices[k - n].height_m).abs() / (z - axis_m[j - 1]));
                }
                bounds[0] = bounds[0].min(s.height_m);
                bounds[1] = bounds[1].max(s.height_m);
                vertices.push(s)
            }
        }
        Ok(Patch {
            chart,
            grain: noise::Perlin::new(self.spec.seed ^ 0xb9f3_4cdb),
            max_m: self.spec.relief_m,
            axis: axis_m.to_vec(),
            vertices,
            bounds,
            slope_bound: steep[0].hypot(steep[1]),
        })
    }
}

impl Patch {
    pub fn axis_m(&self) -> &[f64] {
        &self.axis
    }
    pub fn vertices(&self) -> &[Surface] {
        &self.vertices
    }
    pub fn height_bounds_m(&self) -> [f64; 2] {
        self.bounds
    }
    pub fn slope_bound(&self) -> f64 {
        self.slope_bound
    }
    pub fn offset(&self, direction: Vec3) -> Option<[f64; 2]> {
        self.chart.offset(direction)
    }
    pub fn direction(&self, x: f64, z: f64) -> Result<Vec3, String> {
        self.index(x)?;
        self.index(z)?;
        Ok(self.chart.direction(x, z))
    }
    fn index(&self, x: f64) -> Result<usize, String> {
        let n = self.axis.len();
        if !(self.axis[0] - 1e-7..=self.axis[n - 1] + 1e-7).contains(&x) {
            return Err("physical patch does not cover this coordinate".into());
        }
        Ok(self.axis.partition_point(|u| *u <= x).clamp(1, n - 1) - 1)
    }
    /// Conservative bound over all triangles meeting the axis-aligned
    /// corridor. Never extrapolate beyond the accepted patch.
    pub fn ceiling(&self, a: [f64; 2], b: [f64; 2]) -> Result<f64, String> {
        let cells = |p: [f64; 2]| Ok::<_, String>([self.index(p[0])?, self.index(p[1])?]);
        let x = cells(a)?;
        let y = cells(b)?;
        let mut result = 0.0_f64;
        for j in x[1].min(y[1])..=x[1].max(y[1]) + 1 {
            for i in x[0].min(y[0])..=x[0].max(y[0]) + 1 {
                result = result.max(self.vertices[j * self.axis.len() + i].height_m)
            }
        }
        Ok(result)
    }
    /// Height and analytic surface normal on the exact indexed triangles.
    /// Each quad is split from (i+1,j) to (i,j+1), like the renderer.
    pub fn contact(&self, point: Vec3) -> Result<Contact, String> {
        let [x, z] = self
            .chart
            .offset(point)
            .ok_or("point behind terrain chart")?;
        let i = self.index(x)?;
        let j = self.index(z)?;
        let (x0, z0) = (self.axis[i], self.axis[j]);
        let (dx, dz) = (self.axis[i + 1] - x0, self.axis[j + 1] - z0);
        let n = self.axis.len();
        let k = i + j * n;
        let (a, b, c, d) = (
            self.vertices[k],
            self.vertices[k + 1],
            self.vertices[k + n],
            self.vertices[k + n + 1],
        );
        Ok(self.on_triangle([x, z], [x0, z0], [dx, dz], [a, b, c, d]))
    }
    fn on_triangle(
        &self,
        [x, z]: [f64; 2],
        [x0, z0]: [f64; 2],
        [dx, dz]: [f64; 2],
        [a, b, c, d]: [Surface; 4],
    ) -> Contact {
        let (u, v) = (((x - x0) / dx).clamp(0., 1.), ((z - z0) / dz).clamp(0., 1.));
        let (a, sgn, u, v) = if u + v <= 1. {
            (a, 1., u, v)
        } else {
            (d, -1., 1. - v, 1. - u)
        };
        let height_m = a.height_m + u * (b.height_m - a.height_m) + v * (c.height_m - a.height_m);
        let site = if a.site == b.site && a.site == c.site {
            a.site
        } else {
            None
        };
        let (h_x, h_z) = if sgn > 0. {
            (b.height_m - a.height_m, c.height_m - a.height_m)
        } else {
            (d.height_m - c.height_m, d.height_m - b.height_m)
        };
        let radial = self.chart.direction(x, z);
        let (east, up, south) = (self.chart.east, self.chart.up, self.chart.south);
        let r = self.chart.radius;
        let q = r / ((r + height_m) * radial.dot(&up));
        let normal = (radial
            - (east - up * (x / r)) * (q * h_x / dx)
            - (south - up * (z / r)) * (q * h_z / dz))
            .normalize();
        Contact {
            height_m,
            normal,
            site,
        }
    }
}
