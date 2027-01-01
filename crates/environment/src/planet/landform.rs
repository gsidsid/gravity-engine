//! The shape of eroded land, as a function of place alone.
//!
//! Real mountains get their look from water: gullies run down the slope, join
//! into larger ones, and leave spurs and worn crests between them. A water
//! simulation needs a whole region at once. This field instead lays patches of
//! waves along the fall line, octave by octave. Each patch has one direction,
//! taken from the slope that the larger waves left at its centre, so a wave
//! never folds. Any tile of any planet can be sampled alone and in any order.
//!
//! Water is one process among several. Impacts, scarps and beds each add to the
//! same ground, and a world without one of them simply leaves it out.
//!
//! Only + - * /, square root and floor are used on numbers that reach a
//! height, so a server and a browser get the same bits.
/// Height above water beyond which it no longer matters, in metres.
pub(super) const HIGH_M: f64 = 60.;

mod coast;
mod coat;
mod drain;
mod dunes;
mod fault;
mod glacier;
mod hill;
mod hue;
mod impact;
mod nature;
mod plains;
mod recent;
mod river;
mod scarp;
mod shore;
mod unit;
mod vent;
mod volcano;
use super::{fire::Fire, globe::Globe, place::Places};
pub use coast::Lie;
pub use coat::{Lanes, Stain};
pub use dunes::{Dunes, Sand};
pub use fault::Faults;
pub use glacier::{Cold, Glaciers, Ice};
pub use hue::{Hues, brightness};
pub use impact::{Brine, History, Impacts, Lands};
pub use nature::Nature;
pub use plains::Plains;
pub use river::Rivers;
pub use scarp::Scarps;
use serde::{Deserialize, Serialize};
pub use shore::Shores;
use std::collections::HashMap;
use std::hash::{BuildHasherDefault, Hasher};
use unit::Bowl;
pub use unit::{Basins, Renewed};
pub use volcano::{Crust, Magma, Volcanoes};

type V = [f64; 3];

fn add(a: V, b: V) -> V {
    [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}
fn mul(a: V, k: f64) -> V {
    [a[0] * k, a[1] * k, a[2] * k]
}
fn dot(a: V, b: V) -> f64 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
fn cross(a: V, b: V) -> V {
    [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ]
}

/// A value with its gradient by position.
#[derive(Clone, Copy, Debug, Default)]
pub struct Grad {
    pub v: f64,
    pub g: V,
}
impl Grad {
    pub fn slope(self) -> f64 {
        dot(self.g, self.g).sqrt()
    }
    pub(in crate::planet) fn plus(self, o: Self) -> Self {
        Self {
            v: self.v + o.v,
            g: add(self.g, o.g),
        }
    }
    pub(in crate::planet) fn times(self, o: Self) -> Self {
        Self {
            v: self.v * o.v,
            g: add(mul(self.g, o.v), mul(o.g, self.v)),
        }
    }
    pub(in crate::planet) fn scale(self, k: f64) -> Self {
        Self {
            v: self.v * k,
            g: mul(self.g, k),
        }
    }
    fn shift(self, k: f64) -> Self {
        Self {
            v: self.v + k,
            g: self.g,
        }
    }
    /// One at zero, falling ever slower: half at `w`.
    fn blade(self, w: f64) -> Self {
        let k = w / (w + self.v);
        Self {
            v: k,
            g: mul(self.g, -k * k / w),
        }
    }
    /// |v| with its crease rounded over a width `e`, zero at zero.
    pub(in crate::planet) fn soft_abs(self, e: f64) -> Self {
        let r = (self.v * self.v + e * e).sqrt();
        Self {
            v: r - e,
            g: mul(self.g, self.v / r),
        }
    }
    /// max(v, 0) with a round foot of width `e`.
    fn soft_floor(self, e: f64) -> Self {
        let r = (self.v * self.v + e * e).sqrt();
        Self {
            v: 0.5 * (self.v + r),
            g: mul(self.g, 0.5 * (1. + self.v / r)),
        }
    }
    pub(in crate::planet) fn fade(self, low: f64, high: f64) -> Self {
        let w = 1. / (high - low);
        let t = ((self.v - low) * w).clamp(0., 1.);
        Self {
            v: t * t * (3. - 2. * t),
            g: mul(self.g, 6. * t * (1. - t) * w),
        }
    }
}

fn mix(mut x: u32) -> u32 {
    x = (x ^ (x >> 16)).wrapping_mul(0x7feb_352d);
    x = (x ^ (x >> 15)).wrapping_mul(0x846c_a68b);
    x ^ (x >> 16)
}
fn hash(seed: u32, i: i64, j: i64, k: i64) -> u32 {
    mix(seed
        ^ mix((i as u32).wrapping_mul(0x9e37_79b1)
            ^ mix((j as u32).wrapping_mul(0x85eb_ca6b) ^ (k as u32).wrapping_mul(0xc2b2_ae35))))
}
/// Three numbers in -1..1 from one hash.
fn spread(h: u32) -> V {
    // Eight corners per noise sample, three ten-bit components per corner.
    // Keep the original f64 rounding and build the 8 KiB table at compile time.
    static OFFSET: [f64; 1024] = {
        let mut out = [0.; 1024];
        let mut i = 0;
        while i < 1024 {
            out[i] = (i as f64) * (2. / 1023.) - 1.;
            i += 1;
        }
        out
    };
    [0, 10, 20].map(|i| OFFSET[((h >> i) & 1023) as usize])
}

#[test]
fn each_gradient_component_matches_the_original_rounding() {
    for i in 0..1024_u32 {
        let values = [i, 1023 - i, (i + 521) & 1023];
        let h = values[0] | (values[1] << 10) | (values[2] << 20) | (3 << 30);
        let want = values.map(|v| f64::from(v) * (2. / 1023.) - 1.);
        assert_eq!(spread(h).map(f64::to_bits), want.map(f64::to_bits));
    }
}

/// Three numbers in -1..1 for the `at`-th of some things.
pub(super) fn spread_of(seed: u32, at: u32) -> V {
    spread(mix(seed ^ mix(0x1f35 + at)))
}

/// Gradient noise with its exact derivative, about -1..1.
///
/// Add each corner in the same order for the height and for all three slopes.
/// The slope is the sum of the change of the dot product and the change of its
/// weight. Keep their products in order so a map and a contact sample agree.
pub fn noise(seed: u32, p: V) -> Grad {
    sample_noise::<true>(seed, p)
}
/// Fields of climate and colour need just the value. Keep the corner hash,
/// dot product and order of accumulation identical to the slope field.
pub(super) fn value(seed: u32, p: V) -> f64 {
    sample_noise::<false>(seed, p).v
}
#[inline(always)]
fn sample_noise<const DERIVATIVE: bool>(seed: u32, p: V) -> Grad {
    let f = p.map(f64::floor);
    let r = [p[0] - f[0], p[1] - f[1], p[2] - f[2]];
    // Each sampled field walks the same eight lattice gradients across
    // many vertices of a tile. Cache only those gradients. Fractions,
    // weights and derivatives are distinct for every vertex.
    // A row of samples usually stays in one cell of each field. Index by
    // field, compare the full cell, and convert to hash coordinates only
    // on a miss. The slot is never sufficient to identify the gradients.
    const SLOTS: usize = 1024;
    type GradientCell = Option<((u32, V), [[[V; 2]; 2]; 2])>;
    thread_local! {
        static CELLS: std::cell::RefCell<[GradientCell; SLOTS]> =
            const { std::cell::RefCell::new([None; SLOTS]) };
    }
    let key = (seed, f);
    let slot = mix(seed) as usize & (SLOTS - 1);
    CELLS.with_borrow_mut(|cells| {
        let entry = &mut cells[slot];
        if entry.as_ref().is_none_or(|(prior, _)| *prior != key) {
            let [i, j, k] = f.map(|v| v as i64 as u32);
            let corners = std::array::from_fn(|z| {
                let k = k.wrapping_add(z as u32).wrapping_mul(0xc2b2_ae35);
                std::array::from_fn(|y| {
                    let j = j.wrapping_add(y as u32).wrapping_mul(0x85eb_ca6b);
                    let edge = mix(j ^ k);
                    std::array::from_fn(|x| {
                        let i = i.wrapping_add(x as u32).wrapping_mul(0x9e37_79b1);
                        spread(mix(seed ^ mix(i ^ edge)))
                    })
                })
            });
            *entry = Some((key, corners));
        }
        interpolate_noise::<DERIVATIVE>(r, &entry.as_ref().unwrap().1)
    })
}

#[inline(always)]
fn interpolate_noise<const DERIVATIVE: bool>(r: V, corners: &[[[V; 2]; 2]; 2]) -> Grad {
    let u = r.map(|t| t * t * t * (t * (t * 6. - 15.) + 10.));
    let d = r.map(|t| 30. * t * t * (t * (t - 2.) + 1.));
    // Place, weight and its derivative on both sides of the cell.
    let side = |a: usize| [(r[a], 1. - u[a], -d[a]), (r[a] - 1., u[a], d[a])];
    let (wide, high, deep) = (side(0), side(1), side(2));
    let mut out = [0.; 4];
    for (plane, &(at_z, w_z, e_z)) in corners.iter().zip(&deep) {
        for (row, &(at_y, w_y, e_y)) in plane.iter().zip(&high) {
            for (&g, &(at_x, w_x, e_x)) in row.iter().zip(&wide) {
                let value = dot(g, [at_x, at_y, at_z]);
                let all = w_x * w_y * w_z;
                out[0] += value * all;
                if DERIVATIVE {
                    out[1] += g[0] * all + value * e_x * w_y * w_z;
                    out[2] += g[1] * all + value * w_x * e_y * w_z;
                    out[3] += g[2] * all + value * w_x * w_y * e_z;
                }
            }
        }
    }
    let [v, x, y, z] = out;
    Grad { v, g: [x, y, z] }.scale(1.35)
}

#[test]
fn scalar_noise_matches_the_value_with_derivatives() {
    for seed in [0, 2026, u32::MAX] {
        for i in 0..2048 {
            let unit = spread_of(seed, i);
            for p in [unit, mul(unit, 31521.7), unit.map(f64::floor)] {
                assert_eq!(value(seed, p).to_bits(), noise(seed, p).v.to_bits());
            }
        }
    }
}

#[test]
fn each_slope_matches_a_separate_product_rule_at_lattice_edges() {
    let seed = 2026;
    for i in 0..512 {
        let cell = mul(spread_of(seed, i), 10000.).map(f64::floor);
        for p in [
            cell,
            cell.map(f64::next_up),
            cell.map(f64::next_down),
            add(cell, [0.125, 0.5, 0.875]),
        ] {
            let base = p.map(f64::floor);
            let delta = add(p, mul(base, -1.));
            let slope: V = std::array::from_fn(|axis| {
                let mut sum = 0.;
                for corner in 0..8 {
                    let offset: V = std::array::from_fn(|a| f64::from((corner >> a) & 1));
                    let [x, y, z] = add(base, offset).map(|v| v as i64);
                    let g = spread(hash(seed, x, y, z));
                    let weight: V = std::array::from_fn(|a| {
                        let t = delta[a];
                        let u = t * t * t * (t * (t * 6. - 15.) + 10.);
                        if offset[a] == 0. { 1. - u } else { u }
                    });
                    let own = g[axis] * (weight[0] * weight[1] * weight[2]);
                    let t = delta[axis];
                    let d = 30. * t * t * (t * (t - 2.) + 1.);
                    let mut turn = weight;
                    turn[axis] = if offset[axis] == 0. { -d } else { d };
                    let v = dot(g, add(delta, mul(offset, -1.)));
                    sum += own + v * turn[0] * turn[1] * turn[2];
                }
                sum * 1.35
            });
            assert_eq!(noise(seed, p).g.map(f64::to_bits), slope.map(f64::to_bits));
        }
    }
}

/// Rock parted along its joints: flat facets that lean each its own way and
/// meet in narrow steps, about -1..1, with the exact derivative. `step` is the
/// share of a block that the change to the next one takes.
fn facets(seed: u32, p: V, step: f64) -> Grad {
    // The joints of one rock mass stand at an angle to the axes, and blocks
    // are taller than they are wide.
    let q = [
        0.80 * p[0] + 0.36 * p[1] - 0.48 * p[2],
        -0.60 * p[0] + 0.48 * p[1] - 0.64 * p[2],
        0.80 * p[1] + 0.60 * p[2],
    ];
    let f = q.map(f64::floor);
    let c = f.map(|x| x as i64);
    let r = [q[0] - f[0], q[1] - f[1], q[2] - f[2]];
    let k = 1. / step;
    let t = r.map(|r| ((r - 0.5) * k + 0.5).clamp(0., 1.));
    let u = t.map(|t| t * t * (3. - 2. * t));
    let d = t.map(|t| 6. * t * (1. - t) * k);
    let mut out = Grad::default();
    for corner in 0..8 {
        let o = [corner & 1, (corner >> 1) & 1, corner >> 2];
        let h = hash(
            seed,
            c[0] + o[0] as i64,
            c[1] + o[1] as i64,
            c[2] + o[2] as i64,
        );
        let g = spread(h);
        let own = spread(mix(h))[0];
        let at = [r[0] - o[0] as f64, r[1] - o[1] as f64, r[2] - o[2] as f64];
        let w: V = std::array::from_fn(|a| if o[a] == 1 { u[a] } else { 1. - u[a] });
        let e: V = std::array::from_fn(|a| if o[a] == 1 { d[a] } else { -d[a] });
        let value = 0.6 * own + 0.8 * dot(g, at);
        let all = w[0] * w[1] * w[2];
        out.v += value * all;
        out.g[0] += 0.8 * g[0] * all + value * e[0] * w[1] * w[2];
        out.g[1] += 0.8 * g[1] * all + value * w[0] * e[1] * w[2];
        out.g[2] += 0.8 * g[2] * all + value * w[0] * w[1] * e[2];
    }
    let g = out.g;
    out.g = [
        0.80 * g[0] - 0.60 * g[1],
        0.36 * g[0] + 0.48 * g[1] + 0.80 * g[2],
        -0.48 * g[0] - 0.64 * g[1] + 0.60 * g[2],
    ];
    out
}

/// Cosine and sine of a full turn `t`, close to the true ones, from
/// polynomials so that every machine gets the same bits.
fn turn(t: f64) -> [f64; 2] {
    let wave = |t: f64| {
        let x = t - (t + 0.5).floor();
        let y = 16. * x * (0.5 - x.abs());
        // One correction brings the parabola within 0.1% of the sine.
        0.5 * (0.225 * (y * 0.5 * y.abs() - y) + y) * 0.5 + 0.25 * y
    };
    [wave(t + 0.25), wave(t)]
}

/// What has worked on the land. Lengths are in metres, `wear` runs from 0 to
/// 1 and `erosion` from 0, where nothing flows, to 1.5.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Shape {
    /// 0 keeps narrow crests, 1 wears them round.
    pub wear: f64,
    /// Depth of the gullies against their width.
    pub erosion: f64,
    /// Distance between the largest gullies.
    pub gully_m: f64,
    /// Height of one bed of hard and soft rock. Zero has no steps.
    pub strata_m: f64,
    /// Whether side ridges branch off the main chains and crests stand sharp.
    /// No crater, cliff or dune then has an edge in its slope that others could
    /// turn into a step. Worlds stored before this existed keep their rounder
    /// ground, bit for bit. The ridged form is still being shaped, so no test
    /// records its heights yet.
    #[serde(default)]
    pub ridged: bool,
    #[serde(default)]
    pub impacts: Option<Impacts>,
    #[serde(default)]
    pub scarps: Option<Scarps>,
    #[serde(default)]
    pub glaciers: Option<Glaciers>,
    #[serde(default)]
    pub volcanoes: Option<Volcanoes>,
    #[serde(default)]
    pub dunes: Option<Dunes>,
    #[serde(default)]
    pub rivers: Option<Rivers>,
    /// No liquid fills the lowest land, so basins keep a floor of their own.
    #[serde(default)]
    pub drained: bool,
    /// Waves on a standing liquid have cut beaches into the land.
    #[serde(default)]
    pub shores: Option<Shores>,
}

impl Shape {
    pub(super) fn validate(&self, radius_m: f64) -> Result<(), String> {
        if !(0. ..=1.).contains(&self.wear)
            || !(0. ..=1.5).contains(&self.erosion)
            || !(50. ..=20_000.).contains(&self.gully_m)
            || !(self.strata_m == 0. || (5. ..=1000.).contains(&self.strata_m))
            || self.impacts.is_some_and(|i| !i.validate(radius_m))
            || self.scarps.is_some_and(|s| !s.validate())
            || self.glaciers.is_some_and(|g| !g.validate())
            || self.volcanoes.is_some_and(|v| !v.validate(radius_m))
            || self.dunes.is_some_and(|d| !d.validate(radius_m))
            || self.rivers.is_some_and(|r| !r.validate())
            || self.shores.is_some_and(|s| !s.validate())
        {
            return Err("invalid landform shape".into());
        }
        Ok(())
    }
}

#[derive(Clone, Copy, Debug)]
pub struct Ground {
    /// Height above the plain, in metres, with its slope.
    pub height: Grad,
    /// 1 on the crest of a spur, -1 in the bed of a gully.
    pub crest: f64,
    /// Share of the range's full height, 0 to 1.
    pub uplift: f64,
    /// Depth of ice in metres, part of the height.
    pub ice: f64,
    /// Share of loose rubble that ice has dropped, 0 to 1.
    pub till: f64,
    /// Share of the ground under blown sand, 0 to 1.
    pub sand: f64,
    /// Height of dunes and of what lava and ash laid on a plain, in metres, part
    /// of the height.
    pub piled: f64,
    /// How much this is the face of a scarp, 0 to 1.
    pub face: f64,
    /// Share of the ground under fallen rock, 0 to 1.
    pub loose: f64,
    /// What volcanoes left on top.
    pub crust: Crust,
    /// Colours of a world of craters.
    pub tint: Option<Tint>,
    /// Height above the nearest river, in metres, up to 60. Below zero is
    /// under its water.
    pub above_m: f64,
}

/// Crest lines per range length.
const FOLD: f64 = 0.93;
/// The same for the spurs between the main valleys.
const SPUR: f64 = 2.3;
/// And for the ribs of low hills, which are too small to carry a main crest.
const RIB: f64 = 5.3;
/// And for the summits and notches along the crests of high ground.
const TOOTH: f64 = 12.1;
/// Sizes of gullies, each half as wide as the one before.
const OCTAVES: usize = 6;
/// Reach of one patch of waves, in its own size, squared.
const REACH: f64 = 1.17;
/// Depth of the gullies between branching valleys, against those of folds.
const SMALL: f64 = 0.55;
/// Patches to remember before starting afresh.
const REMEMBER: usize = 1 << 16;
/// Patches that a memo may hold between single queries.
const LIGHT: usize = 1 << 14;

/// One patch of waves. Its direction and strength hold for all of it.
#[derive(Clone, Copy, Debug, Default)]
struct Swath {
    centre: V,
    along: V,
    strength: f64,
    /// How deeply the rock here is cut, 0.2 to 1.
    soft: f64,
    /// Which bank is steeper, -1 to 1.
    lean: f64,
}

/// Mixes a patch address. Speed matters here and secrecy does not.
#[derive(Default)]
pub struct Mixer(u64);
impl Hasher for Mixer {
    fn finish(&self) -> u64 {
        self.0 ^ (self.0 >> 29)
    }
    fn write(&mut self, bytes: &[u8]) {
        let (words, rest) = bytes.as_chunks::<8>();
        for b in rest {
            self.write_u64(u64::from(*b));
        }
        for w in words {
            self.write_u64(u64::from_le_bytes(*w));
        }
    }
    fn write_u64(&mut self, x: u64) {
        self.0 = (self.0.rotate_left(23) ^ x).wrapping_mul(0x9e37_79b9_7f4a_7c15);
    }
}

// Scalar keys let Wasm compare and hash coordinates directly. Arrays here
// otherwise pass through byte comparisons for millions of valley lookups.
type CellKey = (i64, i64, i64);
type LayerKey = (u64, u64);

fn layer_key(level: usize, [i, j, k]: [i64; 3]) -> LayerKey {
    (
        ((i as u64) << 32) | u64::from(j as u32),
        ((k as u64) << 32) | level as u64,
    )
}

/// Patches worked out so far. A memo only saves time: a fresh one gives the
/// same land.
#[derive(Debug, Default)]
pub struct Memo {
    all: HashMap<LayerKey, Swath, BuildHasherDefault<Mixer>>,
    /// Nearby cells by octave. Allocate only the octaves reached.
    near: [Option<Box<[Around; 64]>>; OCTAVES],
    paths: glacier::Paths,
    rivers: river::Network,
    valleys: drain::Network,
    scars: impact::Scars,
    lines: fault::Lines,
    mounts: volcano::Neighbourhood,
}
impl Memo {
    /// Tells how far apart the places lie that a view asks for. Fields that no
    /// such view can show give way to their mean. The engine's own coarse looks at
    /// the land leave this at zero, or storms and dunes would follow the view.
    pub(super) fn seen_every(&mut self, metres: f64) {
        self.valleys.asked_m = metres;
    }
    pub(super) fn seen_m(&self) -> f64 {
        self.valleys.asked_m
    }
    /// Small enough to keep between queries. A planet keeps a few of them.
    pub(super) fn is_light(&self) -> bool {
        self.all.len() <= LIGHT
            && self.paths.is_light()
            && self.rivers.is_light()
            && self.scars.is_light()
            && self.lines.is_light()
    }
}
/// A step between cells retains the shared faces of the two neighbourhoods.
/// The three neighbours on each axis occupy distinct slots modulo four.
#[derive(Clone, Copy, Debug, Default)]
struct Around {
    cell: CellKey,
    state: Survey,
    swath: Swath,
}
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
enum Survey {
    #[default]
    Empty,
    Located,
    Known,
}
impl Around {
    fn slot([x, y, z]: [i64; 3]) -> usize {
        let index = |n: i64| n as usize & 3;
        index(x) + 4 * (index(y) + 4 * index(z))
    }
}

/// The land of one planet.
#[derive(Clone, Copy)]
pub struct Land<'a> {
    pub seed: u32,
    pub range_m: f64,
    pub relief_m: f64,
    pub shape: Shape,
    /// Fixed for the planet. A patch must not depend on the place that asked
    /// for it first, not even in its last bit.
    pub radius_m: f64,
    /// Belts of mountains and plains, for a land with more than one kind.
    pub globe: Option<Globe>,
    /// Where people decided how high the mountains are.
    pub places: &'a Places,
    /// Height of the plain that the land stands on, for a place in metres.
    /// Rivers follow it to the sea.
    pub plain: &'a dyn Fn(V) -> f64,
    /// How dry the place is that is asked for, 0 to 1. See [`Land::planed`].
    pub dry: f64,
    /// The same at any place, as nature left it.
    pub dry_at: &'a dyn Fn(V) -> f64,
}

/// The large form at one place, before water.
struct Base {
    n: V,
    /// Regional uplift at this exact point, including authored places.
    gain: Option<Grad>,
    /// Share of the full height, and the same with crests worn wider.
    up: Grad,
    worn: Grad,
    /// The same share where mountains stand at their full height.
    full: f64,
    /// 1 on a crest between valleys and 0 on a flank.
    crest: f64,
    /// Steepness of the flanks around, which does not vanish on a crest.
    flank: f64,
    /// How much this is the face of a scarp.
    face: f64,
}
/// The folds that old and dry land is made of.
struct Folds {
    swell: Grad,
    line: Grad,
    /// Shorter chains that branch off the main ones.
    spur: Grad,
    /// The crest lines of low hills.
    rib: Grad,
    /// Summits and notches on the crests of high ground.
    tooth: Grad,
}
/// What the gullies down to some size have done at one place.
struct Cut {
    height: f64,
    slope: V,
    level: f64,
    calm: f64,
    crest: f64,
}

/// The land at one place before rivers.
struct Rough {
    base: Base,
    height: Grad,
    /// The same without lava.
    old: Grad,
    /// Its slope without craters or lava.
    lean: V,
    crest: f64,
    /// Depth of lava.
    lava: f64,
    crust: Crust,
    /// Ash and lava between the volcanoes.
    plains: Option<Plains>,
    tint: Option<Tint>,
    carved: Option<glacier::Carved>,
    /// How much dry air and time have worn it to a plain.
    worn: f64,
}

/// Ice at a pole.
#[derive(Default)]
struct Cap {
    by: Grad,
    ice: f64,
    /// 0 at the edge to 1 where it is thickest.
    full: f64,
    /// The floor of a trough, where dark layers lie open.
    floor: f64,
    /// Dust on the ice, and frost that has grown old.
    veil: f64,
    stale: f64,
    /// Dark sand that the wind took out of the ice.
    sand: f64,
}

/// What the ground of a world of craters looks like.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Tint {
    /// Dark lava plains to bright rays, grey to rust red, and sulfur, 0 to 1.
    pub pale: f64,
    pub iron: f64,
    pub sulfur: f64,
    /// See [`super::Soil::hue`].
    pub hue: Option<V>,
}

/// See [`Land::age`].
struct Aged {
    height: Grad,
    /// 1 at a rim and -1 on a floor.
    crest: f64,
    tint: Tint,
    /// Share under the ice of a pole.
    ice: f64,
}

fn tangent(n: V, g: V) -> V {
    add(g, mul(n, -dot(g, n)))
}
/// How much of a feature shows between samples `spacing` apart. One that is
/// too small for them is left out, so a coarse view shows its mean and not
/// chance hits.
fn shown(size: f64, spacing: f64) -> f64 {
    ((size - 2. * spacing) / (2. * spacing).max(1e-3)).clamp(0., 1.)
}
fn ramp(v: f64, low: f64, high: f64) -> f64 {
    Grad { v, g: [0.; 3] }.fade(low, high).v
}

/// Lengths of hummocks against the longest.
const HUMMOCKS: u32 = 8;
const HUMMOCK: [f64; 8] = [1., 0.47, 0.221, 0.104, 0.0488, 0.0229, 0.0108, 0.00507];

/// How much a crest stands out, and the width over which it does.
const KEEN: f64 = 0.235;
const BLADE: f64 = 0.15;
/// How far the land falls from the crest of a low hill to its hollows.
const RIBBED: f64 = 0.22;
/// Height of a ledge on broken rock, as a share of its width.
const LEDGE: f64 = 0.17;
/// Slope of the plains that worn land leaves, against that of the hills before.
const PLANED: f64 = 0.22;
/// Height of one hard and one soft bed on the slopes of worn land, in metres.
const LEDGES_M: f64 = 26.;
/// How large the same crests are on the highest ground, against low hills.
const HORNS: f64 = 1.2;

impl Land<'_> {
    /// The large form at a place. `worn` is the width over which its crests
    /// are worn for a second look.
    fn base(&self, memo: &mut Memo, field: V, worn: f64, spacing: f64) -> Base {
        let per = |k: f64| k / self.range_m;
        let sample = |salt: u32, wavelength: f64| {
            let k = per(wavelength);
            let mut q = noise(self.seed ^ salt, mul(field, k));
            q.g = mul(q.g, k);
            q
        };
        // Bend the chains, so that no crest follows the noise lattice, and
        // fray them, so that none runs smooth.
        let bend: [Grad; 3] = std::array::from_fn(|a| {
            let salt = 0x51ab_0d11_u32.wrapping_mul(2 * a as u32 + 1);
            sample(salt, 0.79)
                .scale(0.27)
                .plus(sample(salt ^ 0x1f83, 2.9).scale(0.06))
                .plus(sample(salt ^ 0x7c25, 7.7).scale(0.022))
        });
        let (lift, face) = match &self.shape.scarps {
            Some(s) => s.lift(self, field, self.shape.ridged),
            None => Default::default(),
        };
        let lift = lift.scale(1. / self.relief_m);
        let n = mul(field, 1. / dot(field, field).sqrt());
        let round = self.round();
        let wet = self.wet();
        let (mut up, mut wide, mut crest, mut flank) = Default::default();
        if wet < 1. {
            let folds = self.folds(field, &bend);
            up = self.form(&folds, round);
            wide = if worn > round {
                self.form(&folds, worn)
            } else {
                up
            };
            let off = |x: Grad| (x.v.abs() / 0.3).min(1.);
            crest = 1. - 1.5 * off(folds.line) - 0.5 * off(folds.spur);
        }
        if wet > 0. {
            let valleys = self.valleys(memo, field, &bend, worn, spacing);
            let join = |a: Grad, b: Grad| a.scale(1. - wet).plus(b.scale(wet));
            up = join(up, valleys.sharp);
            wide = join(wide, valleys.worn);
            crest += wet * (1. - crest);
            flank = wet * valleys.flank * self.relief_m;
        }
        let full = up.v;
        let gain = self.globe.map(|globe| {
            let gain = globe.gain(self.seed, self.radius_m, field);
            let gain = self.places.gain(field, self.radius_m, gain);
            up = up.times(gain);
            wide = wide.times(gain);
            flank *= gain.v;
            gain
        });
        Base {
            gain,
            n,
            full: full + lift.v,
            up: up.plus(lift),
            worn: wide.plus(lift),
            crest,
            flank,
            face,
        }
    }
    /// How far valleys make the mountains. Without water, folds do.
    fn wet(&self) -> f64 {
        if self.shape.ridged {
            ramp(self.shape.erosion, 0., 0.3)
        } else {
            0.
        }
    }
    /// Mountains between branching valleys, as a share of the full height.
    fn valleys(
        &self,
        memo: &mut Memo,
        field: V,
        bend: &[Grad; 3],
        worn: f64,
        spacing: f64,
    ) -> drain::High {
        let bent: V = std::array::from_fn(|a| field[a] + self.range_m * bend[a].v);
        let long = dot(bent, bent).sqrt();
        let k = self.radius_m / long;
        let width = |round: f64| 0.003 + 0.9 * round;
        let mut high = drain::high(
            self,
            &mut memo.valleys,
            mul(bent, k),
            [width(self.round()), width(worn.max(self.round()))],
            spacing,
        );
        let out = mul(bent, 1. / long);
        for q in [&mut high.sharp, &mut high.worn] {
            let flat = mul(tangent(out, q.g), k);
            q.g = flat;
            for (a, b) in bend.iter().enumerate() {
                q.g = add(q.g, mul(b.g, self.range_m * flat[a]));
            }
        }
        high
    }
    fn folds(&self, field: V, bend: &[Grad; 3]) -> Folds {
        let per = |k: f64| k / self.range_m;
        let bent = |k: f64, salt: u32| {
            let m = per(k);
            let q: V = std::array::from_fn(|a| field[a] * m + k * bend[a].v);
            let v = noise(self.seed ^ salt, q);
            let mut g = mul(v.g, m);
            for (a, b) in bend.iter().enumerate() {
                g = add(g, mul(b.g, k * v.g[a]));
            }
            Grad { v: v.v, g }
        };
        // Broad swells make the massifs. The crests are worn folds of the same
        // field, so ridges run along the high ground and rivers along the low.
        let side = |k: f64, salt: u32| {
            if self.shape.ridged {
                bent(k, salt)
            } else {
                Grad::default()
            }
        };
        Folds {
            line: bent(FOLD, 0xa54f_f53a),
            spur: side(SPUR, 0x2c91_07e5),
            rib: side(RIB, 0x6a09_e667),
            tooth: side(TOOTH, 0x510e_527f),
            swell: bent(0.41, 0x3c6e_f372)
                .scale(0.66)
                .plus(bent(1.9, 0xbb67_ae85).scale(0.27))
                .plus(bent(3.7, 0x1f83_d9ab).scale(0.11))
                .shift(0.42),
        }
    }
    fn round(&self) -> f64 {
        let wear = self.shape.wear;
        if self.shape.ridged {
            0.002 + 0.02 * wear * (1. + 1.8 * wear)
        } else {
            0.012 + 0.14 * wear * wear
        }
    }
    /// Share of the full height, with crests worn over a width `round`.
    fn form(&self, b: &Folds, round: f64) -> Grad {
        let chain = b.swell.plus(b.line.soft_abs(round).scale(-0.68));
        if !self.shape.ridged {
            let up = chain.soft_floor(0.16);
            return up.times(up.shift(1.0)).scale(0.5);
        }
        let chain = chain
            .plus(b.spur.soft_abs(round * SPUR / FOLD).scale(-0.34))
            .shift(0.05);
        // A hill lower than a mountain has crests of its own size. On high
        // ground the main crests and their spurs take over, and these break
        // them into summits and saddles.
        let high = chain.fade(0.3, 0.9).scale(1. - HORNS);
        let hill = chain.fade(0.07, 0.3).times(high.scale(-1.).shift(1.));
        let rib = b.rib.soft_abs(1.5 * round * RIB / FOLD);
        let tooth = b.tooth.soft_abs(3.5 * round * TOOTH / FOLD);
        let tall = chain.fade(0.2, 0.5);
        let up = chain
            .plus(tall.times(tooth.scale(-0.13).shift(0.015)))
            .plus(hill.times(rib.scale(-RIBBED).shift(0.15 * RIBBED)))
            .soft_floor(0.16);
        // Water and ice steepen a flank towards the top. Without them a summit
        // stays a dome, as on the Moon.
        let keen = KEEN * self.shape.erosion;
        let blade = b
            .line
            .soft_abs(round)
            .blade(BLADE)
            .plus(
                b.spur
                    .soft_abs(round * SPUR / FOLD)
                    .blade(BLADE * SPUR / FOLD)
                    .scale(0.5),
            )
            .scale(keen);
        let edge = rib.blade(BLADE * RIB / FOLD).scale(0.2 * keen);
        let up = up
            .plus(up.fade(0.15, 0.5).times(blade))
            .plus(hill.times(edge))
            .scale(1. / (1. + 1.2 * keen));
        // Squaring the low part keeps valleys wide and lets peaks stand up.
        up.times(up.shift(1.0)).scale(0.5)
    }
    fn wave(&self, octave: usize) -> f64 {
        self.shape.gully_m / f64::from(1_u32 << octave)
    }

    /// The patch of waves in one cell of an octave's lattice.
    fn swath(&self, memo: &mut Memo, octave: usize, cell: [i64; 3], centre: V) -> Swath {
        let key = layer_key(octave, cell);
        if let Some(s) = memo.all.get(&key) {
            return *s;
        }
        let wave = self.wave(octave);
        let n = mul(centre, 1. / dot(centre, centre).sqrt().max(1e-12));
        // A large gully cannot turn within a narrow crest, so it follows the
        // slope of a form that is worn to its own size.
        let worn = self.round().max(1.1 * FOLD * wave / self.range_m);
        let base = self.base(memo, mul(n, self.radius_m), worn, 0.25 * wave);
        let done = self.cut(memo, &base, octave, 0.);
        // Side gullies meet the main one at a sharp angle: they follow the
        // whole range more than the bank they cut.
        let g = add(
            tangent(n, mul(base.worn.g, self.relief_m)),
            mul(done.slope, 0.6),
        );
        let slope = dot(g, g).sqrt();
        // Sound rock is hardly cut and weak rock deeply, and the gullies stand
        // closer in some places than in others. One spacing and one depth
        // everywhere would print a pattern on the mountain.
        let vary = |salt: u32, reach: f64| {
            let salt = mix(salt + 16 * octave as u32);
            value(self.seed ^ salt, mul(centre, 1. / reach))
        };
        let steep = ramp(slope, 0., 0.2 + 0.2 * self.shape.wear) * done.calm;
        let s = if self.shape.ridged {
            let weak = 0.8 * vary(0x3f1a, 1.7) + 0.7 * vary(0x3f2b, 9.1);
            let close = 1. + 0.7 * vary(0x3f3c, 5.3) + 0.8 * vary(0x3f4d, 1.6);
            // Gullies wander, so that some meet and others part.
            let g = add(g, mul(cross(n, g), 0.7 * vary(0x3f6f, 2.1)));
            Swath {
                centre,
                along: mul(cross(n, g), close.clamp(0.45, 1.5) / slope.max(1e-9)),
                strength: steep,
                soft: 0.3 + 0.7 * ramp(weak, -0.6, 0.25),
                lean: (1.6 * vary(0x3f5e, 2.9)).clamp(-1., 1.),
            }
        } else {
            let weak = ramp(vary(0x3f1a, 3.7) + 0.6 * vary(0x3f2b, 9.1), -0.6, 0.25);
            let close = (1. + 0.8 * vary(0x3f3c, 5.3)).clamp(0.6, 1.6);
            Swath {
                centre,
                along: mul(cross(n, g), close / slope.max(1e-9)),
                strength: steep * (0.2 + 0.8 * weak),
                soft: 1.,
                lean: 0.,
            }
        };
        if memo.all.len() >= REMEMBER {
            memo.all.clear();
        }
        memo.all.insert(key, s);
        s
    }

    /// Ripples across the fall line: the wave, its slope, and its strength.
    /// Neighbouring patches agree on the direction but not on the phase, so a
    /// crest that runs down the slope ends, forks and joins others like a
    /// real spur.
    fn furrows(&self, memo: &mut Memo, octave: usize, field: V) -> (Grad, [f64; 2]) {
        let p = mul(field, 1. / self.wave(octave));
        let c = p.map(|x| x.floor() as i64);
        // swath recurses only into larger waves (smaller octave numbers).
        let mut slots = memo.near[octave]
            .take()
            .unwrap_or_else(|| Box::new([Around::default(); 64]));
        // The least squared distance along one axis to any centre in a cell
        // rules out most neighbours.
        let far: [[f64; 3]; 3] = std::array::from_fn(|a| {
            std::array::from_fn(|i| {
                let d = ((p[a] - (c[a] + i as i64 - 1) as f64 - 0.5).abs() - 0.42).max(0.);
                d * d
            })
        });
        let (mut re, mut im, mut total, mut strength, mut soft, mut lean) =
            (0., 0., 0., 0., 0., 0.);
        let mut turned = [0.; 3];
        let mut across = [0.; 3];
        for k in 0..3 {
            for j in 0..3 {
                for i in 0..3 {
                    if far[0][i] + far[1][j] + far[2][k] >= REACH {
                        continue;
                    }
                    let cell = [
                        c[0] + i as i64 - 1,
                        c[1] + j as i64 - 1,
                        c[2] + k as i64 - 1,
                    ];
                    // A cell can pass the extent test on an entire row
                    // without its actual wave reaching a single vertex.
                    // Remember the centre even when no survey was needed.
                    let around = &mut slots[Around::slot(cell)];
                    if around.state == Survey::Empty || around.cell != cell.into() {
                        let seed = self.seed ^ mix(0x9b05 + octave as u32);
                        let o = spread(hash(seed, cell[0], cell[1], cell[2]));
                        around.swath.centre =
                            std::array::from_fn(|a| cell[a] as f64 + 0.5 + 0.42 * o[a]);
                        around.cell = cell.into();
                        around.state = Survey::Located;
                    }
                    let centre = around.swath.centre;
                    let d = add(p, mul(centre, -1.));
                    let near = 1. - dot(d, d) * (1. / REACH);
                    if near <= 0. {
                        continue;
                    }
                    if around.state != Survey::Known {
                        around.swath = self.swath(memo, octave, cell, centre);
                        around.state = Survey::Known;
                    }
                    let s = &around.swath;
                    let w = near * near * near;
                    let [a, b] = turn(dot(d, s.along));
                    re += w * a;
                    im += w * b;
                    turned = add(turned, mul(s.along, -std::f64::consts::TAU * w * b));
                    across = add(across, mul(s.along, std::f64::consts::TAU * w * a));
                    lean += w * s.lean;
                    total += w;
                    strength += w * s.strength;
                    soft += w * s.soft;
                }
            }
        }
        memo.near[octave] = Some(slots);
        // Where patches cancel, stretch the wave back towards full height.
        // Rarely no patch reaches a place, and the wave fades out there.
        let length = (re * re + im * im).sqrt();
        let k = 1. / (0.35 * total + 0.65 * length).max(0.05);
        // Water undercuts one bank more than the other.
        let (a, b) = (re * k, im * k);
        let lean = 0.6 * lean / total.max(0.05);
        let bend = 1. - lean * b;
        let wave = Grad {
            v: a * bend,
            g: mul(
                add(mul(turned, bend), mul(across, -lean * a)),
                k / self.wave(octave),
            ),
        };
        (wave, [strength, soft].map(|x| x / total.max(0.05)))
    }

    /// Rills cut the slope that the larger gullies left. The largest ones
    /// start at the summits and break them into horns.
    fn cut(&self, memo: &mut Memo, base: &Base, octaves: usize, spacing: f64) -> Cut {
        let up = base.up;
        let ridged = self.shape.ridged;
        let field = mul(base.n, self.radius_m);
        // Where the ground is level there is no fall line. A summit then
        // counts as a crest and a valley floor as a bed.
        let mut out = Cut {
            height: 0.,
            slope: [0.; 3],
            level: ((base.full - 0.34) * 3.2).clamp(-1., 1.),
            calm: 1.,
            crest: 0.,
        };
        if ridged {
            // Only the crest line itself counts as a crest, or gullies would
            // leave a flat cap around it.
            out.level = out.level.min(base.crest);
        }
        // Falling rock cuts a raised edge even where nothing flows.
        let worn = self.shape.erosion.max(0.8 * base.face);
        let deep = 0.24 * worn * up.v.min(0.25) * 4.;
        let keen = 0.9 * (1. - self.shape.wear);
        let round = 0.004 + 0.05 * self.shape.wear;
        // Low hills show their gullies less from afar, so all but the smallest
        // are cut deeper there.
        let keener = 0.1 * (1. - ramp(up.v, 0.3, 0.7));
        let mut share = 1.;
        let (wet, least) = (self.wet(), drain::least(self));
        for octave in 0..octaves {
            let wave = self.wave(octave);
            // Water cuts no gullies narrower than about 32 m into a mountain.
            let wide = ((wave - 32.) * (1. / 32.)).clamp(0., 1.);
            // Valleys already hold what is larger than a gully.
            let small = 1. - wet * (1. - SMALL * ramp(least / wave, 0.6, 3.));
            let wide = wide * small;
            let cut = deep * wide * wave * share;
            // On a low hill the small gullies are as deep as on a mountain. Only
            // the large ones find too little height. This part lies on slopes
            // alone, so level ground keeps its height.
            let more = if ridged {
                let tall = ((up.v - 0.1) * self.relief_m / (0.65 * wave)).clamp(0., 1.);
                ((0.24 + keener * ramp(wave, 60., 200.)) * worn * tall * (2. - tall) - deep).max(0.)
                    * wide
                    * wave
                    * share
            } else {
                0.
            };
            let shown = shown(wave, spacing);
            if (cut + more) * shown == 0. {
                out.height -= 0.4 * cut;
                share *= 0.9;
                continue;
            }
            let (mut f, [steep, soft]) = self.furrows(memo, octave, field);
            let (mut cut, mut more) = (cut, more);
            if ridged {
                // Hard rock is cut less, but it stands no higher for that.
                cut *= soft;
                more *= soft * steep;
                // Two gullies side by side leave a sharp spur between them
                // until wear rounds it. The contact mesh cannot draw an edge
                // sharper than its cells.
                let round = round + 2500. / (wave * wave);
                let edge = (0.5 * (1. - f.v).max(0.) + round).sqrt();
                let sharp = 1. + 2. * round.sqrt() - 2. * edge;
                f.g = mul(f.g, 1. + keen * (0.5 / edge - 1.));
                f.v += keen * (sharp - f.v);
            }
            let v = out.level + (f.v - out.level) * steep;
            out.height += (v * shown - 0.4) * cut + (f.v - 0.4) * shown * more;
            let steepness = steep * cut * shown + more * shown;
            out.slope = add(out.slope, tangent(base.n, mul(f.g, steepness)));
            out.crest += v * share * shown * 0.5;
            // Small gullies die out on the crests and beds of the larger ones.
            out.level = v;
            let side = (1.7 * (1. - f.v * f.v)).clamp(0., 1.);
            out.calm = 1. - steep * (1. - side * (2. - side));
            share *= 0.9;
        }
        out
    }

    /// Hard beds stand as steps and soft beds as slopes. The layers dip, and
    /// no two are equally thick or hard.
    fn beds(&self, field: V, height: Grad, thick_m: f64, sharp: f64, share: f64) -> Grad {
        let salt = mix(0x510e_527f ^ thick_m as u32);
        let tilt = value(self.seed ^ salt, mul(field, 1. / 5200.));
        let y = height.v / thick_m + 0.65 * (180. / thick_m).max(0.6) * tilt;
        let bed = y.floor();
        let part = y - bed;
        let [thick, hard, _] = spread(hash(self.seed ^ 0x9b05_688c ^ salt, bed as i64, 0, 0));
        let foot = 0.5 + 0.22 * thick;
        let steep = sharp * (1. + 0.27 * hard);
        let t = ((part - foot) * steep + 0.5).clamp(0., 1.);
        let step = t * t * (3. - 2. * t) - part;
        let ends = (6. * part * (1. - part)).min(1.);
        let k = (0.55 + 0.35 * hard) * share * ends;
        Grad {
            v: height.v + k * step * thick_m,
            g: mul(height.g, 1. + k * (6. * t * (1. - t) * steep - 1.)),
        }
    }

    /// Land that water made, without rubble, beds or impacts.
    fn watered(&self, memo: &mut Memo, field: V, spacing: f64) -> (Grad, Cut, Base) {
        let base = self.base(memo, field, 0., spacing);
        let water = self.cut(memo, &base, OCTAVES, spacing);
        let mut height = base.up.scale(self.relief_m);
        height.v += water.height;
        height.g = add(tangent(base.n, height.g), water.slope);
        (height, water, base)
    }

    /// Old land under a dry sky, by the height and slope that water would give it,
    /// and by the share `up` of the full height that its valleys leave. Also tells
    /// how much is left of them, and how much the land is worn.
    ///
    /// Where the crust no longer rises, slopes wear back and leave a plain that
    /// leans gently. With little rain no valley cuts into that plain again. Only
    /// single hills of hard rock still stand on it. Mountains that still rise keep
    /// their shape.
    fn planed(&self, field: V, base: &Base, height: Grad, spacing: f64) -> (Grad, f64, f64) {
        let (Some(globe), Some(gain)) = (self.globe.filter(|_| self.dry > 0.), base.gain) else {
            return (height, 1., 0.);
        };
        let up = base.up;
        let gain = gain.v;
        let rises = ramp(gain, 0.2, 0.5) * globe.young(self.seed, self.radius_m, field);
        let old = self.dry * (1. - rises);
        if old == 0. {
            return (height, 1., 0.);
        }
        // The plain is equally gentle everywhere, however high the mountains were.
        let low = PLANED / (1. + 3. * gain);
        let smooth = up.scale(self.relief_m);
        let gullies = height.plus(smooth.scale(-1.));
        let hard = |at: V| globe.hard(self.seed, at);
        let hills = hill::hills(self.seed, self.radius_m, field, spacing, &hard);
        let plain = smooth.scale(low).plus(gullies.scale(0.4 * low));
        let worn = plain.plus(hills.scale(0.7 + 0.6 * gain.min(1.)));
        let left = 1. - old + old * low;
        (height.scale(1. - old).plus(worn.scale(old)), left, old)
    }

    /// Everything that shapes the land on a large scale, before rivers.
    fn rough(
        &self,
        memo: &mut Memo,
        field: V,
        plain: f64,
        spacing: f64,
        centre_fire: Option<Fire>,
    ) -> Rough {
        let s = self.shape;
        let (height, water, mut base) = self.watered(memo, field, spacing);
        let (mut height, left, worn) = self.planed(field, &base, height, spacing);
        let mut crest = water.crest * left;
        if worn > 0. {
            base.up = base.up.scale(left);
            base.flank *= left;
        }
        let mut carved = None;
        if let Some(glaciers) = &s.glaciers {
            // Paths start from the land that water left, seen from afar.
            let mut paths = std::mem::take(&mut memo.paths);
            // A memo keeps them for views of any kind.
            let seen = std::mem::take(&mut memo.valleys.asked_m);
            let form = |at: V| self.watered(memo, at, glacier::COARSE * self.range_m).0;
            let work = glaciers.carve(self, &mut paths, field, (height, base.gain), spacing, form);
            memo.valleys.asked_m = seen;
            memo.paths = paths;
            height = height.plus(work.by);
            crest *= 1. - work.scour;
            carved = Some((glaciers, work));
        }
        let lean = height.g;
        let mut tint = None;
        if let Some((impacts, history)) = s.impacts.as_ref().and_then(|i| Some((i, i.history?))) {
            let place = (field, base.n, plain);
            let aged = self.age(memo, impacts, &history, place, height, spacing);
            height = aged.height;
            crest += aged.crest;
            tint = Some(aged.tint);
        } else if let Some(impacts) = &s.impacts {
            let (dug, rim) =
                impacts.dig(self.seed, self.radius_m, field, spacing, self.shape.ridged);
            height.v += dug.v;
            height.g = add(height.g, tangent(base.n, dug.g));
            crest += rim;
        }
        // The land before lava. A flow has edges where the slope turns, and what
        // is measured by the slope would then stand in steps.
        let old = height;
        let mut lava = 0.;
        let mut crust = Crust::default();
        let mut plains = None;
        if let Some(volcanoes) = &s.volcanoes {
            let fire = |at: V| {
                self.globe
                    .map_or(Fire::default(), |g| g.fire(self.seed, self.radius_m, at))
            };
            let ask: Option<&dyn Fn(V) -> Fire> = self.globe.is_some().then_some(&fire);
            let near = self.globe.is_none() || {
                let here = centre_fire.unwrap_or_else(|| fire(field));
                plains = Plains::at(self.seed, field, here);
                here.near
            };
            let raised = if near {
                volcanoes.nearby(
                    self.seed,
                    self.radius_m,
                    field,
                    spacing,
                    ask,
                    memo.mounts.for_globe(self.globe),
                )
            } else {
                volcano::Raised::default()
            };
            crust = raised.crust;
            height = raised.bury(height, self.relief_m);
            height.g = tangent(base.n, height.g);
            crest += raised.crest;
            lava = raised.pile.v;
        }
        Rough {
            base,
            height,
            old,
            lean,
            crest,
            lava,
            crust,
            plains,
            tint,
            carved: carved.map(|(_, work)| work),
            worn,
        }
    }

    /// What billions of years did to folded land of `height` at a place: craters,
    /// lava, broken crust, and the colours that they left.
    fn age(
        &self,
        memo: &mut Memo,
        impacts: &Impacts,
        history: &History,
        (field, n, plain): (V, V, f64),
        mut height: Grad,
        spacing: f64,
    ) -> Aged {
        let cap = if history.cap < 1. {
            self.cap([history.cap, history.cut], field, n, spacing)
        } else {
            Cap::default()
        };
        let on = |salt: u32, stain: &Stain| {
            stain.at(self.seed ^ mix(salt), self.radius_m, field, n, spacing)
        };
        let stains = [0, 1].map(|i| {
            let stain = history.stains[i].as_ref();
            stain.map_or(0., |s| on(0x5c1 + i as u32, s))
        });
        let buried_m = (0..2)
            .map(|i| stains[i] * history.stains[i].map_or(0., |s| s.thick_m))
            .fold(0., f64::max);
        let known = &mut memo.scars;
        let mut marks = impacts.marks(
            history,
            self.seed,
            self.radius_m,
            field,
            [spacing, buried_m],
            known,
        );
        if cap.full > 0. {
            // Deep ice has buried most craters. It thins out over so long a way
            // that its own slope does not matter here.
            let bare = 1. - 0.92 * cap.full;
            (marks.old, marks.new) = (marks.old.scale(bare), marks.new.scale(bare));
        }
        height = height.scale(history.swell);
        let mut bowl = Bowl::default();
        if let Some(basins) = &history.basins {
            bowl = basins.at(self.seed, self.radius_m, field, n, spacing);
            height = height.plus(bowl.by);
        }
        // Regions that differ in rock, age and dust.
        let wide = 0.6 * self.radius_m;
        let own = |salt: u32, long: f64| {
            let sway = noise(self.seed ^ salt, mul(field, 2.3 / long)).v;
            noise(
                self.seed ^ salt,
                add(mul(field, 1. / long), [0.35 * sway; 3]),
            )
            .v
        };
        let region = ramp(
            own(0x2f1a, wide) + 0.35 * own(0x2f1d, 0.2 * wide),
            -0.35,
            0.35,
        );
        if history.varied > 0. {
            // It changes over so long a way that its slope does not matter.
            let young = history.varied * region;
            marks.old = marks.old.scale(1. - 0.75 * young);
            marks.rims[0] *= 1. - 0.75 * young;
            height.v += 0.12 * history.swell * self.relief_m * (young - 0.5 * history.varied);
        }
        let mut new = Grad::default();
        if let Some(side) = &history.renewed {
            new = side.at(self.seed, self.radius_m, field, n, spacing);
            // What flowed there filled the old land and its craters.
            let old = new.scale(side.left - 1.).shift(1.);
            height = height.times(old).plus(new.scale(-side.drop_m));
            marks.old = marks.old.times(new.scale(-0.97).shift(1.));
            marks.rims[0] *= 1. - new.v;
        }
        let (mut lane, mut stripes) = (0., 0.);
        if let Some(lanes) = &history.lanes {
            // Ice that rose there has swallowed the older craters.
            let laned = lanes.at(self.seed ^ mix(0x7e4), self.radius_m, field, n, spacing);
            let share = laned.share;
            let whole = 1. - cap.full;
            height = height.plus(laned.ridges.scale(whole));
            marks.old = marks.old.times(share.scale(-0.9).shift(1.));
            (lane, stripes) = (share.v, laned.tone);
        }
        height.v += marks.old.v;
        height.g = add(height.g, tangent(n, marks.old.g));
        // Impacts too small to list have churned it all into hummocks, on
        // old land from kilometres down.
        let hummock = |octave: u32, mare: f64| {
            let long = 5000. * HUMMOCK[octave as usize];
            let seen = shown(0.5 * long, spacing);
            let steep = 0.058 - 0.028 * mare;
            let steep = steep * (1. - mare * ramp(long, 200., 900.)) * seen;
            (steep > 0.).then(|| {
                let wave = noise(self.seed ^ mix(0x6d2f + octave), mul(field, 1. / long));
                Grad {
                    v: 0.5 * steep * long * wave.v,
                    g: tangent(n, mul(wave.g, 0.5 * steep)),
                }
            })
        };
        for octave in 0..HUMMOCKS {
            if let Some(by) = hummock(octave, 0.) {
                height = height.plus(by);
            }
        }
        // Soft ice rose in blobs and left dimples with ridges between them.
        for (k, high) in [(1., 0.07), (0.37, 0.012)] {
            let long = k * history.dimple_m;
            let high = high * history.dimple_m * shown(0.5 * long, spacing);
            // A thick layer of frost has filled them.
            let high = high / (1. + (12. * buried_m / history.dimple_m.max(1.)).powi(2));
            if high * (1. - cap.full) > 0. {
                let wave = noise(self.seed ^ mix(0x7d11), mul(field, 1. / long));
                let round = (wave.v * wave.v + 0.01).sqrt();
                let high = high * (1. - 0.7 * cap.full);
                height.v -= high * round;
                height.g = add(
                    height.g,
                    tangent(n, mul(wave.g, -high * wave.v / (round * long))),
                );
            }
        }
        // In some regions lava rose to one level and covers what lies lower.
        let (mut mare, mut dark) = (0., 0.);
        if history.flood > 0. {
            let part = |salt: u32, long: f64, k: f64| {
                let n = noise(self.seed ^ salt, mul(field, 1. / long));
                Grad {
                    v: k * n.v,
                    g: mul(n.g, k / long),
                }
            };
            let bays = part(0x2e11, 1.1 * self.radius_m, 1.)
                .plus(part(0x2e12, 0.3 * self.radius_m, 0.4))
                .plus(part(0x2e13, 0.08 * self.radius_m, 0.13));
            let lava = history.dark >= 0.;
            // The noise lies between -0.6 and 0.6 for most places.
            let least = 0.55 - 1.1 * history.flood;
            let rise = if history.basins.is_some() {
                // The crust is thinnest under a basin, so lava came up there.
                // Where much of it rose, lava ran over the rims into the land
                // between. Ice is stiff and stays in the bowl.
                let there = if lava {
                    bays.plus(bowl.inside).shift(-0.08)
                } else {
                    bays.scale(0.6).plus(bowl.inside).shift(-0.45)
                };
                there.fade(-0.6, 0.15)
            } else {
                bays.fade(least - 0.12, least + 0.12)
            };
            // Broken land at the shore makes bays, spurs and islands of all sizes.
            let mut long = 0.13 * self.radius_m;
            let broken = if history.basins.is_some() { 0.1 } else { 0.055 };
            let mut high = broken * history.swell * self.relief_m;
            if let Some(basins) = history.basins.as_ref().filter(|_| lava) {
                // Each impact threw heaps of rubble over the land around it.
                (long, high) = (0.24 * self.radius_m, 0.3 * basins.depth_m);
            }
            for octave in 0..6_u32 {
                let seen = shown(0.5 * long, spacing);
                if seen == 0. {
                    break;
                }
                let by = part(0x2e21 + octave, long, high * seen);
                height.v += by.v;
                height.g = add(height.g, tangent(n, by.g));
                long *= 0.43;
                high *= 0.52;
            }
            // Outside of them it came up less high. How far it then runs is up
            // to the land.
            let least_m = history.basins.map_or(0.5 * self.relief_m, |b| {
                b.depth_m * if lava { 0.9 } else { 1.6 }
            });
            let gap = rise
                .shift(-1.)
                .scale(least_m)
                .shift(history.flood_m - plain)
                .plus(height.scale(-1.));
            let root = (gap.v * gap.v + 15. * 15.).sqrt();
            let deep = 0.5 * (gap.v + root);
            mare = ramp(deep, 8., 40.);
            // Where it is thin, impacts have dug up the older land below and
            // thrown more of it in from the shore.
            let near = own(0x2e31, 0.05 * self.radius_m) + own(0x2e32, 0.017 * self.radius_m);
            let thin = history.basins.map_or(41., |b| 0.35 * b.depth_m) * (0.5 + 0.8 * near);
            dark = mare * (0.45 + 0.55 * ramp(deep, 0., thin.max(41.)));
            if lava && history.basins.is_some() {
                // It came up in many flows over a billion years, each with
                // its own share of iron and titanium and with a front of its own.
                let flow = |salt: u32, long: f64| {
                    let long = long * self.radius_m;
                    ramp(
                        own(salt, long) + 0.3 * own(salt + 1, 0.17 * long),
                        -0.04,
                        0.04,
                    )
                };
                let kinds = 0.5 * flow(0x2e41, 0.5) + 0.3 * flow(0x2e43, 0.27);
                let dust = own(0x2e45, 0.1 * self.radius_m) + own(0x2e46, 0.03 * self.radius_m);
                dark *= (0.68 + 0.5 * kinds + 0.13 * dust).clamp(0., 1.);
            }
            let mut by = gap.scale(0.5 * (1. + gap.v / root));
            by.v = 0.5 * (gap.v + root);
            by.g = tangent(n, by.g);
            height = height.plus(by);
        }
        let mut iron = history.iron;
        let mut tone = 0.;
        let mut cracked = 0f64;
        let mut cracks = [None; 3];
        // Ice flows and closes over old cracks.
        let under = 1. - cap.full.max(cap.ice);
        for (salt, faults) in (0x5a1_u32..).zip(history.faults.iter().flatten()) {
            let (by, floor) = faults.cut(
                self.seed ^ mix(salt),
                self.radius_m,
                field,
                spacing,
                &mut memo.lines,
            );
            let (by, floor) = (by.scale(under), floor * under);
            height.v += by.v;
            height.g = add(height.g, tangent(n, by.g));
            tone += (faults.dark - tone) * floor;
            cracked = cracked.max(floor);
            iron += (faults.iron - iron) * floor;
            cracks[usize::from(salt as u16 - 0x5a1)] = faults.hue.map(|to| (floor, to));
        }
        height.v += marks.new.v;
        height.g = add(height.g, tangent(n, marks.new.g));
        for octave in 0..HUMMOCKS {
            if let Some(by) = hummock(octave, mare) {
                height = height.plus(by.scale(mare));
            }
        }
        let mut crest = marks.rims[0] * (1. - mare) + marks.rims[1];
        // One flow is much like the next, so new ground differs less.
        let mixed = history.patchy * (1. - 0.6 * new.v);
        let ground = history.pale
            + 0.36 * mixed * (region - 0.5)
            + new.v * history.renewed.map_or(0., |side| side.pale)
            - 0.36 * dark * history.dark.max(0.)
            - 0.4 * tone
            + 0.05 * own(0x2f1b, 11_000.)
            + 0.04 * own(0x2f1c, 1900.);
        let mut ground = ground.clamp(0., 1.);
        if let Some(lanes) = &history.lanes {
            ground += (lanes.pale + 0.4 * (ground - history.pale) - ground) * lane;
            ground += 0.15 * stripes;
            iron *= 1. - 0.6 * lane;
        }
        // The colour is mixed from the same causes, in the same order.
        let mut hue = history.hues.map(|h| {
            let at = [ground, history.pale];
            h.at(self.seed, self.radius_m, field, at, spacing)
        });
        let dye = |hue: &mut Option<V>, to: V, k: f64| {
            if let Some(hue) = hue {
                *hue = hue::blend(*hue, to, k.clamp(0., 1.));
            }
        };
        for (floor, to) in cracks.into_iter().flatten() {
            dye(&mut hue, to, floor);
        }
        for (on, stain) in stains.into_iter().zip(history.stains) {
            let Some(stain) = stain else { continue };
            // What wells up through cracks is younger.
            let on = on * (1. - cracked);
            ground += (stain.pale + 0.3 * (ground - history.pale) - ground) * on;
            iron += (stain.iron - iron) * on;
            if let Some(to) = stain.hue {
                // Thin in places, so what lies below shines through.
                let most = (2. * (1. - stain.cover)).min(0.85);
                let thin = own(0x2f51, 0.11 * self.radius_m) + own(0x2f52, 0.035 * self.radius_m);
                dye(&mut hue, to, on * (1. - most * ramp(thin, -0.35, 0.35)));
            }
        }
        if history.dark < 0. {
            let ice = -history.dark * mare;
            ground += (0.93 - ground) * ice;
            iron *= 1. - 0.8 * ice;
            if let Some(h) = &history.hues {
                dye(&mut hue, h.ice, ice);
            }
        }
        // Fresh ice lies open in young craters.
        let fresh = history.splash * marks.spot;
        ground += (0.95 - ground) * fresh;
        iron *= 1. - fresh;
        if let Some(h) = &history.hues {
            dye(&mut hue, h.fresh, fresh.max(marks.ray));
        }
        let mut sulfur = 0.;
        if history.vents > 0. {
            let of = vent::vents(history.vents, self.seed, self.radius_m, field, spacing);
            height.v += of.by.v;
            height.g = add(height.g, tangent(n, of.by.g));
            sulfur = 0.75 + 0.5 * own(0x2f2a, 0.25 * self.radius_m) - 0.9 * mare;
            sulfur = (sulfur * (1. - of.frost)).clamp(0., 1.) * (1. - of.lake);
            // Yellow, white and orange, by what sulfur has cooled how fast.
            let warm = ramp(own(0x2f3a, 0.45 * self.radius_m), 0., 0.4);
            let frost = ramp(own(0x2f3b, 0.3 * self.radius_m), 0.08, 0.4);
            iron += 0.4 * warm * sulfur * history.sulfur * (1. - iron);
            ground += (0.2 * sulfur - 0.14 * warm) * history.sulfur;
            sulfur *= (1. - 0.6 * frost) * history.sulfur;
            // Without sulfur the fallout is dark ash.
            iron += (0.95 - iron) * of.red * history.sulfur;
            let mut fallout = 0.1 + 0.25 * history.sulfur;
            if history.hues.is_some() {
                // On black lava it is black too.
                fallout = fallout.min(0.7 * ground);
            }
            ground += (fallout - ground) * of.red;
            ground += (0.95 - ground) * 0.8 * of.frost * history.sulfur;
            // Only a fresh lake is black.
            let skin = 0.03 + 0.2 * of.cold;
            ground += (skin - ground) * of.lake;
            if let Some(h) = &history.hues {
                dye(&mut hue, h.fallout, of.red);
                dye(&mut hue, h.ice, 0.8 * of.frost * history.sulfur);
                let skin = hue::blend([1.; 3], h.dark[1], 0.8 * of.cold);
                dye(&mut hue, skin, of.lake);
            }
        }
        ground += (0.95 - ground) * marks.ray;
        iron *= 1. - marks.ray;
        if cap.full.max(cap.ice).max(cap.sand) > 0. {
            height = height.plus(cap.by);
            height.g = tangent(n, height.g);
            ground += (0.12 - ground) * 0.75 * cap.sand;
            iron *= 1. - 0.3 * cap.sand;
            let clean = 0.93 - 0.14 * (1. - history.cut) - 0.26 * cap.stale;
            let dusty = clean - 0.3 * cap.veil;
            let bed =
                0.13 + 0.12 * turn(3.5 * cap.floor)[1] * shown(0.012 * self.radius_m, spacing);
            ground += (dusty + (bed - dusty) * 0.9 * cap.floor - ground) * cap.ice;
            let rust = (0.04 + 0.5 * cap.veil).max(0.85 * cap.floor);
            // Methane in frost that no wind sweeps turns faintly pink.
            let pink = 0.16 * (1. - history.cut);
            iron += (rust * iron + pink - iron) * cap.ice;
            if let Some(h) = &history.hues {
                dye(&mut hue, h.ice, (1. - rust) * cap.ice);
            }
            crest *= 1. - cap.ice;
        }
        let tint = Tint {
            pale: ground,
            iron,
            sulfur,
            hue,
        };
        Aged {
            height,
            crest,
            tint,
            ice: cap.ice,
        }
    }

    /// Ice around the poles, from the latitude with sine `edge` on. Wind cut
    /// troughs into it that wind around the pole and show dusty layers.
    fn cap(&self, [edge, cut]: [f64; 2], field: V, n: V, spacing: f64) -> Cap {
        let wide = (2. - 2. * edge).sqrt();
        let size = wide * self.radius_m;
        let pole = n[2].signum();
        let own = self.seed ^ if pole > 0. { 0x1ce0 } else { 0x2ce0 };
        // One pole has the great cap with its canyon, the other a smaller one that
        // lies askew, with a few wide troughs. Without winds both are alike.
        let great = (mix(self.seed ^ 0x3ce0) & 1 == 0) == (pole > 0.) || cut == 0.;
        // The ice does not lie quite around the pole.
        let askew = if great { 0.24 } else { 0.7 };
        let lot = |k: u32| (mix(own ^ k) >> 16) as f64 / 65_536. - 0.5;
        let own_pole = {
            let [x, y] = [askew * wide * lot(1), askew * wide * lot(2)];
            let k = 1. / (1. + x * x + y * y).sqrt();
            [k * x, k * y, k * pole]
        };
        let [x, y] = [n[0] - own_pole[0], n[1] - own_pole[1]];
        // Distance from its middle, 1 at the edge, straight through the ground.
        let q = (2. - 2. * dot(n, own_pole)).max(1e-18).sqrt();
        let small = if great { 1. } else { 1.35 };
        let far = Grad {
            v: small * q / wide,
            g: mul(own_pole, -small / (q * size)),
        };
        // Neither a very wide cap nor its sand crosses the equator.
        let north = ramp(pole * n[2], 0.03, 0.2);
        if far.v > 2.6 || north <= 0. {
            return Cap::default();
        }
        let part = |salt: u32, long: f64, high: f64| {
            let k = 1. / (long * size);
            let w = noise(own ^ mix(salt), mul(field, k));
            Grad {
                v: high * w.v,
                g: mul(w.g, high * k),
            }
        };
        // Its body has a soft outline, the bright ice on it frays.
        let body = far.plus(part(1, 0.9, 0.62)).plus(part(2, 0.31, 0.2));
        let fray: f64 = [(0.13, 0.13), (0.055, 0.075), (0.024, 0.045), (0.01, 0.025)]
            .iter()
            .zip(3..)
            .map(|(&(long, high), salt)| {
                part(salt, long, high).v * shown(0.5 * long * size, spacing)
            })
            .sum();

        // An angle in turns, by a short series instead of the arc tangent.
        let (big, low) = (x.abs().max(y.abs()).max(1e-9), x.abs().min(y.abs()));
        let z = low / big;
        let a = z * (0.125 + 0.0434 * (1. - z));
        let a = if y.abs() > x.abs() { 0.25 - a } else { a };
        let a = if x < 0. { 0.5 - a } else { a };
        let a = pole * if y < 0. { 1. - a } else { a };

        // Winds that fall from the middle and turn with the planet cut troughs
        // that wind about it: fine ones inside, wide ones at the rim. Each has
        // tapered ends. The two poles never look alike.
        let sway =
            |k: [f64; 3]| k[0] * part(11, 0.9, 1.).v + k[1] * part(12, 0.33, 1.).v + k[2] * fray;
        let (phase, calm) = if great {
            let turns = 13. * a + (7. + 2. * lot(5)) * far.v;
            (
                turns + 1.5 * body.v + sway([1.6, 0.75, 1.5]),
                ramp(far.v, 0.08, 0.2),
            )
        } else {
            // On the smaller cap they run side by side right across the ice, ragged
            // and broken, and only close to a dome at one side do they bend round it.
            let [x, y] = [x, y].map(|v| small * v / wide);
            let (s, c) = (0.8 * lot(6), (1. - 0.64 * lot(6) * lot(6)).sqrt());
            let [across, along] = [x * c + y * s + 0.42, y * c - x * s];
            let from = (across * across + 0.3 * along * along + 0.01).sqrt();
            (5.6 * from + sway([0.5, 0.8, 1.6]), ramp(from, 0.24, 0.42))
        };
        let off = phase - (phase + 0.5).floor();
        let rim = ramp(far.v, 0.25, 1.);
        let strong = 0.62 * part(13, 0.42, 1.).v + 0.3 * part(14, 0.16, 1.).v;
        let wide_at = (0.075 + 0.12 * rim) * (0.36 + 0.35 * rim + 3. * strong).clamp(0., 1.7);
        let inside = calm * (1. - ramp(body.v, 0.92, 1.06)) * cut;
        // 1 on the floor of a trough, and how far its slopes reach: the side
        // towards the pole is steep, the other one long and dusty.
        let reach = |long: f64, short: f64| {
            // Half the way to the next trough at most, or a step stands there.
            let w = (wide_at * if off > 0. { long } else { short }).min(0.5);
            if w > 1e-4 {
                let t = (1. - off.abs() / w).max(0.);
                t * t * (3. - 2. * t) * (wide_at / 0.05).min(1.) * inside
            } else {
                0.
            }
        };
        let fine = shown(0.1 * size, spacing);
        let valley = reach(3.2, 1.5) * fine;
        let floor = ramp(reach(1.15, 0.9), 0.08, 0.6) * fine;

        // One great canyon opens to the side and bends as the troughs do.
        let bend = a - lot(3) + 0.3 * far.v + 0.05 * part(15, 0.4, 1.).v;
        let off = (bend - (bend + 0.5).floor()).abs() * std::f64::consts::TAU * far.v;
        let mouth = 0.07 + 0.3 * ramp(far.v, 0.3, 0.95) + 0.3 * fray;
        let canyon = (1. - ramp(off, 0.5 * mouth, mouth + 0.06)) * ramp(far.v, 0.26, 0.4) * cut;
        let canyon = if great { canyon } else { 0. };

        let thick = (0.008 * size).min(0.12 * self.relief_m);
        let dome = body.fade(0.45, 1.14).scale(-1.).shift(1.);
        let left = north * (1. - 0.85 * canyon) * (1. - 0.5 * valley);
        // Frost also lies in patches on the plain before the edge, most of it on
        // one side, in rags that the finest noise tears.
        let tear: f64 = [
            (0.15, 0.4),
            (0.067, 0.34),
            (0.03, 0.27),
            (0.0134, 0.2),
            (0.006, 0.14),
        ]
        .iter()
        .zip(20..)
        .map(|(&(long, high), salt)| part(salt, long, high).v * shown(0.5 * long * size, spacing))
        .sum();
        let patch = 0.9 * part(16, 0.95, 1.).v + 0.45 * part(17, 0.3, 1.).v + tear;
        let out = ramp(patch, 0.2, 0.4) * (1. - ramp(body.v + 0.5 * tear, 1.3, 1.6));
        // Frost that only settles, without wind to trim it, ends in rags.
        let edge = body.v + (3. - 1.7 * cut) * fray + (0.45 - 0.33 * cut) * tear;
        let main = 1. - ramp(edge, 0.88, 0.99);
        let ice = main * (1. - canyon) * north;

        // Old ice shows through the frost in the calm middle, and dust thickens
        // to the rim and on the long slopes.
        let cloudy = part(18, 0.6, 1.).v + 0.6 * part(19, 0.21, 1.).v + 0.5 * tear;
        let stale = ramp(cloudy, 0., 0.7);
        let veil = 0.85 * ramp(edge + 0.45 * cloudy, 0.55, 1.02) + 0.8 * valley;
        // Without such winds, geysers blow dark streaks over it instead.
        // They all lie across one direction, five times as long as wide.
        let way = [0.8, 0.6, 0.];
        let along = add(field, mul(way, -0.8 * dot(field, way)));
        let puffs = noise(own ^ mix(30), mul(along, 1. / (0.011 * size))).v
            + 0.35 * part(31, 0.3, 1.).v
            + 0.45 * tear;
        let streak = 1.2 * ramp(puffs, 0.4, 0.9) * (1. - cut) * shown(0.011 * size, spacing);
        Cap {
            by: Grad {
                v: thick * dome.v * left,
                g: mul(dome.g, thick * left),
            },
            ice: ice.max(north * out * (1. - canyon) * ramp(body.v, 1., 1.12)),
            full: dome.v * left,
            floor,
            veil: veil.min(1.),
            stale: (0.75 * stale + streak).min(1.),
            // Old dusty ice shows at the foot, then a belt of dark sand.
            sand: north
                * cut
                * (ramp(body.v + 0.8 * fray, 1.0, 1.15)
                    * (1. - ramp(body.v + 2.5 * fray, 1.2, 1.8)))
                .max(canyon * main),
        }
    }

    /// The ground at `field`, a place on the sphere in metres, for a view with
    /// samples `spacing` metres apart. `plain` is the height of the plain there and
    /// `open` the share of level soil that plants leave to the wind. `bedded` is
    /// how clearly the rock shows its beds.
    pub fn ground(
        &self,
        memo: &mut Memo,
        field: V,
        plain: f64,
        covers: [f64; 2],
        spacing: f64,
    ) -> Ground {
        self.ground_at(memo, field, plain, covers, spacing, None)
    }

    /// The survey has already looked up fire at `field`. River and lava
    /// probes away from this centre always measure their own.
    pub(super) fn ground_at(
        &self,
        memo: &mut Memo,
        field: V,
        plain: f64,
        [open, bedded]: [f64; 2],
        spacing: f64,
        centre_fire: Option<Fire>,
    ) -> Ground {
        let s = self.shape;
        let Rough {
            base,
            mut height,
            mut old,
            mut lean,
            mut crest,
            lava,
            crust,
            plains,
            tint,
            carved,
            worn,
        } = self.rough(memo, field, plain, spacing, centre_fire);
        let carved = s.glaciers.as_ref().zip(carved);
        let up = base.up;
        let mut valley = river::Valley::default();
        if let Some(rivers) = &s.rivers {
            let mut net = std::mem::take(&mut memo.rivers);
            let wide = river::CELL * self.range_m;
            let seen = std::mem::take(&mut memo.valleys.asked_m);
            let form = |at: V| {
                let plain = (self.plain)(at);
                self.rough(memo, at, plain, wide, None).height.v + plain
            };
            valley = rivers.valley(self, &mut net, field, spacing, form);
            memo.valleys.asked_m = seen;
            memo.rivers = net;
            if valley.near > 0. {
                let gap = valley.bed.shift(-plain).plus(height.scale(-1.));
                let mut by = gap.times(valley.floor);
                by.g = tangent(base.n, by.g);
                height = height.plus(by);
                old = old.plus(by);
                lean = add(lean, by.g);
                crest += (-0.7 - crest) * valley.floor.v;
            }
        }
        // Beds and blocks stop at the floor of a valley.
        let level = height;
        let slope_at = |now: &Grad| {
            if s.volcanoes.is_some() {
                old.slope()
            } else {
                now.slope()
            }
        };
        if s.strata_m > 0. && bedded > 0. {
            let high = bedded * ramp(height.v / self.relief_m, 0.05, 0.2);
            // Lava covers the beds and has none.
            let high = if s.ridged {
                high * (1. - ramp(lava, 0., 0.05 * self.relief_m))
            } else {
                high
            };
            height = self.beds(field, height, s.strata_m, 1.9, high);
        }
        if worn > 0. && LEDGES_M > 2. * spacing {
            // Where the soil is thin on worn slopes, hard beds come out of the
            // grass as low walls that run side by side.
            let slope = slope_at(&height);
            let part = ramp(slope, 0.14, 0.4) * (1. - ramp(slope, 1., 2.2));
            let part = worn * part * (1. - ramp(lava, 0., 0.01 * self.relief_m));
            height = self.beds(field, height, LEDGES_M, 2.4, 0.9 * part);
        }
        if let Some(scarps) = s.scarps.filter(|_| base.face > 0.) {
            // A few thick beds make the great walls, thin ones break them up.
            // On level ground a bed is a floor, not a step. A slope that is
            // steep already gets no steeper: the mesh would draw it as grooves.
            let part = |slope: f64| {
                ramp(base.face, 0., 0.35) * ramp(slope, 0.22, 0.6) * (1. - ramp(slope, 1.1, 2.4))
            };
            let thick = 0.23 * scarps.height_m;
            height = self.beds(field, height, thick, 2.2, part(slope_at(&height)));
            if thick > 6. * spacing {
                height = self.beds(
                    field,
                    height,
                    0.19 * thick,
                    1.9,
                    0.7 * part(slope_at(&height)),
                );
            }
        }
        // Bare rock breaks into blocks that follow no fall line. They are found
        // at the height of the rock itself. Taken at sea level, one pattern
        // would run down the whole of a steep face as grooves.
        // Lava has blocks of its own.
        let slope = slope_at(&height).max(base.flank);
        let bare = ramp(slope, 0.4, 0.95) * s.erosion.max(0.7 * base.face);
        let bare = bare * (1. - ramp(lava, 0., 0.05 * self.relief_m));
        if bare > 0. {
            let mut size = if s.ridged { 260. } else { 210. };
            // Some faces are smooth slabs and others are broken into ledges. On
            // the walls of a thin tower they would be needles.
            let broken = if s.ridged {
                let q = value(self.seed ^ 0x3c6e_f372, mul(field, 1. / 420.));
                ramp(q, -0.45, 0.15) * (1. - ramp(slope, 1.6, 3.6))
            } else {
                0.
            };
            for octave in 0..5_u32 {
                let shown = shown(size, spacing);
                if shown == 0. {
                    break;
                }
                let at = mul(field, (1. + height.v / self.radius_m) / size);
                let seed = self.seed ^ mix(0x4cf5 + octave);
                // A block stands out from a wall and not up from it.
                if s.ridged {
                    let q = facets(seed, at, (28. / size).clamp(0.3, 0.8));
                    let out = (1. + slope * slope).sqrt().min(1.4);
                    let ledge = broken * ramp(size, 4., 40.) * (1. - ramp(size, 60., 250.));
                    let part = 0.1 * ramp(size, 30., 200.) + LEDGE * ledge;
                    let deep = part * out * size * bare * shown;
                    height.v += q.v * deep;
                    height.g = add(height.g, tangent(base.n, mul(q.g, deep / size)));
                } else {
                    let q = noise(seed, at).soft_abs(0.06);
                    // The smallest blocks stay low, or they add up to needles.
                    let part = 0.22 + 0.05 * (slope - 1.).clamp(0., 2.);
                    let deep = part * size * bare * shown * ramp(size, 0., 60.);
                    height.v += (0.3 - q.v) * deep;
                    height.g = add(height.g, tangent(base.n, mul(q.g, -deep / size)));
                }
                size *= 0.5;
            }
        }
        if valley.near > 0. {
            let kept = valley.floor.scale(-1.).shift(1.);
            height = level.plus(height.plus(level.scale(-1.)).times(kept));
            height = height.plus(valley.channel.scale(-1.));
            height.g = tangent(base.n, height.g);
        }
        // Ice and sand lie on the finished rock.
        let mut ice = glacier::Cover::default();
        if let Some((glaciers, carved)) = &carved {
            // Lava has buried the river and the rubble of the valley.
            let clear = 1. - ramp(lava, 0., 0.2 * glaciers.deep(self));
            ice = glaciers.cover(self, carved, height, lean, clear, spacing);
            height = height.plus(ice.by);
        }
        let (mut sand, mut dune) = (0., 0.);
        // Where a globe has no sand to spare, not one dune is worked out. They
        // sink into the ground towards the edge of such land.
        let sanded = if self.globe.is_some() {
            ramp(open, 0., 0.15)
        } else {
            1.
        };
        if let Some(dunes) = s.dunes.as_ref().filter(|_| sanded > 0.) {
            // Large dunes lie on the land as it is without anything smaller
            // than themselves, and fill that up. The bed of a glacier, the
            // flank of a volcano and ground under plants hold none.
            let wide = 2. * dunes.largest_m;
            let (land, _, large) = self.watered(memo, field, wide);
            let mut land = self.planed(field, &large, land, wide).0;
            let mut supply = open * (1. - ramp(lava, 0., 0.05 * self.relief_m));
            let mut fine = old;
            if let Some((_, carved)) = &carved {
                // Its slope turns too fast for a dune to follow.
                let cut = carved.by.v / (0.03 * self.relief_m);
                supply *= (1. - carved.scour) / (1. + cut * cut);
                fine = fine.plus(carved.by.scale(-1.));
            }
            if let Some(impacts) = &s.impacts {
                land = match &impacts.history {
                    Some(h) => {
                        let place = (field, base.n, plain);
                        let aged = self.age(memo, impacts, h, place, land, wide);
                        // Sand does not stay on bright ice.
                        supply *= 1. - aged.ice;
                        aged.height
                    }
                    None => land.plus(
                        impacts
                            .dig(self.seed, self.radius_m, field, wide, s.ridged)
                            .0,
                    ),
                };
            }
            let under = tangent(base.n, land.g);
            let bed = dunes::Bed {
                under,
                supply,
                even: s.ridged,
                full: self.globe.is_some(),
            };
            let (mut piled, mut share) = dunes.pile(self.seed, self.radius_m, field, spacing, bed);
            if sanded < 1. {
                piled = piled.scale(sanded);
                share *= sanded;
            }
            let deep = piled.scale(1. / (0.1 * dunes.largest_m));
            let k = 1. / (1. + deep.v);
            let filled = Grad {
                v: k - 1.,
                g: mul(deep.g, -k * k),
            };
            let fine = fine.plus(land.scale(-1.));
            height = height.plus(fine.times(filled)).plus(piled);
            height.g = tangent(base.n, height.g);
            (sand, dune) = (share, piled.v);
        }
        if let Some(plains) = plains {
            // Cones stand on their plain and bury it. It lies on the clay of a
            // dry basin as dunes do.
            let left = (1. - valley.floor.v) * (1. - sand) * (1. - ramp(ice.depth, 0., 4.));
            let left = left / (1. + lava / 15.);
            if left > 0. {
                let by = plains.relief(self.seed, field, spacing).scale(left);
                height = height.plus(Grad {
                    v: by.v,
                    g: tangent(base.n, by.g),
                });
                dune += by.v;
            }
        }
        // Rock breaks off steep slopes, runs down the gullies and rests where
        // the ground is less steep than 38 degrees.
        let above = ramp(up.slope() * self.relief_m, 0.3, 0.75).max(ramp(base.face, 0., 0.3));
        let rests = 1. - ramp(height.slope(), 0.55, 0.82);
        let gathers = 0.2 + 0.8 * (1. - ramp(crest, -0.45, 0.25));
        Ground {
            ice: ice.depth,
            till: ice.till,
            sand,
            piled: dune,
            uplift: up.v,
            face: base.face,
            loose: above * rests * gathers * (1. - sand),
            crust,
            tint,
            above_m: {
                let rise = height.v + plain - valley.water_m;
                // Ground beside a river can lie lower than its water.
                let rise = rise.max(0.) + rise.min(0.) * valley.wet;
                let share = valley.near;
                (rise * share + HIGH_M * (1. - share)).min(HIGH_M)
            },
            height,
            crest: crest.clamp(-1., 1.),
        }
    }
}

#[test]
fn overlapping_and_wrapped_gully_cells_match_independent_surveys() {
    let radius_m = 1_000_000.;
    let land = Land {
        seed: 2026,
        radius_m,
        range_m: 7100.,
        relief_m: 3900.,
        shape: Shape {
            ridged: true,
            ..Shape::of(Nature {
                radius_m,
                gravity_m_s2: 9.8,
                air_kg_m3: 1.22,
                liquid: 1.,
                age: 0.3,
            })
            .unwrap()
        },
        globe: None,
        places: &Places::default(),
        plain: &|_| 0.,
        dry: 0.,
        dry_at: &|_| 0.,
    };
    let mut shared = Memo::default();
    for octave in [0, 3, 5] {
        let bits = |memo: &mut Memo, field| {
            let (wave, bank) = land.furrows(memo, octave, field);
            (
                wave.v.to_bits(),
                wave.g.map(f64::to_bits),
                bank.map(f64::to_bits),
            )
        };
        // Cross a cell boundary, replace a slot four cells away, then return.
        for i in [-0.02, 0.02, 0.9, 4.02, -3.98, 0.02, -0.02] {
            let place = [radius_m, i * land.wave(octave), -0.6 * land.wave(octave)];
            let field = mul(place, radius_m / dot(place, place).sqrt());
            assert_eq!(bits(&mut shared, field), bits(&mut Memo::default(), field));
        }
    }
}

#[test]
fn repeated_and_displaced_noise_cells_preserve_all_gradient_bits() {
    for i in (0..1024).chain((0..1024).rev()) {
        let seed = [0, 2026, u32::MAX][i % 3];
        let at = i as i64 - 512;
        let [x, y, z] = [at, -3 * at, 7 * at];
        let corners = std::array::from_fn(|k| {
            std::array::from_fn(|j| {
                std::array::from_fn(|i| {
                    spread(hash(seed, x + i as i64, y + j as i64, z + k as i64))
                })
            })
        });
        for r in [[0.; 3], [0.125, 0.5, 0.875], [0.75, 0.25, 0.]] {
            let expected = interpolate_noise::<true>(r, &corners);
            let p = add([x as f64, y as f64, z as f64], r);
            assert_eq!(value(seed, p).to_bits(), expected.v.to_bits());
            let got = noise(seed, p);
            assert_eq!(got.v.to_bits(), expected.v.to_bits());
            assert_eq!(got.g.map(f64::to_bits), expected.g.map(f64::to_bits));
        }
    }
}
