//! Where the crust was pulled apart or pushed together: canyons, cracks and
//! ridges.
//!
//! Each is a line of its own, long and nearly straight or slightly bent. A
//! lattice holds the middles of all lines, so a place only asks the cells
//! around it. A wide field says in which regions the crust gave way.
use super::{Grad, Mixer, V, add, cross, dot, hash, mix, mul, noise, ramp, shown, spread, turn};
use serde::{Deserialize, Serialize};
use std::{collections::HashMap, hash::BuildHasherDefault, sync::Arc};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Faults {
    /// Depth of a canyon or crack in metres. Below zero it is a ridge.
    pub depth_m: f64,
    /// From rim to rim, for the widest.
    pub width_m: f64,
    /// Typical distance between lines.
    pub spacing_m: f64,
    /// The longest lines.
    pub length_m: f64,
    /// Share of the world where the crust gave way.
    pub share: f64,
    /// 0 is a clean crack, 1 a canyon with ledges and side canyons, whose
    /// walls have slid.
    pub ragged: f64,
    /// 0 runs straight, 1 winds like a river of lava.
    pub winding: f64,
    /// 0 for lines that all run alike, 1 for any direction.
    pub loose: f64,
    /// 0 is a plain trough, 1 a narrow one between two ridges.
    pub twin: f64,
    /// How much darker, or below zero brighter, its floor is, -1 to 1.
    pub dark: f64,
    /// Grey to rust red, for what lies on that floor.
    pub iron: f64,
    /// The colour of that floor, on a body with [`super::Hues`].
    #[serde(default)]
    pub hue: Option<V>,
    /// The place around which they lie side by side, as a direction. Without it
    /// they lie in regions all over the world.
    #[serde(default)]
    pub around: Option<V>,
    /// The pole of a great circle. They then lie in one belt along it.
    #[serde(default)]
    pub belt: Option<V>,
}

/// Lines in one cell at most.
const MOST: f64 = 12.;
/// Half of a line at most, in cells. Lifting its middle to the surface moves it
/// by another half, so it never leaves the neighbouring cells.
const HALF: f64 = 0.45;
/// A side canyon ends this far from the middle, in half widths.
const REACH: f64 = 2.3;

#[derive(Clone, Copy, Debug)]
struct Line {
    /// Its middle as a direction, the way it runs, and across.
    up: V,
    along: V,
    across: V,
    half: f64,
    /// How far its ends lie to one side.
    bow: f64,
    /// How far it swings to the other side on its way.
    swing: f64,
    /// How it follows weak rock, in two patterns that differ from place to place.
    wild: [f64; 2],
    /// Share of the full width and depth.
    size: f64,
}

/// Lines found so far. It only saves time.
#[derive(Debug, Default)]
pub(super) struct Lines(HashMap<[u64; 4], Arc<[Line]>, BuildHasherDefault<Mixer>>);

impl Lines {
    pub(super) fn is_light(&self) -> bool {
        self.0.len() <= 1 << 12
    }
}

fn unit(v: V) -> V {
    mul(v, 1. / dot(v, v).sqrt().max(1e-9))
}

impl Faults {
    pub(super) fn validate(&self) -> bool {
        (-20_000. ..=20_000.).contains(&self.depth_m)
            && (1. ..=1e6).contains(&self.width_m)
            && (2. * self.width_m..=1e8).contains(&self.spacing_m)
            && (4. * self.width_m..=1e8).contains(&self.length_m)
            && [
                self.share,
                self.ragged,
                self.winding,
                self.loose,
                self.twin,
                self.iron,
            ]
            .iter()
            .all(|v| (0. ..=1.).contains(v))
            && (-1. ..=1.).contains(&self.dark)
            && self.hue.as_ref().is_none_or(super::hue::valid)
            && [self.around, self.belt]
                .iter()
                .flatten()
                .all(|a| (dot(*a, *a) - 1.).abs() < 1e-6)
    }

    fn cell(&self, seed: u32, radius_m: f64, id: [i64; 3], out: &mut Vec<Line>) {
        // As many as lie `spacing_m` apart at their usual length.
        let count = (self.length_m / (0.7 * self.spacing_m)).min(MOST);
        let mut axis = unit(spread(mix(seed ^ 0x77e1)));
        if let Some(at) = self.around {
            axis = unit(add(axis, mul(at, -dot(axis, at))));
        }
        axis = self.belt.unwrap_or(axis);
        for n in 0..count.ceil() as u32 {
            let h = hash(seed ^ mix(0x3b07 + n), id[0], id[1], id[2]);
            let more = mix(h ^ 0x5bd1_e995);
            let part = |shift: u32| f64::from((more >> shift) & 1023) * (1. / 1023.);
            let other = mix(more ^ 0x2c1b);
            let own = |shift: u32| f64::from((other >> shift) & 1023) * (1. / 1023.);
            if part(0) > count - f64::from(n) {
                continue;
            }
            let o = spread(h);
            let inside: V =
                std::array::from_fn(|a| (id[a] as f64 + 0.5 + 0.5 * o[a]) * self.length_m);
            let far = dot(inside, inside).sqrt();
            if (far - radius_m).abs() > 0.5 * self.length_m {
                continue;
            }
            let up = unit(inside);
            // The noise lies between -0.6 and 0.6 for most places.
            let level = 0.55 - 1.1 * self.share;
            let region = mul(up, 1.7);
            let open = match (self.around, self.belt) {
                (Some(at), _) => ramp(dot(up, at), 0.8, 0.9),
                (_, Some(pole)) => 1. - ramp(dot(up, pole).abs(), 0.1, 0.26),
                _ => ramp(
                    noise(seed ^ mix(0x91f3), region).v,
                    level - 0.05,
                    level + 0.25,
                ),
            };
            if open == 0. {
                continue;
            }
            let sway = spread(mix(more ^ 0x1f));
            let pole = add(mul(axis, 1. - self.loose), mul(sway, 0.15 + self.loose));
            let along = cross(up, pole);
            if dot(along, along) < 1e-4 {
                continue;
            }
            let along = unit(along);
            let half = HALF * self.length_m * (0.35 + 0.65 * part(10));
            out.push(Line {
                up,
                along,
                across: cross(up, along),
                half,
                bow: half * 0.5 * (part(20) - 0.5),
                swing: half * 0.5 * (own(0) - 0.5),
                wild: [own(10), own(20)].map(|w| 2.6 * (w - 0.5)),
                size: (0.35 + 0.65 * open) * (0.5 + 0.5 * part(10)),
            });
        }
    }

    fn near(&self, seed: u32, radius_m: f64, c: [i64; 3], known: &mut Lines) -> Arc<[Line]> {
        let key = [u64::from(seed), c[0] as u64, c[1] as u64, c[2] as u64];
        if let Some(lines) = known.0.get(&key) {
            return lines.clone();
        }
        let mut lines = vec![];
        for at in 0..27_i64 {
            let id = [c[0] + at % 3 - 1, c[1] + at / 3 % 3 - 1, c[2] + at / 9 - 1];
            self.cell(seed, radius_m, id, &mut lines);
        }
        let lines: Arc<[Line]> = lines.into();
        known.0.insert(key, lines.clone());
        lines
    }

    /// Height that the lines add at a place, and how much of it is floor.
    pub(super) fn cut(
        &self,
        seed: u32,
        radius_m: f64,
        field: V,
        spacing: f64,
        known: &mut Lines,
    ) -> (Grad, f64) {
        let seen = ramp(self.width_m / spacing.max(1e-3), 1., 3.);
        let mut out = (Grad::default(), 0.);
        if seen == 0. {
            return out;
        }
        let c = field.map(|x| (x / self.length_m).floor() as i64);
        let lines = self.near(seed, radius_m, c, known);
        let wide = 0.5 * self.width_m;
        let wave = |salt: u32, long: f64, high: f64| {
            let n = noise(seed ^ mix(salt), mul(field, 1. / long));
            Grad {
                v: high * n.v,
                g: mul(n.g, high / long),
            }
        };
        // Lines of one family wind alike. This is only asked for near one.
        let stray = 0.11 * self.length_m + 3. * self.winding * self.width_m;
        let mut wind: Option<[Grad; 4]> = None;
        let mut bites: Option<Grad> = None;
        for line in lines.iter() {
            let s = dot(field, line.along);
            let e = s / line.half;
            if e.abs() >= 1. || dot(field, line.up) <= 0. {
                continue;
            }
            // A bend that does not repeat: its middle and both ends stay put.
            let turn = e * (1. - e * e);
            let x = dot(field, line.across) - line.bow * e * e - 2. * line.swing * turn;
            if x.abs() > REACH * wide + stray {
                continue;
            }
            let [all, one, two, swell] = *wind.get_or_insert_with(|| {
                let slow = wave(0x1d35, 0.45 * self.length_m, 0.04 * self.length_m);
                let ends = wave(0x1d36, 5. * self.width_m, 0.6 * self.width_m);
                let river = 3. * self.winding * self.width_m;
                let bends = |salt: u32| {
                    wave(salt, 0.3 * self.length_m, 0.05 * self.length_m)
                        .plus(wave(salt + 1, 0.11 * self.length_m, 0.022 * self.length_m))
                        .plus(wave(salt + 2, 0.04 * self.length_m, 0.007 * self.length_m))
                };
                [
                    slow.plus(ends).plus(wave(0x1d37, 9. * self.width_m, river)),
                    bends(0x1d41),
                    bends(0x1d51),
                    wave(0x1d61, 0.13 * self.length_m, 1.),
                ]
            });
            let wind = all
                .plus(one.scale(line.wild[0]))
                .plus(two.scale(line.wild[1]));
            let x = Grad {
                v: x + wind.v,
                g: add(
                    add(
                        line.across,
                        mul(
                            line.along,
                            -2. * (line.bow * e + line.swing * (1. - 3. * e * e)) / line.half,
                        ),
                    ),
                    wind.g,
                ),
            };
            // It narrows and gets shallow towards both ends.
            let end = (1. - e * e) * line.size;
            let half = wide * (0.25 + 0.75 * end);
            // Wide and narrow stretches follow each other.
            let mut u = x.scale(x.v.signum() / half);
            u = u.plus(swell.scale(0.7).times(u));
            if u.v > REACH {
                continue;
            }
            if self.ragged > 0. {
                u = u.plus(*bites.get_or_insert_with(|| self.bites(seed, field, spacing)));
            }
            let (shape, floor) = self.profile(u, spacing);
            let deep = self.depth_m * end * seen;
            out.0 = out.0.plus(shape.scale(deep));
            out.1 = f64::max(out.1, floor * seen * (0.4 + 0.6 * end));
        }
        out
    }

    /// Where the walls have fallen back: wide alcoves, and side canyons along
    /// smaller cracks. In half widths.
    fn bites(&self, seed: u32, field: V, spacing: f64) -> Grad {
        let mut out = Grad::default();
        let mut long = 1.1 * self.width_m;
        let mut high = self.ragged;
        for octave in 0..4_u32 {
            let seen = shown(0.5 * long, spacing);
            if seen == 0. {
                break;
            }
            let deep = high * seen;
            let n = noise(seed ^ mix(0xc41 + octave), mul(field, 1. / long));
            out.v += 0.3 * deep * n.v;
            out.g = add(out.g, mul(n.g, 0.3 * high / long));
            let n = noise(seed ^ mix(0xc51 + octave), mul(field, 0.8 / long));
            // Round at the bottom: a crease would turn the slope at once, and
            // blocks of rock that are sized by the slope would stand in steps.
            let q = n.v / 0.2;
            let r = 1. - q * q;
            if r > 0. {
                out.v -= 0.8 * deep * r * r;
                let steep = 3.2 * deep * r * q / 0.2;
                out.g = add(out.g, mul(n.g, steep * 0.8 / long));
            }
            long *= 0.4;
            high *= 0.45;
        }
        out
    }

    /// Height for a depth of one, at `u` half widths from the middle, and how
    /// much this is the floor.
    fn profile(&self, u: Grad, spacing: f64) -> (Grad, f64) {
        // A canyon has a level floor and steep walls, a ridge a round back.
        let low = if self.depth_m > 0. && self.twin < 0.5 {
            0.45
        } else {
            0.
        };
        let mut wall = u.fade(low, 1.);
        let inside = 1. - wall.v;
        if self.twin > 0. {
            let ridge = u.fade(0.1, 0.5).plus(u.fade(0.55, 1.).scale(-1.));
            let trough = u.fade(0., 0.35);
            let twin = Grad {
                v: 1.2 * ridge.v - 1. + trough.v,
                g: add(mul(ridge.g, 1.2), trough.g),
            };
            let one = 1. - self.twin;
            let plain = Grad {
                v: -inside * one,
                g: mul(wall.g, one),
            };
            return (plain.plus(twin.scale(self.twin)), inside);
        }
        // Hard beds stand out as ledges.
        const LEDGES: f64 = 4.;
        let hard = 1.7 * self.ragged * ramp(self.width_m / spacing.max(1e-3), 25., 60.);
        if hard > 0. {
            let [cos, sin] = turn(LEDGES * wall.v);
            let turns = std::f64::consts::TAU * LEDGES;
            wall = Grad {
                v: wall.v - hard / turns * sin,
                g: mul(wall.g, 1. - hard * cos),
            };
        }
        (wall.shift(-1.), inside)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The slope that comes with a height is the slope of the heights, along
    /// a path over many lines. A step or a wrong slope would show here.
    #[test]
    fn slopes_fit_the_heights() {
        let faults = Faults {
            depth_m: 800.,
            width_m: 20_000.,
            spacing_m: 60_000.,
            length_m: 300_000.,
            share: 1.,
            ragged: 1.,
            winding: 0.3,
            loose: 0.8,
            twin: 0.,
            dark: 0.3,
            iron: 0.5,
            hue: None,
            around: None,
            belt: None,
        };
        for twin in [0., 1.] {
            let faults = Faults { twin, ..faults };
            assert!(faults.validate());
            let mut known = Lines::default();
            let (mut inside, mut off) = (0, 0);
            for i in 0..20_000 {
                let a = f64::from(i) * 2e-4;
                let up = unit([a.cos(), a.sin(), 0.3]);
                let mut at = |s: f64| {
                    let p = mul(add(up, mul([0., 0., 1.], s / 5e5)), 5e5);
                    faults.cut(3, 5e5, p, 1., &mut known).0
                };
                let (a, m, b) = (at(-0.5), at(0.), at(0.5));
                let wrong = (b.v - a.v) - m.g[2];
                inside += usize::from(m.v < -400.);
                // Lines meet ends and other lines, where the shape is only near.
                off += usize::from(wrong.abs() > 0.1);
                assert!((b.v - a.v).abs() < 8., "a step of {} m", b.v - a.v);
            }
            println!("{inside} on floors, {off} off");
            assert!((500..12_000).contains(&inside) && off < 400);
        }
    }
}
