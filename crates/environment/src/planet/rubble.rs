//! Loose rock. Every stone is a pure function of a seed and a place, from
//! blocks the size of a house down to grit. A stone was a block between beds
//! and cracks, broke on the way down, and rests on the ground or on a larger
//! stone. Heights use + - * / sqrt and floor only.
//!
//! One query looks at `CLASSES` sizes x 4 cells x `HEAP` bounding spheres at
//! most, and draws `DETAIL` stones in full at most. `Nest` remembers built
//! stones and never changes a result. A
//! stone rests on larger ones, so the first query in a new place also builds
//! up to 6 x 6 cells of each size.
use super::bedrock::{
    Key, P, Rock, child, cross, dot, down, draw, lerp, mixed, noise, rise, rough, unit,
};
use std::sync::atomic::{AtomicU64, Ordering};

/// What the terrain knows about a place.
#[derive(Clone, Copy, Debug)]
pub struct Ground {
    pub height: f64,
    pub normal: P,
    /// -1 in a chute or hollow, 1 on a ridge.
    pub crest: f64,
    /// 1 right below or on a standing wall, 0 far from one.
    pub face: f64,
    /// 0 bare rock or clean soil, 1 a deep pile of debris.
    pub loose: f64,
}
/// The surface that stones lie on. `height` must equal `ground().height`.
pub trait Lie {
    fn height(&self, x: f64, z: f64) -> f64;
    fn ground(&self, x: f64, z: f64) -> Ground;
}

/// Each size is this much smaller than the one before.
const RATIO: f64 = 0.56;
pub const CLASSES: usize = 18;
/// Most stones that one cell holds: a stone and pieces that broke off it.
pub const HEAP: usize = 5;
/// Most stones that get their full broken surface in one query.
pub const DETAIL: usize = 4;
/// How many more small stones lie beside a large one than on average.
const NEAR: f64 = 2.4;
const CUTS: usize = 14;
const SLOTS: usize = 1 << 13;
static STAMP: AtomicU64 = AtomicU64::new(1);

/// One built stone. Its shape is `CUTS` planes at most, two notches, and the
/// roughness that `Stone::broken` adds.
#[derive(Clone)]
// The first 64 bytes decide whether a stone matters to a point.
#[repr(C, align(64))]
pub struct Stone {
    pub key: Key,
    pub centre: P,
    pub half: f64,
    reach: f64,
    grain: f64,
    pub rock: usize,
    axes: [P; 3],
    cuts: [[f64; 4]; CUTS],
    count: usize,
    notch: [[[f64; 4]; 2]; 2],
    crack: [[f64; 4]; 2],
    worn: f64,
    pits: f64,
    sheets: f64,
    /// Snow that lies on a block of ice rounds its upper edges over this many
    /// metres. Zero for rock.
    snow: f64,
}

/// How a stone came to lie.
#[derive(Clone, Copy)]
pub struct Rest {
    pub foot: P,
    /// Up from the ground below it. Thin stones lie across this.
    pub flat: P,
    /// Share below the ground.
    pub sunk: f64,
    /// Wear on the way: 0 fresh, 1 far.
    pub travel: f64,
}

/// A line of random heights joined by straight pieces.
fn fold(k: Key, t: f64) -> f64 {
    let i = down(t);
    let h = |i: i64| {
        (mixed(k ^ (i as u64).wrapping_mul(0x9e3779b97f4a7c15)) >> 11) as f64 / 4503599627370496.
            - 1.
    };
    lerp(h(i), h(i + 1), t - i as f64)
}
/// Flat facets that meet in sharp edges, as in a fresh break. About -1..1.
fn facets(k: Key, turn: usize, q: P, size: f64) -> f64 {
    const TURN: [[P; 3]; 3] = [
        [
            [0.802, 0.267, 0.534],
            [-0.488, 0.814, 0.315],
            [0.182, -0.571, 0.8],
        ],
        [
            [0.36, 0.48, -0.8],
            [0.7, -0.7, 0.141],
            [0.577, 0.211, 0.789],
        ],
        [
            [-0.27, 0.95, 0.156],
            [0.905, 0.302, -0.301],
            [0.333, 0.244, 0.911],
        ],
    ];
    let d = &TURN[turn % 3];
    let at = |n: usize, s: f64| {
        fold(
            k.rotate_left(17 * n as u32 + 5),
            dot(d[n], q) / (size * s) + 0.37 * n as f64,
        )
    };
    (at(0, 1.) + at(1, 0.83) + at(2, 1.21)) * 0.55
}
/// Turns the cells of the grit so that no row of them shows.
const GRIT: [P; 3] = [
    [0.802, 0.267, 0.534],
    [-0.534, 0.744, 0.401],
    [-0.290, -0.612, 0.735],
];
/// Round holes, at most one in each cell of space. 0 outside, 1 at the bottom.
fn pit(k: Key, q: P, size: f64, share: f64) -> f64 {
    let f = [down(q[0] / size), down(q[1] / size), down(q[2] / size)];
    let c = child(child(child(k, f[0]), f[1]), f[2]);
    if draw(c, 0) > share {
        return 0.;
    }
    let r = draw(c, 1);
    let r = 0.12 + 0.36 * r * r;
    let v: P = std::array::from_fn(|a| {
        q[a] / size - f[a] as f64 - r - (1. - 2. * r) * draw(c, 2 + a as i64)
    });
    let l = dot(v, v) / (r * r);
    if l >= 1. {
        0.
    } else {
        (1. - l).sqrt() * r * size
    }
}
/// Angular crumbs, at most one in each cell of space. 0 outside, highest in
/// the middle.
fn crumb(k: Key, q: P, size: f64, share: f64) -> f64 {
    let f = [down(q[0] / size), down(q[1] / size), down(q[2] / size)];
    let c = child(child(child(k, f[0]), f[1]), f[2]);
    if draw(c, 0) > share {
        return 0.;
    }
    let v: P = std::array::from_fn(|a| {
        q[a] / size - f[a] as f64 - 0.5 - 0.16 * (draw(c, 2 + a as i64) - 0.5)
    });
    let mut out = 0f64;
    // Three askew pairs of faces, each pair with its own width.
    for i in 0..3 {
        let n: P = std::array::from_fn(|a| {
            if a == i {
                1.
            } else {
                0.9 * (draw(c, 6 + 3 * i as i64 + a as i64) - 0.5)
            }
        });
        out = out.max(dot(n, v).abs() / (0.16 + 0.2 * draw(c, 16 + i as i64)));
    }
    // The top is flat and the sides are steep.
    (2. * (1. - out)).clamp(0., 0.7) * 0.4 * size * (0.4 + 0.6 * draw(c, 1))
}
/// How far soil and grit climb around a stone.
fn bank(half: f64) -> f64 {
    (0.22 * half).min(0.16)
}
fn smax(a: f64, b: f64, r: f64) -> f64 {
    let h = (r - (a - b).abs()).max(0.);
    a.max(b) + h * h * 0.25 / r
}
fn plane(c: &[f64; 4], q: P) -> f64 {
    c[0] * q[0] + c[1] * q[1] + c[2] * q[2] - c[3]
}

impl Stone {
    pub fn new(key: Key, rock: usize, r: &Rock, half: f64, rest: Rest) -> Self {
        let Rest {
            foot,
            flat,
            sunk,
            travel,
        } = rest;
        // Beds limit the thickness and cracks the width of what can fall.
        let d = |n: i64| draw(key, n);
        let thick = (r.bed_m / (2. * half)).min(1.);
        let long = [
            1.,
            (0.24 + 0.7 * d(15) * (0.45 + 0.55 * d(16)))
                .min(thick)
                .max(0.1),
            0.4 + 0.58 * d(17),
        ];
        let tip = 0.75 * d(10) * d(10);
        let up = unit([
            flat[0] + tip * (d(11) - 0.5),
            flat[1],
            flat[2] + tip * (d(12) - 0.5),
        ]);
        let side = unit(cross(up, unit([d(13) - 0.5, 0.05, d(14) - 0.5])));
        let axes = [side, up, cross(side, up)];
        let mut cuts = [[0.; 4]; CUTS];
        let mut count = 0;
        for i in 0..6 {
            let (axis, sign) = (i / 2, if i % 2 == 0 { 1. } else { -1. });
            // Bed planes stay nearly parallel, other breaks run askew.
            let skew = if axis == 1 { 0.3 } else { 0.85 };
            let mut n: P = std::array::from_fn(|a| skew * (d(20 + i as i64 * 4 + a as i64) - 0.5));
            n[axis] += sign;
            let n = unit(n);
            cuts[count] = [
                n[0],
                n[1],
                n[2],
                long[axis] * half * (0.72 + 0.28 * d(23 + i as i64 * 4)),
            ];
            count += 1;
        }
        for i in 0..3 + (6. * d(18)) as i64 {
            let n = unit(std::array::from_fn(|a| {
                (2. * d(60 + i * 4 + a as i64) - 1.) / long[a].max(0.3)
            }));
            let corner = n[0].abs() * long[0] + n[1].abs() * long[1] + n[2].abs() * long[2];
            cuts[count] = [
                n[0],
                n[1],
                n[2],
                corner * half * (0.5 + 0.34 * d(63 + i * 4)),
            ];
            count += 1;
        }
        // A piece broke out between two planes and left a step.
        let notch = std::array::from_fn(|i| {
            let i = 100 + 20 * i as i64;
            let a: P = std::array::from_fn(|a| (2. * d(i + a as i64) - 1.) / long[a].max(0.25));
            let a = unit(a);
            let b = unit(cross(a, std::array::from_fn(|c| d(i + 4 + c as i64) - 0.5)));
            let corner = a[0].abs() * long[0] + a[1].abs() * long[1] + a[2].abs() * long[2];
            let there = if d(i + 9) < 0.7 {
                corner * half * (0.36 + 0.3 * d(i + 8))
            } else {
                9. * half
            };
            [
                [a[0], a[1], a[2], there],
                [b[0], b[1], b[2], half * 0.5 * (d(i + 10) - 0.6)],
            ]
        });
        let crack = std::array::from_fn(|i| {
            let i = 150 + 10 * i as i64;
            let n = unit([d(i) - 0.5, 0.5 * (d(i + 1) - 0.5), d(i + 2) - 0.5]);
            [
                n[0],
                n[1],
                n[2],
                if d(i + 4) < 0.5 {
                    half * 0.8 * (d(i + 3) - 0.5)
                } else {
                    9. * half
                },
            ]
        });
        // Most breaks are fresh. A third or more lay long enough to lose their
        // edges, more of them where nothing new falls.
        let w = d(19);
        let old = rise(d(8), 0.72 - travel, 1.);
        let worn =
            half * (0.004 + 0.03 * w * w * w + (0.05 + 0.09 * w) * old + 0.05 * r.dissolves * d(9));
        let lift = long[1] * half * (0.92 - 2. * sunk);
        let centre = std::array::from_fn(|a| foot[a] + flat[a] * lift);
        let reach = half
            * (long[0] * long[0] + long[1] * long[1] + long[2] * long[2])
                .sqrt()
                .min(1.25);
        Stone {
            key,
            rock,
            centre,
            half,
            axes,
            reach,
            cuts,
            count,
            notch,
            crack,
            worn,
            grain: r.grain_m,
            pits: r.dissolves,
            sheets: (1. - r.bed_m / 6.).clamp(0., 1.),
            snow: 0.,
        }
    }
    /// How far the plain block reaches from its centre along a line in its own
    /// frame, in lengths of `way`, and the way its side faces there.
    pub fn ray(&self, way: P) -> (f64, P) {
        let mut found = (f64::INFINITY, [0., 1., 0.]);
        for c in &self.cuts[..self.count] {
            let rate = c[0] * way[0] + c[1] * way[1] + c[2] * way[2];
            if rate > 1e-9 && c[3] / rate < found.0 {
                found = (c[3] / rate, [c[0], c[1], c[2]]);
            }
        }
        found
    }
    /// The highest point straight above or below `x`, `z`, and the way it faces.
    fn top(&self, x: f64, z: f64) -> Option<(f64, P)> {
        let v = [x - self.centre[0], 0., z - self.centre[2]];
        if v[0] * v[0] + v[2] * v[2] > self.reach * self.reach {
            return None;
        }
        let (q, u) = (
            self.local(v),
            [self.axes[0][1], self.axes[1][1], self.axes[2][1]],
        );
        let (mut low, mut high, mut face) = (-1e9f64, 1e9f64, [0., 1., 0.]);
        for c in &self.cuts[..self.count] {
            let (rate, at) = (c[0] * u[0] + c[1] * u[1] + c[2] * u[2], plane(c, q));
            if rate > 1e-9 {
                if -at / rate < high {
                    high = -at / rate;
                    face = [c[0], c[1], c[2]]
                }
            } else if rate < -1e-9 {
                low = low.max(-at / rate)
            } else if at > 0. {
                return None;
            }
        }
        if low >= high {
            return None;
        }
        let a = &self.axes;
        Some((
            self.centre[1] + high,
            std::array::from_fn(|i| a[0][i] * face[0] + a[1][i] * face[1] + a[2][i] * face[2]),
        ))
    }
    fn local(&self, v: P) -> P {
        [
            dot(v, self.axes[0]),
            dot(v, self.axes[1]),
            dot(v, self.axes[2]),
        ]
    }
    /// Distance to the sides of a block of ice and to what lies on top of it.
    fn sides(&self, q: P) -> (f64, f64) {
        let (mut side, mut roof) = (-1e9f64, -1e9f64);
        for c in &self.cuts[..self.count] {
            let d = plane(c, q);
            if c[1] > 0.6 {
                roof = roof.max(d)
            } else {
                side = side.max(d)
            }
        }
        (side, roof)
    }
    /// Distance to the plain block, and how far the nearest edge is.
    fn block(&self, q: P) -> (f64, f64) {
        if self.snow > 0. {
            let (side, roof) = self.sides(q);
            return (smax(side, roof, self.snow), (side - roof).abs());
        }
        let (mut a, mut b) = (-1e9f64, -1e9f64);
        for c in &self.cuts[..self.count] {
            let d = plane(c, q);
            if d > a {
                b = a;
                a = d
            } else if d > b {
                b = d
            }
        }
        let mut d = smax(a, b, self.worn * 2.);
        let mut edge = a - b;
        for n in &self.notch {
            let out = plane(&n[0], q).min(plane(&n[1], q));
            edge = edge.min((d - out).abs());
            d = smax(d, out, self.worn * 2.);
        }
        (d, edge)
    }
    /// Most that `broken` moves the surface of the block.
    fn slack(&self) -> f64 {
        (if self.snow > 0. { 0.32 } else { 0.13 }) * self.half + self.grain
    }
    /// Distance with every break, chip, pit, crack and grain down to `fine`.
    fn broken(&self, q: P, fine: f64) -> f64 {
        let (mut d, edge) = self.block(q);
        let (h, k) = (self.half, self.key);
        if d.abs() > self.slack() * 1.6 {
            return d - self.slack() * d.signum();
        }
        // Snow lies smooth in long drifts. The sides below it have torn.
        let (mut tears, mut drifts) = (1., 0.);
        if self.snow > 0. {
            let (side, roof) = self.sides(q);
            drifts = rise(roof - side, -0.6 * self.snow, 0.4 * self.snow);
            tears = 3.2 * (1. - drifts);
            // No crack runs straight. The sides swing in and out with it.
            let bow = 0.45 * h;
            let swing = noise(child(k, 31), [q[0] / bow, q[1] / (2.5 * bow), q[2] / bow]);
            d += 0.1 * h * (1. - drifts) * swing;
            let wide = 2.6 * self.snow + 0.3 * h;
            d += 0.45 * self.snow * drifts * noise(child(k, 30), [q[0] / wide, 0.5, q[2] / wide]);
        }
        // Breaks within breaks. A rough surface is steeper the closer you look.
        let (mut size, mut high, mut n) = (0.95 * h, 0.05 * h, 0);
        // Some faces split clean and others tore.
        let torn = rise(
            noise(
                child(k, 18),
                [q[0] / (0.7 * h), q[1] / (0.7 * h), q[2] / (0.7 * h)],
            ),
            -0.5,
            0.45,
        );
        let young = 1. - 0.65 * (self.worn / (0.16 * h)).min(1.);
        while size > fine * 2. && n < 7 {
            let fade = (size / (fine * 2.) - 1.).min(1.);
            let soft = if n < 2 {
                1.
            } else {
                young * lerp(0.65, 1.3, torn)
            };
            d += tears * high * fade * soft * facets(k.wrapping_add(n as u64 * 0x51), n, q, size);
            size *= 0.41;
            high = (high * 0.55).min(size * self.grain * (3.2 - 0.42 * n as f64));
            n += 1;
        }
        // Flakes split off in sheets and left ledges with sharp rims.
        let mut wide = 0.62 * h;
        for i in 0..2 {
            if wide > fine * 8. && torn > 0. {
                let t = 2.6 * facets(child(k, 24 + i), 1 + i as usize, q, wide);
                let step = down(t) as f64 + rise(t - down(t) as f64, 0., 0.14);
                d += tears * 0.03 * wide * torn * young * (1. - fine * 8. / wide) * step;
            }
            wide *= 0.27;
        }
        // Edges lost flakes on the way down.
        let near = (1. - rise(edge, 0., 0.2 * h)) * (1. - drifts);
        if near > 0. && 0.1 * h > fine {
            let flake =
                facets(child(k, 1), 1, q, 0.21 * h) + 0.5 * facets(child(k, 2), 2, q, 0.08 * h);
            d += 0.05 * h * near * rise(flake, 0.05, 0.4);
        }
        // Thin layers weather in and out on the sides that show them.
        if self.sheets > 0. {
            let wave = 0.012 * h * noise(child(k, 3), [q[0] / (0.6 * h), 0.5, q[2] / (0.6 * h)]);
            let t = (0.09 * h).clamp(0.004, 0.09);
            // Some layers are thick and strong, and most of the face hides them.
            let show = rise(
                noise(
                    child(k, 19),
                    [q[0] / (0.8 * h), q[1] / (0.5 * h), q[2] / (0.8 * h)],
                ),
                -0.1,
                0.5,
            );
            let y = q[1] + wave + 1.7 * t * fold(child(k, 20), q[1] / (3.1 * t));
            if t > fine && show > 0. {
                d += 0.24 * t * show * self.sheets * fold(child(k, 4), y / t) * (1. - fine / t)
            }
        }
        let mut s = (0.3 * h).min(0.06);
        for i in 0..3 {
            if self.pits > 0. && drifts < 0.5 && s > fine * 1.5 {
                // Water stands in some places and not in others.
                let wet = rise(
                    noise(
                        child(k, 21 + i),
                        [q[0] / (4.3 * s), q[1] / (4.3 * s), q[2] / (4.3 * s)],
                    ),
                    -0.4,
                    0.4,
                );
                if wet > 0. {
                    d += (0.8 * self.pits + 0.02)
                        * wet
                        * pit(child(k, 5 + i), q, s, 0.25 + 0.6 * wet)
                }
            }
            s *= 0.38;
        }
        // Cracks that did not go through.
        for (i, c) in self.crack.iter().enumerate() {
            let bend = 0.05 * h * facets(child(k, 11 + i as i64), i, q, 0.33 * h);
            let wide = h
                * 0.022
                * (0.4 + fold(child(k, 14 + i as i64), dot(q, [0.5, 0.3, 0.8]) / (0.5 * h)));
            let off = (plane(c, q) + bend).abs();
            if wide > fine * 0.3 && off < wide {
                d += 1.6 * (wide - off)
            }
        }
        // Grains and crystals, down to a millimetre.
        let g = (0.12 * h).min(0.014);
        if g > fine * 2. {
            d += 0.15 * g * rough(child(k, 17), q, g, fine.max(0.0008), 0.6)
        }
        d
    }
    /// A block cut by the given planes, each a way out and its distance from the
    /// middle in the block's own axes, second axis up. Its edges are fresh,
    /// but for the upper ones, which `snow` rounds over that many metres.
    /// Nothing of it is farther than `reach` from the middle.
    pub fn cut(
        (key, rock): (Key, usize),
        r: &Rock,
        (centre, reach): (P, f64),
        axes: [P; 3],
        planes: &[[f64; 4]],
        snow: f64,
    ) -> Self {
        let half = reach / 1.25;
        let count = planes.len().min(CUTS);
        let mut cuts = [[0.; 4]; CUTS];
        cuts[..count].copy_from_slice(&planes[..count]);
        let none = [0., 1., 0., 9. * half];
        Stone {
            key,
            rock,
            centre,
            half,
            axes,
            reach,
            cuts,
            count,
            notch: [[none; 2]; 2],
            crack: [none; 2],
            worn: 0.006 * half,
            grain: r.grain_m,
            pits: r.dissolves,
            sheets: 0.,
            snow,
        }
    }
    /// Axes in the world. The beds of the rock lie across the second one.
    pub fn axes(&self) -> [P; 3] {
        self.axes
    }
    /// Nothing of the stone is farther than this from its centre.
    pub fn reach(&self) -> f64 {
        self.reach
    }
    /// Distance from a point in the stone's own frame.
    pub fn shape(&self, q: P, fine: f64) -> f64 {
        (self.broken(q, fine) * 0.8).max(dot(q, q).sqrt() - self.reach)
    }
    /// Distance from a point in the world.
    pub fn distance(&self, p: P, fine: f64) -> f64 {
        self.broken(
            self.local([
                p[0] - self.centre[0],
                p[1] - self.centre[1],
                p[2] - self.centre[2],
            ]),
            fine,
        ) * 0.8
    }
}

/// Built cells, kept by the caller. Fixed size, and never part of a result.
pub struct Nest {
    slots: Vec<(u64, u8, i64, i64, Vec<Stone>)>,
    /// Work so far: cells looked up, cells built, and stones in full detail.
    pub cells: u64,
    pub built: u64,
    pub full: u64,
}
impl Default for Nest {
    fn default() -> Self {
        Nest {
            slots: vec![(0, 0, 0, 0, vec![]); SLOTS],
            cells: 0,
            built: 0,
            full: 0,
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Kind {
    Soil,
    Stone,
}
#[derive(Clone, Copy, Debug)]
pub struct Hit {
    /// A safe step towards the surface.
    pub distance: f64,
    /// Zero on the surface: for vertices and normals. `distance` is cut short
    /// near cells that were not asked, this is not.
    pub field: f64,
    pub kind: Kind,
    pub key: Key,
    pub rock: usize,
    /// The point as the stone sees it, with the beds across the second axis.
    /// Colour and fine relief start here, so they turn with the stone.
    pub inside: P,
    /// Half the width of the stone, and its axes in the world. For soil 0 and
    /// the world's own axes.
    pub half: f64,
    pub axes: [P; 3],
}

/// A stone close to the point, by its plain block.
#[derive(Clone, Copy)]
struct Near {
    d: f64,
    key: Key,
    sink: f64,
    cell: (usize, i64, i64),
    n: usize,
}

/// Height and slope for a stone that reaches `r` to all sides of a place with
/// height `y`. It sinks where the ground bulges less than it does under its
/// middle, so that no side stands in the air.
fn bedded(lie: &impl Lie, x: f64, z: f64, r: f64, y: f64) -> (f64, P) {
    let h = |dx: f64, dz: f64| lie.height(x + dx, z + dz);
    let (east, west, south, north) = (h(r, 0.), h(-r, 0.), h(0., r), h(0., -r));
    let low = y.min(0.5 * (east + west)).min(0.5 * (south + north));
    (
        low.max(y - 0.7 * r),
        unit([west - east, 2. * r, north - south]),
    )
}

/// A field of loose rock over one `Lie`.
pub struct Rubble {
    key: Key,
    stamp: u64,
    rocks: Vec<Rock>,
    largest_m: f64,
    share: [f64; CLASSES],
    keys: [Key; CLASSES],
}

impl Rubble {
    /// `rocks` are the beds that shed the stones. `largest_m` is the greatest
    /// width of a stone. Use one `Rubble` for one `Lie`.
    pub fn new(key: Key, rocks: &[Rock], largest_m: f64) -> Self {
        assert!(!rocks.is_empty() && largest_m > 0.);
        // Each size covers about as much ground as the next, up to 8 cm. Larger
        // ones get rarer fast, because few blocks survive the fall.
        let mut share = [0.; CLASSES];
        let mut width = largest_m;
        for s in share.iter_mut() {
            let mut w = width;
            *s = 1.3;
            while w > 0.08 {
                *s *= 0.74;
                w *= RATIO
            }
            width *= RATIO;
        }
        Rubble {
            key,
            stamp: STAMP.fetch_add(1, Ordering::Relaxed),
            rocks: rocks.to_vec(),
            largest_m,
            share,
            keys: std::array::from_fn(|c| child(key, 100 + c as i64)),
        }
    }
    /// How much of the ground stones cover here, as a factor on `share`.
    fn crowd(&self, g: &Ground, x: f64, z: f64, class: usize, width: f64) -> f64 {
        // Stones come down in streaks: smear the noise along the slope.
        let (dx, dz) = (g.normal[0], g.normal[2]);
        let l = (dx * dx + dz * dz).sqrt();
        let steep = (l / 0.45).min(1.);
        let (ux, uz) = if l > 1e-6 {
            (dx / l * steep, dz / l * steep)
        } else {
            (0., 0.)
        };
        let k = child(self.key, 2);
        let q0 = [x, z];
        let mut streak = 0.;
        for i in -2..=2 {
            let q = [x + ux * 4.5 * i as f64, 0., z + uz * 4.5 * i as f64];
            streak += noise(k, [q[0] / 11., 0., q[2] / 11.])
                + 0.7 * noise(child(k, 1), [q[0] / 3.7, 0., q[2] / 3.7]);
        }
        let knot = noise(child(k, 2), [x / 1.3, class as f64 * 0.31, z / 1.3]);
        // One fall leaves a heap and long gaps, so the crowd grows by factors.
        let belt = noise(child(k, 3), [q0[0] / 37., 0., q0[1] / 37.]);
        let heap = 0.55 * streak + 0.9 * belt + 0.3 * knot;
        let crowd = 0.55 * (1.5 * heap).exp().min(5.) - 0.45 * g.crest + 0.3 * g.face;
        // Some falls brought down blocks and others only chips.
        let blocks = noise(child(k, 4), [q0[0] / 29., 0., q0[1] / 29.]);
        let crowd = crowd * (1.6 * blocks * rise(width, 0.2, 1.2)).exp();
        // Small pieces stay high on the pile and large ones roll to its foot.
        let sort = if width > 0.8 {
            1.25 - 0.75 * g.face
        } else if width > 0.12 {
            0.8 + 0.35 * g.face
        } else {
            1.5
        };
        // A deep pile is stones on stones. Thin cover is a few here and there.
        // Small pieces travel farther than the pile itself.
        let spread = lerp(
            g.loose * (0.45 + 0.55 * g.loose),
            0.75 * g.loose.sqrt(),
            rise(width, 0.25, 0.04),
        );
        spread
            * sort
            * lerp(
                crowd.max(0.) * 0.9,
                0.45 + 0.75 * crowd.max(0.),
                rise(g.loose, 0.45, 1.),
            )
    }
    /// Stones too small for `near` at this `fine`: the share of the ground they
    /// cover, and a brightness about 1 for the light and dark sides that a
    /// pixel blurs together. For the colour of the ground.
    pub fn hidden(&self, lie: &impl Lie, x: f64, z: f64, fine: f64) -> (f64, f64) {
        let g = lie.ground(x, z);
        let (mut open, mut tone, mut width) = (1., 1., self.largest_m);
        for class in 0..CLASSES {
            let gone = 1. - (width / (fine * 3.) - 1.).clamp(0., 1.);
            if gone > 0. {
                let c = (self.share[class] * self.crowd(&g, x, z, class, width * 0.6)).min(1.);
                open *= 1. - 0.3 * gone * c;
                let show = rise(width, fine * 0.7, fine * 1.8) * gone;
                if show > 0. {
                    tone += 0.75
                        * show
                        * c
                        * noise(
                            child(self.keys[class], 1),
                            [x / (0.55 * width), 0., z / (0.55 * width)],
                        )
                }
            }
            width *= RATIO;
        }
        // Gaps between stones are in shade.
        (1. - open, tone * lerp(1., 0.8, 1. - open))
    }
    /// What the ground or the stones larger than `class` offer to lie on.
    fn support(
        &self,
        nest: &mut Nest,
        lie: &impl Lie,
        class: usize,
        x: f64,
        z: f64,
        g: &Ground,
    ) -> (f64, P, bool, f64) {
        let (mut y, mut n, mut on, mut by) = (g.height, g.normal, false, 0f64);
        let mut pitch = self.largest_m;
        for c in 0..class {
            for (i, j) in corners(x, z, pitch) {
                let slot = self.fill(nest, lie, c, i, j);
                for s in &nest.slots[slot].4 {
                    // How close it is to a much larger stone. Loose pieces roll
                    // on, so the lee below the stone reaches farther.
                    let d = [x - s.centre[0], z - s.centre[2]];
                    let far = (d[0] * d[0] + d[1] * d[1]).sqrt() / s.half;
                    if c + 2 < class && far < 3.2 {
                        let below = (d[0] * g.normal[0] + d[1] * g.normal[2]) / s.half;
                        by = by.max(rise(far - below.clamp(0., 0.9), 2.3, 1.1));
                    }
                    if let Some((h, f)) = s.top(x, z).filter(|t| t.0 > y) {
                        y = h;
                        n = f;
                        on = true
                    }
                }
            }
            pitch *= RATIO;
        }
        (y, n, on, by)
    }
    /// Which rock most stones here are of, as a share of the list.
    fn bed(&self, x: f64, z: f64) -> f64 {
        let from = 0.5
            + 0.9 * noise(child(self.key, 3), [x / 61., 0., z / 61.])
            + 0.08 * noise(child(self.key, 4), [x / 5., 0., z / 5.]);
        from.clamp(0., 0.9999)
    }
    /// The rock that most stones here are of.
    pub fn rock(&self, x: f64, z: f64) -> usize {
        (self.bed(x, z) * self.rocks.len() as f64) as usize
    }
    fn pick(&self, key: Key, x: f64, z: f64, width: f64) -> Option<usize> {
        // Only rock with cracks far enough apart yields a stone this wide.
        // One fall comes from one bed, so most neighbours are of one kind.
        let from = if draw(key, 29) < 0.92 {
            self.bed(x, z)
        } else {
            draw(key, 30)
        };
        // A bed that breaks up smaller leaves the wide stones to the next one.
        let n = self.rocks.len();
        let first = (from * n as f64) as usize;
        (0..n)
            .map(|t| (first + t) % n)
            .find(|&r| self.rocks[r].crack_m * 1.5 > width)
    }
    fn fill(&self, nest: &mut Nest, lie: &impl Lie, class: usize, i: i64, j: i64) -> usize {
        let key = mixed(
            self.keys[class]
                ^ (i as u64).wrapping_mul(0x9e3779b97f4a7c15)
                ^ (j as u64).wrapping_mul(0xc2b2ae3d27d4eb4f),
        );
        let slot = (key >> 20) as usize % SLOTS;
        let s = &nest.slots[slot];
        if (s.0, s.1, s.2, s.3) == (self.stamp, class as u8, i, j) {
            return slot;
        }
        nest.built += 1;
        let stones = self.build(nest, lie, class, i, j, key);
        nest.slots[slot] = (self.stamp, class as u8, i, j, stones);
        slot
    }
    fn build(
        &self,
        nest: &mut Nest,
        lie: &impl Lie,
        class: usize,
        i: i64,
        j: i64,
        key: Key,
    ) -> Vec<Stone> {
        let mut out = vec![];
        let lot = draw(key, 3);
        // No crowd is more than three times the plain share.
        if lot > self.share[class] * 3. {
            return out;
        }
        let mut pitch = self.largest_m;
        for _ in 0..class {
            pitch *= RATIO
        }
        let u = draw(key, 4);
        let half = 0.4 * pitch / (1. + u * (1. / RATIO - 1.));
        let (x, z) = (
            (i as f64 + draw(key, 1)) * pitch,
            (j as f64 + draw(key, 2)) * pitch,
        );
        let g = lie.ground(x, z);
        if g.loose <= 0. {
            return out;
        }
        let share = self.share[class] * self.crowd(&g, x, z, class, 2. * half);
        if lot > (share * NEAR).min(self.share[class] * 3.) {
            return out;
        }
        let Some(rock) = self.pick(key, x, z, 2. * half) else {
            return out;
        };
        let (mut y, mut n, on, by) = self.support(nest, lie, class, x, z, &g);
        if !on && half > 0.3 {
            (y, n) = bedded(lie, x, z, 0.8 * half, y);
        }
        // Chips lie around the block they broke from, and few lie elsewhere.
        if lot > share * lerp(0.6, NEAR, by) {
            return out;
        }
        // Nothing stays on a steep side, and little stays on a high top.
        let over = (y - g.height) / (4. * half);
        if on && (n[1] < 0.72 || draw(key, 5) > 0.95 / (1. + over * over)) {
            return out;
        }
        let d = draw(key, 6);
        // Sand and soil gather around a stone, most where the ground is flat
        // and nothing new has come down for long.
        let calm = rise(g.normal[1], 0.8, 1.) * (1. - g.face);
        let sunk = if on {
            0.02
        } else {
            0.1 + 0.16 * d + 0.18 * calm * draw(key, 9)
        };
        let travel = (0.15 + 0.85 * calm) * (1. - g.face) * 0.5 * draw(key, 7);
        out.push(Stone::new(
            key,
            rock,
            &self.rocks[rock],
            half,
            Rest {
                foot: [x, y, z],
                flat: n,
                sunk,
                travel,
            },
        ));
        // Pieces that broke off lie beside it, more of them below a wall.
        if on || half < 0.02 {
            return out;
        }
        let pieces =
            ((HEAP as f64 - 0.01) * draw(key, 8) * (0.5 + 0.5 * g.face.max(g.loose))) as i64;
        for t in 0..pieces.min(HEAP as i64 - 1) {
            let k = child(key, 500 + t);
            let small = half * (0.1 + 0.32 * draw(k, 1) * draw(k, 2));
            let way = unit([draw(k, 3) - 0.5, 0., draw(k, 4) - 0.5]);
            let far = half * (0.75 + 0.4 * draw(k, 5));
            // Stay where the four cells around a point will find it.
            let room = 0.5 * pitch - small * 1.25;
            let px =
                (x + way[0] * far).clamp(i as f64 * pitch - room, (i + 1) as f64 * pitch + room);
            let pz =
                (z + way[2] * far).clamp(j as f64 * pitch - room, (j + 1) as f64 * pitch + room);
            let g = lie.ground(px, pz);
            let (mut y, mut n, mut sunk) = (g.height, g.normal, 0.12 + 0.25 * draw(k, 6));
            if let Some((h, f)) = out[0].top(px, pz).filter(|t| t.0 > y) {
                if f[1] < 0.75 {
                    continue;
                }
                y = h;
                n = f;
                sunk = 0.02
            }
            out.push(Stone::new(
                k,
                rock,
                &self.rocks[rock],
                small,
                Rest {
                    foot: [px, y, pz],
                    flat: n,
                    sunk,
                    travel,
                },
            ));
        }
        out
    }
    /// Stones in the cells around a place, wider than 5 cm. For contact shapes
    /// and for renderers that draw stones one by one.
    pub fn stones(&self, nest: &mut Nest, lie: &impl Lie, x: f64, z: f64) -> Vec<Stone> {
        let (mut out, mut pitch) = (vec![], self.largest_m);
        for class in 0..CLASSES {
            if pitch < 0.05 {
                break;
            }
            for (i, j) in corners(x, z, pitch) {
                let slot = self.fill(nest, lie, class, i, j);
                out.extend_from_slice(&nest.slots[slot].4);
            }
            pitch *= RATIO;
        }
        out
    }
    /// Every stone at least `least_m` wide with its centre in a rectangle, low
    /// sides included. Rectangles side by side share no stone and miss none.
    pub fn lying(
        &self,
        nest: &mut Nest,
        lie: &impl Lie,
        low: [f64; 2],
        high: [f64; 2],
        least_m: f64,
    ) -> Vec<Stone> {
        let (mut out, mut pitch) = (vec![], self.largest_m);
        for class in 0..CLASSES {
            if pitch * 0.8 < least_m {
                break;
            }
            let cell = |v: f64| down(v / pitch);
            for j in cell(low[1]) - 1..=cell(high[1]) + 1 {
                for i in cell(low[0]) - 1..=cell(high[0]) + 1 {
                    let slot = self.fill(nest, lie, class, i, j);
                    out.extend(
                        nest.slots[slot]
                            .4
                            .iter()
                            .filter(|s| {
                                let (x, z) = (s.centre[0], s.centre[2]);
                                s.half * 2. >= least_m
                                    && x >= low[0]
                                    && x < high[0]
                                    && z >= low[1]
                                    && z < high[1]
                            })
                            .cloned(),
                    );
                }
            }
            pitch *= RATIO;
        }
        out
    }
    /// Side of a cell of one size class. Its widest stone is 0.8 of it.
    pub fn pitch(&self, class: usize) -> f64 {
        (0..class).fold(self.largest_m, |pitch, _| pitch * RATIO)
    }
    /// The stones of one size class in a square of cells, with the pieces that
    /// broke off them. Every stone belongs to one class and one cell.
    pub fn of_class(
        &self,
        nest: &mut Nest,
        lie: &impl Lie,
        class: usize,
        low: [i64; 2],
        cells: i64,
    ) -> Vec<Stone> {
        let mut out = vec![];
        for j in low[1]..low[1] + cells {
            for i in low[0]..low[0] + cells {
                let slot = self.fill(nest, lie, class, i, j);
                out.extend_from_slice(&nest.slots[slot].4);
            }
        }
        out
    }
    /// Distance to the nearest stone or soil, below zero inside. `fine` is the
    /// smallest size that matters. Smaller stones shrink away and never pop.
    /// Normals and shadow rays must ask with the `fine` of the ray that hit, or
    /// small stones are there for one and gone for the other.
    pub fn near(&self, nest: &mut Nest, lie: &impl Lie, p: P, fine: f64) -> Hit {
        let above = p[1] - lie.height(p[0], p[2]);
        let mut soil = above * 0.77;
        if soil.abs() < 0.2 {
            let k = child(self.key, 1);
            soil -= 0.026 * rough(k, p, 0.7, fine.max(0.004), 0.58);
            // Grit too small to be stones of its own.
            for (i, &s) in [0.026, 0.013, 0.006].iter().enumerate() {
                let q = [
                    dot(p, GRIT[0]) + 0.3 * p[i],
                    dot(p, GRIT[1]),
                    dot(p, GRIT[2]) - 0.2 * p[i],
                ];
                if s > fine * 2. {
                    soil -= 0.8
                        * (1. - fine * 2. / s)
                        * crumb(child(k, 1 + i as i64), q, s, [0.35, 0.6, 0.8][i])
                }
            }
        }
        let (mut limit, mut base) = (1e9f64, above * 0.77);
        let mut pitch = self.largest_m;
        let mut found = [Near {
            d: 1e9,
            key: 0,
            sink: 0.,
            cell: (0, 0, 0),
            n: 0,
        }; DETAIL];
        for class in 0..CLASSES {
            if pitch < fine * 3. || soil < -1.2 * self.largest_m {
                break;
            }
            // A stone shrinks to nothing before the caller stops asking for it.
            let fade = (pitch / (fine * 3.) - 1.).min(1.);
            // Every stone lies on the ground or on a larger stone.
            let over = base - 1.05 * pitch;
            if over > 0. {
                limit = limit.min(over + 0.2 * pitch);
                pitch *= RATIO;
                continue;
            }
            for (i, j) in corners(p[0], p[2], pitch) {
                nest.cells += 1;
                let slot = self.fill(nest, lie, class, i, j);
                for (n, s) in nest.slots[slot].4.iter().enumerate() {
                    let v = [p[0] - s.centre[0], p[1] - s.centre[1], p[2] - s.centre[2]];
                    let sink = (1. - fade) * s.half;
                    let far = dot(v, v).sqrt() - s.reach + sink;
                    // Soil packs against large stones, so they matter from farther.
                    let bank = 0.5 * bank(s.half);
                    if far - s.slack() - bank > found[DETAIL - 1].d {
                        continue;
                    }
                    if far > s.half {
                        limit = limit.min(far * 0.9);
                        base = base.min(far);
                        continue;
                    }
                    let d = s.block(s.local(v)).0 + sink;
                    base = base.min(d);
                    let d = d - bank;
                    let mut at = DETAIL;
                    while at > 0 && (d, s.key) < (found[at - 1].d, found[at - 1].key) {
                        at -= 1
                    }
                    if at < DETAIL {
                        found.copy_within(at..DETAIL - 1, at + 1);
                        found[at] = Near {
                            d,
                            key: s.key,
                            sink,
                            cell: (class, i, j),
                            n,
                        };
                    }
                }
            }
            // The next cells over may hold a stone just past this edge.
            limit = limit.min(0.5 * pitch);
            pitch *= RATIO;
        }
        let (mut one, mut two, mut best) = (1e9f64, 1e9f64, None);
        // Soil and grit pack against the foot of a stone. Every stone has its
        // own bank, or the ground would jump where another one gets nearest.
        let mut packed = 0f64;
        for f in found {
            if f.d > 1e8 {
                break;
            }
            if f.d - 0.26 * self.largest_m > one {
                break;
            }
            // Asked for again, because a later cell may have taken its slot.
            let slot = self.fill(nest, lie, f.cell.0, f.cell.1, f.cell.2);
            let s = &nest.slots[slot].4[f.n];
            if f.d - s.slack() > one + 0.02 + bank(s.half) {
                continue;
            }
            let v = [p[0] - s.centre[0], p[1] - s.centre[1], p[2] - s.centre[2]];
            nest.full += 1;
            let s = &nest.slots[slot].4[f.n];
            let d = s.broken(s.local(v), fine) + f.sink;
            let bank = bank(s.half);
            let h = (bank - (soil - d).abs()).max(0.);
            packed = packed.max(h * h * 0.25 / bank);
            if d < one {
                two = one;
                one = d;
                best = Some((s.key, s.rock, s.half, s.local(v), s.axes))
            } else if d < two {
                two = d
            }
        }
        let mut hit = Hit {
            distance: soil,
            field: soil,
            kind: Kind::Soil,
            key: 0,
            rock: 0,
            inside: p,
            half: 0.,
            axes: [[1., 0., 0.], [0., 1., 0.], [0., 0., 1.]],
        };
        if let Some((key, rock, half, inside, axes)) = best {
            // Stones touch at points. A dark joint stays open between them.
            let gap = (0.03 * half).min(0.02);
            if gap > fine {
                one = one.max((gap - (two - one)).min(gap))
            }
            let soil = soil - packed;
            hit.distance = soil.min(one);
            if one < soil {
                hit = Hit {
                    distance: hit.distance,
                    field: 0.,
                    kind: Kind::Stone,
                    key,
                    rock,
                    inside,
                    half,
                    axes,
                }
            }
        }
        // The limits only shorten steps. They must not look like a surface.
        hit.field = hit.distance * 0.8;
        hit.distance = hit.field.min(limit.max(fine * 1.5));
        hit
    }
}

/// The four cells whose stones can reach a point: a stone is at most as wide
/// as its cell.
fn corners(x: f64, z: f64, pitch: f64) -> [(i64, i64); 4] {
    let (i, j) = (down(x / pitch - 0.5), down(z / pitch - 0.5));
    [(i, j), (i + 1, j), (i, j + 1), (i + 1, j + 1)]
}

/// A plain stand-in for the colour of a stone, as factors for the caller's rock colour.
#[derive(Clone, Copy, Debug)]
pub struct Skin {
    pub tone: f64,
    pub fresh: f64,
    pub rust: f64,
}
pub fn skin(key: Key, rock: &Rock, p: P, fine: f64) -> Skin {
    let k = child(key, 700);
    let at = |s: f64| [p[0] / s, p[1] / s, p[2] / s];
    let show = |s: f64| (1. - fine * 1.5 / s).clamp(0., 1.);
    // Layers in the rock kept their direction when the block turned over.
    let n = unit([draw(k, 1) - 0.5, 0.6 * draw(k, 2) + 0.1, draw(k, 3) - 0.5]);
    let band = (rock.bed_m * 0.03).clamp(0.006, 0.08);
    let t = dot(n, p) + 0.3 * band * noise(child(k, 4), at(0.2));
    let layer = (fold(child(k, 5), t / band) * show(band)
        + fold(child(k, 6), t / (4.3 * band)) * show(4.3 * band))
        * (1. - rock.bed_m / 14.).clamp(0.2, 1.);
    let mineral = fold(child(k, 7), 7. * noise(child(k, 8), at(0.0035))) * show(0.0035)
        + noise(child(k, 9), at(0.011)) * show(0.011);
    let stain = rough(child(k, 10), p, 0.5, fine.max(0.005), 0.65);
    Skin {
        tone: 1. + 0.5 * (draw(k, 11) - 0.5) + 0.12 * layer + 0.16 * mineral + 0.2 * stain,
        fresh: rise(stain + draw(k, 12), 1.05, 1.2),
        rust: rise(stain + 0.4 * layer + 0.8 * draw(k, 13), 0.55, 1.3),
    }
}
