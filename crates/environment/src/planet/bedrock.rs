//! Rock as a solid. `solid` gives a distance to its surface, below zero inside.
//! Beds and cracks divide the rock into blocks, blocks fall where support is
//! weak, and what fell lies at the foot. Heights use + - * / sqrt and floor
//! only, so host and browser agree. `fine` is the smallest size that matters
//! to the caller: 5 cm for contact, a pixel for a picture.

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
    let f = [p[0].floor(), p[1].floor(), p[2].floor()];
    let (i, j, l) = (f[0] as i64, f[1] as i64, f[2] as i64);
    let (x, y, z) = (p[0] - f[0], p[1] - f[1], p[2] - f[2]);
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
        let mut rock =
            self.rocks[(draw(key, 0) * self.rocks.len() as f64) as usize % self.rocks.len()];
        // Weak layers thicker than this would be a hill, not part of a wall.
        if rock.hard < 0.4 && cut(i + 1) - cut(i) > 24. {
            for r in self.rocks {
                if r.hard > rock.hard {
                    rock = *r
                }
            }
        }
        Unit {
            base: cut(i),
            top: cut(i + 1),
            rock,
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
}
const CHUTE: f64 = 57.;
/// Chutes are known this many spacings to each side of the middle.
const REACH: i64 = 70;
/// Names the block a point belongs to, for its colour and age.
#[derive(Clone, Copy, Default)]
pub struct Found {
    pub distance: f64,
    pub kind: u8,
    pub key: Key,
    pub unit: usize,
    pub bed: i64,
    pub deep: f64,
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

/// How sound rock breaks along its beds and cracks, whatever shape it has.
struct Breaks<'a> {
    key: Key,
    across: [[f64; 2]; 2],
    /// Level about which the cracks lean.
    middle: f64,
    layer: &'a dyn Fn(f64) -> (usize, Unit),
}
impl Breaks<'_> {
    /// Offset of the face at one scale of breaking, and the box it holds for.
    fn piece(&self, scale: usize, q: P, weak: f64) -> Piece {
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
            return Piece {
                off,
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
        Piece {
            off,
            id,
            lo: [a0, b0, s0],
            hi: [a1, b1, s1],
            wear,
            open,
            unit: n,
            bed: l,
        }
    }
    fn wall(&self, p: P, s: f64, weak: f64, big: f64, fine: f64) -> Found {
        let k = self.key;
        let q = [
            p[0] * self.across[0][0] + p[2] * self.across[0][1],
            p[0] * self.across[1][0] + p[2] * self.across[1][1],
            s,
        ];
        // Old strain bent the cracks. Each layer has its own lean, and a crack
        // turns a little at every size.
        let bend =
            |i: i64, size: f64| noise(child(k, 200 + i), [p[0] / size, p[1] / size, p[2] / size]);
        let lean = 0.42 * noise(child(k, 210), [p[0] / 150., s / 34., p[2] / 150.]);
        let q = [
            q[0] + lean * (s - self.middle) * 0.25
                + 1.5 * bend(0, 17.)
                + 0.34 * bend(1, 3.4)
                + 0.07 * bend(2, 0.7),
            q[1] - 0.2 * lean * (s - self.middle)
                + 1.5 * bend(3, 19.)
                + 0.34 * bend(4, 3.9)
                + 0.07 * bend(5, 0.8),
            q[2] + 0.75 * bend(6, 21.) + 0.2 * bend(7, 3.1) + 0.05 * bend(8, 0.6),
        ];
        let own = [
            self.piece(0, q, weak),
            self.piece(1, q, weak),
            self.piece(2, q, weak),
        ];
        let u = (self.layer)(s).1;
        let sum = own[0].off + own[1].off + own[2].off;
        let mut d = -(big + sum);
        for (scale, o) in own.iter().enumerate() {
            let mut gap = 1e9f64;
            for axis in 0..3 {
                let (down, up) = (q[axis] - o.lo[axis], o.hi[axis] - q[axis]);
                let to = down.min(up);
                gap = gap.min(to);
                if to > d.abs() + 1.5 {
                    continue;
                }
                let mut r = q;
                r[axis] += if down < up { -down - 1e-6 } else { up + 1e-6 };
                let other = self.piece(scale, r, weak);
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
            // Cracks gape by chance, most are closed, all close with depth.
            if o.open > fine * 0.3 {
                d = d.max((o.open - gap).min(o.open * 14. + d))
            }
        }
        let mut best = Found {
            distance: d,
            kind: 0,
            key: own[2].id,
            unit: own[2].unit,
            bed: own[2].bed,
            deep: big,
        };
        if d.abs() > 1.2 {
            best.distance = d * 0.62;
            return best;
        }
        let kr = child(k, 61);
        let g = u.rock.grain_m;
        // Coarse waves of the break, then steps, then grain.
        d -= g * 2.6 * rough(kr, [p[0], s * 1.6, p[2]], 2.6, fine, 0.55);
        // A break runs from grain to grain and leaves small planes that meet in
        // edges, larger ones where the rock is sound.
        if d.abs() < 0.6 {
            let q = [p[0], s * 1.25, p[2]];
            d -= g
                * (4.2 * facet(child(k, 70), q, 1.3) + 1.9 * facet(child(k, 71), q, 0.41))
                * (0.45 + 0.8 * weak);
            if fine < 0.03 {
                d -= g * 0.8 * facet(child(k, 72), q, 0.13);
            }
        }
        // Shell-shaped scars where flakes left: flat inside, a sharp rim.
        let shell = noise(child(k, 62), [p[0] / 1.9, p[1] / 1.4, p[2] / 1.9])
            + 0.3 * noise(child(k, 67), [p[0] / 0.5, p[1] / 0.4, p[2] / 0.5]);
        d += g * 1.5 * (rise(shell, 0.12, 0.17) + rise(shell, 0.34, 0.38)) * (0.35 + weak);
        // Thin layers etched by weather, only where the rock is layered.
        let sheet = noise(
            child(u.key, 63),
            [p[0] / 14., s / (u.rock.bed_m * 0.11).min(0.3), p[2] / 14.],
        ) + 0.25 * noise(child(u.key, 68), [p[0] / 5., s / 0.045, p[2] / 5.]);
        d += 0.022
            * sheet
            * rise(
                noise(child(k, 69), [p[0] / 16., s / 7., p[2] / 16.]),
                -0.35,
                0.3,
            );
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
        best.distance = d * 0.62;
        best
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
        let mut cliff = Cliff {
            key,
            height_m,
            units,
            dip: [0.05 * (draw(key, 5) - 0.5), 0.03 * draw(key, 6)],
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
                cliff.front(c[0], c[2], cliff.out(n, s)).0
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
            + 1.6 * noise(child(self.key, 7), [p[0] / 210., 0.5, p[2] / 210.])
    }
    pub fn unit_at(&self, s: f64) -> usize {
        self.units
            .partition_point(|u| u.top <= s)
            .min(self.units.len() - 1)
    }
    /// How far a layer's face stands out at level `s`.
    fn out(&self, n: usize, s: f64) -> f64 {
        let u = &self.units[n];
        u.reach + (u.top.min(self.height_m) - s.min(self.height_m)).max(0.) * u.lean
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
        let out = self.out(n, s);
        let x = p[0];
        let (mut face, blocks) = self.front(x, p[1], out);
        // Master cracks run through every layer and widen into chimneys.
        let (i, a, b) = cell(
            child(k, 14),
            x + 0.35 * p[2] + 5. * noise(child(k, 15), [x / 70., p[1] / 95., 0.]),
            58.,
        );
        let near = (x + 0.35 * p[2] - a).abs().min((b - x - 0.35 * p[2]).abs());
        let open = draw(
            child(k, 16),
            if (x + 0.35 * p[2] - a).abs() < near + 1e-9 {
                i
            } else {
                i + 1
            },
        );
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
                room = room.min(gap.max(-big - more))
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
            beside(s - top, self.out(m, top) - out)
        }
        for m in n + 1..self.units.len() {
            let base = self.units[m].base;
            if base - s > -big + 4. {
                break;
            }
            beside(base - s, self.out(m, base) - out)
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
            kind: 0,
            key: 0,
            unit: n,
            bed: 0,
            deep: big,
        };
        if big.abs() < 7. {
            let weak = if self.units[n].lean > 0.4 {
                0.15
            } else {
                broken(self.key, p)
            };
            let layer = |s: f64| {
                let n = self.unit_at(s);
                (n, self.units[n])
            };
            f = Breaks {
                key: self.key,
                across: self.across,
                middle: self.height_m * 0.5,
                layer: &layer,
            }
            .wall(p, s, weak, big, fine)
        } else {
            f.distance = -big + 5. * big.signum()
        }
        // Never claim more room than there is up to the next block's side.
        if f.distance > 0. {
            f.distance = f.distance.min((room - 2.).max(0.06 + 2. * fine))
        }
        let ground = p[1] - self.debris(p[0], p[2]);
        let slack = 0.77 * ground;
        if slack >= 14. {
            f.distance = f.distance.min(slack - 12.);
            return f;
        }
        if slack < f.distance + 14. {
            let mut d = Found {
                distance: slack.max(-1e9),
                kind: 1,
                key: 0,
                ..f
            };
            if slack > -4. {
                self.stones(p, ground, fine, &mut d)
            }
            if d.distance < f.distance {
                f = d
            }
        }
        f
    }
    /// Debris: many small pieces and few large ones, each a broken block.
    fn stones(&self, p: P, ground: f64, fine: f64, best: &mut Found) {
        let k = child(self.key, 71);
        // Matrix between the stones: sand and grit.
        best.distance -= 0.05 * rough(child(k, 1), p, 0.9, fine, 0.6);
        let (mut size, mut class) = (13., 0);
        while size > fine * 2.5 && class < 16 {
            if ground < size * 1.3 {
                let pitch = size * 1.75;
                let (ci, cj) = ((p[0] / pitch).floor() as i64, (p[2] / pitch).floor() as i64);
                let kc = child(k, 100 + class);
                let share = match class {
                    0 => 0.05,
                    1 => 0.09,
                    2 => 0.15,
                    3 => 0.24,
                    4 => 0.33,
                    _ => 0.55,
                };
                for i in ci - 1..=ci + 1 {
                    for j in cj - 1..=cj + 1 {
                        let key = child(child(kc, i), j);
                        let c = [
                            (i as f64 + 0.15 + 0.7 * draw(key, 1)) * pitch,
                            (j as f64 + 0.15 + 0.7 * draw(key, 2)) * pitch,
                        ];
                        let half = 0.5 * size * (0.55 + 0.45 * draw(key, 4));
                        let (dx, dz) = (p[0] - c[0], p[2] - c[1]);
                        if dx * dx + dz * dz > half * half * 2.4 + 0.3 * size * size
                            || draw(key, 3) > share * 4.5
                        {
                            continue;
                        }
                        // Stones come down in tongues, and large ones roll furthest.
                        let tongue = noise(child(k, 2), [c[0] / 19., 0., c[1] / 47.])
                            + 0.5 * noise(child(k, 3), [c[0] / 5., 0., c[1] / 8.]);
                        // Debris is thick on the cones and thins out on the flat. Large
                        // pieces carry most speed, so they lie furthest out.
                        let h = self.debris(c[0], c[1]);
                        let cone = rise(h, 1.5, 12.);
                        let sort = if class < 4 {
                            1.5 - cone
                        } else {
                            0.25 + 0.9 * cone
                        };
                        if draw(key, 3) > share * sort * (1. + 1.7 * tongue) {
                            continue;
                        }
                        let y = h + half * (0.6 * draw(key, 5) - 0.33);
                        let q = [dx, p[1] - y, dz];
                        let far = dot(q, q).sqrt() - half * 1.25;
                        if far > best.distance {
                            continue;
                        }
                        let d = if far > half {
                            far
                        } else {
                            stone(key, q, half, fine)
                        };
                        if d < best.distance {
                            *best = Found {
                                distance: d,
                                kind: 2,
                                key,
                                ..*best
                            }
                        }
                    }
                }
            } else {
                best.distance = best.distance.min(0.77 * ground - 0.65 * size)
            }
            size *= 0.56;
            class += 1;
        }
    }
}

/// One stone around the origin. It was a block between beds and cracks, lost
/// corners on the way, and is as rough as the rock it came from.
pub fn stone(key: Key, p: P, half: f64, fine: f64) -> f64 {
    // Lies on its broad side, tipped by chance.
    let up = unit([0.9 * (draw(key, 11) - 0.5), 1., 0.9 * (draw(key, 12) - 0.5)]);
    let side = unit(cross(up, [draw(key, 13) - 0.5, 0.1, draw(key, 14) - 0.5]));
    let q = [dot(p, side), dot(p, up), dot(p, cross(side, up))];
    // Slabs, blades, blocks and splinters: any proportion, few extreme ones.
    let long = [
        1.,
        0.26 + 0.62 * draw(key, 15) * (0.4 + 0.6 * draw(key, 16)),
        0.42 + 0.55 * draw(key, 17),
    ];
    let (mut a, mut b) = (-1e9f64, -1e9f64);
    let mut cut = |n: P, h: f64| {
        let d = dot(n, q) - h * half;
        if d > a {
            b = a;
            a = d
        } else if d > b {
            b = d
        }
    };
    for i in 0..6 {
        let (axis, sign) = (i / 2, if i % 2 == 0 { 1. } else { -1. });
        let t = |n: i64| 0.42 * (draw(key, 20 + i as i64 * 4 + n) - 0.5);
        let mut n = [t(0), t(1), t(2)];
        n[axis] += sign;
        cut(
            unit(n),
            long[axis] * (0.78 + 0.22 * draw(key, 23 + i as i64 * 4)),
        );
    }
    let breaks = 4 + (5. * draw(key, 18)) as i64;
    for i in 0..breaks {
        let r = |n: i64| 2. * draw(key, 60 + i * 4 + n) - 1.;
        let n = unit([r(0), r(1), r(2)]);
        // A break takes off a corner of the block, not its middle.
        let corner = n[0].abs() * long[0] + n[1].abs() * long[1] + n[2].abs() * long[2];
        cut(n, corner * (0.55 + 0.3 * draw(key, 63 + i * 4)));
    }
    let worn = half * (0.015 + 0.16 * draw(key, 19) * draw(key, 19) * draw(key, 19));
    let edge = a - b;
    let mut d = -smin(-a, -b, worn * 4.);
    if d.abs() > half * 0.3 {
        return d;
    }
    // Edges are chipped, faces are stepped and grainy.
    let k = child(key, 99);
    let chip = noise(
        child(k, 1),
        [
            q[0] / (0.23 * half),
            q[1] / (0.23 * half),
            q[2] / (0.23 * half),
        ],
    );
    d += half * 0.075 * rise(chip, 0.05, 0.6) * (1. - rise(edge, 0., 0.24 * half));
    let steps = noise(
        child(k, 2),
        [
            q[0] / (0.7 * half),
            q[1] / (0.16 * half),
            q[2] / (0.7 * half),
        ],
    );
    d -= half * 0.022 * steps;
    let grain = 0.014 * half.sqrt().min(1.3);
    d -= grain * 1.5 * rough(child(k, 3), q, (0.8 * half).min(0.9), fine, 0.6);
    // A crack or two that did not go through.
    let n = unit([
        draw(key, 91) - 0.5,
        0.35 * (draw(key, 92) - 0.5),
        draw(key, 93) - 0.5,
    ]);
    let line = (dot(n, q) - half * 0.5 * (draw(key, 94) - 0.5)
        + 0.05
            * half
            * noise(
                child(k, 4),
                [
                    q[0] / (0.4 * half),
                    q[1] / (0.4 * half),
                    q[2] / (0.4 * half),
                ],
            ))
    .abs();
    if draw(key, 95) < 0.45 {
        d += half * 0.035 * (1. - rise(line, 0., 0.03 * half))
    }
    d * 0.85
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
    /// `fine` as in `Cliff::solid`. Kind 0 is rock, 1 is soil and scree.
    pub fn solid(&self, p: P, fine: f64) -> Found {
        let [height, east, south] = (self.ground)(p[0], p[2]);
        let slope = (east * east + south * south).sqrt();
        let grade = 1. / (1. + slope * slope).sqrt();
        let big = (height - p[1]) * grade;
        let mut f = Found {
            distance: -big,
            kind: 1,
            deep: big,
            ..Default::default()
        };
        if big.abs() > 9. {
            f.distance = 0.6 * (-big + 6. * big.signum());
            return f;
        }
        let o = |i: usize| self.origin[i] + p[0] * self.axes[0][i] + p[2] * self.axes[2][i];
        let place = [o(0), o(1), o(2)];
        let shift = self.column.level(place, 0.);
        let s = p[1] + shift;
        // Soil slides off steep rock and gathers in hollows.
        let hold = noise(child(self.key, 301), [p[0] / 37., p[1] / 37., p[2] / 37.])
            + 0.5 * noise(child(self.key, 302), [p[0] / 9., p[1] / 9., p[2] / 9.]);
        let bare = rise(slope + 0.28 * hold, 0.62, 1.05);
        let soil = -big + 2.6 * bare + 0.12 * rough(child(self.key, 303), p, 6., fine, 0.55);
        let u = self.column.unit(s);
        // Strong layers stand out, weak ones lie back below them.
        let stand = |u: &Unit| 3.4 * (u.rock.hard - 0.85) * bare;
        let own = stand(&u);
        let mut room = 1e9f64;
        for (gap, level) in [(s - u.base, u.base - 1e-3), (u.top - s, u.top + 1e-3)] {
            if gap < 12. {
                let other = stand(&self.column.unit(level));
                if other > own {
                    room = room.min(gap.max(-big - other - 2.))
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
        let layer = |s: f64| (0, self.column.unit(s));
        let deep = big + own - 2.2 * (1. - bare);
        let weak = if u.rock.hard < 0.4 {
            0.2
        } else {
            broken(self.key, p)
        };
        if deep > -8. && soil > -1. {
            f = Breaks {
                key: self.key,
                across: cracks,
                middle: self.column.level(self.origin, 0.),
                layer: &layer,
            }
            .wall(p, s, weak, deep, fine);
            f.distance = f.distance.min(room.max(0.06 + 2. * fine));
        } else {
            f.distance = -deep - 2.;
        }
        if soil * 0.8 < f.distance {
            f = Found {
                distance: soil * 0.8,
                kind: 1,
                key: 0,
                ..f
            }
        }
        f
    }
}
