//! The smallest valleys, from the draw behind a farm down to a rill.
//!
//! Water leaves no gentle land smooth. It gathers from place to place, always
//! down the steepest way, and wherever enough of it has met it keeps a bed open.
//! So points lie scattered over the finished land, each one drains to the lowest
//! of its neighbours, and the beds follow from that: they branch, they run
//! downhill on the land as it is, and they join the larger valleys. Smaller
//! beds do the same on the flanks that the larger ones leave.
//!
//! A bed is as deep as the slope and the water that has met there make it. On
//! steep ground the gullies of the mountains take over.
use super::drain::{cells, key, place};
use super::{Grad, Land, V, add, dot, mix, mul, noise, ramp, recent::Recent, shown, tangent};
use std::sync::Arc;

type Cell = [i64; 3];

const LEVELS: usize = 3;
/// Distance between the widest of these valleys in metres, and how much closer
/// the next smaller ones lie.
const WIDE_M: f64 = 185.;
const RATIO: f64 = 2.1;
/// How far a bed holds the land beside it, against that distance.
const HOLD: f64 = 0.85;
/// Half width of the hollow around a bed, and of the bed that is cut into it.
const ROUND: f64 = 0.05;
const BED: f64 = 0.06;
/// Depth against width, slope and full water, and the slope at which a valley
/// of this kind is deepest.
const DEEP: f64 = 0.75;
const STEEP: f64 = 0.16;
/// Points that drain to a place before half of its full depth is reached.
const WATER: f64 = 3.;
/// Depth of the bed against the size of its valley.
const TRENCH: f64 = 0.013;
/// How wet the ground is around a bed of each size, and the mean over the land.
/// Samples too far apart for the beds see that mean, so no land turns greener
/// or drier with the distance.
const SEEPS: [f64; LEVELS] = [0.7, 0.45, 0.25];
const MEAN: f64 = 0.2;
/// Ways in which beds wander, as length and size in metres.
const WANDER: [[f64; 2]; 2] = [[240., 46.], [71., 13.]];
const NODES: usize = 7 << 11;
const BLOCKS: usize = 7 << 7;

#[derive(Clone, Copy, Debug)]
struct Node {
    at: V,
    high: f64,
}
#[derive(Clone, Copy, Debug)]
struct Way {
    to: Cell,
    slope: f64,
}
/// A straight piece of a bed, with its depth at both ends.
#[derive(Clone, Copy, Debug)]
struct Bed {
    from: V,
    along: V,
    inverse: f64,
    deep: [f64; 2],
    /// The same for the bed that running water cuts into the hollow.
    cut: [f64; 2],
}
#[derive(Debug, Default)]
pub(super) struct Network {
    nodes: Recent<[u64; 2], Option<Node>, NODES>,
    ways: Recent<[u64; 2], Option<Way>, NODES>,
    deep: Recent<[u64; 2], [f64; 2], NODES>,
    blocks: Recent<[u64; 2], Arc<[Bed]>, BLOCKS>,
    last: [Option<(Cell, Arc<[Bed]>)>; LEVELS],
    /// What was worked out for the land without anything that people changed.
    pub(super) wild: Option<Box<super::Memo>>,
}

/// The land before these valleys, at a place and for samples so far apart.
pub(super) type Form<'a> = &'a mut dyn FnMut(V, f64) -> f64;

fn size(level: usize) -> f64 {
    let mut size = WIDE_M;
    for _ in 0..level {
        size /= RATIO;
    }
    size
}
/// Numbers of these levels, apart from those of the large valleys.
fn own(level: usize) -> usize {
    level + 16
}
/// How strongly a slope is cut.
fn cut(slope: f64) -> f64 {
    let k = slope / STEEP;
    slope / (1. + k * k)
}
/// How clearly thin hard beds show in the rock of a place, 0 to 1.
pub(super) fn bedded(land: &Land, at: V) -> f64 {
    let own = noise(land.seed ^ 0x51c5, mul(at, 1. / 17_000.)).v
        + 0.4 * noise(land.seed ^ 0x51c6, mul(at, 1. / 3100.)).v;
    // Soil has crept over them in many places.
    let bare = noise(land.seed ^ 0x51c7, mul(at, 1. / 260.)).v
        + 0.6 * noise(land.seed ^ 0x51c8, mul(at, 1. / 90.)).v;
    ramp(own, 0., 0.28) * ramp(bare, -0.35, 0.3)
}
fn wander(land: &Land, at: V) -> [Grad; 3] {
    std::array::from_fn(|a| {
        let mut out = Grad::default();
        for (i, [long, by]) in WANDER.into_iter().enumerate() {
            let q = noise(
                land.seed ^ mix(0x3b1d + 3 * i as u32 + a as u32),
                mul(at, 1. / long),
            );
            out.v += q.v * by;
            out.g = add(out.g, mul(q.g, by / long));
        }
        out
    })
}

fn node(land: &Land, net: &mut Network, form: Form, level: usize, c: Cell) -> Option<Node> {
    let key = key(level, c);
    if let Some(known) = net.nodes.get(&key) {
        return known;
    }
    let out = place(land, own(level), size(level), c).map(|(at, _)| {
        // Beds are laid out on land that is bent, so look where this one is.
        let bend = wander(land, at);
        let real: V = std::array::from_fn(|a| at[a] - bend[a].v);
        let mut high = form(real, 0.6 * size(level));
        if level > 0 {
            high += carve(land, net, form, real, level, 0.).0.v;
        }
        Node { at, high }
    });
    net.nodes.insert(key, out);
    out
}
/// Where water runs to from a point.
fn way(land: &Land, net: &mut Network, form: Form, level: usize, c: Cell) -> Option<Way> {
    let key = key(level, c);
    if let Some(known) = net.ways.get(&key) {
        return known;
    }
    let mut out = None;
    if let Some(here) = node(land, net, form, level, c) {
        let mut near = Vec::with_capacity(24);
        cells(land, size(level), c, 1, |o| near.push(o));
        for o in near {
            if let Some(there) = node(land, net, form, level, o).filter(|n| n.high < here.high) {
                let gap = add(there.at, mul(here.at, -1.));
                let slope = (here.high - there.high) / dot(gap, gap).sqrt().max(1.);
                if out.is_none_or(|w: Way| slope > w.slope) {
                    out = Some(Way { to: o, slope });
                }
            }
        }
    }
    net.ways.insert(key, out);
    out
}
/// Neighbours whose water comes here.
fn above(land: &Land, net: &mut Network, form: Form, level: usize, c: Cell) -> Vec<Cell> {
    let mut near = Vec::with_capacity(24);
    cells(land, size(level), c, 1, |o| near.push(o));
    near.retain(|o| way(land, net, form, level, *o).is_some_and(|w| w.to == c));
    near
}
/// How deep the bed is at a point. A hollow without a way out keeps none.
fn deep(land: &Land, net: &mut Network, form: Form, level: usize, c: Cell) -> [f64; 2] {
    let key = key(level, c);
    if let Some(known) = net.deep.get(&key) {
        return known;
    }
    let mut out = [0.; 2];
    if let Some((way, at)) =
        way(land, net, form, level, c).zip(node(land, net, form, level, c).map(|n| n.at))
    {
        let first = above(land, net, form, level, c);
        let mut water = first.len() as f64;
        for o in first {
            water += above(land, net, form, level, o).len() as f64;
        }
        // Weak rock is cut more than hard rock.
        let rock = noise(land.seed ^ 0x51c3, mul(at, 1. / 2900.)).v
            + 0.6 * noise(land.seed ^ 0x51c4, mul(at, 1. / 610.)).v;
        let weak = (1. + 1.1 * rock).clamp(0.25, 1.75);
        let (size, full) = (size(level), water * water);
        // Running water keeps its bed open also where the valley is nearly level.
        let runs = way.slope / (way.slope + 0.012);
        out = [
            DEEP * size * cut(way.slope) * weak * water / (water + WATER),
            TRENCH * size * runs * weak * full / (full + 2. * WATER * WATER),
        ];
    }
    net.deep.insert(key, out);
    out
}
/// All beds that reach into one cell.
fn block(land: &Land, net: &mut Network, form: Form, level: usize, c: Cell) -> Arc<[Bed]> {
    const REACH: i64 = 3;
    let key = key(level, c);
    if let Some(known) = net.blocks.get(&key) {
        return known;
    }
    let size = size(level);
    let mut near = Vec::with_capacity(160);
    cells(land, size, c, REACH, |o| near.push(o));
    let mid = c.map(|x| (x as f64 + 0.5) * size);
    let mut all = Vec::new();
    for o in near {
        let Some(way) = way(land, net, form, level, o) else {
            continue;
        };
        let (Some(from), Some(to)) = (
            node(land, net, form, level, o),
            node(land, net, form, level, way.to),
        ) else {
            continue;
        };
        let along = add(to.at, mul(from.at, -1.));
        let inverse = 1. / dot(along, along).max(1e-9);
        let gap = add(mid, mul(from.at, -1.));
        let part = (dot(gap, along) * inverse).clamp(0., 1.);
        let off = add(gap, mul(along, -part));
        let far = (HOLD + 0.87) * size;
        if dot(off, off) > far * far {
            continue;
        }
        let ends = [
            deep(land, net, form, level, o),
            deep(land, net, form, level, way.to),
        ];
        let (deep, cut) = ([ends[0][0], ends[1][0]], [ends[0][1], ends[1][1]]);
        if deep[0] + deep[1] + cut[0] + cut[1] > 0. {
            all.push(Bed {
                from: from.at,
                along,
                inverse,
                deep,
                cut,
            });
        }
    }
    let all: Arc<[Bed]> = all.into();
    net.blocks.insert(key, all.clone());
    all
}

/// What the first `levels` sizes of these valleys take from the land, and how
/// much wetter than the land around the ground is there.
pub(super) fn carve(
    land: &Land,
    net: &mut Network,
    form: Form,
    field: V,
    levels: usize,
    spacing: f64,
) -> (Grad, f64) {
    let (mut out, mut damp) = (Grad::default(), 0.);
    if shown(0.6 * WIDE_M, spacing) == 0. {
        return (out, damp);
    }
    let bend = wander(land, field);
    let bent: V = std::array::from_fn(|a| field[a] + bend[a].v);
    for level in 0..levels.min(LEVELS) {
        let size = size(level);
        let seen = shown(0.6 * size, spacing);
        if seen == 0. {
            break;
        }
        let c = bent.map(|x| (x / size).floor() as i64);
        let beds = match &net.last[level] {
            Some((at, beds)) if *at == c => beds.clone(),
            _ => {
                let beds = block(land, net, form, level, c);
                net.last[level] = Some((c, beds.clone()));
                beds
            }
        };
        let (hold, round, bed) = (HOLD * size, ROUND * size, BED * size);
        let fine = shown(2.5 * bed, spacing);
        // Fourth powers: the deepest bed counts, and no edge stands between two.
        let (mut sum, mut slope, mut wet) = (0., [0.; 3], 0.);
        for b in beds.iter() {
            let gap = add(bent, mul(b.from, -1.));
            let part = (dot(gap, b.along) * b.inverse).clamp(0., 1.);
            let off = add(gap, mul(b.along, -part));
            let far = dot(off, off);
            if far >= hold * hold {
                continue;
            }
            let soft = (far + round * round).sqrt();
            let full = (hold * hold + round * round).sqrt();
            let left = 1. - (soft - round) / (full - round);
            let near = (1. - far / (bed * bed)).max(0.) * fine;
            let (wide, thin) = (left * left, near * near);
            let share = part * part * (3. - 2. * part);
            let run = 6. * part * (1. - part) * b.inverse;
            let at = |ends: [f64; 2]| ends[0] + (ends[1] - ends[0]) * share;
            let (deep, cut) = (at(b.deep), at(b.cut));
            let v = deep * wide + cut * thin;
            // The ground stays wet beside a bed where enough water has met.
            let met = cut / (TRENCH * size);
            let w = wide * met / (met + 0.2);
            wet += w * w * w * w;
            // Change with the distance, over the distance.
            let turn =
                -2. * left / (soft * (full - round)) * deep - 4. * near * fine / (bed * bed) * cut;
            let run = run * ((b.deep[1] - b.deep[0]) * wide + (b.cut[1] - b.cut[0]) * thin);
            let g = add(mul(off, turn), mul(b.along, run));
            let cube = v * v * v;
            sum += cube * v;
            slope = add(slope, mul(g, cube));
        }
        damp += SEEPS[level] * seen * (wet.sqrt().sqrt().min(1.) - MEAN);
        if sum > 1e-12 {
            let all = sum.sqrt().sqrt();
            out.v -= all * seen;
            out.g = add(out.g, mul(slope, -seen / (all * all * all)));
        }
    }
    let flat = out.g;
    for (a, b) in bend.iter().enumerate() {
        out.g = add(out.g, mul(b.g, flat[a]));
    }
    out.g = tangent(mul(field, 1. / dot(field, field).sqrt()), out.g);
    (out, damp)
}
