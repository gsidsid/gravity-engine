//! Volcanoes, from cinder cones to shields as wide as a country.
//!
//! Each size has a lattice, like the craters, so a place only asks the cells
//! around it. What stands in a cell follows from how stiff the lava is. Runny
//! lava spreads into low shields, sticky lava piles up steep cones, and lava
//! that hardly moves swells into domes. The same few steps then finish each
//! one: streams cut the flanks, flows run down the fall line over older flows,
//! small cones open along the rifts, and the roof of the emptied chamber falls
//! in, often more than once.
//!
//! Lengths are kept and not gravity itself. `Volcanoes::of` works them out.
use super::super::{fade, fire::Fire};
use super::{Grad, Nature, V, add, cross, dot, hash, mix, mul, noise, ramp, shown, spread};
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Volcanoes {
    /// How crowded the volcanic provinces are, 0 to 1. Between them is nothing.
    pub share: f64,
    /// Foot to foot, in metres.
    pub largest_m: f64,
    pub smallest_m: f64,
    /// Below this width a vent only throws cinders: a straight cone and a bowl.
    pub cinder_m: f64,
    /// Greatest height that the crust and the rock carry.
    pub height_m: f64,
    /// 0 runs like water and builds shields, 0.5 builds cones, 1 only domes.
    pub stiff: f64,
    /// Thickness of a flow on a slope of 1 in 10.
    pub flow_m: f64,
    /// How much of the mountain falls into its emptied chamber, 0 to 1.
    pub collapse: f64,
    /// Depth at which the weight of a rock wall matches its strength.
    pub wall_m: f64,
    /// 0 is fresh lava, 1 is cut to deep valleys.
    pub worn: f64,
}

/// What comes up from below. `Nature` has the rest.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Magma {
    /// Runny sulfur is near 0.1, basalt 100, andesite 1e5, rhyolite 1e9.
    pub viscosity_pa_s: f64,
    /// How much comes up, 0 for a dead world to 1 for Io.
    pub supply: f64,
}

/// Width of the largest foot as a share of its cell.
const FILL: f64 = 0.72;
/// Nothing reaches further than this many foot radii. A point may then not
/// see past the neighbouring cells: 0.72 / 2 * 1.36 is less than a half.
const REACH: f64 = 1.36;
/// Halvings from the largest size.
const SIZES: u32 = 16;
/// Slope at which loose cinders and rubble rest.
const LOOSE: f64 = 0.6;
/// Sizes of flows on one mountain, each `FINER` times smaller.
const FLOWS: u32 = 5;
const FINER: f64 = 0.42;
/// Flows started in each cell, and the most that can cover one place.
const STARTS: u32 = 4;
const PILE: usize = 24;

/// One last cell per octave. At most 27 possible centres per cell. Positions
/// depend only on the world and cell, never the distance of the last sample.
#[derive(Debug, Default)]
pub(super) struct Neighbourhood {
    cells: [Cell; SIZES as usize],
    globe: Option<super::Globe>,
}
impl Neighbourhood {
    pub(super) fn for_globe(&mut self, globe: Option<super::Globe>) -> &mut Self {
        if self.globe != globe {
            self.globe = globe;
            for cell in &mut self.cells {
                cell.at = None;
            }
        }
        self
    }
}
#[derive(Debug, PartialEq)]
struct Grid {
    seed: u32,
    radius_m: f64,
    size: f64,
    share: f64,
    cell: [i64; 3],
}
#[derive(Debug, Default)]
struct Cell {
    at: Option<Grid>,
    mounts: Vec<Centre>,
}
#[derive(Debug)]
struct Centre {
    off: f64,
    on: V,
    h: u32,
    foot: f64,
    fire: Option<Fire>,
}
impl Cell {
    fn around(
        &mut self,
        c: [i64; 3],
        seed: u32,
        radius_m: f64,
        size: f64,
        share: f64,
        octave: u32,
    ) -> &mut [Centre] {
        let key = Grid {
            seed,
            radius_m,
            size,
            share,
            cell: c,
        };
        if self.at.as_ref() == Some(&key) {
            return &mut self.mounts;
        }
        self.at = Some(key);
        self.mounts.clear();
        let cell = size / FILL;
        for at in 0..27_i64 {
            let id = [c[0] + at % 3 - 1, c[1] + at / 3 % 3 - 1, c[2] + at / 9 - 1];
            // Most cells lie wholly above or below the ground.
            let middle: V = std::array::from_fn(|a| (id[a] as f64 + 0.5) * cell);
            let off = dot(middle, middle).sqrt() - radius_m;
            // The query can move this bound by at most one metre.
            // Recheck the original condition for each query below.
            if off.abs() > 1.4 * cell + 2. {
                continue;
            }
            let h = hash(seed ^ mix(0x7e11 + octave), id[0], id[1], id[2]);
            if part(h, 0) >= share {
                continue;
            }
            let o = spread(h);
            let inside: V = std::array::from_fn(|a| middle[a] + 0.5 * o[a] * cell);
            let on = mul(inside, radius_m / dot(inside, inside).sqrt().max(1e-9));
            let gap = add(on, mul(inside, -1.));
            if dot(gap, gap) > 0.25 * cell * cell {
                continue;
            }
            let foot = 0.5 * size * (0.55 + 0.45 * part(h, 1));
            self.mounts.push(Centre {
                off,
                on,
                h,
                foot,
                fire: None,
            });
        }
        &mut self.mounts
    }
}

/// One draw from a hash, 0 to 1.
fn part(h: u32, at: u32) -> f64 {
    f64::from(mix(h ^ mix(0x6d2b + at)) & 0xffff) * (1. / 65535.)
}
fn between(a: f64, b: f64, t: f64) -> f64 {
    a + (b - a) * t
}
fn level(v: f64) -> Grad {
    Grad { v, g: [0.; 3] }
}
fn minus(a: Grad, b: Grad) -> Grad {
    a.plus(b.scale(-1.))
}
/// Square root of a positive value.
fn root(q: Grad) -> Grad {
    let v = q.v.max(1e-12).sqrt();
    Grad {
        v,
        g: mul(q.g, 0.5 / v),
    }
}
fn length(x: Grad, y: Grad) -> Grad {
    root(x.times(x).plus(y.times(y)))
}
fn above(a: Grad) -> Grad {
    if a.v > 0. { a } else { level(0.) }
}
/// The lower of both, with the meeting line rounded where they differ by less
/// than `e`. Further off each stays as it is, to the bit.
fn lower(a: Grad, b: Grad, e: f64) -> Grad {
    let gap = minus(a, b);
    if gap.v <= -e {
        return a;
    }
    if gap.v >= e {
        return b;
    }
    let k = gap.shift(e);
    minus(a, k.times(k).scale(0.25 / e))
}

/// A place on the plane that touches the middle of the foot.
type Place = [Grad; 2];

/// The noise of the parent in a plane, about -1..1. One hash makes two of them.
fn pair(seed: u32, p: Place, wave: f64) -> [Grad; 2] {
    let at = [p[0].v / wave, p[1].v / wave];
    let f = at.map(f64::floor);
    let c = f.map(|x| x as i64);
    let r = [at[0] - f[0], at[1] - f[1]];
    let u = r.map(|t| t * t * t * (t * (t * 6. - 15.) + 10.));
    let du = r.map(|t| 30. * t * t * (t * (t - 2.) + 1.));
    let mut out = [[0.; 3]; 2];
    for corner in 0..4_i64 {
        let o = [corner & 1, corner >> 1];
        let h = hash(seed, c[0] + o[0], c[1] + o[1], 0);
        let d = [r[0] - o[0] as f64, r[1] - o[1] as f64];
        let w = [0, 1].map(|a| if o[a] == 1 { u[a] } else { 1. - u[a] });
        let e = [0, 1].map(|a| if o[a] == 1 { du[a] } else { -du[a] });
        for (a, q) in out.iter_mut().enumerate() {
            let g = [0, 8].map(|k| f64::from((h >> (16 * a + k)) & 255) * (2. / 255.) - 1.);
            let v = g[0] * d[0] + g[1] * d[1];
            q[0] += v * w[0] * w[1];
            q[1] += g[0] * w[0] * w[1] + v * e[0] * w[1];
            q[2] += g[1] * w[0] * w[1] + v * w[0] * e[1];
        }
    }
    out.map(|[v, x, y]| Grad {
        v: 1.5 * v,
        g: add(mul(p[0].g, 1.5 * x / wave), mul(p[1].g, 1.5 * y / wave)),
    })
}
/// Moves a place by noise, so that nothing round or straight stays so.
fn stir(seed: u32, p: Place, wave: f64, by: f64) -> Place {
    let [x, y] = pair(seed, p, wave);
    [p[0].plus(x.scale(by)), p[1].plus(y.scale(by))]
}
/// Distance from the middle, and the direction to it as a place on a circle.
fn around(p: Place) -> (Grad, Place) {
    let r = length(p[0], p[1]);
    let per = Grad {
        v: 1. / r.v.max(1e-6),
        g: mul(r.g, -1. / (r.v * r.v).max(1e-9)),
    };
    (r, [p[0].times(per), p[1].times(per)])
}
/// Sharp furrows that run outwards, `turns` waves for each radian. The floor of
/// one is 0, and the back between two is near 0.6.
fn rib(seed: u32, way: Place, turns: f64, along: Grad) -> Grad {
    let n = noise(seed, [way[0].v * turns, way[1].v * turns, along.v]);
    let g = add(
        add(mul(way[0].g, n.g[0] * turns), mul(way[1].g, n.g[1] * turns)),
        mul(along.g, n.g[2]),
    );
    Grad { v: n.v, g }.soft_abs(0.05)
}
fn from(p: Place, c: [f64; 2]) -> Place {
    [p[0].shift(-c[0]), p[1].shift(-c[1])]
}

/// What a cinder cone is made of at `t` foot radii.
fn cinders(m: &Mount, t: f64) -> Crust {
    let age = m.age.unwrap_or(0.5);
    let hot = part(m.seed, 70);
    Crust {
        lava: 1.,
        age,
        rough: 0.8,
        ash: 1.,
        red: fade((0.25 + 0.5 * hot - t) / 0.3) * fade((hot - 0.2) / 0.3),
        heat: fade((0.12 - age) / 0.1) * fade((0.3 - t) / 0.12),
        bowl: 0.,
    }
}

/// One mountain.
struct Mount {
    seed: u32,
    /// Radius of the foot along the rift, and how much narrower it is across.
    foot: f64,
    narrow: f64,
    high: f64,
    /// 0 shield, 1 cone.
    steep: f64,
    dome: bool,
    cinder: bool,
    /// Distance from the summit to a cliff around the foot, or zero.
    cliff: f64,
    /// Stiffness of its own lava, as in `Volcanoes`.
    stiff: f64,
    /// 0 is fresh and 1 long dead, where the world says so.
    age: Option<f64>,
}

impl Mount {
    fn cinder(seed: u32, foot: f64) -> Self {
        let draw = |k: u32| part(seed, 64 + k);
        Self {
            seed,
            foot,
            narrow: 1. + 0.3 * draw(0) * draw(0),
            high: LOOSE * foot * (0.62 + 0.36 * draw(1)),
            steep: 1.,
            dome: false,
            cinder: true,
            cliff: 0.,
            stiff: 0.,
            age: None,
        }
    }
    /// The bent place, its distance from the summit, and the height there.
    fn stand(&self, p: Place) -> ((Place, Grad), Grad) {
        let bent = |p: Place, waves: &[(f64, f64)]| {
            let mut q = p;
            for (i, (wave, by)) in waves.iter().enumerate() {
                let salt = 0x11 * (i as u32 + 1);
                q = stir(self.seed ^ salt, q, wave * self.foot, by * self.foot);
            }
            q
        };
        let k = between(1., 0.55, self.steep);
        let q = if self.cinder {
            bent(p, &[(0.9, 0.13), (0.31, 0.028)])
        } else {
            bent(p, &[(0.83, 0.13 * k), (0.27, 0.035 * k), (0.08, 0.009 * k)])
        };
        let t = self.far(q);
        ((q, t), self.pile(t))
    }
    /// Distance from the summit in foot radii.
    fn far(&self, p: Place) -> Grad {
        let e = 1e-4 * self.foot;
        let y = p[1].scale(self.narrow);
        let q = p[0].times(p[0]).plus(y.times(y)).shift(e * e);
        root(q).scale(1. / self.foot)
    }
    /// The way down, for a place `c`.
    fn down(&self, c: [f64; 2]) -> [f64; 2] {
        let y = c[1] * self.narrow * self.narrow;
        let r = (c[0] * c[0] + y * y).sqrt().max(1e-6);
        [c[0] / r, y / r]
    }
    /// Height at `t` foot radii, before anything cut it.
    fn pile(&self, t: Grad) -> Grad {
        let u = above(t.scale(-1.).shift(1.));
        if self.cinder {
            // Cinders come to rest at one slope and leave a short round foot.
            let foot = above(t.scale(-1.).shift(1.15));
            let run = if t.v < 0.85 {
                t.scale(-1.).shift(1.)
            } else {
                foot.times(foot).scale(1. / 0.6)
            };
            return run.scale(self.high);
        }
        if self.dome {
            // As thick as its own weight lets it stand, with a steep front.
            let front = (1.5 * self.high / (LOOSE * self.foot)).min(1.);
            let swell = t.times(t).scale(-0.12).shift(1.);
            return u.fade(0., front).times(swell).scale(self.high);
        }
        let v = above(t.times(t).scale(-1.).shift(1.));
        let shield = v.times(v);
        let cone = u.times(u).times(u.scale(0.5).shift(0.5));
        shield
            .scale(1. - self.steep)
            .plus(cone.scale(self.steep))
            .scale(self.high)
    }
    /// How much of that stands beside a cliff around the foot, where the foot
    /// slid away.
    fn left(&self, q: Place, t: Grad) -> Grad {
        if self.cliff == 0. {
            return level(1.);
        }
        let drop = self.pile_at_cliff();
        let run = 1.5 * drop / (0.55 * self.foot);
        // It runs in and out, and lava has buried parts of it.
        let k = 1.7 / self.foot;
        let mut w = noise(self.seed ^ 0x81, [q[0].v * k, q[1].v * k, 0.5]);
        w.g = add(mul(q[0].g, w.g[0] * k), mul(q[1].g, w.g[1] * k));
        let [bay, _] = pair(self.seed ^ 0x82, q, 0.13 * self.foot);
        // Slides cut the wall into spurs and chutes.
        let (_, way) = around(q);
        let ribs = rib(self.seed ^ 0x83, way, 9., t.scale(4.))
            .plus(rib(self.seed ^ 0x84, way, 23., t.scale(9.)).scale(0.5));
        let edge = t.plus(w.scale(-0.16)).plus(bay.scale(0.025));
        let edge = edge.plus(ribs.shift(-0.5).scale(0.45 * run)).scale(-1.);
        let edge = edge.shift(self.cliff + run).fade(0., run);
        let buried = w.fade(0.05, 0.4);
        edge.plus(buried).plus(edge.times(buried).scale(-1.))
    }
    fn pile_at_cliff(&self) -> f64 {
        let v = 1. - self.cliff * self.cliff;
        v * v * self.high
    }
}

/// A sunken place, and the walls that rise from its floor.
struct Hole {
    seed: u32,
    /// Radius and height of the floor.
    flat: f64,
    floor: f64,
    /// Length over which it runs out down the slope to the plain, or zero.
    open: f64,
    slope: f64,
    /// Height of the walls, where they are of rock.
    deep: f64,
}

impl Hole {
    /// Its ground at `p`.
    fn ground(&self, p: Place) -> Grad {
        let [x, y, _] = spread(mix(self.seed ^ 0x0b5e));
        let k = 1. / (x * x + y * y).sqrt().max(1e-3);
        let (dx, dy) = if x * x + y * y > 1e-3 {
            (x * k, y * k)
        } else {
            (1., 0.)
        };
        let p = if self.open > 0. {
            // A slide leaves a ragged scar.
            let p = stir(self.seed ^ 0x3b1, p, 0.31 * self.open, 0.07 * self.open);
            stir(self.seed ^ 0x3b2, p, 0.09 * self.open, 0.018 * self.open)
        } else {
            p
        };
        let s = p[0].scale(dx).plus(p[1].scale(dy));
        let side = p[1].scale(dx).plus(p[0].scale(-dy));
        // Both sides meet at `s` = 0, so each part has to be the same there.
        let (out, bed, ribbed) = if self.open > 0. && s.v > 0. {
            let left = above(s.scale(-1. / self.open).shift(1.));
            let out = length(level(0.), side).plus(s.scale(-0.4));
            // Past its end the cut comes up to the plain and leaves it alone.
            let end = above(s.shift(-0.8 * self.open)).scale(0.3);
            let bed = left.times(left).scale(self.floor).plus(end);
            let ribbed = s.scale(-1.).shift(0.3 * self.open);
            (out, bed, ribbed.fade(0., 0.3 * self.open))
        } else {
            (length(s, side), level(self.floor), level(1.))
        };
        let out = above(out.shift(-self.flat));
        if self.deep == 0. || out.v == 0. || ribbed.v == 0. {
            return bed.plus(out.scale(self.slope));
        }
        // Rubble lies at the foot. Above it chutes part the rock into ribs.
        let rock = out.scale(self.slope / self.deep).fade(0.15, 0.7);
        let rock = rock.times(ribbed);
        let (_, way) = around(p);
        let first = 2.5 + 3.5 * (self.flat / (self.flat + self.deep));
        let high = out.scale(1. / (self.flat + self.deep));
        let ribs = rib(self.seed ^ 0x3a1, way, first, high)
            .plus(rib(self.seed ^ 0x3a2, way, 2.7 * first, high).scale(0.5))
            .shift(-0.5);
        bed.plus(
            out.times(ribs.times(rock).scale(-0.4).shift(1.))
                .scale(self.slope),
        )
    }
}

/// What the volcanoes of a world do to a place.
#[derive(Clone, Copy, Debug, Default)]
pub struct Raised {
    /// Height added or taken, in metres, with its slope.
    pub height: Grad,
    /// Thickness of the mountains alone, before anything cut them.
    pub pile: Grad,
    /// 1 on a spur or rim, -1 in a gully or on the floor of a pit.
    pub crest: f64,
    pub crust: Crust,
}

/// What lies on top where a volcano has been at work. All are 0 to 1.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Crust {
    /// Share of the ground that lava or cinders made.
    pub lava: f64,
    /// Years that rain and roots had: 0 is black and bare, 1 is soil.
    pub age: f64,
    /// Smooth and ropy, or broken into blocks.
    pub rough: f64,
    /// Loose cinders and ash on top of the rock.
    pub ash: f64,
    /// Cinders that rusted while they were hot.
    pub red: f64,
    /// Steam comes out of the ground and leaves sulfur.
    pub heat: f64,
    /// Inside a crater, where no waves of the sea reach.
    pub bowl: f64,
}

impl Crust {
    /// What is left of it where people built.
    pub fn fade(self, k: f64) -> Self {
        Self {
            lava: self.lava * k,
            ..self
        }
    }
    /// The same ground with `share` of it under something newer. What it is
    /// like counts by how much of the ground it is.
    pub fn under(self, top: Self, share: f64) -> Self {
        let new = share * top.lava;
        let lava = self.lava * (1. - share) + new;
        let part = if lava > 0. { new / lava } else { 0. };
        let to = |f: fn(&Self) -> f64| between(f(&self), f(&top), part);
        Self {
            lava,
            age: to(|c| c.age),
            rough: to(|c| c.rough),
            ash: to(|c| c.ash),
            red: to(|c| c.red),
            heat: to(|c| c.heat),
            bowl: to(|c| c.bowl),
        }
    }
}

impl Raised {
    /// The ground with the volcanoes on it. They bury what was there: `relief_m`
    /// of old hills no longer show under a pile several times as thick.
    pub fn bury(&self, old: Grad, relief_m: f64) -> Grad {
        let k = 1. / (1. + 8. * self.pile.v / relief_m);
        let left = Grad {
            v: k,
            g: mul(self.pile.g, -8. / relief_m * k * k),
        };
        old.times(left).plus(self.height)
    }
}

/// What one mountain does to a place.
#[derive(Clone, Copy, Default)]
struct Work {
    body: Grad,
    /// All that was cut from its body or laid on it.
    detail: Grad,
    /// What fell in, and how much of a pit's floor this is.
    cut: Grad,
    floor: Grad,
    /// Depth of its shallowest pit.
    deep: f64,
    crest: f64,
    crust: Crust,
    /// How much of the ground here shows it.
    on: f64,
}

impl Volcanoes {
    /// A first guess for a world, or `None` where nothing erupts. An author may
    /// change any part of it.
    pub fn of(nature: Nature, magma: Magma) -> Result<Option<Self>, String> {
        let Magma {
            viscosity_pa_s,
            supply,
        } = magma;
        if !(1e-4..=1e13).contains(&viscosity_pa_s)
            || !(0. ..=1.).contains(&supply)
            || !(1e-4..=1e3).contains(&nature.gravity_m_s2)
            || !(1000. ..=1e9).contains(&nature.radius_m)
            || !(0. ..=1e3).contains(&nature.air_kg_m3)
            || !(0. ..=1.).contains(&nature.liquid)
            || !(0. ..=1.).contains(&nature.age)
        {
            return Err("invalid magma or nature of a world".into());
        }
        if supply == 0. {
            return Ok(None);
        }
        // Powers of ten, by division alone so that every machine agrees.
        let (mut v, mut tens) = (viscosity_pa_s.max(1.), 0.);
        while v >= 10. {
            v /= 10.;
            tens += 1.;
        }
        let stiff = ((tens + (v - 1.) / 9.) * 0.1).min(1.);
        let g = nature.gravity_m_s2;
        let small = nature.radius_m * 0.06;
        // Weight against strength: 9.5 km on Earth, 25 km on Mars. Much heat
        // keeps the crust soft, so Io has pits and hardly any mountains.
        let height_m =
            (93_000. / g * (1. - 0.45 * stiff)).min(small) * (1. - 0.75 * supply * supply);
        let height_m = height_m.max(20.);
        let ratio = between(0.075, 0.25, ramp(stiff, 0.2, 0.5));
        // Domes choke their own vent before they grow wide.
        let choked = 1. - 0.6 * ramp(stiff, 0.6, 0.9);
        let largest_m = (2. * height_m / ratio * choked)
            .max(600.)
            .min(0.3 * nature.radius_m);
        // Cinders fly further where they weigh less, and air stops them.
        let cinder_m = (22_000. / (g + nature.air_kg_m3.min(5.))).clamp(300., 9000.);
        let flow = if nature.air_kg_m3 > 0. {
            nature.liquid
        } else {
            0.
        };
        Ok(Some(Self {
            share: (0.25 + 0.75 * supply).min(1.),
            largest_m,
            smallest_m: (0.4 * cinder_m).min(largest_m),
            cinder_m: cinder_m.min(largest_m),
            height_m,
            stiff,
            // Yield strength over weight. It grows with viscosity.
            flow_m: ((40. + 2500. * stiff * stiff * stiff) / g).clamp(1., 1500.),
            collapse: 0.25 + 0.7 * supply,
            wall_m: (3700. / g).clamp(10., 1e6),
            worn: flow * (0.25 + 0.75 * nature.age),
        }))
    }

    pub fn validate(&self, radius_m: f64) -> bool {
        (0. ..=1.).contains(&self.share)
            && (20. ..=1e7).contains(&self.smallest_m)
            && (self.smallest_m..=radius_m * 0.35).contains(&self.largest_m)
            && (0. ..=self.largest_m).contains(&self.cinder_m)
            && (1. ..=radius_m * 0.12).contains(&self.height_m)
            && (0. ..=1.).contains(&self.stiff)
            && (0.1..=5000.).contains(&self.flow_m)
            && (0. ..=1.).contains(&self.collapse)
            && (1. ..=1e7).contains(&self.wall_m)
            && (0. ..=1.).contains(&self.worn)
    }

    /// Slope of a rock wall `deep` metres high. Low ones stand steep, and high
    /// ones slump until they are little steeper than rubble.
    fn wall(&self, deep: f64) -> f64 {
        LOOSE + 0.75 * self.wall_m / (self.wall_m + deep)
    }

    /// What volcanoes do at a place on the sphere.
    /// `fire` says where a globe has them, for any place on it.
    pub fn raise(
        &self,
        seed: u32,
        radius_m: f64,
        field: V,
        spacing: f64,
        fire: Option<&dyn Fn(V) -> Fire>,
    ) -> Raised {
        if fire.is_some_and(|f| !f(field).near) {
            return Raised::default();
        }
        self.nearby(
            seed,
            radius_m,
            field,
            spacing,
            fire,
            &mut Neighbourhood::default(),
        )
    }
    /// The caller already checked the reach of the local fire. Only reuse
    /// candidate centres, keeping the order, surface test and relief exact.
    pub(super) fn nearby(
        &self,
        seed: u32,
        radius_m: f64,
        field: V,
        spacing: f64,
        fire: Option<&dyn Fn(V) -> Fire>,
        area: &mut Neighbourhood,
    ) -> Raised {
        let mut out = Grad::default();
        let mut crest = 0.;
        let mut crust = Crust::default();
        let mut whole = Grad::default();
        let mut found = Vec::new();
        let away = dot(field, field).sqrt() - radius_m;
        for octave in 0..SIZES {
            let size = self.largest_m / f64::from(1_u32 << octave);
            let seen = shown(0.5 * size, spacing);
            if size < self.smallest_m || seen == 0. {
                break;
            }
            let cell = size / FILL;
            let c = field.map(|x| (x / cell).floor() as i64);
            let candidates =
                area.cells[octave as usize].around(c, seed, radius_m, size, self.share, octave);
            for centre in candidates {
                let Centre {
                    off, on, h, foot, ..
                } = *centre;
                if (off - away.clamp(-1., 1.)).abs() > 1.4 * cell {
                    continue;
                }
                let d = add(field, mul(on, -1.));
                if dot(d, d) >= REACH * REACH * foot * foot {
                    continue;
                }
                // Whether it stands is asked at its middle, so none is cut off.
                let own = fire.map(|f| *centre.fire.get_or_insert_with(|| f(on)));
                let stands = match own {
                    Some(f) => self.wakes(seed, on, cell, h, f),
                    None => self.erupts(seed, on, cell, h),
                };
                if !stands {
                    continue;
                }
                // The rift runs along x.
                let n = mul(on, 1. / radius_m);
                let any = spread(mix(h ^ 0x2f6b));
                let side = cross(n, add(any, [0.013, 0.007, 0.003]));
                let x = mul(side, 1. / dot(side, side).sqrt().max(1e-9));
                let y = cross(n, x);
                let p = [x, y].map(|g| Grad { v: dot(d, g), g });
                let m = self.mount(h, foot, own);
                let (t, pile) = m.stand(p);
                whole = whole.plus(pile.scale(seen));
                found.push((m, p, t, pile, seen));
            }
        }
        let mut done = Vec::with_capacity(found.len());
        for (m, p, t, pile, seen) in &found {
            // Where two mountains meet, the higher one's flows hide the other's.
            // At their feet both are thin, and a flow must not end on a line.
            let thin = 0.05 * m.high;
            let all = whole.shift(thin);
            let own = Grad {
                v: 1. / all.v,
                g: mul(all.g, -1. / (all.v * all.v)),
            };
            let own = own.times(pile.scale(*seen).shift(thin)).fade(0.25, 0.75);
            let mut w = self.finish(m, *p, *t, *pile, own, spacing);
            for part in [&mut w.body, &mut w.detail, &mut w.cut, &mut w.floor] {
                *part = part.scale(*seen);
            }
            crest += w.crest * seen;
            crust = crust.under(w.crust, w.on * seen);
            done.push(w);
        }
        let mut cut = level(0.);
        for (i, w) in done.iter().enumerate() {
            // A fallen roof took with it what the neighbours had laid there, but
            // a small pit does not reach through all that a large one did.
            let mut detail = w.detail;
            for (_, o) in done.iter().enumerate().filter(|(j, _)| *j != i) {
                if o.floor.v > 0. {
                    let most = 0.4 * o.deep;
                    let size = root(detail.times(detail).shift(most * most));
                    let per = Grad {
                        v: most / size.v,
                        g: mul(size.g, -most / (size.v * size.v)),
                    };
                    detail = minus(detail, detail.times(per).times(o.floor));
                }
            }
            out = out.plus(w.body).plus(detail);
            // Where two pits meet the deeper one is left.
            if w.cut.v < cut.v {
                cut = w.cut;
            }
        }
        Raised {
            height: out.plus(cut),
            pile: whole,
            crest: crest.clamp(-1., 1.),
            crust,
        }
    }

    /// Whether one stands in a cell of a globe, where `share` of them wake.
    fn wakes(&self, seed: u32, on: V, cell: f64, h: u32, fire: Fire) -> bool {
        if fire.share <= 0. {
            return false;
        }
        let size = cell * FILL;
        // Runny lava builds few and wide mountains, stiff lava more and smaller
        // ones. Cinder cones stand in fields.
        let chance = if size > 0.6 * self.largest_m {
            between(0.2, 1., fire.runny)
        } else if size > 0.3 * self.largest_m {
            0.7
        } else if size > 1.6 * self.cinder_m {
            0.22
        } else {
            let at = noise(seed ^ mix(0x4a3e), mul(on, 1. / 26_000.)).v;
            // Single ones stand on every plain of ash.
            0.08 + 0.45 * ramp(at, 0.02, 0.35)
        };
        part(h, 2) < fire.share * chance
    }

    /// Volcanoes stand in chains and swarms and not evenly over a world.
    fn erupts(&self, seed: u32, on: V, cell: f64, h: u32) -> bool {
        let at = |salt: u32, cells: f64| {
            noise(seed ^ mix(0x4a3c + salt), mul(on, 1. / (cells * cell))).v
        };
        let draw = part(h, 2);
        // Small vents keep to a few fields and leave the rest bare. Lava as
        // thin as water throws hardly any cinders.
        let small = 1. - ramp(cell * FILL / self.cinder_m.max(1.), 3., 14.);
        let field = if small > 0. {
            ramp(at(2, 23.), 0.1, 0.5) * ramp(self.stiff, -0.05, 0.2)
        } else {
            1.
        };
        let most = 0.35 + 0.6 * self.share;
        let chance = |swarm: f64, line: f64| {
            (0.03 + line.max(swarm) * most) * between(1., 0.004 + field * swarm, small)
        };
        if draw >= chance(1., 1.) {
            return false;
        }
        let swarm = ramp(at(1, 3.9), 0.05, 0.5);
        draw < chance(swarm, 0.)
            || draw < chance(swarm, 1.)
                && draw < chance(swarm, 1. - ramp(at(0, 7.3).abs(), 0.03, 0.2))
    }

    fn mount(&self, seed: u32, foot: f64, fire: Option<Fire>) -> Mount {
        let draw = |k: u32| part(seed, 16 + k);
        if 2. * foot < self.cinder_m {
            return Mount {
                age: fire.map(|f| (f.age + 0.25 * (draw(7) - 0.6)).clamp(0., 1.)),
                ..Mount::cinder(seed, foot / 1.15)
            };
        }
        // A hot spot melts runny basalt. Below an arc it takes up water and
        // silica on its way and gets stiff.
        let lava = fire.map_or(self.stiff, |f| between(self.stiff, 0.17, f.runny));
        let stiff = (lava + 0.3 * (draw(0) - draw(1))).clamp(0., 1.);
        let dome = stiff > 0.72;
        let steep = ramp(stiff, 0.2, 0.45);
        let ratio = if dome {
            // Thick lava stands higher for its width when there is less of it.
            0.34 / (1. + foot / 6000.) + 0.05
        } else {
            between(0.075, 0.24, steep) * (0.75 + 0.3 * draw(2))
        };
        Mount {
            seed,
            foot,
            narrow: 1.
                + if dome {
                    0.12
                } else {
                    between(0.9, 0.12, steep)
                } * draw(4),
            high: (ratio * foot).min(self.height_m * (0.7 + 0.3 * draw(3))),
            steep,
            dome,
            cinder: false,
            cliff: if !dome && steep < 0.3 && draw(5) < 0.4 {
                0.68 + 0.14 * draw(6)
            } else {
                0.
            },
            stiff: lava,
            age: fire.map(|f| (f.age + 0.35 * (draw(7) - 0.5)).clamp(0., 1.)),
        }
    }

    /// Everything that worked on a mountain of height `h`. `own` is how much of
    /// the surface here is its own and not a neighbour's.
    fn finish(
        &self,
        m: &Mount,
        p: Place,
        (q, t): (Place, Grad),
        pile: Grad,
        own: Grad,
        spacing: f64,
    ) -> Work {
        if m.cinder {
            let (body, crust) = self.cinder(m, p, t, pile, spacing);
            return Work {
                body,
                crust,
                on: fade((1.12 - t.v) / 0.2),
                ..Work::default()
            };
        }
        // Keep the whole within its reach, whatever the noise does.
        let r = length(p[0], p[1]).scale(1. / m.foot);
        let keep = r.scale(-1.).shift(REACH).fade(0., 0.2);
        let left = m.left(q, t);
        let mut h = pile.times(left);
        let mut fresh = level(0.);
        let age = m.age.unwrap_or(0.5);
        let mut crust = Crust {
            lava: 1.,
            // Between its flows the ground is older.
            age: (age + 0.25).min(1.),
            rough: if m.dome { 1. } else { 0.45 },
            // Ash falls thickest around the vent, and only stiff lava throws much.
            ash: if m.dome {
                0.
            } else {
                m.steep * fade((0.95 - t.v) / 0.5)
            },
            ..Crust::default()
        };
        let mut crest = 0.;
        if h.v > 0. && !m.dome && own.v > 0. {
            let (cut, side) = self.streams(m, q, t, spacing);
            h = h.plus(cut.times(own).times(left));
            crest += side * own.v * left.v;
        }
        if own.v > 0. && !m.dome {
            let (lava, cover, top) = self.flows(m, p, t, spacing, crust);
            crust = top;
            h = h.plus(lava.times(own));
            fresh = cover;
            if m.age.is_some() {
                let (tube, open) = self.tubes(m, p, spacing);
                h = h.plus(tube.times(own).times(left));
                // Its roof lies in blocks on the floor.
                crust.rough = between(crust.rough, 0.9, open);
                crust.ash *= 1. - open;
            }
        }
        let (cones, thrown) = self.vents(m, p, spacing);
        h = h.plus(cones);
        if let Some((top, share)) = thrown {
            crust = crust.under(top, share);
        }
        let (after, floor, deep) = self.pits(m, p, h, spacing);
        // The last lava lies on the floor of the pit, still warm if it is young.
        if floor.v > 0. {
            let bed = Crust {
                lava: 1.,
                age,
                rough: 0.25,
                heat: fade((0.42 - age) / 0.25),
                ..Crust::default()
            };
            crust = crust.under(bed, floor.v);
        }
        let mut detail = minus(h, pile);
        let bare = pile.fade(0., 0.02 * m.high).times(own);
        if bare.v > 0. {
            let fresh = fresh.scale(1. - 0.6 * self.worn);
            let skin = self.skin(m, p, fresh, spacing);
            let calm = floor.scale(-0.75).shift(1.);
            detail = detail.plus(skin.times(bare).times(calm));
        }
        Work {
            body: pile.times(keep),
            detail: detail.times(keep),
            cut: minus(after, h).times(keep),
            crest: crest * (1. - floor.v) - floor.v,
            floor,
            deep,
            crust,
            on: bare.v * left.v * keep.v,
        }
    }

    /// Runny lava runs on under its own crust. When it drains it leaves a cave
    /// below a low swell, and the roof falls in here and there: a round hole, or
    /// a trench with walls. Gives the height and how much of it is open.
    fn tubes(&self, m: &Mount, p: Place, spacing: f64) -> (Grad, f64) {
        let mut out = level(0.);
        let mut open: f64 = 0.;
        let runny = 1. - ramp(m.stiff, 0.25, 0.4);
        if m.foot < 1500. || runny == 0. {
            return (out, open);
        }
        for tube in 0..5_u32 {
            let salt = m.seed ^ mix(0x7b0 + tube);
            let wide = 9. + 9. * part(salt, 1);
            let shown = shown(2. * wide, spacing);
            if shown == 0. {
                continue;
            }
            let [x, y, _] = spread(salt);
            let long = (x * x + y * y).sqrt().max(1e-3);
            let (x, y) = (x / long, y / long);
            // It winds between older flows, more the farther it gets.
            let q = stir(salt, p, 0.23 * m.foot, 0.045 * m.foot);
            let q = stir(salt ^ 0x11, q, 610., 105.);
            let q = stir(salt ^ 0x12, q, 130., 14.);
            let along = q[0].scale(x).plus(q[1].scale(y)).scale(1. / m.foot);
            let side = q[1].scale(x).plus(q[0].scale(-y)).soft_abs(1.);
            if along.v < 0.1 || side.v > 90. {
                continue;
            }
            let end = 0.55 + 0.4 * part(salt, 2);
            let runs = along
                .fade(0.12, 0.2)
                .times(along.scale(-1.).shift(end).fade(0., 0.08))
                .scale(shown * runny);
            let roof = side.scale(-1. / 80.).shift(1.).fade(0., 1.);
            // Long stretches fell in at once, elsewhere there are single holes.
            let [fell, hole] = pair(salt ^ 0x13, p, 340.);
            let [spot, _] = pair(salt ^ 0x14, p, 62.);
            let long = fell.fade(0.16, 0.2);
            let single = spot.fade(0.4, 0.5).times(hole.fade(-0.05, 0.1));
            let gone = long.plus(single).plus(long.times(single).scale(-1.));
            // Blocks break off its edge, so no two metres of it are alike.
            let [jag, _] = pair(salt ^ 0x15, p, 21.);
            let gap = jag.scale(1.1).plus(side.scale(-1. / 6.));
            let gap = gap.shift(wide / 6.).fade(0., 1.);
            let gap = gap.times(gone);
            let deep = 6. + 6. * part(salt, 3);
            let cut = roof.scale(2.6).plus(gap.scale(-deep - 2.6));
            out = out.plus(cut.times(runs));
            open = open.max(gap.v * runs.v);
        }
        (out, open)
    }

    /// Lava is rough at every size: swells, broken crust, ridges of cinders.
    fn skin(&self, m: &Mount, p: Place, fresh: Grad, spacing: f64) -> Grad {
        let mut out = level(0.);
        let folds = m.foot / 20.;
        if m.dome && spacing < 0.2 * folds {
            // The crust of a dome wrinkles into arcs around the vent.
            let q = stir(m.seed ^ 0xb01, p, 0.4 * m.foot, 0.08 * m.foot);
            let (r, way) = around(q);
            let wave = rib(m.seed ^ 0xb02, way, 1.3, r.scale(1. / folds));
            let tall = 0.13 * folds * shown(folds, spacing);
            let edge = r.scale(1. / m.foot).fade(0.1, 0.3);
            out = wave.shift(-0.4).times(edge).scale(tall);
        }
        let mut size = (0.06 * m.foot).min(1300.);
        // On a globe one stands on it, among swells and cushions of a few metres.
        let octaves = if m.age.is_some() { 9 } else { 7 };
        for octave in 0..octaves {
            let shown = shown(size, spacing);
            if shown == 0. {
                break;
            }
            let [a, b] = pair(m.seed ^ mix(0xb10 + octave), p, size);
            // Some ground is smooth and some is all blocks.
            let rough = a.scale(0.5).shift(0.6).fade(0., 1.);
            let ridge = b.soft_abs(0.08).scale(-1.).shift(0.3);
            let tall = 0.07 * size * shown;
            // Lava is no rougher than it is thick. A dome is all blocks.
            let young = 1. / (1. + size / (12. * self.flow_m));
            let much = fresh.scale(young).shift(if m.dome { 1.6 } else { 0.4 });
            let lumps = ridge.times(rough).plus(a.scale(0.25));
            out = out.plus(lumps.times(much).scale(tall));
            size *= 0.47;
        }
        out
    }

    /// Water and avalanches cut the flanks into ribs, as on a folded umbrella.
    fn streams(&self, m: &Mount, q: Place, t: Grad, spacing: f64) -> (Grad, f64) {
        // Even without water, a steep pile sheds its loose cover.
        let old = m.age.unwrap_or_else(|| part(m.seed, 41));
        let worn = self.worn.max(0.3 * m.steep) * (0.5 + 1.3 * old * old);
        let start = between(0.3, 0.05, m.steep);
        let on = t.fade(start, start + 0.25);
        let off = t.scale(-1.).shift(1.).fade(0., 0.6);
        let env = on.times(off);
        let (mut out, mut crest, mut share) = (level(0.), 0., 1.);
        if env.v == 0. || worn == 0. {
            return (out, crest);
        }
        let (r, way) = around(q);
        let first = between(1.6, 3.1, m.steep) * (0.8 + 0.5 * part(m.seed, 40));
        for octave in 0..4_u32 {
            let turns = first * [1., 2.2, 4.9, 10.7][octave as usize];
            let wide = 0.75 * r.v / turns;
            let shown = shown(wide, spacing);
            if shown == 0. {
                break;
            }
            // Ribs end and fork on the way down.
            let along = t.scale(2.3 * f64::from(octave + 1));
            let rib = rib(m.seed ^ mix(0x9d0 + octave), way, turns, along);
            let deep = r.scale(0.75 / turns * 0.46 * worn * share * shown);
            out = out.plus(rib.shift(-0.42).times(deep).times(env));
            crest += (2.6 * rib.v - 1.) * env.v * worn * share * shown * 0.6;
            share *= 0.8;
        }
        (out, crest.clamp(-1., 1.))
    }

    /// Flows lie over one another down the fall line. Each has a steep front, and
    /// banks beside the channel that fed it.
    fn flows(
        &self,
        m: &Mount,
        p: Place,
        t: Grad,
        spacing: f64,
        mut crust: Crust,
    ) -> (Grad, Grad, Crust) {
        let mut all = level(0.);
        let mut fresh = level(0.);
        if t.v > 1.3 {
            return (all, fresh, crust);
        }
        // Lava stops where its weight no longer moves it: thin on steep ground.
        let thick = self.flow_m * (0.1 * m.foot / m.high).clamp(0.3, 3.) * (1. - 0.6 * self.worn);
        let slim = between(0.13, 0.42, m.stiff);
        let mut cell = 0.5 * m.foot;
        // A narrow flow has no room for tall blocks.
        let mut rough = 1.;
        for octave in 0..FLOWS {
            let shown = shown(1.2 * slim * cell, spacing);
            if shown == 0. || slim * cell < 40. {
                break;
            }
            // A wide field is many flows on top of each other.
            let thick = (thick + 0.02 * slim * cell).min(0.1 * m.high);
            let salt = m.seed ^ mix(0x3e8 + octave);
            let q = stir(salt, p, 0.6 * cell, 0.09 * cell);
            let q = stir(salt ^ 0x5c, q, 1.7 * slim * cell, 0.28 * slim * cell);
            let q = stir(salt ^ 0x5d, q, 0.45 * slim * cell, 0.09 * slim * cell);
            let c = [q[0].v, q[1].v].map(|x| (x / cell).floor() as i64);
            let mut pile = [(0_u32, 0., level(0.), level(0.)); PILE];
            let mut count = 0;
            for near in 0..9_i64 * i64::from(STARTS) {
                let id = [c[0] + near % 3 - 1, c[1] + near / 3 % 3 - 1];
                // The least distance to any start in this cell.
                let gap = [0, 1].map(|a| (q[a].v / cell - id[a] as f64 - 0.5).abs() - 0.5);
                let gap = gap.map(|x| x.max(0.));
                if gap[0] * gap[0] + gap[1] * gap[1] >= 0.8 * 0.8 {
                    continue;
                }
                let h = hash(salt, id[0], id[1], near / 9);
                let o = spread(h);
                let centre: [f64; 2] =
                    std::array::from_fn(|a| (id[a] as f64 + 0.5 + 0.5 * o[a]) * cell);
                let d = [q[0].v - centre[0], q[1].v - centre[1]];
                let half = (0.4 + 0.4 * part(h, 1)) * cell;
                if d[0] * d[0] + d[1] * d[1] >= half * half {
                    continue;
                }
                // Few flows get far, and stiff ones stay near the vent.
                let r = m.far([level(centre[0]), level(centre[1])]).v;
                let last = between(1.08, 0.75, m.stiff);
                if r > last * (0.35 + 0.65 * part(h, 0)).sqrt() {
                    continue;
                }
                // On a steep cone most of them wash away as rubble.
                if part(h, 4) < 0.8 * m.steep {
                    continue;
                }
                let half = half.min(0.8 * r * m.foot / m.narrow);
                // Most are narrow, and a few spread far to the sides.
                let much = part(h, 2);
                let wide = slim * half * (0.4 + 1.7 * much * much);
                let [dx, dy] = m.down(centre);
                let lean = 0.22 * o[2];
                let k = 1. / (1. + lean * lean).sqrt();
                let (dx, dy) = ((dx - lean * dy) * k, (dy + lean * dx) * k);
                let s = d[0] * dx + d[1] * dy;
                let side = d[1] * dx - d[0] * dy;
                if s.abs() >= half || side.abs() >= wide {
                    continue;
                }
                let d = from(q, centre);
                let s = d[0].scale(dx).plus(d[1].scale(dy));
                let side = d[1].scale(dx).plus(d[0].scale(-dy));
                // Nothing may be left of it where it is no longer looked for.
                let rest = level(wide).shift(-0.02 * wide);
                let free = lower(
                    minus(rest, side.soft_abs(0.01 * wide)),
                    length(d[0], d[1]).scale(-1.).shift(half),
                    0.1 * wide,
                );
                let run = s.shift(half).scale(0.5 / half);
                // Narrow where it left the vent, broad at the front, and pinched
                // or swollen wherever the ground made it so.
                let [swell, bay] = pair(h, d, 1.9 * wide);
                let girth = run.scale(0.6).shift(0.3).times(swell.scale(0.9).shift(1.));
                // Many part around a rise, and their arms spread apart.
                let split = part(h, 7);
                let side = if split < 0.55 {
                    let from = between(0.25, 0.75, part(h, 8));
                    let open = above(run.shift(-from)).scale(1.3 * wide);
                    let lean = above(run.shift(-from)).scale((split - 0.27) * 1.6 * wide);
                    let arm = side.plus(lean);
                    let apart = minus(arm.soft_abs(0.12 * wide), open);
                    let on = run.shift(-from).fade(0., 0.12);
                    arm.plus(minus(apart, arm).times(on))
                } else {
                    side
                };
                // The front is a row of toes and not one round end.
                let past = above(s.shift(wide - half).plus(bay.shift(0.5).scale(0.7 * wide)));
                let across = length(past, side);
                let inner = minus(girth.scale(wide), across);
                let inner = lower(inner, free, 0.1 * wide);
                if inner.v <= 0. {
                    continue;
                }
                // Few have a tall edge. Of most only another colour shows.
                let tall = thick * (0.12 + 1.5 * part(h, 3) * part(h, 9));
                // The front rests like rubble, however thick the flow is.
                let bank = (2. * tall / 0.5).max(0.16 * wide).min(0.6 * wide);
                let tall = tall.min(0.22 * bank);
                let e = above(inner.scale(-1. / bank).shift(1.));
                let edge = e.times(e).scale(-1.).shift(1.);
                let bed = above(inner.scale(1. / wide).shift(-0.3));
                let drained = minus(level(0.85), run).fade(0., 0.4);
                let runny = 1.2 * (1. - m.stiff);
                let body = minus(edge, bed.times(drained).scale(runny));
                let born = run.fade(0.02, 0.45);
                let cover = edge.times(born);
                if count < PILE {
                    pile[count] = (h, tall, cover, body.times(born).scale(tall));
                    count += 1;
                }
            }
            // Every place must stack them alike, from the oldest up.
            pile[..count].sort_unstable_by_key(|f| f.0);
            for (h, tall, cover, body) in &pile[..count] {
                // The later a flow, the younger. Runny lava cools as smooth
                // skin with ropes, and breaks into blocks where it ran far.
                let own = part(*h, 6);
                let top = Crust {
                    age: (m.age.unwrap_or(0.5) + 0.5 * (own - 0.6)).clamp(0., 1.),
                    rough: if part(*h, 5) < 0.62 * (1. - m.steep) {
                        0.05 + 0.3 * own
                    } else {
                        0.7 + 0.3 * own
                    },
                    lava: 1.,
                    ..Crust::default()
                };
                crust = crust.under(top, fade(3. * cover.v) * shown);
                // New lava hides old edges, but none that are thicker than it.
                let k = tall / (tall + all.v.abs());
                let hidden = Grad {
                    v: all.v * k,
                    g: mul(all.g, k * k),
                };
                all = all.plus(hidden.times(*cover).scale(-0.7 * shown));
                all = all.plus(body.scale(shown));
                fresh = fresh.plus(cover.times(fresh.scale(-1.).shift(1.)).scale(rough));
            }
            cell *= FINER;
            rough *= FINER;
        }
        let near = t.scale(-1.).shift(1.3).fade(0., 0.2);
        (all.times(near), fresh.times(near), crust)
    }

    /// Small cones, and pits where the ground sank, along the rifts.
    fn vents(&self, m: &Mount, p: Place, spacing: f64) -> (Grad, Option<(Crust, f64)>) {
        let mut out = level(0.);
        let mut top: Option<(Crust, f64)> = None;
        let mut cell = 1.5 * self.cinder_m;
        if cell > 0.35 * m.foot || m.dome {
            return (out, top);
        }
        for octave in 0..2_u32 {
            let shown = shown(0.35 * cell, spacing);
            if shown == 0. {
                break;
            }
            let salt = m.seed ^ mix(0x5e7 + octave);
            let c = [p[0].v, p[1].v].map(|x| (x / cell).floor() as i64);
            for near in 0..9_i64 {
                let id = [c[0] + near % 3 - 1, c[1] + near / 3 % 3 - 1];
                let h = hash(salt, id[0], id[1], 0);
                let o = spread(h);
                let centre: [f64; 2] =
                    std::array::from_fn(|a| (id[a] as f64 + 0.5 + 0.5 * o[a]) * cell);
                let foot = cell * (0.1 + 0.24 * part(h, 1) * part(h, 2));
                let d = [p[0].v - centre[0], p[1].v - centre[1]];
                if d[0] * d[0] + d[1] * d[1] > 2.1 * foot * foot {
                    continue;
                }
                let r = m.far([level(centre[0]), level(centre[1])]).v;
                let along = centre[0] / m.foot;
                let bend = noise(salt, [2. * along, 0.5, 0.5]).v;
                let off = (centre[1] / m.foot - 0.12 * bend).abs();
                let rift = 1. - ramp(off, 0.02, between(0.09, 0.2, m.steep));
                let swarm = ramp(
                    noise(salt, [5. * along, 5. * centre[1] / m.foot, 9.5]).v,
                    0.,
                    0.5,
                );
                let chance = (0.01 + 0.5 * rift * swarm) * (1. - ramp(r, 0.7, 1.05));
                if part(h, 0) >= chance || r < 0.16 {
                    continue;
                }
                let d = from(p, centre);
                if part(h, 3) < 0.35 * (1. - m.steep) {
                    // A sunken pit: walls of rock and a floor of rubble.
                    let d = stir(h, d, 0.8 * foot, 0.12 * foot);
                    let wide = 0.55 * foot;
                    let deep = 0.35 * wide * (0.5 + part(h, 4));
                    let slope = self.wall(deep).min(1.);
                    let gone = minus(level(wide), length(d[0], d[1])).fade(0., 1.5 * deep / slope);
                    out = out.plus(gone.scale(-deep * shown));
                } else {
                    let small = Mount {
                        age: m.age,
                        ..Mount::cinder(h, foot)
                    };
                    let ((_, t), pile) = small.stand(d);
                    let share = fade((1.12 - t.v) / 0.2) * shown;
                    let (body, crust) = self.cinder(&small, d, t, pile, spacing);
                    if share > top.map_or(0., |s| s.1) {
                        top = Some((crust, share));
                    }
                    out = out.plus(body.scale(shown));
                }
            }
            cell *= 0.45;
        }
        (out, top)
    }

    /// A pile of cinders with a bowl, often broken open by its own lava. Rain
    /// cuts its flanks, more with every year, and the walls of the bowl show
    /// what it is made of: ledges of welded spatter over fans of loose cinders.
    fn cinder(&self, m: &Mount, p: Place, t: Grad, h: Grad, spacing: f64) -> (Grad, Crust) {
        let (seed, foot) = (m.seed, m.foot);
        let draw = |k: u32| part(seed, 64 + k);
        let mut crust = cinders(m, t.v);
        if t.v >= 1.15 {
            return (level(0.), crust);
        }
        let age = crust.age;
        let seen = shown(0.5 * foot, spacing);
        let edge = t.scale(-1.).shift(1.15).fade(0., 0.2);
        let (r, way) = around(p);
        // Furrows from the crest down. Some start even while it still grows.
        let worn = (0.3 + self.worn) * (0.35 + 1.3 * age);
        let env = t.fade(0.06, 0.26).times(edge);
        let mut pile = h;
        let mut furrow = 0.;
        let mut share = 1.;
        for (octave, turns) in [2.6, 6.3, 14.7, 33.].into_iter().enumerate() {
            let shown = shown(0.8 * r.v / turns, spacing);
            if shown == 0. || env.v == 0. {
                break;
            }
            let salt = seed ^ mix(0x44 + octave as u32);
            let rib = rib(salt, way, turns, t.scale(1.6 + 1.3 * octave as f64)).shift(-0.4);
            pile = pile.plus(
                rib.times(env)
                    .times(r)
                    .scale(0.8 / turns * worn.min(1.5) * shown),
            );
            furrow += share * rib.v * env.v * shown;
            share *= 0.7;
        }
        // It slumped here and there, and the wind built one side higher.
        for (k, wave) in [0.62, 0.23, 0.09].into_iter().enumerate() {
            let wave = wave * foot;
            let [lump, _] = pair(seed ^ mix(0x4a + k as u32), p, wave);
            pile = pile.plus(lump.times(edge).scale(0.11 * wave * shown(wave, spacing)));
        }
        let [x, y, _] = spread(mix(seed ^ 0x4e));
        let lee = way[0].scale(x).plus(way[1].scale(y));
        let near = t.fade(0.02, 0.2).times(edge);
        let lee = lee.times(near).scale(0.2).shift(1.);
        pile = pile.times(lee);

        let wide = foot * (0.24 + 0.2 * draw(2));
        let rim = m.high * (1. - wide / foot);
        let floor = (rim - 0.62 * wide * (0.6 + 0.6 * draw(3))).max(0.05 * m.high);
        let mut q = p;
        for (k, (wave, by)) in [(0.55, 0.16), (0.21, 0.05), (0.08, 0.016)]
            .into_iter()
            .enumerate()
        {
            let shown = shown(wave * foot, spacing);
            q = stir(
                seed ^ mix(0x53 + k as u32),
                q,
                wave * foot,
                by * foot * shown,
            );
        }
        let q = from(
            q,
            [0.12 * foot * (draw(4) - 0.5), 0.12 * foot * (draw(5) - 0.5)],
        );
        let open = if draw(6) < 0.35 { 1. } else { 0. };
        let bowl = Hole {
            seed,
            flat: 0.35 * wide,
            floor,
            open: open * foot,
            slope: LOOSE,
            deep: 0.,
        };
        let mut bowl = bowl.ground(q);
        let deep = (rim - floor).max(0.1 * wide);
        let up = bowl.shift(-floor).scale(1. / deep);
        let (r, way) = around(q);
        // Chutes part the wall into ribs.
        let wall = up.fade(0.1, 0.6);
        for (octave, turns) in [3.4, 8.9, 21.].into_iter().enumerate() {
            let shown = shown(0.8 * r.v / turns, spacing);
            if shown == 0. || wall.v == 0. {
                break;
            }
            let rib = rib(seed ^ mix(0x5a + octave as u32), way, turns, up.scale(0.7));
            let cut = rib.shift(-0.4).times(wall).times(r);
            bowl = bowl.plus(cut.scale(-0.42 / turns * shown));
        }
        // Spatter and lava that welded stand as broken ledges above the scree. The
        // first is the great wall below the rim, which only slides interrupt.
        let mut rock: f64 = 0.;
        let welded = 0.55 + 0.45 * part(seed, 71);
        let spurs = rib(seed ^ 0x5e, way, 13., up)
            .plus(rib(seed ^ 0x5f, way, 31., up).scale(0.5 * shown(0.03 * wide, spacing)))
            .shift(-0.5);
        for k in 0..4_u32 {
            let salt = seed ^ mix(0x60 + k);
            let turns = 1.1 + 0.9 * part(salt, 0);
            let n = noise(salt, [way[0].v * turns, way[1].v * turns, 0.5]);
            let g = add(mul(way[0].g, n.g[0] * turns), mul(way[1].g, n.g[1] * turns));
            let there = Grad { v: n.v, g };
            let (whole, tall) = if k == 0 {
                (there.fade(-0.42, -0.05), 0.25 + 0.17 * part(salt, 1))
            } else {
                (there.fade(-0.12, 0.18), 0.1 + 0.1 * part(salt, 1))
            };
            let tall = deep * welded * tall;
            let shown = shown(2. * tall, spacing);
            if shown == 0. || whole.v == 0. {
                continue;
            }
            let from = [0.5, 0.26, 0.76, 0.92][k as usize] + 0.1 * (part(salt, 2) - 0.5);
            let [bite, _] = pair(salt ^ 0x17, q, 0.12 * foot);
            let at = up
                .shift(-from)
                .plus(there.scale(0.25))
                .plus(bite.scale(0.08))
                .plus(spurs.scale(-0.05));
            let at = at.scale(deep / tall);
            let face = at.fade(0., if k == 0 { 0.62 } else { 0.7 });
            bowl = bowl.plus(face.times(whole).scale(tall * shown));
            let band = fade((at.v + 0.12) / 0.15) * fade((0.8 - at.v) / 0.2);
            rock = rock.max(band * whole.v * shown);
        }
        let cut = lower(pile, bowl, 0.015 * m.high);
        let gone = minus(pile, bowl).v;
        let inside = fade(gone / (0.03 * m.high) + 0.5) * edge.v;
        let high = up.v.clamp(0., 1.3);

        // Colours follow what the water sorted: washed furrows are pale, and the
        // hot heart of the pile rusted. A gas that rose last stained the bottom.
        // In the middle all directions meet.
        let round = 1.4 * fade(t.v / 0.4);
        let hue = noise(seed ^ 0x6d, [round * way[0].v, round * way[1].v, 1.7 * t.v]).v;
        let hot = part(seed, 70);
        let rust = fade((hot - 0.15) / 0.4);
        let sector = fade((hue + 0.35 * furrow + 0.35 * hot - 0.12) / 0.3);
        crust.red = rust * (sector * fade((1. - t.v) / 0.5)).max(inside * fade(0.4 + 1.6 * hue));
        crust.age = (age + (0.15 + 0.4 * age) * (-1.9 * furrow + 0.6 * hue)).clamp(0., 1.);
        let bared = inside * (0.75 * rock).max(0.42 * fade((high - 0.35) / 0.3));
        crust.ash = 1. - bared;
        crust.bowl = inside;
        crust.heat = crust
            .heat
            .max(inside * 0.55 * fade((0.75 - age) / 0.4) * fade((0.4 - high) / 0.4));
        // Whatever was done to it ends at its foot.
        let done = minus(cut, h).times(edge);
        (h.plus(done.scale(seen)), crust)
    }

    /// The summit falls into the chamber below it, once or many times.
    fn pits(&self, m: &Mount, p: Place, h: Grad, spacing: f64) -> (Grad, Grad, f64) {
        let draw = |k: u32| part(m.seed, 96 + k);
        if m.dome && draw(0) > 0.3 {
            return (h, level(0.), 0.);
        }
        // A cone mostly keeps a small crater. Now and then it loses its head.
        let great = m.steep < 0.5 || draw(1) < 0.45 * self.collapse;
        let wide = m.foot
            * if !great || m.dome {
                0.016 + 0.026 * draw(2)
            } else if m.steep < 0.5 {
                (0.05 + 0.1 * draw(2)) * (0.6 + 2.4 * self.collapse * self.collapse)
            } else {
                0.14 + 0.16 * draw(2) * (0.4 + self.collapse)
            };
        let open = if m.steep > 0.5 && !m.dome && draw(4) < 0.15 {
            0.9 * m.foot
        } else {
            0.
        };
        let shown = shown(wide, spacing);
        let r = length(p[0], p[1]);
        if shown == 0. || r.v > 3. * wide && (open == 0. || r.v > 1.1 * m.foot) {
            return (h, level(0.), 0.);
        }
        let count = if great {
            1 + (4.99 * draw(3)) as u32
        } else {
            1
        };
        // Walls fail in bites, so the outline is a row of bays.
        let long = if great { 1. + 0.5 * draw(5) } else { 1. };
        let q = [p[0].scale(1. / long), p[1].scale(long.sqrt())];
        let q = stir(m.seed ^ 0x61, q, 0.8 * wide, 0.2 * wide);
        let q = stir(m.seed ^ 0x62, q, 0.27 * wide, 0.042 * wide);
        let q = stir(m.seed ^ 0x63, q, 0.09 * wide, 0.01 * wide);
        let mut out = h;
        let mut floor = level(0.);
        let mut least = f64::INFINITY;
        for i in 0..count {
            let draw = |k: u32| part(m.seed, 128 + 8 * i + k);
            let own = if i == 0 { 1. } else { 0.3 + 0.45 * draw(0) };
            let [x, y, _] = spread(mix(m.seed ^ mix(0xca1 + i)));
            let shift = if i == 0 { 0.2 } else { 0.5 };
            let c = [x * shift * wide, y * shift * wide / m.narrow];
            let own = own * wide;
            let edge = [level(c[0] + own), level(c[1])];
            let rim = m.pile(m.far(edge)).v;
            let deep = own * (0.1 + 0.16 * draw(1)) * between(1., 1.9, m.steep);
            let deep = if i == 0 { deep } else { deep + 0.05 * wide };
            // The stretch makes one side steeper.
            let slope = self.wall(deep) / long.sqrt();
            let flat = (own - deep / slope).max(0.15 * own);
            let open = if i == 0 { open } else { 0. };
            // A slide runs out onto the plain and digs no hole in it.
            let bed = if open > 0. {
                (rim - deep).max(0.02 * m.high)
            } else {
                rim - deep
            };
            least = least.min(deep);
            let hole = Hole {
                seed: m.seed,
                flat,
                floor: bed,
                open,
                slope,
                deep,
            };
            let mut hole = hole.ground(from(q, c));
            if open > 0. {
                // Above everything before the scar is no longer looked at.
                hole = hole.plus(above(r.shift(-0.75 * m.foot)).scale(0.3));
            }
            // Lava lakes froze level, with low swells where they sank.
            let calm = hole.shift(-bed).scale(-1.).shift(0.4 * deep);
            if calm.v > 0. {
                let [swell, _] = pair(m.seed ^ 0x71, q, 0.4 * own);
                let calm = calm.fade(0., 0.4 * deep);
                hole = hole.plus(swell.times(calm).scale(0.03 * deep));
            }
            let up = hole.shift(-bed).fade(0.05 * deep, 0.8 * deep);
            let inside = up.scale(-1.).shift(1.);
            let inside = inside.times(minus(h, hole).fade(0., 0.3 * deep));
            if inside.v > floor.v {
                floor = inside;
            }
            out = lower(out, hole, 0.03 * deep);
        }
        (
            h.plus(minus(out, h).scale(shown)),
            floor.scale(shown),
            least,
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn world(name: &str) -> (f64, Volcanoes) {
        let (radius_m, gravity_m_s2, air_kg_m3, liquid, age, viscosity_pa_s, supply) = match name {
            "hot spot" => (6.371e6, 9.81, 1.22, 0.7, 0.35, 1e2, 0.35),
            "arc" => (6.371e6, 9.81, 1.22, 0.7, 0.35, 2e4, 0.45),
            "rhyolite" => (6.371e6, 9.81, 1.22, 0.5, 0.3, 3e8, 0.45),
            "mars" => (3.39e6, 3.72, 0.02, 0., 0.8, 50., 0.25),
            "io" => (1.8216e6, 1.796, 0., 0., 0.02, 5., 1.),
            "moonlet" => (2.5e5, 0.25, 0., 0., 0.5, 1e3, 0.4),
            _ => (1.1e7, 25., 5., 0.9, 0.5, 1e5, 0.6),
        };
        let nature = Nature {
            radius_m,
            gravity_m_s2,
            air_kg_m3,
            liquid,
            age,
        };
        let magma = Magma {
            viscosity_pa_s,
            supply,
        };
        let v = Volcanoes::of(nature, magma).unwrap().unwrap();
        assert!(v.validate(radius_m), "{name} {v:?}");
        (radius_m, v)
    }
    const ALL: [&str; 7] = [
        "hot spot", "arc", "rhyolite", "mars", "io", "moonlet", "heavy",
    ];

    /// Places spread over the whole sphere.
    fn place(radius_m: f64, i: u32, of: u32) -> V {
        let z = 1. - 2. * (f64::from(i) + 0.5) / f64::from(of);
        let r = (1. - z * z).sqrt();
        let [x, y] = super::super::turn(0.381_966_011_25 * f64::from(i));
        let k = 1. / (x * x + y * y).sqrt();
        [r * x * k, r * y * k, z].map(|x| x * radius_m)
    }

    #[test]
    fn reuse_keeps_the_same_mounts_through_motion_and_world_changes() {
        let mut area = Neighbourhood::default();
        let bits = |r: Raised| {
            let grad = |q: Grad| [q.v, q.g[0], q.g[1], q.g[2]].map(f64::to_bits);
            (grad(r.height), grad(r.pile), r.crest.to_bits(), r.crust)
        };
        let mut active = 0;
        for world_name in ["io", "arc"] {
            let (radius, v) = world(world_name);
            for i in 0..256 {
                let base = place(radius, i, 256);
                for (offset, spacing, seed) in [
                    (0., 2., 5),
                    (4., 128., 5),
                    (-2., 4., 5),
                    (4., 2., 17),
                    (4., 2., 5),
                ] {
                    let p = add(base, [offset, 0., 0.]);
                    let fresh = v.raise(seed, radius, p, spacing, None);
                    let warm = v.nearby(seed, radius, p, spacing, None, &mut area);
                    assert_eq!(bits(warm), bits(fresh));
                    active += usize::from(warm.pile.v > 0.);
                }
            }
        }
        // The same cell can belong to a new planet with different magma.
        let (radius, v) = world("arc");
        for i in 0..64 {
            let p = place(radius, i, 64);
            for intensity in [0., 1., 0.] {
                let globe = super::super::Globe {
                    fire: intensity,
                    ..Default::default()
                };
                let fire = |_: V| Fire {
                    share: intensity,
                    near: true,
                    ..Fire::default()
                };
                let fresh = v.raise(5, radius, p, 4., Some(&fire));
                let warm = v.nearby(5, radius, p, 4., Some(&fire), area.for_globe(Some(globe)));
                assert_eq!(bits(warm), bits(fresh));
            }
        }
        assert!(active > 0);
        assert!(area.cells.iter().all(|c| c.mounts.len() <= 27));
    }

    #[test]
    fn a_place_has_the_same_bits_in_any_order() {
        for name in ALL {
            let (radius_m, v) = world(name);
            let at = |i: u32| {
                let Raised {
                    height: h, crest, ..
                } = v.raise(5, radius_m, place(radius_m, i, 2000), 8., None);
                [h.v, h.g[0], h.g[1], h.g[2], crest].map(f64::to_bits)
            };
            let there: Vec<_> = (0..2000).map(at).collect();
            let mut back: Vec<_> = (0..2000).rev().map(at).collect();
            back.reverse();
            assert_eq!(there, back, "{name}");
            assert!(there.iter().any(|h| f64::from_bits(h[0]) > 0.), "{name}");
        }
    }

    #[test]
    fn slopes_are_true_and_no_steeper_than_the_rock_allows() {
        for name in ALL {
            let (radius_m, v) = world(name);
            let mut slopes = vec![];
            let mut wrong = 0;
            for i in 0..12_000 {
                let p = place(radius_m, i, 12_000);
                let Raised {
                    height: h, crest, ..
                } = v.raise(5, radius_m, p, 8., None);
                if h.v == 0. {
                    continue;
                }
                assert!(h.v.is_finite() && crest.abs() <= 1.);
                slopes.push(h.slope());
                // A step to the side sees the slope that the gradient tells. A
                // gap between two lattice cells would show here as a cliff.
                let side = cross(p, [0.36, 0.48, 0.8]);
                let side = mul(side, 0.05 / dot(side, side).sqrt());
                let a = v
                    .raise(5, radius_m, add(p, mul(side, -1.)), 8., None)
                    .height
                    .v;
                let b = v.raise(5, radius_m, add(p, side), 8., None).height.v;
                assert!((b - a).abs() < 0.5, "{name} {p:?} {a} {b}");
                wrong += usize::from((b - a - 2. * dot(h.g, side)).abs() > 0.1 * 0.05);
            }
            slopes.sort_by(f64::total_cmp);
            let n = slopes.len();
            assert!(n > 200, "{name} {n}");
            assert!(wrong * 50 < n, "{name} {wrong} of {n}");
            // Loose ground, then walls of rock, then the odd overhang to be.
            let [most, nearly, all] = [n * 9 / 10, n * 99 / 100, n - 1].map(|i| slopes[i]);
            assert!(
                most < 0.75 && nearly < 1.5 && all < 3.5,
                "{name} {most} {nearly} {all}"
            );
        }
    }

    /// The summit of a high mountain. The mountains are far apart, so a climb
    /// leads from the best of a few thousand places to the top.
    fn summit(v: &Volcanoes, seed: u32, radius_m: f64) -> V {
        let pile = |p: V| v.raise(seed, radius_m, p, 2000., None).pile.v;
        let places = (0..4000).map(|i| place(radius_m, i, 4000));
        let (mut high, mut top) = places
            .map(|p| (pile(p), p))
            .max_by(|a, b| a.0.total_cmp(&b.0))
            .unwrap();
        let mut step = 0.25 * v.largest_m;
        while step > 0.002 * v.largest_m {
            let from = top;
            for axis in 0..6 {
                let mut p = from;
                p[axis / 2] += if axis % 2 == 0 { step } else { -step };
                let p = mul(p, radius_m / dot(p, p).sqrt());
                let h = pile(p);
                if h > high {
                    (high, top) = (h, p);
                }
            }
            if top == from {
                step *= 0.5;
            }
        }
        top
    }

    /// Follows the ground along a line, and closes in on the greater half of any
    /// sudden rise. A gap is one that never gets smaller.
    fn walk(at: impl Fn(f64) -> Grad, from: f64, step: f64, steps: u32, what: &str) {
        let look = |x: f64| {
            let h = at(x);
            assert!(h.slope() < 5.5, "{what}: slope {} at {x}", h.slope());
            (x, h)
        };
        let mut a = look(from);
        for i in 1..=steps {
            let next = look(from + f64::from(i) * step);
            let mut b = next;
            let steep = a.1.slope().max(b.1.slope());
            while (a.1.v - b.1.v).abs() > (1.2 * steep + 0.1) * step && b.0 - a.0 > 1e-3 {
                let m = look(0.5 * (a.0 + b.0));
                if (m.1.v - a.1.v).abs() > (m.1.v - b.1.v).abs() {
                    b = m;
                } else {
                    a = m;
                }
            }
            let gap = (a.1.v - b.1.v).abs();
            assert!(
                b.0 - a.0 > 1e-3 || gap < 0.1,
                "{what}: gap of {gap} m at {}",
                a.0
            );
            a = next;
        }
    }

    #[test]
    fn no_line_over_a_summit_meets_a_gap_or_a_sheer_wall() {
        let worlds = [
            ("hot spot", [5, 24, 29]),
            ("arc", [5, 6, 18]),
            ("rhyolite", [5, 18, 34]),
            ("mars", [5, 18, 24]),
            ("io", [5, 15, 36]),
            ("moonlet", [5, 12, 37]),
            ("heavy", [5, 15, 49]),
        ];
        for (name, seed) in worlds.iter().flat_map(|(n, s)| s.map(|s| (*n, s))) {
            let (radius_m, v) = world(name);
            let height = |p: V| v.raise(seed, radius_m, p, 8., None).height;
            let top = summit(&v, seed, radius_m);
            for way in 0..6 {
                let [x, y] = super::super::turn(f64::from(way) / 12.);
                let k = 1. / (x * x + y * y).sqrt();
                let east = cross(top, [0.36, 0.48, 0.8]);
                let east = mul(east, 1. / dot(east, east).sqrt());
                let north = mul(cross(top, east), 1. / radius_m);
                let side = add(mul(east, x * k), mul(north, y * k));
                let step = 1.3 * v.largest_m / 1000.;
                let at = |x: f64| {
                    let p = add(top, mul(side, x));
                    height(mul(p, radius_m / dot(p, p).sqrt()))
                };
                let what = format!("{name}, seed {seed}, way {way}");
                walk(at, -500. * step, step, 1000, &what);
            }
        }
    }

    #[test]
    fn a_pit_open_on_one_side_has_no_gap() {
        for name in ["arc", "moonlet", "heavy"] {
            let (_, v) = world(name);
            let foot = 0.36 * v.largest_m;
            // Few cones have such a pit, so look for some that do.
            let open = |seed: &u32| {
                let m = v.mount(*seed, foot, None);
                m.steep > 0.5 && !m.dome && part(m.seed, 96 + 4) < 0.15
            };
            for seed in (0..).map(mix).filter(open).take(6) {
                let m = v.mount(seed, foot, None);
                let at = |x: f64, y: f64| {
                    let p = [
                        Grad {
                            v: x,
                            g: [1., 0., 0.],
                        },
                        Grad {
                            v: y,
                            g: [0., 1., 0.],
                        },
                    ];
                    let (t, pile) = m.stand(p);
                    let w = v.finish(&m, p, t, pile, level(1.), 8.);
                    w.body.plus(w.detail).plus(w.cut)
                };
                let what = format!("{name}, mountain {seed}");
                // Rings cross both ends of the line where the pit opens, and
                // rays its far end.
                for ring in [0.03, 0.08, 0.2, 0.45, 0.8] {
                    let r = ring * foot;
                    let step = core::f64::consts::TAU * r / 400.;
                    let ring = |x: f64| {
                        let (s, c) = (x / r).sin_cos();
                        let h = at(r * c, r * s);
                        let along = h.g[1] * c - h.g[0] * s;
                        Grad {
                            v: h.v,
                            g: [along, 0., 0.],
                        }
                    };
                    walk(ring, 0., step, 400, &what);
                }
                for ray in 0..12 {
                    let (s, c) = (core::f64::consts::TAU / 12. * f64::from(ray)).sin_cos();
                    walk(|x| at(c * x, s * x), 0., 1.3 * foot / 300., 300, &what);
                }
            }
        }
    }

    #[test]
    fn known_walls_stay_away() {
        // World, seed, and a place that had a gap or a slope from 15 to 790.
        let places = [
            ("arc", 6, [-3689782.520522, 588049.04309, 5160362.80451]),
            (
                "mars",
                24,
                [-2014434.034558, -996556.895201, 2537918.413787],
            ),
            (
                "hot spot",
                29,
                [-2839278.16143, 5669190.567236, 623232.568457],
            ),
            ("moonlet", 12, [-52115.676972, -223687.122825, 98732.098611]),
            (
                "heavy",
                49,
                [9613933.295325, -5232941.994376, 1090231.478416],
            ),
        ];
        for (name, seed, p) in places {
            let (radius_m, v) = world(name);
            let height = |p: V| v.raise(seed, radius_m, p, 8., None).height;
            let east = cross(p, [0.36, 0.48, 0.8]);
            let east = mul(east, 1. / dot(east, east).sqrt());
            let north = mul(cross(p, east), 1. / radius_m);
            for side in [east, north] {
                walk(|x| height(add(p, mul(side, x))), -50., 1., 100, name);
            }
        }
    }

    #[test]
    fn a_mountain_buries_the_hills_below_it() {
        let flat = |v: f64, x: f64| Grad { v, g: [x, 0., 0.] };
        let hill = flat(500., 0.3);
        let none = Raised::default().bury(hill, 1000.);
        assert_eq!((none.v, none.g), (hill.v, hill.g));
        let pile = flat(3000., 0.);
        let deep = Raised {
            height: pile,
            pile,
            ..Raised::default()
        };
        let deep = deep.bury(hill, 1000.);
        assert!((3000.0..3030.).contains(&deep.v) && deep.slope() < 0.02);
    }

    #[test]
    fn any_world_gets_sound_numbers() {
        for i in 0..400 {
            let draw = |k: u32| part(mix(i), k);
            let power = |low: i32, high: i32, t: f64| {
                10_f64.powf(between(f64::from(low), f64::from(high), t))
            };
            let radius_m = power(3, 9, draw(0));
            let nature = Nature {
                radius_m,
                gravity_m_s2: power(-4, 3, draw(1)),
                air_kg_m3: power(-3, 3, draw(2)),
                liquid: draw(3),
                age: draw(4),
            };
            let magma = Magma {
                viscosity_pa_s: power(-4, 13, draw(5)),
                supply: draw(6).max(0.01),
            };
            let v = Volcanoes::of(nature, magma).unwrap().unwrap();
            assert!(v.validate(radius_m), "{nature:?} {magma:?} {v:?}");
            for j in 0..40 {
                let Raised {
                    height: h, crest, ..
                } = v.raise(i, radius_m, place(radius_m, j, 40), 8., None);
                assert!(h.v.abs() < 3. * v.height_m + 5. * v.flow_m, "{v:?} {h:?}");
                assert!(h.slope().is_finite() && crest.abs() <= 1.);
            }
        }
    }

    #[test]
    fn a_world_without_volcanism_has_none() {
        let nature = Nature {
            radius_m: 1.737e6,
            gravity_m_s2: 1.62,
            air_kg_m3: 0.,
            liquid: 0.,
            age: 1.,
        };
        let cold = Magma {
            viscosity_pa_s: 100.,
            supply: 0.,
        };
        assert_eq!(Volcanoes::of(nature, cold).unwrap(), None);
        let odd = Magma {
            viscosity_pa_s: f64::NAN,
            supply: 0.5,
        };
        assert!(Volcanoes::of(nature, odd).is_err());
        let (radius_m, v) = world("arc");
        let none = Volcanoes { share: 0., ..v };
        for i in 0..2000 {
            let Raised {
                height: h, crest, ..
            } = none.raise(5, radius_m, place(radius_m, i, 2000), 8., None);
            assert_eq!((h.v, h.g, crest), (0., [0.; 3], 0.));
        }
    }

    #[test]
    fn a_coarse_view_drops_what_it_cannot_show() {
        for name in ALL {
            let (radius_m, v) = world(name);
            for i in 0..1500 {
                let p = place(radius_m, i, 1500);
                let Raised {
                    height: h, crest, ..
                } = v.raise(5, radius_m, p, v.largest_m, None);
                assert_eq!((h.v, crest), (0., 0.));
                // Nothing pops in: a little more detail changes little.
                let near = v.raise(5, radius_m, p, 300., None).height.v;
                let next = v.raise(5, radius_m, p, 301., None).height.v;
                assert!(
                    (near - next).abs() < 0.03 * v.height_m,
                    "{name} {near} {next}"
                );
            }
        }
    }

    #[test]
    fn gravity_and_lava_give_each_world_its_own() {
        let get = |name| world(name).1;
        let (earth, mars, io) = (get("hot spot"), get("mars"), get("io"));
        // Olympus Mons is 22 km high and 600 km wide, Mauna Loa 9 and 120 km.
        assert!((20e3..27e3).contains(&mars.height_m), "{}", mars.height_m);
        assert!((400e3..700e3).contains(&mars.largest_m));
        assert!((6e3..10e3).contains(&earth.height_m));
        // Sticky lava: narrower and thicker flows. Io: the widest pits.
        assert!(get("arc").largest_m < 0.5 * earth.largest_m);
        assert!(get("rhyolite").flow_m > 10. * earth.flow_m);
        assert!(io.collapse > 1.5 * mars.collapse);
        // A wall of the same height stands steeper where it weighs less.
        assert!(io.wall(2000.) > get("heavy").wall(2000.) + 0.2);
    }
}
