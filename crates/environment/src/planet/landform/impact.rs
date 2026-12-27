//! Craters, for worlds where nothing wears them away faster than they fall.
//!
//! Each size has a lattice. A cell holds one crater or none, so a place only
//! asks the cells around it and needs no list of impacts.
use super::{
    Basins, Faults, Grad, Hues, Lanes, Mixer, Renewed, Stain, V, add, dot, hash, mix, mul, noise,
    ramp, shown, spread, turn,
};
use crate::planet::{Soil, brightness};
use serde::{Deserialize, Serialize};
use std::{collections::HashMap, hash::BuildHasherDefault, sync::Arc};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Impacts {
    /// Share of cells with a crater, 0 to 1. Old ground has more.
    pub share: f64,
    /// Rim to rim, in metres. Thick air burns the small ones up.
    pub largest_m: f64,
    pub smallest_m: f64,
    /// Wider craters slump: flat floors, less depth, a central peak. The
    /// width falls with gravity, near 15 km on the Moon and 3 km on Earth.
    pub simple_m: f64,
    /// A long history. Without it all craters are round and lie on one ground,
    /// bit for bit as before.
    #[serde(default)]
    pub history: Option<History>,
}

/// The liquid of a sea.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Brine {
    /// Share of the light that deep liquid sends back, as linear red, green and
    /// blue.
    pub hue: [f64; 3],
    pub freezes_k: f64,
    /// Temperature of a liquid that is hot enough to shine by itself, or 0.
    #[serde(default)]
    pub glows_k: f64,
}

impl Brine {
    /// The liquid as ice. Bubbles in it make it pale, with a hint of its colour.
    /// Lava has none, and sets as a dark plain.
    pub(in crate::planet) fn frozen(&self, soil: Soil) -> Soil {
        if self.glows_k > 0. {
            return Soil {
                pale: 0.07,
                hue: Some([1.12, 0.98, 0.9]),
                ..soil
            };
        }
        let most = self.hue.iter().fold(0.001, |a: f64, b| a.max(*b));
        let light = self.hue.map(|v| (v / most).powf(0.08));
        let mean = brightness(light);
        Soil {
            pale: 0.68,
            hue: Some(light.map(|v| v / mean)),
            ..soil
        }
    }

    /// How the floor of a sea looks through liquid of this depth. `stir` says
    /// how much of the floor floats in it, 0 to 1, and `own` how bright the
    /// liquid is here against its mean. `crack` is 1 where its crust is open.
    pub(in crate::planet) fn over(
        &self,
        floor: Soil,
        deep_m: f64,
        [stir, own, crack]: [f64; 3],
    ) -> Soil {
        let most = self.hue.iter().fold(0.001, |a: f64, b| a.max(*b));
        let below = floor.light();
        let light: [f64; 3] = std::array::from_fn(|c| {
            // The light that the liquid sends back also goes farthest in it.
            let far_m = 35. + 85. * self.hue[c] / most;
            let seen = (-deep_m.max(0.) / far_m).exp();
            let cloudy = 0.3 * stir * (-deep_m.max(0.) / 700.).exp();
            // Over a shallow floor less light is lost below.
            let deep = self.hue[c] * own * (1. + 0.7 * (-deep_m.max(0.) / 1200.).exp());
            let deep = deep.min(1.);
            deep + (0.6 * below[c] - deep) * (seen + cloudy * (1. - seen))
        });
        let pale = brightness(light);
        Soil {
            // `Soil::light` adds this much to all ground.
            pale: ((pale - 0.03) / 0.9).max(0.),
            hue: Some(light.map(|v| v / pale)),
            // Plates of crust cool it, and it shines from the cracks between them.
            heat: if self.glows_k > 0. {
                (0.08 + 0.92 * crack * (0.8 + 0.4 * stir)).clamp(0., 1.)
            } else {
                floor.heat
            },
            ..floor
        }
    }
}

/// How high land and low land lie over a world, and so where its coasts run.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Lands {
    /// Lands along a radius. One of 1 has a single great land, one of 8 a
    /// thousand islands.
    pub many: f64,
    /// Smooth coasts at 0, and bays within bays at 1.
    pub ragged: f64,
    /// Round lands at 0. Towards 1 they are long chains, and towards -1 long
    /// straits part them.
    pub chains: f64,
    /// How far pushing plates and flows have bent all of it, 0 to 1.
    pub bent: f64,
    /// Lifts the side that this points to over the other, by its length.
    pub lean: [f64; 3],
}

impl Lands {
    fn validate(&self) -> bool {
        (0.3..=20.).contains(&self.many)
            && (0. ..=1.).contains(&self.ragged)
            && (-1. ..=1.).contains(&self.chains)
            && (0. ..=1.).contains(&self.bent)
            && self.lean.iter().all(|v| (-1. ..=1.).contains(v))
    }
}

/// What billions of years do to a world of craters.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct History {
    /// Share of the world where lava has filled all ground below `flood_m`.
    /// Only later impacts mark it.
    pub flood: f64,
    pub flood_m: f64,
    /// How dark that lava is against the older land, 0 to 1. Dust hides it. Below
    /// zero, down to -1, it is bright ice instead.
    pub dark: f64,
    /// Share of the places for a young crater with bright rays that have one.
    pub rays: f64,
    /// Height of folds and swells, as a share of the full relief. The rest of
    /// the relief is room for craters.
    pub swell: f64,
    /// Grey to rust red.
    pub iron: f64,
    /// How much regions differ in brightness, 0 to 1.
    pub patchy: f64,
    /// Share of the places for a lake of lava that have one.
    pub vents: f64,
    /// How much sulfur such lakes have thrown over the land, 0 to 1.
    #[serde(default = "all")]
    pub sulfur: f64,
    /// Sine of the latitude where ice around the poles begins, 1 for none.
    pub cap: f64,
    /// How far winds have cut that ice into spirals, 0 to 1. It takes air and dust.
    #[serde(default)]
    pub cut: f64,
    /// Width of dimples between a net of ridges, as on Triton, 0 for none.
    #[serde(default)]
    pub dimple_m: f64,
    /// Width of one giant crater, 0 for none. It is part of the oldest land.
    #[serde(default)]
    pub giant_m: f64,
    /// How bright the plain ground is, 0 to 1.
    #[serde(default = "middle")]
    pub pale: f64,
    /// How much brighter than the rest all fresh craters are, 0 to 1.
    #[serde(default)]
    pub splash: f64,
    /// Dust and tar on the ground, the lowest first.
    #[serde(default)]
    pub stains: [Option<Stain>; 2],
    /// The materials of the ground. Without them it is grey, rust and sulfur.
    #[serde(default)]
    pub hues: Option<Hues>,
    /// What its seas are made of. Without it they are water.
    #[serde(default)]
    pub sea: Option<Brine>,
    /// The shapes of land and sea. Without it all worlds share one kind.
    #[serde(default)]
    pub lands: Option<Lands>,
    /// The widest impacts of all, from before everything else.
    #[serde(default)]
    pub basins: Option<Basins>,
    /// A side with younger ground.
    #[serde(default)]
    pub renewed: Option<Renewed>,
    /// How much rarer wide craters are than narrow ones, and how worn most of
    /// them are, 0 to 1.
    #[serde(default)]
    pub settled: f64,
    /// How much younger, smoother and higher the bright regions are, 0 to 1.
    /// Without it their colour says nothing about the ground.
    #[serde(default)]
    pub varied: f64,
    /// Lanes of younger ice.
    #[serde(default)]
    pub lanes: Option<Lanes>,
    /// Lines where the crust broke, the oldest first.
    pub faults: [Option<Faults>; 3],
}

fn all() -> f64 {
    1.
}
fn middle() -> f64 {
    0.5
}

impl History {
    fn validate(&self, radius_m: f64) -> bool {
        self.basins.is_none_or(|b| b.validate(radius_m))
            && self.sea.is_none_or(|s| {
                s.hue.iter().all(|c| (0.001..=1.).contains(c))
                    && (1. ..=5000.).contains(&s.freezes_k)
            })
            && self.lands.is_none_or(|l| l.validate())
            && self.renewed.is_none_or(|r| r.validate(radius_m))
            && self.flood_m.abs() <= 1e6
            && (0. ..=1e7).contains(&self.giant_m)
            && (self.dimple_m == 0. || (10. ..=1e6).contains(&self.dimple_m))
            && [
                self.flood,
                self.dark.abs(),
                self.pale,
                self.splash,
                self.rays,
                self.swell,
                self.iron,
                self.patchy,
                self.vents,
                self.sulfur,
                self.cap,
                self.cut,
                self.settled,
                self.varied,
            ]
            .iter()
            .all(|v| (0. ..=1.).contains(v))
            && self.faults.iter().flatten().all(Faults::validate)
            && self.stains.iter().flatten().all(Stain::validate)
            && self.lanes.is_none_or(|l| l.validate())
            && self.hues.is_none_or(|h| h.validate())
    }
}

/// What the impacts of a world with a history do to one place.
#[derive(Clone, Copy, Debug, Default)]
pub(super) struct Marks {
    /// Craters from before the lava, and those after it.
    pub old: Grad,
    pub new: Grad,
    /// 1 at a rim and -1 on a floor, for both.
    pub rims: [f64; 2],
    /// How bright fresh rock from below makes the ground, 0 to 1.
    pub ray: f64,
    /// How much this is clean ice or rock in and around a young crater.
    pub spot: f64,
}

/// Craters of one lattice are 0.6 to 1 times its size, and this share of a
/// cell. Their blankets then never reach past the neighbouring cells.
const FILL: f64 = 0.45;
/// Reach of a blanket in crater radii.
const BLANKET: f64 = 2.2;
/// Halvings from the largest size.
const SIZES: u32 = 14;

/// One crater.
#[derive(Clone, Copy, Debug)]
struct Scar {
    seed: u32,
    on: V,
    width: f64,
    /// 0 is fresh, 1 all but gone.
    age: f64,
    /// Came after the lava.
    late: bool,
    rayed: bool,
}

/// Craters of one size.
#[derive(Clone, Copy)]
struct Layer {
    size: f64,
    cell: f64,
    salt: u32,
    share: f64,
    rayed: bool,
}

type Cell = [i64; 3];
type Known<T> = HashMap<[u64; 4], T, BuildHasherDefault<Mixer>>;

/// Craters found so far. It only saves time.
#[derive(Debug, Default)]
pub(super) struct Scars {
    /// Each with the cell it belongs to, after larger ones took their room.
    all: Known<Option<Scar>>,
    /// Those that can reach into a cell.
    near: Known<Arc<[Scar]>>,
}

impl Scars {
    const REMEMBER: usize = 1 << 17;
    pub(super) fn is_light(&self) -> bool {
        self.all.len() <= 1 << 14
    }
}

/// Reach of a ray in crater radii, and the share of a cell that its crater
/// then takes.
const RAY: f64 = 11.;
const SPARSE: f64 = 0.09;
/// No other crater begins this close to one, as a share of both radii.
const APART: f64 = 1.15;

fn address(layer: usize, c: Cell) -> [u64; 4] {
    [layer as u64, c[0] as u64, c[1] as u64, c[2] as u64]
}
fn cell_of(p: V, cell: f64) -> Cell {
    p.map(|x| (x / cell).floor() as i64)
}
fn around(c: Cell) -> impl Iterator<Item = Cell> {
    (0..27_i64).map(move |at| [c[0] + at % 3 - 1, c[1] + at / 3 % 3 - 1, c[2] + at / 9 - 1])
}

impl Impacts {
    pub(super) fn validate(&self, radius_m: f64) -> bool {
        (0. ..=1.).contains(&self.share)
            && (1. ..=1e7).contains(&self.smallest_m)
            && (self.smallest_m..=radius_m * 0.5).contains(&self.largest_m)
            && (1. ..=1e9).contains(&self.simple_m)
            && self.history.is_none_or(|h| h.validate(radius_m))
    }

    /// Depth of the deepest crater, or of the deepest canyon where nothing falls.
    pub fn deepest(&self) -> f64 {
        match &self.history {
            Some(h) if self.share == 0. => {
                let all = h.faults.iter().flatten();
                all.fold(0., |most, f| f.depth_m.max(most))
            }
            _ => self.depth(self.largest_m),
        }
    }

    /// Depth of a fresh crater below the ground around it.
    pub fn depth(&self, width: f64) -> f64 {
        // A wide crater deepens only with the fourth root of its width.
        let slump = (width / self.simple_m).max(1.);
        0.17 * width / slump * slump.sqrt().sqrt()
    }

    /// Height that the impacts add or take at a place on the sphere, and how
    /// near it is to a rim (1) or a floor (-1).
    /// `even` runs a floor into its wall without an edge.
    pub(super) fn dig(
        &self,
        seed: u32,
        radius_m: f64,
        field: V,
        spacing: f64,
        even: bool,
    ) -> (Grad, f64) {
        let mut out = Grad::default();
        let mut crest = 0.;
        for octave in 0..SIZES {
            let size = self.largest_m / f64::from(1_u32 << octave);
            let seen = shown(0.6 * size, spacing);
            if size < self.smallest_m || seen == 0. {
                break;
            }
            let cell = size / FILL;
            let c = field.map(|x| (x / cell).floor() as i64);
            for at in 0..27_i64 {
                let id = [c[0] + at % 3 - 1, c[1] + at / 3 % 3 - 1, c[2] + at / 9 - 1];
                let h = hash(seed ^ mix(0x3c1d + octave), id[0], id[1], id[2]);
                let more = mix(h ^ 0x5bd1_e995);
                let part = |shift: u32| f64::from((more >> shift) & 1023) * (1. / 1023.);
                if part(0) >= self.share {
                    continue;
                }
                let o = spread(h);
                let inside: V = std::array::from_fn(|a| (id[a] as f64 + 0.5 + 0.5 * o[a]) * cell);
                // Lift the centre to the surface. A cell whose centre is far
                // from it belongs to no crater.
                let on = mul(inside, radius_m / dot(inside, inside).sqrt().max(1e-9));
                let gap = add(on, mul(inside, -1.));
                if dot(gap, gap) > 0.25 * cell * cell {
                    continue;
                }
                let width = size * (0.6 + 0.4 * part(10));
                let r = 0.5 * width;
                let d = add(field, mul(on, -1.));
                let q = dot(d, d);
                if q >= BLANKET * BLANKET * r * r {
                    continue;
                }
                // Later impacts and creeping dust soften the old ones.
                let young = 1. - part(20);
                let fresh = 0.2 + 0.8 * young * young;
                let (v, slope, rim) = self.profile(q.sqrt() / r, width, fresh, even);
                let far = q.sqrt().max(1e-6);
                out.v += v * seen;
                out.g = add(out.g, mul(d, slope / (r * far) * seen));
                crest += rim * seen;
            }
        }
        (out, crest.clamp(-1., 1.))
    }

    /// All sizes of crater, the largest first.
    fn layers(&self, history: &History) -> ([Layer; 20], usize) {
        let none = Layer {
            size: 0.,
            cell: 1.,
            salt: 0,
            share: 0.,
            rayed: false,
        };
        let (mut all, mut n) = ([none; 20], 0);
        let mut add = |layer: Layer| {
            if layer.size >= self.smallest_m && layer.share > 0. {
                all[n] = layer;
                n += 1;
            }
        };
        for octave in 0..SIZES {
            let size = self.largest_m / f64::from(1_u32 << octave);
            if (2..8).contains(&octave) {
                add(Layer {
                    size,
                    cell: size / SPARSE,
                    salt: 0x7a11 + octave,
                    share: history.rays,
                    rayed: true,
                });
            }
            add(Layer {
                size,
                cell: size / FILL,
                salt: 0x3c1d + octave,
                // Few wide bodies were left once the crust was hard.
                share: self.share
                    * (1. - history.settled * (1. - ramp(f64::from(octave), -0.6, 4.))),
                rayed: false,
            });
        }
        (all, n)
    }

    /// The crater that would lie in a cell if nothing else were near.
    fn wish(&self, layer: &Layer, seed: u32, radius_m: f64, id: Cell) -> Option<Scar> {
        let h = hash(seed ^ mix(layer.salt), id[0], id[1], id[2]);
        let more = mix(h ^ 0x5bd1_e995);
        let part = |shift: u32| f64::from((more >> shift) & 1023) * (1. / 1023.);
        if part(0) >= layer.share {
            return None;
        }
        let o = spread(h);
        let inside: V = std::array::from_fn(|a| (id[a] as f64 + 0.5 + 0.5 * o[a]) * layer.cell);
        // Lift the centre to the surface, unless that is far away.
        let on = mul(inside, radius_m / dot(inside, inside).sqrt().max(1e-9));
        let gap = add(on, mul(inside, -1.));
        if dot(gap, gap) > 0.2 * layer.cell * layer.cell {
            return None;
        }
        let width = layer.size * (0.6 + 0.4 * part(10));
        let age = if layer.rayed { 0. } else { part(20) };
        // Few large bodies were left when the lava came.
        let last = 0.3 - 0.2 * ramp(width / self.largest_m, 0.05, 0.4);
        let late = age < last;
        Some(Scar {
            seed: more,
            on,
            width,
            // Those on the lava have had time to wear too.
            age: if late { 0.75 * age / last } else { age },
            late,
            rayed: layer.rayed,
        })
    }

    /// The one giant crater of a world.
    fn giant(&self, seed: u32, radius_m: f64) -> Option<Scar> {
        let width = self.history?.giant_m;
        let seed = mix(seed ^ 0x61a7);
        let on = spread(seed);
        let far = dot(on, on).sqrt().max(1e-9);
        (width > 0.).then(|| Scar {
            seed,
            on: mul(on, radius_m / far),
            width,
            age: 0.3,
            late: false,
            rayed: false,
        })
    }

    /// The crater of a cell. Larger ones keep their surroundings clear, so rims
    /// never cross. Only small ones may lie on the floor of a large one.
    fn find(
        &self,
        layers: &[Layer],
        at: usize,
        seed: u32,
        radius_m: f64,
        id: Cell,
        known: &mut Scars,
    ) -> Option<Scar> {
        let key = address(at, id);
        if let Some(scar) = known.all.get(&key) {
            return *scar;
        }
        let layer = &layers[at];
        let mut out = self.wish(layer, seed, radius_m, id);
        if let Some(scar) = out {
            let crossed = |big: &Scar| {
                let d = add(big.on, mul(scar.on, -1.));
                let q = dot(d, d);
                let (a, b) = (0.5 * big.width, 0.5 * scar.width);
                let room = APART * (a + b);
                let floor = 0.55 * a - b;
                q < room * room && !(b < 0.09 * a && q < floor * floor)
            };
            let same = around(id).filter(|o| *o != id).any(|o| {
                self.wish(layer, seed, radius_m, o).is_some_and(|other| {
                    (other.width, other.seed) > (scar.width, scar.seed) && crossed(&other)
                })
            });
            let clear = !same
                && !self.giant(seed, radius_m).as_ref().is_some_and(crossed)
                && (0..at).all(|up| {
                    let c = cell_of(scar.on, layers[up].cell);
                    let near = self.near(layers, up, seed, radius_m, c, known);
                    !near.iter().any(crossed)
                });
            if !clear {
                out = None;
            }
        }
        known.all.insert(key, out);
        out
    }

    fn near(
        &self,
        layers: &[Layer],
        at: usize,
        seed: u32,
        radius_m: f64,
        c: Cell,
        known: &mut Scars,
    ) -> Arc<[Scar]> {
        let key = address(at, c);
        if let Some(near) = known.near.get(&key) {
            return near.clone();
        }
        let near: Arc<[Scar]> = around(c)
            .filter_map(|id| self.find(layers, at, seed, radius_m, id, known))
            .collect();
        known.near.insert(key, near.clone());
        near
    }

    /// The impacts of a world with a history. Craters age, small ones faster.
    /// Large ones have uneven outlines, terraces and peaks. A layer `buried_m`
    /// thick hides the shallow ones.
    pub(super) fn marks(
        &self,
        history: &History,
        seed: u32,
        radius_m: f64,
        field: V,
        [spacing, buried_m]: [f64; 2],
        known: &mut Scars,
    ) -> Marks {
        if known.all.len() > Scars::REMEMBER {
            *known = Scars::default();
        }
        let mut out = Marks::default();
        let (layers, n) = self.layers(history);
        let layers = &layers[..n];
        for (at, layer) in layers.iter().enumerate() {
            let seen = shown(0.6 * layer.size, spacing);
            if seen == 0. {
                break;
            }
            let c = cell_of(field, layer.cell);
            for scar in self.near(layers, at, seed, radius_m, c, known).iter() {
                let r = 0.5 * scar.width;
                let d = add(field, mul(scar.on, -1.));
                let q = dot(d, d);
                if scar.rayed && q < RAY * RAY * r * r {
                    out.ray = out.ray.max(scar.ray(d) * seen);
                }
                if q >= BLANKET * BLANKET * r * r {
                    continue;
                }
                let (by, rim) = self.scar(*scar, d);
                // Only what is deeper than a layer on it still shows.
                let open = if buried_m > 0. {
                    let deep = self.depth(scar.width) * self.left(scar.age, scar.width);
                    1. / (1. + (1.6 * buried_m / deep).powi(2))
                } else {
                    1.
                };
                let (by, rim) = (by.scale(open), rim * open);
                if scar.late && history.splash > 0. {
                    // It lies in the bowl and thins out over the blanket. Wide
                    // floors fill up with older dirt.
                    let torn = noise(scar.seed ^ 0x2b, mul(d, 1.7 / r)).v
                        + 0.6 * noise(scar.seed ^ 0x2c, mul(d, 4.1 / r)).v;
                    let t = q.sqrt() / r * (1. + 0.7 * torn);
                    let wide = 1. - 0.7 * ramp(scar.width / self.largest_m, 0.1, 0.4);
                    let fall = 1. - 0.7 * ramp(t, 0.6, 1.3) - 0.3 * ramp(t, 1., 1.9);
                    let left = (1. - scar.age).powi(2);
                    out.spot = out.spot.max(left * wide * fall * seen * open);
                }
                let (sum, rims) = if scar.late {
                    (&mut out.new, &mut out.rims[1])
                } else {
                    (&mut out.old, &mut out.rims[0])
                };
                *sum = sum.plus(by.scale(seen));
                *rims += rim * seen;
            }
        }
        if let Some(scar) = self.giant(seed, radius_m) {
            let r = 0.5 * scar.width;
            let d = add(field, mul(scar.on, -1.));
            if dot(d, d) < BLANKET * BLANKET * r * r {
                let (by, rim) = self.scar(scar, d);
                // Ice this wide sinks back, and the relief has to hold it.
                let deep = (0.04 * radius_m / self.depth(scar.width)).min(1.);
                out.old = out.old.plus(by.scale(deep));
                out.rims[0] += rim;
            }
        }
        out.rims = out.rims.map(|r| r.clamp(-1., 1.));
        out
    }

    /// Share of its depth that a crater still has. Small ones fill in sooner
    /// than large ones.
    fn left(&self, age: f64, width: f64) -> f64 {
        let pace = 1. - ramp(width / self.largest_m, 0., 0.15);
        let settled = self.history.map_or(0., |h| h.settled);
        // With time a floor rises and a rim slumps, so that most are shallow.
        let age = age + settled * age * (1. - age);
        0.06 + 0.94 * kept(age, pace)
    }

    /// Height and slope of one crater at `d` from its centre, and how near this
    /// is to its rim or floor.
    fn scar(&self, scar: Scar, d: V) -> (Grad, f64) {
        let Scar {
            seed, width, age, ..
        } = scar;
        let r = 0.5 * width;
        let far = dot(d, d).sqrt().max(1e-6);
        // How far it is past a plain bowl, 0 to 1.
        let large = ramp(width / self.simple_m, 0.8, 3.);
        // Slumped walls leave scallops, small bowls are nearly round.
        let bend = noise(seed, mul(d, 1.6 / r)).scale(0.05 + 0.05 * large);
        let bend = if large > 0. {
            bend.plus(noise(seed ^ 0x51, mul(d, 5. / r)).scale(0.04 * large))
                .plus(noise(seed ^ 0x52, mul(d, 13. / r)).scale(0.02 * large))
        } else {
            bend
        };
        // Its gradient is by d / r, up to the factors above. Close enough.
        let t = far / r * (1. + bend.v);
        let out_t = add(
            mul(d, (1. + bend.v) / (far * r)),
            mul(bend.g, 1.6 * far / (r * r)),
        );

        let depth = self.depth(width) * self.left(age, width);
        let rim = 0.21 * depth * (1. - 0.5 * age);
        let slump = (self.simple_m / width).min(1.);
        let floor = (0.72 * (1. - slump.sqrt() * slump.sqrt().sqrt())).max(0.35 * age);
        let wall = (depth + rim) / (1. - floor * floor);
        let up = (t * t - floor * floor).max(0.);
        let foot = 0.3 * floor * floor + 1e-4;
        let gain = wall * (1. + foot / (1. - floor * floor));
        let k = 1. / (up + foot);
        let mut bowl = (
            gain * up * up * k - depth,
            if up > 0. {
                2. * gain * t * up * (up + 2. * foot) * k * k
            } else {
                0.
            },
        );
        let terraced = large * (1. - ramp(age, 0.2, 0.7));
        if terraced > 0. && t > floor && t < 1. {
            // Steps where the wall slid down in blocks.
            let wide = 1. / (1. - floor);
            let x = (t - floor) * wide;
            let [cos, sin] = turn(2.5 * x + 1.5 * bend.v);
            let high = 0.055 * (depth + rim) * terraced * 4. * x * (1. - x);
            bowl.0 += high * sin;
            bowl.1 += high * cos * 2.5 * std::f64::consts::TAU * wide;
        }
        let e = ((BLANKET - t) * (1. / (BLANKET - 1.))).clamp(0., 1.2);
        // Thrown out in streaks that point away from the centre.
        let rough = if t > 0.8 && large > 0. {
            let to = add(mul(d, 7. / far), mul(d, 1. / r));
            1. + 0.7 * large * (1. - age) * noise(seed ^ 0x77, to).v * ramp(t, 0.9, 1.3)
        } else {
            1.
        };
        let cast = (
            rim * rough * e * e * e,
            -3. / (BLANKET - 1.) * rim * rough * e * e,
        );
        let gap = bowl.0 - cast.0;
        let round = (0.4 + 2.5 * age) * rim * e;
        let root = (gap * gap + round * round).sqrt().max(1e-9);
        let (a, b) = (0.5 * (1. - gap / root), 0.5 * (1. + gap / root));
        let mut v = 0.5 * (bowl.0 + cast.0 - root);
        let mut slope = a * bowl.1 + b * cast.1;
        let peak = large * (1. - ramp(age, 0.4, 0.9));
        if peak > 0. && t < 0.24 {
            // The rebound leaves a group of hills.
            let s = 1. - (1. / (0.24 * 0.24)) * t * t;
            let lumps = 0.75 + 0.6 * noise(seed ^ 0x99, mul(d, 9. / r)).v;
            let high = 0.42 * depth * peak * lumps;
            v += high * s * s;
            slope -= high * 4. / (0.24 * 0.24) * t * s;
        }
        let near = if v > 0. { v / rim } else { v / depth };
        let by = Grad {
            v,
            g: mul(out_t, slope),
        };
        (by, near.clamp(-1., 1.) * (1. - age))
    }

    /// Height and its slope at `t` radii from the centre.
    fn profile(&self, t: f64, width: f64, fresh: f64, even: bool) -> (f64, f64, f64) {
        let depth = self.depth(width) * fresh;
        let rim = 0.21 * depth;
        // Share of the radius that is flat floor.
        let floor = 0.65 * (1. - (self.simple_m / width).min(1.).sqrt());
        let wall = (depth + rim) / (1. - floor * floor);
        let bowl = if t > floor && even && floor > 0. {
            // The same rim, but the slope starts at zero.
            let up = t * t - floor * floor;
            let foot = 0.3 * floor * floor;
            let wall = wall * (1. + foot / (1. - floor * floor));
            let k = 1. / (up + foot);
            (
                wall * up * up * k - depth,
                2. * wall * t * up * (up + 2. * foot) * k * k,
            )
        } else if t > floor {
            (wall * (t * t - floor * floor) - depth, 2. * wall * t)
        } else {
            (-depth, 0.)
        };
        let e = ((BLANKET - t) * (1. / (BLANKET - 1.))).max(0.);
        let cast = (rim * e * e * e, -3. / (BLANKET - 1.) * rim * e * e);
        // The lower of both, with the meeting line rounded.
        let gap = bowl.0 - cast.0;
        let round = 0.4 * rim * e;
        let root = (gap * gap + round * round).sqrt().max(1e-9);
        let (a, b) = (0.5 * (1. - gap / root), 0.5 * (1. + gap / root));
        let mut v = 0.5 * (bowl.0 + cast.0 - root);
        let mut slope = a * bowl.1 + b * cast.1;
        if floor > 0.2 && t < 0.25 {
            // The rebound leaves a peak.
            let s = 1. - 16. * t * t;
            v += 0.6 * floor * depth * s * s;
            slope -= 0.6 * floor * depth * 64. * t * s;
        }
        let near = if v > 0. { v / rim } else { v / depth };
        (v, slope, near.clamp(-1., 1.))
    }
}

impl Scar {
    /// Brightness of what it threw out, at `d` from its centre.
    fn ray(self, d: V) -> f64 {
        let r = 0.5 * self.width;
        let far = dot(d, d).sqrt().max(1e-6);
        let t = far / r;
        let to = mul(d, 1. / far);
        // Only direction matters for a streak, with a slight sway outwards.
        let along = |k: f64| add(mul(to, k), mul(d, 0.12 * k / (6. * r)));
        let streak = noise(self.seed ^ 0x31, along(3.1)).v + 0.6 * noise(self.seed, along(9.)).v;
        let patch = 0.75 + 0.5 * noise(self.seed ^ 0x13, mul(d, 1. / r)).v;
        let fall = (1. - t / RAY).max(0.);
        let halo = 1. - 0.85 * ramp(t, 1.1, 2.4) - 0.15 * ramp(t, 2., 3.5);
        // Sunlight and dust make them fade within a billion years.
        let left = f64::from(self.seed >> 22) * (1. / 1023.);
        let left = 0.15 + 0.85 * left * left;
        halo.max(ramp(streak, 0.05, 0.6) * patch * fall * (0.35 + 0.65 * fall))
            .clamp(0., 1.)
            * left
    }
}

/// Share of its depth that a crater keeps. `pace` runs from 0, slow, to 1.
fn kept(age: f64, pace: f64) -> f64 {
    let left = 1. - age;
    left + (left * left * left - left) * pace
}

#[cfg(test)]
mod tests {
    use super::*;

    const RADIUS: f64 = 270_000.;

    fn world() -> (Impacts, History) {
        let history = History {
            flood: 0.,
            flood_m: 0.,
            dark: 1.,
            rays: 0.3,
            swell: 0.3,
            iron: 0.1,
            patchy: 0.4,
            vents: 0.,
            sulfur: 1.,
            cap: 1.,
            cut: 0.,
            dimple_m: 0.,
            giant_m: 0.,
            pale: 0.5,
            splash: 0.,
            stains: [None; 2],
            basins: None,
            renewed: None,
            settled: 0.,
            varied: 0.,
            hues: None,
            sea: None,
            lands: None,
            lanes: None,
            faults: [None; 3],
        };
        let impacts = Impacts {
            share: 1.,
            largest_m: 54_000.,
            smallest_m: 1500.,
            simple_m: 3000.,
            history: Some(history),
        };
        (impacts, history)
    }

    fn found(places: impl Iterator<Item = u32>, known: &mut Scars) -> Vec<Scar> {
        let (impacts, history) = world();
        let (layers, n) = impacts.layers(&history);
        let mut all: Vec<Scar> = vec![];
        for i in places {
            // Rows of places, 1 km apart, on one side of the world.
            let (x, y) = (f64::from(i % 120) * 1e3, f64::from(i / 120) * 1e3);
            let at = [x, y, (RADIUS * RADIUS - x * x - y * y).sqrt()];
            for k in 0..n {
                let c = cell_of(at, layers[k].cell);
                all.extend(impacts.near(&layers[..n], k, 7, RADIUS, c, known).iter());
            }
        }
        all.sort_by(|a, b| b.width.total_cmp(&a.width).then(a.seed.cmp(&b.seed)));
        all.dedup_by(|a, b| a.on == b.on && a.width == b.width);
        all
    }

    #[test]
    fn rims_never_cross() {
        let all = found(0..14_400, &mut Scars::default());
        assert!(all.len() > 300, "{} craters", all.len());
        for (i, a) in all.iter().enumerate() {
            for b in &all[i + 1..] {
                let d = add(a.on, mul(b.on, -1.));
                let (far, big, small) = (dot(d, d).sqrt(), 0.5 * a.width, 0.5 * b.width);
                assert!(
                    far > big + small || (small < 0.1 * big && far + small < 0.6 * big),
                    "{big:.0} m and {small:.0} m, {far:.0} m apart"
                );
            }
        }
    }

    #[test]
    fn craters_do_not_depend_on_the_way_there() {
        let on = found(0..2400, &mut Scars::default());
        let back = found((0..2400).rev(), &mut Scars::default());
        let same = |a: &Scar, b: &Scar| a.on == b.on && a.width == b.width && a.age == b.age;
        assert!(on.len() == back.len() && on.iter().zip(&back).all(|(a, b)| same(a, b)));
    }

    #[test]
    fn a_history_from_before_the_cut_ice_still_loads() {
        let old = r#"{"flood":0.2,"flood_m":0.0,"dark":1.0,"rays":0.3,"swell":0.4,
            "iron":0.1,"patchy":0.4,"vents":0.0,"cap":1.0,"faults":[null,null,null]}"#;
        let history: History = serde_json::from_str(old).unwrap();
        assert!(history.validate(1e6) && history.cut == 0. && history.dimple_m == 0.);
        assert!(history.pale == 0.5 && history.splash == 0. && history.lanes.is_none());
    }
}
