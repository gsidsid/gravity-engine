//! Sand that the wind has piled up, from ripples to dunes of a kilometre.
//!
//! Two things decide what a dune looks like: how the wind turns over a year,
//! and how much sand there is. A steady wind builds ridges across itself. With
//! little sand they break into crescents, whose thin ends run ahead of the
//! middle. Two winds that meet at a wide angle build long ridges along their
//! mean. None of these is a case in the code. Each follows from ridges, the
//! way they face, and the sand. Star dunes are not made: two sets of tall
//! ridges that cross look sawn, not blown.
//!
//! Ridges are counted from the centre of a field that has one wind, and each
//! has its own bends, ends and heights. So any place can be asked alone. The
//! lee side falls from the crest at the angle of rest, whatever lies below.
use super::{Grad, V, add, cross, dot, hash, mix, mul, noise, ramp, shown, spread, tangent};
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Dunes {
    /// How much sand there is, 0 to 1. It gathers in some regions, and little
    /// of it leaves bare ground between crescents.
    pub sand: f64,
    /// Crest to crest, in metres. Smaller ones ride on the largest.
    pub largest_m: f64,
    pub smallest_m: f64,
    /// Crest to crest of the ripples.
    pub ripple_m: f64,
    /// How far the wind turns over a year. 0 blows one way, 1 comes from two
    /// sides. It varies from region to region around this.
    pub turning: f64,
    /// Tangent of the steepest slope on which the sand rests.
    pub rest: f64,
}

/// What the wind has to work with.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Sand {
    pub gravity_m_s2: f64,
    /// Density of the air at the ground. Zero is none.
    pub air_kg_m3: f64,
    /// Width and density of a grain: 0.2 mm of quartz or basalt, or of the
    /// light organic sand of Titan.
    pub grain_m: f64,
    pub grain_kg_m3: f64,
    /// Strong wind some ten metres up, as it blows a few days each year.
    pub wind_m_s: f64,
    /// Depth of the air that the warm ground stirs. No dune grows wider.
    pub stirred_m: f64,
    /// See `Dunes`.
    pub amount: f64,
    pub turning: f64,
}

/// Each size of dune against the next.
const STEP: f64 = 4.;
const SIZES: u32 = 7;

/// A smooth random line with its slope, about -0.7 to 0.7.
fn wander(seed: u32, x: f64) -> [f64; 3] {
    let f = x.floor();
    let [[a, da, _], [b, db, _]] = [0, 1].map(|i| spread(hash(seed, f as i64 + i, 0, 0)));
    let t = x - f;
    let (a, b, da, db) = (0.6 * a, 0.6 * b, 1.3 * da, 1.3 * db);
    // These values and slopes at both ends, and no curve there: a bend in the
    // slope would show as a line down the side of a dune.
    let up = b - a;
    let c = 10. * up - 6. * da - 4. * db;
    let d = -15. * up + 8. * da + 7. * db;
    let e = 6. * up - 3. * (da + db);
    [
        a + t * (da + t * t * (c + t * (d + t * e))),
        da + t * t * (3. * c + t * (4. * d + t * 5. * e)),
        t * (6. * c + t * (12. * d + t * 20. * e)),
    ]
}

/// One set of ridges. Lengths are in their own spacing.
struct Ridges {
    seed: u32,
    size: f64,
    /// A place in the field of dunes, from which the ridges are counted.
    centre: V,
    up: V,
    /// Across the ridges, downwind. A unit vector along the ground.
    across: V,
    /// Height of a full ridge.
    high: f64,
    /// Distance over which a ridge changes its height.
    swell: f64,
    /// How far a ridge strays from the line that it shares with the others.
    stray: f64,
    /// 1 where one side is always the lee, 0 where the sides take turns.
    steady: f64,
    /// How far the thin parts run ahead.
    lead: f64,
    /// Sand for these ridges, about -1 to 1.
    cover: f64,
    /// 0 leaves these ridges out, whatever the sand.
    share: f64,
    /// Hands smaller dunes a slope without edges.
    even: bool,
}

/// Ridges of one size at one place. The ground is the highest of them, and
/// each keeps its own slope: smaller dunes are piled on every ridge that may
/// come out on top, so no step is left where two of them meet.
struct Pile {
    /// The highest first. The bare ground is one of them, at zero. A lee side
    /// goes on below the ground, as the dunes at its foot still lean on it.
    top: [Grad; 5],
    /// 0 where smaller dunes cannot stand: on a crest and in its shelter.
    open: f64,
}

/// Below any ground.
const NONE: f64 = -1e9;

impl Pile {
    fn new() -> Self {
        Self {
            top: [0., NONE, NONE, NONE, NONE].map(|v| Grad { v, g: [0.; 3] }),
            open: 1.,
        }
    }
    fn add(&mut self, mut h: Grad) {
        for t in &mut self.top {
            if h.v > t.v {
                std::mem::swap(t, &mut h);
            }
        }
    }
}

/// A ridge counts at most this far before and behind its line.
const BEFORE: f64 = 1.3;
const BEHIND: f64 = 1.2;

impl Ridges {
    /// Adds these ridges to a pile on ground whose slope is `under`.
    fn pile(&self, out: &mut Pile, field: V, n: V, under: V, rest: f64) {
        // Ground that is nearly as steep as the sand can rest carries no dune.
        let spare = ramp(1. - dot(under, under).sqrt() / rest, 0.02, 0.5);
        if spare == 0. {
            return;
        }
        let top = self.high * spare;
        let p = mul(field, 1. / self.size);
        let bend = |salt: u32, reach: f64, by: f64| {
            let q = noise(self.seed ^ mix(salt), mul(p, 1. / reach));
            Grad {
                v: by * q.v,
                g: mul(q.g, by / reach),
            }
        };
        let line = bend(0x3a91, 9., 1.7).plus(bend(0x77e5, 3.7, 0.55));
        let count = dot(add(p, mul(self.centre, -1. / self.size)), self.across) + line.v;
        let g = tangent(n, add(self.across, line.g));
        let k = dot(g, g).sqrt().max(0.2);
        let ahead = mul(g, 1. / k);
        let beside = cross(n, ahead);
        let from = mul(self.centre, -1. / self.size);
        let sideways = cross(self.up, self.across);
        let turned = dot(beside, sideways);
        let first = (count - BEHIND).ceil();
        for row in 0..3 {
            let past = count - first - f64::from(row);
            if past < -BEFORE {
                break;
            }
            // What a ridge is like is read at its crest, straight upwind or
            // downwind, and is its own.
            let own = self.seed ^ mix((first as i64 + i64::from(row)) as u32 ^ 0x1c69);
            let crest = add(p, mul(ahead, -past / k));
            let place = dot(add(crest, from), sideways);
            let wave = |salt: u32, reach: f64| {
                let [v, slope, curve] = wander(own ^ salt, place / reach);
                let by = turned / reach;
                [v, slope * by, curve * by * by]
            };
            let [a, da, dda] = wave(0x61c8, self.swell);
            // No sand, whatever the finer noise says.
            if 1.6 * a + 0.9 * self.cover < -1.4 {
                continue;
            }
            let [b, db, ddb] = wave(0x1b87, self.swell * 0.41);
            let x = 0.4 + 1.6 * a + 0.5 * b + 0.9 * self.cover;
            let x = x * self.share - 0.8 * (1. - self.share);
            if x <= 0. {
                continue;
            }
            // Thin sand spreads out. Tall dunes catch most of the wind.
            let full = x * x / (x + 0.12);
            let dfull =
                x * (x + 0.24) / ((x + 0.12) * (x + 0.12)) * self.share * (1.6 * da + 0.5 * db);
            let cap = 1. / (1. + 0.35 * full);
            let ddfull = x * (x + 0.24) / ((x + 0.12) * (x + 0.12))
                * self.share
                * (1.6 * dda + 0.5 * ddb)
                * cap
                * cap
                * 1.2;
            let (full, dfull) = (full * cap * 1.2, dfull * cap * cap * 1.2);
            let late = (1. - full).max(0.);
            let [sway, dsway, ddsway] = wave(0x7f4a, self.swell * 1.1);
            let run = self.lead * late * late + self.stray * sway;
            let drun = self.stray * dsway - 2. * self.lead * late * dfull;
            let ddrun = self.stray * ddsway + 2. * self.lead * (dfull * dfull - late * ddfull);
            // Distance from the crest line, seen across that line.
            let z = past - run;
            let face = add(mul(ahead, k), mul(beside, -drun));
            let kk = dot(face, face).sqrt();
            let face = mul(face, 1. / kk);
            let dist = z.abs() / kk;
            // Low ridges have no lee side that slips.
            let one = if z >= 0. { self.steady } else { 0. };
            let turns = (1. - self.steady) * ramp(b * z.signum(), -0.2, 0.3);
            let lee = (one + turns) * ramp(full, 0.1, 0.4);
            // Down from the crest, and never steeper than the sand can rest.
            let away = if z >= 0. { face } else { mul(face, -1.) };
            let left = |slope: V, away: V| {
                let fall = dot(slope, away);
                let aside = dot(slope, slope) - fall * fall;
                (rest * rest - aside).max(0.).sqrt() + fall
            };
            // The crest itself climbs or falls along the ridge.
            let climb = add(under, mul(beside, top * dfull));
            let most = |away: V| left(climb, away).max(0.4 * left(under, away));
            // Lines down from a bent crest crowd together, which steepens them.
            let crowd = z * drun * ddrun / (kk * kk * kk);
            let most = |away: V| most(away) / (1. + crowd * crowd).sqrt();
            let other = most(mul(away, -1.));
            let most = most(away);
            let gentle = (0.19 + 0.11 * (1. - self.steady)) * full / (full + 0.1);
            let gentle = gentle.min(most / 1.4);
            let room = if z >= 0. { BEHIND - run } else { BEFORE + run };
            // A ridge so wide that it would leave its strip has no lee side.
            let whole = ramp(room / kk * gentle / (top * full), 0., 0.6);
            let lee = lee * whole;
            let slope = gentle + (most - gentle) * lee;
            // Both sides reach the same crest, and end within the strip.
            let tall = (BEHIND - run).min(BEFORE + run) / kk * most.min(other);
            let (high, dhigh) = if tall < top * full {
                (tall, 0.)
            } else {
                // Its own slope fades in, or it would jump here.
                let own = if self.even {
                    ramp(tall / (top * full), 1., 1.5)
                } else {
                    1.
                };
                (top * full, top * dfull * own)
            };
            if high <= 1e-6 {
                continue;
            }
            let slope = slope.max(high * kk / room);
            let t = 1. - dist * slope / high;
            // From the crest to the foot of the lee side, and a little further.
            let closed = 1. - ramp(dist - lee * high / slope, 0., 0.32);
            // The slope turns on the lowest crest too, so none carries others.
            let some = ramp(full, 0., 0.05);
            let closed = closed * whole;
            // A small ridge bends too sharply to carry others.
            let sharp = ramp((1. - lee) * slope * slope / high, 0.9, 4.)
                * (1. - ramp(dist - high / slope, 0., 0.32));
            // The next place may no longer count this ridge.
            let edge = ramp((BEHIND - past).min(past + BEFORE), 0., 0.25);
            out.open = out
                .open
                .min(1. - ramp(spare, 0., 0.05) * some * edge * closed.max(sharp));
            if t <= 0. && lee == 0. {
                continue;
            }
            // Hollow at the foot and round towards the crest, or a plane.
            let round = if t > 0. {
                [t * t * (2.5 - 1.5 * t), t * (5. - 4.5 * t)]
            } else {
                [-2.5 * t * t, -5. * t]
            };
            let v = round[0] + (t - round[0]) * lee;
            let dv = round[1] + (1. - round[1]) * lee;
            let g = add(
                mul(away, -dv * slope),
                mul(beside, dhigh * (v + dv * (1. - t))),
            );
            // The slope turns at the crest. Smaller dunes are kept off the crest
            // of all but the lowest ridges, and those they do not feel.
            let felt = if self.even { ramp(full, 0.05, 0.1) } else { 1. };
            let g = mul(g, felt);
            out.add(Grad {
                v: high * v * self.size,
                g,
            });
        }
    }
}

impl Dunes {
    /// The dunes of a world, or none where no air moves its sand.
    pub fn of(sand: Sand, radius_m: f64) -> Option<Self> {
        let Sand {
            gravity_m_s2: gravity,
            air_kg_m3: air,
            grain_m: grain,
            grain_kg_m3: heavy,
            ..
        } = sand;
        if !(air > 0. && gravity > 0. && grain > 0. && heavy > 1.05 * air) {
            return None;
        }
        // The wind must lift a grain against its weight and against the force
        // that holds fine grains together (Shao and Lu, 2000).
        let hold = (heavy - air) / air * gravity * grain + 3e-4 / (air * grain);
        // Friction speed of a wind over sand, against its speed at ten metres.
        let drag = 0.043 * sand.wind_m_s;
        if drag * drag <= 0.0123 * hold {
            return None;
        }
        // Blown sand needs a distance to follow a change of the wind, and no
        // bump shorter than that can grow (Claudin and Andreotti, 2006): 20 m
        // on Earth, 600 m on Mars, 2 m on Titan, some centimetres in water.
        let smallest_m = (53. * heavy / air * grain).max(0.01);
        let widest = radius_m * 0.05;
        if smallest_m > sand.stirred_m.min(widest) {
            return None;
        }
        let dunes = Self {
            sand: sand.amount,
            largest_m: sand.stirred_m.min(widest),
            smallest_m,
            // About 0.1 m on Earth and 3 m on Mars.
            ripple_m: (smallest_m / 200.)
                .max(300. * grain)
                .clamp(1e-3, smallest_m),
            turning: sand.turning,
            rest: 0.68,
        };
        dunes.validate(radius_m).then_some(dunes)
    }

    pub(super) fn validate(&self, radius_m: f64) -> bool {
        (0. ..=1.).contains(&self.sand)
            && (0. ..=1.).contains(&self.turning)
            && (0.1..=1.2).contains(&self.rest)
            && (1e-3..=1e4).contains(&self.ripple_m)
            && (self.ripple_m..=1e5).contains(&self.smallest_m)
            && (self.smallest_m..=radius_m * 0.05).contains(&self.largest_m)
    }

    /// Sand on the ground at a place on the sphere. Returns the height it adds
    /// and how much of the place is sand, 0 to 1. The slope that comes with the
    /// height is good enough for materials, but some places in a hundred are
    /// off by more than 0.05.
    pub(super) fn pile(
        &self,
        seed: u32,
        radius_m: f64,
        field: V,
        spacing: f64,
        bed: Bed,
    ) -> (Grad, f64) {
        let Bed {
            under,
            supply,
            even,
            full,
        } = bed;
        let n = mul(field, 1. / dot(field, field).sqrt());
        let far = |salt: u32, reach: f64| noise(seed ^ mix(0x5d1e + salt), mul(field, 1. / reach));
        let big = self.largest_m;
        // Sand gathers in seas, and thins out towards their shores.
        let steep = dot(under, under).sqrt();
        let sea = 2. * self.sand - 1.
            + 0.7 * far(0, 70. * big).v
            + 0.45 * far(1, 19. * big).v
            + 0.2 * far(2, 5.3 * big).v
            - 2.5 * (1. - supply)
            - 2.5 * ramp(steep, 0.12, 0.4);
        if sea < -3. {
            return Default::default();
        }
        let at = Place {
            seed,
            radius_m,
            field,
            n,
            spacing,
            sea,
            slope: under,
            even,
            full,
        };
        let out = self.stack(&at, 0, Grad::default(), 1.);
        let sandy = ramp(sea, 0.1, 0.9).max(ramp(out.v / self.smallest_m, 0., 0.02));
        (out, sandy)
    }

    /// Piles the dunes of one size and all smaller ones on the sand so far.
    /// `open` is the share of the wind that reaches it.
    fn stack(&self, at: &Place, size: u32, below: Grad, open: f64) -> Grad {
        let width = self.largest_m / STEP.powi(size as i32);
        let seen = shown(0.4 * width, at.spacing);
        if size == SIZES || width < 0.8 * self.smallest_m || seen * open == 0. {
            return self.ripples(at, below, open);
        }
        let (sea, under) = (at.sea, add(at.slope, below.g));
        // The giants need the most sand. Small dunes cover them, and are all
        // there is near the shore.
        let on = ramp(below.v / self.largest_m, 0., 0.09);
        let cover = if size == 0 {
            sea - 0.2
        } else {
            sea - 0.8 + (0.95 - sea).max(0.5) * on
        };
        // Not every place has dunes of every size. Where sand is deep one size
        // or another must stand on it, or a sea of sand would be a plain.
        let deep = if at.full { ramp(sea, 0.2, 0.9) } else { 0. };
        let cover = cover
            + 0.45 * deep
            + (1.1 - 0.55 * deep)
                * noise(
                    at.seed ^ mix(0x5d3e + size),
                    mul(at.field, 1. / (9. * width)),
                )
                .v;
        // Bends and joints make some places steeper than the plain ridge.
        let rest = self.rest * if size == 0 { 0.86 } else { 0.83 };
        let mut pile = Pile::new();
        self.fields(
            [at.seed, 0x2c1b + size],
            at.radius_m,
            at.field,
            width,
            |f, share| {
                // Large dunes keep the mean of many years: ridges along the wind
                // where it turns about, across it where it does not, and none
                // in between. Small ones follow the last season.
                let t = f.turning;
                let (across, along) = if size == 0 && at.full {
                    // One wind rules a field, so there is no need for a gap.
                    if t < 0.42 { (1., 0.) } else { (0., 1.) }
                } else if size == 0 {
                    (1. - ramp(t, 0.3, 0.42), ramp(t, 0.42, 0.55))
                } else {
                    (1., 0.)
                };
                if across > 0. {
                    Ridges {
                        seed: f.seed,
                        size: width,
                        centre: f.centre,
                        up: f.up,
                        across: f.wind,
                        high: 0.1,
                        swell: 1.35,
                        stray: 0.65,
                        steady: 1.,
                        lead: 0.45,
                        cover,
                        share: share * across,
                        even: at.even,
                    }
                    .pile(&mut pile, at.field, at.n, under, rest);
                }
                if along > 0. {
                    Ridges {
                        seed: f.seed ^ 0x55aa,
                        size: width,
                        centre: f.centre,
                        up: f.up,
                        across: cross(f.up, f.wind),
                        high: 0.13,
                        swell: 5.,
                        stray: 0.5,
                        steady: 0.,
                        lead: 0.,
                        cover: cover + 0.3,
                        share: share * along,
                        even: at.even,
                    }
                    .pile(&mut pile, at.field, at.n, under, rest);
                }
            },
        );
        let rise = |h: Grad| below.plus(h.scale(seen * open));
        let next = open.min(1. - seen * (1. - pile.open));
        let mut out = self.stack(at, size + 1, rise(pile.top[0]), next);
        // No smaller dune is higher than this.
        let reach = 0.07 * width * next;
        for ridge in &pile.top[1..] {
            if (pile.top[0].v - ridge.v) * seen * open > reach {
                break;
            }
            let other = self.stack(at, size + 1, rise(*ridge), next);
            if other.v > out.v {
                out = other;
            }
        }
        out
    }

    fn ripples(&self, at: &Place, below: Grad, open: f64) -> Grad {
        let seen = shown(0.4 * self.ripple_m, at.spacing);
        let sandy = ramp(at.sea, 0.1, 0.9).max(ramp(below.v / self.smallest_m, 0., 0.02));
        if seen * open * sandy == 0. {
            return below;
        }
        let mut pile = Pile::new();
        self.fields(
            [at.seed, 0x4e6d],
            at.radius_m,
            at.field,
            self.ripple_m,
            |f, share| {
                Ridges {
                    seed: f.seed,
                    size: self.ripple_m,
                    centre: f.centre,
                    up: f.up,
                    across: f.wind,
                    high: 0.06,
                    swell: 4.,
                    stray: 0.35,
                    steady: 1.,
                    lead: 0.1,
                    cover: 1.5 * sandy - 0.7,
                    share,
                    even: at.even,
                }
                .pile(
                    &mut pile,
                    at.field,
                    at.n,
                    add(at.slope, below.g),
                    0.83 * self.rest,
                );
            },
        );
        below.plus(pile.top[0].scale(seen * open))
    }

    /// Calls back for each field of dunes at a place, with its share. A field
    /// has one wind, so its ridges can be counted. Where two meet, a few
    /// ridges of both cross and join.
    fn fields(
        &self,
        [planet, salt]: [u32; 2],
        radius_m: f64,
        place: V,
        width: f64,
        mut each: impl FnMut(Field, f64),
    ) {
        let seed = planet ^ mix(salt);
        let cell = (45. * width).min(0.4 * radius_m);
        let q = mul(place, 1. / cell);
        let c = q.map(|x| x.floor() as i64);
        let mut near = [(f64::INFINITY, [0.; 3], 0_u32); 27];
        let mut least = f64::INFINITY;
        for (at, slot) in near.iter_mut().enumerate() {
            let at = at as i64;
            let id = [c[0] + at % 3 - 1, c[1] + at / 3 % 3 - 1, c[2] + at / 9 - 1];
            let h = hash(seed, id[0], id[1], id[2]);
            let o = spread(h);
            let at: V = std::array::from_fn(|a| id[a] as f64 + 0.5 + 0.45 * o[a]);
            let d = add(q, mul(at, -1.));
            let d = dot(d, d).sqrt();
            least = least.min(d);
            *slot = (d, at, h);
        }
        // A centre further off may lie outside the cells looked at.
        let part = |d: f64| (1. - ramp(d - least, 0., 0.14)) * (1. - ramp(d, 0.8, 1.04));
        let all: f64 = near.iter().map(|(d, ..)| part(*d)).sum();
        for (d, at, h) in near {
            // Sand thins out where two winds meet.
            let share = ramp(part(d) / all.max(1e-9), 0., 0.95);
            if share == 0. {
                continue;
            }
            let up = mul(at, 1. / dot(at, at).sqrt().max(1e-9));
            let centre = mul(up, radius_m);
            let (wind, turning) = self.wind([planet, seed], centre, up, width);
            each(
                Field {
                    seed: mix(h ^ 0x27d4_eb2f),
                    up,
                    centre,
                    wind,
                    turning,
                },
                share,
            );
        }
    }

    /// Mean direction of the wind at a place, and how far it turns.
    fn wind(&self, [planet, seed]: [u32; 2], at: V, up: V, width: f64) -> (V, f64) {
        // Belts of wind from the east and west, bent by a few broad waves.
        let [a, b, c] = [1, 2, 3].map(|i| spread(hash(planet, 0x77, i, 0)));
        let broad = add(
            mul([0.48, -0.6, 0.64], 1.4 * dot(a, up) * dot(b, up)),
            mul([0.8, 0.6, 0.], 0.6 * dot(c, up)),
        );
        let belt = [-0.55 * up[1], 0.55 * up[0], 0.];
        let wind = tangent(up, add(belt, broad));
        // Regions within them. Neighbouring fields differ a little more.
        let region = noise(planet ^ 0x4a17, mul(at, 1. / (57. * self.largest_m)));
        let [turn, _, _] = spread(mix(seed ^ (at[0] / width) as i64 as u32));
        let turn = 0.35 * turn + 0.2 * (region.g[0] + region.g[1]);
        let wind = add(wind, mul(cross(up, wind), turn));
        let force = dot(wind, wind).sqrt();
        // Winds from all sides leave no direction. Any will do.
        let wind = if force > 1e-6 {
            mul(wind, 1. / force)
        } else {
            cross(up, [0.6, 0., 0.8])
        };
        (wind, self.turning + 0.75 * region.v)
    }
}

/// The ground below the sand at one place.
pub(super) struct Bed {
    /// Its slope. An edge in it would show as a step in the sand.
    pub under: V,
    /// 1 where sand may lie and 0 where water, plants or rock keep it out.
    pub supply: f64,
    /// Whether dunes keep edges out of the slope that smaller ones stand on.
    /// Sand from before that has a few small steps, and stays as it is.
    pub even: bool,
    /// Whether every sea of sand stands in dunes. On the small worlds of before
    /// half of them are flat, and stay so.
    pub full: bool,
}

/// What all sizes of dunes at one place share.
struct Place {
    seed: u32,
    radius_m: f64,
    field: V,
    n: V,
    spacing: f64,
    /// Sand there is, about -1 to 1.
    sea: f64,
    /// Slope of the ground below the sand.
    slope: V,
    even: bool,
    full: bool,
}

/// Dunes under one wind.
struct Field {
    seed: u32,
    up: V,
    centre: V,
    wind: V,
    turning: f64,
}

#[cfg(test)]
mod tests {
    use super::*;

    const EARTH_M: f64 = 6.37e6;
    const EARTH: Sand = Sand {
        gravity_m_s2: 9.81,
        air_kg_m3: 1.22,
        grain_m: 0.18e-3,
        grain_kg_m3: 2650.,
        wind_m_s: 14.,
        stirred_m: 1000.,
        amount: 0.7,
        turning: 0.3,
    };

    const MARS: Sand = Sand {
        gravity_m_s2: 3.71,
        air_kg_m3: 0.02,
        grain_m: 0.1e-3,
        grain_kg_m3: 3000.,
        wind_m_s: 40.,
        stirred_m: 3000.,
        ..EARTH
    };
    const TITAN: Sand = Sand {
        gravity_m_s2: 1.35,
        air_kg_m3: 5.4,
        grain_m: 0.25e-3,
        grain_kg_m3: 950.,
        wind_m_s: 1.6,
        stirred_m: 3000.,
        ..EARTH
    };

    /// A place on the sphere, metres east and south of one that has sand.
    fn place(radius_m: f64, x: f64, y: f64) -> V {
        let up = [0.8, 0.36, 0.48];
        let east = mul([-0.36, 0.8, 0.], 1. / 0.7696_f64.sqrt());
        let q = add(
            add(mul(up, radius_m), mul(east, x)),
            mul(cross(east, up), y),
        );
        mul(q, radius_m / dot(q, q).sqrt())
    }
    fn on(under: V, supply: f64) -> Bed {
        Bed {
            under,
            supply,
            even: true,
            full: false,
        }
    }
    fn bare(d: &Dunes, seed: u32, radius_m: f64, x: f64, y: f64, spacing: f64) -> (Grad, f64) {
        let bed = Bed {
            under: [0.; 3],
            supply: 1.,
            even: false,
            full: false,
        };
        d.pile(seed, radius_m, place(radius_m, x, y), spacing, bed)
    }

    /// Greatest rise within a millimetre on a line across dunes, on ground that
    /// falls by about `fall` in one direction after another.
    fn worst_step(sand: Sand, radius_m: f64, line: u32, fall: f64) -> f64 {
        let turning = [0., 0.35, 0.5, 1.][line as usize % 4];
        let d = Dunes {
            turning,
            ..Dunes::of(sand, radius_m).unwrap()
        };
        let y = 7919. * f64::from(line);
        let h = |x: f64| {
            let field = place(radius_m, x, y);
            let [c, s] = super::super::turn(x / 9000.);
            let n = mul(field, 1. / radius_m);
            let under = tangent(n, mul([c, s, 0.5 * c], fall));
            d.pile(line, radius_m, field, 2., on(under, 1.)).0.v
        };
        let mut worst = 0_f64;
        let mut last = h(0.);
        for i in 0..3000 {
            let (mut a, mut b) = (6. * f64::from(i), 6. * f64::from(i + 1));
            let (mut low, mut high) = (last, h(b));
            last = high;
            while (high - low).abs() > 0.02 && b - a > 1e-3 {
                let x = 0.5 * (a + b);
                let v = h(x);
                if (v - low).abs() > (high - v).abs() {
                    (b, high) = (x, v);
                } else {
                    (a, low) = (x, v);
                }
            }
            worst = worst.max((high - low).abs());
        }
        worst
    }

    #[test]
    fn sand_on_a_slope_has_no_steps() {
        for (sand, radius_m) in [(EARTH, EARTH_M), (MARS, 3.39e6)] {
            for line in 0..24 {
                let fall = [0., 0.08, 0.2, 0.32][(line / 4) as usize % 4];
                let step = worst_step(sand, radius_m, line, fall);
                assert!(step < 0.02, "{step} m on line {line}, falling by {fall}");
            }
        }
    }

    #[test]
    fn a_place_has_the_same_sand_in_any_order() {
        let d = Dunes::of(EARTH, EARTH_M).unwrap();
        let at = |i: u32| {
            let i = f64::from(i);
            let (g, sandy) = bare(&d, 5, EARTH_M, 137.3 * i, 911.7 * i - 9000., 1.);
            [g.v, g.g[0], g.g[1], g.g[2], sandy].map(f64::to_bits)
        };
        let there: Vec<_> = (0..400).map(at).collect();
        let mut back: Vec<_> = (0..400).rev().map(at).collect();
        back.reverse();
        assert_eq!(there, back);
        assert!(there.iter().filter(|h| f64::from_bits(h[0]) > 1.).count() > 40);
        // The same on every machine. A change here moves the dunes of every
        // stored world that has them.
        let digest = there
            .iter()
            .flatten()
            .fold(0xcbf2_9ce4_8422_2325_u64, |a, b| {
                (a ^ b).wrapping_mul(0x0100_0000_01b3)
            });
        assert_eq!(digest, 15_482_025_672_813_133_744);
    }

    #[test]
    fn sand_lies_no_steeper_than_it_rests() {
        // Rows of close samples across each kind of dune and each size. Where
        // a crest bends hard its lee side can come out a little steeper.
        let (mut worst, mut over, mut all) = (0_f64, 0, 0);
        let mut slip = 0;
        for (kind, turning) in [0., 0.35, 0.5, 1.].into_iter().enumerate() {
            for seed in 0..12 {
                let d = Dunes {
                    turning,
                    ..Dunes::of(EARTH, EARTH_M).unwrap()
                };
                let y = 7919. * f64::from(seed) + 1e5 * kind as f64;
                let h = |x: f64, y: f64| {
                    bare(&d, seed, EARTH_M, x, y, if seed % 2 == 0 { 2. } else { 8. })
                        .0
                        .v
                };
                for i in 0..1500 {
                    let x = 3.1 * f64::from(i);
                    let (a, step) = (h(x, y), 0.5);
                    let slope = ((h(x + step, y) - a) / step).hypot((h(x, y + step) - a) / step);
                    worst = worst.max(slope);
                    over += i32::from(slope > d.rest);
                    slip += i32::from(slope > 0.8 * d.rest);
                    all += 1;
                }
            }
        }
        assert!(slip * 50 > all, "no slip faces: {slip} of {all}");
        assert!(
            over * 2000 < all && worst < 1.5 * 0.68,
            "{over} of {all} too steep, up to {worst}"
        );
    }

    #[test]
    fn sand_has_no_steps_on_any_world() {
        // The sizes stand in other ratios on each world. Halve every steep
        // stretch down to a millimetre, where only a step still rises.
        for (sand, radius_m, spacing) in [
            (EARTH, EARTH_M, 2.),
            (EARTH, EARTH_M, 8.),
            (MARS, 3.39e6, 8.),
            (TITAN, 2.575e6, 2.),
            (TITAN, 2.575e6, 8.),
        ] {
            for line in 0..16 {
                let turning = [0., 0.35, 0.5, 1.][line as usize % 4];
                let d = Dunes {
                    turning,
                    ..Dunes::of(sand, radius_m).unwrap()
                };
                let y = 7919. * f64::from(line);
                let h = |x: f64| bare(&d, line, radius_m, x, y, spacing).0.v;
                let mut last = h(0.);
                for i in 0..2000 {
                    let (mut a, mut b) = (3. * f64::from(i), 3. * f64::from(i + 1));
                    let (mut low, mut high) = (last, h(b));
                    last = high;
                    if (high - low).abs() < 0.4 * (b - a) {
                        continue;
                    }
                    while b - a > 1e-3 {
                        let x = 0.5 * (a + b);
                        let v = h(x);
                        if (v - low).abs() > (high - v).abs() {
                            (b, high) = (x, v);
                        } else {
                            (a, low) = (x, v);
                        }
                    }
                    assert!(
                        (high - low).abs() < 0.02,
                        "{} m at {a} {y}, seed {line}, spacing {spacing}, {d:?}",
                        high - low
                    );
                }
            }
        }
        // A low ridge once left a step of a metre here.
        let d = Dunes {
            turning: 0.5,
            ..Dunes::of(TITAN, 2.575e6).unwrap()
        };
        let h = |i: i32| {
            bare(&d, 2, 2.575e6, 7800. + 1e-3 * f64::from(i), 15838., 2.)
                .0
                .v
        };
        assert!((0..200).all(|i| (h(i + 1) - h(i)).abs() < 0.02));
    }

    #[test]
    fn dunes_on_a_slope_still_rest() {
        let d = Dunes::of(EARTH, EARTH_M).unwrap();
        let mut sand = 0;
        for (i, tilt) in (0..3000).zip([0.05, 0.12, 0.2, 0.3].into_iter().cycle()) {
            let p = place(EARTH_M, 41.7 * f64::from(i), 13.3 * f64::from(i));
            let n = mul(p, 1. / EARTH_M);
            let side = tangent(n, [0., 0., 1.]);
            let under = mul(side, tilt / dot(side, side).sqrt());
            let g = d.pile(3, EARTH_M, p, 2., on(under, 1.)).0;
            assert!(add(g.g, under).iter().all(|x| x.is_finite()));
            assert!(
                Grad {
                    v: 0.,
                    g: add(g.g, under)
                }
                .slope()
                    < 1.12 * d.rest
            );
            sand += i32::from(g.v > 0.5);
        }
        assert!(sand > 100);
        // Bare rock faces and flooded ground keep none.
        let p = place(EARTH_M, 0., 0.);
        assert_eq!(d.pile(3, EARTH_M, p, 2., on([0., 0., 1.4], 1.)).0.v, 0.);
        assert_eq!(d.pile(3, EARTH_M, p, 2., on([0.; 3], 0.)).0.v, 0.);
    }

    #[test]
    fn each_world_gets_its_own_sizes() {
        let of = |s: Sand, radius_m: f64| Dunes::of(s, radius_m);
        let earth = of(EARTH, EARTH_M).unwrap();
        assert!((15. ..30.).contains(&earth.smallest_m) && (0.05..0.2).contains(&earth.ripple_m));
        let there = of(MARS, 3.39e6).unwrap();
        assert!((400. ..1000.).contains(&there.smallest_m) && (1. ..6.).contains(&there.ripple_m));
        assert!((1. ..4.).contains(&of(TITAN, 2.575e6).unwrap().smallest_m));
        let venus = Sand {
            gravity_m_s2: 8.87,
            air_kg_m3: 65.,
            grain_m: 0.2e-3,
            grain_kg_m3: 2900.,
            wind_m_s: 1.5,
            ..EARTH
        };
        assert!((0.2..1.).contains(&of(venus, 6.05e6).unwrap().smallest_m));
        // No air, too weak a wind, or air as heavy as the grains.
        assert_eq!(
            of(
                Sand {
                    air_kg_m3: 0.,
                    ..EARTH
                },
                1.737e6
            ),
            None
        );
        assert_eq!(
            of(
                Sand {
                    wind_m_s: 12.,
                    ..MARS
                },
                3.39e6
            ),
            None
        );
        assert_eq!(
            of(
                Sand {
                    air_kg_m3: 2600.,
                    ..EARTH
                },
                EARTH_M
            ),
            None
        );
        // A body smaller than the first dune that could grow.
        assert_eq!(of(MARS, 5000.), None);
    }

    #[test]
    fn a_coarse_view_leaves_out_what_it_cannot_show() {
        let d = Dunes::of(EARTH, EARTH_M).unwrap();
        for i in 0..500 {
            let x = 211. * f64::from(i);
            assert_eq!(bare(&d, 2, EARTH_M, x, -x, 0.2 * d.largest_m).0.v, 0.);
            // One step of detail changes a height by no more than the small
            // dunes that it adds.
            let (fine, rough) = (
                bare(&d, 2, EARTH_M, x, -x, 0.5),
                bare(&d, 2, EARTH_M, x, -x, 25.),
            );
            assert!((fine.0.v - rough.0.v).abs() < 0.2 * d.largest_m / STEP);
        }
    }
}
