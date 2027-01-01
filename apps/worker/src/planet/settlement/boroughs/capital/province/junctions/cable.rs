//! Two terminal lifts and a reversible ropeway across a valley.
//! Open after the local network to reach the remaining island districts.
//! Distances along the line match urban/viaducts/cableway.ts.
use super::{Contract, GALLERY, Junctions, LIFT_RISE, Land, Mouth, Rect, Town, clear, gallery_run};
use std::collections::HashMap;

const REACH: f64 = 1600.;
const APPROACH: f64 = 16.;
const HEAD: f64 = 32.;
const CLEARANCE: f64 = 48.;
const SAG: f64 = 0.029;
const PILE: f64 = 320.;
// Cover the actual contact lattice, including neighboring vertices.
// Limit the survey, never the number of checks on any completed line.
const BUDGET: usize = 131_072;
const MESH: f64 = 8.;

struct Line {
    bed: Rect,
    length: f64,
    y: f64,
    rise: f64,
}
impl Line {
    fn at(&self, along: f64) -> f64 {
        let d = self.length - 2. * HEAD;
        let t = ((along - HEAD) / d).clamp(0., 1.);
        self.y + CLEARANCE + self.rise * t + SAG * d * (1. - 2. * t).powi(2)
    }

    // The terminal platform continues in level travel out to the first
    // guide roller. The swept contact in flight is piecewise, never a
    // kilometre-long wall up to the level of the high station.
    fn contacts(&self, town: &mut Town) {
        let d = self.length;
        let strip = |p: f64, q: f64| Rect {
            v: (q - p) * 0.5,
            ..self.bed.shift(0., (p + q - d) * 0.5)
        };
        let end = self.y + self.rise;
        town.span(strip(-GALLERY, APPROACH), self.y - 2., self.y + 4.4);
        town.span(strip(APPROACH, HEAD), self.y - PILE, self.at(0.) + 6.4);
        town.span(strip(d - HEAD, d - APPROACH), end - PILE, self.at(d) + 6.4);
        town.span(strip(d - APPROACH, d + GALLERY), end - 2., end + 4.4);
        let n = ((d - 2. * HEAD) / 64.).ceil() as usize;
        let sag = SAG * (d - 2. * HEAD) / (n * n) as f64;
        let mut a = HEAD;
        for i in 1..=n {
            let b = HEAD + (d - 2. * HEAD) * i as f64 / n as f64;
            let (u, v) = (self.at(a), self.at(b));
            town.span(strip(a, b), u.min(v) - 10. - sag, u.max(v) + 1.25);
            a = b;
        }
    }

    // A vertex's incident faces extend to its six lattice neighbours.
    // Project those offsets on both survey axes. Every triangle carrying
    // any part of the crossing has all three corners checked, including
    // oblique portals and the galleries emerging from a hillside.
    fn terrain(&self, land: &mut Land, used: &mut usize) -> Result<bool, String> {
        let r = self.bed;
        let (c, s) = (r.c, r.s);
        let margin = |a: f64, b: f64| MESH * a.abs().max(b.abs()).max((a - b).abs());
        let across = GALLERY + margin(c, -s);
        let along = margin(s, c);
        let d = self.length;
        let travel = d - 2. * HEAD;
        let offset = d * 0.5 + along + GALLERY;
        // Scan perpendicular to the dominant axis. Even a diagonal line
        // costs the length of the route, not its bounding rectangle.
        let east = s.abs() > c.abs();
        let (major, minor, u, v) = if east {
            (r.x, r.z, s, c)
        } else {
            (r.z, r.x, c, s)
        };
        let extent = offset * u.abs() + across * v.abs();
        let mut check = |x: f64, z: f64| -> Result<bool, String> {
            let t = d * 0.5 + (x - r.x) * s + (z - r.z) * c;
            let near = t.min(d - t);
            if near < -along - GALLERY || ((x - r.x) * c - (z - r.z) * s).abs() > across {
                return Ok(true);
            }
            if *used >= BUDGET {
                return Ok(false);
            }
            *used += 1;
            let height = land.at([x, z])?;
            if near < HEAD + along {
                let threshold = if t < d * 0.5 {
                    self.y
                } else {
                    self.y + self.rise
                };
                // Piles enter competent ground. Hills never enter a lobby.
                return Ok(height < threshold - 2.4 && height > threshold - PILE + 6.);
            }
            // The parabolic line is convex. Its tangent is a lower bound
            // across a contact triangle. Keep the basket, trees and a
            // down-slope excursion clear even at maximum rope deflection.
            let slope = self.rise / travel + 4. * SAG * (2. * (t - HEAD) / travel - 1.);
            Ok(height + 20. + along * slope.abs() < self.at(t))
        };
        // Find an impassable ridge before surveying the whole right of way.
        for fraction in [0.5, 0.25, 0.75] {
            let [x, z] = r.point(0., d * (fraction - 0.5));
            if !check((x / MESH).round() * MESH, (z / MESH).round() * MESH)? {
                return Ok(false);
            }
        }
        let i0 = ((major - extent) / MESH).ceil() as i32;
        let i1 = ((major + extent) / MESH).floor() as i32;
        for i in i0..=i1 {
            let x = i as f64 * MESH;
            let mid = minor + (x - major) * v / u;
            let width = across / u.abs();
            let j0 = ((mid - width) / MESH).ceil() as i32;
            let j1 = ((mid + width) / MESH).floor() as i32;
            for j in j0..=j1 {
                let z = j as f64 * MESH;
                let (x, z) = if east { (x, z) } else { (z, x) };
                if !check(x, z)? {
                    return Ok(false);
                }
            }
        }
        Ok(true)
    }
}

struct Proposal {
    a: usize,
    b: usize,
    passenger: usize,
    cost: f64,
}

pub(super) fn contacts(town: &mut Town, bed: Rect, walk: [f64; 8]) {
    let [x, y, z, bx, by, bz, ..] = walk;
    Line {
        bed,
        length: (bx - x).hypot(bz - z),
        y,
        rise: by - y,
    }
    .contacts(town);
}

fn option(a: Mouth, b: Mouth, delta: f64, passenger: usize) -> Option<Proposal> {
    let x = b.p[0] - a.p[0];
    let z = b.p[1] - a.p[1];
    let length = x * x + z * z;
    if !(196. * 196. ..=REACH * REACH).contains(&length) {
        return None;
    }
    let d = length.sqrt();
    let (s, c) = (x / d, z / d);
    let cos = (a.normal[0] * s + a.normal[1] * c).min(-b.normal[0] * s - b.normal[1] * c);
    if cos < 0.5 || delta > LIFT_RISE || delta > 0.61 * (d - 2. * HEAD) {
        return None;
    }
    gallery_run(a.normal, [-s, -c], s * APPROACH, c * APPROACH)?;
    gallery_run(b.normal, [s, c], -s * APPROACH, -c * APPROACH)?;
    Some(Proposal {
        a: a.id,
        b: b.id,
        passenger,
        cost: d + delta * 0.6 + (1. - cos) * 120.,
    })
}

pub(super) fn connect(
    links: &mut Junctions<'_>,
    prior: usize,
    land: &mut Land,
) -> Result<(), String> {
    let plots = &links.plots;
    let n = plots.len();
    let mut core = vec![false; n];
    let groups: Vec<_> = (0..n).map(|i| links.routes.component(i)).collect();
    for &i in &groups[..prior] {
        core[i] = true
    }
    let mut cells: HashMap<(i32, i32), Vec<Mouth>> = HashMap::new();
    let mut proposals = Vec::new();
    for (i, p) in plots.iter().enumerate() {
        let root = groups[i];
        for side in 0..4 {
            if p.open & (1 << side) == 0 {
                continue;
            }
            let a = Mouth::at(4 * i + side, plots);
            let x = (a.p[0] / REACH).floor() as i32;
            let z = (a.p[1] / REACH).floor() as i32;
            if i >= prior {
                for u in x - 1..=x + 1 {
                    for v in z - 1..=z + 1 {
                        let Some(bucket) = cells.get(&(u, v)) else {
                            continue;
                        };
                        for &b in bucket {
                            let other = groups[b.id / 4];
                            if root == other || core[root] && core[other] {
                                continue;
                            }
                            let size = &links.routes.size;
                            let passenger = if core[root] {
                                size[other]
                            } else if core[other] {
                                size[root]
                            } else {
                                size[root].min(size[other])
                            };
                            let rise = (p.level - plots[b.id / 4].level).abs();
                            if let Some(q) = option(a, b, rise, passenger) {
                                proposals.push(q)
                            }
                        }
                    }
                }
            }
            cells.entry((x, z)).or_default().push(a);
        }
    }
    drop(cells);
    // First connect major regional branches, then purchase local feeders.
    // Among lines serving as many wards prefer the shorter, flatter run.
    proposals.sort_unstable_by(|a, b| {
        b.passenger
            .cmp(&a.passenger)
            .then_with(|| a.cost.total_cmp(&b.cost))
            .then(a.a.cmp(&b.a))
            .then(a.b.cmp(&b.b))
    });
    let mut used = 0;
    for p in proposals {
        if used >= BUDGET {
            break;
        }
        let (i, j) = (p.a / 4, p.b / 4);
        let (u, v) = (1 << (p.a % 4), 1 << (p.b % 4));
        if links.plots[i].open & u == 0 || links.plots[j].open & v == 0 {
            continue;
        }
        let a = links.routes.component(i);
        let b = links.routes.component(j);
        if a == b || core[a] && core[b] {
            continue;
        }
        let ([x, z], [bx, bz]) = (
            Mouth::at(p.a, &links.plots).p,
            Mouth::at(p.b, &links.plots).p,
        );
        let length = (x - bx).hypot(z - bz);
        let bed = Rect {
            x: (x + bx) * 0.5,
            z: (z + bz) * 0.5,
            u: GALLERY,
            v: length * 0.5 + GALLERY,
            c: (bz - z) / length,
            s: (bx - x) / length,
        };
        let mut blocked = false;
        // Keep spatial checks local, even across a diagonally cut valley.
        let pieces = (length / 128.).ceil() as usize;
        for k in 0..pieces {
            let half = bed.v / pieces as f64;
            let sweep = Rect {
                v: half,
                ..bed.shift(0., -bed.v + half * (2 * k + 1) as f64)
            }
            .expanded(0.32);
            if !clear(links.sky, sweep, links.plots[i].r, links.plots[j].r)
                || links.street.blocked(sweep)
                || links.reserved.blocked(sweep)
            {
                blocked = true;
                break;
            }
        }
        if blocked {
            continue;
        }
        let (y, by) = (links.plots[i].level, links.plots[j].level);
        let span = Line {
            bed,
            length,
            y,
            rise: by - y,
        };
        if !span.terrain(land, &mut used)? {
            continue;
        }
        links.plots[i].open &= !u;
        links.plots[j].open &= !v;
        links.routes.connect(i, j, false);
        core[links.routes.component(i)] = core[a] || core[b];
        links.reserved.add(bed, 1.);
        links.contracts.push(Contract {
            streets: [i, j],
            walk: [x, y, z, bx, by, bz, GALLERY, 4.],
            deck: bed,
        });
    }
    Ok(())
}
