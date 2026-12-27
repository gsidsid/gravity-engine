//! An evenly spaced contact mesh, sampled where it is first needed.
//!
//! A stored patch pays for its whole extent up front, so it must stretch its
//! cells towards the rim. A lattice has the same small cell everywhere. It
//! keeps only the blocks around recent queries, and a block always holds the
//! same values, so the order of queries never shows.
use super::super::marsh;
use super::{Chart, Memo, Planet, Surface};
use std::{
    collections::HashMap,
    sync::{Arc, Mutex, PoisonError},
};

/// Cells along one side of a block. A flight step that enters a new block waits
/// for all of it, so it is small: about 1.5 ms.
const SIDE: i32 = 16;
/// Blocks kept, about 18 MB.
const KEEP: usize = 512;
/// A query over more blocks than this has no exact answer.
const SPAN: i32 = 5;

pub(super) struct Block {
    samples: Vec<Surface>,
    top: f64,
    slope: f64,
}

#[derive(Default)]
struct Cache {
    blocks: HashMap<[i32; 2], (u64, Arc<Block>)>,
    clock: u64,
    memo: Memo,
}

pub(super) struct Lattice {
    planet: Planet,
    chart: Chart,
    pub cell: f64,
    /// Cells from the centre to each edge.
    pub half: i32,
    cache: Mutex<Cache>,
}

impl Lattice {
    pub fn new(planet: Planet, chart: Chart, cell: f64, half: i32) -> Self {
        Self {
            planet,
            chart,
            cell,
            half,
            cache: Mutex::default(),
        }
    }

    fn direction(&self, i: i32, j: i32) -> super::Vec3 {
        self.chart
            .direction(f64::from(i) * self.cell, f64::from(j) * self.cell)
    }

    /// One vertex by its integer address, for a mesh that uses every
    /// `stride`-th one. Any extent, no block.
    pub fn sample(&self, memo: &mut Memo, i: i32, j: i32, stride: u32) -> Surface {
        let n = self.direction(i, j);
        self.planet.sample(n, self.cell * f64::from(stride), memo)
    }

    pub fn sample_height(&self, memo: &mut Memo, i: i32, j: i32, stride: u32) -> f64 {
        let n = self.direction(i, j);
        self.planet
            .sample_height(n, self.cell * f64::from(stride), memo)
    }

    /// Relief that a swamp would have at a vertex, over its water.
    pub fn mire(&self, i: i32, j: i32, stride: u32) -> f64 {
        let n = self.direction(i, j);
        let d = self.planet.definition();
        let field = (n * d.radius_m).into();
        marsh::relief(d.seed, field, self.cell * f64::from(stride))
    }

    fn block(&self, key: [i32; 2]) -> Arc<Block> {
        let mut cache = self.cache.lock().unwrap_or_else(PoisonError::into_inner);
        cache.clock += 1;
        let now = cache.clock;
        if let Some((used, block)) = cache.blocks.get_mut(&key) {
            *used = now;
            return block.clone();
        }
        if cache.blocks.len() >= KEEP {
            // Drop the older half at once, so that a long flight does not
            // search for its oldest block at every step.
            let mut ages: Vec<_> = cache.blocks.values().map(|(used, _)| *used).collect();
            let (_, &mut middle, _) = ages.select_nth_unstable(KEEP / 2);
            cache.blocks.retain(|_, (used, _)| *used > middle);
        }
        let row = SIDE as usize + 1;
        let mut samples = Vec::with_capacity(row * row);
        let (mut top, mut steep) = (0.0_f64, [0.0_f64; 2]);
        for j in 0..=SIDE {
            for i in 0..=SIDE {
                let s = self.sample(&mut cache.memo, key[0] * SIDE + i, key[1] * SIDE + j, 1);
                let k = samples.len();
                let rise = |from: usize| {
                    let from: &Surface = &samples[from];
                    (s.height_m - from.height_m).abs() / self.cell
                };
                if i > 0 {
                    steep[0] = steep[0].max(rise(k - 1));
                }
                if j > 0 {
                    steep[1] = steep[1].max(rise(k - row));
                }
                top = top.max(s.height_m);
                samples.push(s);
            }
        }
        let block = Arc::new(Block {
            samples,
            top,
            slope: steep[0].hypot(steep[1]),
        });
        cache.blocks.insert(key, (now, block.clone()));
        block
    }

    /// Works out one block that is still missing within `wide` metres of the way
    /// from `a` to `b`, the nearest to `a` first. False if none is.
    pub fn prepare(&self, a: [f64; 2], b: [f64; 2], wide: f64) -> bool {
        let side = f64::from(SIDE) * self.cell;
        let edge = self.half.div_euclid(SIDE);
        let steps = ((b[0] - a[0]).hypot(b[1] - a[1]) / (0.5 * side)).ceil();
        for k in 0..=steps.min(64.) as u32 {
            let share = f64::from(k) / steps.max(1.);
            let at = [0, 1].map(|n| a[n] + share * (b[n] - a[n]));
            let [low, high] = [-wide, wide].map(|w| at.map(|v| ((v + w) / side).floor() as i32));
            for j in low[1]..=high[1] {
                for i in low[0]..=high[0] {
                    if i.min(j) < -edge - 1 || i.max(j) > edge || self.knows([i, j]) {
                        continue;
                    }
                    self.block([i, j]);
                    return true;
                }
            }
        }
        false
    }

    fn knows(&self, key: [i32; 2]) -> bool {
        let cache = self.cache.lock().unwrap_or_else(PoisonError::into_inner);
        cache.blocks.contains_key(&key)
    }

    /// When a detailed tile spans one or two whole blocks on each axis,
    /// its normal samples need just the first row of the next blocks.
    /// Keep the interior as usual. Read the rim from an existing neighbour
    /// or evaluate that vertex alone, without allocating a block for it.
    pub(super) fn rim(&self, lo: [i32; 2], hi: [i32; 2]) -> Option<Vec<Surface>> {
        let first = lo.map(|v| v + 1);
        let end = hi.map(|v| v - 1);
        for a in 0..2 {
            if first[a].rem_euclid(SIDE) != 0 || ![SIDE, 2 * SIDE].contains(&(end[a] - first[a])) {
                return None;
            }
        }
        for j in first[1] / SIDE..end[1] / SIDE {
            for i in first[0] / SIDE..end[0] / SIDE {
                self.block([i, j]);
            }
        }
        let mut cache = self.cache.lock().unwrap_or_else(PoisonError::into_inner);
        let mut grid = Vec::with_capacity(((hi[0] + 1 - lo[0]) * (hi[1] + 1 - lo[1])) as usize);
        for j in lo[1]..=hi[1] {
            for i in lo[0]..=hi[0] {
                // The final knot of each interior axis belongs to both
                // blocks. Choose the one we have just visited.
                let owner = |v: i32, last| (v - i32::from(v == last)).div_euclid(SIDE);
                let key = [owner(i, end[0]), owner(j, end[1])];
                if let Some((_, block)) = cache.blocks.get(&key) {
                    let at = i - key[0] * SIDE + (j - key[1] * SIDE) * (SIDE + 1);
                    grid.push(block.samples[at as usize]);
                } else {
                    grid.push(self.sample(&mut cache.memo, i, j, 1));
                }
            }
        }
        Some(grid)
    }

    /// The four corners of a cell, in the order of a mesh row.
    pub fn quad(&self, i: i32, j: i32) -> [Surface; 4] {
        let block = self.block([i.div_euclid(SIDE), j.div_euclid(SIDE)]);
        let row = SIDE as usize + 1;
        let k = i.rem_euclid(SIDE) as usize + j.rem_euclid(SIDE) as usize * row;
        let s = &block.samples;
        [s[k], s[k + 1], s[k + row], s[k + row + 1]]
    }

    /// The highest vertex and the steepest facet of all blocks that meet a
    /// range of cells. `None` if the range is too wide to look at.
    pub fn extremes(&self, low: [i32; 2], high: [i32; 2]) -> Option<[f64; 2]> {
        let [a, b] = [low, high].map(|p| p.map(|v| v.div_euclid(SIDE)));
        if b[0] - a[0] >= SPAN || b[1] - a[1] >= SPAN {
            return None;
        }
        let mut found = [0.0_f64; 2];
        for j in a[1]..=b[1] {
            for i in a[0]..=b[0] {
                let block = self.block([i, j]);
                found = [found[0].max(block.top), found[1].max(block.slope)];
            }
        }
        Some(found)
    }
}
