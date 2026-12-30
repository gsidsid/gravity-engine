//! Defend a belt of open terrain between the port and a handful of
//! towns. Each town grows *from its passenger or service interchange*
//! over the purchased road and pedestrian contracts. Unusable plots
//! don't count against the built-area budget. Units here are metres.
use super::{Bench, Block, Contract, Theme};
use std::cmp::Reverse;
use std::collections::{BinaryHeap, HashSet};

type Queue = BinaryHeap<Reverse<(i64, usize)>>;
type Stop = [i32; 6]; // route x,z km, developed km², purpose, transport, radius in 100 m
pub(super) type Area = [usize; 6]; // service id, first street, count, station, purpose, transport

// Campus, medicine, estates, mixed employment, extraction, cooperatives,
// fabrication. Mode 1 is a road terminal, 2 also has passenger rail.
// The most isolated concessions take a surface track to their parent.
#[rustfmt::skip]
const RANGE: &[Stop] = &[
    [-25,-1, 40,1,2,55], [22,-3, 35,2,2,51], [-14,-21,31,4,2,49],
    [-4,22, 19,3,1,43], [-27,-13, 21,4,1,43], [24,13, 23,3,1,46],
    [-32,-21, 8,6,3,31], [31,-5, 11,6,1,36],
];
#[rustfmt::skip]
const COPPER: &[Stop] = &[
    [-24,-9,35,7,2,52], [24,-6,32,2,2,54], [-22,19,27,1,2,48], [23,9,22,4,2,44],
    [-34,-5,10,5,1,31], [-43,-7, 5,5,3,23], [-50,-4,3,6,3,20],
    [-30,3, 8,6,1,26], [-36,10, 5,5,3,22], [-31,17,7,7,1,24],
    [-20,28,10,5,1,32], [-14,34, 5,6,3,26], [-8,27,9,6,1,30],
    [-4,21,11,3,1,29], [6,21, 8,6,1,27], [-20,-17,9,5,1,29],
    [-9,-22,13,6,1,33], [1,-26,10,5,1,30], [10,-33,7,5,3,29],
    [19,-29,9,7,1,31], [25,-20,9,6,1,30], [32,-13,7,5,1,24],
    [34,-3,12,5,1,32], [38,-20,4,5,3,25], [44,-8,6,7,1,26],
    [50,-6,3,5,3,19], [31,8,9,6,1,26], [36,15,7,6,1,28],
    [44,18,5,5,3,27], [48,23,3,6,3,22],
];

struct Survey<'a> {
    units: &'a [Bench],
    offers: &'a [Block],
    prior: usize,
    neighbors: Vec<Vec<usize>>,
    region: Vec<usize>,
    visited: Vec<usize>,
}
const FREE: usize = usize::MAX;
fn area(p: &Bench) -> f64 {
    4. * p.r.u * p.r.v
}
impl Survey<'_> {
    // Near the principal the streets facing the commercial roads win
    // a small premium. Closer to the edge, slope and common ownership
    // dominate. Never release a disconnected 'cheap' parcel.
    fn grow(
        &mut self,
        id: usize,
        mut queue: Queue,
        mut remaining: f64,
        rank: impl Fn(Block) -> Option<f64>,
    ) -> Vec<usize> {
        let mut leased = Vec::new();
        while let Some(Reverse((_, i))) = queue.pop() {
            if i >= self.prior {
                let cost = area(&self.units[i]);
                if cost > remaining || self.region[i] != FREE {
                    continue;
                }
                remaining -= cost;
                self.region[i] = id;
                leased.push(i);
            }
            for &j in &self.neighbors[i] {
                if self.region[j] != FREE || self.visited[j] == id {
                    continue;
                }
                self.visited[j] = id;
                let b = self.offers[j - self.prior];
                if let Some(dist) = rank(b) {
                    let bank = f64::from(b.district.wrapping_mul(0x89d9_2c73) >> 16) / 65535.;
                    let price = dist * if b.front { 0.93 } else { 1. }
                        + (b.fit.depth - 104.).max(0.) * 3.8
                        + 725. * bank;
                    queue.push(Reverse(((price * 10.).round() as i64, j)));
                }
            }
        }
        leased
    }
}

// Return a stable purchase order inside each region to preserve the road
// survey. Groups can be recovered from six integers per interchange, not
// a second array of addresses or a radius test in every frame.
pub(super) fn commission(
    plots: &[Bench],
    edges: &[Contract],
    blocks: &mut Vec<Block>,
    theme: Theme,
    angle: f64,
) -> (Vec<bool>, Vec<Area>) {
    let n = plots.len();
    let prior = n - blocks.len();
    let inner: f64 = plots[..prior].iter().map(area).sum();
    let mut survey = Survey {
        units: plots,
        offers: blocks,
        prior,
        region: vec![FREE; n],
        visited: vec![FREE; n],
        neighbors: vec![Vec::new(); n],
    };
    survey.region[..prior].fill(0);
    for edge in edges {
        let [i, j] = edge.streets;
        survey.neighbors[i].push(j);
        survey.neighbors[j].push(i);
    }
    // Price land, not units. Larger setbacks outside the commercial
    // districts leave space for access, private gardens and work yards.
    let (limit, stops): (f64, &[Stop]) = match theme {
        Theme::Alpine => (1390e6, RANGE),
        Theme::Ice => (687e6, &[]),
        _ => (1650e6, COPPER),
    };
    let (s, c) = angle.sin_cos();
    let mut districts = vec![];
    let mut available = limit - inner;
    for (k, &[a, b, km, kind, mode, extent]) in stops.iter().enumerate() {
        let id = k + 1;
        let (a, b) = (f64::from(a) * 1000., f64::from(b) * 1000.);
        let centre = [a * c + b * s, b * c - a * s];
        // Preserve the established station locations and let connected
        // feeder streets carry the additional homes. Keep the green belt
        // between these catchments and the central street network.
        let spread: f64 = if theme == Theme::Alpine { 2.05 } else { 2.34 };
        let radius = f64::from(extent) * 100. * spread.sqrt();
        let distance = |q: Block| {
            let lot = q.fit.lot;
            (lot.x - centre[0]).hypot(lot.z - centre[1])
        };
        let rank = |q: Block| {
            let r = distance(q);
            (r < radius && q.reach > 17700.).then_some(r)
        };
        // Try later streets if the nearest bench is trapped on a spur.
        // Prefer a through road where there is room for access on both sides.
        let mut candidates: Vec<_> = blocks
            .iter()
            .enumerate()
            .filter_map(|(j, &q)| {
                let i = prior + j;
                if survey.region[i] != FREE || survey.neighbors[i].len() < 2 {
                    return None;
                }
                if q.fit.lot.u < 112. || q.fit.lot.v < 102. {
                    return None;
                }
                let r = rank(q)?;
                let score = r + if q.front { 0. } else { 370. } + (q.fit.depth - 98.).max(0.) * 3.;
                Some((score as i64, i))
            })
            .collect();
        candidates.sort_unstable();
        let quota = (f64::from(km) * 1e6 * spread).min(available);
        let mut best = Vec::new();
        let mut budget = 0.;
        for (_, i) in candidates {
            if survey.visited[i] == id {
                continue;
            }
            survey.visited[i] = id;
            let pieces = survey.grow(id, Queue::from([Reverse((0, i))]), quota, rank);
            let paid = pieces.iter().map(|&j| area(&plots[j])).sum::<f64>();
            for &j in &pieces {
                survey.region[j] = FREE;
            }
            if paid > budget {
                best = pieces;
                budget = paid;
                if budget >= quota * 0.96 {
                    break;
                }
            }
        }
        if best.len() < 5 || budget < quota * 0.14 {
            continue;
        }
        let station = best[0];
        for &j in &best {
            survey.region[j] = id;
        }
        available -= budget;
        districts.push((
            [id, 0, best.len(), station, kind as usize, mode as usize],
            best,
        ));
    }
    // The ice shelf has no satellite programme. Uphill travel is costly
    // and a second town would need a second set of heating plants.
    // Keep a break of undeveloped land around each actual purchase,
    // including small spurs which reach back towards the port. Only
    // inspect the 500 m cells near the settlement once.
    let cell = |x: f64, z: f64| ((x / 500.).floor() as i32, (z / 500.).floor() as i32);
    let mut green = HashSet::new();
    for (_, ids) in &districts {
        for &i in ids {
            let r = plots[i].r;
            let (x, z) = cell(r.x, r.z);
            for dx in -3..=3 {
                for dz in -3..=3 {
                    if dx * dx + dz * dz <= 12 {
                        green.insert((x + dx, z + dz));
                    }
                }
            }
        }
    }
    let central = survey.grow(
        0,
        (0..prior).map(|i| Reverse((0, i))).collect(),
        available,
        |q| {
            let lot = q.fit.lot;
            let r = lot.x.hypot(lot.z);
            if green.contains(&cell(lot.x, lot.z)) {
                return None;
            }
            if theme == Theme::Ice {
                return (r < 23100.).then_some(r + 0.24 * lot.x.abs());
            }
            // Two valley approaches share the central streets. Bidding on
            // distance to a trunk road (and on the work to reach its grade)
            // lets a town grow along the watershed, leaving the rock above
            // between neighbouring branches clear.
            let (u, v) = (lot.x * c - lot.z * s, lot.x * s + lot.z * c);
            let ridge = (q.fit.depth - 141.).max(0.) * 12. + (q.fit.level - 460.).max(0.) * 0.86;
            let (cost, limit) = if theme == Theme::Alpine {
                let valley = (v + 0.24 * u - 1100.).abs();
                let gorge = (u - 0.41 * v + 2700.).abs();
                let cross = (u + 0.79 * v + 3200.).abs();
                let approach = valley.min(gorge * 1.29).min(cross * 1.33);
                (r * 0.58 + approach * 0.94 + ridge, 30400.)
            } else {
                let fan = (v - 0.16 * u + 2700.)
                    .abs()
                    .min((u + 0.54 * v - 2100.).abs() * 1.21);
                (r * 0.66 + fan * 0.74 + 0.88 * ridge, 28500.)
            };
            (r < limit).then_some(cost)
        },
    );
    let selected = survey.region.iter().map(|&r| r != FREE).collect();
    let mut next = Vec::with_capacity(n - prior);
    let mut append = |rows: &mut Vec<usize>| {
        rows.sort_unstable();
        next.extend(rows.iter().map(|&i| blocks[i - prior]));
    };
    let mut first = prior + central.len();
    let mut records = Vec::new();
    let mut central = central;
    append(&mut central);
    for (mut row, mut roads) in districts {
        append(&mut roads);
        row[1] = first;
        row[3] = first
            + roads
                .binary_search(&row[3])
                .expect("interchange belongs to its town");
        first += row[2];
        records.push(row);
    }
    *blocks = next;
    (selected, records)
}
