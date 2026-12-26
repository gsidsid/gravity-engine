//! What the tilt of a planet and the shape of its orbit do to its climate.
use super::fade;
use serde::{Deserialize, Serialize};
use std::f64::consts::TAU;

/// The year of a planet. Without it the climate has the seasons of the Earth.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Seasons {
    /// Between the axis and the pole of the orbit, 0 to 180.
    pub tilt_deg: f64,
    pub year_s: f64,
    pub eccentricity: f64,
    /// When the planet is closest to its star, as a share of the year. The
    /// year begins in the middle of the northern summer.
    pub near_phase: f64,
}

impl Seasons {
    pub const EARTH: Self = Self {
        tilt_deg: 23.44,
        year_s: 365.25 * 86_400.,
        eccentricity: 0.0167,
        near_phase: 0.53,
    };

    pub(super) fn validate(self) -> bool {
        (0. ..=180.).contains(&self.tilt_deg)
            && (3600. ..1e12).contains(&self.year_s)
            && (0. ..=0.9).contains(&self.eccentricity)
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
        2. + 15. * self.swing() * fade(s / 0.6) * (1. - 0.55 * fade((s - 0.88) / 0.12))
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

    /// How far into the northern summer the year is, from 1 to -1.
    pub(super) fn turn(self, t_s: f64) -> f64 {
        (t_s / self.year_s * TAU).cos()
    }

    /// Kelvin that both halves gain while the star is near.
    pub(super) fn nearer(self, kelvin: f64, t_s: f64) -> f64 {
        0.5 * self.eccentricity * kelvin * ((t_s / self.year_s - self.near_phase) * TAU).cos()
    }
}
