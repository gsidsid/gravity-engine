//! Seasons from the lean of a planet and the shape of its orbit. Phases of the
//! year run from 0 to 1 and start at midsummer in the north.
use serde::{Deserialize, Serialize};
use std::f64::consts::{PI, TAU};

/// The lean of the Earth, for which the climates of a globe are given.
pub const EARTH_DEG: f64 = 23.44;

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

/// A year as long as ours, on a circle.
impl Default for Season {
    fn default() -> Self {
        Self {
            tilt_deg: EARTH_DEG,
            year_s: 365.25 * 86_400.,
            eccentricity: 0.,
            near_phase: 0.5,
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
    pub(super) fn validate(&self) -> bool {
        (0. ..=180.).contains(&self.tilt_deg)
            && (3600. ..=1e12).contains(&self.year_s)
            && (0. ..=0.95).contains(&self.eccentricity)
            && (0. ..=1.).contains(&self.near_phase)
    }

    fn angle(&self, phase: f64) -> f64 {
        anomaly(self.eccentricity, (phase - self.near_phase) * TAU)
    }

    /// Sine of the latitude over which the sun stands.
    pub fn sun(&self, seconds: f64) -> f64 {
        let turned = self.angle(seconds / self.year_s) - self.angle(0.);
        self.tilt_deg.to_radians().sin() * turned.cos()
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
