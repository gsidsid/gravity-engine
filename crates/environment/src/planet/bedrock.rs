//! Rock as a solid. `solid` gives a distance to its surface, below zero inside.
//! Beds and cracks divide the rock into blocks, blocks fall where support is
//! weak, and what fell lies at the foot. Heights use + - * / sqrt and floor
//! only, so host and browser agree. `fine` is the smallest size that matters
//! to the caller: 5 cm for contact, a pixel for a picture.

use super::rubble::{Ground, Kind, Lie, Nest, Rubble};

pub type P = [f64; 3];
pub type Key = u64;

pub fn mixed(mut h: u64) -> u64 {
    h ^= h >> 30;
    h = h.wrapping_mul(0xbf58476d1ce4e5b9);
    h ^= h >> 27;
    h = h.wrapping_mul(0x94d049bb133111eb);
    h ^ (h >> 31)
}
pub fn child(k: Key, n: i64) -> Key {
    mixed(
        k ^ (n as u64)
            .wrapping_mul(0x9e3779b97f4a7c15)
            .wrapping_add(0x632be59bd9b4e019),
    )
}
pub fn draw(k: Key, n: i64) -> f64 {
    (child(k, n) >> 11) as f64 / 9007199254740992.
}
pub fn dot(a: P, b: P) -> f64 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
pub fn unit(a: P) -> P {
    let l = dot(a, a).sqrt().max(1e-12);
    [a[0] / l, a[1] / l, a[2] / l]
}
pub fn cross(a: P, b: P) -> P {
    [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ]
}
pub fn smooth(x: f64) -> f64 {
    let x = x.clamp(0., 1.);
    x * x * (3. - 2. * x)
}
pub fn rise(x: f64, a: f64, b: f64) -> f64 {
    smooth((x - a) / (b - a))
}
pub fn lerp(a: f64, b: f64, t: f64) -> f64 {
    a + (b - a) * t
}
fn smin(a: f64, b: f64, r: f64) -> f64 {
    let h = (r - (a - b).abs()).max(0.);
    a.min(b) - h * h * 0.25 / r
}

/// The whole number at or below `x`. Many targets call a function for `floor`.
#[inline(always)]
pub fn down(x: f64) -> i64 {
    let i = x as i64;
    i - (x < i as f64) as i64
}
#[inline(always)]
fn slope(k: Key, i: i64, j: i64, l: i64, x: f64, y: f64, z: f64) -> f64 {
    let h = mixed(
        k ^ (i as u64).wrapping_mul(0x9e3779b97f4a7c15)
            ^ (j as u64).wrapping_mul(0xc2b2ae3d27d4eb4f)
            ^ (l as u64).wrapping_mul(0x165667b19e3779f9),
    );
    let c = |s: u64| ((h >> s) & 0xffff) as f64 / 32767.5 - 1.;
    c(0) * x + c(16) * y + c(32) * z
}
/// Gradient noise in about -1..1, never periodic.
pub fn noise(k: Key, p: P) -> f64 {
    let (i, j, l) = (down(p[0]), down(p[1]), down(p[2]));
    let (x, y, z) = (p[0] - i as f64, p[1] - j as f64, p[2] - l as f64);
    let e = |t: f64| t * t * t * (t * (t * 6. - 15.) + 10.);
    let (u, v, w) = (e(x), e(y), e(z));
    let g = |a: i64, b: i64, c: i64| {
        slope(
            k,
            i + a,
            j + b,
            l + c,
            x - a as f64,
            y - b as f64,
            z - c as f64,
        )
    };
    let side = |c: i64| {
        lerp(
            lerp(g(0, 0, c), g(1, 0, c), u),
            lerp(g(0, 1, c), g(1, 1, c), u),
            v,
        )
    };
    lerp(side(0), side(1), w) * 1.35
}
/// Planes that meet in edges, about -1..1: each belongs to the nearest of a
/// set of scattered points and is turned its own way.
pub fn facet(k: Key, p: P, size: f64) -> f64 {
    let q = [p[0] / size, p[1] / size, p[2] / size];
    let f = [
        (q[0] - 0.5).floor() as i64,
        (q[1] - 0.5).floor() as i64,
        (q[2] - 0.5).floor() as i64,
    ];
    let (mut a, mut b) = ((1e9, 0.), (1e9, 0.));
    for n in 0..8 {
        let at = [f[0] + (n & 1), f[1] + ((n >> 1) & 1), f[2] + (n >> 2)];
        let h = child(child(child(k, at[0]), at[1]), at[2]);
        let c = |s: u64| ((h >> s) & 0x3ff) as f64 / 1023. - 0.5;
        let o = [
            q[0] - at[0] as f64 - 0.5 - 0.7 * c(0),
            q[1] - at[1] as f64 - 0.5 - 0.7 * c(10),
            q[2] - at[2] as f64 - 0.5 - 0.7 * c(20),
        ];
        let v = 1.6 * (c(30) * o[0] + c(40) * o[1] + c(50) * o[2]) + 0.7 * c(5);
        let m = (dot(o, o), v);
        if m.0 < a.0 {
            b = a;
            a = m;
        } else if m.0 < b.0 {
            b = m;
        }
    }
    // The seam is a short slope, so that it stays an edge and not a step.
    lerp(b.1, a.1, 0.5 + 0.5 * smooth((b.0 - a.0) / 0.16))
}
/// Octaves from wavelength `size` down to `fine`. `gain` below 0.5 is smooth.
pub fn rough(k: Key, p: P, size: f64, fine: f64, gain: f64) -> f64 {
    let (mut s, mut a, mut sum, mut n) = (size, 1., 0., 0);
    while s > fine * 2. && n < 14 {
        // An octave near the limit fades in, so detail never pops.
        let fade = ((s / (fine * 2.)) - 1.).min(1.);
        sum += a * fade * noise(child(k, n), [p[0] / s, p[1] / s, p[2] / s]);
        s *= 0.47;
        a *= gain;
        n += 1;
    }
    sum
}

/// What a rock is made of, as far as its shape goes.
#[derive(Clone, Copy)]
pub struct Rock {
    /// Mean thickness of a bed and distance between cracks, in metres.
    pub bed_m: f64,
    pub crack_m: f64,
    /// 0 falls to a slope of debris, 1 stands as a wall.
    pub hard: f64,
    /// Height of the roughness of a fresh break one metre across.
    pub grain_m: f64,
    /// Share that dissolves: rounds edges and opens pits.
    pub dissolves: f64,
}
#[derive(Clone, Copy)]
pub struct Unit {
    pub base: f64,
    pub top: f64,
    pub rock: Rock,
    /// Which of the pile's rocks this is.
    pub which: usize,
    pub key: Key,
    pub reach: f64,
    pub lean: f64,
}
/// The pile of layers under a whole region. Every cliff and ledge there cuts
/// the same layers, so they match across a valley.
#[derive(Clone, Copy)]
pub struct Column<'a> {
    pub seed: Key,
    pub rocks: &'a [Rock],
}
impl Column<'_> {
    /// Height within the pile, in metres, for a place on the body (metres from
    /// its centre) at `height` above its reference level. The layers dip and
    /// are gently folded.
    pub fn level(&self, place: P, height: f64) -> f64 {
        let at = |size: f64| [place[0] / size, place[1] / size, place[2] / size];
        height
            + 260. * noise(child(self.seed, 1), at(9100.))
            + 34. * noise(child(self.seed, 2), at(1700.))
            + 5. * noise(child(self.seed, 3), at(310.))
    }
    /// The layer at a level of the pile.
    pub fn unit(&self, level: f64) -> Unit {
        // Groups of layers, each cut into one to five by chance.
        let (g, lo, hi) = cell(child(self.seed, 4), level, 62.);
        let kg = child(child(self.seed, 5), g);
        let parts = 1 + (draw(kg, 0) * draw(kg, 1) * 6.) as i64;
        let cut = |i: i64| {
            if i <= 0 {
                lo
            } else if i >= parts {
                hi
            } else {
                lo + (hi - lo) * (i as f64 + 0.8 * (draw(kg, 10 + i) - 0.5)) / parts as f64
            }
        };
        let mut i = (((level - lo) / (hi - lo)) * parts as f64).floor() as i64;
        i = i.clamp(0, parts - 1);
        if level < cut(i) {
            i -= 1
        } else if level >= cut(i + 1) {
            i += 1
        }
        let i = i.clamp(0, parts - 1);
        let key = child(kg, 100 + i);
        let mut which = (draw(key, 0) * self.rocks.len() as f64) as usize % self.rocks.len();
        let mut rock = self.rocks[which];
        // Weak layers thicker than this would be a hill, not part of a wall.
        if rock.hard < 0.4 && cut(i + 1) - cut(i) > 24. {
            for (i, r) in self.rocks.iter().enumerate() {
                if r.hard > rock.hard {
                    (which, rock) = (i, *r)
                }
            }
        }
        Unit {
            base: cut(i),
            top: cut(i + 1),
            rock,
            which,
            key,
            reach: 0.,
            lean: 0.,
        }
    }
}
pub struct Cliff {
    pub key: Key,
    pub height_m: f64,
    pub units: Vec<Unit>,
    pub dip: [f64; 2],
    /// Directions across the two sets of cracks, level.
    pub across: [[f64; 2]; 2],
    /// Steepest slope at which debris rests, as rise over run.
    pub rest: f64,
    pub debris_m: f64,
    /// Chutes: place along the wall, foot of the chute, its height, how deep
    /// it is cut and how wide its mouth is.
    chutes: Vec<[f64; 5]>,
    pub rubble: Rubble,
}
const CHUTE: f64 = 57.;
/// Chutes are known this many spacings to each side of the middle.
const REACH: i64 = 70;
/// Names the block a point belongs to, for its colour and age.
#[derive(Clone, Copy, Debug, Default)]
pub struct Found {
    /// A step that is safe to take from here. Often shorter than the way to the
    /// surface, so never look for the surface with it.
    pub distance: f64,
    /// Zero on the surface and below zero inside. For meshes, normals and hits.
    pub field: f64,
    pub kind: u8,
    pub key: Key,
    pub unit: usize,
    pub bed: i64,
    pub deep: f64,
}
impl Found {
    /// Both bodies together.
    pub fn or(self, other: Self) -> Self {
        let distance = self.distance.min(other.distance);
        let one = if other.field < self.field {
            other
        } else {
            self
        };
        Self { distance, ..one }
    }
}

fn smax(a: f64, b: f64, r: f64) -> f64 {
    -smin(-a, -b, r)
}
/// One slab or block of the wall: how far its face stands out, and its sides.
struct Piece {
    off: f64,
    id: Key,
    lo: P,
    hi: P,
    wear: f64,
    open: f64,
    unit: usize,
    bed: i64,
}

/// The irregular cell of a line of cracks that holds `x`, and its middle.
fn cell(k: Key, x: f64, pitch: f64) -> (i64, f64, f64) {
    let q = x / pitch;
    let edge = |i: i64| i as f64 + 0.82 * (draw(k, i) - 0.5);
    let mut i = q.floor() as i64;
    if q < edge(i) {
        i -= 1
    } else if q >= edge(i + 1) {
        i += 1
    }
    (i, edge(i) * pitch, edge(i + 1) * pitch)
}

/// How shattered the rock is here: large sound panels, broken belts.
fn broken(key: Key, p: P) -> f64 {
    let q = noise(child(key, 21), [p[0] / 74., p[1] / 47., p[2] / 74.])
        + 0.45 * noise(child(key, 22), [p[0] / 23., p[1] / 17., p[2] / 23.]);
    rise(q, -0.25, 0.42)
}

/// Bent cracks and steep corners make the sums above steeper than a distance.
const STEP: f64 = 0.48;
/// How far a block of each size can stand out of the plain face.
const MOST: [f64; 3] = [1.9, 0.5, 0.56];
/// How sound rock breaks along its beds and cracks, whatever shape it has.
struct Breaks<'a> {
    key: Key,
    across: [[f64; 2]; 2],
    layer: &'a dyn Fn(f64) -> (usize, Unit),
    /// How shattered the rock is around a place in crack coordinates.
    sound: &'a dyn Fn(P) -> f64,
}
impl Breaks<'_> {
    /// Offset of the face at one scale of breaking, and the box it holds for.
    fn piece(&self, scale: usize, q: P) -> Piece {
        let k = self.key;
        let [a, b, s] = q;
        if scale < 2 {
            let size = [19., 7.][scale];
            let ks = child(k, 40 + scale as i64);
            // Large slabs are taller than wide, and end at strong bed planes.
            let (l, s0, s1) = cell(ks, s, size * 1.5);
            let kl = child(child(ks, 1), l);
            // Half the cracks run on through the next slab above.
            let ka = if draw(kl, 9) < 0.5 { child(ks, 2) } else { kl };
            let (i, a0, a1) = cell(child(ka, 1), a, size);
            let (j, b0, b1) = cell(child(ka, 2), b, size);
            let id = child(child(kl, i), j);
            let h = draw(id, 0);
            // How sound a block is belongs to the block, not to who asks.
            let weak = if scale == 0 {
                0.
            } else {
                self.weak(a0, a1, b0, b1, s0, s1)
            };
            // Most slabs still stand in line. The few that fell left a hole.
            let off = if scale == 0 {
                0.5 * (draw(id, 1) - 0.5) - 4.2 * rise(h, 0.72, 1.) + 1.3 * rise(h, 0.14, 0.)
            } else {
                0.16 * (draw(id, 1) - 0.5) - (0.5 + 1.6 * weak) * rise(h, 0.7 - 0.25 * weak, 1.)
            };
            let turn = |n: i64, by: f64| by * (draw(id, n) - 0.5);
            let steep = if off < -0.4 { 2.6 } else { 1. };
            let off = off
                + steep
                    * (turn(5, 0.16) * (a - 0.5 * (a0 + a1))
                        + turn(6, 0.16) * (b - 0.5 * (b0 + b1))
                        + turn(7, 0.12) * (s - 0.5 * (s0 + s1)));
            // A thin slab that stood out far has fallen long ago.
            let off = off.min(0.16 * (a1 - a0).min(b1 - b0).min(s1 - s0));
            return Piece {
                off: off.min(if h > 0.72 && scale == 0 {
                    0.2
                } else {
                    MOST[scale]
                }),
                id,
                lo: [a0, b0, s0],
                hi: [a1, b1, s1],
                wear: 0.05,
                open: 0.09 * draw(id, 2) * draw(id, 3) * draw(id, 4),
                unit: 0,
                bed: l,
            };
        }
        let (n, u) = (self.layer)(s);
        let count = ((u.top - u.base) / u.rock.bed_m).max(1.).floor();
        let pitch = (u.top - u.base) / count;
        let edge = |i: i64| {
            if i <= 0 {
                u.base
            } else if i as f64 >= count {
                u.top
            } else {
                u.base + (i as f64 + 0.86 * (draw(u.key, 50 + i) - 0.5)) * pitch
            }
        };
        let mut l = ((s - u.base) / pitch).floor() as i64;
        if s < edge(l) {
            l -= 1
        } else if s >= edge(l + 1) {
            l += 1
        }
        let (s0, s1) = (edge(l), edge(l + 1));
        let kb = child(u.key, 1000 + l);
        let own = draw(kb, 1) < 0.45;
        let ka = if own { kb } else { u.key };
        let gap = u.rock.crack_m * if own { 0.6 + 1.3 * draw(kb, 2) } else { 1.2 };
        let (i, a0, a1) = cell(child(ka, 2), a, gap);
        let (j, b0, b1) = cell(child(ka, 3), b, gap * 1.4);
        let id = child(child(kb, i + 7), j + 3);
        let thick = (s1 - s0).min(gap);
        let h = draw(id, 0);
        let weak = self.weak(a0, a1, b0, b1, s0, s1);
        // Beds differ in strength, so each stands out or back as a whole.
        let band = draw(kb, 4);
        let bed = 0.55 * u.rock.bed_m.min(1.6) * (band * band - 0.45);
        let gone = 0.42 * weak * weak;
        let off = bed + 0.03 * thick * (draw(id, 1) - 0.5)
            - if h < gone {
                // A block breaks out along a slanting face, seldom along a square one.
                let t = |n: i64| 1.5 * (draw(id, n) - 0.5);
                (thick * (0.15 + 0.55 * draw(id, 2))
                    + t(7) * (a - 0.5 * (a0 + a1))
                    + t(8) * (s - 0.5 * (s0 + s1)))
                    .max(0.)
            } else {
                0.05 * (draw(id, 7) - 0.5) * (a - 0.5 * (a0 + a1))
                    + 0.09 * (draw(id, 8) - 0.5) * (s - 0.5 * (s0 + s1))
            };
        let wear =
            thick * (0.01 + 0.05 * draw(id, 5) * weak + 0.16 * u.rock.dissolves * draw(kb, 6));
        let open = thick.min(2.) * (0.012 + 0.06 * weak) * (draw(id, 6) - 0.45).max(0.);
        let off = off.min(0.2 * (a1 - a0).min(b1 - b0).min(s1 - s0));
        Piece {
            off: off.min(MOST[2]),
            id,
            lo: [a0, b0, s0],
            hi: [a1, b1, s1],
            wear,
            open,
            unit: n,
            bed: l,
        }
    }
    fn weak(&self, a0: f64, a1: f64, b0: f64, b1: f64, s0: f64, s1: f64) -> f64 {
        (self.sound)([0.5 * (a0 + a1), 0.5 * (s0 + s1), 0.5 * (b0 + b1)])
    }
    fn wall(&self, p: P, s: f64, facing: P, big: f64, fine: f64) -> Found {
        let k = self.key;
        let weak = (self.sound)([p[0], s, p[2]]);
        let q = [
            p[0] * self.across[0][0] + p[2] * self.across[0][1],
            p[0] * self.across[1][0] + p[2] * self.across[1][1],
            s,
        ];
        // Old strain bent the cracks. Each layer has its own lean, and a crack
        // turns a little at every size.
        let bend =
            |i: i64, size: f64| noise(child(k, 200 + i), [p[0] / size, p[1] / size, p[2] / size]);
        // A shift of a few metres over a hundred, the same on a cliff and on a
        // mountain three kilometres high.
        let lean = 13. * noise(child(k, 210), [p[0] / 150., s / 90., p[2] / 150.]);
        let q = [
            q[0] + lean + 1.5 * bend(0, 17.) + 0.34 * bend(1, 3.4) + 0.07 * bend(2, 0.7),
            q[1] - 0.8 * lean + 1.5 * bend(3, 19.) + 0.34 * bend(4, 3.9) + 0.07 * bend(5, 0.8),
            q[2] + 0.75 * bend(6, 21.) + 0.2 * bend(7, 3.1) + 0.05 * bend(8, 0.6),
        ];
        // A crack that runs along the face lies hidden behind a slab. Strain has
        // bent it, so its true direction counts. Few places need to know it.
        let along = |axis: usize| {
            let at = |t: f64| {
                let s = s + facing[1] * t;
                let p: P = std::array::from_fn(|i| p[i] + facing[i] * t);
                let big = |i: i64, size: f64| {
                    noise(child(k, 200 + i), [p[0] / size, p[1] / size, p[2] / size])
                };
                let lean = 13. * noise(child(k, 210), [p[0] / 150., s / 90., p[2] / 150.]);
                match axis {
                    2 => s + 0.75 * big(6, 21.) + 0.2 * big(7, 3.1),
                    0 => {
                        p[0] * self.across[0][0]
                            + p[2] * self.across[0][1]
                            + lean
                            + 1.5 * big(0, 17.)
                            + 0.34 * big(1, 3.4)
                    }
                    _ => {
                        p[0] * self.across[1][0] + p[2] * self.across[1][1] - 0.8 * lean
                            + 1.5 * big(3, 19.)
                            + 0.34 * big(4, 3.9)
                    }
                }
            };
            (at(0.4) - at(-0.4)).abs() / 0.8
        };
        let own = [self.piece(0, q), self.piece(1, q), self.piece(2, q)];
        let u = (self.layer)(s).1;
        let sum = own[0].off + own[1].off + own[2].off;
        let mut d = -(big + sum);
        // Where rock may stand further out: how far off, at which scale, how much.
        let mut steps = [(1e9f64, 0usize, 0f64); 21];
        let mut count = 0;
        let mut step = |gap: f64, scale: usize, more: f64| {
            if more > 0. {
                steps[count] = (gap, scale, more);
                count += 1
            }
        };
        for (scale, o) in own.iter().enumerate() {
            let (mut gap, mut next, mut slit) = (1e9f64, 1e9f64, 1e9f64);
            let most = MOST[scale] - o.off;
            for axis in 0..3 {
                let (down, up) = (q[axis] - o.lo[axis], o.hi[axis] - q[axis]);
                let to = down.min(up);
                if to < slit && o.open > fine * 0.3 && to < o.open + d.abs() / 14. {
                    slit = slit.min(to + 4. * rise(along(axis), 0.6, 0.85))
                }
                if to < gap {
                    next = gap;
                    gap = to
                } else {
                    next = next.min(to)
                }
                if to > (big + sum).abs() + 1.5 {
                    step(to, scale, most);
                    continue;
                }
                let mut r = q;
                r[axis] += if down < up { -down - 1e-6 } else { up + 1e-6 };
                let other = self.piece(scale, r);
                step(to, scale, other.off - o.off);
                step(to + other.hi[axis] - other.lo[axis], scale, most);
                // The neighbour is a slab too. It shows where it stands further out.
                let its = -(big + sum - o.off + other.off);
                if its < d {
                    d = smax(to, its, o.wear.max(other.wear) + 1e-4).min(d)
                } else if d > -3. * o.wear {
                    d = smax(d, -to - 0.2 * o.wear, o.wear + 1e-4)
                        .max(d)
                        .min(d + o.wear * 0.35)
                }
            }
            // So may a slab across the corner.
            step((gap * gap + next * next).sqrt(), scale, most);
            // Cracks gape by chance, most are closed, all close with depth.
            if o.open > fine * 0.3 {
                d = d.max((o.open - slit).min(o.open * 14. + d))
            }
        }
        // The nearest place where rock could be, with all scales together.
        let steps = &mut steps[..count];
        steps.sort_unstable_by(|a, b| a.0.total_cmp(&b.0));
        let (mut free, mut more) = (-(big + sum), [0f64; 3]);
        for &(gap, scale, by) in steps.iter() {
            if free <= gap {
                break;
            }
            more[scale] = more[scale].max(by);
            free = gap.max(-(big + sum) - more[0] - more[1] - more[2]);
        }
        let mut best = Found {
            distance: d,
            field: d * STEP,
            kind: 0,
            key: own[2].id,
            unit: own[2].unit,
            bed: own[2].bed,
            deep: big,
        };
        if d.abs() > 1.2 {
            best.field = d * STEP;
            best.distance = (d * STEP).min((free * STEP).max(0.2 * fine));
            return best;
        }
        let kr = child(k, 61);
        let g = u.rock.grain_m;
        // Coarse waves of the break, then steps, then grain.
        d -= g * 2.6 * rough(kr, [p[0], s * 1.6, p[2]], 2.6, fine, 0.55);
        // A break runs from grain to grain and leaves small planes that meet in
        // edges, larger ones where the rock is sound.
        // Some slabs split clean and others tore.
        let torn = 0.25 + 1.1 * draw(own[1].id, 11) * draw(own[1].id, 12);
        // Most of a face is one plane. Only here and there a piece is off.
        let chip = |v: f64| v - v.clamp(-0.27, 0.27);
        if d.abs() < 0.6 {
            let q = [p[0], s * 1.25, p[2]];
            d -= g
                * (5. * chip(facet(child(k, 70), q, 1.3))
                    + 2.6 * chip(facet(child(k, 71), q, 0.41)))
                * (0.3 + 0.5 * weak)
                * torn;
            if fine < 0.03 {
                d -= g * chip(facet(child(k, 72), q, 0.13));
            }
        }
        // Shell-shaped scars where flakes left: flat inside, a sharp rim.
        let shell = noise(child(k, 62), [p[0] / 1.9, p[1] / 1.4, p[2] / 1.9])
            + 0.3 * noise(child(k, 67), [p[0] / 0.5, p[1] / 0.4, p[2] / 0.5]);
        d += g * 1.5 * (rise(shell, 0.12, 0.17) + rise(shell, 0.34, 0.38)) * (0.35 + weak);
        // Weather picks out a few soft layers, at uneven distances, and only on
        // some faces. Massive rock has hardly any.
        let etched = rise(
            noise(child(k, 69), [p[0] / 16., s / 7., p[2] / 16.]),
            0.02,
            0.5,
        ) * (1.15 - u.rock.bed_m / 4.).clamp(0.12, 1.);
        if etched > 0. {
            let bow = s + 0.12 * noise(child(k, 73), [p[0] / 2.3, s / 1.9, p[2] / 2.3]);
            let size = (u.rock.bed_m * 0.17).clamp(0.09, 0.5);
            let groove = noise(child(u.key, 63), [p[0] / 6., bow / size, p[2] / 6.]);
            let thin = noise(child(u.key, 68), [p[0] / 2., bow / 0.05, p[2] / 2.]);
            d += etched * (0.3 * size * rise(groove, 0.22, 0.42) + 0.012 * thin);
        }
        if u.rock.dissolves > 0. {
            let pit = noise(child(k, 64), [p[0] / 0.45, s / 0.3, p[2] / 0.45])
                + 0.4 * noise(child(k, 65), [p[0] / 0.13, s / 0.1, p[2] / 0.13]);
            d += 0.2
                * u.rock.dissolves
                * rise(pit, 0.25, 0.75)
                * rise(
                    noise(child(k, 66), [p[0] / 11., s / 6., p[2] / 11.]),
                    0.,
                    0.4,
                );
        }
        best.field = d * STEP;
        best.distance = (d * STEP).min((free * STEP).max(0.2 * fine));
        best
    }
}

thread_local! { static NEST: std::cell::RefCell<Nest> = Default::default() }

impl Lie for Cliff {
    fn height(&self, x: f64, z: f64) -> f64 {
        self.debris(x, z)
    }
    fn ground(&self, x: f64, z: f64) -> Ground {
        let (e, r) = (1.5, 9.);
        let h = self.debris(x, z);
        let at = |a: f64, b: f64| self.debris(x + a, z + b);
        let round = (at(-r, 0.) + at(r, 0.)) * 0.5 - h;
        let floor = 0.012 * z;
        Ground {
            height: h,
            normal: unit([at(-e, 0.) - at(e, 0.), 2. * e, at(0., -e) - at(0., e)]),
            crest: (-round / 1.2).clamp(-1., 1.),
            face: rise(h - floor, self.debris_m * 0.35, self.debris_m),
            loose: lerp(0.3, 1., rise(h - floor, 1.5, 12.)),
        }
    }
}

impl Cliff {
    /// A cliff whose foot lies at `level` in the pile of layers.
    pub fn new(
        key: Key,
        column: Column,
        level: f64,
        height_m: f64,
        rest: f64,
        debris_m: f64,
    ) -> Self {
        let mut units: Vec<Unit> = vec![];
        let mut at = level - height_m * 0.6;
        while at < level + height_m * 1.35 && units.len() < 400 {
            let mut u = column.unit(at);
            at = u.top + 1e-6;
            u.base = units.last().map_or(u.base - level, |v| v.top);
            u.top -= level;
            units.push(u);
        }
        // How far the foot of each layer stands out below the ones above it.
        let mut reach = 0.;
        for u in units.iter_mut().rev() {
            let thin = (u.top - u.base) < height_m * 0.035;
            u.lean = if thin {
                0.
            } else {
                lerp(1.05, 0.045, smooth(u.rock.hard))
            };
            // A thin weak layer weathers back and leaves a roof above it.
            u.reach = reach
                - if thin {
                    3.2 * (1. - u.rock.hard) + 0.8 * draw(u.key, 3)
                } else {
                    0.
                };
            if u.base < height_m {
                // Each strong layer stands back from the edge of the one below.
                let ledge = draw(u.key, 4);
                reach += (u.top.min(height_m) - u.base) * u.lean + 11. * ledge * ledge * ledge
            }
        }
        let a = 0.35 + 0.5 * draw(key, 3);
        let set = |t: f64| {
            let l = (1. + t * t).sqrt();
            [1. / l, t / l]
        };
        let across = [set(a), {
            let q = set(a - 0.2 + 0.5 * draw(key, 4));
            [-q[1], q[0]]
        }];
        let shed: Vec<Rock> = units.iter().map(|u| u.rock).collect();
        let mut cliff = Cliff {
            rubble: Rubble::new(child(key, 71), &shed, 16.),
            key,
            height_m,
            units,
            dip: [0.14 * (draw(key, 5) - 0.5), 0.03 * draw(key, 6)],
            across,
            rest,
            debris_m,
            chutes: vec![],
        };
        // Falling rock and water keep to the same few ways down, so they cut
        // chutes, and each chute feeds a cone of debris below it.
        let k = child(key, 35);
        for i in -REACH..=REACH {
            let x = (i as f64 + 0.15 + 0.7 * draw(k, 5 * i)) * CHUTE;
            let size = draw(k, 5 * i + 1);
            // Many small ways down, few large ones.
            let size = size * size;
            let y = debris_m * (0.12 + 1.1 * size);
            cliff.chutes.push([
                x,
                0.,
                y,
                4. + 44. * size,
                3.5 + 7. * size + 5. * draw(k, 5 * i + 2),
            ]);
        }
        let feet: Vec<f64> = cliff
            .chutes
            .iter()
            .map(|c| {
                let s = cliff.level([c[0], c[2], 0.]);
                let n = cliff.unit_at(s);
                cliff.front(c[0], c[2], cliff.out(n, s, c[0])).0
            })
            .collect();
        for (c, z) in cliff.chutes.iter_mut().zip(feet) {
            c[1] = z
        }
        cliff
    }
    /// Height within the pile of beds, which are tilted and gently warped.
    fn level(&self, p: P) -> f64 {
        p[1] - p[0] * self.dip[0] - p[2] * self.dip[1]
            + 3.2 * noise(child(self.key, 7), [p[0] / 210., 0.5, p[2] / 210.])
            + 0.7 * noise(child(self.key, 6), [p[0] / 47., 0.5, p[2] / 47.])
    }
    pub fn unit_at(&self, s: f64) -> usize {
        self.units
            .partition_point(|u| u.top <= s)
            .min(self.units.len() - 1)
    }
    /// How far a layer's face stands out at level `s` and at `x` along the wall.
    /// Each layer has worn back by its own amount in each place, so ledges
    /// begin, end and turn into roofs along the wall.
    fn out(&self, n: usize, s: f64, x: f64) -> f64 {
        let u = &self.units[n];
        let most = (0.55 * (u.top - u.base)).min(5.);
        u.reach
            + (u.top.min(self.height_m) - s.min(self.height_m)).max(0.) * u.lean
            + most * noise(child(u.key, 74), [x / 52., 0.5, 0.5])
    }
    /// Where the wall stands at `x` along it and height `y`, and its two
    /// nearest flat-sided corners.
    fn front(&self, x: f64, y: f64, out: f64) -> (f64, [(f64, f64, f64); 2]) {
        let k = self.key;
        // Bays are round and buttresses sharp: water and frost work in bays.
        let ridge = |q: f64| 1. - 2. * q.abs();
        let wide = noise(child(k, 11), [x / 310., y / 900., 0.3]);
        let mid = ridge(noise(child(k, 12), [x / 120., y / 420., 0.7]));
        let small = ridge(noise(child(k, 13), [x / 43., y / 150., 0.2]));
        // The largest corners are flat-sided, because old cracks set them.
        let block = |k: Key, size: f64, amount: f64| {
            let q = x + 0.3 * size * noise(child(k, 1), [x / size, y / (2.6 * size), 0.4]);
            let (i, a, b) = cell(k, q, size);
            let at = |i: i64, t: f64| {
                amount * (draw(k, 3 * i) - 0.5 + 1.1 * (draw(k, 3 * i + 1) - 0.5) * (t - 0.5))
            };
            let here = at(i, (q - a) / (b - a));
            let (gap, other) = if q - a < b - q {
                (q - a, at(i - 1, 1.))
            } else {
                (b - q, at(i + 1, 0.))
            };
            (here, 0.6 * gap, other - here)
        };
        let blocks = [block(child(k, 8), 88., 19.), block(child(k, 9), 31., 7.)];
        let mut face = out + 92. * wide + 30. * mid + 7. * small + blocks[0].0 + blocks[1].0;
        // Chutes narrow downward to a throat and open into bowls above it.
        let i = (x / CHUTE).floor() as i64 + REACH;
        for j in i - 1..=i + 1 {
            if j < 0 || j as usize >= self.chutes.len() {
                continue;
            }
            let [cx, _, foot, deep, mouth] = self.chutes[j as usize];
            let up = (y - foot).max(0.);
            let wide = mouth * (0.6 + 0.02 * up);
            let q = (x - cx + 9. * noise(child(k, 36), [cx, y / 63., 0.5])) / wide;
            face -= deep
                * (1. - rise((x - cx).abs(), 0.45 * CHUTE, 0.98 * CHUTE))
                * rise(y, foot - 35., foot + 60.)
                * (1. - rise(y, self.height_m * 0.75, self.height_m * 1.15) * 0.6)
                / (1. + q * q * q * q);
        }
        (face, blocks)
    }
    /// The large form of the wall: distance into the rock, before it breaks,
    /// and the room left before a neighbour that stands further out.
    fn deep(&self, p: P, s: f64, n: usize) -> (f64, f64) {
        let k = self.key;
        let u = &self.units[n];
        let lean = u.lean;
        let x = p[0];
        let out = self.out(n, s, x);
        let (mut face, blocks) = self.front(x, p[1], out);
        // Master cracks run through every layer and widen into chimneys.
        let along = x + 0.35 * p[2] + 5. * noise(child(k, 15), [x / 70., p[1] / 95., 0.]);
        let (i, a, b) = cell(child(k, 14), along, 58.);
        let near = (along - a).min(b - along);
        let open = draw(child(k, 16), if along - a <= b - along { i } else { i + 1 });
        face -= 11. * open * open * open * (1. - smooth(near / (3. + 9. * open)));
        let grade = 1. / (1. + lean * lean).sqrt() * 0.86;
        let rim = self.height_m
            + 7. * noise(child(k, 17), [x / 95., 0.1, p[2] / 95.])
            + 2.2 * noise(child(k, 18), [x / 21., 0.1, p[2] / 21.])
            + 0.06 * (-p[2]).max(0.);
        let round = 5. + 4. * noise(child(k, 19), [x / 60., 0., 0.]);
        let big = smin((face - p[2]) * grade, (rim - p[1]) * 0.93, round);
        let mut room = 1e9f64;
        let mut beside = |gap: f64, more: f64| {
            if more > 0. {
                room = room.min(gap.max(-big - more - 3.))
            }
        };
        for b in blocks {
            beside(b.1, b.2)
        }
        // Layers above and below, as many as are closer than the face.
        for m in (0..n).rev() {
            let top = self.units[m].top;
            if s - top > -big + 4. {
                break;
            }
            beside(s - top, self.out(m, top, x) - out)
        }
        for m in n + 1..self.units.len() {
            let base = self.units[m].base;
            if base - s > -big + 4. {
                break;
            }
            beside(base - s, self.out(m, base, x) - out)
        }
        (big, room)
    }
    /// Foot of the wall: height of the debris surface.
    pub fn debris(&self, x: f64, z: f64) -> f64 {
        let k = self.key;
        // Each chute feeds a cone at the angle where broken rock comes to rest.
        // Cones meet in sharp valleys. Between them lies a thin apron.
        let mut pile = -1e9f64;
        let i = (x / CHUTE).floor() as i64 + REACH;
        for j in i - 4..=i + 4 {
            if j < 0 || j as usize >= self.chutes.len() {
                continue;
            }
            let [cx, cz, foot, ..] = self.chutes[j as usize];
            let (dx, dz) = (x - cx, z - cz + 4.);
            let far = (dx * dx + dz * dz).sqrt();
            // Ribs and furrows run from the tip.
            let turn = 7. * dx / far.max(20.);
            let ribs = 1.1
                * noise(child(k, 32), [turn * 2.1, j as f64 * 7.3, far / 60.])
                * rise(far, 8., 50.);
            let lump = 3.4 * noise(child(k, 37), [x / 41., j as f64 * 3.1, z / 41.])
                + 1.1 * noise(child(k, 38), [x / 11., j as f64 * 3.1, z / 11.]);
            let ribs = ribs + lump * rise(far, 12., 70.);
            let h = foot + 5. - self.rest * far + ribs + 0.00045 * far.min(260.) * far.min(260.);
            pile = if pile < -1e8 { h } else { smax(pile, h, 1.6) };
        }
        let near = &self.chutes[i.clamp(0, 2 * REACH) as usize];
        let out = (z - near[1]).max(0.) / 60.;
        let apron = 0.24 * self.debris_m / (1. + out * out);
        let floor = apron
            + 0.012 * z
            + 2.4 * noise(child(k, 33), [x / 64., 0., z / 64.])
            + 0.5 * noise(child(k, 34), [x / 13., 0., z / 13.]);
        smax(pile, floor, 9.)
    }

    pub fn solid(&self, p: P, fine: f64) -> Found {
        let s = self.level(p);
        let n = self.unit_at(s);
        let (big, room) = self.deep(p, s, n);
        let mut f = Found {
            distance: -big,
            field: -big,
            kind: 0,
            key: 0,
            unit: n,
            bed: 0,
            deep: big,
        };
        if big.abs() < 7. {
            let layer = |s: f64| {
                let n = self.unit_at(s);
                (n, self.units[n])
            };
            f = Breaks {
                key: self.key,
                across: self.across,
                layer: &layer,
                sound: &|q| {
                    if self.units[self.unit_at(q[1])].lean > 0.4 {
                        0.15
                    } else {
                        broken(self.key, q)
                    }
                },
            }
            .wall(p, s, [0., 0.2, 0.98], big, fine)
        } else {
            f.distance = -big + 5. * big.signum();
            f.field = f.distance
        }
        // Never claim more room than there is up to the next block's side.
        if f.distance > 0. {
            f.distance = f.distance.min((room * 0.8).max(0.2 * fine))
        }
        let ground = p[1] - self.debris(p[0], p[2]);
        let slack = 0.77 * ground;
        if slack >= 18. {
            f.distance = f.distance.min(slack - 16.);
            return f;
        }
        if slack < f.distance + 18. {
            let h = NEST.with(|n| self.rubble.near(&mut n.borrow_mut(), self, p, fine));
            let d = Found {
                distance: h.distance,
                field: h.distance,
                kind: if h.kind == Kind::Soil { 1 } else { 2 },
                key: h.key,
                unit: h.rock,
                ..f
            };
            f = f.or(d)
        }
        f
    }
}

/// Soil slides off steep rock and gathers in hollows. 0 deep soil, 1 rock.
pub fn bare(key: Key, x: f64, z: f64, slope: f64) -> f64 {
    // The noise below stays within 1.5.
    if slope < 0.2 {
        return 0.;
    }
    let hold = noise(child(key, 301), [x / 37., 0.5, z / 37.])
        + 0.5 * noise(child(key, 302), [x / 9., 0.5, z / 9.]);
    rise(slope + 0.28 * hold, 0.62, 1.05)
}
/// How far the soil lies below the plain surface. Bare rock has none, not even
/// at the back of a hole where a slab fell out.
fn bed(bare: f64) -> f64 {
    2.6 * bare + 9. * rise(bare, 0.75, 1.)
}
/// The same, straight down.
pub fn sunk(key: Key, x: f64, z: f64, slope: f64) -> f64 {
    bed(bare(key, x, z, slope)) * (1. + slope * slope).sqrt()
}

/// Solid rock on any ground. The ground gives the large form, this gives the
/// layers, slabs, roofs, cracks and grain, and lets soil lie where it can.
pub struct Crag<'a> {
    pub key: Key,
    pub column: Column<'a>,
    /// Height, and its slope to the east and to the south.
    pub ground: &'a dyn Fn(f64, f64) -> [f64; 3],
    /// Middle of the piece on the body, in metres from the centre, and the
    /// directions there. Fixed to the body, never to the camera.
    pub origin: P,
    pub axes: [P; 3],
}
impl Crag<'_> {
    /// Height of the soil, below the rock where the rock is bare.
    pub fn soil(&self, x: f64, z: f64) -> f64 {
        let [height, east, south] = (self.ground)(x, z);
        height - sunk(self.key, x, z, (east * east + south * south).sqrt())
    }
    /// `fine` as in `Cliff::solid`. Kind 0 is rock, 1 is soil and scree.
    pub fn solid(&self, p: P, fine: f64) -> Found {
        let (rock, soil) = self.parts(p, fine);
        match soil {
            None => rock,
            Some(soil) => rock.or(Found {
                distance: soil * 0.8,
                field: soil * 0.8,
                kind: 1,
                key: 0,
                ..rock
            }),
        }
    }
    /// The place on the body below a point, in metres from the centre.
    pub fn body(&self, p: P) -> P {
        std::array::from_fn(|i| self.origin[i] + p[0] * self.axes[0][i] + p[2] * self.axes[2][i])
    }
    /// The rock alone, for a caller that has the soil already.
    pub fn rock(&self, p: P, fine: f64) -> Found {
        self.parts(p, fine).0
    }
    fn parts(&self, p: P, fine: f64) -> (Found, Option<f64>) {
        let [height, east, south] = (self.ground)(p[0], p[2]);
        let slope = (east * east + south * south).sqrt();
        let grade = 1. / (1. + slope * slope).sqrt();
        let big = (height - p[1]) * grade;
        let mut f = Found {
            distance: -big,
            field: -big,
            kind: 1,
            deep: big,
            ..Default::default()
        };
        if big.abs() > 9. {
            f.distance = 0.6 * (-big + 6. * big.signum());
            f.field = f.distance;
            return (f, None);
        }
        let shift = self.column.level(self.body(p), 0.);
        let s = p[1] + shift;
        let bare = bare(self.key, p[0], p[2], slope);
        let soil = -big + bed(bare) + 0.12 * rough(child(self.key, 303), p, 6., fine, 0.55);
        let u = self.column.unit(s);
        // Strong layers stand out, weak ones lie back below them.
        let stand = |u: &Unit| 3.4 * (u.rock.hard - 0.85) * bare;
        let own = stand(&u);
        let mut room = 1e9f64;
        for (gap, level) in [(s - u.base, u.base - 1e-3), (u.top - s, u.top + 1e-3)] {
            if gap < 12. {
                let other = stand(&self.column.unit(level));
                if other > own {
                    room = room.min(gap.max(-big - other - 3.))
                }
            }
        }
        let cracks = {
            let set = |t: f64| {
                let l = (1. + t * t).sqrt();
                [1. / l, t / l]
            };
            let a = set(0.3 + 0.5 * draw(self.column.seed, 3));
            let b = set(0.2 + 0.5 * draw(self.column.seed, 4));
            [a, [-b[1], b[0]]]
        };
        let layer = |s: f64| {
            let u = self.column.unit(s);
            (u.which, u)
        };
        let deep = big + own - 2.2 * (1. - bare);
        if deep > -8. && soil > -1. {
            f = Breaks {
                key: self.key,
                across: cracks,
                layer: &layer,
                sound: &|q| {
                    if self.column.unit(q[1]).rock.hard < 0.4 {
                        0.2
                    } else {
                        broken(self.key, q)
                    }
                },
            }
            .wall(p, s, [-east * grade, grade, -south * grade], deep, fine);
            f.distance = f.distance.min((room * 0.8).max(0.2 * fine));
        } else {
            f.distance = -deep - 2.;
            f.field = f.distance;
        }
        (f, Some(soil))
    }
}
