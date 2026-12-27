//! What the lean of a planet and the shape of its orbit do to its climate. Phases
//! of the year run from 0 to 1 and start at midsummer in the north.
use super::fade;
use serde::{Deserialize, Serialize};
use std::f64::consts::{PI, TAU};

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Season {
    /// Between its axis and the axis of its orbit. Over 90 it turns backwards.
    pub tilt_deg: f64,
    pub year_s: f64,
    pub eccentricity: f64,
    /// When it is closest to its star.
    pub near_phase: f64,
}

/// Planets without seasons of their own: a year as long as ours, on a circle.
impl Default for Season {
    fn default() -> Self {
        Self {
            eccentricity: 0.,
            ..Self::EARTH
        }
    }
}

/// Angle on an orbit from its point nearest to the star (Kepler). `mean` is the
/// same angle if the body moved evenly.
pub fn anomaly(eccentricity: f64, mean: f64) -> f64 {
    let e = eccentricity;
    let mean = (mean + PI).rem_euclid(TAU) - PI;
    let mut a = if e > 0.7 { PI * mean.signum() } else { mean };
    for _ in 0..12 {
        a -= (a - e * a.sin() - mean) / (1. - e * a.cos());
    }
    2. * ((1. + e).sqrt() * (0.5 * a).sin()).atan2((1. - e).sqrt() * (0.5 * a).cos())
}

impl Season {
    pub const EARTH: Self = Self {
        tilt_deg: 23.44,
        year_s: 365.25 * 86_400.,
        eccentricity: 0.0167,
        near_phase: 0.53,
    };

    pub(super) fn validate(&self) -> bool {
        (0. ..=180.).contains(&self.tilt_deg)
            && (3600. ..=1e12).contains(&self.year_s)
            && (0. ..=0.95).contains(&self.eccentricity)
            && (0. ..=1.).contains(&self.near_phase)
    }

    /// Sine of the tilt, by a series that is the same on every machine.
    fn lean(self) -> f64 {
        let x = (self.tilt_deg.min(180. - self.tilt_deg)) / 180. * std::f64::consts::PI;
        let q = x * x;
        x * (1. - q / 6. * (1. - q / 20. * (1. - q / 42. * (1. - q / 72. * (1. - q / 110.)))))
    }

    /// Winters and summers against those of the Earth.
    pub(super) fn swing(self) -> f64 {
        self.lean() / 0.3978
    }

    /// Kelvin between the mean of the year and a summer day over land. Near the
    /// equator there is hardly a summer, and polar ice throws the light back.
    pub(super) fn summer(self, sine: f64) -> f64 {
        let s = sine.abs();
        2. * self.swing().min(1.)
            + 15. * self.swing() * fade(s / 0.6) * (1. - 0.55 * fade((s - 0.88) / 0.12))
    }

    /// How far from the equator the rains go in a year, as a sine of latitude.
    /// The ground follows the sun over about half of its way.
    fn reach(self) -> f64 {
        0.45 * self.lean()
    }

    /// How much the air rises over a year at a sine of latitude, 0 to 1. It
    /// rises where the sun is highest, sinks dry on both sides of that, and
    /// rises again where it meets the cold.
    pub(super) fn rising(self, sine: f64) -> f64 {
        // The rains stand still at both ends of their way and rush through the middle.
        const TIMES: [(f64, f64); 5] = [
            (-1., 0.24),
            (-0.7, 0.18),
            (0., 0.16),
            (0.7, 0.18),
            (1., 0.24),
        ];
        let belt = |at: f64| 1. - fade((at.abs() - 0.03) / 0.26);
        let over: f64 = TIMES
            .iter()
            .map(|(k, share)| share * belt(sine - k * self.reach()))
            .sum();
        let s = sine.abs();
        let lows = 0.8 * fade((s - 0.38) / 0.24) * (1. - 0.6 * fade((s - 0.86) / 0.11));
        // A wood lives through a dry season, so half a year of rain is nearly enough.
        (fade(1.3 * over) + lows).min(1.)
    }

    fn angle(&self, phase: f64) -> f64 {
        anomaly(self.eccentricity, (phase - self.near_phase) * TAU)
    }

    /// How far into the northern summer the year is, from 1 to -1.
    pub fn turn(&self, seconds: f64) -> f64 {
        (self.angle(seconds / self.year_s) - self.angle(0.)).cos()
    }

    /// Sine of the latitude over which the sun stands.
    pub fn sun(&self, seconds: f64) -> f64 {
        self.tilt_deg.to_radians().sin() * self.turn(seconds)
    }

    /// Sunlight against its mean over the year, from the distance alone.
    pub fn nearness(&self, seconds: f64) -> f64 {
        let e = self.eccentricity;
        (1. + e * self.angle(seconds / self.year_s).cos()).powi(2) / (1. - e * e).powf(1.5)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_sun_stands_over_the_lean_at_midsummer_and_keeps_its_mean_light() {
        for (tilt_deg, eccentricity) in [(23.44, 0.0167), (0., 0.), (60., 0.4), (98., 0.8)] {
            let s = Season {
                tilt_deg,
                eccentricity,
                near_phase: 0.3,
                ..Season::default()
            };
            assert!(s.validate());
            assert!((s.sun(0.) - tilt_deg.to_radians().sin()).abs() < 1e-12);
            assert!((s.sun(s.year_s) - s.sun(0.)).abs() < 1e-9);
            let steps = 4000;
            let mean = (0..steps)
                .map(|i| s.nearness(s.year_s * f64::from(i) / f64::from(steps)))
                .sum::<f64>()
                / f64::from(steps);
            assert!((mean - 1.).abs() < 1e-3, "{mean}");
            let near = s.nearness(0.3 * s.year_s);
            assert!((0..100).all(|i| s.nearness(s.year_s * f64::from(i) / 100.) <= near + 1e-12));
        }
    }
}
