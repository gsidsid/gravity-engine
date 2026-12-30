//! Metropolitan expressways. Buy the right of way above the existing
//! avenue or over two neighbouring streets with a common cadastral grid.
//! Keep their pavements, houses, traffic and connecting bridges intact.
//! Every pylon foot stands on a reserved return of a real street wall.
use super::{Land, Rect, Town};

mod clearance;
mod survey;
use survey::{Offer, offers};

type Ward = [f64; 12];
// ASL centreline point, one-based supporting ward (zero on a free span),
// then 0 through joint, 1 pylon, 2 roll-on terminal, 3 high crossing frame.
type Station = [f64; 5];
type Road = Vec<Station>;

fn plot([x, z, u, v, _, _, c, s, ..]: Ward) -> Rect {
    Rect { x, z, u, v, c, s }
}

fn offset(r: Rect, x: f64, z: f64) -> (f64, f64) {
    let (a, b) = (x - r.x, z - r.z);
    (a * r.c - b * r.s, a * r.s + b * r.c)
}

// Shared with urban/motorways/section.ts. The lower streets have a 15 m
// setback on both sides. Over a roof the pier uses the 9 m blind return
// of the lot, shifting its foot away from the public promenade.
fn foot(w: Ward, x: f64, z: f64) -> Option<f64> {
    let r = plot(w);
    let (a, b) = offset(r, x, z);
    if (a.abs() - r.u + 5.).abs() > 0.11 {
        return None;
    }
    if b.abs() < 0.01 {
        return Some(0.);
    }
    let adjustment = b.signum() * b.abs().clamp(27., r.v - 22.) - b;
    (adjustment.abs() <= 51.).then_some(adjustment)
}

// A crossing of the two avenues is a pair of opposing S curves. The
// parallel entrances and exits run through full blocks. Neither deck
// has a kink, and there is no common support inside the clear weave.
fn trace(wards: &[Ward], a: usize, b: usize, n: usize, y: f64) -> Option<Road> {
    let r = plot(wards[a]);
    let (_, width) = offset(r, wards[b][0], wards[b][1]);
    let end = a + n - 1;
    let limit = plot(wards[end]);
    let finish = offset(r, limit.x, limit.z).0 + limit.u - 5.;
    let start = -r.u + 5.;
    let head = r.u - 5.;
    let tail = finish - limit.u * 2. + 10.;
    let curved = a != b;
    let reach = tail - head;
    if curved && (reach < 982. || reach < 3.65 * width.abs()) {
        return None;
    }
    let mut road = Vec::with_capacity(n * 3);
    let mut last = start;
    for k in 0..=n {
        let i = a + k.saturating_sub(1);
        let w = plot(wards[i]);
        let u = if k == 0 {
            start
        } else if k == n - 1 {
            tail
        } else {
            offset(r, w.x, w.z).0 + w.u - 5.
        };
        let bend = curved && (2..n).contains(&k);
        let steps = if bend {
            ((u - last) / 36.).ceil() as usize
        } else {
            1
        };
        for j in 1..=steps {
            let t = last + (u - last) * j as f64 / steps as f64;
            let f = ((t - head) / reach).clamp(0., 1.);
            let across = width * (f * f * (3. - 2. * f));
            let [x, z] = r.point(t, across);
            if j < steps {
                road.push([x, y, z, 0., 0.]);
                continue;
            }
            let id = if k == 0 {
                a
            } else if k >= n - 1 {
                b + n - 1
            } else if f < 0.5 {
                i
            } else {
                b + k - 1
            };
            let kind = if k == 0 || k == n {
                2.
            } else if !curved || k == 1 || k == n - 1 {
                1.
            } else {
                // At the weave the taller shaft must clear the lower
                // roadway. Allow both 22 m crossheads, the skew over
                // their 6.8 m depth and 5 m of inspection access.
                if (width - 2. * across).abs() < 52. {
                    return None;
                }
                3.
            };
            let shift = foot(wards[id], x, z)?;
            if kind == 3. && shift.abs() + 43. > y - wards[id][4] {
                return None;
            }
            road.push([x, y, z, (id + 1) as f64, kind]);
        }
        last = u;
    }
    Some(road)
}

// In the collision survey each volume is the top of its signed box.
// Short transverse caps are separate from the deep, much narrower feet.
fn record(t: &mut Town, rows: Road) {
    let w = plot(t.capital.wards[rows[0][3] as usize - 1]);
    for edge in rows.windows(2) {
        let ([x, y, z, ..], [a, _, b, ..]) = (edge[0], edge[1]);
        let len = (a - x).hypot(b - z);
        // End cuts are parallel to the first tower. Project both
        // corners onto the tangent of each skew deck in the weave.
        let skew = ((a - x) * w.s + (b - z) * w.c).abs() / len;
        t.add(
            Rect {
                x: (x + a) * 0.5,
                z: (z + b) * 0.5,
                u: len * 0.5 + 13.18 * skew + 0.06,
                v: 13.18,
                c: (a - x) / len,
                s: (z - b) / len,
            },
            y + 1.46,
        );
    }
    for (j, &[x, y, z, owner, role]) in rows.iter().enumerate() {
        if role == 0. {
            continue;
        }
        let w = t.capital.wards[owner as usize - 1];
        let mut frame = plot(w);
        frame.x = x;
        frame.z = z;
        frame.u = 3.4;
        frame.v = 22.;
        t.add(frame, y - 3.);
        if role == 1. {
            t.add(Rect { u: 1.65, ..frame }, y + 9.);
        }
        if role == 3. {
            let delta = foot(w, x, z).expect("purchased return");
            t.add(
                Rect {
                    v: 8.6,
                    ..frame.shift(0., delta)
                },
                y - 9.,
            );
            t.add(
                Rect {
                    v: 22_f64.max(delta.abs() + 8.6),
                    ..frame
                },
                y - 8.,
            );
        } else {
            for side in [-1., 1.] {
                t.add(
                    Rect {
                        v: 3.2,
                        ..frame.shift(0., 19. * side)
                    },
                    y + 13.,
                );
            }
        }
        if role == 2. {
            let hand = if j == 0 { 1. } else { -1. };
            t.add(frame, y + 9.);
            t.add(
                Rect {
                    u: 18.,
                    v: 13.48,
                    ..frame.shift(18. * hand, 0.)
                },
                y + 14.,
            );
        }
    }
    t.capital.motorways.push(rows);
}

pub(super) fn build(
    town: &mut Town,
    land: &mut Land<'_>,
    key: super::WorldKey,
    benches: Vec<[i32; 7]>,
) -> Result<(), String> {
    let mut surface = clearance::Approach::new(key, land, benches)?;
    // At least 1,454 m per accepted corridor. Concentrate elevated
    // traffic on the two interchange belts and the principal feeders.
    // Sweeping a 5 km oblique road and its shoulders through the 128 m
    // building grid can visit more cells per bid than this entire list.
    let mut occupied: Vec<Rect> = Vec::with_capacity(164);
    let limit = match town.capital.gate.map(|g| g[6] as u8) {
        Some(0) => 227.,
        Some(2) => 268.,
        _ => 258.,
    };
    // Several rejected bids share most of the same roofs. Stations on
    // purchased streets cannot invalidate a cache entry: their whole
    // corridor now lies inside the exclusion zone checked first.
    let mut crown = vec![[f64::NAN; 2]; town.capital.wards.len()];
    let mut km = 0.;
    'bid: for route in offers(&town.capital) {
        if km >= limit {
            break;
        }
        let Offer {
            a, b, n, envelope, ..
        } = route;
        let pair = a != b;
        let protected = envelope.expanded(if pair { 670. } else { 820. });
        if occupied.iter().any(|&r| r.intersects(protected)) {
            continue;
        }
        let wards = &town.capital.wards;
        let mut low = f64::INFINITY;
        let mut highest = f64::NEG_INFINITY;
        for first in [a, b] {
            for w in &wards[first..first + n] {
                low = low.min(w[4]);
                highest = highest.max(w[4]);
            }
            if !pair {
                break;
            }
        }
        // The signed grade cannot clear any roof above this datum.
        let ceiling = ((low + if pair { 286. } else { 158. }) / 3.).floor() * 3. - 47.;
        if highest > ceiling {
            continue;
        }
        let mut roof = f64::NEG_INFINITY;
        for first in [a, b] {
            for i in first..first + n {
                let h = &mut crown[i][usize::from(pair)];
                if h.is_nan() {
                    let mut r = plot(wards[i]);
                    if !pair {
                        r.v = 13.6;
                    }
                    *h = town.bins.top(r);
                }
                if *h > ceiling {
                    continue 'bid;
                }
                roof = roof.max(*h);
            }
            if !pair {
                break;
            }
        }
        // Cast the strip between purchased terraces too. A cable terminal,
        // tower or any other higher structure in the seam counts in full.
        let mut band = envelope;
        if !pair {
            band.v = 13.6;
        }
        let cuts = (band.u / 353.).ceil() as usize;
        let u = band.u / cuts as f64;
        for cut in 0..cuts {
            let q = Rect {
                u,
                ..band.shift((cut * 2 + 1) as f64 * u - band.u, 0.)
            };
            roof = roof.max(town.bins.top(q));
            if roof > ceiling {
                continue 'bid;
            }
        }
        let level = ((roof + 47.) / 3.).ceil() * 3.;
        let Some(outward) = trace(wards, a, b, n, level) else {
            continue;
        };
        let returning = if pair {
            let Some(cross) = trace(wards, b, a, n, level + 43.) else {
                continue;
            };
            Some(cross)
        } else {
            None
        };
        // Bench shoulders cover ordinary joints. Survey the wider seams
        // before buying a span. No motorway modifies the terrain.
        if !survey::clear(land, wards, a, n, level)?
            || pair && !survey::clear(land, wards, b, n, level)?
        {
            continue;
        }
        if !surface.fits(wards, &outward)
            || returning
                .as_ref()
                .is_some_and(|road| !surface.fits(wards, road))
        {
            continue;
        }
        occupied.push(envelope);
        km += envelope.u * 0.002 * if pair { 2. } else { 1. };
        record(town, outward);
        if let Some(line) = returning {
            record(town, line);
        }
    }
    Ok(())
}
