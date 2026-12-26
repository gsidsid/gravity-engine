//! An evenly spaced contact mesh, sampled where it is first needed.
//!
//! A stored patch pays for its whole extent up front, so it must stretch its
//! cells towards the rim. A lattice has the same small cell everywhere. It
//! keeps only the blocks around recent queries, and a block always holds the
//! same values, so the order of queries never shows.
use super::{Chart, Memo, Planet, Surface};
use crate::planet::bedrock::{Key, sunk};
use std::{
    collections::HashMap,
    sync::{Arc, Mutex, PoisonError},
};

/// Cells along one side of a block.
const SIDE: i32 = 32;
/// Blocks kept, about 17 MB.
const KEEP: usize = 128;
/// A query over more blocks than this has no exact answer.
const SPAN: i32 = 3;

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
    /// Set where soil gives way to bare rock on steep land.
    pub walls: Option<Key>,
    cache: Mutex<Cache>,
}

impl Lattice {
    pub fn new(planet: Planet, chart: Chart, cell: f64, half: i32) -> Self {
        Self {
            planet,
            chart,
            cell,
            half,
            walls: None,
            cache: Mutex::default(),
        }
    }

    /// One vertex by its integer address, for a mesh that uses every
    /// `stride`-th one. Any extent, no block.
    pub fn sample(&self, memo: &mut Memo, i: i32, j: i32, stride: u32) -> Surface {
        if self.walls.is_none() {
            return self.plain(memo, i, j, stride);
        }
        self.grid(memo, [i, j], [1, 1], stride)[0]
    }
    /// Vertices in rows, from `low` on, `stride` apart.
    pub fn grid(
        &self,
        memo: &mut Memo,
        low: [i32; 2],
        count: [i32; 2],
        stride: u32,
    ) -> Vec<Surface> {
        let (step, ring) = (stride as i32, i32::from(self.walls.is_some()));
        let row = (count[0] + 2 * ring) as usize;
        let mut all = Vec::with_capacity(row * (count[1] + 2 * ring) as usize);
        for j in -ring..count[1] + ring {
            for i in -ring..count[0] + ring {
                all.push(self.plain(memo, low[0] + i * step, low[1] + j * step, stride));
            }
        }
        let Some(key) = self.walls else { return all };
        let wide = 2. * self.cell * f64::from(stride);
        let mut out = Vec::with_capacity((count[0] * count[1]) as usize);
        for j in 0..count[1] {
            for i in 0..count[0] {
                let k = (j as usize + 1) * row + i as usize + 1;
                let mut s = all[k];
                let near = [k + 1, k - 1, k + row, k - row].map(|k| all[k].height_m);
                let slope = (near[0] - near[1]).hypot(near[2] - near[3]) / wide;
                if s.site.is_none() && s.height_m > 0. {
                    let at = |a: usize, i: i32| f64::from(low[a] + i * step) * self.cell;
                    let deep = sunk(key, at(0, i), at(1, j), slope);
                    // Never a pit in front of a wall.
                    let foot = near.into_iter().fold(s.height_m, f64::min) - 3.;
                    s.height_m = (s.height_m - deep).max(foot).max(0.);
                }
                out.push(s);
            }
        }
        out
    }
    /// The ground before any soil slid off it.
    pub fn plain(&self, memo: &mut Memo, i: i32, j: i32, stride: u32) -> Surface {
        let n = self
            .chart
            .direction(f64::from(i) * self.cell, f64::from(j) * self.cell);
        self.planet.sample(n, self.cell * f64::from(stride), memo)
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
        let all = self.grid(&mut cache.memo, key.map(|k| k * SIDE), [SIDE + 1; 2], 1);
        for (k, s) in all.into_iter().enumerate() {
            let rise = |from: usize| {
                let from: &Surface = &samples[from];
                (s.height_m - from.height_m).abs() / self.cell
            };
            if k % row > 0 {
                steep[0] = steep[0].max(rise(k - 1));
            }
            if k >= row {
                steep[1] = steep[1].max(rise(k - row));
            }
            top = top.max(s.height_m);
            samples.push(s);
        }
        let block = Arc::new(Block {
            samples,
            top,
            slope: steep[0].hypot(steep[1]),
        });
        cache.blocks.insert(key, (now, block.clone()));
        block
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
