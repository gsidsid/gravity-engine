//! Valleys that branch, and the mountains that are left between them.
//!
//! A crest drawn as a line rises and falls by no rule of its own, so a range
//! of such crests looks like a wall. Here the valleys come first. The largest
//! run down the broad land, smaller ones start part way up their flanks and
//! run into them, and so on. The ground stands as high above the nearest
//! valley as the flank is long. Ridges, spurs, summits and saddles are then
//! simply where the flanks of two or more valleys meet, each at its own height.
//!
//! A valley hangs on a point in one cell of a lattice that the ground passes
//! through. It looks only at larger valleys and only at a bounded piece of
//! land, so every place can be worked out alone and in any order.
use super::{Grad, Land, V, add, dot, hash, mix, mul, noise, ramp, recent::Recent, spread};
use std::sync::Arc;

type Cell = [i64; 3];

/// Sizes of valleys. The gullies continue below the smallest.
const LEVELS: usize = 4;
/// Distance between the largest valleys, per range length.
const SIZE: f64 = 0.5;
/// How much closer the next smaller valleys stand.
const RATIO: f64 = 2.1;
/// Where a valley starts to lose its hold on the land beside it, and where it
/// has none, in its own size.
const HOLD: [f64; 2] = [0.8, 2.0];
/// Higher than any land stands over a valley, as a share of the relief.
const ABOVE: f64 = 1.5;
/// Longest way from the head of a valley to the larger one, in its own size.
const LONG: f64 = 2.2;
/// How far downstream a valley turns before it joins, per distance.
const LEAN: f64 = 0.45;
/// Rise of a flank in one range length, as a share of the relief.
const RISE: f64 = 2.75;
/// Steepest mean flank of the highest ground.
const STEEP: f64 = 1.2;
/// Share of the steepness that is left in the lowest land.
const LOW: f64 = 0.06;
/// Mean height of flanks that smaller valleys have cut, against whole ones.
const CUT: f64 = 0.75;
/// Blocks, valleys and heads to remember, each twice: what was used lately, and
/// what was used before that. A map of the whole planet meets new ones at every
/// place, so nothing here may grow without end. All of it stays below 40 MB.
const BLOCKS: usize = 7 << 8;
const VALLEYS: usize = 7 << 12;
const HEADS: usize = 7 << 10;
/// Mean height of land over the floors of the largest valleys, by the rise of its
/// flanks over the size of such a valley.
const MEAN: f64 = 0.138;

/// The straight line of one valley.
#[derive(Clone, Copy, Debug)]
struct Valley {
    mouth: V,
    along: V,
    /// One over the squared length.
    inverse: f64,
    /// Height of the mouth, and how much higher the head lies.
    bed: f64,
    fall: f64,
    /// Half width of the flat floor, and of the curve that leads to the flank.
    floor: f64,
    foot: f64,
    /// More than this valley can lie below the land without it.
    depth: f64,
    size: f64,
}
/// How a place lies to one valley.
#[derive(Clone, Copy, Debug, Default)]
struct View {
    cost: f64,
    /// Without what follows from the change of steepness.
    slope: V,
    /// Distance that the flank climbs.
    climb: f64,
    /// Share of the way from mouth to head, and the distance to the line.
    part: f64,
    far: f64,
}
/// The share `t` of the way up a valley, held between its two ends, and how fast
/// that share changes. It stops softly: rock and scree follow the slope of the
/// land, and they would stand as walls where that slope turned at once.
fn along(t: f64) -> [f64; 2] {
    const SOFT: f64 = 0.08;
    let end = |x: f64| {
        let x = (x + SOFT).max(0.);
        [x * x / (4. * SOFT), x / (2. * SOFT)]
    };
    if t < SOFT {
        end(t)
    } else if t > 1. - SOFT {
        let [left, turn] = end(1. - t);
        [1. - left, turn]
    } else {
        [t, 1.]
    }
}
/// The bed rises ever faster towards the head.
fn bed(t: f64) -> [f64; 2] {
    [t * (0.45 + 0.55 * t), 0.45 + 1.1 * t]
}
impl Valley {
    /// Keep the first valley on ties. The bed rises towards the head, then
    /// the sides and the outer rim only add to its cost for positive slopes.
    /// Check those bounds before paying for the slope of a losing valley.
    // In WASM most calls reject the valley. Inline the bounds so those
    // paths don't have to return a full optional View through memory.
    #[cfg_attr(target_arch = "wasm32", inline(always))]
    fn view(&self, at: V, steep: f64, limit: f64) -> Option<View> {
        if self.bed >= limit && steep >= 0. {
            return None;
        }
        let from = add(at, mul(self.mouth, -1.));
        let [part, turn] = along(dot(from, self.along) * self.inverse);
        let off = add(from, mul(self.along, -part));
        let far = dot(off, off);
        if far >= HOLD[1] * HOLD[1] * self.size * self.size {
            return None;
        }
        let far = far.sqrt();
        let lost = ((far / self.size - HOLD[0]) * (1. / (HOLD[1] - HOLD[0]))).min(1.);
        let past = (far - self.floor).max(0.);
        let (climb, bends) = if past < self.foot {
            (0.5 * past * past / self.foot, past / self.foot)
        } else {
            (past - 0.5 * self.foot, 1.)
        };
        let mut across = steep * bends;
        let [share, run] = bed(part);
        let mut cost = self.bed + self.fall * share + steep * climb;
        if cost >= limit {
            return None;
        }
        if lost > 0. {
            let part = lost * lost * (3. - 2. * lost);
            // Its depth is measured at its head. Elsewhere the land may stand higher
            // over its line, so in the end the valley must rise above any land.
            let last = part * part * part;
            let last = last * last;
            cost += self.depth * part + ABOVE * last * part;
            if cost >= limit {
                return None;
            }
            let turn = 6. * lost * (1. - lost) / (self.size * (HOLD[1] - HOLD[0]));
            across += (self.depth + 7. * ABOVE * last) * turn;
        }
        let across = across / far.max(1e-6);
        // Near its ends the nearest point of the line lags behind the place.
        let climbs = (self.fall * run - across * dot(off, self.along)) * turn * self.inverse;
        let slope = add(mul(off, across), mul(self.along, climbs));
        Some(View {
            cost,
            slope,
            climb,
            part,
            far,
        })
    }
}

#[derive(Debug, Default)]
pub(super) struct Network {
    blocks: Recent<[u64; 2], Arc<[Valley]>, BLOCKS>,
    /// The block of the last place, by size. Samples come in rows.
    last: [Option<(Cell, Arc<[Valley]>)>; LEVELS],
    /// Heads of the largest valleys, and all valleys by size and cell.
    heads: Recent<Cell, Option<(V, f64)>, HEADS>,
    side: Recent<[u64; 2], Option<Valley>, VALLEYS>,
    views: Vec<View>,
    /// Distance in metres between the places that are asked for. Rivers, glaciers
    /// and dunes on the way there read the land at wider spacings of their own.
    pub(super) asked_m: f64,
}
/// Height as a share of the relief.
#[derive(Clone, Copy, Debug)]
pub(super) struct High {
    pub sharp: Grad,
    /// The same with crests rounded over a greater width.
    pub worn: Grad,
    /// Mean steepness of the flanks that meet here. On a crest the slope turns
    /// at once, but this does not.
    pub flank: f64,
}

/// What the broad land asks for at one place.
#[derive(Clone, Copy)]
struct Lie {
    /// Height of the valley floors.
    base: Grad,
    /// Rise of a flank in one metre, as a share of the relief.
    steep: Grad,
}

fn size(land: &Land, level: usize) -> f64 {
    let mut size = SIZE * land.range_m;
    for _ in 0..level {
        size /= RATIO;
    }
    size
}
/// Distance between the smallest valleys, in metres.
pub(super) fn least(land: &Land) -> f64 {
    size(land, LEVELS - 1)
}
fn key(level: usize, c: Cell) -> [u64; 2] {
    [
        ((c[0] as u64) << 32) | u64::from(c[1] as u32),
        ((c[2] as u64) << 32) | level as u64,
    ]
}
/// The place in a cell, or none if the ground does not pass through its middle.
fn place(land: &Land, level: usize, size: f64, c: Cell) -> Option<(V, V)> {
    let own = spread(hash(
        land.seed ^ mix(0x4d2c + level as u32),
        c[0],
        c[1],
        c[2],
    ));
    let at: V = std::array::from_fn(|a| (c[a] as f64 + 0.5 + 0.4 * own[a]) * size);
    let long = dot(at, at).sqrt();
    let off = long - land.radius_m;
    if off < -0.5 * size || off >= 0.5 * size {
        return None;
    }
    let luck = spread(hash(
        land.seed ^ mix(0x77e3 + level as u32),
        c[0],
        c[1],
        c[2],
    ));
    Some((mul(at, land.radius_m / long), luck))
}
/// Calls `each` for the cells near a cube that the ground may pass through.
fn cells(land: &Land, size: f64, c: Cell, by: i64, mut each: impl FnMut(Cell)) {
    let radius = land.radius_m / size;
    let (low, high) = ((radius - 1.2).max(0.), radius + 1.2);
    let (low, high) = (low * low, high * high);
    let middle = |x: i64| x as f64 + 0.5;
    for i in c[0] - by..=c[0] + by {
        for j in c[1] - by..=c[1] + by {
            let across = middle(i) * middle(i) + middle(j) * middle(j);
            for k in c[2] - by..=c[2] + by {
                let all = across + middle(k) * middle(k);
                if all > low && all < high {
                    each([i, j, k]);
                }
            }
        }
    }
}

fn swell(land: &Land, at: V) -> Grad {
    let sample = |salt: u32, k: f64, by: f64| {
        let m = k / land.range_m;
        let q = noise(land.seed ^ salt, mul(at, m));
        Grad {
            v: q.v * by,
            g: mul(q.g, m * by),
        }
    };
    sample(0x3c6e_f372, 0.41, 0.66)
        .plus(sample(0xbb67_ae85, 1.9, 0.27))
        .plus(sample(0x1f83_d9ab, 3.7, 0.08))
        .shift(0.42)
}
/// Rise of the steepest flanks in one metre, as a share of the relief.
fn most(land: &Land) -> f64 {
    (RISE / land.range_m).min(STEEP / land.relief_m) * (1. - 0.3 * land.shape.wear)
}
/// Width of the curve from a valley floor to its flanks, in the size of the
/// valley. Worn slopes ease out over a long way.
fn foot(land: &Land) -> f64 {
    0.075 + 0.17 * land.shape.wear
}
/// Height of the largest valleys, by the swell of the land.
fn base(swell: Grad) -> Grad {
    let up = swell.shift(-0.12).soft_floor(0.12);
    up.times(up.scale(0.10).shift(0.07))
}
fn lie(land: &Land, at: V) -> Lie {
    let swell = swell(land, at);
    let vary = |salt: u32, k: f64| {
        let m = k / land.range_m;
        let q = noise(land.seed ^ salt, mul(at, m));
        Grad {
            v: q.v,
            g: mul(q.g, m),
        }
    };
    // Hard rock stands steeper than weak rock.
    let rock = vary(0x2c91_07e5, 2.7)
        .scale(0.28)
        .plus(vary(0x6a09_e667, 9.1).scale(0.2))
        .shift(1.);
    Lie {
        base: base(swell),
        steep: swell
            .fade(0.0, 0.62)
            .scale(1. - LOW)
            .shift(LOW)
            .times(rock)
            .scale(most(land)),
    }
}

/// The highest that any place stands above the floors of the largest valleys.
fn cap(land: &Land, lie: &Lie) -> Grad {
    lie.base.plus(lie.steep.scale(1.2 * size(land, 0)))
}

/// The head of one of the largest valleys, with the height of its bed.
fn head(land: &Land, net: &mut Network, c: Cell) -> Option<(V, f64)> {
    if let Some(known) = net.heads.get(&c) {
        return known;
    }
    let out = place(land, 0, size(land, 0), c)
        .map(|(at, luck)| (at, base(swell(land, at)).v + 0.02 * (1. + luck[0])));
    net.heads.insert(c, out);
    out
}

fn valley(land: &Land, net: &mut Network, level: usize, c: Cell) -> Option<Valley> {
    let key = key(level, c);
    if let Some(known) = net.side.get(&key) {
        return known;
    }
    let out = if level == 0 {
        main(land, net, c)
    } else {
        branch(land, net, level, c)
    };
    net.side.insert(key, out);
    out
}
/// One of the largest valleys: down the steepest way to a neighbour.
fn main(land: &Land, net: &mut Network, c: Cell) -> Option<Valley> {
    let size = size(land, 0);
    let (at, high) = head(land, net, c)?;
    let mut near = Vec::new();
    cells(land, size, c, 1, |o| near.push(o));
    let mut best: Option<(f64, V, f64)> = None;
    for o in near {
        if let Some((to, low)) = head(land, net, o).filter(|h| h.1 < high) {
            let way = add(at, mul(to, -1.));
            let steep = (high - low) / dot(way, way).max(1.);
            if best.is_none_or(|b| steep > b.0) {
                best = Some((steep, to, low));
            }
        }
    }
    // The lowest point around keeps its water in a basin.
    let (_, mouth, low) = best.unwrap_or((0., add(at, [1., 0., 0.]), high));
    let along = add(at, mul(mouth, -1.));
    Some(Valley {
        mouth,
        along,
        inverse: 1. / dot(along, along).max(1e-9),
        bed: low,
        fall: high - low,
        floor: (0.018 + 0.05 * land.shape.wear) * size,
        foot: foot(land) * size,
        depth: 0.5,
        size,
    })
}
/// A smaller valley: from part way up a flank to the valley below it.
fn branch(land: &Land, net: &mut Network, level: usize, c: Cell) -> Option<Valley> {
    let size = size(land, level);
    let (at, luck) = place(land, level, size, c)?;
    let lie = lie(land, at);
    let (view, to) = lowest(land, net, level, at, &lie)?;
    if view.far < 0.4 * size + to.floor || view.far > LONG * size {
        return None;
    }
    let long = dot(to.along, to.along).sqrt();
    let part = (view.part - LEAN * view.far / long.max(1e-6)).max(0.);
    let mouth = add(to.mouth, mul(to.along, part));
    let low = to.bed + to.fall * bed(part)[0];
    let along = add(at, mul(mouth, -1.));
    // On gentle land small valleys are only shallow.
    let (rise, l) = (lie.steep.v * land.relief_m, level as f64);
    let deep = (0.5 + 0.3 * luck[0]) * ramp(rise, 0.1 * l, 0.2 + 0.23 * l);
    Some(Valley {
        mouth,
        along,
        inverse: 1. / dot(along, along).max(1e-9),
        bed: low,
        fall: (1. - deep) * (view.cost - low).max(0.),
        floor: 0.,
        foot: foot(land) * size,
        depth: 1.15 * (view.cost - low).max(0.),
        size,
    })
}
/// The valley below a place, of those larger than `level`.
fn lowest(
    land: &Land,
    net: &mut Network,
    level: usize,
    at: V,
    lie: &Lie,
) -> Option<(View, Valley)> {
    let mut best: Option<(View, Valley)> = None;
    for l in 0..level {
        for v in block(land, net, l, at) {
            if let Some(view) = v.view(at, lie.steep.v, best.map_or(f64::INFINITY, |b| b.0.cost)) {
                best = Some((view, *v));
            }
        }
    }
    best
}

/// Every valley of one size that shapes the land in the block around a place.
/// Working one out changes which blocks of larger valleys were the last.
fn block<'a>(land: &Land, net: &'a mut Network, level: usize, at: V) -> &'a [Valley] {
    let size = size(land, level);
    let c = at.map(|x| (x / size).floor() as i64);
    if net.last[level].as_ref().is_none_or(|l| l.0 != c) {
        let found = whole(land, net, level, size, c);
        net.last[level] = Some((c, found));
    }
    net.last[level].as_ref().map_or(&[], |l| &l.1)
}
/// The same for a block by its address.
fn whole(land: &Land, net: &mut Network, level: usize, size: f64, c: Cell) -> Arc<[Valley]> {
    // A head lies no farther from its block than this.
    const REACH: i64 = 5;
    let key = key(level, c);
    if let Some(known) = net.blocks.get(&key) {
        return known;
    }
    let mut near = Vec::new();
    cells(land, size, c, REACH, |o| near.push(o));
    let mid = c.map(|x| (x as f64 + 0.5) * size);
    let mut all = Vec::new();
    for o in near {
        if let Some(v) = valley(land, net, level, o) {
            let from = add(mid, mul(v.mouth, -1.));
            let part = (dot(from, v.along) * v.inverse).clamp(0., 1.);
            let off = add(from, mul(v.along, -part));
            // The corners of a block lie 0.87 sizes from its middle.
            if dot(off, off).sqrt() < (HOLD[1] + 0.87) * size {
                all.push(v);
            }
        }
    }
    let all: Arc<[Valley]> = all.into();
    net.blocks.insert(key, all.clone());
    all
}

/// The lowest of all views, rounded where others lie within `round` of it.
///
/// Water that fills all valleys to one level stands above their beds. The
/// level at which the squares of these depths add up to `round` squared, less
/// `round`, is the height. Its slope is a mean of the slopes that it joins, so
/// no crest is ever steeper than its flanks, however many valleys meet there.
/// The views come sorted.
fn join(views: &[View], round: f64, lie: &Lie) -> (Grad, f64) {
    let low = views[0].cost;
    let (mut count, mut sum, mut squares) = (0., 0., 0.);
    let mut level = f64::MAX;
    for v in views {
        let c = v.cost - low;
        if c >= level {
            break;
        }
        count += 1.;
        sum += c;
        squares += c * c;
        let mean = sum / count;
        let rest = (round * round - squares) / count + mean * mean;
        level = mean + rest.max(0.).sqrt();
    }
    let (mut total, mut slope, mut climb, mut flank) = (0., [0.; 3], 0., 0.);
    for v in views {
        let depth = level - (v.cost - low);
        if depth <= 0. {
            break;
        }
        total += depth;
        slope = add(slope, mul(v.slope, depth));
        climb += depth * v.climb;
        flank += depth * dot(v.slope, v.slope).sqrt();
    }
    let one = 1. / total;
    let out = Grad {
        v: low + level - round,
        g: mul(add(slope, mul(lie.steep.g, climb)), one),
    };
    (out, flank * one)
}

/// The land at a place on the sphere, in metres. Crests are rounded where two
/// flanks differ by less than `round` or `worn`, as shares of the relief.
/// Valleys that samples `spacing` metres apart cannot show are left out.
pub(super) fn high(
    land: &Land,
    net: &mut Network,
    at: V,
    [round, worn]: [f64; 2],
    spacing: f64,
) -> High {
    let mut lie = lie(land, at);
    // From far above even the largest valleys are smaller than a sample. Working
    // them out would cost most of all there, since no two samples share any.
    // What only reads the land coarsely on its own account gets it whole, or
    // dunes would move with the height of the eye.
    let seen = 1. - ramp(spacing.min(net.asked_m) / size(land, 0), 0.24, 0.36);
    let mean = Grad {
        v: lie.base.v + lie.steep.v * MEAN * size(land, 0),
        g: add(lie.base.g, mul(lie.steep.g, MEAN * size(land, 0))),
    };
    if seen == 0. {
        return High {
            sharp: mean,
            worn: mean,
            flank: 0.,
        };
    }
    let levels = (0..LEVELS)
        .take_while(|l| *l == 0 || size(land, *l) > spacing)
        .count();
    // Land without its smaller valleys would stand higher.
    for _ in levels..LEVELS {
        lie.steep = lie.steep.scale(CUT);
    }
    // The smallest first, so that every level ends with the block of this place.
    for level in (0..levels).rev() {
        block(land, net, level, at);
    }
    let mut views = std::mem::take(&mut net.views);
    views.clear();
    let cap = cap(land, &lie);
    let climb = 1.2 * size(land, 0);
    views.push(View {
        cost: cap.v,
        slope: lie.base.g,
        climb,
        ..View::default()
    });
    let mut low = cap.v;
    let wide = round.max(worn);
    for (_, block) in net.last[..levels].iter().flatten() {
        for v in block.iter() {
            if let Some(view) = v.view(at, lie.steep.v, low + wide) {
                low = low.min(view.cost);
                views.push(view);
            }
        }
    }
    views.retain(|v| v.cost < low + wide);
    views.sort_unstable_by(|a, b| a.cost.total_cmp(&b.cost));
    let (sharp, flank) = join(&views, round, &lie);
    let worn = if worn == round {
        sharp
    } else {
        join(&views, worn, &lie).0
    };
    net.views = views;
    if seen < 1. {
        let part = |q: Grad| mean.scale(1. - seen).plus(q.scale(seen));
        return High {
            sharp: part(sharp),
            worn: part(worn),
            flank: flank * seen,
        };
    }
    High { sharp, worn, flank }
}

#[cfg(test)]
mod tests {
    use super::super::Shape;
    use super::*;

    const SHAPE: Shape = Shape {
        wear: 0.15,
        erosion: 0.85,
        gully_m: 1200.,
        strata_m: 0.,
        ridged: true,
        impacts: None,
        scarps: None,
        glaciers: None,
        volcanoes: None,
        dunes: None,
        rivers: None,
        drained: false,
        shores: None,
    };
    fn land(radius_m: f64, seed: u32) -> Land<'static> {
        Land {
            globe: None,
            places: Box::leak(Box::default()),
            seed,
            range_m: 7100.,
            relief_m: 3100.,
            shape: SHAPE,
            radius_m,
            plain: &|_| 0.,
            dry: 0.,
            dry_at: &|_| 0.,
        }
    }
    fn spot(land: &Land, x: f64, y: f64) -> V {
        let at = [land.radius_m, x, y];
        mul(at, land.radius_m / dot(at, at).sqrt())
    }
    const ROUND: [f64; 2] = [0.02, 0.08];

    #[test]
    fn a_cost_limit_only_drops_losing_valleys() {
        let land = land(6_371_000., 90);
        let mut net = Network::default();
        let mut count = 0;
        for i in 0..40 {
            let at = spot(&land, f64::from(i * 719), f64::from(i * 1237));
            for v in block(&land, &mut net, 0, at) {
                for steep in [-0.01, 0., 0.7] {
                    let Some(full) = v.view(at, steep, f64::INFINITY) else {
                        continue;
                    };
                    count += 1;
                    assert!(v.view(at, steep, full.cost).is_none());
                    let kept = v.view(at, steep, full.cost.next_up()).unwrap();
                    assert_eq!((kept.cost, kept.slope), (full.cost, full.slope));
                }
            }
        }
        assert!(count > 100);
    }

    #[test]
    fn valleys_do_not_depend_on_who_asked_before() {
        for land in [land(6_371_000., 7), land(60_000., 40)] {
            let mut shared = Network::default();
            for i in 0..60_i32 {
                let at = spot(
                    &land,
                    f64::from(i * 7919 % 30_011),
                    f64::from(i * 733 % 9001),
                );
                let a = high(&land, &mut shared, at, ROUND, 0.);
                let b = high(&land, &mut Network::default(), at, ROUND, 0.);
                assert_eq!((a.sharp.v, a.sharp.g), (b.sharp.v, b.sharp.g));
                assert_eq!((a.worn.v, a.worn.g), (b.worn.v, b.worn.g));
            }
        }
    }

    #[test]
    fn land_from_far_above_keeps_its_height_and_costs_no_memory() {
        for land in [land(6_371_000., 7), land(60_000., 40)] {
            let mut net = Network::default();
            let mut wide = Network {
                asked_m: 1e4,
                ..Network::default()
            };
            let (mut near, mut far, mut rise) = (0., 0., 0.);
            for i in 0..4000_i32 {
                let at = spot(
                    &land,
                    f64::from(i * 7919 % 50_021),
                    f64::from(i * 733 % 49_999),
                );
                near += high(&land, &mut net, at, ROUND, 0.).sharp.v / 4000.;
                far += high(&land, &mut wide, at, ROUND, 1e4).sharp.v / 4000.;
                rise += lie(&land, at).steep.v * size(&land, 0) / 4000.;
            }
            println!("{near} {far} {rise} {}", MEAN + (near - far) / rise);
            assert!((near - far).abs() < 0.01, "{near} {far}");
        }
    }

    #[test]
    fn a_long_way_over_new_land_never_changes_it() {
        for land in [land(6_371_000., 7), land(60_000., 40)] {
            // Apart from this one, no sample shares a valley with another.
            let new = || Network {
                asked_m: 900.,
                ..Network::default()
            };
            let mut net = new();
            let see = |net: &mut Network, i: u32| {
                let q = f64::from(i) * 2.4;
                let z = 1. - (2. * f64::from(i) + 1.) / 3000.;
                let c = (1. - z * z).sqrt();
                let at = [c * q.cos(), c * q.sin(), z].map(|x| x * land.radius_m);
                high(&land, net, at, ROUND, 900.).sharp
            };
            for i in 0..3000 {
                let found = see(&mut net, i);
                if i % 100 == 0 {
                    assert_eq!(found.v.to_bits(), see(&mut new(), i).v.to_bits());
                }
                assert!(net.blocks.len() <= 2 * BLOCKS && net.side.len() <= 2 * VALLEYS);
                assert!(net.heads.len() <= 2 * HEADS);
            }
            // The walk was long enough to forget something.
            assert!(net.side.len() > VALLEYS || land.radius_m < 1e6);
        }
    }

    #[test]
    fn slopes_are_exact_and_the_ground_never_steps() {
        for land in [land(6_371_000., 7), land(60_000., 40)] {
            let mut net = Network::default();
            let mut before: Option<f64> = None;
            // Long lines cross the edges of blocks of every size.
            for i in 0..30_000 {
                let x = f64::from(i);
                let here = high(&land, &mut net, spot(&land, x, 0.4 * x), ROUND, 0.).sharp;
                let step = before.map_or(0., |b| (here.v - b).abs() * land.relief_m);
                assert!(step < 3.5, "{step} m at {i}");
                before = Some(here.v);
                if i % 50 == 0 {
                    let at = spot(&land, x, 0.4 * x);
                    let mut go = |by: f64| {
                        let to = add(at, [0., by, 0.]);
                        high(&land, &mut net, to, ROUND, 0.).sharp.v
                    };
                    let (up, down) = (go(0.01), go(-0.01));
                    let slope = (up - down) / 0.02 * land.relief_m;
                    let told = here.g[1] * land.relief_m;
                    assert!((slope - told).abs() < 0.01, "{slope} {told} at {i}");
                }
            }
        }
    }
}
