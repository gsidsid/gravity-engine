//! Valleys that ice has cut, and the ice that still lies in them.
//!
//! Ice reworks land that water made. It follows a line, digs a trough of
//! nearly constant depth below its own surface and leaves flat floors, steep
//! walls, side valleys that hang above the main one, and bowls under the
//! crests. Along its edge it drops rubble.
//!
//! A main valley follows the zero line of a smooth field. Value over slope is
//! then the distance from it, so a place finds its valley alone. Smaller
//! glaciers start under a crest and are traced down the slope until they join
//! a main valley or melt. Each start belongs to one cell of a lattice, so its
//! path is the same whoever asks.
//!
//! Sizes follow from one length: how deep this ice must lie before it flows
//! down a slope. That holds for water, nitrogen or any other ice.
//!
//! There are two steps. `carve` shapes the form before gullies, because they
//! have cut the walls since. `cover` lays ice and rubble on the finished rock.
use super::{Grad, Land, Mixer, V, add, dot, hash, mix, mul, noise, ramp, shown, spread, tangent};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::hash::BuildHasherDefault;
use std::sync::Arc;

/// A solid that snows and flows.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Ice {
    pub density_kg_m3: f64,
    /// Shear at the bed of a moving glacier. It hardly changes with size.
    pub yield_pa: f64,
    /// Where it melts, or turns to gas under thin air.
    pub melt_k: f64,
}
impl Ice {
    pub const WATER: Self = Self {
        density_kg_m3: 917.,
        yield_pa: 1e5,
        melt_k: 273.15,
    };
    /// Flows about 100 times faster than water ice on Mars, which with a cube
    /// law is a fifth of the stress.
    pub const CARBON_DIOXIDE: Self = Self {
        density_kg_m3: 1560.,
        yield_pa: 2.2e4,
        melt_k: 148.,
    };
    /// As on Pluto. The stress is an estimate from laboratory creep.
    pub const NITROGEN: Self = Self {
        density_kg_m3: 970.,
        yield_pa: 1e4,
        melt_k: 63.,
    };
}

/// What decides where ice lies and how large it grows.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Cold {
    pub ice: Ice,
    pub gravity_m_s2: f64,
    /// Mean at the height of the plains.
    pub equator_k: f64,
    pub pole_k: f64,
    pub lapse_k_per_km: f64,
    /// Snow in a year, as metres of ice. None falls on a dry world.
    pub snow_m: f64,
    /// How much colder the coldest age was.
    pub colder_k: f64,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Glaciers {
    /// Depth at which ice starts to flow down a slope of one, in metres. About
    /// 11 for water ice on Earth and 30 on Mars.
    pub flow_m: f64,
    /// Height above which snow outlasts the summer, at the equator and at the
    /// poles. It may lie below the ground.
    pub snow_m: [f64; 2],
    /// The same in the coldest age, which cut the valleys.
    pub past_m: [f64; 2],
}

/// Fall of a large glacier along its valley.
const GRADE: f64 = 0.045;
/// Steepest wall that a trough keeps.
const WALL: f64 = 1.75;
/// Sample spacing of the land that paths follow, per range length.
pub(super) const COARSE: f64 = 0.05;
/// Heights beyond any world, for snow that lies nowhere or everywhere.
const FAR_M: f64 = 1e6;
/// Points of a path. The first is the bowl under a crest.
const STEPS: usize = 11;
/// Straight pieces for each step of a path.
const PARTS: usize = 3;
/// Cells for starts per range length.
const CELL: f64 = 0.24;
/// Reach of a small glacier in halves of its floor, before noise frays it.
const WIDE: f64 = 2.9;
/// Blocks and paths to remember before starting afresh.
const REMEMBER: usize = 1 << 13;
/// Blocks and paths that a memo may hold between single queries.
const LIGHT: usize = 1 << 12;

/// A point on a path: the bed there and half the width of its floor.
#[derive(Clone, Copy, Debug, Default)]
struct Stop {
    at: V,
    floor: f64,
    half: f64,
    /// Depth of the ice when it is full.
    thick: f64,
    /// Slope of the bed there, along the path.
    fall: V,
}
type Path = Arc<[Stop]>;

/// Paths worked out so far. A memo only saves time.
#[derive(Debug, Default)]
pub struct Paths {
    from: HashMap<[i64; 3], Option<Path>, BuildHasherDefault<Mixer>>,
    /// The paths that reach into each block.
    near: HashMap<[i64; 3], Vec<Path>, BuildHasherDefault<Mixer>>,
}

impl Paths {
    pub(super) fn is_light(&self) -> bool {
        self.from.len() <= LIGHT && self.near.len() <= LIGHT
    }
}

/// A valley at one place: distance from its line and height of its floor.
#[derive(Clone, Copy, Debug, Default)]
struct Trough {
    off: Grad,
    floor: Grad,
    half: f64,
    /// Depth of the ice when it is full.
    thick: Grad,
    share: f64,
    /// A main valley, or a small glacier.
    main: bool,
    /// Signed distance from the line of a main valley, in halves.
    side: f64,
    /// How much a small glacier has sunk the ground here, 0 to 1.
    sunk: Grad,
}
/// What `carve` found, for `cover` to use.
#[derive(Clone, Debug, Default)]
pub(super) struct Carved {
    /// Change of the form, in metres.
    pub by: Grad,
    /// How far ice has wiped out what water cut, 0 to 1.
    pub scour: f64,
    /// Every valley that reaches this place. A limit would drop one of them on
    /// one side of a line and leave a step there.
    troughs: Vec<Trough>,
    field: V,
    /// How much of the ice shows between samples.
    seen: f64,
    /// The same for the great valleys and their ice.
    wide: f64,
    snow: f64,
    past: f64,
}
#[derive(Clone, Copy, Debug, Default)]
pub(super) struct Cover {
    pub by: Grad,
    /// Depth of the ice in metres.
    pub depth: f64,
    /// Share of the ground or ice under rubble, 0 to 1.
    pub till: f64,
}

const ONE: Grad = Grad { v: 1., g: [0.; 3] };
/// min(a, b), rounded over a width `k`.
fn lower(a: Grad, b: Grad, k: f64) -> Grad {
    let gap = a.v - b.v;
    let root = (gap * gap + k * k).sqrt();
    let part = 0.5 * (1. - gap / root);
    Grad {
        v: 0.5 * (a.v + b.v - root),
        g: add(mul(a.g, part), mul(b.g, 1. - part)),
    }
}
/// max(a, b), rounded where they differ by less than `k`. Further off it is one
/// of them to the bit, so a part that joins from far below changes nothing.
fn higher(a: Grad, b: Grad, k: f64) -> Grad {
    let gap = less(a, b);
    if gap.v >= k {
        return a;
    }
    if gap.v <= -k {
        return b;
    }
    let q = gap.shift(k);
    b.plus(q.times(q).scale(0.25 / k))
}
fn less(a: Grad, b: Grad) -> Grad {
    a.plus(b.scale(-1.))
}

/// Gradient noise with its first and second derivatives.
fn curved(seed: u32, p: V) -> (Grad, [V; 3]) {
    let f = p.map(f64::floor);
    let c = f.map(|x| x as i64);
    let r = [p[0] - f[0], p[1] - f[1], p[2] - f[2]];
    let mut out = Grad::default();
    let mut bend = [[0.; 3]; 3];
    for corner in 0..8_i64 {
        let o = [corner & 1, (corner >> 1) & 1, corner >> 2];
        let g = spread(hash(seed, c[0] + o[0], c[1] + o[1], c[2] + o[2]));
        let at: V = std::array::from_fn(|a| r[a] - o[a] as f64);
        // The weight along each axis with two derivatives.
        let w: [V; 3] = std::array::from_fn(|a| {
            let t = r[a];
            let u = [
                t * t * t * (t * (t * 6. - 15.) + 10.),
                30. * t * t * (t * (t - 2.) + 1.),
                60. * t * (t * (2. * t - 3.) + 1.),
            ];
            if o[a] == 1 {
                u
            } else {
                [1. - u[0], -u[1], -u[2]]
            }
        });
        let value = dot(g, at);
        let all = w[0][0] * w[1][0] * w[2][0];
        let first: V = std::array::from_fn(|a| w[a][1] * w[(a + 1) % 3][0] * w[(a + 2) % 3][0]);
        out.v += value * all;
        for a in 0..3 {
            out.g[a] += g[a] * all + value * first[a];
            for b in 0..3 {
                let second = if a == b {
                    w[a][2] * w[(a + 1) % 3][0] * w[(a + 2) % 3][0]
                } else {
                    w[a][1] * w[b][1] * w[3 - a - b][0]
                };
                bend[a][b] += g[a] * first[b] + g[b] * first[a] + value * second;
            }
        }
    }
    (out.scale(1.35), bend.map(|row| mul(row, 1.35)))
}

/// A smooth field with two derivatives along the sphere.
#[derive(Clone, Copy, Debug, Default)]
struct Bent {
    f: Grad,
    /// Second derivatives, by rows.
    h: [V; 3],
}
impl Bent {
    /// Three octaves, the longest with waves of about `length`.
    fn of(seed: u32, field: V, length: f64) -> Self {
        let mut out = Self::default();
        for (i, (part, high)) in [(1., 1.), (2.3, 0.25), (5.9, 0.07)].into_iter().enumerate() {
            let k = part / length;
            let (q, b) = curved(seed ^ mix(0x61c8 + i as u32), mul(field, k));
            out.f.v += q.v * high;
            out.f.g = add(out.f.g, mul(q.g, high * k));
            for (sum, row) in out.h.iter_mut().zip(b) {
                *sum = add(*sum, mul(row, high * k * k));
            }
        }
        out
    }
    fn turn(&self, by: V) -> V {
        self.h.map(|row| dot(row, by))
    }
    /// Signed distance from the zero line. Where the field is nearly level
    /// the line is far, or a valley opens out.
    fn distance(&self, n: V, length: f64) -> Grad {
        let g = tangent(n, self.f.g);
        let root = (dot(g, g) + 0.2 / (length * length)).sqrt();
        let turn = tangent(n, self.turn(g));
        Grad {
            v: self.f.v / root,
            g: add(
                mul(g, 1. / root),
                mul(turn, -self.f.v / (root * root * root)),
            ),
        }
    }
}

/// Noise with `k` waves per range length.
fn wave(land: &Land, salt: u32, field: V, k: f64) -> Grad {
    let k = k / land.range_m;
    let q = noise(land.seed ^ salt, mul(field, k));
    Grad {
        v: q.v,
        g: mul(q.g, k),
    }
}

fn over(a: Grad, b: Grad) -> Grad {
    let k = 1. / b.v;
    Grad {
        v: a.v * k,
        g: mul(add(a.g, mul(b.g, -a.v * k)), k),
    }
}
/// A mean in which strong parts count far more than weak ones.
#[derive(Clone, Copy, Debug, Default)]
struct Blend {
    third: Grad,
    fourth: Grad,
    off: Grad,
    floor: Grad,
    half: f64,
    thick: Grad,
}
impl Blend {
    fn take(&mut self, t: &Trough, sunk: Grad) {
        let square = sunk.times(sunk);
        self.third = self.third.plus(square.times(sunk));
        let w = square.times(square);
        self.fourth = self.fourth.plus(w);
        self.off = self.off.plus(w.times(t.off));
        self.floor = self.floor.plus(w.times(t.floor));
        self.half += w.v * t.half;
        self.thick = self.thick.plus(w.times(t.thick));
    }
    fn mean(&self) -> Trough {
        Trough {
            off: over(self.off, self.fourth),
            floor: over(self.floor, self.fourth),
            half: self.half / self.fourth.v,
            thick: over(self.thick, self.fourth),
            share: 1.,
            main: false,
            side: 0.,
            sunk: over(self.fourth, self.third),
        }
    }
}

/// Points on a smooth line through the steps of a path: parabolas between the
/// middles of the steps, so that they meet without a corner.
fn smooth(stops: &[Stop]) -> Vec<Stop> {
    let mean = |a: &Stop, b: &Stop, k: f64| Stop {
        at: add(mul(a.at, 1. - k), mul(b.at, k)),
        floor: a.floor + (b.floor - a.floor) * k,
        half: a.half + (b.half - a.half) * k,
        thick: a.thick + (b.thick - a.thick) * k,
        fall: [0.; 3],
    };
    let last = stops.len() - 1;
    let mut out = vec![stops[0]];
    if last == 1 {
        // One step alone eases from the bowl into the basin.
        for part in 1..=2 * PARTS {
            let k = part as f64 / (2 * PARTS) as f64;
            let eased = mean(&stops[0], &stops[1], k * k * (3. - 2. * k));
            out.push(Stop {
                at: mean(&stops[0], &stops[1], k).at,
                ..eased
            });
        }
    }
    for i in 1..last {
        let a = if i == 1 {
            stops[0]
        } else {
            mean(&stops[i - 1], &stops[i], 0.5)
        };
        let c = if i + 1 == last {
            stops[last]
        } else {
            mean(&stops[i], &stops[i + 1], 0.5)
        };
        for part in 1..=PARTS {
            let k = part as f64 / PARTS as f64;
            out.push(mean(&mean(&a, &stops[i], k), &mean(&stops[i], &c, k), k));
        }
    }
    // The bowl at one end and the basin at the other are level.
    for i in 1..out.len() - 1 {
        let (a, b) = (out[i - 1], out[i + 1]);
        let along = add(b.at, mul(a.at, -1.));
        out[i].fall = mul(along, (b.floor - a.floor) / dot(along, along));
    }
    out
}

/// One straight piece of a path, seen from a place beside it. The nearest
/// point of a straight piece never jumps.
fn beside(a: &Stop, b: &Stop, n: V, field: V, reach: f64) -> Option<Trough> {
    let along = add(b.at, mul(a.at, -1.));
    let from = add(field, mul(a.at, -1.));
    let long = dot(along, along);
    let t = dot(from, along) / long;
    let part = t.clamp(0., 1.);
    let d = add(from, mul(along, -part));
    if dot(d, d) > reach * reach {
        return None;
    }
    let d = tangent(n, d);
    let slip = if t == part {
        mul(along, 1. / long)
    } else {
        [0.; 3]
    };
    // Level at both ends, so that the slope does not jump between pieces.
    let eased = part * part * (3. - 2. * part);
    let mix = |a: f64, b: f64| Grad {
        v: a + (b - a) * eased,
        g: mul(slip, (b - a) * 6. * part * (1. - part)),
    };
    let half = mix(a.half, b.half);
    // Rounded over the line itself, where the two sides meet.
    let round = (dot(d, d) + 0.01 * half.v * half.v).sqrt();
    // On the outside of a bend many places share one point of the path. The
    // slope there is the mean of both pieces, so it does not jump either.
    let (down, up) = (dot(a.fall, along), dot(b.fall, along));
    let drop = b.floor - a.floor;
    // A cubic that keeps those slopes at both ends.
    let bed = a.floor
        + part * (down + part * (3. * drop - 2. * down - up + part * (down + up - 2. * drop)));
    let floor = Grad {
        v: bed,
        g: add(mul(a.fall, 1. - part), mul(b.fall, part)),
    };
    Some(Trough {
        // Distances count from the edge of the floor.
        off: Grad {
            v: round - 0.1 * half.v,
            g: mul(d, 1. / round),
        }
        .plus(half.scale(-1.))
        .shift(half.v),
        floor,
        half: half.v,
        thick: mix(a.thick, b.thick),
        share: 1.,
        main: false,
        side: 0.,
        sunk: Grad::default(),
    })
}

impl Glaciers {
    pub(super) fn validate(&self) -> bool {
        (0.05..=5e4).contains(&self.flow_m)
            && self
                .snow_m
                .iter()
                .chain(&self.past_m)
                .all(|h| (-FAR_M..=FAR_M).contains(h))
            && self.past_m[0] <= self.snow_m[0]
            && self.past_m[1] <= self.snow_m[1]
    }

    /// The glaciers of a world with this much relief, if it ever had any.
    pub fn of(cold: Cold, relief_m: f64) -> Result<Option<Self>, String> {
        let Cold { ice, .. } = cold;
        if !(10. ..=30_000.).contains(&ice.density_kg_m3)
            || !(1. ..=1e8).contains(&ice.yield_pa)
            || !(1. ..=5000.).contains(&ice.melt_k)
            || !(1e-4..=1e3).contains(&cold.gravity_m_s2)
            || !(1. ..=1e4).contains(&cold.equator_k)
            || !(1. ..=1e4).contains(&cold.pole_k)
            || !(0. ..=50.).contains(&cold.lapse_k_per_km)
            || !(0. ..=1000.).contains(&cold.snow_m)
            || !(0. ..=1000.).contains(&cold.colder_k)
            || !(0. ..=1e8).contains(&relief_m)
        {
            return Err("invalid cold of a world".into());
        }
        if cold.snow_m == 0. {
            return Ok(None);
        }
        // Heavy snow outlasts a warmer summer.
        let lasts = ice.melt_k * (1. - 0.045 / (1. + 2.5 * cold.snow_m));
        let line = |ground_k: f64| {
            let over = ground_k - lasts;
            (over * 1000. / cold.lapse_k_per_km.max(1e-6)).clamp(-FAR_M, FAR_M)
        };
        let all = |less: f64| [line(cold.equator_k - less), line(cold.pole_k - less)];
        let out = Self {
            flow_m: (ice.yield_pa / (ice.density_kg_m3 * cold.gravity_m_s2)).clamp(0.05, 5e4),
            snow_m: all(0.),
            past_m: all(cold.colder_k),
        };
        let lowest = out.past_m[0].min(out.past_m[1]);
        Ok((lowest < 0.6 * relief_m).then_some(out))
    }

    /// Depth of a large glacier in its coldest age.
    pub(super) fn deep(&self, land: &Land) -> f64 {
        // Neither the relief nor the distance between valleys leaves room for
        // more.
        (self.flow_m / GRADE)
            .min(0.16 * land.relief_m)
            .min(0.05 * land.range_m)
    }
    /// Lowest ground that ice reaches when snow lasts above `snow`.
    fn reach(land: &Land, snow: f64) -> f64 {
        snow - 0.6 * (0.6 * land.relief_m - snow).max(0.)
    }

    /// The floor of the main valleys, rising into the high ground, and how
    /// mountainous the country is, 0 to 1.
    fn sole(&self, land: &Land, field: V, prior: Option<Grad>) -> (Grad, Grad) {
        // The broadest part of the same swell that raises the mountains.
        let up = wave(land, 0x3c6e_f372, field, 0.41)
            .scale(0.66)
            .shift(0.42)
            .soft_floor(0.2);
        let massif = up.fade(0.2, 0.75);
        // Ice digs deeper where the rock is weak and leaves bars between.
        let floor = up
            .times(up.shift(0.6))
            .scale(0.2 * land.relief_m)
            .plus(wave(land, 0x2f6b, field, 1.7).scale(0.11 * self.deep(land)));
        let Some(globe) = land.globe else {
            return (floor, massif);
        };
        // Low country has neither high floors nor mountains between them.
        let gain = prior.unwrap_or_else(|| {
            let g = globe.gain(land.seed, land.radius_m, field);
            land.places.gain(field, land.radius_m, g)
        });
        (floor.times(gain), massif.times(gain.fade(0.12, 0.5)))
    }

    /// The main valley near a place, and the form `up` with that valley cut.
    fn main(
        &self,
        land: &Land,
        n: V,
        field: V,
        past: f64,
        up: Grad,
        prior: Option<Grad>,
    ) -> (Trough, Grad) {
        let deep = self.deep(land);
        let long = 1.9 * land.range_m;
        let (floor, massif) = self.sole(land, field, prior);
        let low = Self::reach(land, past);
        let share = ramp(floor.v, low, low + 1.2 * deep) * ramp(massif.v, 0., 0.4);
        if share == 0. {
            return Default::default();
        }
        let line = Bent::of(land.seed ^ 0x6c1f, field, long).distance(n, long);
        // Harder rock narrows the valley.
        let wide = wave(land, 0x77d1, field, 1.3)
            .scale(0.75)
            .plus(wave(land, 0x77d2, field, 7.).scale(0.25))
            .plus(wave(land, 0x77d3, field, 21.).scale(0.1));
        let half = 1.6 * deep;
        let t = Trough {
            off: line.soft_abs(0.1 * half).plus(wide.scale(-deep)),
            floor,
            half,
            thick: ONE.scale(0.85 * deep),
            share,
            main: true,
            side: line.v / half,
            sunk: Grad::default(),
        };
        // The country stands high between the valleys. Mountains sink towards
        // them, so that spurs run down and end at the wall.
        let near = t.off.fade(0., 0.4 * land.range_m);
        let keep = near.scale(0.55 * share).shift(1. - 0.55 * share);
        let over = less(up, floor).soft_floor(0.03 * land.relief_m);
        let bank = t.off.fade(0.5 * half, 0.22 * land.range_m);
        let bank = bank.times(massif).scale(0.2 * land.relief_m * share);
        let sunk = up.plus(less(over.times(keep), over)).plus(bank);
        // Rubble and lakes level the low ground in it.
        let wall = Self::wall(&t, 0.9 * half, WALL, 2.2 * deep);
        let inside = less(ONE, t.off.fade(0.6 * half, 2.2 * half));
        let filled = sunk.plus(less(wall, sunk).soft_floor(0.1 * deep).times(inside));
        let cut = lower(filled, wall, 0.16 * deep);
        (t, up.plus(less(cut, up).scale(share)))
    }

    /// The path of the glacier that starts in one cell, if one does.
    fn path(&self, land: &Land, cell: [i64; 3], form: &mut impl FnMut(V) -> Grad) -> Option<Path> {
        let size = CELL * land.range_m;
        let deep = self.deep(land);
        let h = hash(land.seed ^ 0x2c7e, cell[0], cell[1], cell[2]);
        let [a, b, _] = spread(mix(h ^ 0x5bd1_e995));
        let o = spread(h);
        let inside: V = std::array::from_fn(|i| (cell[i] as f64 + 0.5 + 0.5 * o[i]) * size);
        let lift = |p: V| mul(p, land.radius_m / dot(p, p).sqrt().max(1e-9));
        let mut at = lift(inside);
        let gap = add(at, mul(inside, -1.));
        if dot(gap, gap) > 0.25 * size * size {
            return None;
        }
        if let Some(globe) = land.globe {
            // Low country holds no bowl. The form of the land costs far more
            // than this look at how high it can be.
            let past = Self::snow_line(land, self.past_m, mul(at, 1. / land.radius_m));
            let gain = globe.gain(land.seed, land.radius_m, at);
            let most = 1.2 * land.places.gain(at, land.radius_m, gain).v;
            if most * land.relief_m < past - 0.22 * land.relief_m {
                return None;
            }
        }
        let mut ground = |at: V| {
            let n = mul(at, 1. / land.radius_m);
            let past = Self::snow_line(land, self.past_m, n);
            let up = form(at);
            let (main, cut) = self.main(land, n, at, past, up, None);
            let cut = if main.share > 0. { cut } else { up };
            (main, tangent(n, cut.g), cut.v, past)
        };
        let (main, g, high, past) = ground(at);
        let slope = dot(g, g).sqrt();
        // Shade keeps snow, so more bowls look towards the pole.
        let shade = -g[2] * at[2] / (land.radius_m * slope.max(1e-9));
        let snow = past + (0.12 * a - 0.1 * shade) * land.relief_m;
        if !(0.22..1.6).contains(&slope)
            || high < snow
            || (main.share > 0. && main.off.v < 2.5 * main.half)
        {
            return None;
        }
        let low = Self::reach(land, past);
        let step = 0.055 * land.range_m;
        let size = 0.8 + 0.45 * b;
        let mut way = mul(g, -1. / slope);
        let mut out = Vec::with_capacity(STEPS);
        // The floor of the bowl is level and lies deep in the slope.
        let bowl = if land.shape.ridged { 0.9 } else { 0.5 };
        let mut floor = high - bowl * deep * size;
        let mut last = high;
        for i in 0..STEPS {
            let grown = i as f64 / (STEPS - 1) as f64;
            out.push(Stop {
                at,
                floor,
                half: deep
                    * size
                    * match i {
                        0 => 1.35,
                        1 => 0.85,
                        _ => 0.5 + 0.5 * grown,
                    },
                ..Stop::default()
            });
            // Ice keeps its way over small steps in the ground.
            let next = lift(add(at, mul(way, step)));
            let (main, g, high, _) = ground(next);
            let free = if main.share > 0. {
                ramp(main.off.v, main.half, 2.2 * main.half)
            } else {
                1.
            };
            let dig = deep * size * (0.3 + 0.25 * grown) * (0.1 + 0.9 * free);
            let bed = (high - dig).min(floor - 0.01 * step);
            let done = free == 0. && main.off.v < 0.3 * main.half;
            // It ends in a basin, for ice hardly flows up.
            if done || bed < low || high > last + 0.15 * deep {
                break;
            }
            // A pull weaker than the way so far cannot turn it round.
            let pull = add(way, mul(g, -0.93 / dot(g, g).sqrt().max(0.05)));
            let n = mul(next, 1. / land.radius_m);
            let pull = tangent(n, pull);
            way = mul(pull, 1. / dot(pull, pull).sqrt().max(1e-9));
            (at, floor, last) = (next, bed, high);
        }
        // Ice lies thin where it runs steeply.
        let end = out.len() - 1;
        if end == 0 {
            return None;
        }
        let fall: Vec<_> = (0..=end)
            .map(|i| {
                let (a, b) = (i.max(1) - 1, (i + 1).min(end));
                (out[a].floor - out[b].floor) / ((b - a) as f64 * step)
            })
            .collect();
        for (i, stop) in out.iter_mut().enumerate() {
            let near = &fall[i.max(1) - 1..(i + 2).min(end + 1)];
            let mean = near.iter().sum::<f64>() / near.len() as f64;
            stop.thick = (self.flow_m / mean.max(GRADE)).min(0.55 * stop.half);
        }
        Some(smooth(&out).into())
    }

    /// Farthest that a small glacier shapes the ground beside its line.
    fn wide(&self, land: &Land) -> f64 {
        2.3 * WIDE * self.deep(land)
    }

    /// The small glaciers around a place, the nearest part of each.
    fn small(
        &self,
        land: &Land,
        memo: &mut Paths,
        n: V,
        field: V,
        mut form: impl FnMut(V) -> Grad,
        out: &mut Carved,
    ) {
        let size = CELL * land.range_m;
        let reach = self.wide(land);
        let block = 0.5 * reach;
        let key = field.map(|x| (x / block).floor() as i64);
        if memo.near.len() >= REMEMBER {
            memo.near.clear();
        }
        if memo.from.len() >= REMEMBER {
            memo.from.clear();
        }
        let from = &mut memo.from;
        let near = memo.near.entry(key).or_insert_with(|| {
            let middle = key.map(|k| (k as f64 + 0.5) * block);
            // Half the diagonal of a block, and the longest path.
            let round = 0.87 * block + reach;
            let far = round + 0.055 * STEPS as f64 * land.range_m;
            let low = middle.map(|x| ((x - far) / size).floor() as i64);
            let high = middle.map(|x| ((x + far) / size).floor() as i64);
            let mut all = Vec::new();
            for i in low[0]..=high[0] {
                for j in low[1]..=high[1] {
                    for k in low[2]..=high[2] {
                        let cell = [i, j, k];
                        // Only cells that the surface crosses hold a start.
                        let c: V = std::array::from_fn(|a| (cell[a] as f64 + 0.5) * size);
                        let away = add(c, mul(middle, -1.));
                        if (dot(c, c).sqrt() - land.radius_m).abs() > 1.4 * size
                            || dot(away, away).sqrt() > far + 0.87 * size
                        {
                            continue;
                        }
                        let path = from
                            .entry(cell)
                            .or_insert_with(|| self.path(land, cell, &mut form))
                            .clone();
                        let Some(path) = path else { continue };
                        if path.iter().any(|s| {
                            let d = add(s.at, mul(middle, -1.));
                            dot(d, d).sqrt() < round + 0.03 * land.range_m
                        }) {
                            all.push(path);
                        }
                    }
                }
            }
            all
        });
        if near.is_empty() {
            return;
        }
        let ragged = wave(land, 0x4d1c, field, 11.)
            .scale(0.5)
            .plus(wave(land, 0x4d1d, field, 29.).scale(0.2));
        for path in near.iter() {
            // The pieces of a path blend, the nearest one most of all. Where
            // a bend folds over itself there is then no step.
            let mut all = Blend::default();
            for ends in path.windows(2) {
                let Some(t) = beside(&ends[0], &ends[1], n, field, reach) else {
                    continue;
                };
                let edge = t.off.plus(ragged.scale(t.half));
                let sunk = less(ONE, edge.fade(0.55 * t.half, WIDE * t.half));
                if sunk.v > 0. {
                    all.take(&t, sunk);
                }
            }
            if all.fourth.v > 0. {
                out.troughs.push(all.mean());
            }
        }
    }

    /// The wall of a trough above its floor: a hollow foot, then a slope of
    /// `steep` that eases off at a height of about `tall`.
    fn wall(t: &Trough, foot: f64, steep: f64, tall: f64) -> Grad {
        let x = t.off.shift(-t.half).soft_floor(0.25 * foot);
        let k = 1. / (x.v + foot);
        let rise = Grad {
            v: steep * x.v * x.v * k,
            g: mul(x.g, steep * x.v * (x.v + 2. * foot) * k * k),
        };
        let ease = rise.shift(-tall).soft_floor(0.2 * tall);
        rise.plus(ease.scale(-0.5))
            .plus(t.floor)
            .plus(t.off.scale(0.03))
    }

    fn snow_line(land: &Land, line: [f64; 2], n: V) -> f64 {
        let cold = match land.globe {
            Some(globe) => globe.cold(land.seed, land.radius_m, mul(n, land.radius_m)),
            None => n[2] * n[2],
        };
        line[0] + (line[1] - line[0]) * cold
    }

    /// Shape the form `up`, in metres, before gullies cut it. `form` gives the
    /// form at another place.
    pub(super) fn carve(
        &self,
        land: &Land,
        memo: &mut Paths,
        field: V,
        (up, prior): (Grad, Option<Grad>),
        spacing: f64,
        form: impl FnMut(V) -> Grad,
    ) -> Carved {
        let n = mul(field, 1. / dot(field, field).sqrt());
        let deep = self.deep(land);
        let seen = shown(2. * deep, spacing);
        // The great valleys rework the land far beyond their floors. Drawn from
        // afar without them, whole mountains would stand in their place.
        let wide = if land.shape.ridged {
            // On a globe they lie far apart, and the country between them is
            // higher than the land that water left.
            let size = if land.globe.is_some() { 1.9 } else { 0.4 };
            shown(size * land.range_m, spacing)
        } else {
            seen
        };
        let past = Self::snow_line(land, self.past_m, n);
        if wide == 0. || Self::reach(land, past) > land.relief_m {
            return Carved::default();
        }
        let up = Grad {
            v: up.v,
            g: tangent(n, up.g),
        };
        let mut out = Carved {
            snow: Self::snow_line(land, self.snow_m, n),
            past,
            field,
            seen,
            wide,
            ..Carved::default()
        };
        let (main, cut) = self.main(land, n, field, past, up, prior);
        let cut = if main.share > 0. { cut } else { up };
        let mut now = cut;
        if main.share > 0. {
            out.troughs.push(main);
        }
        if seen > 0. {
            self.small(land, memo, n, field, form, &mut out);
        }
        // Small glaciers sink the ground towards their beds. Their work
        // blends into the slopes and leaves no edge.
        let free = if main.share > 0. {
            let t = main.off.fade(0.7 * main.half, 1.5 * main.half);
            t.scale(main.share).shift(1. - main.share)
        } else {
            ONE
        };
        let mut rest = ONE;
        let (mut sum, mut total) = (Grad::default(), Grad::default());
        for t in out.troughs.iter().filter(|t| !t.main) {
            let mut w = t.sunk.times(free);
            if land.shape.ridged {
                // A bowl eats into the crest above it but does not plane it off.
                let tall = less(cut, t.floor).fade(-0.3 * deep, 1.6 * deep);
                let beside = t.off.fade(0.3 * t.half, 1.4 * t.half);
                w = w.times(less(ONE, tall.times(beside)));
            }
            rest = rest.times(less(ONE, w));
            sum = sum.plus(w.times(t.floor));
            total = total.plus(w);
        }
        if total.v > 1e-12 {
            let bed = over(sum, total);
            now = bed.plus(less(now, bed).times(rest));
        }
        for t in &out.troughs {
            let near = 1. - ramp(t.off.v, 0.9 * t.half, 1.7 * t.half);
            out.scour = out
                .scour
                .max(t.share * near * if t.main { wide } else { seen });
        }
        out.by = if land.shape.ridged {
            less(cut, up).scale(wide).plus(less(now, cut).scale(seen))
        } else {
            less(now, up).scale(seen)
        };
        out
    }

    /// The surface of the ice in one valley, for ice that ends at the height
    /// `low`. Below its end it lies under the ground.
    fn body(&self, land: &Land, t: &Trough, snow: f64, low: f64, full: f64) -> Grad {
        let wide = if t.main { 1.9 } else { 2.1 } * t.half;
        // A steep snout and then a nearly constant depth.
        let front = 0.5 * self.deep(land);
        let q = t.floor.shift(-low).scale(1. / front);
        let left = ONE.plus(q.scale(-1.));
        let rise = if q.v < 0. {
            q.scale(2.)
        } else if q.v < 1. {
            less(ONE, left.times(left))
        } else {
            ONE
        };
        let thick = t.thick.scale(full).times(rise);
        // Where the valley gives way to other ground the ice is gone.
        let gone = if !t.main {
            t.sunk.scale(-1.).shift(0.9).soft_floor(0.05)
        } else {
            ONE.scale((1. - 2. * t.share).max(0.))
        };
        let gone = gone.times(gone);
        let drop = gone.scale(2.4 * self.deep(land)).plus(
            gone.times(gone)
                .scale(land.relief_m.min(16. * self.deep(land))),
        );
        let bed = less(t.floor, drop);
        if thick.v < 0. {
            return bed.plus(thick);
        }
        // Melting lowers the edges of a tongue. Above the snow line the drift
        // from the walls raises them.
        let x = t.off.scale(1. / wide);
        let square = x.times(x);
        let snow = t.floor.fade(snow - 0.6 * front, snow + 1.6 * front);
        let arch = square
            .times(snow.scale(0.9).shift(-0.4))
            .plus(square.times(square).scale(-0.6));
        // The snout meets the ground without a crease.
        let grown = rise.fade(0., 0.3);
        bed.plus(thick.times(arch.times(grown).plus(ONE)))
    }

    /// Lay ice and rubble on the finished rock. `lean` is the
    /// slope that `carve` left. It has no edges and no craters, whose slopes
    /// turn within metres. `clear` is 0 where something has buried the floor.
    pub(super) fn cover(
        &self,
        land: &Land,
        c: &Carved,
        rock: Grad,
        lean: V,
        clear: f64,
        spacing: f64,
    ) -> Cover {
        let field = c.field;
        let troughs = &c.troughs;
        if troughs.is_empty() {
            return Cover::default();
        }
        let deep = self.deep(land);
        let ends = [Self::reach(land, c.snow), Self::reach(land, c.past)];
        let surface = |low: f64, full: f64| {
            troughs
                .iter()
                // Small glaciers end higher than the great ones they feed.
                .map(|t| {
                    let low = if t.main { low } else { low + 0.3 * deep };
                    self.body(land, t, c.snow, low, full)
                })
                .reduce(|a, b| higher(a, b, 0.4 * deep))
                .unwrap_or_default()
        };
        let mut out = Cover::default();
        let mut ice = surface(ends[0], 1.);
        // Nothing on the rock shows through deep ice.
        let bare = 1. - ramp(ice.v - rock.v, 0.1 * deep, 0.3 * deep);
        // Rubble stays on the floor and at the foot of the wall.
        let holds = clear
            * troughs.iter().fold(0.0_f64, |s, t| {
                let near = 1. - ramp(t.off.v, 1.1 * t.half, 1.7 * t.half);
                let sunk = if t.main { t.share } else { t.sunk.v };
                s.max(near * sunk)
            });
        // Each time the ice stood still it left a ridge around itself.
        let stands = [(0.12, 1.2, 1.), (0.4, 1.1, 0.7), (0.95, 1.05, 0.85)];
        for (i, (back, full, size)) in stands.into_iter().enumerate() {
            if holds == 0. || bare == 0. {
                break;
            }
            let salt = mix(0x3b9 ^ i as u32);
            let worn = 0.5
                + 1.1 * wave(land, salt, field, 6.).v
                + 0.8 * wave(land, salt ^ 0x40, field, 23.).v;
            let tall = 0.07 * deep * size * worn.clamp(0., 1.3);
            let seen = shown(4. * tall, spacing) * holds * bare * c.seen;
            if seen == 0. {
                continue;
            }
            let stood = surface((ends[0] - back * deep).max(ends[1]), full);
            // It lay on uneven ground, so the ridge winds and splits.
            let gap = less(rock, stood)
                .plus(wave(land, salt ^ 0x41, field, 13.).scale(0.07 * deep))
                .plus(wave(land, salt ^ 0x42, field, 37.).scale(0.025 * deep));
            let lean = Grad {
                v: 0.,
                g: add(gap.g, add(lean, mul(rock.g, -1.))),
            };
            let steep = lean.slope();
            // On a wall there is no room for a ridge as high as on the floor.
            let high = tall * (1.2 / steep.max(1.2));
            let steep = steep.clamp(0.12, 0.6);
            let x = gap.scale(1. / (steep * 2.6 * tall));
            if x.v.abs() < 1. {
                let hump = less(ONE, x.times(x));
                let hump = hump.times(hump);
                out.by = out.by.plus(hump.scale(high * seen));
                out.till = out.till.max(hump.v * seen);
            }
            if i == 0 {
                // Ground that the ice has only just left is still bare.
                out.till = out
                    .till
                    .max(0.75 * holds * ramp(-gap.v, -0.03 * deep, 0.12 * deep));
            }
        }
        // The floor is no table. Bars of hard rock stand in it, and rubble
        // lies in mounds, many in one place and none in the next.
        for (k, tall, bar) in [
            (1.3, 0.14, true),
            (0.36, 0.035, false),
            (0.15, 0.016, false),
        ] {
            let size = k * deep;
            let seen = shown(size, spacing) * holds * bare * c.seen;
            if seen == 0. {
                break;
            }
            let q = wave(land, 0x3e50, field, land.range_m / size);
            let q = if bar {
                q.shift(-0.28).soft_floor(0.12)
            } else {
                let some = wave(land, 0x3e60, field, 4.3).shift(0.05).soft_floor(0.1);
                q.times(some.scale(2.))
            };
            out.by = out.by.plus(q.scale(tall * deep * seen));
        }
        let first = &troughs[0];
        if first.main && bare > 0. {
            // One river winds down the valley and has cut into its floor.
            let bed = 0.07 * deep;
            let sign = if first.side > 0. { 1. } else { -1. };
            let x = first
                .off
                .scale(sign)
                .plus(wave(land, 0x3e71, field, 4.7).scale(0.75 * first.half))
                .plus(wave(land, 0x3e72, field, 17.).scale(0.16 * first.half));
            let x = Grad {
                v: x.v + first.side * first.half - sign * first.off.v,
                g: x.g,
            };
            let seen = shown(2. * bed, spacing) * holds * bare * c.seen;
            let bank = less(x.soft_abs(0.4 * bed).fade(0.3 * bed, 2.6 * bed), ONE);
            out.by = out.by.plus(bank.scale(0.018 * deep * seen));
        }
        if ice.v < rock.v - 0.25 * deep {
            return out;
        }
        let laid = ramp(ice.v - rock.v, 0.02 * deep, 0.2 * deep);
        // Rubble from two joining glaciers runs down the middle as a dark
        // stripe. It shields the ice, which then stands a little higher.
        // Ice that bends over a step tears open. The stripes do not count.
        let torn = 0.25 + ramp(ice.slope(), 0.07, 0.35);
        let mut dark = 0.;
        if first.main && laid > 0. {
            let low = 1. - ramp(first.floor.v, ends[0] + 0.3 * deep, c.snow + 0.5 * deep);
            let fray = 0.04 * wave(land, 0x71f4, field, 31.).v;
            for (i, at) in [-0.62, -0.1, 0.44].into_iter().enumerate() {
                let salt = mix(0x7200 + i as u32);
                let own = wave(land, salt, field, 0.7).v;
                let sway = 0.35 * wave(land, salt ^ 0x77, field, 1.3).v;
                let width =
                    0.15 * (-0.1 + 2.2 * wave(land, salt ^ 0x78, field, 0.9).v).clamp(0., 1.);
                let x = (first.side + sway + fray - at - 0.3 * own) / width.max(0.01);
                if x.abs() < 1. && width > 0. {
                    let hump = 1. - x * x;
                    // A stripe thins out and does not end at full height.
                    let tall = 0.04 * deep * low * laid * ramp(width, 0., 0.05);
                    let sign = if first.side > 0. { 1. } else { -1. };
                    let lean = -4. * hump * x * tall * sign / (width * first.half);
                    ice = ice.plus(Grad {
                        v: hump * hump * tall,
                        g: mul(first.off.g, lean),
                    });
                    dark += hump * hump * low * ramp(width, 0., 0.05);
                }
            }
        }
        let mut size = (6. * self.flow_m).min(0.4 * deep);
        for octave in 0..3_u32 {
            let seen = shown(size, spacing);
            if seen == 0. {
                break;
            }
            let q = wave(land, 0x5c40 + octave, field, land.range_m / size).soft_abs(0.08);
            ice = ice.plus(q.shift(-0.3).scale(-0.17 * size * torn * seen));
            size *= 0.5;
        }
        let ground = rock.plus(out.by);
        let k = 0.02 * deep;
        // On an open side, where no wall holds it, ice drapes the slope and
        // thins out.
        let most = troughs.iter().fold(Grad::default(), |sum, t| {
            let near = if t.main {
                less(ONE, t.off.fade(1.7 * t.half, 2.6 * t.half))
            } else {
                t.sunk
            };
            sum.plus(t.thick.times(near).scale(1.3 * t.share))
        });
        let over = lower(less(ice, ground), most, 2. * k);
        if over.v > -k {
            let laid = if over.v < k {
                over.shift(k).times(over.shift(k)).scale(0.25 / k)
            } else {
                over
            };
            let seen = c.wide;
            out.by = out.by.plus(laid.scale(seen));
            out.depth = laid.v * seen;
            // Along its edge and at its end the ice is dirty.
            let edge = 1. - ramp(over.v, 0., 0.12 * deep);
            let covered = ramp(over.v, -k, k);
            out.till += (dark.max(0.7 * edge) - out.till) * covered;
        }
        out
    }
}
