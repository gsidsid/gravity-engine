//! The clouds of planets without ground: belts and zones, streaks, storms, poles
//! and, on hot ones, their own light. Only colours, and only as seen from above.
//!
//! Nothing here knows a planet by name. The cosmos crate works the settings out
//! from warmth, spin and gases, see `factory/giant.rs` there.
use crate::planet::landform::noise;
use serde::{Deserialize, Serialize};

type V = [f64; 3];

/// Colours are shares of the light that comes back, red, green and blue.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Giant {
    pub seed: u32,
    /// Belts and zones from pole to pole.
    pub bands: f64,
    /// Clouds that rise, and the deeper ones between them.
    pub zone: V,
    pub belt: V,
    pub pole: V,
    pub haze: V,
    /// How much of the clouds that haze hides, 0 to 1.
    pub veil: f64,
    /// How much bands differ, 0 to 1.
    pub contrast: f64,
    /// How far streams fold into each other, 0 to 1.
    pub stir: f64,
    /// Share of the places for a storm that have one.
    pub storms: f64,
    pub storm: V,
    /// One storm that lasts for ages.
    pub great: Option<Great>,
    /// Corners of the stream around each pole, 0 for a round one.
    pub corners: u32,
    /// Warmth of the clouds under the star and on the far side. Above 800 K they
    /// shine by themselves.
    pub day_k: f64,
    pub night_k: f64,
    /// How far winds carry the warmest place east from under the star, radians.
    pub carried: f64,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Great {
    pub latitude: f64,
    pub longitude: f64,
    /// Half its height, radians.
    pub size: f64,
    pub colour: V,
}

fn mix(a: V, b: V, t: f64) -> V {
    std::array::from_fn(|c| a[c] + (b[c] - a[c]) * t)
}
fn ramp(v: f64, low: f64, high: f64) -> f64 {
    let t = ((v - low) / (high - low)).clamp(0., 1.);
    t * t * (3. - 2. * t)
}
fn hash(mut x: u32) -> u32 {
    x = (x ^ (x >> 16)).wrapping_mul(0x7feb_352d);
    x = (x ^ (x >> 15)).wrapping_mul(0x846c_a68b);
    x ^ (x >> 16)
}
/// 0 to 1 for a whole number.
fn draw(seed: u32, i: i64, salt: u32) -> f64 {
    f64::from(hash(
        seed ^ hash((i as u32).wrapping_mul(0x9e37_79b1) ^ salt),
    )) / f64::from(u32::MAX)
}

/// What a storm does to a place: where its clouds came from, how much of the
/// place is storm, and of what colour.
struct Storm {
    lat: f64,
    lon: f64,
    share: f64,
    colour: V,
}

impl Giant {
    pub fn validate(&self) -> Result<(), String> {
        let colours = [self.zone, self.belt, self.pole, self.haze, self.storm];
        let shares = [self.veil, self.contrast, self.stir, self.storms];
        let great = self.great.is_none_or(|g| {
            g.latitude.abs() < 1.2
                && g.longitude.is_finite()
                && (0.005..=0.4).contains(&g.size)
                // Three sizes to each side must fit on its circle of latitude.
                && 5.1 * g.size < std::f64::consts::PI * g.latitude.cos()
                && g.colour.iter().all(|v| (0. ..=1.).contains(v))
        });
        let good = colours
            .iter()
            .flatten()
            .chain(&shares)
            .all(|v| (0. ..=1.).contains(v))
            && (1. ..=60.).contains(&self.bands)
            && self.corners <= 12
            && [self.day_k, self.night_k]
                .iter()
                .all(|k| (0. ..=6000.).contains(k))
            && self.carried.is_finite()
            && great;
        good.then_some(())
            .ok_or_else(|| "clouds of a giant outside their range".into())
    }

    /// Height of a band in radians.
    fn band(&self) -> f64 {
        std::f64::consts::PI / self.bands
    }

    /// Bright zone or dark belt at a latitude, -1 to 1. Belts have clear edges
    /// and no two are alike.
    fn tone(&self, lat: f64) -> f64 {
        let s = lat / self.band() + 0.5;
        // The bright zone at the equator is the first, belts lie beside it.
        let own = |i: i64| {
            let side = if i % 2 == 0 { 1. } else { -1. };
            side * (0.2 + 0.8 * draw(self.seed, i, 0xba4d)) + 0.6 * draw(self.seed, i, 0x51de) - 0.3
        };
        // Edges lie anywhere near their even places.
        let i = s.floor() as i64;
        let edge = |i: i64| i as f64 + 0.68 * (draw(self.seed, i, 0xed6e) - 0.5);
        let mut tone = own(i);
        for k in [i, i + 1] {
            let at = s - edge(k);
            let on = ramp(at, -0.16, 0.16);
            if k == i {
                tone = own(i - 1) + (own(i) - own(i - 1)) * on;
            } else {
                tone += (own(k) - own(i)) * on;
            }
        }
        // Thin lines within the bands.
        let fine = |k: f64, salt: u32| noise(self.seed ^ salt, [lat * k / self.band(), 0.5, 0.5]).v;
        tone + 0.7 * fine(2.3, 0xf1) + 0.5 * fine(6.1, 0xf2)
    }

    /// Eastward wind at a latitude against that of the deep, -1 to 1. Streams
    /// run along the edges of the bands, one way and then the other.
    fn wind(&self, lat: f64) -> f64 {
        (std::f64::consts::PI * lat / self.band()).cos()
    }

    /// Storms sit between two streams and roll with them.
    fn storm(&self, lat: f64, lon: f64) -> Storm {
        let mut out = Storm {
            lat,
            lon,
            share: 0.,
            colour: self.storm,
        };
        let turn = std::f64::consts::TAU;
        let mut roll = |mid: f64, at: f64, size: f64, colour: V| {
            let mut far = (lon - at).rem_euclid(turn);
            if far > 0.5 * turn {
                far -= turn;
            }
            let x = far * mid.cos() / (1.7 * size);
            let y = (lat - mid) / size;
            let r2 = x * x + y * y;
            if r2 > 9. {
                return;
            }
            // Nothing may be left of it where it is no longer looked for.
            let rest = (1. - r2 / 9.).powi(2);
            // Clouds wind up around the middle.
            let (sin, cos) = (3.2 * rest * (-1.1 * r2).exp() * mid.signum()).sin_cos();
            let (x, y) = (x * cos - y * sin, x * sin + y * cos);
            // Streams pass above and below, not through.
            let push = 1. + 0.35 * rest * (-0.7 * r2).exp();
            // Neighbours may both reach a place.
            out.lon += at + x * push * 1.7 * size / mid.cos() - (at + far);
            out.lat += mid + y * push * size - lat;
            let r = r2.sqrt() + 0.12 * y;
            let share = 1. - ramp(r, 0.62, 1.05);
            // A paler ring lies around the middle.
            let ring = ramp(r, 0.5, 0.7) * (1. - ramp(r, 0.7, 1.1));
            let own = share.max(ring);
            if own > 0. {
                let part = own / (own + out.share);
                out.colour = mix(out.colour, mix(colour, self.zone, 0.6 * ring), part);
                out.share = out.share.max(own);
            }
        };
        if let Some(g) = self.great {
            roll(g.latitude, g.longitude, g.size, g.colour);
        }
        let band = self.band();
        let i = (lat / band + 0.5).floor() as i64;
        if self.storms > 0. {
            for i in i - 1..=i + 1 {
                let mid = i as f64 * band + 0.3 * band * (draw(self.seed, i, 0x3a) - 0.5);
                if i == 0 || mid.abs() > 1.35 {
                    continue;
                }
                let size = 0.17 * band.min(0.25);
                let cells = (turn * mid.cos() / (12. * size)).floor().max(3.);
                let k = (lon.rem_euclid(turn) / turn * cells).floor() as i64;
                for k in k - 1..=k + 1 {
                    let own = k.rem_euclid(cells as i64) + 1000 * (i + 500);
                    if draw(self.seed, own, 0x57) >= self.storms {
                        continue;
                    }
                    let at = (k as f64 + 0.3 + 0.4 * draw(self.seed, own, 0x58)) / cells * turn;
                    let size = size * (0.3 + 1.2 * draw(self.seed, own, 0x59).powi(3));
                    let near = self
                        .great
                        .is_some_and(|g| (g.latitude - mid).abs() < 1.4 * g.size + size);
                    if !near {
                        roll(mid, at, size, self.storm);
                    }
                }
            }
        }
        out
    }

    /// Colour of the clouds under white light at a place, a direction from the
    /// middle with the north pole along z and the star over x if it is locked.
    pub fn colour(&self, up: V) -> V {
        let lat = up[2].clamp(-1., 1.).asin();
        let lon = up[1].atan2(up[0]);
        let storm = self.storm(lat, lon);
        let band = self.band();
        // Streams drag all that lies in them along, so what drifts across is
        // drawn out into slanting streaks.
        // Length of a circle of latitude: nothing at a pole, wherever folds lead.
        let round = lat.cos();
        let at = |lat: f64, lon: f64, fine: f64, long: f64| {
            let (s, c) = lon.sin_cos();
            [round * c * fine / long, round * s * fine / long, lat * fine]
        };
        // Streams do not run evenly: here they rush and there they stall, so
        // streaks bend, bunch up and fan out instead of slanting all alike.
        let slow = |salt: u32, fine: f64, long: f64| {
            noise(
                self.seed ^ salt,
                at(storm.lat, storm.lon, fine / band, long),
            )
            .v
        };
        let rush = 0.4 + 1.9 * slow(0xa1, 0.7, 1.6) + 1.1 * slow(0xa2, 1.9, 2.2);
        let lon = storm.lon
            + 0.35 * self.wind(storm.lat) * rush
            + self.stir * band * (0.9 * slow(0xa3, 1.4, 1.3) + 0.5 * slow(0xa4, 3.7, 1.5));
        let mut lat = storm.lat;
        // Large folds first, smaller ones riding on them.
        let edge = 1. - self.wind(lat).abs();
        let mut fine = 2.2 / band;
        // Some belts boil and others lie calm.
        let calm = 0.35 + 1.5 * (0.5 + slow(0xa5, 0.45, 4.)).clamp(0., 1.);
        let mut high = 0.45 * band * self.stir * calm;
        let mut foam = 0.;
        for octave in 0..6_u32 {
            // The finer, the rounder: eddies curl where long streaks tear.
            let long = 3.4 / (1. + 0.6 * f64::from(octave));
            let n = noise(self.seed ^ (0xe0 + octave), at(lat, lon, fine, long)).v;
            lat += high * n * (0.45 + 0.9 * edge);
            foam += n * 0.75_f64.powi(octave as i32);
            fine *= 2.05;
            // Slower than the folds get finer, or edges would shimmer.
            high *= 0.5;
        }
        // Near the poles streams break up into eddies of all sizes.
        let polar = ramp(storm.lat.abs(), 1.02, 1.25);
        let bend = if self.corners > 0 {
            let on = ramp(lat.abs(), 1.1, 1.25) * ramp(round, 0., 0.15);
            0.022 * (f64::from(self.corners) * lon).cos() * on
        } else {
            0.
        };
        let tone = self.tone(lat + bend * lat.signum());
        let light = 0.5
            + 0.5 * self.contrast * (tone * (1. - 0.6 * polar) + (0.5 + polar) * self.stir * foam);
        let mut all = mix(self.belt, self.zone, light.clamp(-0.15, 1.15));
        // Regions differ a little in hue.
        let hue = noise(self.seed ^ 0x77, at(lat, lon, 1.2 / band, 3.)).v * self.contrast;
        all = [
            all[0] * (1. + 0.12 * hue),
            all[1],
            all[2] * (1. - 0.2 * hue),
        ];
        all = mix(all, self.pole, 0.6 * polar);
        let shade = 1. + 0.5 * self.stir * foam;
        all = mix(all, storm.colour.map(|v| v * shade), 0.85 * storm.share);
        mix(all, self.haze, self.veil).map(|v| v.clamp(0., 1.))
    }

    /// Kelvin at the top of the clouds.
    fn warmth(&self, up: V) -> f64 {
        let (s, c) = self.carried.sin_cos();
        let to = up[0] * c + up[1] * s;
        self.night_k + (self.day_k - self.night_k) * ramp(to, -0.9, 1.)
    }

    /// Light of its own, where 1 is as bright as white clouds near the Sun.
    pub fn glow(&self, up: V) -> V {
        let colour = self.colour(up);
        let bright = (colour[0] + colour[1] + colour[2]) / 3.;
        // Deeper clouds are hotter.
        let k = self.warmth(up) * (1.12 - 0.35 * bright);
        if k < 750. {
            return [0.; 3];
        }
        // Planck's law at 610, 550 and 465 nm, against 2400 K.
        [23_590., 26_160., 30_940.].map(|c| (c / 2400. - c / k).exp().min(1.))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn giant() -> Giant {
        Giant {
            seed: 5,
            bands: 22.,
            zone: [0.9, 0.85, 0.75],
            belt: [0.6, 0.4, 0.25],
            pole: [0.5, 0.5, 0.5],
            haze: [0.9, 0.8, 0.6],
            veil: 0.1,
            contrast: 0.9,
            stir: 0.6,
            storms: 0.4,
            storm: [0.95, 0.9, 0.85],
            great: Some(Great {
                latitude: -0.38,
                longitude: 0.3,
                size: 0.1,
                colour: [0.75, 0.3, 0.2],
            }),
            corners: 6,
            day_k: 130.,
            night_k: 130.,
            carried: 0.,
        }
    }

    /// All longitudes meet at a pole.
    #[test]
    fn poles_have_one_colour() {
        for corners in [0, 6] {
            let all = Giant { corners, ..giant() };
            for pole in [-1., 1.] {
                let own = all.colour([0., 0., pole]);
                for i in 0..24 {
                    let lon = f64::from(i) * std::f64::consts::TAU / 24.;
                    let near = all.colour([1e-6 * lon.cos(), 1e-6 * lon.sin(), pole]);
                    assert!((0..3).all(|c| (own[c] - near[c]).abs() < 1e-3));
                }
            }
        }
    }

    #[test]
    fn no_storm_reaches_around_the_planet() {
        let mut all = giant();
        all.great = all.great.map(|g| Great {
            latitude: 1.1,
            size: 0.35,
            ..g
        });
        assert!(all.validate().is_err());
    }

    /// Bands, storms and the line where longitudes meet have no hard edge.
    #[test]
    fn colours_change_without_a_line() {
        let all = giant();
        all.validate().unwrap();
        let apart = |a: V, b: V| (0..3).map(|c| (a[c] - b[c]).abs()).fold(0., f64::max);
        for i in 0..40 {
            for (from, to) in [((0., -1.5), (0., 1.5)), ((3.0, 0.), (3.3, 0.))] {
                let shift = f64::from(i) * 0.037 - 0.7;
                let at = |t: f64| {
                    let (lon, lat): (f64, f64) = if from.0 == to.0 {
                        (3. * shift, from.1 + (to.1 - from.1) * t)
                    } else {
                        (from.0 + (to.0 - from.0) * t, shift)
                    };
                    all.colour([lat.cos() * lon.cos(), lat.cos() * lon.sin(), lat.sin()])
                };
                for k in 0..200 {
                    let (mut a, mut b) = (f64::from(k) / 200., f64::from(k + 1) / 200.);
                    assert!(at(a).iter().all(|v| (0. ..=1.).contains(v)));
                    // Close in on the steepest place. A slope gets flat in the
                    // end, a line does not.
                    for _ in 0..24 {
                        let mid = 0.5 * (a + b);
                        if apart(at(a), at(mid)) > apart(at(mid), at(b)) {
                            b = mid;
                        } else {
                            a = mid;
                        }
                    }
                    let step = apart(at(a), at(b));
                    assert!(step < 1e-4, "{step} at {i} {k}");
                }
            }
        }
    }

    #[test]
    fn only_hot_clouds_shine() {
        let cold = giant();
        assert_eq!(cold.glow([1., 0., 0.]), [0.; 3]);
        let hot = Giant {
            day_k: 2200.,
            night_k: 900.,
            ..cold
        };
        let (day, night) = (hot.glow([1., 0., 0.]), hot.glow([-1., 0., 0.]));
        assert!(day[0] > 0.05 && day[0] > day[2] && night[0] < 0.05 * day[0]);
    }
}
