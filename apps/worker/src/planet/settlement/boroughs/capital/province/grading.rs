//! Resolve adjacent contracts together, before reserving approaches. Each lot
//! supplies a preferred ground level and how far we can move it in either
//! direction. A joined terrace must still satisfy every member's limits.
//! The remaining discontinuities belong to inclined galleries or shaft banks.
use super::super::axis_point;
use super::{Block, Point, ramp};
use std::collections::HashMap;

#[derive(Clone, Copy)]
struct Plate {
    representative: usize,
    area: f64,
    moment: f64,
    low: f64,
    high: f64,
}
impl Plate {
    fn street(i: usize, b: &Block) -> Self {
        let f = b.fit;
        let area = f.lot.u * f.lot.v;
        let cut = 1. - ramp(13500., 32500., b.reach);
        let priority = if b.front { 1. } else { 0. };
        let below = 14. + cut * (66. + priority * 37.);
        let above = 25. + cut * (69. + priority * 43.);
        Self {
            representative: i,
            area,
            moment: area * f.level,
            // Stay above the local waterline and retain a real footing.
            low: (f.level - below.min(f.depth - 68.)).max(48.).min(f.level),
            high: f.level + above,
        }
    }
    fn root(mut i: usize, plates: &mut [Self]) -> usize {
        while plates[i].representative != i {
            let parent = plates[i].representative;
            plates[i].representative = plates[parent].representative;
            i = parent
        }
        i
    }
    fn join(a: usize, b: usize, plates: &mut [Self]) {
        let mut i = Self::root(a, plates);
        let mut j = Self::root(b, plates);
        if i == j {
            return;
        }
        if plates[i].area < plates[j].area {
            std::mem::swap(&mut i, &mut j);
        }
        let left = plates[i];
        let right = plates[j];
        let (low, high) = (left.low.max(right.low), left.high.min(right.high));
        if low > high {
            return;
        }
        plates[i] = Self {
            representative: i,
            low,
            high,
            moment: left.moment + right.moment,
            area: left.area + right.area,
        };
        plates[j].representative = i;
    }
    fn level(self) -> f64 {
        // Street structure is cast in 1.5 m courses. Clamp after quantising
        // so even a plate with a very narrow feasible interval is legal.
        let courses = (self.moment / (1.5 * self.area)).round();
        (courses * 1.5).clamp(self.low, self.high)
    }
}

#[derive(Clone, Copy)]
struct End {
    id: usize,
    p: Point,
    n: Point,
}

pub(super) fn agree(blocks: &mut [Block]) {
    const SPAN: f64 = 155.;
    let mut seen: HashMap<(i32, i32), Vec<End>> = HashMap::new();
    let mut connections = Vec::with_capacity(blocks.len() * 2);
    let mut plates = Vec::with_capacity(blocks.len());
    for (i, b) in blocks.iter().enumerate() {
        let r = b.fit.lot;
        plates.push(Plate::street(i, b));
        for d in 0..4 {
            let [x, z] = axis_point(r, d);
            let length = if d < 2 { r.u } else { r.v };
            let norm = [(x - r.x) / length, (z - r.z) / length];
            let key = ((x / SPAN).floor() as i32, (z / SPAN).floor() as i32);
            for a in key.0 - 1..=key.0 + 1 {
                for c in key.1 - 1..=key.1 + 1 {
                    let Some(found) = seen.get(&(a, c)) else {
                        continue;
                    };
                    for other in found {
                        let dx = other.p[0] - x;
                        let dz = other.p[1] - z;
                        let distance = dx.hypot(dz);
                        if !(4. ..=SPAN).contains(&distance) {
                            continue;
                        }
                        let alignment = (dx * norm[0] + dz * norm[1])
                            .min(-(dx * other.n[0] + dz * other.n[1]))
                            / distance;
                        if alignment < 0.82 {
                            continue;
                        }
                        let j = other.id / 4;
                        let step = (b.fit.level - blocks[j].fit.level).abs();
                        // Streets through the transport corridor are agreed
                        // before side alleys. Prefer small cuts to deep ones.
                        let roads = d < 2 && other.id % 4 < 2 && alignment > 0.87;
                        let class = if roads && b.front && blocks[j].front {
                            0.
                        } else if roads {
                            1.
                        } else {
                            2.
                        };
                        let price = class * 700. + step + 0.5 * distance + 200. * (1. - alignment);
                        connections.push((price, i, j));
                    }
                }
            }
            seen.entry(key).or_default().push(End {
                id: i * 4 + d,
                p: [x, z],
                n: norm,
            });
        }
    }
    connections
        .sort_unstable_by(|a, b| a.0.total_cmp(&b.0).then(a.1.cmp(&b.1)).then(a.2.cmp(&b.2)));
    for (_, i, j) in connections {
        Plate::join(i, j, &mut plates)
    }
    for (i, b) in blocks.iter_mut().enumerate() {
        let root = Plate::root(i, &mut plates);
        let h = plates[root].level();
        b.fit.depth += h - b.fit.level;
        b.fit.level = h;
    }
}

#[cfg(test)]
mod tests {
    use super::super::super::{SiteFit, frame};
    use super::*;

    fn plot(x: f64, z: f64, y: f64, reach: f64) -> Block {
        Block {
            fit: SiteFit {
                lot: frame(x, z, 217., 124., 0.),
                level: y,
                depth: 180.,
                suspended: false,
            },
            seed: 0,
            district: 0,
            reach,
            front: true,
        }
    }
    #[test]
    fn shore_and_neighbours() {
        let mut blocks = [
            plot(0., 0., 200., 12500.),
            plot(458., 0., 290., 12500.),
            plot(458., 275., 315., 12500.),
            plot(916., 0., 740., 12500.),
            plot(0., 50000., 200., 63000.),
            plot(458., 50000., 290., 63000.),
        ];
        let before = blocks;
        agree(&mut blocks);
        assert_eq!(blocks[0].fit.level, blocks[1].fit.level);
        assert_eq!(blocks[0].fit.level, blocks[2].fit.level);
        assert_ne!(blocks[1].fit.level, blocks[3].fit.level);
        assert_ne!(blocks[4].fit.level, blocks[5].fit.level);
        for (old, new) in before.iter().zip(blocks) {
            assert_eq!(old.fit.level - old.fit.depth, new.fit.level - new.fit.depth);
            assert!(new.fit.depth >= 68.);
        }
    }
}
