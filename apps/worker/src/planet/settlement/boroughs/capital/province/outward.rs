//! Regional interchanges. Reserve the station and turning apron *before*
//! any private leases. Work inwards by radius so that each town has
//! exactly one inbound service and no circular dependency on a neighbour.
use super::super::{Capital, Land, Point, Rect, Town};
use super::{Block, Survey};
use std::collections::HashSet;

const BAY: Point = [59., -58.];
fn platform(q: Rect) -> Point {
    q.point(BAY[0], BAY[1])
}
fn ward([x, z, u, v, _, _, c, s, ..]: [f64; 12]) -> Rect {
    Rect { x, z, u, v, c, s }
}
fn span([x, z]: Point, [a, b]: Point) -> f64 {
    (x - a).hypot(z - b)
}
// Closest centreline distance to the port. The orbital approach and
// launch corridor are kept clear even on the far side of the valley.
fn closest([x, z]: Point, [a, b]: Point) -> f64 {
    let (dx, dz) = (a - x, b - z);
    let t = (-(x * dx + z * dz) / (dx * dx + dz * dz).max(1.)).clamp(0., 1.);
    (x + t * dx).hypot(z + t * dz)
}

fn usable(b: Block) -> bool {
    b.fit.lot.u >= 112. && b.fit.lot.v >= 102.
}
fn climb(
    terrain: &mut Survey<'_, '_>,
    p: Point,
    q: Point,
    a: f64,
    b: f64,
    grade: f64,
) -> Result<f64, String> {
    let distance = span(p, q);
    let n = (distance / 412.).ceil() as usize;
    let mut cut = ((a - b).abs() - grade * distance).max(0.);
    let mut arc = 0.;
    for k in 1..n {
        let t = k as f64 / n as f64;
        let h = terrain.contour([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])])?;
        let fit = (a + grade * t * distance).min(b + grade * (1. - t) * distance);
        cut = cut.max(h - fit);
        arc += (h - a * (1. - t) - b * t).abs();
    }
    Ok(cut * 14. + arc / n as f64 * 4.)
}

// Prefer a nearby sheltered shoulder of the town, even when that means
// placing its station away from the original centre. The same signed
// address remains the connection to the local footpath network.
pub(super) fn reserve(
    city: &mut Capital,
    blocks: &[Block],
    terrain: &mut Survey<'_, '_>,
) -> Result<(), String> {
    let Some(&[_, first, ..]) = city.districts.first() else {
        return Ok(());
    };
    let start = city.wards.len();
    let mut rows = city.districts.clone();
    rows.sort_unstable_by_key(|d| blocks[d[3] - start].reach as i32);
    let mut occupied = HashSet::new();
    let mut options = vec![(start, first, 0)];
    for [id, base, n, centre, purpose, mode] in rows {
        let mut best = None;
        let mut cost = f64::INFINITY;
        let mut origins: Vec<_> = (base..base + n)
            .filter(|&i| usable(blocks[i - start]))
            .collect();
        origins.sort_unstable_by_key(|&i| ((blocks[i - start].reach / 200.) as i32, i));
        let grade = if mode == 2 { 0.026 } else { 0.036 };
        for (k, &from) in origins.iter().enumerate() {
            // Test the inward streets and samples round the perimeter.
            if k > 6 && k % (origins.len() / 15).max(1) != 0 && from != centre {
                continue;
            }
            let at = blocks[from - start];
            let origin = platform(at.fit.lot);
            let mut offers = Vec::new();
            for &(lo, hi, kind) in &options {
                // Direct passenger rail, road feeders can share a service.
                if mode == 2 && kind != 0 {
                    continue;
                }
                for to in lo..hi {
                    let stop = blocks[to - start];
                    if stop.reach < 11300. || !usable(stop) || occupied.contains(&to) {
                        continue;
                    }
                    let target = platform(stop.fit.lot);
                    let d = span(origin, target);
                    if d < 1570. || d > cost || closest(origin, target) < 10600. {
                        continue;
                    }
                    let access = if stop.front { 0. } else { 137. };
                    let transfer = if kind == 0 { 0. } else { 1120. };
                    offers.push(((d + access + transfer) as i32, to));
                }
            }
            offers.sort_unstable();
            let mut sampled = HashSet::new();
            for (j, (distance, to)) in offers.into_iter().enumerate() {
                let stop = blocks[to - start];
                let target = platform(stop.fit.lot);
                if j > 4
                    && !sampled.insert((
                        (target[0] / 2180.).floor() as i32,
                        (target[1] / 2180.).floor() as i32,
                    ))
                {
                    continue;
                }
                if j > 4 && sampled.len() > 72 {
                    break;
                }
                let mut price = f64::from(distance);
                if price >= cost {
                    break;
                }
                price += climb(terrain, origin, target, at.fit.level, stop.fit.level, grade)?;
                if price < cost {
                    cost = price;
                    best = Some((from, to));
                }
            }
        }
        if let Some((from, to)) = best {
            occupied.insert(from);
            occupied.insert(to);
            city.trunks.push((from, to, mode, purpose, Vec::new()));
            if let Some(d) = city.districts.iter_mut().find(|d| d[0] == id) {
                d[3] = from;
            }
            options.push((base, base + n, purpose));
        }
    }
    Ok(())
}

// At a built-up approach, let a column stand on a dedicated return
// of a block. The area is withheld from the lease auction so the bridge
// is supported without crushing a house or blocking a crossing.
pub(super) fn easements(city: &mut Capital, blocks: &[Block]) -> Vec<Vec<Rect>> {
    let first = city.wards.len();
    let mut rights = vec![Vec::new(); blocks.len()];
    let hubs: HashSet<_> = city
        .trunks
        .iter()
        .flat_map(|&(a, b, ..)| [a - first, b - first])
        .collect();
    for (from, to, mode, _, rows) in &mut city.trunks {
        let p = platform(blocks[*from - first].fit.lot);
        let q = platform(blocks[*to - first].fit.lot);
        let d = span(p, q);
        let n = (d / 110.).ceil() as usize;
        let (c, s) = ((q[0] - p[0]) / d, (p[1] - q[1]) / d);
        let lane = Rect {
            x: (p[0] + q[0]) * 0.5,
            z: (p[1] + q[1]) * 0.5,
            u: d * 0.5,
            v: 30.,
            c,
            s,
        };
        let near: Vec<_> = blocks
            .iter()
            .enumerate()
            .filter(|(_, b)| b.fit.lot.intersects(lane))
            .collect();
        let mut last = 0;
        for k in 0..=n {
            rows.push([0, 0, 0]);
            if k - last < 2 || n - k < 2 {
                continue;
            }
            let seat = Rect {
                x: p[0] + c * d * (k as f64 / n as f64),
                z: p[1] - s * d * (k as f64 / n as f64),
                u: 14.,
                v: if *mode == 3 { 10.5 } else { 18. },
                c,
                s,
            };
            for &(i, b) in &near {
                if hubs.contains(&i) {
                    continue;
                }
                let r = b.fit.lot;
                let a = ((seat.x - r.x) * r.c - (seat.z - r.z) * r.s).abs();
                let z = ((seat.x - r.x) * r.s + (seat.z - r.z) * r.c).abs();
                let (u, v) = ((r.c * c + r.s * s).abs(), (r.c * s - r.s * c).abs());
                let x_gap = seat.u * u + seat.v * v;
                let z_gap = seat.v * u + seat.u * v;
                if a < x_gap + 20.
                    || z < z_gap + 22.
                    || a + x_gap > r.u - 10.
                    || z + z_gap > r.v - 10.
                {
                    continue;
                }
                rights[i].push(seat);
                rows[k] = [0, b.fit.level.round() as i32, (first + i + 1) as i32];
                last = k;
                break;
            }
        }
    }
    rights
}

// A continuous grade envelope propagated both ways. Neither end of
// the bridge needs a flat world or a step in its running surface.
pub(in super::super) fn survey(town: &mut Town, land: &mut Land<'_>) -> Result<(), String> {
    for i in 0..town.capital.trunks.len() {
        let (from, to, mode, ..) = town.capital.trunks[i];
        let a = town.capital.wards[from];
        let b = town.capital.wards[to];
        let p = platform(ward(a));
        let q = platform(ward(b));
        let d = span(p, q);
        let n = (d / 110.).ceil() as usize;
        let pitch = d / n as f64;
        let radius = if mode == 3 { 8.25 } else { 16. };
        let drop = if mode == 2 { 18. } else { 8. };
        let head = if mode == 3 { 11. } else { 16. };
        let (c, s) = ((q[0] - p[0]) / d, (p[1] - q[1]) / d);
        let strip = |k: f64, u, v| Rect {
            x: p[0] + k * pitch * c,
            z: p[1] - k * pitch * s,
            u,
            v,
            c,
            s,
        };
        let mut profile: Vec<[i32; 3]> = Vec::with_capacity(n + 1);
        for j in 0..=n {
            let axis = strip(j as f64, pitch * 0.54, radius + 7.);
            let ground = land.at([axis.x, axis.z])?;
            let top = town.bins.top(axis);
            let foot = strip(j as f64, 17., radius + 4.);
            let [_, base, id] = town.capital.trunks[i].4[j];
            let free = if id > 0 {
                id
            } else {
                i32::from(!town.bins.blocked(foot))
            };
            let seat = if id > 0 { base } else { ground.floor() as i32 };
            let mut h = (ground + 48.).max(top + 12.) + drop;
            if j == 0 {
                h = h.max(a[4] + 70.);
            }
            if j == n {
                h = h.max(b[4] + 70.);
            }
            profile.push([h.ceil() as i32, seat, free]);
        }
        let grade = if mode == 2 {
            0.031
        } else if mode == 1 {
            0.046
        } else {
            0.056
        };
        let rise = (pitch * grade).floor() as i32;
        for j in 1..=n {
            let delta = if j == 1 || j == n { 0 } else { rise };
            profile[j][0] = profile[j][0].max(profile[j - 1][0] - delta);
        }
        for j in (0..n).rev() {
            let delta = if j == 0 || j == n - 1 { 0 } else { rise };
            profile[j][0] = profile[j][0].max(profile[j + 1][0] - delta);
        }
        // Ignore unneeded candidates. The end bays are themselves the
        // first and last supports. Keep the final approach free of stubs.
        let mut last = 0;
        for j in 1..n {
            if profile[j][2] == 0 {
                continue;
            }
            if j - last < 2
                || n - j < 2
                || (j - last == 2 && j + 1 < n && profile[j + 1][2] > 0 && profile[j][2] == 1)
            {
                profile[j][2] = 0;
            } else {
                last = j;
                let [h, foot, _] = profile[j];
                let top = h as f64 - if mode == 2 { 17.773 } else { 0. };
                town.span(strip(j as f64, 12., radius), (foot as f64).min(top), top);
            }
        }
        for (k, foot) in [(0, a[4]), (n, b[4])] {
            town.span(
                strip(k as f64, 21., if mode == 3 { 13. } else { 23. }),
                foot,
                profile[k][0] as f64 + head,
            );
        }
        for j in 0..n {
            let first = profile[j][0] as f64;
            let rise = profile[j + 1][0] as f64 - first;
            let cut = if j == 0 { 21. } else { 0. };
            let len = pitch - cut - if j + 1 == n { 21. } else { 0. };
            // On the two-level viaduct the air between the two decks
            // is barely seven metres high. Keep its slope error small.
            let count = (rise.abs() / if mode == 2 { 0.78 } else { 2. })
                .ceil()
                .max(1.) as usize;
            for k in 0..count {
                let step = len / count as f64;
                let offset = cut + k as f64 * step;
                let r = strip(j as f64 + (offset + step * 0.5) / pitch, step * 0.5, radius);
                let y = first + offset * rise / pitch;
                let end = y + step * rise / pitch;
                let (bottom, top) = (y.min(end), y.max(end) + 2.4);
                if mode == 2 {
                    // citykit/mobility/r2Survey.ts, including both outer walls.
                    const BACK: f64 = 13.612;
                    for side in [-1., 1.] {
                        town.span(
                            Rect {
                                v: (radius - BACK) * 0.5,
                                ..r.shift(0., side * (radius + BACK) * 0.5)
                            },
                            bottom - 18.,
                            top,
                        );
                    }
                    let core = Rect { v: BACK, ..r };
                    town.span(core, bottom - 18., top - 2.4 - 14.);
                    town.span(core, bottom - 6.96, top);
                } else {
                    town.span(r, bottom - if mode == 3 { 6. } else { 8. }, top);
                }
            }
        }
        town.capital.trunks[i].4 = profile;
    }
    Ok(())
}
