//! Bare rock on steep land, in square tiles around the camera, as triangles.
//!
//! The rock is one solid that is fixed to the ground, with layers, slabs,
//! roofs and cracks. A tile is cut into cubes, and each cube with rock in it
//! becomes one piece in the format of `stones`. Soil covers what is gentle:
//! the ground itself sinks to the soil where the rock is bare.
use super::{
    CELL_M, World, read,
    stones::{self, Pieces, ROW, shown},
};
use gravity_environment::planet::{
    Patch, Surface,
    bedrock::{Column, Crag, Key, P, Rock, bare, child, down, draw},
    mesh::{Block, EVEN, Grid, Sample, Solid, UPRIGHT, Vertex, mesh},
    skin::{Place, clamp},
};

/// Side of the finest tile. The browser's `rubble.ts` must use the same.
const TILE_M: f64 = 8.;
/// Tiles of the coarsest level are 128 m wide.
const TOP: u8 = 4;
/// Cells along the side of a cube, and cubes along the side of a tile.
const CELLS: i32 = 16;
const CUBES: i64 = 2;

pub(super) fn key(seed: u32) -> Key {
    child(child(u64::from(seed), 0x7374), 9)
}

/// The ground before soil slid off it, smooth between its vertices: an 8 m
/// facet must not show in rock.
struct Sheet {
    low: [i32; 2],
    count: i32,
    all: Vec<([f64; 3], Surface)>,
}
impl Sheet {
    fn new(w: &World, patch: &Patch, low: [f64; 2], size: f64) -> Option<Self> {
        let edge = |v: f64| (v / CELL_M).floor() as i32;
        let from = low.map(|v| edge(v - 12.));
        let count = edge(size + 24.) + 3;
        let mut memo = w.memo.borrow_mut();
        let row = (count + 2) as usize;
        let mut raw = Vec::with_capacity(row * row);
        for j in -1..=count {
            for i in -1..=count {
                raw.push(patch.plain(&mut memo, from[0] + i, from[1] + j)?);
            }
        }
        let mut all = Vec::with_capacity((count * count) as usize);
        for j in 1..=count as usize {
            for i in 1..=count as usize {
                let k = j * row + i;
                let h = |k: usize| raw[k].height_m;
                let slope = |a, b| (h(a) - h(b)) / (2. * CELL_M);
                all.push(([h(k), slope(k + 1, k - 1), slope(k + row, k - row)], raw[k]));
            }
        }
        Some(Self {
            low: from,
            count,
            all,
        })
    }
    fn place(&self, x: f64, z: f64) -> (usize, f64, f64) {
        let one = |v: f64, low: i32| {
            let u = v / CELL_M - f64::from(low);
            let i = down(u).clamp(0, i64::from(self.count) - 2);
            (i as usize, u - i as f64)
        };
        let ((i, s), (j, t)) = (one(x, self.low[0]), one(z, self.low[1]));
        (j * self.count as usize + i, s, t)
    }
    /// Height, and slope to the east and south.
    fn at(&self, x: f64, z: f64) -> [f64; 3] {
        let (k, s, t) = self.place(x, z);
        let row = self.count as usize;
        let [p, q, r, w] = [k, k + 1, k + row, k + row + 1].map(|k| self.all[k].0);
        let h = |t: f64| {
            let (a, b) = (t * t, t * t * t);
            (
                [2. * b - 3. * a + 1., b - 2. * a + t, 3. * a - 2. * b, b - a],
                [
                    6. * a - 6. * t,
                    3. * a - 4. * t + 1.,
                    6. * t - 6. * a,
                    3. * a - 2. * t,
                ],
            )
        };
        let ((hs, ds), (ht, dt)) = (h(s), h(t));
        let m = CELL_M;
        // Values and slopes at the corners, and no twist.
        let line = |k: &[f64; 4], e: &[f64; 4]| {
            e[0] * (k[0] * p[0] + k[1] * m * p[1] + k[2] * q[0] + k[3] * m * q[1])
                + e[2] * (k[0] * r[0] + k[1] * m * r[1] + k[2] * w[0] + k[3] * m * w[1])
                + e[1] * m * (k[0] * p[2] + k[2] * q[2])
                + e[3] * m * (k[0] * r[2] + k[2] * w[2])
        };
        [line(&hs, &ht), line(&ds, &ht) / m, line(&hs, &dt) / m]
    }
    fn near(&self, x: f64, z: f64) -> &Surface {
        let (k, s, t) = self.place(x, z);
        &self.all[k + usize::from(s > 0.5) + usize::from(t > 0.5) * self.count as usize].1
    }
}

struct Wall<'a>(&'a Crag<'a>);
impl Solid for Wall<'_> {
    fn solid(&mut self, p: P, fine: f64) -> Sample {
        let f = self.0.rock(p, fine);
        Sample {
            distance: f.distance,
            field: f.field,
            kind: 0,
            key: f.key,
            unit: f.unit as u32,
            place: p,
            axes: UPRIGHT,
        }
    }
}

/// How much of the sky a place sees past the rock around it, 0 to 1.
fn open(crag: &Crag, p: P, n: P, fine: f64) -> f64 {
    let mut shut = 0.;
    for (far, share) in [(0.6_f64, 0.4), (1.8, 0.35), (5., 0.25)] {
        let far = far.max(fine);
        let q = std::array::from_fn(|a| p[a] + n[a] * far);
        // The field grows by about half of the way in the open.
        shut += share * clamp(1. - crag.rock(q, fine).field / (0.4 * far));
    }
    1. - shut
}

/// Rock on one square of ground, in the format of `stones`: one row for each
/// cube, upright, that casts no shade of its own.
pub fn walls(input: &str, level: u8, x: i32, z: i32) -> Result<Vec<u8>, String> {
    let size = TILE_M * f64::from(1_u32 << level.min(TOP));
    let low = [f64::from(x) * size, f64::from(z) * size];
    if level > TOP || low.iter().any(|v| !(-20_000. ..19_800.).contains(v)) {
        return Err("invalid wall tile".into());
    }
    let w = read(input)?;
    let patch = w.land.as_ref().ok_or("no ground mesh at sea")?;
    let mut nest = w.nest.borrow_mut();
    if nest.is_none() {
        *nest = Some(stones::field(&w, patch)?);
    }
    let paints = &nest.as_ref().ok_or("no rock")?.paints;
    let rocks: [Rock; 3] = stones::beds(&w).map(|b| b.1);
    let sheet = Sheet::new(&w, patch, low, size).ok_or("no even lattice")?;
    let key = key(w.planet.definition().seed);
    let ground = |x: f64, z: f64| sheet.at(x, z);
    let crag = Crag {
        key,
        column: Column {
            seed: child(key, 1),
            rocks: &rocks,
        },
        ground: &ground,
        // The chart lies flat on the body where it touches it.
        origin: [w.planet.definition().radius_m, 0., 0.],
        axes: [[0., 1., 0.], [1., 0., 0.], [0., 0., -1.]],
    };
    let side = size / CUBES as f64;
    let cell_m = side / f64::from(CELLS);
    let grid = Grid {
        origin: [0.; 3],
        cell_m,
        cells: [CELLS; 3],
    };
    let mut out = Pieces::default();
    let mut rows: Vec<f32> = vec![];
    let base = [low[0], sheet.at(low[0], low[1])[0], low[1]];
    let mut span = [f64::INFINITY, f64::NEG_INFINITY];
    for column in 0..CUBES * CUBES {
        let at = [
            i64::from(x) * CUBES + column % CUBES,
            i64::from(z) * CUBES + column / CUBES,
        ];
        let from = at.map(|v| v as f64 * side);
        // Where the rock can be: around the ground, and only where it is bare.
        let steps = ((side + 8.) / 2.).ceil().min(24.);
        let (mut any, mut lowest, mut highest) = (false, f64::INFINITY, f64::NEG_INFINITY);
        for k in 0..=(steps * steps + 2. * steps) as i32 {
            let n = steps as i32 + 1;
            let on = |i: i32, a: usize| from[a] - 4. + f64::from(i) / steps * (side + 8.);
            let (x, z) = (on(k % n, 0), on(k / n, 1));
            let [h, east, south] = sheet.at(x, z);
            let here = h > 0. && sheet.near(x, z).site.is_none();
            any |= here && bare(key, x, z, east.hypot(south)) > 0.02;
            (lowest, highest) = (lowest.min(h), highest.max(h));
        }
        if !any {
            continue;
        }
        let floor = |v: f64| (v / side).floor() as i64;
        for y in floor(lowest - 9.)..=floor(highest + 4.) {
            let block = Block {
                level: 0,
                at: [at[0], y, at[1]],
            };
            let m = mesh(&mut Wall(&crag), &grid, block, &EVEN);
            if m.indices.is_empty() {
                continue;
            }
            let corner = [from[0], y as f64 * side, from[1]];
            let half = 0.5 * side;
            let place = |v: &Vertex| v.position.map(|v| v - half);
            let world = |q: P| -> P { std::array::from_fn(|a| q[a] + half + corner[a]) };
            let (first, row) = (out.indices.len(), (rows.len() / ROW) as u16);
            let under = |q: P| {
                let p = world(q);
                patch
                    .direction(p[0], p[2])
                    .and_then(|d| patch.contact(d))
                    .is_ok_and(|c| p[1] < c.height_m - 1.2)
            };
            let sides = out.add(
                &m,
                row,
                place,
                |t| !t.iter().all(|&q| under(q)),
                |v, q| {
                    let (p, n) = (world(q), v.normal);
                    let seen = open(&crag, p, n, cell_m);
                    let f = crag.rock(p, cell_m);
                    // What lies far behind the face lost a slab not long ago.
                    let old = clamp(1. - 0.3 * f.deep) * (0.6 + 0.4 * draw(v.key, 71));
                    let at = Place {
                        p,
                        bed: p[1] + crag.column.level(crag.body(p), 0.),
                        n,
                        open: seen * (0.6 + 0.4 * n[1]),
                        drop: 0.,
                        edge: 0.,
                        age: old,
                        wet: 0.,
                        dust_m: 0.,
                        coarse: 2. * cell_m,
                        fine: cell_m,
                    };
                    shown(&paints[v.unit as usize % 3], &at, 0.4 + 0.6 * seen)
                },
            );
            if out.indices.len() == first {
                continue;
            }
            let middle: P = std::array::from_fn(|a| corner[a] + half - base[a]);
            let s = sheet.near(from[0] + half, from[1] + half);
            span = [span[0].min(corner[1]), span[1].max(corner[1] + side)];
            // Seen from far below its foot and very wide, a piece neither
            // shrinks nor darkens towards the ground.
            const FAR: f64 = 1e4;
            rows.extend(
                [
                    middle[0],
                    middle[1],
                    middle[2],
                    sides[0].max(sides[1]).max(sides[2]),
                    0.,
                    0.,
                    0.,
                    1.,
                    0.,
                    0.,
                    0.,
                    FAR,
                    0.,
                    0.,
                    middle[1] - FAR,
                    0.,
                    s.cover.snow,
                    s.moisture,
                    first as f64,
                    (out.indices.len() - first) as f64,
                    sides[0],
                    sides[1],
                    sides[2],
                    0.,
                ]
                .map(|v| v as f32),
            );
        }
    }
    if rows.is_empty() {
        span = [base[1], base[1]];
    }
    Ok(out.pack(&rows, span, 0, base))
}
