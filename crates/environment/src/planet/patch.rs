//! Addressable spherical tiles for distant surfaces, and fixed physical
//! triangles for a high-interest area. Render streams do not replace contact.
use super::{Chart, FINE_M, Memo, Planet, Surface};
mod detail;
mod lattice;
pub use detail::{Detail, Relief};
use gravity_spatial::Vec3;
use lattice::Lattice;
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

enum Mesh {
    /// Every vertex is stored. The spacing may vary.
    Stored {
        axis: Vec<f64>,
        vertices: Vec<Surface>,
    },
    Even(Box<Lattice>),
}

/// One cell of the contact mesh: its low corner, size and corners in rows.
struct Cell {
    low: [f64; 2],
    size: [f64; 2],
    corners: [Surface; 4],
}

pub struct Patch {
    chart: Chart,
    mesh: Mesh,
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
        let mut memo = Memo::default();
        for j in 0..=segments {
            for i in 0..=segments {
                let s = self.sample(key.direction([i, j], segments)?, FINE_M, &mut memo);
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
        let mut memo = Memo::default();
        for (j, &z) in axis_m.iter().enumerate() {
            for (i, &x) in axis_m.iter().enumerate() {
                let s = self.sample(chart.direction(x, z), FINE_M, &mut memo);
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
            mesh: Mesh::Stored {
                axis: axis_m.to_vec(),
                vertices,
            },
            bounds,
            slope_bound: steep[0].hypot(steep[1]),
        })
    }

    /// A contact mesh with square cells of one size, `half_cells` to each
    /// side of the centre. Cells are sampled when a query first needs them.
    pub fn lattice(&self, center: Vec3, cell_m: f64, half_cells: u32) -> Result<Patch, String> {
        let chart = Chart::new(center, self.spec.radius_m)?;
        if !(0.5..=1000.).contains(&cell_m)
            || !(1..=1 << 20).contains(&half_cells)
            || f64::from(half_cells) * cell_m > chart.radius * 0.25
        {
            return Err("invalid terrain lattice spacing or extent".into());
        }
        Ok(Patch {
            chart,
            grain: noise::Perlin::new(self.spec.seed ^ 0xb9f3_4cdb),
            max_m: self.spec.relief_m,
            mesh: Mesh::Even(Box::new(Lattice::new(
                self.clone(),
                chart,
                cell_m,
                half_cells as i32,
            ))),
            bounds: [0., self.spec.relief_m],
            slope_bound: f64::INFINITY,
        })
    }
}

impl Patch {
    /// The stored axis. An even lattice has none.
    pub fn axis_m(&self) -> &[f64] {
        match &self.mesh {
            Mesh::Stored { axis, .. } => axis,
            Mesh::Even(_) => &[],
        }
    }
    /// The stored vertices. An even lattice has none.
    pub fn vertices(&self) -> &[Surface] {
        match &self.mesh {
            Mesh::Stored { vertices, .. } => vertices,
            Mesh::Even(_) => &[],
        }
    }
    /// Lowest and highest ground. For an even lattice this is the range that
    /// the definition allows.
    pub fn height_bounds_m(&self) -> [f64; 2] {
        self.bounds
    }
    /// Steepest facet. An even lattice only knows it near a place, see
    /// `slope_near`.
    pub fn slope_bound(&self) -> f64 {
        self.slope_bound
    }
    /// Steepest facet of all cells that meet a rectangle, from above. `None`
    /// if it leaves the mesh or is too wide for an even lattice to answer.
    pub fn slope_near(&self, low: [f64; 2], high: [f64; 2]) -> Option<f64> {
        match &self.mesh {
            Mesh::Stored { .. } => Some(self.slope_bound),
            Mesh::Even(l) => {
                let [a, b] =
                    [low, high].map(|p| Some([self.index(p[0]).ok()?, self.index(p[1]).ok()?]));
                Some(l.extremes(a?, b?)?[1])
            }
        }
    }
    /// One vertex of an even lattice by its integer address, also outside the
    /// part with contact. For drawing: a coarser tile takes every second,
    /// fourth or later vertex. `stride` is that number. What such a tile can
    /// not show is left out; the rest lies on the same ground.
    pub fn vertex(&self, memo: &mut Memo, i: i32, j: i32, stride: u32) -> Option<Surface> {
        match &self.mesh {
            Mesh::Stored { .. } => None,
            Mesh::Even(l) => Some(l.sample(memo, i, j, stride)),
        }
    }
    /// Relief that a swamp would have there, over its water. It takes a
    /// small share of the time of a vertex.
    pub fn mire(&self, i: i32, j: i32, stride: u32) -> Option<f64> {
        match &self.mesh {
            Mesh::Stored { .. } => None,
            Mesh::Even(l) => Some(l.mire(i, j, stride)),
        }
    }
    /// Works out a part of the ground within `wide` metres of the way from `a`
    /// to `b`, so that a later question there need not wait. It never changes an
    /// answer. False once all of it is known.
    pub fn prepare(&self, a: [f64; 2], b: [f64; 2], wide: f64) -> bool {
        match &self.mesh {
            Mesh::Stored { .. } => false,
            Mesh::Even(l) => l.prepare(a, b, wide),
        }
    }

    /// Exact height of `vertex`, using its lattice direction and detail.
    /// This leaves the memo's view spacing untouched, just as `vertex` does.
    pub fn vertex_height(&self, memo: &mut Memo, i: i32, j: i32, stride: u32) -> Option<f64> {
        match &self.mesh {
            Mesh::Stored { .. } => None,
            Mesh::Even(l) => Some(l.sample_height(memo, i, j, stride)),
        }
    }
    pub fn offset(&self, direction: Vec3) -> Option<[f64; 2]> {
        self.chart.offset(direction)
    }
    pub fn direction(&self, x: f64, z: f64) -> Result<Vec3, String> {
        self.index(x)?;
        self.index(z)?;
        Ok(self.chart.direction(x, z))
    }
    /// The cell that holds a coordinate, counted from the first stored vertex
    /// or from the centre of an even lattice.
    fn index(&self, x: f64) -> Result<i32, String> {
        let outside = || "physical patch does not cover this coordinate".to_string();
        match &self.mesh {
            Mesh::Stored { axis, .. } => {
                let n = axis.len();
                if !(axis[0] - 1e-7..=axis[n - 1] + 1e-7).contains(&x) {
                    return Err(outside());
                }
                Ok(axis.partition_point(|u| *u <= x).clamp(1, n - 1) as i32 - 1)
            }
            Mesh::Even(l) => {
                let edge = f64::from(l.half) * l.cell + 1e-7;
                if !(-edge..=edge).contains(&x) {
                    return Err(outside());
                }
                Ok(((x / l.cell).floor() as i32).clamp(-l.half, l.half - 1))
            }
        }
    }
    fn cell(&self, x: f64, z: f64) -> Result<Cell, String> {
        let (i, j) = (self.index(x)?, self.index(z)?);
        Ok(match &self.mesh {
            Mesh::Stored { axis, vertices } => {
                let (n, i, j) = (axis.len(), i as usize, j as usize);
                let k = i + j * n;
                Cell {
                    low: [axis[i], axis[j]],
                    size: [axis[i + 1] - axis[i], axis[j + 1] - axis[j]],
                    corners: [
                        vertices[k],
                        vertices[k + 1],
                        vertices[k + n],
                        vertices[k + n + 1],
                    ],
                }
            }
            Mesh::Even(l) => Cell {
                low: [f64::from(i) * l.cell, f64::from(j) * l.cell],
                size: [l.cell; 2],
                corners: l.quad(i, j),
            },
        })
    }
    /// Conservative bound over all triangles meeting the axis-aligned
    /// corridor. Never extrapolate beyond the accepted patch.
    pub fn ceiling(&self, a: [f64; 2], b: [f64; 2]) -> Result<f64, String> {
        let cells = |p: [f64; 2]| Ok::<_, String>([self.index(p[0])?, self.index(p[1])?]);
        let x = cells(a)?;
        let y = cells(b)?;
        let low = [x[0].min(y[0]), x[1].min(y[1])];
        let high = [x[0].max(y[0]), x[1].max(y[1])];
        match &self.mesh {
            Mesh::Stored { axis, vertices } => {
                let mut result = 0.0_f64;
                for j in low[1]..=high[1] + 1 {
                    for i in low[0]..=high[0] + 1 {
                        result = result.max(vertices[j as usize * axis.len() + i as usize].height_m)
                    }
                }
                Ok(result)
            }
            Mesh::Even(l) => Ok(l.extremes(low, high).map_or(self.max_m, |[top, _]| top)),
        }
    }
    /// Height and analytic surface normal on the exact indexed triangles.
    /// Each quad is split from (i+1,j) to (i,j+1), like the renderer.
    pub fn contact(&self, point: Vec3) -> Result<Contact, String> {
        let [x, z] = self
            .chart
            .offset(point)
            .ok_or("point behind terrain chart")?;
        let cell = self.cell(x, z)?;
        Ok(self
            .on_triangle([x, z], cell.low, cell.size, cell.corners)
            .0)
    }
    fn on_triangle(
        &self,
        [x, z]: [f64; 2],
        [x0, z0]: [f64; 2],
        [dx, dz]: [f64; 2],
        [a, b, c, d]: [Surface; 4],
    ) -> (Contact, f64, f64) {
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
        (
            Contact {
                height_m,
                normal,
                site,
            },
            a.pool_m + u * (b.pool_m - a.pool_m) + v * (c.pool_m - a.pool_m),
            a.temperature_k
                + u * (b.temperature_k - a.temperature_k)
                + v * (c.temperature_k - a.temperature_k),
        )
    }
}
