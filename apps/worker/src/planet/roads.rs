//! Roads between a spaceport and its parcels. The renderer paints them and the
//! generator cuts them into the contact ground, both from this one plan.
//!
//! A search from the gates of the port finds a way that a truck can climb and
//! that needs little digging. It carries the height of the deck along, so a
//! road may cross a gully on a bank or a spur in a cutting, but never a cliff.
use super::Theme;
use gravity_environment::planet::Road as Built;
use serde::Serialize;
use std::{
    cmp::{Ordering, Reverse},
    collections::{BinaryHeap, HashMap},
};

type Point = [f64; 2];

/// Survey points of the search, and metres between them.
const N: i32 = 289;
const SPACING_M: f64 = 68.;
/// Steepest road that the search may plan. Rounded bends are a little shorter,
/// so the finished deck may be as steep as `GRADE`.
const CLIMB: f64 = 0.12;
const GRADE: f64 = 0.13;
/// The same beside a sharp bend, where the inner lane is shorter than the
/// middle of the road and so climbs more steeply.
const BEND_GRADE: f64 = 0.09;
/// Largest change of grade at one point of a road.
const KINK: f64 = 0.2;
/// Deepest cutting and highest bank at a survey point.
const DIG_M: f64 = 40.;
/// How close the deck must come to the level ground of a parcel.
const MEET_M: f64 = 1.5;
/// The generator fades roads out this close to level ground.
const EDGE_M: f64 = 18.;
/// Deck above still water.
const FREEBOARD_M: f64 = 2.5;
/// Level ground beside the outer lanes: the painted verge and one cell of the
/// contact mesh, so that no wheel touches a facet of the slope beside it.
const VERGE_M: f64 = 10.;
/// Two roads this close may differ in height by `ACROSS` over the distance
/// between them. The ground under one then leans little towards the other.
const NEAR_M: f64 = 40.;
const ACROSS: f64 = 0.1;

/// End of the painted lanes at the port, and the way out from there. Kept equal
/// to `districts/entrances.ts`, which the landing checks compare.
type Gate = [f64; 4];
const BEND: f64 = -std::f64::consts::FRAC_1_SQRT_2;
const FROST: [Gate; 16] = [
    [-2110., -996., -1., 0.],
    [-2130., -119., -1., 0.],
    [-2118., 608., -1., 0.],
    [-2103., 1141., -1., 0.],
    [-1173., -1776., 0., -1.],
    [-114., -1745., 0., -1.],
    [417., -1771., 0., -1.],
    [1537., -1780., 0., -1.],
    [2083., -956., 1., 0.],
    [2113., -367., 1., 0.],
    [2121., 764., 1., 0.],
    [2118., 1157., 1., 0.],
    [-1241., 1743., 0., 1.],
    [-273., 1769., 0., 1.],
    [1156., 1779., 0., 1.],
    [-1718. + 322. * BEND, -1338. + 322. * BEND, BEND, BEND],
];
const COPPER: [Gate; 16] = [
    [-1583., -805., -1., 0.],
    [-1574., -232., -1., 0.],
    [-1584., 305., -1., 0.],
    [-1571., 1165., -1., 0.],
    [1486., -965., 1., 0.],
    [1576., -295., 1., 0.],
    [1566., 504., 1., 0.],
    [1583., 1124., 1., 0.],
    [-951., -1497., 0., -1.],
    [-296., -1500., 0., -1.],
    [362., -1443., 0., -1.],
    [1034., -1507., 0., -1.],
    [-1197., 1449., 0., 1.],
    [-380., 1473., 0., 1.],
    [384., 1475., 0., 1.],
    [1052., 1504., 0., 1.],
];
const RANGE: [Gate; 18] = [
    [-1275., -965., -1., 0.],
    [-1270., -478., -1., 0.],
    [-1270., 54., -1., 0.],
    [-1270., 601., -1., 0.],
    [-1265., 894., -1., 0.],
    [1587., -702., 1., 0.],
    [1587., -417., 1., 0.],
    [1581., 61., 1., 0.],
    [1581., 329., 1., 0.],
    [1576., 839., 1., 0.],
    [-821., -1057., 0., -1.],
    [-457., -1057., 0., -1.],
    [518., -1028., 0., -1.],
    [1237., -1081., 0., -1.],
    [-1011., 1100., 0., 1.],
    [-531., 1100., 0., 1.],
    [773., 1114., 0., 1.],
    [1334., 1114., 0., 1.],
];
/// Gates, and centre and half size of the rendered paving.
fn port(theme: Theme) -> (&'static [Gate], [f64; 4]) {
    match theme {
        Theme::Ice => (&FROST, [0., 0., 2150., 1810.]),
        Theme::Badlands => (&COPPER, [0., 0., 1655., 1555.]),
        _ => (&RANGE, [175., 10., 1485., 1170.]),
    }
}

/// How far out trucks wait at each gate of the range when no road comes in.
/// Kept equal to `berths/reserve.ts`.
const STANDS: [f64; 18] = [
    320., 220., 357., 269., 248., 176., 275., 386., 283., 281., 284., 217., 282., 230., 281., 351.,
    230., 291.,
];

/// Level ground: centre and half size, and where a road to it ends.
#[derive(Clone, Copy)]
pub(super) struct Parcel {
    pub x: f64,
    pub z: f64,
    pub half: Point,
    pub stop: Option<Point>,
}
impl Parcel {
    fn holds(&self, [x, z]: Point, margin: f64) -> bool {
        (x - self.x).abs() <= self.half[0] + margin && (z - self.z).abs() <= self.half[1] + margin
    }
}

/// One straight piece, towards the port. `offset` runs along the whole road and
/// is 0 at its end.
#[derive(Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Section {
    pub(super) a: Point,
    pub(super) b: Point,
    pub(super) half: f64,
    pub(super) end_half: f64,
    pub(super) offset: f64,
    /// Height of the deck at `a` and `b`.
    pub(super) deck: Point,
}
impl Section {
    pub const NUMBERS: usize = 9;
    pub fn pack(&self) -> [f64; Self::NUMBERS] {
        let Self {
            a,
            b,
            half,
            end_half,
            offset,
            deck,
        } = *self;
        [
            a[0], a[1], b[0], b[1], half, end_half, offset, deck[0], deck[1],
        ]
    }
    pub fn unpack(v: &[f64; Self::NUMBERS]) -> Self {
        Self {
            a: [v[0], v[1]],
            b: [v[2], v[3]],
            half: v[4],
            end_half: v[5],
            offset: v[6],
            deck: [v[7], v[8]],
        }
    }
    fn length(&self) -> f64 {
        gap(self.a, self.b)
    }
    pub fn built(&self) -> Built {
        Built {
            from: [self.a[0], self.a[1], self.deck[0]],
            to: [self.b[0], self.b[1], self.deck[1]],
            half_m: [self.half + VERGE_M, self.end_half + VERGE_M],
        }
    }
}

fn gap(a: Point, b: Point) -> f64 {
    (a[0] - b[0]).hypot(a[1] - b[1])
}
fn mid(a: Point, b: Point) -> Point {
    [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5]
}
fn key(p: Point) -> [u64; 2] {
    p.map(|v| (v + 0.).to_bits())
}
fn at(k: usize) -> Point {
    let c = |i: i32| f64::from(i - N / 2) * SPACING_M;
    [c(k as i32 % N), c(k as i32 / N)]
}
fn nearest([x, z]: Point) -> usize {
    let c = |v: f64| ((v / SPACING_M).round() as i32 + N / 2).clamp(0, N - 1);
    (c(x) + N * c(z)) as usize
}

#[derive(PartialEq)]
struct Cost(f64);
impl Eq for Cost {}
impl PartialOrd for Cost {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}
impl Ord for Cost {
    fn cmp(&self, other: &Self) -> Ordering {
        self.0.total_cmp(&other.0)
    }
}

/// Buildings and stands that a road must go around: centre and half size.
struct Blocks {
    cells: HashMap<[i32; 2], Vec<[f64; 4]>>,
    /// Survey points with a block no further than the next point.
    near: Vec<bool>,
}
impl Blocks {
    const CELL_M: f64 = 256.;
    fn new(all: &[[f64; 4]]) -> Self {
        let mut cells = HashMap::<_, Vec<_>>::new();
        let mut near = vec![false; (N * N) as usize];
        let range = |p: f64, r: f64, step: f64| {
            ((p - r) / step).floor() as i32..=((p + r) / step).floor() as i32
        };
        for &[x, z, u, v] in all {
            for i in range(x, u, Self::CELL_M) {
                for j in range(z, v, Self::CELL_M) {
                    cells.entry([i, j]).or_default().push([x, z, u, v]);
                }
            }
            for i in range(x, u + 1.5 * SPACING_M, SPACING_M) {
                for j in range(z, v + 1.5 * SPACING_M, SPACING_M) {
                    let (col, row) = (i + N / 2, j + N / 2);
                    if (0..N).contains(&col) && (0..N).contains(&row) {
                        near[(col + N * row) as usize] = true;
                    }
                }
            }
        }
        Self { cells, near }
    }
    fn holds(&self, [x, z]: Point) -> bool {
        let c = [x, z].map(|v| (v / Self::CELL_M).floor() as i32);
        let mut all = self.cells.get(&c).into_iter().flatten();
        all.any(|b| (x - b[0]).abs() < b[2] && (z - b[1]).abs() < b[3])
    }
    /// Whether the straight way from one place to another is free.
    fn clear(&self, a: Point, b: Point) -> bool {
        let n = (gap(a, b) / 7.).ceil().max(1.);
        (0..=n as i32).all(|i| {
            let t = f64::from(i) / n;
            !self.holds([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])])
        })
    }
    /// The survey point to leave a place by. A hall can stand on the closest.
    fn exit(&self, p: Point) -> Option<usize> {
        let first = nearest(p);
        if !self.near[first] {
            return Some(first);
        }
        let (col, row) = (first as i32 % N, first as i32 / N);
        let mut best = None;
        for j in (row - 3).max(0)..=(row + 3).min(N - 1) {
            for i in (col - 3).max(0)..=(col + 3).min(N - 1) {
                let k = (i + N * j) as usize;
                let away = gap(p, at(k));
                if best.is_none_or(|(d, _)| away < d) && self.clear(p, at(k)) {
                    best = Some((away, k));
                }
            }
        }
        best.map(|(_, k)| k)
    }
}

/// Ground before any road, and what it means for one.
struct Survey<F> {
    ground: F,
    sea: Option<f64>,
    apron: [f64; 4],
    parcels: Vec<Parcel>,
    hub: Option<Parcel>,
    known: Vec<f64>,
    blocks: Blocks,
}
impl<F: FnMut(f64, f64, f64) -> f64> Survey<F> {
    /// Where a deck would lie without any grade to respect.
    fn wish(&mut self, p: Point) -> f64 {
        self.roughly(p, 0.)
    }
    /// The same without what is finer than `detail_m`.
    fn roughly(&mut self, [x, z]: Point, detail_m: f64) -> f64 {
        let h = (self.ground)(x, z, detail_m);
        self.sea.map_or(h, |s| h.max(s + FREEBOARD_M))
    }
    fn node(&mut self, k: usize) -> f64 {
        if self.known[k].is_nan() {
            // Every second point is read from the land, which costs far more
            // than the search. The others lie between their neighbours, except
            // where the land breaks off at the edge of level ground.
            let (col, row) = (k % N as usize, k / N as usize);
            let (i, j) = (col % 2, row % 2);
            self.known[k] = if self.beside(at(k), EDGE_M + SPACING_M) {
                self.roughly(at(k), SPACING_M / 2.)
            } else if i + j == 0 {
                self.roughly(at(k), SPACING_M)
            } else {
                let mut corner = |c: usize, r: usize| self.node(c + r * N as usize);
                0.25 * (corner(col - i, row - j)
                    + corner(col + i, row - j)
                    + corner(col - i, row + j)
                    + corner(col + i, row + j))
            };
        }
        self.known[k]
    }
    fn on_apron(&self, [x, z]: Point) -> bool {
        let [cx, cz, w, d] = self.apron;
        (x - cx).abs() < w - 13. && (z - cz).abs() < d - 13.
    }
    fn in_parcel(&self, p: Point) -> bool {
        self.parcels.iter().any(|d| d.holds(p, 0.))
    }
    /// Ground that is already level, or so close to it that no road may cut
    /// into it.
    fn level(&self, p: Point) -> bool {
        self.beside(p, EDGE_M)
    }
    /// The closest place on level ground for a place at its edge. Any other
    /// place is its own.
    fn foot(&self, p: Point) -> Point {
        let mut all = self.parcels.iter().chain(&self.hub);
        match all.find(|d| d.holds(p, EDGE_M)) {
            Some(d) if !self.on_apron(p) => [
                p[0].clamp(d.x - d.half[0], d.x + d.half[0]),
                p[1].clamp(d.z - d.half[1], d.z + d.half[1]),
            ],
            _ => p,
        }
    }
    /// On ground made level, or within `margin` metres of it.
    fn beside(&self, p: Point, margin: f64) -> bool {
        let mut all = self.parcels.iter().chain(&self.hub);
        self.on_apron(p) || all.any(|d| d.holds(p, margin))
    }
}

/// The search. Every reached survey point knows the next one towards the port.
struct Search {
    cost: Vec<f64>,
    next: Vec<Option<usize>>,
    /// Which way traffic from the port arrives here.
    heading: Vec<Point>,
    deck: Vec<f64>,
    done: Vec<bool>,
    heap: BinaryHeap<Reverse<(Cost, usize)>>,
}
impl Search {
    fn seed(&mut self, k: usize, cost: f64, deck: f64, heading: Point) {
        self.cost[k] = cost;
        self.deck[k] = deck;
        self.heading[k] = heading;
        self.heap.push(Reverse((Cost(cost), k)));
    }
    /// Spread until every point of `wanted` is reached or nothing is left.
    fn spread<F: FnMut(f64, f64, f64) -> f64>(
        &mut self,
        survey: &mut Survey<F>,
        mouths: &HashMap<usize, Gate>,
        wanted: &[usize],
    ) {
        let mut left = wanted.iter().filter(|&&k| !self.done[k]).count();
        while left > 0
            && let Some(Reverse((_, k))) = self.heap.pop()
        {
            if std::mem::replace(&mut self.done[k], true) {
                continue;
            }
            left -= wanted.iter().filter(|&&w| w == k).count();
            let here = at(k);
            // Traffic keeps off the parcels of others where it can.
            let busy = if survey.in_parcel(here) { 4. } else { 1. };
            for j in -1..=1 {
                for i in -1..=1 {
                    let (col, row) = (k as i32 % N + i, k as i32 / N + j);
                    if (i == 0 && j == 0) || !(0..N).contains(&col) || !(0..N).contains(&row) {
                        continue;
                    }
                    let to = (col + N * row) as usize;
                    let there = at(to);
                    if self.done[to] || mouths.contains_key(&to) || survey.on_apron(there) {
                        continue;
                    }
                    if (survey.blocks.near[k] || survey.blocks.near[to])
                        && !survey.blocks.clear(here, there)
                    {
                        continue;
                    }
                    let length = gap(here, there);
                    let way = [f64::from(i), f64::from(j)].map(|v| v * SPACING_M / length);
                    let from = self.heading[k];
                    let turn = way[0] * from[0] + way[1] * from[1];
                    // No truck turns back on itself.
                    if from != [0., 0.] && turn < -0.01 {
                        continue;
                    }
                    // Two roads never cross in the middle of a square.
                    let corner = (row * N + k as i32 % N) as usize;
                    let other = (k as i32 / N * N + col) as usize;
                    if i != 0
                        && j != 0
                        && (self.next[corner] == Some(other) || self.next[other] == Some(corner))
                    {
                        continue;
                    }
                    let wish = survey.node(to);
                    if !wish.is_finite() {
                        continue;
                    }
                    let climb = CLIMB * length;
                    let deck = wish.clamp(self.deck[k] - climb, self.deck[k] + climb);
                    let dig = (deck - wish).abs();
                    if dig > DIG_M || (dig > MEET_M && survey.level(there)) {
                        continue;
                    }
                    let grade = (deck - self.deck[k]) / length;
                    let wet = survey.sea.is_some_and(|s| wish <= s + FREEBOARD_M);
                    let cost = self.cost[k]
                        + busy
                            * length
                            * (1.
                                + 28. * grade * grade
                                + (dig / 10.).powi(2)
                                + if wet { 0.5 } else { 0. })
                        + if from == [0., 0.] {
                            0.
                        } else {
                            30. * (1. - turn)
                        };
                    if cost < self.cost[to] {
                        self.next[to] = Some(k);
                        self.seed(to, cost, deck, way);
                    }
                }
            }
        }
    }
}

/// Lay roads from the stop of every parcel to a gate, around what is `blocked`. A parcel that no road can reach gets
/// one for its own neighbourhood. `ground` takes east, south and the size of
/// the smallest detail to include. `hub` is the level ground of the port.
pub(super) fn plan(
    theme: Theme,
    parcels: &[Parcel],
    blocked: &[[f64; 4]],
    hub: Option<Parcel>,
    sea: Option<f64>,
    ground: impl FnMut(f64, f64, f64) -> f64,
) -> Vec<Section> {
    let (gates, apron) = port(theme);
    let [cx, cz, hx, hz] = apron;
    let size = (N * N) as usize;
    let mut survey = Survey {
        ground,
        sea,
        apron,
        parcels: parcels.to_vec(),
        hub,
        known: vec![f64::NAN; size],
        blocks: Blocks::new(blocked),
    };
    let mut search = Search {
        cost: vec![f64::INFINITY; size],
        next: vec![None; size],
        heading: vec![[0.; 2]; size],
        deck: vec![0.; size],
        done: vec![false; size],
        heap: BinaryHeap::new(),
    };
    let mut mouths = HashMap::new();
    let mut order = vec![];
    for &gate in gates {
        let [x, z, u, v] = gate;
        let level = survey.wish([x, z]);
        // Leave the apron square to the gate. Where the land is steep, turn
        // off closer to it.
        for setback in [138., 54., 24.] {
            let a = if u != 0. && v != 0. {
                [x + u * (321. + setback), z + v * (321. + setback)]
            } else {
                [
                    if u == 0. { x } else { cx + u * (hx + setback) },
                    if v == 0. { z } else { cz + v * (hz + setback) },
                ]
            };
            let k = nearest(a);
            let climb = CLIMB * gap([x, z], at(k));
            let wish = survey.node(k);
            let deck = wish.clamp(level - climb, level + climb);
            if survey.on_apron(at(k))
                || mouths.contains_key(&k)
                || (deck - wish).abs() > DIG_M / 2.
                || !survey.blocks.clear([x, z], at(k))
            {
                continue;
            }
            mouths.insert(k, gate);
            order.push(k);
            search.seed(k, gap([x, z], at(k)), deck, [u, v]);
            break;
        }
    }
    let (mut lots, mut starts): (Vec<Point>, Vec<usize>) = parcels
        .iter()
        .filter_map(|d| d.stop)
        .filter(|&p| !survey.on_apron(p))
        .filter_map(|p| Some((p, survey.blocks.exit(p)?)))
        .unzip();
    // The local streets use the same grade solver as the freight trunks.
    // Walk the edge of the existing port and continue the street network
    // into buildable low ground. These are candidate public squares, not
    // new level areas. A bare cliff never gets flattened for a city block.
    let originals = lots.len();
    if !parcels.is_empty() {
        let origin = super::settlement::centre(theme);
        let mut candidates = vec![];
        for i in -57..=57 {
            for j in -55..=55 {
                let p = [i as f64 * SPACING_M, j as f64 * SPACING_M];
                let [x, z] = p;
                let radius = gap(p, origin);
                let edge = ((x - cx).abs() - hx).max((z - cz).abs() - hz);
                if x.abs() < 285.
                    || edge < 210.
                    || (radius > 1370. && edge > 840.)
                    || blocked
                        .iter()
                        .any(|&[a, b, u, v]| (x - a).abs() < u + 68. && (z - b).abs() < v + 68.)
                    || survey.beside(p, 88.)
                    || (theme == Theme::Ice && (x + 2800.).hypot(z + 2750.) < 395.)
                {
                    continue;
                }
                let k = nearest(p);
                let h = survey.node(k);
                if !h.is_finite() || h < sea.unwrap_or(0.) + 5. {
                    continue;
                }
                // Prefer natural benches. Rank nearby ground before the
                // outer belt so that the public centre grows as one body.
                let grade = [k - 1, k + 1, k - N as usize, k + N as usize]
                    .into_iter()
                    .map(|other| (survey.node(other) - h).abs())
                    .fold(0., f64::max);
                if grade > 10.8 {
                    continue;
                }
                let proximity = radius.min(1650.);
                let sway = ((x * 0.0124 + z * 0.003).cos() + (z * 0.0117 - x * 0.0022).sin()) * 38.;
                candidates.push((grade * 15. + proximity * 0.42 + edge * 0.23 + sway, k));
            }
        }
        candidates.sort_by(|a, b| a.0.total_cmp(&b.0));
        for (_, k) in candidates {
            let p = at(k);
            let spacing = 195. + (gap(p, origin) * 0.095).min(220.);
            if lots.iter().any(|q| gap(p, *q) < spacing) {
                continue;
            }
            lots.push(p);
            starts.push(k);
            if lots.len() >= originals + 100 {
                break;
            }
        }
    }
    search.spread(&mut survey, &mouths, &starts);
    // Discard unattached squares. The older parcel fallback can be
    // serviced by a second depot, but is never a seed for high-rise growth.
    for i in (originals..starts.len()).rev() {
        if !search.done[starts[i]] || search.next[starts[i]].is_none() {
            starts.remove(i);
            lots.remove(i);
        }
    }
    let mut flow = vec![0_u32; size];
    let mut incoming = vec![0_u32; size];
    let mut used = vec![];
    for &start in &starts {
        if !search.done[start] {
            let deck = survey.node(start);
            if !deck.is_finite() {
                continue;
            }
            search.seed(start, 0., deck, [0.; 2]);
            search.spread(&mut survey, &mouths, &starts);
        }
        incoming[start] = 2;
        let mut k = start;
        while let Some(next) = search.next[k] {
            if flow[k] == 0 {
                incoming[next] += 1;
                used.push(k);
            }
            flow[k] += 1;
            k = next;
        }
    }
    let next = &search.next;

    // Relax short staircase bends between fixed junctions, unless that would
    // move the road onto ground much further from its deck.
    let mut nodes = HashMap::new();
    let mut upstream = HashMap::new();
    let mut listed = vec![];
    for &k in &used {
        for k in [Some(k), next[k]].into_iter().flatten() {
            if nodes.insert(k, at(k)).is_none() {
                listed.push(k);
            }
        }
        upstream.insert(next[k], k);
    }
    // How far the land at each point is from its deck.
    let mut off = HashMap::new();
    for _ in 0..3 {
        for &k in &listed {
            let (Some(&u), Some(v)) = (upstream.get(&Some(k)), next[k]) else {
                continue;
            };
            if incoming[k] != 1 {
                continue;
            }
            let (p, a, b) = (nodes[&k], nodes[&u], nodes[&v]);
            let grade = (search.deck[u] - search.deck[v]).abs() / SPACING_M;
            let relax = 0.238 / (1. + 5. * grade);
            let moved = [0, 1].map(|i| p[i] + relax * (a[i] + b[i] - 2. * p[i]));
            let deck = search.deck[k];
            let away = (survey.roughly(moved, SPACING_M / 2.) - deck).abs();
            let before = *off
                .entry(k)
                .or_insert_with(|| (survey.roughly(p, SPACING_M / 2.) - deck).abs());
            let free = !survey.blocks.near[k]
                || (survey.blocks.clear(a, moved) && survey.blocks.clear(moved, b));
            if away <= before + 2. && free {
                nodes.insert(k, moved);
                off.insert(k, away);
            }
        }
    }

    let mut sections: Vec<Section> = vec![];
    let mut add = |a: Point, b: Point, half: f64| {
        if gap(a, b) > 0.1 {
            sections.push(Section {
                a,
                b,
                half,
                end_half: half,
                offset: 0.,
                deck: [0.; 2],
            });
        }
    };
    let quad = |a: Point, c: Point, b: Point, t: f64| {
        let s = 1. - t;
        [0, 1].map(|i| a[i] * s * s + c[i] * 2. * s * t + b[i] * t * t)
    };
    // Each gate keeps a straight final 32 m for oversized deliveries.
    let toe = |[x, z, u, v]: Gate| [x + 32. * u, z + 32. * v];
    let mut direct = vec![];
    for &k in &used {
        let j = next[k].expect("a used point leads on");
        let (a, b) = (nodes[&k], nodes[&j]);
        let half = half_width(flow[k]);
        let entry = if incoming[k] == 1 { mid(a, b) } else { a };
        if let Some(&gate) = mouths.get(&j) {
            // Ease the road into the gate.
            let merge = mid(at(j), toe(gate));
            let mut last = entry;
            for i in 1..8 {
                let p = quad(entry, at(j), merge, f64::from(i) / 8.);
                add(last, p, half);
                last = p;
            }
            add(last, merge, half);
            continue;
        }
        let Some(l) = next[j].filter(|_| incoming[j] == 1) else {
            add(entry, b, half);
            continue;
        };
        // Round the bend where one feeder leads into the next. At junctions
        // all branches meet at the same fixed survey point.
        let (start, end) = (mid(a, b), mid(b, nodes[&l]));
        let mut last = start;
        add(entry, start, half);
        for t in [0.25, 0.5, 0.75] {
            let p = quad(start, b, end, t);
            add(last, p, half);
            last = p;
        }
        add(last, end, half);
    }
    for (&p, &k) in lots.iter().zip(&starts) {
        if !nodes.contains_key(&k) && !mouths.contains_key(&k) {
            continue;
        }
        if mouths.contains_key(&k) {
            direct.push(k);
        }
        if next[k].is_none() && !mouths.contains_key(&k) {
            add(at(k), p, half_width(1));
        } else {
            add(p, at(k), half_width(1));
        }
    }
    let mut served = vec![];
    for k in order {
        let gate = mouths[&k];
        if !nodes.contains_key(&k) && !direct.contains(&k) {
            continue;
        }
        let merge = mid(at(k), toe(gate));
        if direct.contains(&k) {
            add(at(k), merge, 14.61);
        }
        add(merge, toe(gate), 14.61);
        add(toe(gate), [gate[0], gate[1]], 14.61);
        served.push([gate[0], gate[1]]);
    }
    // Trucks wait outside a gate that no road reaches.
    if matches!(theme, Theme::Alpine) && !blocked.is_empty() {
        for (&gate, depth) in gates.iter().zip(STANDS) {
            let [x, z, u, v] = gate;
            let stand = [x + u * depth, z + v * depth];
            if !served.contains(&[x, z]) && survey.blocks.clear(stand, [x, z]) {
                add(stand, toe(gate), 14.61);
                add(toe(gate), [x, z], 14.61);
            }
        }
    }
    // A piece must not start to climb before it has left level ground.
    let mut pieces = Vec::with_capacity(sections.len());
    for s in sections {
        let along = |t: f64| [0, 1].map(|i| s.a[i] + t * (s.b[i] - s.a[i]));
        let level = survey.level(s.a);
        // The last piece is the straight one into the gate.
        let last = gates.iter().any(|g| s.b == [g[0], g[1]]);
        let parts = if last || (1..=8).all(|i| survey.level(along(f64::from(i) / 8.)) == level) {
            1
        } else {
            (s.length() / 8.).ceil() as u32
        };
        let mut a = s.a;
        for i in 1..=parts {
            let b = if i == parts {
                s.b
            } else {
                along(f64::from(i) / f64::from(parts))
            };
            pieces.push(Section { a, b, ..s });
            a = b;
        }
    }
    finish(&mut pieces, &mut survey);
    pieces
}

/// The tightest limits that spread from the heights `from` along `links`, each
/// with the most it can rise: with `sign` 1 from above, with -1 from below. Also
/// the point that each limit came from.
fn spread(
    links: &[Vec<(usize, f64)>],
    from: Vec<f64>,
    sign: f64,
) -> (Vec<f64>, Vec<Option<usize>>) {
    let mut h: Vec<f64> = from.into_iter().map(|v| v * sign).collect();
    let mut back = vec![None; h.len()];
    let mut heap: BinaryHeap<_> = (0..h.len())
        .filter(|&i| h[i].is_finite())
        .map(|i| Reverse((Cost(h[i]), i)))
        .collect();
    while let Some(Reverse((Cost(v), i))) = heap.pop() {
        if v > h[i] {
            continue;
        }
        for &(j, rise) in &links[i] {
            if v + rise < h[j] {
                h[j] = v + rise;
                back[j] = Some(i);
                heap.push(Reverse((Cost(h[j]), j)));
            }
        }
    }
    (h.into_iter().map(|v| v * sign).collect(), back)
}

/// Half the width of a road that `parcels` share. One parcel has a gravel track
/// with room to pass, two or three a country road with two lanes, and only the
/// way that many share into a gate is a trunk road.
fn half_width(parcels: u32) -> f64 {
    4.6 + (f64::from(parcels).log2() * 2.1).min(8.4)
}

/// Chainage, widths and deck heights along the finished lines.
fn finish<F: FnMut(f64, f64, f64) -> f64>(sections: &mut [Section], survey: &mut Survey<F>) {
    let starts: HashMap<_, _> = sections
        .iter()
        .enumerate()
        .map(|(i, s)| (key(s.a), i))
        .collect();
    // From the ends of the roads outward, so that whatever a section leads to
    // comes before it.
    let mut order = vec![];
    let mut seen = vec![false; sections.len()];
    for i in 0..sections.len() {
        let mut way = vec![];
        let mut k = Some(i);
        while let Some(i) = k.filter(|&i| !std::mem::replace(&mut seen[i], true)) {
            way.push(i);
            k = starts.get(&key(sections[i].b)).copied();
        }
        order.extend(way.into_iter().rev());
    }
    for &i in &order {
        let onward = starts.get(&key(sections[i].b)).map(|&j| sections[j]);
        let s = &mut sections[i];
        let metres = s.length();
        s.offset = onward.map_or(0., |n| n.offset) - metres;
        // The verge and its markings fan out at most 1:19.
        s.end_half = onward.map_or(s.half, |n| n.half);
        let limit = metres / 19.;
        s.half = s.half.clamp(s.end_half - limit, s.end_half + limit);
    }

    let mut places = HashMap::new();
    let mut points = vec![];
    let ends: Vec<[usize; 2]> = sections
        .iter()
        .map(|s| {
            [s.a, s.b].map(|p| {
                *places.entry(key(p)).or_insert_with(|| {
                    points.push(p);
                    points.len() - 1
                })
            })
        })
        .collect();
    // Every way from one point to another: along a road, and across to another
    // road so close by that both share a verge.
    let mut links = vec![vec![]; points.len()];
    let mut link = |a: usize, b: usize, grade: f64| {
        let rise = grade * gap(points[a], points[b]);
        links[a].push((b, rise));
        links[b].push((a, rise));
    };
    // Which way the roads run at each point.
    let mut runs = vec![vec![]; points.len()];
    for &[a, b] in &ends {
        let long = gap(points[a], points[b]);
        let way = [0, 1].map(|k| (points[b][k] - points[a][k]) / long);
        runs[a].push(way);
        runs[b].push(way);
    }
    let sharp: Vec<bool> = runs
        .iter()
        .map(|ways| {
            ways.iter().enumerate().any(|(n, u)| {
                let turn = |v: &Point| u[0] * v[0] + u[1] * v[1] < 0.8;
                ways[n + 1..].iter().any(turn)
            })
        })
        .collect();
    for &[a, b] in &ends {
        let grade = if sharp[a] || sharp[b] {
            BEND_GRADE
        } else {
            GRADE
        };
        link(a, b, grade);
    }
    let along = |i: usize, j: usize| {
        let [x, z] = [0, 1].map(|k| points[j][k] - points[i][k]);
        let long = gap(points[i], points[j]);
        runs[i]
            .iter()
            .any(|w: &Point| (x * w[0] + z * w[1]).abs() > 0.8 * long)
    };
    let mut cells = HashMap::<[i32; 2], Vec<usize>>::new();
    for (i, &p) in points.iter().enumerate() {
        let c = p.map(|v| (v / NEAR_M).floor() as i32);
        for x in c[0] - 1..=c[0] + 1 {
            for z in c[1] - 1..=c[1] + 1 {
                for &j in cells.get(&[x, z]).into_iter().flatten() {
                    if gap(p, points[j]) < NEAR_M {
                        let same = along(i, j) || along(j, i);
                        link(i, j, if same { GRADE } else { ACROSS });
                    }
                }
            }
        }
        cells.entry(c).or_default().push(i);
    }
    // Level ground is already built, so the deck must meet it exactly. The land
    // can rise steeply right beside it, so a road leaves it level.
    let wish: Vec<f64> = points
        .iter()
        .map(|&p| {
            let foot = survey.foot(p);
            survey.wish(foot)
        })
        .collect();
    let fixed: Vec<bool> = points.iter().map(|&p| survey.level(p)).collect();
    let pins = |other: f64| {
        let pin = |(&h, &f): (&f64, &bool)| if f { h } else { other };
        wish.iter().zip(&fixed).map(pin).collect::<Vec<_>>()
    };
    // Two parcels can be too close together for the height between them. The
    // shortest way from one to the other is then as steep as it must be. Each
    // round settles one way, and roads on steep land can need about a hundred.
    for _ in 0..1000 {
        let (above, back) = spread(&links, pins(f64::INFINITY), 1.);
        let Some(i) = (0..points.len()).find(|&i| fixed[i] && above[i] < wish[i] - 0.05) else {
            break;
        };
        let mut way = vec![i];
        while let Some(k) = back[way[way.len() - 1]] {
            way.push(k);
        }
        let from = wish[way[way.len() - 1]];
        let steeper = 1.001 * (wish[i] - from) / (above[i] - from).max(1e-3);
        for pair in way.windows(2) {
            for (a, b) in [(pair[0], pair[1]), (pair[1], pair[0])] {
                for (_, rise) in links[a].iter_mut().filter(|(j, _)| *j == b) {
                    *rise *= steeper;
                }
            }
        }
    }
    let above = spread(&links, pins(f64::INFINITY), 1.).0;
    let below = spread(&links, pins(f64::NEG_INFINITY), -1.).0;
    let level: Vec<f64> = (0..points.len())
        .map(|i| wish[i].min(above[i]).max(below[i]))
        .collect();
    // Halfway between the highest and the lowest road of that grade.
    let above = spread(&links, level.clone(), 1.).0;
    let below = spread(&links, level, -1.).0;
    let mut deck: Vec<f64> = above
        .iter()
        .zip(&below)
        .map(|(a, b)| 0.5 * (a + b))
        .collect();
    // The ground is a grid, which cuts the corner of a sharp dip or crest.
    // Moving such a point towards its neighbours makes both pieces flatter. At
    // level ground the point must stay, so its neighbours move towards it.
    let mut beside = vec![vec![]; points.len()];
    for &[a, b] in &ends {
        beside[a].push(b);
        beside[b].push(a);
    }
    for _ in 0..8 {
        for i in 0..points.len() {
            // At a junction every way through it counts.
            let ways = &beside[i];
            for (n, &a) in ways.iter().enumerate() {
                for &b in &ways[n + 1..] {
                    let [u, v] = [a, b].map(|j| 1. / gap(points[i], points[j]).max(1.));
                    let bend = (deck[a] - deck[i]) * u + (deck[b] - deck[i]) * v;
                    let step = (bend - bend.clamp(-KINK, KINK)) / (u + v);
                    if !fixed[i] {
                        deck[i] += step;
                        continue;
                    }
                    for j in [a, b].into_iter().filter(|&j| !fixed[j]) {
                        deck[j] -= step;
                    }
                }
            }
        }
    }
    for (s, e) in sections.iter_mut().zip(&ends) {
        s.deck = e.map(|i| deck[i]);
    }
}
