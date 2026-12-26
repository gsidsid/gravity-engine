//! Rivers, and how high the ground stands above them.
//!
//! Where water goes depends on land far away, but a place has to find its
//! river alone. So the network hangs on fixed points, one for each cell of a
//! lattice that the ground passes through. A point sends its water to the
//! steepest neighbour below it. From a hollow the water rises until it finds
//! lower ground, and that way out turns the streams along it. Every step looks
//! at a bounded piece of land and only at the addresses of its points, so the
//! network is the same whoever asks and in whatever order.
//!
//! The river line then bends smoothly through the points. Its bed falls all
//! the way, the valley blends into the land beside it with a continuous slope,
//! and width and depth follow from how much water the land upstream sends.
use super::{Grad, Land, Mixer, V, add, dot, hash, mul, noise, ramp, shown, spread, tangent};
use serde::{Deserialize, Serialize};
use std::cmp::Ordering;
use std::collections::{BinaryHeap, HashMap, HashSet};
use std::hash::BuildHasherDefault;

type Map<K, T> = HashMap<K, T, BuildHasherDefault<Mixer>>;
type Cell = [i64; 3];

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Rivers {
    /// Depth of liquid that runs off the land in a year, in metres.
    pub runoff_m: f64,
    /// Width of a river that carries one cubic metre in a second. About 4.8 m
    /// on Earth.
    pub width_m: f64,
}

/// Distance between the points of the network, per range length.
pub(super) const CELL: f64 = 0.045;
/// Places in a cell to choose the lowest from.
const TRIES: u32 = 2;
/// Longest step of the water, in cells.
const STEP: f64 = 2.;
/// Farthest that water in a hollow looks for lower ground, in cells.
const SEEK: f64 = 24.;
/// Farthest that a river shapes the ground beside its line, in cells.
const WIDE: f64 = 2.2;
/// Cells of land whose water makes the first stream, and a full one. Smaller
/// ones are left to the gullies.
const SPRING: [f64; 2] = [8., 60.];
/// Straight pieces for each bend.
const PARTS: usize = 4;
/// Points to remember before starting afresh.
const REMEMBER: usize = 1 << 18;
const YEAR_S: f64 = 31_557_600.;

type Id = u32;
const NONE: Id = Id::MAX;

/// One point of the network.
#[derive(Clone, Debug)]
struct Point {
    cell: Cell,
    at: V,
    /// Height of the land before any water, with the plain under it.
    high: f64,
    near: Option<Box<[Id]>>,
    /// The steepest way down, if anything near is lower.
    down: Option<Id>,
    /// Where its water goes, once every way out nearby is known.
    next: Option<Option<Id>>,
    /// Water, in cells of land upstream including its own, and the bed.
    flow: Option<(f64, f64)>,
}

/// The way out of the lowest hollow that uses a point, and the next point.
#[derive(Clone, Copy, Debug)]
struct Way {
    high: f64,
    from: Cell,
    next: Id,
}

/// One straight piece of a river, with values at its start and how much each
/// grows to the end.
#[derive(Clone, Copy, Debug)]
struct Piece {
    a: V,
    along: V,
    /// One over the squared length.
    inverse: f64,
    /// Height of the valley floor.
    bed: [f64; 2],
    /// Depth of that below the land.
    sunk: [f64; 2],
    /// Cells of land upstream.
    area: [f64; 2],
}
/// The values of a piece at one point of the line.
#[derive(Clone, Copy)]
struct Stop {
    at: V,
    bed: f64,
    sunk: f64,
    area: f64,
}
impl Stop {
    fn mean(self, o: Self, k: f64) -> Self {
        let m = |a: f64, b: f64| a + (b - a) * k;
        Self {
            at: add(self.at, mul(add(o.at, mul(self.at, -1.)), k)),
            bed: m(self.bed, o.bed),
            sunk: m(self.sunk, o.sunk),
            area: m(self.area, o.area),
        }
    }
    fn to(self, o: Self) -> Piece {
        let along = add(o.at, mul(self.at, -1.));
        Piece {
            a: self.at,
            along,
            inverse: 1. / dot(along, along).max(1e-9),
            bed: [self.bed, o.bed - self.bed],
            sunk: [self.sunk, o.sunk - self.sunk],
            area: [self.area, o.area - self.area],
        }
    }
}

/// The part of the network worked out so far. It only saves time.
#[derive(Debug, Default)]
pub struct Network {
    cells: Map<Cell, Id>,
    points: Vec<Point>,
    ways: Map<Id, Way>,
    /// Blocks whose hollows have all found their way out.
    sought: HashSet<Cell, BuildHasherDefault<Mixer>>,
    pieces: Map<Cell, Box<[Piece]>>,
}

/// What the rivers do at one place.
#[derive(Clone, Copy, Debug, Default)]
pub(super) struct Valley {
    /// How much of the ground here is the valley's own, 0 to 1.
    pub floor: Grad,
    /// Height of the valley floor, with the plain under it.
    pub bed: Grad,
    /// Depth of the channel in that floor.
    pub channel: Grad,
    /// Height of the water, and how much this place belongs to that river.
    pub water_m: f64,
    /// 1 in the channel, 0 out of it.
    pub wet: f64,
    pub near: f64,
}

/// Lowest first, and by address where two are equally high.
#[derive(PartialEq)]
struct Wet {
    level: f64,
    high: f64,
    cell: Cell,
    id: Id,
}
impl Eq for Wet {}
impl PartialOrd for Wet {
    fn partial_cmp(&self, o: &Self) -> Option<Ordering> {
        Some(self.cmp(o))
    }
}
impl Ord for Wet {
    fn cmp(&self, o: &Self) -> Ordering {
        o.level
            .total_cmp(&self.level)
            .then(o.high.total_cmp(&self.high))
            .then(o.cell.cmp(&self.cell))
    }
}
fn below(a: (f64, Cell), b: (f64, Cell)) -> bool {
    a.0.total_cmp(&b.0).then(a.1.cmp(&b.1)) == Ordering::Less
}

struct Search<'a, F: FnMut(V) -> f64> {
    land: &'a Land<'a>,
    net: &'a mut Network,
    size: f64,
    /// Width of a river from one cell of land.
    wide: f64,
    form: F,
}

impl<F: FnMut(V) -> f64> Search<'_, F> {
    fn key(&self, id: Id) -> (f64, Cell) {
        let p = &self.net.points[id as usize];
        (p.high, p.cell)
    }
    fn at(&self, id: Id) -> V {
        self.net.points[id as usize].at
    }
    /// The point in a cell. The sphere crosses few cells, and those hold one
    /// point for each square of ground as large as a side.
    fn point(&mut self, cell: Cell) -> Id {
        if let Some(id) = self.net.cells.get(&cell) {
            return *id;
        }
        let h = hash(self.land.seed ^ 0x71e2_55b1, cell[0], cell[1], cell[2]);
        let inside = |h: u32| -> V {
            let o = spread(h);
            std::array::from_fn(|a| (cell[a] as f64 + 0.5 + 0.35 * o[a]) * self.size)
        };
        let radius = self.land.radius_m;
        let first = inside(h);
        let off = dot(first, first).sqrt() - radius;
        let mut id = NONE;
        if off >= -0.5 * self.size && off < 0.5 * self.size {
            // Water runs along the low ground, so the lowest of a few places
            // in the cell stands for it.
            let mut best = (f64::MAX, first);
            for i in 0..TRIES {
                let place = inside(h.wrapping_add(i.wrapping_mul(0x9e37_79b9)));
                let at = mul(place, radius / dot(place, place).sqrt());
                let high = (self.form)(at);
                if high < best.0 {
                    best = (high, at);
                }
            }
            id = self.net.points.len() as Id;
            self.net.points.push(Point {
                cell,
                at: best.1,
                high: best.0,
                near: None,
                down: None,
                next: None,
                flow: None,
            });
            self.net.cells.insert(cell, id);
        }
        id
    }
    /// The points within one step, by address.
    fn near(&mut self, id: Id) -> Box<[Id]> {
        let p = &self.net.points[id as usize];
        if let Some(near) = &p.near {
            return near.clone();
        }
        let (cell, at) = (p.cell, p.at);
        let mut near = Vec::with_capacity(20);
        let n = mul(at, 1. / self.land.radius_m);
        for i in -2..=2 {
            for j in -2..=2 {
                for k in -2..=2 {
                    // A cell far above or below the ground holds no point.
                    let out = i as f64 * n[0] + j as f64 * n[1] + k as f64 * n[2];
                    if (i, j, k) == (0, 0, 0) || out.abs() > 2.3 {
                        continue;
                    }
                    let o = self.point([cell[0] + i, cell[1] + j, cell[2] + k]);
                    if o != NONE {
                        let d = add(self.at(o), mul(at, -1.));
                        if dot(d, d) <= STEP * STEP * self.size * self.size {
                            near.push(o);
                        }
                    }
                }
            }
        }
        let near: Box<[Id]> = near.into();
        let own = self.key(id);
        let mut best = (0., NONE);
        for &o in &near {
            let other = self.key(o);
            if below(other, own) {
                let d = add(self.at(o), mul(at, -1.));
                let steep = (own.0 - other.0) / dot(d, d).sqrt();
                if best.1 == NONE || steep > best.0 {
                    best = (steep, o);
                }
            }
        }
        let p = &mut self.net.points[id as usize];
        p.near = Some(near.clone());
        p.down = (best.1 != NONE).then_some(best.1);
        near
    }

    /// Let water rise in the hollow `from` until it finds lower ground.
    fn seek(&mut self, from: Id) {
        let own = self.key(from);
        let middle = self.at(from);
        let far = SEEK * self.size;
        let mut back: Map<Id, Id> = Map::default();
        let mut edge = BinaryHeap::new();
        back.insert(from, from);
        edge.push(Wet {
            level: own.0,
            high: own.0,
            cell: own.1,
            id: from,
        });
        while let Some(w) = edge.pop() {
            if below((w.high, w.cell), own) {
                let mut next = w.id;
                while next != from {
                    let id = back[&next];
                    let way = Way {
                        high: own.0,
                        from: own.1,
                        next,
                    };
                    let old = self.net.ways.entry(id).or_insert(way);
                    if below(own, (old.high, old.from)) {
                        *old = way;
                    }
                    next = id;
                }
                return;
            }
            for &o in &self.near(w.id) {
                let d = add(self.at(o), mul(middle, -1.));
                if back.contains_key(&o) || dot(d, d) > far * far {
                    continue;
                }
                back.insert(o, w.id);
                let (high, cell) = self.key(o);
                edge.push(Wet {
                    level: w.level.max(high),
                    high,
                    cell,
                    id: o,
                });
            }
        }
    }
    /// Every point whose cell lies in a cube of `side` cells.
    fn within(&mut self, block: Cell, side: i64) -> Vec<Id> {
        let mut out = Vec::new();
        for i in 0..side {
            for j in 0..side {
                // Skip along the rows that miss the ground.
                for k in 0..side {
                    let cell = [
                        block[0] * side + i,
                        block[1] * side + j,
                        block[2] * side + k,
                    ];
                    let c = cell.map(|x| (x as f64 + 0.5) * self.size);
                    if (dot(c, c).sqrt() - self.land.radius_m).abs() < 1.2 * self.size {
                        let id = self.point(cell);
                        if id != NONE {
                            out.push(id);
                        }
                    }
                }
            }
        }
        out
    }
    /// Where the water at a point goes.
    fn next(&mut self, id: Id) -> Option<Id> {
        const SIDE: i64 = 16;
        let point = &self.net.points[id as usize];
        if let Some(next) = point.next {
            return next;
        }
        let cell = point.cell;
        let reach = SEEK as i64 + 1;
        let low = cell.map(|x| (x - reach).div_euclid(SIDE));
        let high = cell.map(|x| (x + reach).div_euclid(SIDE));
        for i in low[0]..=high[0] {
            for j in low[1]..=high[1] {
                for k in low[2]..=high[2] {
                    let block = [i, j, k];
                    let c = block.map(|x| (x as f64 + 0.5) * SIDE as f64 * self.size);
                    let off = dot(c, c).sqrt() - self.land.radius_m;
                    if off.abs() > 0.9 * SIDE as f64 * self.size || !self.net.sought.insert(block) {
                        continue;
                    }
                    for p in self.within(block, SIDE) {
                        self.near(p);
                        let point = &self.net.points[p as usize];
                        if point.down.is_none() && point.high > 0. {
                            self.seek(p);
                        }
                    }
                }
            }
        }
        self.near(id);
        let point = &mut self.net.points[id as usize];
        let next = if point.high <= 0. {
            None
        } else {
            self.net.ways.get(&id).map(|w| w.next).or(point.down)
        };
        point.next = Some(next);
        next
    }
    /// The points that send their water here, by address.
    fn feeders(&mut self, id: Id) -> Vec<Id> {
        let mut out = self.near(id).into_vec();
        out.retain(|o| self.next(*o) == Some(id));
        out
    }
    /// Cells of land upstream of a point, and the height of its bed.
    fn flow(&mut self, id: Id) -> (f64, f64) {
        let mut stack = vec![(id, false)];
        while let Some((id, ready)) = stack.pop() {
            if self.net.points[id as usize].flow.is_some() {
                continue;
            }
            let feeders = self.feeders(id);
            if !ready {
                stack.push((id, true));
                stack.extend(feeders.iter().map(|f| (*f, false)));
                continue;
            }
            let (mut area, mut low) = (1., f64::MAX);
            for f in feeders {
                let (a, bed) = self.net.points[f as usize].flow.unwrap_or_default();
                area += a;
                low = low.min(bed);
            }
            // A river sinks its valley a little below the land.
            let strong = ramp(area, SPRING[0], SPRING[1]);
            let width = self.wide * area.sqrt();
            let dig = strong * (4. + 0.5 * width);
            let p = &mut self.net.points[id as usize];
            p.flow = Some((area, (p.high - dig).min(low)));
        }
        self.net.points[id as usize].flow.unwrap_or_default()
    }
    fn stop(&mut self, id: Id) -> Stop {
        let (area, bed) = self.flow(id);
        let p = &self.net.points[id as usize];
        Stop {
            at: p.at,
            bed,
            sunk: p.high - bed,
            area,
        }
    }
    /// The pieces that reach into a block of cells.
    fn pieces(&mut self, block: Cell) -> Box<[Piece]> {
        let middle = block.map(|x| (x as f64 + 0.5) * BLOCK as f64 * self.size);
        let round = (0.87 * BLOCK as f64 + WIDE) * self.size;
        // A bend ends halfway along the second step from its first point.
        let far = (round / self.size + 1.5 * STEP).ceil() as i64;
        let centre = middle.map(|x| (x / self.size).floor() as i64);
        let mut out = Vec::new();
        for i in -far..=far {
            for j in -far..=far {
                for k in -far..=far {
                    let cell = [centre[0] + i, centre[1] + j, centre[2] + k];
                    let c = cell.map(|x| (x as f64 + 0.5) * self.size);
                    let off = dot(c, c).sqrt() - self.land.radius_m;
                    if i * i + j * j + k * k > (far + 1) * (far + 1) || off.abs() > 1.2 * self.size
                    {
                        continue;
                    }
                    let id = self.point(cell);
                    if id == NONE || self.flow(id).0 < SPRING[0] {
                        continue;
                    }
                    let Some(next) = self.next(id) else { continue };
                    let (a, b) = (self.stop(id), self.stop(next));
                    let half = a.mean(b, 0.5);
                    let mut line = vec![half];
                    let first = |s: &mut Self, f: Id| s.flow(f).0 < SPRING[0];
                    if self.feeders(id).into_iter().all(|f| first(self, f)) {
                        // It rises from nothing, however much land feeds it.
                        let area = SPRING[0];
                        line.insert(0, Stop { area, ..a });
                    }
                    if let Some(last) = self.next(next) {
                        let end = b.mean(self.stop(last), 0.5);
                        for part in 1..=PARTS {
                            let k = part as f64 / PARTS as f64;
                            line.push(half.mean(b, k).mean(b.mean(end, k), k));
                        }
                    } else {
                        line.push(b);
                    }
                    for ends in line.windows(2) {
                        let piece = ends[0].to(ends[1]);
                        let from = add(middle, mul(piece.a, -1.));
                        let t = (dot(from, piece.along) * piece.inverse).clamp(0., 1.);
                        let d = add(from, mul(piece.along, -t));
                        if dot(d, d) <= round * round {
                            out.push(piece);
                        }
                    }
                }
            }
        }
        out.into()
    }
}

/// Cells along a side of a block of pieces.
const BLOCK: i64 = 2;

/// Square root of a value that is never negative, with its slope.
fn root(x: Grad) -> Grad {
    let r = (x.v + 1e-6).sqrt();
    Grad {
        v: r,
        g: mul(x.g, 0.5 / r),
    }
}
fn over(a: Grad, b: Grad) -> Grad {
    let k = 1. / b.v;
    Grad {
        v: a.v * k,
        g: mul(add(a.g, mul(b.g, -a.v * k)), k),
    }
}
/// 1 up to a distance `from` and 0 beyond `to`.
fn within(d: Grad, from: Grad, to: Grad) -> Grad {
    let t = over(
        d.plus(from.scale(-1.)),
        to.plus(from.scale(-1.)).shift(1e-6),
    );
    t.fade(0., 1.).scale(-1.).shift(1.)
}
/// The greatest of several shares, rounded, from their third and fourth
/// powers. It is zero where all of them are.
#[derive(Clone, Copy, Default)]
struct Most([Grad; 2]);
impl Most {
    fn take(&mut self, x: Grad) {
        let cube = x.times(x).times(x);
        self.0 = [self.0[0].plus(cube), self.0[1].plus(cube.times(x))];
    }
    fn get(self) -> Grad {
        if self.0[0].v > 1e-30 {
            over(self.0[1], self.0[0])
        } else {
            Grad::default()
        }
    }
}

impl Rivers {
    pub(super) fn validate(&self) -> bool {
        (1e-4..=100.).contains(&self.runoff_m) && (0.1..=100.).contains(&self.width_m)
    }

    /// Bends that the line takes between its points, and their slopes.
    fn bend(land: &Land, field: V) -> [Grad; 3] {
        let size = CELL * land.range_m;
        std::array::from_fn(|a| {
            let wave = |salt: u32, long: f64, high: f64| {
                let k = 1. / (long * size);
                let salt = salt.wrapping_mul(2 * a as u32 + 1);
                let q = noise(land.seed ^ salt, mul(field, k));
                Grad {
                    v: q.v * high * size,
                    g: mul(q.g, k * high * size),
                }
            };
            wave(0x2d51_a90b, 2.3, 0.24)
                .plus(wave(0x6a09_13c7, 0.8, 0.07))
                .plus(wave(0x3c4f_77d1, 0.33, 0.025))
        })
    }

    /// The river near a place. `form` gives the height of the land elsewhere,
    /// before rivers and as seen from one cell away, with the plain under it.
    pub(super) fn valley(
        &self,
        land: &Land,
        net: &mut Network,
        field: V,
        spacing: f64,
        mut form: impl FnMut(V) -> f64,
    ) -> Valley {
        let size = CELL * land.range_m;
        let seen = shown(2. * WIDE * size, spacing);
        if seen == 0. {
            return Valley::default();
        }
        if net.points.len() >= REMEMBER {
            *net = Network::default();
        }
        let bend = Self::bend(land, field);
        let place = add(field, bend.map(|b| b.v));
        let key = place.map(|x| (x / (BLOCK as f64 * size)).floor() as i64);
        if !net.pieces.contains_key(&key) {
            // A point stands where the bends carry it.
            let bent = |at: V| {
                let once = add(at, Self::bend(land, at).map(|b| -b.v));
                add(at, Self::bend(land, once).map(|b| -b.v))
            };
            let mut search = Search {
                land,
                net: &mut *net,
                size,
                wide: self.width_m * size * (self.runoff_m / YEAR_S).sqrt(),
                form: |at| form(bent(at)),
            };
            let found = search.pieces(key);
            net.pieces.insert(key, found);
        }
        let n = mul(field, 1. / dot(field, field).sqrt());
        let [mut floor, mut channel, mut near] = [Most::default(); 3];
        let [mut total, mut bed, mut deep] = [Grad::default(); 3];
        let wide = WIDE * size;
        // Hard and weak rock take turns along the walls.
        let ragged = {
            let part = |salt: u32, long: f64, high: f64| {
                let k = 1. / (long * size);
                let q = noise(land.seed ^ salt, mul(place, k));
                Grad {
                    v: q.v * high,
                    g: mul(q.g, k * high),
                }
            };
            part(0x1b87_3593, 1.1, 0.7)
                .plus(part(0x52dc_e729, 0.4, 0.5))
                .plus(part(0x38b3_4ae5, 0.15, 0.22))
                .shift(1.)
                .soft_floor(0.3)
        };
        for p in &net.pieces[&key] {
            let from = add(place, mul(p.a, -1.));
            let t = dot(from, p.along) * p.inverse;
            let part = t.clamp(0., 1.);
            let d = tangent(n, add(from, mul(p.along, -part)));
            let square = dot(d, d);
            if square >= wide * wide {
                continue;
            }
            let far = root(Grad {
                v: square,
                g: mul(d, 2.),
            });
            let slip = mul(p.along, p.inverse);
            // Level at both ends, so that no slope jumps between pieces.
            let eased = |v: [f64; 2]| Grad {
                v: v[0] + v[1] * part * part * (3. - 2. * part),
                g: mul(slip, v[1] * 6. * part * (1. - part)),
            };
            let area = eased(p.area);
            // Cubic metres in a second.
            let water = area.scale(size * size * self.runoff_m / YEAR_S);
            let width = root(water).scale(self.width_m);
            // Half the width of ground that the river has levelled, and the
            // foot of the slope beside it.
            let level = width.scale(2.5).shift(6.);
            let foot = level
                .scale(3.)
                .plus(eased(p.sunk).scale(3.))
                .shift(0.35 * size)
                .times(ragged)
                .plus(level);
            // Rounded towards the greatest reach.
            let foot = over(foot.scale(wide), foot.shift(wide));
            let strong = area.fade(SPRING[0], SPRING[1]);
            let any = within(far, level, Grad::shift(Grad::default(), wide));
            floor.take(within(far, level, foot).times(strong));
            near.take(any.times(strong));
            let half = width.scale(0.5);
            let shown = shown(2. * width.v, spacing);
            channel.take(
                within(far, half.scale(0.6), half.scale(1.3))
                    .times(strong)
                    .scale(shown),
            );
            // The nearest piece counts most by far.
            let close = Grad { v: 1., g: [0.; 3] };
            let close = over(close, over(far.times(far), level.times(level)).shift(1.));
            let w = any.times(any).times(close.times(close));
            total = total.plus(w);
            // Beyond its ends a piece runs on straight.
            let run = Grad {
                v: p.bed[0] + p.bed[1] * t,
                g: mul(slip, p.bed[1]),
            };
            bed = bed.plus(w.times(run));
            // About a metre for a river of 20 m, three for one of 100 m.
            deep = deep.plus(w.times(root(width.times(root(width))).scale(0.11)));
        }
        if total.v < 1e-30 {
            return Valley::default();
        }
        let bed = over(bed, total);
        let deep = over(deep, total);
        // All of this was found at the bent place.
        let back = |x: Grad| Grad {
            v: x.v,
            g: bend
                .iter()
                .enumerate()
                .fold(x.g, |g, (a, b)| add(g, mul(b.g, x.g[a]))),
        };
        Valley {
            floor: back(floor.get().scale(seen)),
            bed: back(bed),
            channel: back(channel.get().times(deep)),
            water_m: bed.v - 0.25 * deep.v,
            wet: channel.get().v,
            near: near.get().v * seen,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn stats() {
        for (relief_m, range_m, wear) in [
            (3100., 7100., 0.15),
            (1230., 5800., 0.8),
            (2050., 4700., 0.3),
        ] {
            let land = Land {
                seed: 7,
                range_m,
                relief_m,
                radius_m: 6.371e6,
                plain: &|_| 0.,
                shape: super::super::Shape {
                    wear,
                    erosion: 0.85,
                    gully_m: 2400.,
                    strata_m: 0.,
                    impacts: None,
                    scarps: None,
                    glaciers: None,
                    volcanoes: None,
                    dunes: None,
                    rivers: None,
                },
            };
            let mut net = Network::default();
            let t = std::time::Instant::now();
            let size = CELL * range_m;
            let mut s = Search {
                land: &land,
                net: &mut net,
                size,
                wide: 0.05,
                form: |at| {
                    let b = land.base(at);
                    80. + relief_m * land.form(&b, land.round()).v
                },
            };
            let mut ids = vec![];
            let n = (20_500. / size) as i64;
            for j in -n..=n {
                for k in -n..=n {
                    let at = [land.radius_m, j as f64 * size, k as f64 * size];
                    let c = (mul(at, land.radius_m / dot(at, at).sqrt() / size))
                        .map(|x| x.floor() as i64);
                    for i in -1..=1 {
                        let id = s.point([c[0] + i, c[1], c[2]]);
                        if id != NONE {
                            ids.push(id);
                        }
                    }
                }
            }
            println!(
                "{range_m}: {} points, one per {:.2}",
                ids.len(),
                (2 * n + 1).pow(2) as f64 / ids.len() as f64
            );
            let mut area = vec![];
            let mut ends = 0;
            let mut deep = vec![];
            let mut pits = 0;
            for id in &ids {
                let (a, b) = s.flow(*id);
                area.push(a);
                let h = s.key(*id).0;
                deep.push(h - b);
                ends += s.next(*id).is_none() as i32;
                pits += s.net.points[*id as usize].down.is_none() as i32;
            }
            println!(
                "  {:?}, known {}, pits {pits}, ends {ends}, way {}",
                t.elapsed(),
                s.net.points.len(),
                s.net.ways.len()
            );
            area.sort_by(f64::total_cmp);
            deep.sort_by(f64::total_cmp);
            for q in [500, 900, 990, 999, 1000] {
                let i = (area.len() - 1) * q / 1000;
                print!("  {q}: {:.0} cells {:.0} m;", area[i], deep[i]);
            }
            println!();
        }
    }
}
