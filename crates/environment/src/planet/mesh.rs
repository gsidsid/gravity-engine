//! Triangles for any solid that is given as a distance. Dual contouring: one
//! point in each cell that the surface crosses, placed where the planes of the
//! crossings meet, so ledges, cracks and broken edges stay sharp.
//!
//! Blocks are fixed to the body and never to the camera. A block needs to know
//! only which of its 26 neighbours are one level coarser or finer to join them
//! without a crack. Every block gives the same bits in any order.
use super::bedrock::{Key, P, dot, unit};
use std::collections::HashMap;

/// What the solid says about one point.
#[derive(Clone, Copy, Debug)]
pub struct Sample {
    /// A safe step: no surface is closer. It may claim less room than there
    /// is, never more. It only decides which space to skip.
    pub distance: f64,
    /// Zero on the surface and below zero inside. Vertices, edges and normals
    /// come from this one.
    pub field: f64,
    pub kind: u32,
    pub key: Key,
    pub unit: u32,
    /// The point in the rock's own frame, and that frame's axes in the body's.
    pub place: P,
    pub axes: [P; 3],
}
pub const UPRIGHT: [P; 3] = [[1., 0., 0.], [0., 1., 0.], [0., 0., 1.]];

pub trait Solid {
    /// Details smaller than `fine` have faded out.
    fn solid(&mut self, p: P, fine: f64) -> Sample;
    /// A cheap first question, to pass over empty or full space. No surface is
    /// closer than its size, and below zero means inside. Zero says nothing.
    fn rough(&mut self, _p: P, _fine: f64) -> f64 {
        0.
    }
}
impl<F: FnMut(P, f64) -> Sample> Solid for F {
    fn solid(&mut self, p: P, fine: f64) -> Sample {
        self(p, fine)
    }
}

/// A lattice fixed to the body. A block has `cells` cells along each axis, an
/// even number, and a cell of level n is `cell_m` * 2^n wide.
#[derive(Clone, Copy, Debug)]
pub struct Grid {
    pub origin: P,
    pub cell_m: f64,
    pub cells: [i32; 3],
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub struct Block {
    pub level: u8,
    pub at: [i64; 3],
}
/// Levels around a block: 0 the same, 1 coarser, -1 finer. The neighbour at
/// (x, y, z), each -1 to 1, is entry (x + 1) + 3 (y + 1) + 9 (z + 1).
/// Blocks that touch, even at a corner, may differ by one level only.
pub type Around = [i8; 27];
pub const EVEN: Around = [0; 27];

#[derive(Clone, Copy, Debug)]
pub struct Vertex {
    /// From the low corner of the block.
    pub position: P,
    pub normal: P,
    pub place: P,
    pub kind: u32,
    pub key: Key,
    pub unit: u32,
}
#[derive(Clone, Debug, Default)]
pub struct Mesh {
    pub vertices: Vec<Vertex>,
    /// Three for each triangle, counter-clockwise from outside.
    pub indices: Vec<u32>,
    /// Questions asked of the solid.
    pub samples: u64,
}

/// Faces that meet at more than about 37 degrees keep an edge between them.
const CREASE: f64 = 0.8;

type I = [i32; 3];
/// One side of a point: the crossings that belong to one face of one rock.
struct Side {
    normal: P,
    sum: P,
    vertex: u32,
}
struct Dual {
    first: usize,
    count: usize,
}
#[derive(Clone, Copy)]
struct Cross {
    at: P,
    normal: P,
    here: Sample,
}

struct Work<'a, S: Solid> {
    solid: &'a mut S,
    origin: P,
    cell: f64,
    n: I,
    around: Around,
    /// Distances at lattice points from -2 to n + 2. NaN is not asked yet.
    field: Vec<f64>,
    cross: HashMap<(I, u8, i32), Cross>,
    dual: HashMap<(I, bool), Dual>,
    sides: Vec<Side>,
    mesh: Mesh,
}

impl<S: Solid> Work<'_, S> {
    fn ask(&mut self, p: P, fine: f64) -> Sample {
        self.mesh.samples += 1;
        let p = std::array::from_fn(|a| self.origin[a] + p[a]);
        self.solid.solid(p, fine)
    }
    fn slot(&self, i: I) -> usize {
        let w = |a: usize| (self.n[a] + 5) as usize;
        (i[0] + 2) as usize + w(0) * ((i[1] + 2) as usize + w(1) * (i[2] + 2) as usize)
    }
    fn level(&self, side: I) -> i8 {
        self.around[(side[0] + 1 + 3 * (side[1] + 1) + 9 * (side[2] + 1)) as usize]
    }
    /// Blocks that hold the point or edge from `lo` to `hi`, as a range on each
    /// axis.
    fn touch(&self, lo: I, hi: I) -> [(i32, i32); 3] {
        std::array::from_fn(|a| {
            let side = |low: i32, high: i32| {
                if low >= self.n[a] {
                    1
                } else if high <= 0 {
                    -1
                } else {
                    0
                }
            };
            if lo[a] < hi[a] {
                (side(lo[a], hi[a]), side(lo[a], hi[a]))
            } else {
                (side(lo[a] - 1, lo[a]), side(lo[a], lo[a] + 1))
            }
        })
    }
    /// All blocks that share a place ask for it at the coarsest `fine` of
    /// them. So they agree on which points are inside.
    fn fine(&self, lo: I, hi: I) -> f64 {
        let t = self.touch(lo, hi);
        for x in t[0].0..=t[0].1 {
            for y in t[1].0..=t[1].1 {
                for z in t[2].0..=t[2].1 {
                    if self.level([x, y, z]) > 0 {
                        return self.cell * 2.;
                    }
                }
            }
        }
        self.cell
    }
    fn at(&self, i: I) -> P {
        std::array::from_fn(|a| i[a] as f64 * self.cell)
    }
    fn value(&mut self, i: I) -> f64 {
        let s = self.slot(i);
        if self.field[s].is_nan() {
            let (p, fine) = (self.at(i), self.fine(i, i));
            self.field[s] = self.ask(p, fine).field;
        }
        self.field[s]
    }
    fn fill(&mut self, lo: I, hi: I, inside: bool) {
        let far = if inside {
            f64::NEG_INFINITY
        } else {
            f64::INFINITY
        };
        for z in lo[2]..=hi[2] {
            for y in lo[1]..=hi[1] {
                for x in lo[0]..=hi[0] {
                    let s = self.slot([x, y, z]);
                    self.field[s] = far;
                }
            }
        }
    }
    /// Give every point its sign. Space that the solid says is free of surface
    /// is filled without asking again.
    fn scan(&mut self, lo: I, hi: I) {
        let wide = (0..3).map(|a| hi[a] - lo[a]).max().unwrap_or(0);
        if wide < 0 {
            return;
        }
        let half: P = std::array::from_fn(|a| 0.5 * (hi[a] - lo[a]) as f64 * self.cell);
        let mid: P = std::array::from_fn(|a| lo[a] as f64 * self.cell + half[a]);
        // Shapes at the next `fine` differ by less than two of its sizes.
        let reach = dot(half, half).sqrt() + 2. * self.cell;
        let quick = {
            let p = std::array::from_fn(|a| self.origin[a] + mid[a]);
            self.solid.rough(p, self.cell)
        };
        if quick.abs() > reach {
            self.fill(lo, hi, quick < 0.);
            return;
        }
        if wide <= 1 {
            for z in lo[2]..=hi[2] {
                for y in lo[1]..=hi[1] {
                    for x in lo[0]..=hi[0] {
                        self.value([x, y, z]);
                    }
                }
            }
            return;
        }
        let here = self.ask(mid, self.cell);
        if here.distance.abs() > reach {
            self.fill(lo, hi, here.field < 0.);
            return;
        }
        for k in 0..8 {
            let (mut a, mut b) = (lo, hi);
            for i in 0..3 {
                let m = (lo[i] + hi[i]).div_euclid(2);
                if k >> i & 1 == 0 {
                    b[i] = m
                } else {
                    a[i] = m + 1
                }
            }
            if (0..3).all(|i| a[i] <= b[i]) {
                self.scan(a, b)
            }
        }
    }
    /// Where the surface crosses the edge from `i` along `axis`.
    fn crossing(&mut self, i: I, axis: usize, long: i32) -> Option<Cross> {
        let mut j = i;
        j[axis] += long;
        let (mut a, mut b) = (self.value(i), self.value(j));
        if (a < 0.) == (b < 0.) {
            return None;
        }
        if let Some(c) = self.cross.get(&(i, axis as u8, long)) {
            return Some(*c);
        }
        let fine = self.fine(i, j);
        let (p, wide) = (self.at(i), long as f64 * self.cell);
        let on = |t: f64| {
            let mut q = p;
            q[axis] += t * wide;
            q
        };
        if a.is_infinite() {
            a = self.ask(p, fine).field
        }
        if b.is_infinite() {
            b = self.ask(on(1.), fine).field
        }
        let inside = self.value(i) < 0.;
        let (mut lo, mut hi) = (0., 1.);
        let mut t = 0.5;
        let mut here = None;
        for _ in 0..3 {
            t = if (a < 0.) != (b < 0.) {
                (a / (a - b)).clamp(0.02, 0.98)
            } else {
                0.5
            };
            t = lo + (hi - lo) * t;
            let s = self.ask(on(t), fine);
            here = Some(s);
            if s.field.abs() < 0.01 * wide {
                break;
            }
            if (s.field < 0.) == inside {
                lo = t;
                a = s.field
            } else {
                hi = t;
                b = s.field
            }
        }
        let (at, here) = (on(t), here?);
        let h = 0.03 * fine;
        let slope: P = std::array::from_fn(|a| {
            let mut q = at;
            q[a] += h;
            self.ask(q, fine).field - here.field
        });
        let mut normal = unit(slope);
        // In a crack thinner than the step the slope can say nothing.
        let size = dot(normal, normal);
        if size.is_nan() || size < 0.5 {
            normal = [0.; 3];
            normal[axis] = if inside { 1. } else { -1. }
        }
        let c = Cross { at, normal, here };
        self.cross.insert((i, axis as u8, long), c);
        Some(c)
    }
    /// The point of a cell, made once. `wide` cells belong to a coarser block.
    fn dual(&mut self, cell: I, wide: bool) -> (I, bool) {
        let id = (cell, wide);
        if self.dual.contains_key(&id) {
            return id;
        }
        let s = if wide { 2 } else { 1 };
        let mut found: Vec<Cross> = Vec::with_capacity(12);
        for axis in 0..3 {
            for k in 0..4 {
                let mut i = cell;
                i[(axis + 1) % 3] += s * (k & 1);
                i[(axis + 2) % 3] += s * (k >> 1);
                if let Some(c) = self.crossing(i, axis, s) {
                    found.push(c)
                }
            }
        }
        let low = self.at(cell);
        let size = s as f64 * self.cell;
        if found.is_empty() {
            // A finer neighbour saw something that this cell's corners missed.
            let mut p = low.map(|v| v + 0.5 * size);
            let mut last = None;
            for _ in 0..4 {
                let here = self.ask(p, size);
                let h = 0.03 * size;
                let g = unit(std::array::from_fn(|a| {
                    let mut q = p;
                    q[a] += h;
                    self.ask(q, size).field - here.field
                }));
                last = Some(Cross {
                    at: p,
                    normal: g,
                    here,
                });
                p = std::array::from_fn(|a| {
                    (p[a] - g[a] * here.field).clamp(low[a], low[a] + size)
                });
            }
            found.extend(last);
        }
        let share = 1. / found.len() as f64;
        let mean: P = std::array::from_fn(|a| found.iter().map(|c| c.at[a]).sum::<f64>() * share);
        // Least squares over the planes, held to the mean where they say little.
        let hold = 0.03 * found.len() as f64;
        let mut m = [[hold, 0., 0.], [0., hold, 0.], [0., 0., hold]];
        let mut r = [0.; 3];
        for c in &found {
            let off = dot(
                c.normal,
                [c.at[0] - mean[0], c.at[1] - mean[1], c.at[2] - mean[2]],
            );
            for a in 0..3 {
                for b in 0..3 {
                    m[a][b] += c.normal[a] * c.normal[b]
                }
                r[a] += c.normal[a] * off
            }
        }
        let x = solve(m, r);
        let p: P = std::array::from_fn(|a| (mean[a] + x[a]).clamp(low[a], low[a] + size));
        let first = self.sides.len();
        for c in &found {
            let near = self.sides[first..].iter().position(|s| {
                let v = &self.mesh.vertices[s.vertex as usize];
                dot(s.normal, c.normal) > CREASE
                    && (v.key, v.unit, v.kind) == (c.here.key, c.here.unit, c.here.kind)
            });
            if let Some(n) = near {
                let s = &mut self.sides[first + n];
                s.sum = [
                    s.sum[0] + c.normal[0],
                    s.sum[1] + c.normal[1],
                    s.sum[2] + c.normal[2],
                ];
                s.normal = unit(s.sum);
                self.mesh.vertices[s.vertex as usize].normal = s.normal;
                continue;
            }
            let off = [p[0] - c.at[0], p[1] - c.at[1], p[2] - c.at[2]];
            self.sides.push(Side {
                normal: c.normal,
                sum: c.normal,
                vertex: self.mesh.vertices.len() as u32,
            });
            self.mesh.vertices.push(Vertex {
                position: p,
                normal: c.normal,
                place: std::array::from_fn(|a| c.here.place[a] + dot(off, c.here.axes[a])),
                kind: c.here.kind,
                key: c.here.key,
                unit: c.here.unit,
            });
        }
        self.dual.insert(
            id,
            Dual {
                first,
                count: self.sides.len() - first,
            },
        );
        id
    }
    /// The vertex on the side of a cell's point that faces most like `c`.
    fn side(&self, id: (I, bool), c: &Cross) -> u32 {
        let d = &self.dual[&id];
        let (mut best, mut score) = (0, f64::NEG_INFINITY);
        for s in &self.sides[d.first..d.first + d.count] {
            let v = &self.mesh.vertices[s.vertex as usize];
            let same = v.key == c.here.key && v.unit == c.here.unit;
            let like = dot(s.normal, c.normal) + if same { 4. } else { 0. };
            if like > score {
                score = like;
                best = s.vertex
            }
        }
        best
    }
    /// An edge between two or more blocks belongs to the finest of them, and
    /// among equals to the first.
    fn mine(&self, i: I, axis: usize) -> bool {
        let mut j = i;
        j[axis] += 1;
        let t = self.touch(i, j);
        for z in t[2].0..=t[2].1 {
            for y in t[1].0..=t[1].1 {
                for x in t[0].0..=t[0].1 {
                    if [x, y, z] == [0, 0, 0] {
                        continue;
                    }
                    let l = self.level([x, y, z]);
                    if l < 0 || l == 0 && (z, y, x) < (0, 0, 0) {
                        return false;
                    }
                }
            }
        }
        true
    }
    fn edge(&mut self, i: I, axis: usize) {
        let mut j = i;
        j[axis] += 1;
        let (a, b) = (self.value(i), self.value(j));
        if (a < 0.) == (b < 0.) || !self.mine(i, axis) {
            return;
        }
        let Some(c) = self.crossing(i, axis, 1) else {
            return;
        };
        let (u, v) = ((axis + 1) % 3, (axis + 2) % 3);
        let mut ring = [([0; 3], false); 4];
        for (k, (du, dv)) in [(-1, -1), (0, -1), (0, 0), (-1, 0)].iter().enumerate() {
            let mut cell = i;
            cell[u] += du;
            cell[v] += dv;
            let side = std::array::from_fn(|a| {
                if cell[a] < 0 {
                    -1
                } else if cell[a] >= self.n[a] {
                    1
                } else {
                    0
                }
            });
            let wide = self.level(side) > 0;
            if wide {
                cell = cell.map(|x| x.div_euclid(2) * 2)
            }
            ring[k] = self.dual(cell, wide);
        }
        let mut turn: Vec<(I, bool)> = Vec::with_capacity(4);
        for r in ring.iter() {
            if !turn.contains(r) {
                turn.push(*r)
            }
        }
        if turn.len() < 3 {
            return;
        }
        if a >= 0. {
            turn.reverse()
        }
        let q: Vec<u32> = turn.iter().map(|id| self.side(*id, &c)).collect();
        if q.len() == 3 {
            self.mesh.indices.extend_from_slice(&q);
            return;
        }
        // Split a bent quad along the diagonal that follows its edge.
        let at = |k: usize| self.mesh.vertices[q[k] as usize].position;
        let bend = |a: usize, b: usize, c: usize, d: usize| {
            dot(face(at(a), at(b), at(c)), face(at(a), at(c), at(d)))
        };
        // Points of a cell are shared by all its sides, so both ways close.
        if bend(0, 1, 2, 3) >= bend(1, 2, 3, 0) {
            self.mesh
                .indices
                .extend_from_slice(&[q[0], q[1], q[2], q[0], q[2], q[3]])
        } else {
            self.mesh
                .indices
                .extend_from_slice(&[q[1], q[2], q[3], q[1], q[3], q[0]])
        }
    }
}
fn face(a: P, b: P, c: P) -> P {
    let (u, v) = (
        [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
    );
    unit([
        u[1] * v[2] - u[2] * v[1],
        u[2] * v[0] - u[0] * v[2],
        u[0] * v[1] - u[1] * v[0],
    ])
}
/// Solves a symmetric 3x3 system that is never singular.
fn solve(m: [[f64; 3]; 3], r: P) -> P {
    let c = |a: usize, b: usize, c: usize, d: usize| m[a][b] * m[c][d] - m[a][d] * m[c][b];
    let (x, y, z) = (c(1, 1, 2, 2), c(1, 2, 2, 0), c(1, 0, 2, 1));
    let det = m[0][0] * x + m[0][1] * y + m[0][2] * z;
    let inv = [
        [x, y, z],
        [y, c(0, 0, 2, 2), c(0, 1, 2, 0)],
        [z, c(0, 1, 2, 0), c(0, 0, 1, 1)],
    ];
    std::array::from_fn(|a| dot(inv[a], r) / det)
}

/// Mesh one block of the grid.
pub fn mesh(solid: &mut impl Solid, grid: &Grid, block: Block, around: &Around) -> Mesh {
    let n = grid.cells;
    assert!(n.iter().all(|&c| c >= 2 && c % 2 == 0));
    let cell = grid.cell_m * (1u64 << block.level) as f64;
    let mut w = Work {
        solid,
        origin: std::array::from_fn(|a| {
            grid.origin[a] + (block.at[a] * i64::from(n[a])) as f64 * cell
        }),
        cell,
        n,
        around: *around,
        field: vec![f64::NAN; n.iter().map(|&c| (c + 5) as usize).product()],
        cross: HashMap::new(),
        dual: HashMap::new(),
        sides: vec![],
        mesh: Mesh::default(),
    };
    w.scan([0; 3], n);
    for z in 0..=n[2] {
        for y in 0..=n[1] {
            for x in 0..=n[0] {
                let i = [x, y, z];
                for axis in 0..3 {
                    if i[axis] < n[axis] {
                        w.edge(i, axis)
                    }
                }
            }
        }
    }
    w.mesh
}
