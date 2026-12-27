//! Belts and rings that a ship can fly through. See `docs/debris.md`.
//!
//! [`Drift`] is a pure function: which pieces are near a place at a time. It
//! stores nothing, however large the belt. A piece that something touches is
//! taken out of it and lives in a [`Fray`], where pieces fly, collide and break.
//!
//! Positions are relative to the star or planet in the middle, on axes that do
//! not turn, with the orbit in the x-y plane.
use crate::factory::Field;
use gravity_dynamics::irregular::Mesh;
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet, HashMap};
use std::f64::consts::{PI, TAU};

/// Each size class has half the radius of the one before.
const CLASSES: u8 = 6;
/// Exponent of the number of pieces over a radius, as in worn-down asteroids.
const STEEP: f64 = 2.5;

fn mix(mut x: u64) -> u64 {
    x = x.wrapping_add(0x9e37_79b9_7f4a_7c15);
    x = (x ^ (x >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
    x = (x ^ (x >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
    x ^ (x >> 31)
}
/// A stream of numbers from 0 to 1 that depends only on its key.
#[derive(Clone)]
struct Draw(u64);
impl Draw {
    fn of(parts: &[u64]) -> Self {
        Self(parts.iter().fold(0x6a09_e667, |h, p| mix(h ^ mix(*p))))
    }
    fn next(&mut self) -> f64 {
        self.0 = mix(self.0);
        (self.0 >> 11) as f64 / (1u64 << 53) as f64
    }
    fn direction(&mut self) -> Vec3 {
        let z = 2. * self.next() - 1.;
        let (s, c) = (TAU * self.next()).sin_cos();
        let flat = (1. - z * z).sqrt();
        Vec3::new(flat * c, flat * s, z)
    }
}

/// A piece that nobody has touched has the same name for ever.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
pub struct Id {
    class: u8,
    lane: u32,
    across: i32,
    along: i64,
    up: i32,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Piece {
    /// Key of its shape, see [`mesh`].
    pub shape: u64,
    pub radius_m: f64,
    pub mass_kg: f64,
    pub ice: bool,
    pub position_m: Vec3,
    pub velocity_m_s: Vec3,
    /// Steady turning, in inertial axes.
    pub spin_rad_s: Vec3,
}

/// What can be set. [`Look::of`] fills it for a [`Field`].
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Look {
    pub seed: u64,
    /// Pull of the body in the middle.
    pub mu_m3_s2: f64,
    pub inner_m: f64,
    pub outer_m: f64,
    /// Height from the lowest to the highest piece.
    pub thick_m: f64,
    /// Radius of the largest pieces.
    pub largest_m: f64,
    /// Mean distance between the largest pieces where they are densest.
    pub spacing_m: f64,
    /// Share of pieces made of ice.
    pub ice: f64,
    /// Length over which crowds of pieces and empty space take turns. 0 gives a
    /// ring instead, with gaps between its bands.
    pub crowd_m: f64,
    /// All pieces of a lane go round together. Neighbouring lanes slip past each
    /// other.
    pub lane_m: f64,
}

#[derive(Clone, Debug)]
pub struct Drift {
    look: Look,
    lanes: u32,
}

#[derive(Clone, Debug, PartialEq)]
pub struct Near {
    /// Large ones first.
    pub pieces: Vec<(Id, Piece)>,
    /// Smaller classes were left out, because the limit was reached.
    pub cut: bool,
}

impl Look {
    /// Real belts are all but empty: this one is crowded for the sake of flying.
    /// Rings have the cover that they show from afar.
    pub fn of(field: &Field, mu_m3_s2: f64, seed: u64) -> Self {
        let base = Self {
            seed: field.name.bytes().fold(seed, |h, b| mix(h ^ u64::from(b))),
            mu_m3_s2,
            inner_m: field.inner_m,
            outer_m: field.outer_m,
            thick_m: 0.1 * (field.outer_m - field.inner_m),
            largest_m: 150.,
            spacing_m: 1500.,
            ice: field.ice,
            crowd_m: 40_000.,
            lane_m: 100_000.,
        };
        if field.parent.is_none() {
            return base;
        }
        let largest_m = 6.;
        // A class covers cover / CLASSES of the sky, half of its cells are full.
        let share = (field.cover / f64::from(CLASSES)).clamp(1e-7, 0.15);
        Self {
            thick_m: 30.,
            largest_m,
            spacing_m: largest_m * (0.5 * PI / share).sqrt(),
            crowd_m: 0.,
            lane_m: (0.02 * (field.outer_m - field.inner_m)).min(2000.),
            ..base
        }
    }
}

impl Drift {
    pub fn new(look: Look) -> Result<Self, String> {
        let l = &look;
        let lanes = ((l.outer_m - l.inner_m) / l.lane_m).floor();
        let fine = |x: f64, least: f64, most: f64| (least..=most).contains(&x);
        if !fine(l.mu_m3_s2, 1., 1e22)
            || !fine(l.inner_m, 1e3, 1e12)
            || !fine(l.outer_m, l.inner_m, 1e12)
            || !fine(l.largest_m, 0.1, 5000.)
            || !fine(l.spacing_m, 2.5 * l.largest_m, 1e7)
            || !fine(l.thick_m, 2. * l.largest_m, 1e11)
            || !fine(l.ice, 0., 1.)
            || !(l.crowd_m == 0. || fine(l.crowd_m, l.spacing_m, 1e9))
            || !fine(l.lane_m, 2.5 * l.largest_m, 1e9)
            || !fine(lanes, 1., 4e9)
        {
            return Err("belt or ring outside model range".into());
        }
        let drift = Self {
            lanes: lanes as u32,
            look,
        };
        // Beyond this, positions are no longer good to a millimetre of a cell.
        if TAU * l.outer_m / drift.cell(CLASSES - 1).0 > 1e12 {
            return Err("pieces too small and close for a belt of this length".into());
        }
        Ok(drift)
    }
    pub fn look(&self) -> &Look {
        &self.look
    }

    fn radius(&self, class: u8) -> f64 {
        self.look.largest_m * 0.5f64.powi(i32::from(class))
    }
    /// Side of a cell across the lane, their number, and layers from the middle.
    fn cell(&self, class: u8) -> (f64, i32, i32) {
        let l = &self.look;
        // Flat rings share cover equally between classes, belts follow STEEP.
        let step = if l.crowd_m == 0. { 1. } else { STEEP / 3. };
        let wish = l.spacing_m * 0.5f64.powf(step * f64::from(class));
        let across = (l.lane_m / wish).floor().max(1.);
        let side = l.lane_m / across;
        let layers = if l.crowd_m == 0. {
            0
        } else {
            (0.5 * l.thick_m / side - 0.5).floor().clamp(0., 1e9) as i32
        };
        (side, across as i32, layers)
    }
    fn lane_radius(&self, lane: u32) -> f64 {
        self.look.inner_m + (f64::from(lane) + 0.5) * self.look.lane_m
    }
    fn rate(&self, lane: u32) -> f64 {
        (self.look.mu_m3_s2 / self.lane_radius(lane).powi(3)).sqrt()
    }

    /// How crowded it is, from 0 to 1. `across`, `along` and `up` in metres.
    fn crowd(&self, lane: u32, along: f64, up: f64) -> f64 {
        let l = &self.look;
        let smooth = |x: f64| x * x * (3. - 2. * x);
        if l.crowd_m == 0. {
            // Bands of about 12 lanes, and a wider pattern of true gaps.
            let wave = |width: f64, key: u64| {
                let x = f64::from(lane) / width;
                let at = |n: f64| Draw::of(&[l.seed, key, n as u64]).next();
                let t = smooth(x.fract());
                at(x.floor()) * (1. - t) + at(x.floor() + 1.) * t
            };
            let wide = wave(97., 1);
            return if wide < 0.2 {
                0.
            } else {
                0.4 + 0.6 * wave(12., 2)
            };
        }
        let round = TAU * self.lane_radius(lane);
        let count = (round / l.crowd_m).round().max(1.);
        let (x, y) = (along / round * count, up / l.crowd_m);
        let at = |i: f64, j: f64| {
            Draw::of(&[
                l.seed,
                3,
                lane.into(),
                i.rem_euclid(count) as u64,
                j as i64 as u64,
            ])
            .next()
        };
        let (i, j) = (x.floor(), y.floor());
        let (s, t) = (smooth(x - i), smooth(y - j));
        let low = at(i, j) * (1. - s) + at(i + 1., j) * s;
        let high = at(i, j + 1.) * (1. - s) + at(i + 1., j + 1.) * s;
        smooth(((low * (1. - t) + high * t - 0.45) / 0.35).clamp(0., 1.))
    }

    /// Share of light that a ring stops at a distance from its planet, as the
    /// pieces of [`Drift::near`] do. 0 for a belt.
    pub fn cover(&self, radius_m: f64) -> f64 {
        let l = &self.look;
        let lane = (radius_m - l.inner_m) / l.lane_m;
        if l.crowd_m != 0. || !(0.0..f64::from(self.lanes)).contains(&lane) {
            return 0.;
        }
        // Mean area of a piece, 0.7 to 1 times the radius of its class.
        let mean = PI * 0.73;
        let full = f64::from(CLASSES) * 0.5 * mean * (l.largest_m / l.spacing_m).powi(2);
        1. - (-full * self.crowd(lane as u32, 0., 0.)).exp()
    }

    /// What to draw from a place: large pieces far out and small ones only near,
    /// so that none is worth less than a pixel or so. A class of radius `a` is
    /// listed as far as `sight * a`.
    pub fn seen(&self, position_m: Vec3, sight: f64, elapsed_s: f64) -> Vec<(Id, Piece)> {
        (0..CLASSES)
            .flat_map(|class| {
                let size = self.radius(class);
                let near = self.near(position_m, sight * size, size, elapsed_s, 4_000_000);
                let own = move |(_, p): &(Id, Piece)| p.radius_m <= size && p.radius_m > 0.6 * size;
                near.pieces.into_iter().filter(own)
            })
            .collect()
    }

    /// Crowd at a place, to find a good stretch to fly through.
    pub fn crowded(&self, position_m: Vec3, elapsed_s: f64) -> f64 {
        let r = position_m.xy().norm();
        let lane = (r - self.look.inner_m) / self.look.lane_m;
        if !(0.0..f64::from(self.lanes)).contains(&lane)
            || position_m.z.abs() > 0.5 * self.look.thick_m
        {
            return 0.;
        }
        let lane = lane as u32;
        let angle = position_m.y.atan2(position_m.x) - self.rate(lane) * elapsed_s;
        self.crowd(
            lane,
            angle.rem_euclid(TAU) * self.lane_radius(lane),
            position_m.z,
        )
    }

    /// The piece in a cell, before larger ones push it out.
    fn raw(&self, id: Id, elapsed_s: f64) -> Option<Piece> {
        let (side, across, layers) = self.cell(id.class);
        let middle = self.lane_radius(id.lane);
        let count = (TAU * middle / side).floor().max(1.);
        let mut draw = Draw::of(&[
            self.look.seed,
            4 + u64::from(id.class),
            id.lane.into(),
            id.across as u64,
            id.along as u64,
            id.up as u64,
        ]);
        let lot = draw.next();
        let radius_m = self.radius(id.class) * (0.7 + 0.3 * draw.next());
        // It stays inside its cell, so pieces of one class never overlap.
        let mut inside = || (draw.next() - 0.5) * (1. - 2.1 * radius_m / side).max(0.);
        let off = (f64::from(id.across) + 0.5 + inside()) * side - 0.5 * f64::from(across) * side;
        let turn = (id.along as f64 + 0.5 + inside()) / count;
        let up = if layers == 0 {
            inside() * (self.look.thick_m - 2.1 * radius_m) / (1. - 2.1 * radius_m / side).max(0.05)
        } else {
            (f64::from(id.up) + inside()) * side
        }
        .clamp(-0.5 * self.look.thick_m, 0.5 * self.look.thick_m);
        if lot >= 0.5 * self.crowd(id.lane, turn * TAU * middle, up) {
            return None;
        }
        let rate = self.rate(id.lane);
        let (s, c) = (TAU * turn + (rate * elapsed_s) % TAU).sin_cos();
        let out = middle + off;
        let ice = draw.next() < self.look.ice;
        // Small ones turn faster.
        let spin_rad_s = draw.direction() * (0.4 * draw.next() / (1. + radius_m).sqrt());
        Some(Piece {
            shape: draw.0,
            radius_m,
            mass_kg: mass(radius_m, ice),
            ice,
            position_m: Vec3::new(out * c, out * s, up),
            velocity_m_s: Vec3::new(-out * s, out * c, 0.) * rate,
            spin_rad_s,
        })
    }

    /// The pieces that reach into a ball, down to a radius of `least_m`. Stops
    /// before a size class that would look at more than `limit` cells in all.
    pub fn near(
        &self,
        position_m: Vec3,
        reach_m: f64,
        least_m: f64,
        elapsed_s: f64,
        limit: usize,
    ) -> Near {
        let mut near = Near {
            pieces: vec![],
            cut: false,
        };
        if !(position_m.norm() + reach_m + elapsed_s).is_finite() || reach_m < 0. {
            return near;
        }
        let l = &self.look;
        // A larger piece just outside can still push one inside out of the way.
        let mut wide = reach_m + 3. * l.largest_m;
        let r = position_m.xy().norm();
        let mut seen = 0usize;
        // Larger pieces so far by the cube they lie in. Two that overlap are in
        // the same cube or in neighbours.
        let mut larger: HashMap<[i64; 3], Vec<(Vec3, f64)>> = HashMap::new();
        let square = |p: Vec3| {
            let q = (p - position_m) / (2. * l.largest_m);
            [q.x.floor() as i64, q.y.floor() as i64, q.z.floor() as i64]
        };
        for class in 0..CLASSES {
            let size = self.radius(class);
            if size < least_m {
                break;
            }
            let (side, across, layers) = self.cell(class);
            let lane = |r: f64| {
                ((r - l.inner_m) / l.lane_m)
                    .floor()
                    .clamp(-1., f64::from(self.lanes))
            };
            let (first, last) = (lane(r - wide), lane(r + wide));
            let up =
                |z: f64| ((z / side + 0.5).floor()).clamp(-f64::from(layers), f64::from(layers));
            let (low, high) = (up(position_m.z - wide), up(position_m.z + wide));
            let span = (2. * wide / side + 2.).min(TAU * l.outer_m / side);
            let columns = span.min((last - first + 1.) * f64::from(across));
            let cells = span * columns * (high - low + 1.);
            if position_m.z.abs() > 0.5 * l.thick_m + wide {
                break;
            }
            if seen as f64 + cells > limit as f64 {
                near.cut = true;
                break;
            }
            seen += cells as usize;
            let first_new = near.pieces.len();
            for lane in (first.max(0.) as u32)..(last + 1.).clamp(0., self.lanes.into()) as u32 {
                let middle = self.lane_radius(lane);
                let count = (TAU * middle / side).floor().max(1.);
                let angle = position_m.y.atan2(position_m.x) - (self.rate(lane) * elapsed_s) % TAU;
                let at = angle.rem_euclid(TAU) / TAU * count;
                // Cells are a little wider at the outer edge of a lane.
                let half = if r > 2. * wide {
                    (wide / (r - wide) / TAU * 1.05 * count + 1.).min(0.5 * count)
                } else {
                    0.5 * count
                };
                let start = (at - half).floor();
                let steps = ((at + half).floor() - start + 1.).min(count) as i64;
                let edge = middle - 0.5 * l.lane_m;
                let column = |r: f64| ((r - edge) / side).floor().clamp(0., f64::from(across - 1));
                for i in column(r - wide) as i32..=column(r + wide) as i32 {
                    for step in 0..steps {
                        let j = (start + step as f64).rem_euclid(count) as i64;
                        for k in low as i32..=high as i32 {
                            let id = Id {
                                class,
                                lane,
                                across: i,
                                along: j,
                                up: k,
                            };
                            let Some(piece) = self.raw(id, elapsed_s) else {
                                continue;
                            };
                            let from = (piece.position_m - position_m).norm();
                            let free = || {
                                let [x, y, z] = square(piece.position_m);
                                (0..27).all(|n| {
                                    let at = [x + n % 3 - 1, y + n / 3 % 3 - 1, z + n / 9 - 1];
                                    larger.get(&at).is_none_or(|all| {
                                        all.iter().all(|(place, radius)| {
                                            (place - piece.position_m).norm()
                                                > radius + piece.radius_m
                                        })
                                    })
                                })
                            };
                            if from < wide + piece.radius_m && free() {
                                near.pieces.push((id, piece));
                            }
                        }
                    }
                }
            }
            for (_, p) in &near.pieces[first_new..] {
                let at = square(p.position_m);
                larger
                    .entry(at)
                    .or_default()
                    .push((p.position_m, p.radius_m));
            }
            wide = reach_m + 3. * 0.5 * size;
        }
        near.pieces
            .retain(|(_, p)| (p.position_m - position_m).norm() < reach_m + p.radius_m);
        near
    }
}

/// Rubble of stone, or of ice.
fn mass(radius_m: f64, ice: bool) -> f64 {
    4. / 3. * PI * radius_m.powi(3) * if ice { 900. } else { 2700. }
}

/// Outline of a piece: a ball cut by planes, as broken stone and ice are. No
/// corner lies outside `radius_m`. `level` is that of [`Mesh::star`].
pub fn mesh(piece: &Piece, level: u32) -> Result<Mesh, String> {
    let mut draw = Draw(piece.shape);
    let stretch = [1., 0.7 + 0.3 * draw.next(), 0.6 + 0.3 * draw.next()];
    let planes: Vec<_> = (0..14)
        .map(|_| (draw.direction(), 0.62 + 0.38 * draw.next()))
        .collect();
    Mesh::star(level, |d| {
        let cut = planes
            .iter()
            .map(|(n, far)| {
                if n.dot(&d) > 1e-9 {
                    far / n.dot(&d)
                } else {
                    1.
                }
            })
            .fold(1f64, f64::min);
        let squeeze = Vec3::new(d.x / stretch[0], d.y / stretch[1], d.z / stretch[2]).norm();
        piece.radius_m * (cut / squeeze).min(1.)
    })
}

/// Loose pieces at once. Above it, the smallest turn to dust.
pub const LOOSE: usize = 256;
/// Solid parts that one break leaves, with the largest rest.
pub const PARTS: usize = 8;
/// A part of a part of a part no longer breaks, it only bounces.
pub const DEPTH: u8 = 3;
/// Pieces under this share of its radius do not trouble a guest or loose piece.
pub const PEBBLE: f64 = 1. / 64.;
/// Smaller parts are dust.
pub const DUST_M: f64 = 0.25;
/// Of the speed at which two pieces meet, this share is left when they part.
const BOUNCE: f64 = 0.35;
/// Share of the lost energy that throws the parts of a break apart.
const THROW: f64 = 0.1;

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Loose {
    pub piece: Piece,
    pub depth: u8,
    /// It can't reach a quiet piece before this time.
    #[serde(default)]
    pub free_s: f64,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Puff {
    pub position_m: Vec3,
    pub velocity_m_s: Vec3,
    pub mass_kg: f64,
    /// Radius of the piece it came from.
    pub radius_m: f64,
    pub ice: bool,
}

/// A ship or anything else that does not belong to the belt, as a ball.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Guest {
    pub position_m: Vec3,
    pub velocity_m_s: Vec3,
    pub radius_m: f64,
    pub mass_kg: f64,
}

/// What a guest got. The host applies it to the real ship.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Knock {
    pub guest: usize,
    pub at_m: Vec3,
    pub impulse_n_s: Vec3,
    /// Energy that went into breaking and heat on both sides.
    pub lost_j: f64,
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Events {
    pub knocks: Vec<Knock>,
    pub dust: Vec<Puff>,
    /// Numbers of pieces that broke.
    pub broken: Vec<u64>,
    /// So many pieces were near that small ones were not looked at.
    pub cut: bool,
}

/// What a piece is called: a quiet one by its place in the belt, a loose one by
/// its number in [`Fray::loose`].
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum Name {
    Quiet(Id),
    Loose(u64),
}
pub type Found = (Name, Piece);

/// The disturbed part of a belt around some guests. Save it whole. Pieces fly
/// straight between hits, seen from `anchor`, a point that coasts with the belt.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Fray {
    /// Pieces that are gone from the belt.
    pub taken: BTreeSet<Id>,
    pub loose: BTreeMap<u64, Loose>,
    next: u64,
    /// Place and speed of the middle at `at_s`.
    anchor_m: Vec3,
    anchor_m_s: Vec3,
    at_s: f64,
}

/// Strength of frozen grains against clear ice.
const GRAINY: f64 = 0.12;
/// Energy per kilogram that leaves half of a body in its largest part (Benz and
/// Asphaug, 1999: basalt at 3 km/s, ice at 0.5 km/s). Ice of rings and belts is no
/// clear block but frost and grains that froze together, and slow blows break
/// such bodies with much less energy (Stewart and Leinhardt, 2009).
pub fn strength_j_kg(radius_m: f64, ice: bool) -> f64 {
    let cm = 100. * radius_m;
    let (q, a, b, c, density) = if ice {
        (7e7, -0.45, 2.1, 1.19, 0.9)
    } else {
        (3.5e7, -0.38, 0.3, 1.36, 2.7)
    };
    let whole = if ice { GRAINY } else { 1. };
    1e-4 * whole * (q * cm.powf(a) + b * density * cm.powf(c))
}
/// Share of the mass in the largest rest, for energy over [`strength_j_kg`].
fn rest(x: f64) -> f64 {
    if x < 1.8 {
        1. - 0.5 * x
    } else {
        0.1 * (x / 1.8).powf(-1.5)
    }
}

impl Fray {
    /// A quiet stretch of belt around a place, moving with it.
    pub fn new(drift: &Drift, position_m: Vec3, elapsed_s: f64) -> Self {
        let r = position_m.xy().norm().max(1.);
        let speed = (drift.look.mu_m3_s2 / r).sqrt();
        Self {
            taken: BTreeSet::new(),
            loose: BTreeMap::new(),
            next: 1,
            anchor_m: position_m,
            anchor_m_s: Vec3::new(-position_m.y, position_m.x, 0.) * (speed / r),
            at_s: elapsed_s,
        }
    }

    fn pull(&self, drift: &Drift) -> Vec3 {
        -self.anchor_m * (drift.look.mu_m3_s2 / self.anchor_m.norm().powi(3))
    }

    /// The untouched pieces of the belt near a place, down to a radius.
    pub fn quiet(
        &self,
        drift: &Drift,
        at_m: Vec3,
        reach_m: f64,
        least_m: f64,
        limit: usize,
    ) -> Near {
        let mut near = drift.near(at_m, reach_m, least_m, self.at_s, limit);
        near.pieces.retain(|(id, _)| !self.taken.contains(id));
        near
    }

    /// The clock of the pieces.
    pub fn at_s(&self) -> f64 {
        self.at_s
    }

    /// All pieces that reach into a ball, disturbed or not.
    pub fn around(&self, drift: &Drift, at_m: Vec3, reach_m: f64, least_m: f64) -> Vec<Found> {
        let quiet = self.quiet(drift, at_m, reach_m, least_m, 100_000).pieces;
        let quiet = quiet
            .into_iter()
            .map(|(id, piece)| (Name::Quiet(id), piece));
        let loose = self.loose.iter().map(|(n, l)| (Name::Loose(*n), l.piece));
        let near = |p: &Piece| {
            (p.position_m - at_m).norm() < reach_m + p.radius_m && p.radius_m >= least_m
        };
        quiet.chain(loose.filter(|(_, p)| near(p))).collect()
    }

    /// Something that the caller moves has hit a piece with its true shape.
    /// `piece` is that piece at the time of the clock, `impulse_n_s` is on it, and
    /// `energy_j` what it must take. Gives the number of the piece if it is whole.
    pub fn hit(
        &mut self,
        name: Name,
        piece: Piece,
        impulse_n_s: Vec3,
        energy_j: f64,
    ) -> (Events, Option<u64>) {
        let mut events = Events::default();
        let number = match name {
            Name::Loose(number) => match self.loose.get_mut(&number) {
                Some(l) => {
                    l.piece = piece;
                    number
                }
                None => return (events, None),
            },
            Name::Quiet(id) => {
                if !self.taken.insert(id) {
                    return (events, None);
                }
                self.add(Loose {
                    piece,
                    depth: 0,
                    free_s: 0.,
                });
                self.next - 1
            }
        };
        self.strike(number, impulse_n_s, energy_j, &mut events);
        let whole = events.broken.is_empty().then_some(number);
        (events, whole)
    }

    /// Moves on without guests, however long that takes. After a time in which
    /// all that was loose has spread out, it is gone.
    pub fn follow(&mut self, drift: &Drift, elapsed_s: f64) -> Result<Vec<Puff>, String> {
        /// Steps of a tenth of a second.
        const MOST: f64 = 300.;
        let wait_s = elapsed_s - self.at_s;
        if !(0.0..=1e12).contains(&wait_s) {
            return Err("the clock of a belt runs forwards".into());
        }
        if self.loose.is_empty() || wait_s > 0.1 * MOST {
            self.loose.clear();
            // The middle goes round meanwhile.
            let r = self.anchor_m.xy().norm().max(1.);
            let turn = (drift.look.mu_m3_s2 / r.powi(3)).sqrt() * wait_s % TAU;
            let (s, c) = turn.sin_cos();
            let a = self.anchor_m;
            let at_m = Vec3::new(c * a.x - s * a.y, s * a.x + c * a.y, a.z);
            let on = Self::new(drift, at_m, elapsed_s);
            self.anchor_m = on.anchor_m;
            (self.anchor_m_s, self.at_s) = (on.anchor_m_s, on.at_s);
            return Ok(vec![]);
        }
        let mut dust = vec![];
        let steps = (wait_s / 0.1).ceil();
        let from_s = self.at_s;
        for i in 1..=steps as u32 {
            let at_s = from_s + wait_s * f64::from(i) / steps;
            if at_s - self.at_s >= 1e-6 {
                dust.extend(self.step(drift, at_s, &[])?.dust);
            }
        }
        Ok(dust)
    }

    /// Leaves what is further than `far_m` from a place to itself: loose pieces
    /// there are gone, and gaps are filled again. The middle comes along, so that
    /// all near the place fall as it does.
    pub fn stay(&mut self, drift: &Drift, position_m: Vec3, far_m: f64) {
        let near = |p: &Piece| (p.position_m - position_m).norm() < far_m;
        let at_s = self.at_s;
        self.loose.retain(|_, l| near(&l.piece));
        self.taken
            .retain(|id| drift.raw(*id, at_s).as_ref().is_some_and(near));
        let on = Self::new(drift, position_m, at_s);
        (self.anchor_m, self.anchor_m_s) = (on.anchor_m, on.anchor_m_s);
    }

    /// Moves everything on to `elapsed_s` on the clock of [`Drift::near`], at most
    /// a tenth of a second, and handles what touches. Guests move by the host: it
    /// passes where they are at that time.
    pub fn step(
        &mut self,
        drift: &Drift,
        elapsed_s: f64,
        guests: &[Guest],
    ) -> Result<Events, String> {
        // The clock is never a sum of steps, which would drift.
        let step_s = elapsed_s - self.at_s;
        if !(1e-6..=0.100_001).contains(&step_s) || guests.len() > 64 {
            return Err("step of 1 µs to 0.1 s with up to 64 guests".into());
        }
        let sane = |g: &Guest| {
            (0.01..=1000.).contains(&g.radius_m)
                && (0.1..=1e12).contains(&g.mass_kg)
                && (g.position_m.norm() + g.velocity_m_s.norm()).is_finite()
        };
        if !guests.iter().all(sane) {
            return Err("guest outside model range".into());
        }
        let mut events = Events::default();
        // All fall together: tides over a few kilometres are left out.
        let before = self.pull(drift);
        let moved = 0.5 * before * step_s * step_s;
        self.anchor_m += self.anchor_m_s * step_s + moved;
        let gained = 0.5 * (before + self.pull(drift)) * step_s;
        self.anchor_m_s += gained;
        for l in self.loose.values_mut() {
            l.piece.position_m += l.piece.velocity_m_s * step_s + moved;
            l.piece.velocity_m_s += gained;
        }
        self.at_s = elapsed_s;

        // Wake what a guest or a loose piece is about to touch.
        let mut wake = vec![];
        for g in guests {
            let least = PEBBLE * g.radius_m;
            let near = self.quiet(drift, g.position_m, g.radius_m, least, 100_000);
            events.cut |= near.cut;
            wake.extend(near.pieces.into_iter().filter(|(_, piece)| {
                (piece.velocity_m_s - g.velocity_m_s).dot(&(piece.position_m - g.position_m)) < 0.
            }));
        }
        let mut free = vec![];
        for (&number, l) in self.loose.iter().filter(|(_, l)| l.free_s <= elapsed_s) {
            let p = &l.piece;
            // It looks a little further, so that it need not look at each step.
            let mut gap = 0.5 + 0.5 * p.radius_m;
            let reach = p.radius_m + gap;
            let near = self.quiet(drift, p.position_m, reach, PEBBLE * p.radius_m, 100_000);
            events.cut |= near.cut;
            for (id, piece) in near.pieces {
                let between = piece.position_m - p.position_m;
                let far = between.norm() - piece.radius_m - p.radius_m;
                if far > 0. {
                    gap = gap.min(far);
                } else {
                    gap = 0.;
                    if (piece.velocity_m_s - p.velocity_m_s).dot(&between) < 0. {
                        wake.push((id, piece));
                    }
                }
            }
            let around = Vec3::new(-p.position_m.y, p.position_m.x, 0.)
                * (drift.look.mu_m3_s2 / p.position_m.xy().norm().max(1.).powi(3)).sqrt();
            // Quiet pieces pass each other at a few centimetres per second.
            let past = (p.velocity_m_s - around).norm() + 0.1;
            free.push((number, elapsed_s + gap / past));
        }
        for (number, free_s) in free {
            self.loose.get_mut(&number).unwrap().free_s = free_s;
        }
        for (id, piece) in wake {
            if self.taken.insert(id) {
                self.add(Loose {
                    piece,
                    depth: 0,
                    free_s: 0.,
                });
            }
        }

        for (n, guest) in guests.iter().enumerate() {
            let numbers: Vec<u64> = self.loose.keys().copied().collect();
            // Later hits in this step see what earlier ones did.
            let mut guest = *guest;
            for number in numbers {
                let l = self.loose[&number];
                let p = &l.piece;
                let Some(hit) = meet(
                    (
                        guest.position_m,
                        guest.velocity_m_s,
                        guest.radius_m,
                        guest.mass_kg,
                    ),
                    (p.position_m, p.velocity_m_s, p.radius_m, p.mass_kg),
                ) else {
                    continue;
                };
                guest.velocity_m_s -= hit.impulse / guest.mass_kg;
                events.knocks.push(Knock {
                    guest: n,
                    at_m: guest.position_m + hit.normal * guest.radius_m,
                    impulse_n_s: -hit.impulse,
                    lost_j: hit.lost,
                });
                self.strike(number, hit.impulse, hit.lost, &mut events);
            }
        }
        for (a, b) in self.pairs() {
            let (Some(x), Some(y)) = (self.loose.get(&a), self.loose.get(&b)) else {
                continue;
            };
            let (p, q) = (x.piece, y.piece);
            let Some(hit) = meet(
                (p.position_m, p.velocity_m_s, p.radius_m, p.mass_kg),
                (q.position_m, q.velocity_m_s, q.radius_m, q.mass_kg),
            ) else {
                continue;
            };
            // The same energy for each kilogram, but neither goes free.
            let share = q.mass_kg / (p.mass_kg + q.mass_kg);
            self.strike(
                a,
                -hit.impulse,
                hit.lost * (1. - share).clamp(0.1, 0.9),
                &mut events,
            );
            self.strike(
                b,
                hit.impulse,
                hit.lost * share.clamp(0.1, 0.9),
                &mut events,
            );
        }
        while self.loose.len() > LOOSE {
            let (&number, _) = self
                .loose
                .iter()
                .min_by(|a, b| a.1.piece.mass_kg.total_cmp(&b.1.piece.mass_kg))
                .unwrap();
            let p = self.loose.remove(&number).unwrap().piece;
            events.dust.push(puff(&p, p.mass_kg, p.velocity_m_s));
        }
        Ok(events)
    }

    fn add(&mut self, loose: Loose) {
        self.loose.insert(self.next, loose);
        self.next += 1;
    }

    /// Pairs whose shadows on one axis overlap, in a fixed order.
    fn pairs(&self) -> Vec<(u64, u64)> {
        let mut along: Vec<_> = self
            .loose
            .iter()
            .map(|(n, l)| {
                let p = &l.piece;
                let x = p.position_m.x - self.anchor_m.x;
                (x - p.radius_m, x + p.radius_m, *n)
            })
            .collect();
        along.sort_by(|a, b| a.0.total_cmp(&b.0).then(a.2.cmp(&b.2)));
        let mut pairs = vec![];
        for (i, a) in along.iter().enumerate() {
            for b in &along[i + 1..] {
                if b.0 > a.1 {
                    break;
                }
                pairs.push((a.2.min(b.2), a.2.max(b.2)));
            }
        }
        pairs.sort_unstable();
        pairs
    }

    /// Pushes a piece and breaks it when the energy is enough. Mass and momentum
    /// go into its parts and dust without loss.
    fn strike(&mut self, number: u64, impulse: Vec3, energy_j: f64, events: &mut Events) {
        let Some(l) = self.loose.get_mut(&number) else {
            return;
        };
        l.piece.velocity_m_s += impulse / l.piece.mass_kg;
        l.free_s = 0.;
        let (p, depth) = (l.piece, l.depth);
        let x = energy_j / p.mass_kg / strength_j_kg(p.radius_m, p.ice);
        // Below this it only chips.
        if x < 0.1 || depth >= DEPTH {
            return;
        }
        self.loose.remove(&number);
        events.broken.push(number);
        let mut draw = Draw::of(&[p.shape, 11]);
        let mut left = p.mass_kg;
        let mut parts = vec![rest(x) * p.mass_kg];
        left -= parts[0];
        while parts.len() < PARTS {
            // Each next part takes a like share of what is left.
            let next = (left * (0.25 + 0.3 * draw.next())).min(parts[0]);
            parts.push(next);
            left -= next;
        }
        let density = p.mass_kg / p.radius_m.powi(3);
        parts.retain(|m| {
            let solid = (m / density).cbrt() >= DUST_M;
            if !solid {
                left += m;
            }
            solid
        });
        let thrown = (2. * THROW * energy_j / p.mass_kg).sqrt();
        let mut made: Vec<Piece> = parts
            .iter()
            .enumerate()
            .map(|(i, &mass_kg)| {
                let radius_m = (mass_kg / density).cbrt();
                // The largest rest stays near the middle.
                let far = p.radius_m - radius_m;
                let out = draw.direction() * far;
                let slow = if i == 0 { 0.2 } else { 0.7 + 0.6 * draw.next() };
                Piece {
                    shape: Draw::of(&[p.shape, 12 + i as u64]).0,
                    radius_m,
                    mass_kg,
                    ice: p.ice,
                    position_m: p.position_m + out,
                    velocity_m_s: out / p.radius_m * thrown * slow,
                    spin_rad_s: p.spin_rad_s
                        + draw.direction() * (thrown / p.radius_m * draw.next()).min(3.),
                }
            })
            .collect();
        // What the parts gained, the whole must not gain.
        let solid: f64 = parts.iter().sum::<f64>().max(1e-9);
        let aside = made
            .iter()
            .map(|m| (m.position_m - p.position_m) * m.mass_kg)
            .sum::<Vec3>()
            / solid;
        let excess: Vec3 = made.iter().map(|m| m.velocity_m_s * m.mass_kg).sum();
        for m in &mut made {
            m.velocity_m_s += p.velocity_m_s - excess / solid;
            m.position_m -= aside;
        }
        if left > 0. {
            events.dust.push(puff(&p, left, p.velocity_m_s));
        }
        for piece in made {
            self.add(Loose {
                piece,
                depth: depth + 1,
                free_s: 0.,
            });
        }
    }
}

fn puff(p: &Piece, mass_kg: f64, velocity_m_s: Vec3) -> Puff {
    Puff {
        position_m: p.position_m,
        velocity_m_s,
        mass_kg,
        radius_m: p.radius_m,
        ice: p.ice,
    }
}

struct Hit {
    /// From the first to the second.
    normal: Vec3,
    /// On the second.
    impulse: Vec3,
    lost: f64,
}
type Ball = (Vec3, Vec3, f64, f64);
/// Two balls that overlap and come closer.
fn meet(a: Ball, b: Ball) -> Option<Hit> {
    let between = b.0 - a.0;
    let far = between.norm();
    if far >= a.2 + b.2 || far < 1e-9 {
        return None;
    }
    let normal = between / far;
    let closing = -(b.1 - a.1).dot(&normal);
    if closing <= 0. {
        return None;
    }
    let shared = a.3 * b.3 / (a.3 + b.3);
    Some(Hit {
        normal,
        impulse: normal * ((1. + BOUNCE) * shared * closing),
        lost: 0.5 * shared * closing * closing * (1. - BOUNCE * BOUNCE),
    })
}
