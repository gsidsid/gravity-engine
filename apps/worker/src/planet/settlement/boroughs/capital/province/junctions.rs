//! Buy links to surveyed street mouths before leasing the frontages.
//! A link owns both faces and its complete swept width. The inner survey
//! is immutable, but its unused mouths are available to the province.

mod cable;
use super::super::{Grid, Land, Point, Rect, Town, axis_point};
use super::{Block, Theme};
use std::cmp::Reverse;
use std::collections::{BinaryHeap, HashMap};

const RANGE: f64 = 320.;
const ROAD: f64 = 9.8;
const GALLERY: f64 = 4.55;
const SHAFT: f64 = 2.92;
const LIFT_RISE: f64 = 280.;
// A taller shaft is tied to a retaining wall, never freestanding.
// The low vestibule stays close to its own street; compare liftPlan.
const CLIFF_RISE: f64 = 480.;
const CLIFF_SPAN: f64 = 52.;
const CLIFF_FOOT: f64 = 10.;

#[derive(Clone, Copy)]
struct Bench {
    r: Rect,
    level: f64,
    open: u8,
}

#[derive(Clone, Copy)]
struct Mouth {
    id: usize,
    p: Point,
    normal: Point,
}
impl Mouth {
    fn at(id: usize, plots: &[Bench]) -> Self {
        let r = plots[id / 4].r;
        let side = id % 4;
        let normal = match side {
            0 => [r.c, -r.s],
            1 => [-r.c, r.s],
            2 => [r.s, r.c],
            _ => [-r.s, -r.c],
        };
        Self {
            id,
            p: axis_point(r, side),
            normal,
        }
    }
}

// Highways must remain open chains: a circuit without a lift or bus
// terminus cannot be served by the current vehicle dispatch system.
struct Network {
    root: Vec<usize>,
    size: Vec<usize>,
    stopped: Vec<bool>,
}
impl Network {
    fn new(n: usize) -> Self {
        Self {
            root: (0..n).collect(),
            size: vec![1; n],
            stopped: vec![false; n],
        }
    }
    fn component(&mut self, mut i: usize) -> usize {
        while self.root[i] != i {
            self.root[i] = self.root[self.root[i]];
            i = self.root[i];
        }
        i
    }
    fn connect(&mut self, i: usize, j: usize, blocked: bool) {
        let (mut a, mut b) = (self.component(i), self.component(j));
        if self.size[a] < self.size[b] {
            std::mem::swap(&mut a, &mut b)
        }
        if a != b {
            self.root[b] = a;
            self.size[a] += self.size[b];
        }
        self.stopped[a] = blocked || self.stopped[a] || self.stopped[b];
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Mode {
    Highway,
    Passage,
    Rack,
    Lift,
}
#[derive(Clone, Copy)]
struct OptionSpan {
    a: usize,
    b: usize,
    score: f64,
    mode: Mode,
    transfer: bool,
}

// Match the diagonal split in urban/viaducts/gussets.ts. In each half
// of a splayed gallery a transverse wall can steal width from the aisle.
// Preserve 3.2 m clear between the handrails, measured at right angles
// to the side walls. The shorter run normal to a threshold
// sets the steepest grade, even when the centreline looks almost level.
fn gallery_run(a: Point, b: Point, x: f64, z: f64) -> Option<f64> {
    // 4.5 m stock half-width stretched to the 4.55 m street reveal.
    // Deduct the window recess, rail setback and rail radius first.
    const AISLE: f64 = 3.2 / (2. * (4.5 - 0.76 - 0.104 - 0.049) * GALLERY / 4.5);
    let dx = GALLERY * (a[1] + b[1]);
    let dz = -GALLERY * (a[0] + b[0]);
    let (ax, az, bx, bz) = (x + dx, z + dz, x - dx, z - dz);
    let front = ax * a[0] + az * a[1];
    let back = -(bx * b[0] + bz * b[1]);
    let corners = (x * a[0] + z * a[1]).min(-x * b[0] - z * b[1])
        - GALLERY * (a[0] * b[1] - a[1] * b[0]).abs();
    let clear = front.min(back);
    (corners > 0.38
        && front * front >= AISLE * AISLE * (ax * ax + az * az)
        && back * back >= AISLE * AISLE * (bx * bx + bz * bz))
        .then_some(clear)
}

fn candidate(a: Mouth, b: Mouth, plots: &[Bench], allow_road: bool) -> Option<OptionSpan> {
    let x = b.p[0] - a.p[0];
    let z = b.p[1] - a.p[1];
    let d = x * x + z * z;
    if !(16. ..=RANGE * RANGE).contains(&d) {
        return None;
    }
    let run = d.sqrt();
    let front = x * a.normal[0] + z * a.normal[1];
    let back = -x * b.normal[0] - z * b.normal[1];
    let cos = front.min(back) / run;
    if cos < 0.5 {
        return None;
    }
    let rise = (plots[a.id / 4].level - plots[b.id / 4].level).abs();
    let cliff = rise > LIFT_RISE;
    if cliff && (rise > CLIFF_RISE || run > CLIFF_SPAN) || !cliff && d + rise * rise > RANGE * RANGE
    {
        return None;
    }
    let sin = (1. - cos * cos).max(0.).sqrt();
    // A skew joint has a shorter inside edge. Both outside corners of
    // the receiving deck must clear the sending sill's plane (and vice
    // versa), or one triangle folds over when the two halves are fit.
    let turn = (a.normal[0] * b.normal[1] - a.normal[1] * b.normal[0]).abs();
    // Use the same steering, pitch and cross-slope limits as the lane
    // planner. An unsafe bend can carry a gallery instead of a highway.
    let mode = if allow_road
        && a.id % 4 < 2
        && b.id % 4 < 2
        && (7.5..=280.).contains(&run)
        && front.min(back) - ROAD * turn > 0.38
        && cos > 0.8631
        && rise < run * 0.12
        && sin * rise < run * 0.0439
    {
        Mode::Highway
    } else {
        let clear = gallery_run(a.normal, b.normal, x, z)?.min(run);
        if rise < clear * 0.24 {
            Mode::Passage
        } else if rise <= clear * 0.73 {
            Mode::Rack
        } else {
            // Horizontal approaches on both levels, each independently
            // split between its square shaft and the oblique street.
            // Keep at least one working guide frame above the 3.88 m
            // lower vestibule and below the 840 mm upper sill.
            if rise < 8. || !(10. ..=148.).contains(&run) {
                return None;
            }
            let (s, c) = (x / run, z / run);
            let low = if cliff {
                (run * 0.5).min(CLIFF_FOOT)
            } else {
                run * 0.5
            };
            let at = if plots[a.id / 4].level < plots[b.id / 4].level {
                low
            } else {
                run - low
            };
            let left = at - SHAFT;
            let right = run - at - SHAFT;
            gallery_run(a.normal, [-s, -c], s * left, c * left)?;
            gallery_run(b.normal, [s, c], -s * right, -c * right)?;
            Mode::Lift
        }
    };
    let cost = match mode {
        Mode::Highway | Mode::Passage => 0.,
        Mode::Rack => 17.,
        Mode::Lift => 73.,
    };
    Some(OptionSpan {
        a: a.id,
        b: b.id,
        score: run + rise * 0.7 + sin * 38. + cost,
        mode,
        transfer: cos < 0.78 || rise > 180.,
    })
}

// Every pre-existing upper parcel is registered at its exact centre.
// A host can carry its own abutment, including the 2 m inner setback.
// All other surveyed volumes keep their reservation, even at the ends.
fn clear(sky: &Grid, sweep: Rect, a: Rect, b: Rect) -> bool {
    let host = |r: Rect, q: Rect| {
        r.x == q.x
            && r.z == q.z
            && r.c == q.c
            && r.s == q.s
            && (r.u - q.u).abs() <= 2.001
            && (r.v - q.v).abs() <= 2.001
    };
    for cell in sweep.cells() {
        if let Some(indices) = sky.cells.get(&cell) {
            for &i in indices {
                let r = sky.records[i].0;
                if !host(r, a) && !host(r, b) && sweep.intersects(r) {
                    return false;
                }
            }
        }
    }
    true
}

// Delay the walk, its physical contact and the associated street leases
// until the entire component has an actual route into the old city.
// An abandoned bid must leave neither a floating span nor a collision.
struct Contract {
    streets: [usize; 2],
    walk: [f64; 8],
    deck: Rect,
}

// Buy from occupied street mouths outwards. A plateau which would be
// cheap in isolation still needs an uninterrupted series of commissioned
// links. Applying one price to the side streets of a district keeps the
// fringe in ribbons along the trunk, leaving the unserved valleys open.
fn commission(
    plots: &[Bench],
    contracts: &[Contract],
    blocks: &[Block],
    served: &[bool],
    theme: Theme,
) -> Vec<bool> {
    let prior = plots.len() - blocks.len();
    let area = |p: &Bench| 4. * p.r.u * p.r.v;
    let inner: f64 = plots[..prior].iter().map(area).sum();
    let viable: f64 = plots[prior..]
        .iter()
        .zip(&served[prior..])
        .filter_map(|(p, &ok)| ok.then(|| area(p)))
        .sum();
    // Limits are on the area of the actual purchased streets. Retain
    // part of the dry shelf at Ice for the broken coast and inlets.
    let budget = match theme {
        Theme::Alpine => 1515e6 - inner,
        Theme::Ice => (viable - 400e6_f64.min(viable * 0.33)).min(1850e6 - inner),
        _ => 1795e6 - inner,
    };
    let mut selected = vec![false; plots.len()];
    selected[..prior].fill(true);
    let mut neighbors = vec![Vec::new(); plots.len()];
    for edge in contracts {
        let [i, j] = edge.streets;
        neighbors[i].push(j);
        neighbors[j].push(i);
    }
    let mut offered = selected.clone();
    let mut next = BinaryHeap::new();
    let mut extend = |i: usize, queue: &mut BinaryHeap<Reverse<(i64, usize)>>| {
        for &j in &neighbors[i] {
            if offered[j] {
                continue;
            }
            offered[j] = true;
            let b = blocks[j - prior];
            let terrain = (b.fit.depth - 104.).max(0.) * 12.;
            let bank = f64::from(b.district.wrapping_mul(0x89d9_2c73) >> 16) / 65535.;
            let distance = b.reach * if b.front { 0.62 } else { 1. };
            let price = distance + terrain + 4600. * bank;
            queue.push(Reverse(((price * 10.).round() as i64, j)));
        }
    };
    for i in 0..prior {
        extend(i, &mut next);
    }
    let mut available = budget;
    while let Some(Reverse((_, i))) = next.pop() {
        let cost = area(&plots[i]);
        if cost > available {
            continue;
        }
        available -= cost;
        selected[i] = true;
        extend(i, &mut next);
    }
    selected
}

struct Junctions<'a> {
    plots: Vec<Bench>,
    routes: Network,
    roads: Network,
    reserved: Grid,
    contracts: Vec<Contract>,
    sky: &'a Grid,
    street: &'a Grid,
}

impl Junctions<'_> {
    fn reserve(&mut self, span: OptionSpan, mode: Mode, local: bool) {
        let (i, j) = (span.a / 4, span.b / 4);
        let (a, b) = (self.plots[i], self.plots[j]);
        let (sa, sb) = (1 << (span.a % 4), 1 << (span.b % 4));
        if a.open & sa == 0 || b.open & sb == 0 {
            return;
        }
        let drive = mode == Mode::Highway;
        if drive {
            let (f, t) = (self.roads.component(i), self.roads.component(j));
            if f == t || self.roads.stopped[f] || self.roads.stopped[t] {
                return;
            }
        } else if !local && self.routes.component(i) == self.routes.component(j) {
            return;
        }
        let p = Mouth::at(span.a, &self.plots);
        let q = Mouth::at(span.b, &self.plots);
        let ([x, z], [u, v]) = (p.p, q.p);
        let run = (u - x).hypot(v - z);
        let (s, c) = ((u - x) / run, (v - z) / run);
        let width = if drive { ROAD } else { GALLERY };
        let swing = |m: Mouth| (m.normal[0] * c - m.normal[1] * s).abs();
        let reach = width * swing(p).max(swing(q));
        let rect = Rect {
            x: (x + u) * 0.5,
            z: (z + v) * 0.5,
            u: width,
            v: run * 0.5 + reach,
            c,
            s,
        };
        let sweep = rect.expanded(0.32);
        if self.reserved.blocked(sweep)
            || self.street.blocked(sweep)
            || !clear(self.sky, sweep, a.r, b.r)
        {
            return;
        }
        self.plots[i].open &= !sa;
        self.plots[j].open &= !sb;
        self.routes.connect(i, j, false);
        if drive {
            self.roads.connect(i, j, false)
        }
        self.reserved.add(rect, 1.);
        let (y, h) = (a.level, b.level);
        let half = match mode {
            Mode::Highway => ROAD,
            Mode::Lift => GALLERY,
            _ => 4.5,
        };
        self.contracts.push(Contract {
            streets: [i, j],
            walk: [x, y, z, u, h, v, half, mode as u8 as f64],
            deck: rect,
        });
    }
}

fn key([x, z]: Point) -> (i32, i32) {
    ((20. * x).round() as i32, (20. * z).round() as i32)
}

pub(super) fn link(
    blocks: &mut Vec<Block>,
    town: &mut Town,
    sky: &Grid,
    street: &Grid,
    land: &mut Land,
    theme: Theme,
) -> Result<(), String> {
    let prior = town.capital.wards.len();
    let n = prior + blocks.len();
    let mut plots = Vec::with_capacity(n);
    let mut gates = HashMap::with_capacity(4 * prior);
    for (i, &[x, z, u, v, level, _, c, s, _, _, usage, _]) in town.capital.wards.iter().enumerate()
    {
        let r = Rect { x, z, u, v, c, s };
        let open = if (4. ..8.).contains(&usage) { 15 } else { 0 };
        plots.push(Bench { r, level, open });
        if open != 0 {
            for side in 0..4 {
                gates.insert(key(axis_point(r, side)), i * 4 + side);
            }
        }
    }
    let mut routes = Network::new(n);
    let mut roads = Network::new(n);
    for &[x, _, z, u, _, v, _, mode] in &town.capital.walks {
        let a = gates.get(&key([x, z])).copied();
        let b = gates.get(&key([u, v])).copied();
        for id in [a, b].into_iter().flatten() {
            plots[id / 4].open &= !(1 << (id % 4))
        }
        if let (Some(i), Some(j)) = (a, b) {
            routes.connect(i / 4, j / 4, false);
            if mode == 0. {
                let valid = candidate(Mouth::at(i, &plots), Mouth::at(j, &plots), &plots, true)
                    .is_some_and(|span| span.mode == Mode::Highway);
                roads.connect(i / 4, j / 4, !valid);
            }
        }
    }
    drop(gates);
    plots.extend(blocks.iter().map(|b| Bench {
        r: b.fit.lot,
        level: b.fit.level,
        open: 15,
    }));
    // The bins are queried in coordinate order. No hash iteration can
    // change which terminal wins a competing reservation.
    let mut bins: HashMap<(i32, i32), Vec<usize>> = HashMap::new();
    let mut choices = Vec::with_capacity(n);
    let mut transfers = Vec::new();
    let mut cliffs = Vec::new();
    for (i, p) in plots.iter().enumerate() {
        for side in 0..4 {
            if p.open & (1 << side) == 0 {
                continue;
            }
            let a = Mouth::at(4 * i + side, &plots);
            let x = (a.p[0] / RANGE).floor() as i32;
            let z = (a.p[1] / RANGE).floor() as i32;
            if i >= prior {
                for u in x - 1..=x + 1 {
                    for v in z - 1..=z + 1 {
                        let Some(bucket) = bins.get(&(u, v)) else {
                            continue;
                        };
                        for &id in bucket {
                            if id / 4 == i {
                                continue;
                            }
                            if let Some(span) = candidate(a, Mouth::at(id, &plots), &plots, true) {
                                let step = plots[id / 4].level - p.level;
                                if step.abs() > LIFT_RISE {
                                    // Both sides must have actual earthworks, and
                                    // the high wall must extend below the low cut.
                                    if id / 4 < prior {
                                        continue;
                                    }
                                    let high = if step > 0. { id / 4 } else { i };
                                    if blocks[high - prior].fit.depth >= step.abs() + 56. {
                                        cliffs.push(span);
                                    }
                                } else if span.transfer {
                                    transfers.push(span)
                                } else {
                                    choices.push(span)
                                }
                            }
                        }
                    }
                }
            }
            bins.entry((x, z)).or_default().push(a.id);
        }
    }
    drop(bins);
    let order = |a: &OptionSpan, b: &OptionSpan| {
        a.score
            .total_cmp(&b.score)
            .then(a.a.cmp(&b.a))
            .then(a.b.cmp(&b.b))
    };
    choices.sort_unstable_by(order);
    let mut links = Junctions {
        plots,
        routes,
        roads,
        reserved: Grid::default(),
        contracts: Vec::with_capacity(n),
        sky,
        street,
    };
    // Secure continuous road spines first. A blocked road can still
    // take a narrower pedestrian gallery once all road claims are in.
    for &span in &choices {
        if span.mode == Mode::Highway {
            links.reserve(span, span.mode, false)
        }
    }
    for &span in &choices {
        let mode = if span.mode == Mode::Highway {
            Mode::Passage
        } else {
            span.mode
        };
        links.reserve(span, mode, false);
    }
    // A deep shaft or splayed walk must join two different districts.
    // Once the street spines are in, buy missing connections to the core
    // first. Rank those by the population they serve, then by cost. For
    // regional pairs prefer a link between two substantial networks.
    let mut core = vec![false; n];
    for i in 0..prior {
        core[links.routes.component(i)] = true;
    }
    let open = |m: usize| links.plots[m / 4].open & (1 << (m % 4)) != 0;
    let mut gaps = Vec::new();
    for span in transfers {
        if !open(span.a) || !open(span.b) {
            continue;
        }
        let a = links.routes.component(span.a / 4);
        let b = links.routes.component(span.b / 4);
        if a == b {
            continue;
        }
        let sizes = &links.routes.size;
        let priority = match (core[a], core[b]) {
            (true, false) => n + sizes[b],
            (false, true) => n + sizes[a],
            _ => sizes[a].min(sizes[b]),
        };
        gaps.push((priority, span));
    }
    gaps.sort_unstable_by(|(p, a), (q, b)| q.cmp(p).then_with(|| order(a, b)));
    for (_, span) in gaps {
        links.reserve(span, span.mode, false);
    }
    drop(core);
    cable::connect(&mut links, prior, land)?;
    // Keep all previous through services. The tallest lifts only fill
    // missing connections between otherwise unreachable districts.
    //
    // Even at the most oblique sill, the downhill landing is within
    // hypot(10 + 2.92, 4.55) of its low street. With an 8 m contact
    // diagonal and quantisation the bench ceiling there stays below
    // the lower floor. On the high gallery the first 39 m is below
    // the 280 m step by the same shoulder rule; the last 13 m is
    // protected by the upper bench. This needs no new terrain cut.
    let mut served = vec![false; n];
    for i in 0..prior {
        served[links.routes.component(i)] = true;
    }
    let mut ranked = Vec::with_capacity(cliffs.len());
    for span in cliffs {
        let a = links.routes.component(span.a / 4);
        let b = links.routes.component(span.b / 4);
        if a == b || served[a] && served[b] {
            continue;
        }
        let sizes = &links.routes.size;
        let demand = if served[a] {
            sizes[b]
        } else if served[b] {
            sizes[a]
        } else {
            sizes[a].min(sizes[b])
        };
        ranked.push((demand, span));
    }
    ranked.sort_unstable_by(|(p, a), (q, b)| q.cmp(p).then_with(|| order(a, b)));
    for (_, span) in ranked {
        let a = links.routes.component(span.a / 4);
        let b = links.routes.component(span.b / 4);
        if a == b || served[a] && served[b] {
            continue;
        }
        links.reserve(span, span.mode, false);
        let root = links.routes.component(a);
        if root == links.routes.component(b) {
            served[root] = served[a] || served[b];
        }
    }
    // A short return passage is useful for access to the second street.
    // Do not commission a redundant lift bank or a long duplicate span.
    for &span in &choices {
        if span.score > 100. {
            break;
        }
        if span.mode != Mode::Lift {
            let mode = if span.mode == Mode::Highway {
                Mode::Passage
            } else {
                span.mode
            };
            links.reserve(span, mode, true);
        }
    }
    // Preserve purchase order: motorways rely on coherent adjacent
    // leases. The deployment index is local to this pass. No address or
    // obstruction is allocated before the connectivity decision.
    served.fill(false);
    for i in 0..prior {
        served[links.routes.component(i)] = true;
    }
    let eligible: Vec<_> = (0..n).map(|i| served[links.routes.component(i)]).collect();
    let selected = commission(&links.plots, &links.contracts, blocks, &eligible, theme);
    let mut id = prior;
    blocks.retain(|_| {
        let keep = selected[id];
        id += 1;
        keep
    });
    for entry in links.contracts {
        let [i, j] = entry.streets;
        if !selected[i] || !selected[j] {
            continue;
        }
        let [_, low, _, _, high, _, _, mode] = entry.walk;
        if mode == 4. {
            cable::contacts(town, entry.deck, entry.walk);
        } else {
            town.add(entry.deck, low.max(high) + if mode == 0. { 1.4 } else { 6.4 });
        }
        town.capital.walks.push(entry.walk);
    }
    Ok(())
}
