//! Between parallel foundations lies a second city. These are the roofs
//! of freight sorting halls, heated concourses and buried utilities. The
//! public street and every bridge stay above them. An index pair on the
//! wire is sufficient to reconstruct the full section, including its cut.
use super::{Grid, Rect, Town};
use std::collections::HashMap;

type Street = [f64; 12];

#[derive(Debug, Clone, Copy)]
pub(super) struct Section {
    pub(super) lot: Rect,
    pub(super) level: f64,
    bottom: f64,
}

// Shared with urban/galleries/section.ts. The section's X axis runs along
// the channel. Positive Z always faces the taller of the two street walls.
pub(super) fn section(a: Street, b: Street) -> Option<Section> {
    let [x, z, u, v, y, d, c, s, ..] = a;
    let [bx, bz, bu, bv, by, bd, ..] = b;
    if y > by || a[6..8] != b[6..8] || y.min(by) - (y - d).max(by - bd) < 38. {
        return None;
    }
    let dx = (bx - x) * c - (bz - z) * s;
    let dz = (bx - x) * s + (bz - z) * c;
    let (run, across, left, right, near, far, cosine, sine) = if dx.abs() > u + bu {
        (-dz, dx, v, bv, u, bu, -s, c)
    } else {
        (dx, dz, u, bu, v, bv, c, s)
    };
    let gap = across.abs() - near - far;
    if !(6. ..=65.).contains(&gap) {
        return None;
    }
    // Stop before the ends of the abutments. Different block lengths,
    // staggered lots and T junctions must leave room for the return wall.
    let lo = (-left).max(run - right);
    let hi = left.min(run + right);
    if hi - lo < 75. {
        return None;
    }
    let along = (hi + lo) * 0.5;
    let sign = across.signum();
    let lateral = sign * (near + gap * 0.5);
    let lot = Rect {
        x: x + along * cosine + lateral * sine,
        z: z - along * sine + lateral * cosine,
        u: (hi - lo) * 0.5 - 1.5,
        v: gap * 0.5,
        c: sign * cosine,
        s: sign * sine,
    };
    Some(Section {
        lot,
        level: y - 18.,
        bottom: (y - d).min(by - bd),
    })
}

impl Section {
    pub(super) fn bench(self, relief: f64) -> [i32; 7] {
        let r = self.lot;
        let high = (self.level - 21.).clamp(0., relief);
        let low = (self.bottom + 16.).clamp(0., high);
        let dm = |v: f64| (10. * v).round() as i32;
        [
            dm(r.x),
            dm(r.z),
            dm(r.u),
            dm(r.v),
            (-r.s.atan2(r.c) * 1e6).round() as i32,
            dm(low),
            dm(high),
        ]
    }
}

pub(super) fn infill(town: &mut Town, first: usize, plots: &Grid, roads: &Grid) {
    // Fewer than 60,100 outer plots are issued. Keep the complete compact
    // drawing below the 131,072-facet limit of the terrain worker.
    let mut remaining = 131_072_usize.saturating_sub(town.capital.wards.len() - first);
    let mut by_line: HashMap<_, Vec<usize>> = HashMap::new();
    let mut reserved = Grid::default();
    for &[x, _, z, a, _, b, half, kind] in &town.capital.walks {
        if kind != 4. {
            continue;
        }
        // The suspended line clears a roof, unlike the foundations of
        // the end stations, which run from 16 to 32 m along its course.
        let len = (x - a).hypot(z - b);
        let (s, c) = ((a - x) / len, (b - z) / len);
        for t in [24., len - 24.] {
            reserved.add(
                Rect {
                    x: x + t * s,
                    z: z + t * c,
                    u: half,
                    v: 8.,
                    c,
                    s,
                },
                1.,
            );
        }
    }
    for i in first..town.capital.wards.len() {
        let a = town.capital.wards[i];
        // The valley towns keep their natural ravines. Dense neighbourhoods
        // fade out as a district, never building a half street on the rim.
        let r = a[0].hypot(a[1]);
        if r > 51_000. || remaining == 0 {
            continue;
        }
        let line = by_line.entry((a[6].to_bits(), a[7].to_bits())).or_default();
        for &j in line.iter() {
            let b = town.capital.wards[j];
            if (a[0] - b[0]).abs().max((a[1] - b[1]).abs()) > 835. {
                continue;
            }
            let (low, high) = if a[4] <= b[4] { (i, j) } else { (j, i) };
            let Some(g) = section(town.capital.wards[low], town.capital.wards[high]) else {
                continue;
            };
            let q = g.lot;
            // Retain the widest natural waterways and cuts first.
            let end = 52_000. - q.v * 320. - (b[4] - a[4]).abs().min(160.) * 25.;
            if r > end {
                continue;
            }
            let inside = q.expanded(-0.04);
            if plots.blocked(inside) || roads.blocked(inside) || reserved.blocked(inside) {
                continue;
            }
            town.capital.galleries.push([low, high]);
            town.span(q, g.bottom, g.level);
            reserved.add(q, 1.);
            remaining -= 1;
            if remaining == 0 {
                break;
            }
        }
        line.push(i);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn street(x: f64, z: f64, y: f64) -> Street {
        [x, z, 110., 82., y, 91., 0.8, 0.6, 0., 0., 6., 0.]
    }
    #[test]
    fn parallel_streets_share_only_their_common_frontage() {
        let a = street(0., 0., 275.);
        let origin = Rect {
            c: 0.8,
            s: 0.6,
            ..Rect::flat(0., 0., 110., 82.)
        };
        for (u, v) in [(30., 184.), (-30., -184.), (240., 30.), (-240., -30.)] {
            let [x, z] = origin.point(u, v);
            let b = street(x, z, 295.);
            let g = section(a, b).unwrap();
            assert_eq!(g.level, 257.);
            assert!((g.lot.v - 10.).abs() < 1e-8);
            assert!((g.lot.u - if u.abs() > 200. { 65.5 } else { 93.5 }).abs() < 1e-8);
            let [p, q] = g.lot.point(0., -10.);
            assert!((p * 0.8 - q * 0.6).abs() <= 110.0001 && (p * 0.6 + q * 0.8).abs() <= 82.0001);
            assert!(g.lot.s * x + g.lot.c * z > 0.);
            assert!(!origin.intersects(g.lot.expanded(-0.04)));
            assert_eq!(g.bench(2500.)[6], 2360);
            assert!(section(a, street(x, z, 376.)).is_none());
        }
        let [x, z] = origin.point(188., 184.);
        assert!(section(a, street(x, z, 275.)).is_none());
    }
    #[test]
    fn streets_must_leave_rights_of_way_and_cable_footings_clear() {
        let mut town = Town::default();
        town.capital.wards = vec![street(0., 0., 272.), street(124.8, 166.4, 277.)];
        let plots = Grid::default();
        let mut roads = Grid::default();
        roads.add(Rect::flat(62.4, 83.2, 5., 5.), 1.);
        infill(&mut town, 0, &plots, &roads);
        assert!(town.capital.galleries.is_empty());
        town.capital
            .walks
            .push([62.4, 272., 59.2, 62.4, 270., 466., 4.55, 4.]);
        infill(&mut town, 0, &plots, &Grid::default());
        assert!(town.capital.galleries.is_empty());
        town.capital.walks.clear();
        infill(&mut town, 0, &plots, &Grid::default());
        assert_eq!(town.capital.galleries, [[0, 1]]);
        assert_eq!(town.roof(62.4, 83.2, 1., 1.), 254.);
    }
}
