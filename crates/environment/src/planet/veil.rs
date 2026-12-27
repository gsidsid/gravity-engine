//! What hangs between the ground and the sky: clouds of any substance, haze and
//! the gas itself. It says what there is as a mean over the whole planet. Weather
//! decides where, and whoever draws it decides how.
use super::globe::wave;
use crate::medium::Substance;
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};

/// Linear red, green and blue.
pub type Light = [f64; 3];

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Veil {
    /// The lowest first.
    pub decks: Vec<Deck>,
    pub haze: Option<Haze>,
    /// Height over which the gas thins to 1/e.
    pub gas_m: f64,
    /// Vertical optical depth of the gas, which scatters blue light best.
    pub scatters: Light,
    /// Vertical optical depth of what the gas swallows: methane red, chlorine
    /// blue.
    pub swallows: Light,
    /// Share of the light that vapour in the gas takes wherever it scatters.
    #[serde(default)]
    pub fumes: Light,
    /// Light of air that is hot enough to shine, against that of sunlit white ground.
    #[serde(default)]
    pub glow: Light,
    /// How winds order all of it. Without them clouds lie anywhere and haze is even.
    #[serde(default)]
    pub flow: Option<Flow>,
    /// Dust that storms have lifted from dry ground, under all clouds.
    #[serde(default)]
    pub dust: Option<Dust>,
    #[serde(default)]
    pub aurora: Option<Aurora>,
}

/// Winds as a mean over the year.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Flow {
    pub seed: u32,
    /// Belts of rising and sinking air from pole to pole. The Earth has 6, planets
    /// that turn fast have more, and those that hardly turn have 2.
    pub belts: f64,
    /// How clearly clouds and haze show them, 0 to 1.
    pub uneven: f64,
    /// Large round storms over the whole planet.
    pub storms: u8,
    /// Radius of such a storm, as an angle.
    pub storm_rad: f64,
    /// How far clouds gather under a star that never moves in the sky, 0 to 1.
    /// Below 0 they gather over the night side.
    pub noon: f64,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Dust {
    pub top_m: f64,
    /// Vertical optical depth in a storm.
    pub depth: f64,
    /// Share of the planet that has one now. Above 0.9 it is everywhere.
    pub cover: f64,
    pub hue: Light,
}

/// Light where the magnetic field leads particles of the star into the air.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Aurora {
    /// Middle of the northern ring. The southern one lies opposite.
    pub axis: [f64; 3],
    /// Radius of the ring and half its width, as angles.
    pub ring_rad: f64,
    pub wide_rad: f64,
    /// Light against that of sunlit white ground, before the air takes some.
    pub glow: Light,
}

/// One kind of cloud.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Deck {
    pub substance: Substance,
    /// Above the mean height of the ground, or above the sea.
    pub base_m: f64,
    pub top_m: f64,
    /// Temperature at the base. Below the melting point it is made of crystals.
    pub base_k: f64,
    /// Share of the sky, as a mean over the planet and the year.
    pub cover: f64,
    /// Vertical optical depth where there is a cloud.
    pub depth: f64,
    /// Share of the light that a thick cloud sends back.
    pub hue: Light,
    /// Whether what falls from it reaches the ground before it is vapour again.
    /// What lies there is always the condensate of the `Medium`.
    pub lands: bool,
}

/// Fine smoke that covers everything.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Haze {
    pub base_m: f64,
    pub top_m: f64,
    /// Vertical optical depth.
    pub depth: Light,
    /// Share of the light that a thick layer sends back.
    pub hue: Light,
    /// How much more of it hangs over the south and the north pole, as a share.
    /// Below 0 there is less, and -1 is a hole.
    #[serde(default)]
    pub poles: [f64; 2],
    /// A thin layer of its own above the rest, seen as a line around the planet.
    #[serde(default)]
    pub aloft: Option<Aloft>,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Aloft {
    pub height_m: f64,
    /// Brightness of its line against the haze below.
    pub shine: f64,
    pub hue: Light,
}

fn ease(v: f64) -> f64 {
    let t = v.clamp(0., 1.);
    t * t * (3. - 2. * t)
}

impl Flow {
    /// A number between 0 and 1 that belongs to a storm.
    fn part(&self, i: u8, k: u32) -> f64 {
        let mut h = (self.seed ^ (u32::from(i) + 1).wrapping_mul(0x9e37_79b1))
            .wrapping_add(k.wrapping_mul(0x85eb_ca6b));
        h = (h ^ (h >> 15)).wrapping_mul(0x2c1b_3c6d);
        h = (h ^ (h >> 12)).wrapping_mul(0x297a_2d39);
        f64::from((h ^ (h >> 15)) >> 8) / f64::from(1_u32 << 24)
    }
    /// The middle of a storm and the way that it turns.
    fn storm(&self, i: u8) -> (Vec3, f64) {
        // None at the equator, where nothing makes the air turn.
        let z = (0.2 + 0.6 * self.part(i, 1)) * if self.part(i, 2) < 0.5 { -1. } else { 1. };
        let (s, c) = (std::f64::consts::TAU * self.part(i, 3)).sin_cos();
        let r = (1. - z * z).sqrt();
        (Vec3::new(r * c, r * s, z), z.signum())
    }
    /// Where the air over a place comes from, and how much a storm there adds to
    /// its clouds. In an eye it takes them away.
    fn stirred(&self, n: Vec3) -> (Vec3, f64) {
        let (mut p, mut more) = (n, 0.);
        for i in 0..self.storms {
            let (middle, way) = self.storm(i);
            // Few grow large, most are small or already fall apart.
            let size = self.storm_rad * (0.45 + 1.1 * self.part(i, 4).powi(2));
            let ripe = 0.25 + 0.75 * self.part(i, 5);
            let off = n - middle;
            if off.norm() > 3.5 * size {
                continue;
            }
            let at: [f64; 3] = (n / size).into();
            let sway = |salt, long| wave(self.seed, salt + u32::from(i), at, long).v;
            // Never quite round: wind from one side draws it out.
            let pull = Vec3::z().cross(&middle).normalize();
            let flat = off - pull * (off.dot(&pull) * 0.3 * self.part(i, 6));
            let far = flat.norm() / size * (1. + 0.2 * sway(1010, 1.1) + 0.08 * sway(1030, 0.35));
            let near = (-far * far).exp();
            let turn = (2.5 + 3.5 * ripe) * way * (-1.6 * far).exp();
            let (s, c) = turn.sin_cos();
            p = p * c + middle.cross(&p) * s + middle * (middle.dot(&p) * (1. - c));
            // Arms, with clear air drawn in between them.
            let angle = flat.dot(&middle.cross(&pull)).atan2(flat.dot(&pull));
            let count = 1. + (2.5 * self.part(i, 7)).floor();
            let wound = way * (4. + 3. * ripe) * (far + 0.08).ln();
            let arms = (count * angle + wound + 0.9 * sway(1050, 0.6)).cos();
            let eye = ease((ripe - 0.55) / 0.25) * (-far * far * 420.).exp();
            more += ripe * near * (0.8 + 0.6 * arms * ease(1.6 * far)) - 2.6 * eye;
        }
        (p, more)
    }
    /// Rising air above 0, sinking air below, as latitude and waves have it.
    fn belt(&self, n: Vec3) -> f64 {
        let at = |k: f64| -> [f64; 3] { (n * k).into() };
        let sway = 0.35 * wave(self.seed, 971, at(1.), 0.5).v / (0.3 * self.belts).max(1.);
        let fine = 0.12 * wave(self.seed, 973, at(1.), 0.13).v / (0.3 * self.belts).max(1.);
        // No two belts are equally wide or equally clear.
        let wide = 0.9 * wave(self.seed, 974, [0., 0., n.z], 0.33).v / self.belts.sqrt();
        let turn = (n.z.clamp(-1., 1.).asin() + sway + fine + wide) * self.belts;
        (turn * 2.).cos() * (0.7 + 0.5 * wave(self.seed, 972, [0., 0., n.z], 0.21).v)
    }
}

impl Veil {
    /// How much of a deck of clouds is over a place, 0 to 1, on a usual day.
    /// Weather may decide otherwise.
    pub fn cloudy(&self, seed: u32, n: Vec3, deck: usize) -> f64 {
        let Some(d) = self.decks.get(deck) else {
            return 0.;
        };
        let seed = seed ^ (0x51 + deck as u32 * 0x1f3);
        let (p, storm) = self.flow.map_or((n, 0.), |f| f.stirred(n));
        // Winds along the latitudes draw clouds out, more on a planet that turns fast.
        let belts = self.flow.map_or(6., |f| f.belts);
        let small = (6. / belts).sqrt().clamp(0.6, 1.4);
        let drawn = (1. + 0.2 * belts).min(5.);
        let mut p: [f64; 3] = [p.x, p.y, p.z * drawn];
        for (salt, long, far) in [(900, 0.9, 0.22), (910, 0.3, 0.07), (920, 0.1, 0.022)] {
            let sway: [f64; 3] =
                std::array::from_fn(|c| far * wave(seed, salt + c as u32, p, long).v);
            p = std::array::from_fn(|c| p[c] + sway[c]);
        }
        // Low thick clouds are heaps, high thin ones are streaks.
        let heaps = if d.lands && d.depth > 3. { 0.45 } else { 0. };
        let thin = d.depth < 3.;
        let mut v = 0.;
        let (mut long, mut high) = (0.75 * small, 1.);
        for octave in 0..7 {
            let w = wave(seed, 930 + octave, p, long).v;
            let heap = 0.55 - 1.7 * w.abs();
            v += high
                * if octave > 1 {
                    w + (heap - w) * heaps
                } else {
                    w
                };
            long *= 0.47;
            high *= if thin { 0.7 } else { 0.6 };
        }
        // The noise lies between about -1 and 1.
        let mut edge = 1.15 - 2.1 * d.cover;
        if let Some(f) = &self.flow {
            edge -= 0.75 * f.uneven * f.belt(n) + storm;
            if f.noon < 0. {
                edge -= f.noon * (1.9 * (n.x + 0.35) + 0.2);
            } else if f.noon > 0. {
                // Air rises under the star and sinks everywhere else.
                let near = (-(1. - n.x) * 3.2).exp();
                edge -= f.noon * (1.15 * near - 0.4);
            }
        }
        let k = ease((v - edge) / if thin { 1.1 } else { 0.55 } + 0.5);
        // A closed sky still has streaks.
        if d.cover > 0.9 {
            let belt = self.flow.map_or(0., |f| f.uneven * f.belt(n));
            (0.55 + 0.45 * (0.5 + 0.6 * v + 0.5 * belt).clamp(0., 1.)) * k.max(0.8)
        } else {
            k
        }
    }

    /// Haze over a place against its mean, from 0.
    pub fn hazy(&self, n: Vec3) -> f64 {
        let (Some(haze), Some(flow)) = (&self.haze, &self.flow) else {
            return 1.;
        };
        let (p, storm) = flow.stirred(n);
        let at: [f64; 3] = [p.x, p.y, p.z * (1. + 0.4 * flow.belts)];
        let drift = wave(flow.seed, 981, at, 0.6).v + 0.5 * wave(flow.seed, 984, at, 0.23).v;
        let even = 1. + flow.uneven * (0.8 * flow.belt(n) + 0.5 * drift - 0.4 * storm);
        // Winds around a pole keep what is inside apart, up to a sharp edge.
        let sway = 0.05 * wave(flow.seed, 987, [n.x, n.y, 0.], 0.4).v;
        let polar = haze.poles[usize::from(n.z > 0.)] * ease((n.z.abs() + sway - 0.8) / 0.1);
        (even.max(0.05) * (1. + polar)).max(0.)
    }

    /// Dust over a place, 0 to 1.
    pub fn dusty(&self, seed: u32, n: Vec3) -> f64 {
        let Some(dust) = &self.dust else {
            return 0.;
        };
        let at: [f64; 3] = [n.x, n.y, 1.6 * n.z];
        let mut p = at;
        for (salt, long, far) in [(951, 0.5, 0.12), (955, 0.14, 0.045)] {
            let sway: [f64; 3] =
                std::array::from_fn(|c| far * wave(seed, salt + c as u32, p, long).v);
            p = std::array::from_fn(|c| p[c] + sway[c]);
        }
        let mut v = 0.;
        let (mut long, mut high) = (0.9, 1.);
        for octave in 0..6 {
            v += high * wave(seed, 960 + octave, p, long).v;
            (long, high) = (long * 0.5, high * 0.55);
        }
        let edge = 1.15 - 2.2 * dust.cover;
        // It rolls in as a wall and thins out behind.
        ease((v - edge) / 0.35 + 0.5) * (0.65 + 0.35 * ease(0.6 * (v - edge)))
    }

    /// Light that leaks up from hot ground, brighter where the air sinks and clears.
    pub fn shine(&self, n: Vec3) -> Light {
        let Some(flow) = self.flow.filter(|_| self.glow[0] > 0.) else {
            return self.glow;
        };
        let (p, storm) = flow.stirred(n);
        let at: [f64; 3] = [p.x, p.y, p.z * (1. + 0.4 * flow.belts)];
        let drift = [(0.7, 0.7), (0.26, 0.5), (0.1, 0.35), (0.04, 0.2)];
        let drift = drift.map(|(long, high)| high * wave(flow.seed, 1101, at, long).v);
        let open = 0.45 - 0.6 * flow.belt(n) + drift.iter().sum::<f64>() - 0.4 * storm;
        self.glow.map(|g| g * (0.1 + 1.3 * ease(open)))
    }

    /// Light of the aurora over a place, before the sun outshines it.
    pub fn aurora(&self, n: Vec3) -> Light {
        let Some(a) = &self.aurora else {
            return [0.; 3];
        };
        let middle = Vec3::from(a.axis).normalize() * n.z.signum();
        let at: [f64; 3] = n.into();
        let sway = 0.6 * wave(77, 991, at, 0.3).v + 0.35 * wave(77, 994, at, 0.09).v;
        let far = n.dot(&middle).clamp(-1., 1.).acos();
        let off = (far - a.ring_rad) / a.wide_rad + sway;
        // Sharp towards the equator, with rays that fade towards the pole.
        let ring = if off > 0. {
            (-6. * off * off).exp()
        } else {
            (-0.8 * off * off).exp()
        };
        let folds = 0.55 + 0.9 * wave(77, 997, at, 0.035).v.abs() + 0.4 * wave(77, 998, at, 0.2).v;
        a.glow.map(|g| g * ring * folds.max(0.05))
    }

    pub fn validate(&self) -> Result<(), String> {
        let share = |v: &f64| (0. ..=1.).contains(v);
        let depth = |v: &f64| (0. ..=1e5).contains(v);
        let span = |low: f64, high: f64| (-1e5..high).contains(&low) && high <= 1e7;
        let deck = |d: &Deck| {
            d.substance.validate()
                && span(d.base_m, d.top_m)
                && (1. ..=1e4).contains(&d.base_k)
                && share(&d.cover)
                && depth(&d.depth)
                && d.hue.iter().all(share)
        };
        let haze = |h: &Haze| {
            span(h.base_m, h.top_m)
                && h.depth.iter().all(depth)
                && h.hue.iter().all(share)
                && h.poles.iter().all(|v| (-1. ..=10.).contains(v))
                && h.aloft
                    .iter()
                    .all(|a| span(0., a.height_m) && share(&a.shine) && a.hue.iter().all(share))
        };
        let flow = |f: &Flow| {
            (1. ..=40.).contains(&f.belts)
                && share(&f.uneven)
                && (-1. ..=1.).contains(&f.noon)
                && f.storms <= 12
                && (0.01..=1.).contains(&f.storm_rad)
        };
        let dust = |d: &Dust| {
            span(0., d.top_m) && depth(&d.depth) && share(&d.cover) && d.hue.iter().all(share)
        };
        let aurora = |a: &Aurora| {
            Vec3::from(a.axis).norm() > 0.1
                && a.axis.iter().all(|v| v.abs() <= 1.)
                && (0.01..=1.5).contains(&a.ring_rad)
                && (0.005..=0.5).contains(&a.wide_rad)
                && a.glow.iter().all(share)
        };
        let gas = self.scatters.iter().chain(&self.swallows).all(depth);
        if self.decks.len() > 8
            || !(1. ..=1e7).contains(&self.gas_m)
            || !gas
            || !self.decks.iter().all(deck)
            || !self.haze.iter().all(haze)
            || !self.fumes.iter().all(share)
            || !self.glow.iter().all(share)
            || !self.flow.iter().all(flow)
            || !self.dust.iter().all(dust)
            || !self.aurora.iter().all(aurora)
        {
            return Err("invalid clouds, haze or gas".into());
        }
        Ok(())
    }

    /// The light that comes up through all of it, where `ground` comes up below.
    /// `view` and `sun` are the cosines of the ways of sight and light against
    /// the vertical. `cloudy` says how much of each deck is there, 0 to 1, and
    /// `murky` how much dust and haze against their means, see [`Veil::dusty`] and
    /// [`Veil::hazy`].
    pub fn over(
        &self,
        ground: Light,
        [view, sun]: [f64; 2],
        cloudy: impl Fn(usize) -> f64,
        [dusty, hazy]: [f64; 2],
    ) -> Light {
        // Low light comes in along a curve and not for ever.
        let slant = |c: f64| 1. / (c.max(0.) + 0.08);
        let (up, down) = (slant(view), slant(sun));
        // A layer that sends back `hue` when it is thick, seen over `below`.
        let layer = |below: f64, depth: f64, hue: f64| {
            // Scattering forward lets more through than a thin sheet would.
            let back = 1. - 1. / (1. + 0.12 * depth * up.min(5.));
            let through = (-0.12 * depth * (1. - hue) * (up + down)).exp() * (1. - back);
            hue * back + below * through
        };
        // What lies between two heights of the gas, whose lower end is `from`.
        let gas = |below: Light, from: f64, to: f64| -> Light {
            let above = |h: f64| (-h.max(0.) / self.gas_m).exp();
            let part = above(from) - above(to);
            std::array::from_fn(|c| {
                layer(
                    below[c],
                    6. * part * self.scatters[c],
                    0.78 * (1. - self.fumes[c]),
                ) * (-0.5 * part * self.swallows[c] * (up + down)).exp()
            })
        };
        let (mut out, mut at) = (ground, 0.);
        if let Some(dust) = &self.dust {
            out = std::array::from_fn(|c| layer(out[c], 3. * dust.depth * dusty, dust.hue[c]));
        }
        for (i, deck) in self.decks.iter().enumerate() {
            let middle = 0.5 * (deck.base_m + deck.top_m);
            out = gas(out, at, middle);
            at = middle.max(at);
            let here = cloudy(i);
            // Thin parts of a closed deck show darker air below.
            let dim = 1. - 0.3 * (1. - here) * f64::from(deck.cover > 0.9);
            for (c, v) in out.iter_mut().enumerate() {
                *v += (layer(*v, deck.depth, deck.hue[c] * dim) - *v) * here;
            }
        }
        if let Some(haze) = &self.haze {
            let middle = at.max(0.5 * (haze.base_m + haze.top_m));
            out = gas(out, at, middle);
            at = middle;
            // More smoke has darker and redder grains.
            let ripe = (1. + 1.2 * (hazy - 1.)).clamp(0.4, 2.2);
            let dim = (1.25 - 0.25 * ripe).min(1.);
            out = std::array::from_fn(|c| {
                layer(
                    out[c],
                    3. * haze.depth[c] * hazy,
                    haze.hue[c].powf(ripe) * dim,
                )
            });
        }
        gas(out, at, f64::INFINITY)
    }
}
