//! An expressway lift can fit its ward in plan and still disappear into
//! the hill behind it. In the approach view a single terrain triangle can
//! span the entire ward. Check the actual drawn surface before buying the
//! corridor. Sample only vertices of the cells touched by a proposed road.
use super::{Land, Rect, Road, Ward, offset, plot};
use crate::planet::{CELL_M, WorldKey, excavate, overview, separation};
use gravity_environment::planet::{Memo, Patch};
use std::collections::HashMap;

type Point = [f64; 3];

pub(super) struct Approach {
    axis: Vec<i32>,
    patch: Patch,
    memo: Memo,
    sampled: HashMap<[usize; 2], f64>,
}

impl Approach {
    pub(super) fn new(
        key: WorldKey,
        land: &Land<'_>,
        benches: Vec<[i32; 7]>,
    ) -> Result<Self, String> {
        // Apply the same street cuts as the final terrain. Excavation of
        // the transport basins comes later and only removes material.
        let graded = excavate(key, land.planet.clone(), benches)?;
        Ok(Self {
            patch: graded.lattice(key.up()?, CELL_M, key.extent() as u32)?,
            axis: overview(),
            sampled: HashMap::new(),
            memo: Memo::default(),
        })
    }

    fn vertex(&mut self, r: Rect, i: usize, j: usize) -> Point {
        let steps = &self.axis;
        let (x, z) = (steps[i], steps[j]);
        let height = self.sampled.entry([i, j]).or_insert_with(|| {
            let gap = separation(steps, i).max(separation(steps, j));
            let h = self
                .patch
                .vertex_height(&mut self.memo, x, z, gap)
                .expect("approach uses an even ground lattice");
            f64::from(h as f32)
        });
        let (a, b) = offset(r, f64::from(x) * CELL_M, f64::from(z) * CELL_M);
        [a, b, *height]
    }

    fn span(&self, x: f64, reach: f64) -> std::ops::Range<usize> {
        let first = self
            .axis
            .partition_point(|&p| f64::from(p) * CELL_M < x - reach);
        let last = self
            .axis
            .partition_point(|&p| f64::from(p) * CELL_M <= x + reach);
        first.saturating_sub(1)..last.min(self.axis.len() - 1)
    }

    fn clears(&mut self, r: Rect, ceiling: f64) -> bool {
        let along = self.span(r.x, r.u * r.c.abs() + r.v * r.s.abs());
        let across = self.span(r.z, r.u * r.s.abs() + r.v * r.c.abs());
        for j in across {
            for i in along.clone() {
                let a = self.vertex(r, i, j);
                let b = self.vertex(r, i + 1, j);
                let c = self.vertex(r, i, j + 1);
                let d = self.vertex(r, i + 1, j + 1);
                if cuts([a, b, c], r, ceiling) || cuts([d, c, b], r, ceiling) {
                    return false;
                }
            }
        }
        true
    }

    pub(super) fn fits(&mut self, wards: &[Ward], road: &Road) -> bool {
        for (&station, hand) in [(road.first().unwrap(), 1.), (road.last().unwrap(), -1.)] {
            let [x, _, z, id, _] = station;
            let ward = wards[id as usize - 1];
            // Include the tail of the bearing, both guides, the full
            // lower loading lane and the return to the ground street.
            let r = Rect {
                x,
                z,
                u: 16.,
                v: 22.,
                ..plot(ward)
            }
            .shift(hand * 12., 0.);
            if !self.clears(r, ward[4] - 1.) {
                return false;
            }
        }
        for pair in road.windows(2) {
            let [x, y, z, ..] = pair[0];
            let [a, h, b, ..] = pair[1];
            let length = (a - x).hypot(b - z);
            if length <= 0. {
                return false;
            }
            let r = Rect {
                x: (x + a) * 0.5,
                z: (z + b) * 0.5,
                u: length * 0.5,
                v: 14.5,
                c: (a - x) / length,
                s: (z - b) / length,
            };
            if !self.clears(r, y.min(h) - 7.) {
                return false;
            }
        }
        true
    }
}

// The maximum of a plane on a convex polygon occurs at a corner.
// Clip the projected ground triangle to the two pairs of pavement edges.
// At most seven corners remain after the four cuts, including intersections
// where neither a terrain vertex nor a road corner detects the obstruction.
fn cuts(triangle: [Point; 3], r: Rect, ceiling: f64) -> bool {
    if triangle.iter().all(|p| p[2] <= ceiling) {
        return false;
    }
    let mut vertices = [[0.; 3]; 8];
    let mut work = vertices;
    vertices[..3].copy_from_slice(&triangle);
    let mut n = 3;
    for (axis, sign, limit) in [(0, 1., r.u), (0, -1., r.u), (1, 1., r.v), (1, -1., r.v)] {
        let mut a = vertices[n - 1];
        let mut da = limit - sign * a[axis];
        let mut count = 0;
        for &b in &vertices[..n] {
            let db = limit - sign * b[axis];
            if (da > 0. && db < 0.) || (da < 0. && db > 0.) {
                let t = da / (da - db);
                work[count] = std::array::from_fn(|k| a[k] + t * (b[k] - a[k]));
                count += 1;
            }
            if db >= 0. {
                work[count] = b;
                count += 1;
            }
            a = b;
            da = db;
        }
        if count == 0 {
            return false;
        }
        n = count;
        std::mem::swap(&mut vertices, &mut work);
    }
    vertices[..n].iter().any(|p| p[2] > ceiling)
}
