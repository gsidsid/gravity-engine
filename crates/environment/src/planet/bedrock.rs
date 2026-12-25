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
    pub rubble: Rubble,
}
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

thread_local! { static NEST: std::cell::RefCell<Nest> = Default::default() }

impl Lie for Cliff {
    fn height(&self, x: f64, z: f64) -> f64 {
        self.debris(x, z)
    }
    fn ground(&self, x: f64, z: f64) -> Ground {
        let e = 1.5;
        let h = self.debris(x, z);
        let (a, b, c, d) = (
            self.debris(x - e, z),
            self.debris(x + e, z),
            self.debris(x, z - e),
            self.debris(x, z + e),
        );
        let r = 9.;
        let round = (self.debris(x - r, z) + self.debris(x + r, z)) * 0.5 - h;
        let cone = rise(h, 1.5, 12.);
        Ground {
            height: h,
            normal: unit([a - b, 2. * e, c - d]),
            crest: (-round / 1.2).clamp(-1., 1.),
            face: rise(h, self.debris_m * 0.35, self.debris_m),
            loose: lerp(0.3, 1., cone),
        }
    }
}

impl Cliff {
    pub fn new(key: Key, height_m: f64, rocks: &[Rock], rest: f64, debris_m: f64) -> Self {
        let mut units = vec![];
        let (mut base, mut n) = (-height_m * 0.6, 0);
        while base < height_m * 1.35 {
            let k = child(child(key, 1), n);
            let rock = rocks[(draw(k, 0) * rocks.len() as f64) as usize % rocks.len()];
            // Weak layers are thin, strong ones thick, over a wide range.
            let d = draw(k, 1);
            let thick =
                height_m * (0.012 + 0.23 * d * d * d + 0.05 * d) * lerp(0.45, 1.5, rock.hard);
            units.push(Unit {
                base,
                top: base + thick,
                rock,
                key: k,
                reach: 0.,
                lean: 0.,
            });
            base += thick;
            n += 1;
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
                reach += (u.top.min(height_m) - u.base) * u.lean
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
        let rubble = Rubble::new(child(key, 71), &shed, 16.);
        Cliff {
            rubble,
            key,
            height_m,
            units,
            dip: [0.05 * (draw(key, 5) - 0.5), 0.03 * draw(key, 6)],
            across,
            rest,
            debris_m,
        }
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
    /// The large form of the wall: distance into the rock, before it breaks.
    fn deep(&self, p: P, s: f64, n: usize) -> f64 {
        let k = self.key;
        let u = &self.units[n];
        let lean = u.lean;
        let out = u.reach + (u.top.min(self.height_m) - s.min(self.height_m)).max(0.) * lean;
        let x = p[0];
        // Bays are round and buttresses sharp: water and frost work in bays.
        let ridge = |q: f64| 1. - 2. * q.abs();
        let wide = noise(child(k, 11), [x / 310., p[1] / 900., 0.3]);
        let mid = ridge(noise(child(k, 12), [x / 120., p[1] / 420., 0.7]));
        let small = ridge(noise(child(k, 13), [x / 43., p[1] / 150., 0.2]));
        // The largest corners are flat-sided, because old cracks set them.
        let block = |k: Key, size: f64, amount: f64| {
            let q = x + 0.3 * size * noise(child(k, 1), [x / size, p[1] / (2.6 * size), 0.4]);
            let (i, a, b) = cell(k, q, size);
            let t = (q - a) / (b - a);
            let turn = draw(k, 3 * i + 1) - 0.5;
            amount * (draw(k, 3 * i) - 0.5 + 1.1 * turn * (t - 0.5))
        };
        let mut face = out
            + 62. * wide
            + 17. * mid
            + 5. * small
            + block(child(k, 8), 88., 19.)
            + block(child(k, 9), 31., 7.);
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
        smin(
            (face - p[2]) * grade,
            (rim - p[1]) * 0.93,
            5. + 4. * noise(child(k, 19), [x / 60., 0., 0.]),
        )
    }
    /// How shattered the rock is here: large sound panels, broken belts.
    fn broken(&self, p: P) -> f64 {
        let q = noise(child(self.key, 21), [p[0] / 74., p[1] / 47., p[2] / 74.])
            + 0.45 * noise(child(self.key, 22), [p[0] / 23., p[1] / 17., p[2] / 23.]);
        rise(q, -0.25, 0.42)
    }
    /// Foot of the wall: height of the debris surface.
    pub fn debris(&self, x: f64, z: f64) -> f64 {
        let k = self.key;
        let fan = noise(child(k, 31), [x / 190., 0.4, 0.])
            + 0.3 * noise(child(k, 32), [x / 74., 0.4, 0.]);
        let head = self.debris_m * (1. + 0.8 * fan);
        let s = self.level([x, head, 0.]);
        let n = self.unit_at(s);
        let u = &self.units[n];
        let wall = u.reach
            + (u.top - s).max(0.) * u.lean
            + 62. * noise(child(k, 11), [x / 310., head / 900., 0.3]);
        let run = z - wall;
        let cone = head - self.rest * run;
        let floor = 0.012 * run
            + 2.4 * noise(child(k, 33), [x / 64., 0., z / 64.])
            + 0.5 * noise(child(k, 34), [x / 13., 0., z / 13.]);
        -smin(-cone, -floor, 16.)
    }

    pub fn solid(&self, p: P, fine: f64) -> Found {
        let s = self.level(p);
        let n = self.unit_at(s);
        let big = self.deep(p, s, n);
        let mut f = Found {
            distance: -big,
            kind: 0,
            key: 0,
            unit: n,
            bed: 0,
            deep: big,
        };
        if big.abs() < 7. {
            f = self.wall(p, s, n, big, fine)
        } else {
            f.distance = -big + 5. * big.signum()
        }
        let ground = p[1] - self.debris(p[0], p[2]);
        let slack = 0.77 * ground;
        if slack >= 14. {
            f.distance = f.distance.min(slack - 12.);
            return f;
        }
        if slack < f.distance + 14. {
            let h = NEST.with(|n| self.rubble.near(&mut n.borrow_mut(), self, p, fine));
            let d = Found {
                distance: h.distance,
                kind: if h.kind == Kind::Soil { 1 } else { 2 },
                key: h.key,
                unit: h.rock,
                ..f
            };
            if d.distance < f.distance {
                f = d
            }
        }
        f
    }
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
        let n = self.unit_at(s);
        let u = &self.units[n];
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
        let bed = 0.16 * u.rock.bed_m.min(1.6) * (draw(kb, 4) - 0.6);
        let gone = 0.42 * weak * weak;
        let off = bed + 0.03 * thick * (draw(id, 1) - 0.5)
            - if h < gone {
                thick * (0.25 + 0.75 * draw(id, 2))
            } else {
                0.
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
    fn wall(&self, p: P, s: f64, n: usize, big: f64, fine: f64) -> Found {
        let k = self.key;
        let mut weak = self.broken(p);
        if self.units[n].lean > 0.4 {
            weak = 0.15
        }
        let q = [
            p[0] * self.across[0][0] + p[2] * self.across[0][1],
            p[0] * self.across[1][0] + p[2] * self.across[1][1],
            s,
        ];
        let own = [
            self.piece(0, q, weak),
            self.piece(1, q, weak),
            self.piece(2, q, weak),
        ];
        let u = &self.units[own[2].unit];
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
            unit: own[2].unit.max(n.min(own[2].unit)),
            bed: own[2].bed,
            deep: big,
        };
        if d.abs() > 1.2 {
            best.distance = d * 0.7;
            return best;
        }
        let kr = child(k, 61);
        let g = u.rock.grain_m;
        // Coarse waves of the break, then steps, then grain.
        d -= g * 2.6 * rough(kr, [p[0], s * 1.6, p[2]], 2.6, fine, 0.55);
        // Shell-shaped scars where flakes left: flat inside, a sharp rim.
        let shell = noise(child(k, 62), [p[0] / 1.9, p[1] / 1.4, p[2] / 1.9])
            + 0.3 * noise(child(k, 67), [p[0] / 0.5, p[1] / 0.4, p[2] / 0.5]);
        d += g * 1.5 * (rise(shell, 0.12, 0.17) + rise(shell, 0.34, 0.38)) * (0.35 + weak);
        // Thin layers etched by weather, only where the rock is layered.
        let sheet = noise(
            child(u.key, 63),
            [p[0] / 14., s / (u.rock.bed_m * 0.11).min(0.3), p[2] / 14.],
        ) + 0.5 * noise(child(u.key, 68), [p[0] / 5., s / 0.045, p[2] / 5.]);
        d += 0.03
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
        best.distance = d * 0.7;
        best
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
                for i in ci - 1..=ci + 1 {
                    for j in cj - 1..=cj + 1 {
                        let key = child(child(kc, i), j);
                        let c = [
                            (i as f64 + 0.15 + 0.7 * draw(key, 1)) * pitch,
                            (j as f64 + 0.15 + 0.7 * draw(key, 2)) * pitch,
                        ];
                        // Stones come down in tongues, and large ones roll furthest.
                        let tongue = noise(child(k, 2), [c[0] / 19., 0., c[1] / 47.])
                            + 0.5 * noise(child(k, 3), [c[0] / 5., 0., c[1] / 8.]);
                        let share = match class {
                            0 => 0.05,
                            1 => 0.09,
                            2 => 0.15,
                            3 => 0.24,
                            4 => 0.33,
                            _ => 0.55,
                        };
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
                        let half = 0.5 * size * (0.55 + 0.45 * draw(key, 4));
                        let (dx, dz) = (p[0] - c[0], p[2] - c[1]);
                        if dx * dx + dz * dz > half * half * 2.4 + 0.3 * size * size {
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
