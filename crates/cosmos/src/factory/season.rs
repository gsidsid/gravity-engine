//! How sunlight falls on a body over its year, from its tilt and its orbit.
use super::{Body, BodySettings, G, Kind, SUN_KG, Spin, Star, chance};
use rand::Rng;
use serde::{Deserialize, Serialize};
use std::f64::consts::{PI, TAU};

/// The year of a body. Phases run from 0 to 1 and start at midsummer in the north.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Seasons {
    /// Between its axis and the axis of the orbit around the star. A moon near
    /// its planet leans as the planet does. Over 90 it turns backwards.
    pub tilt_deg: f64,
    /// Of the orbit around the star, also for a moon.
    pub year_s: f64,
    pub eccentricity: f64,
    /// When it is closest to the star.
    pub near_phase: f64,
}

impl Seasons {
    pub(super) fn of(
        set: &BodySettings,
        star: &Star,
        parent: Option<&Body>,
        tilt_deg: f64,
        distance_m: f64,
        (seed, id): (u64, u16),
    ) -> Self {
        let Some(planet) = parent else {
            let year_s = TAU * (distance_m.powi(3) / (G * star.mass_sun * SUN_KG)).sqrt();
            let drawn = chance(seed, id, "season").gen_range(0.0..1.);
            return Self {
                tilt_deg,
                year_s,
                eccentricity: set.orbit.eccentricity,
                near_phase: set.near_phase.unwrap_or(drawn),
            };
        };
        // The bulge of a planet holds near moons over its equator, and the star
        // holds far ones in the plane of the orbit. They part where both pull
        // alike (Laplace).
        let turn = TAU / planet.spin_s;
        let heavy = G * planet.mass_kg;
        let soft = if planet.kind.has_ground() { 0.31 } else { 0.13 };
        let bulge = soft * turn * turn * planet.radius_m.powi(3) / heavy;
        let part = bulge * planet.radius_m.powi(2) * planet.distance_m.powi(3) * planet.mass_kg
            / (star.mass_sun * SUN_KG);
        let near = 1. / (1. + distance_m.powi(5) / part.max(1.));
        let lean = planet.seasons.tilt_deg;
        // Turning backwards is up to its own orbit, not to the seasons.
        let lean = if lean > 90. { 180. - lean } else { lean };
        Self {
            tilt_deg: set.tilt_deg.unwrap_or(near * lean),
            ..planet.seasons
        }
    }

    /// Light at the top of the air, as a mean over one turn of the body, against
    /// the mean over its whole ground and year. For a body that keeps one side
    /// to its star this is the mean of all sides.
    pub fn light(&self, latitude_deg: f64, phase: f64) -> f64 {
        let e = self.eccentricity;
        let start = self.angle(0.);
        let angle = self.angle(phase);
        let near = (1. + e * angle.cos()).powi(2) / (1. - e * e).powf(1.5);
        let sun = (self.tilt_deg.to_radians().sin() * (angle - start).cos()).asin();
        let place = latitude_deg.to_radians();
        // Half a day in angle, from none to all of it.
        let half = (-place.tan() * sun.tan()).clamp(-1., 1.).acos();
        let high = half * place.sin() * sun.sin() + place.cos() * sun.cos() * half.sin();
        4. / PI * near * high.max(0.)
    }

    /// The same as a mean over the year.
    pub fn yearly(&self, latitude_deg: f64) -> f64 {
        // Near its star a body on a long orbit moves fast.
        let steps = if self.eccentricity > 0.3 { 720 } else { 96 };
        let all = (0..steps).map(|i| self.light(latitude_deg, f64::from(i) / f64::from(steps)));
        all.sum::<f64>() / f64::from(steps)
    }

    /// Mean over the whole ground of what `of` makes of the mean of the year and
    /// of the warmest month at a place, both in kelvin.
    pub(super) fn over(&self, ends_k: [f64; 2], of: &dyn Fn(f64, f64) -> f64) -> f64 {
        const STEPS: u32 = 64;
        let all = (0..STEPS).map(|i| {
            // Every step has as much ground as the others.
            let sine = (f64::from(i) + 0.5) / f64::from(STEPS);
            let [yearly_k, warmest_k] = self.warmth(ends_k, sine);
            of(yearly_k, warmest_k)
        });
        all.sum::<f64>() / f64::from(STEPS)
    }

    /// Means of the year and of the warmest month at the height of the plains,
    /// where the latitude has this sine. `ends_k` are the equator and the poles.
    pub fn warmth(&self, [equator_k, pole_k]: [f64; 2], sine: f64) -> [f64; 2] {
        let yearly_k = equator_k + (pole_k - equator_k) * sine * sine;
        // On the Earth a coast at the pole is this much warmer in summer.
        let lean = self.tilt_deg.to_radians().sin() / 23.44f64.to_radians().sin();
        [yearly_k, yearly_k + 15. * sine.abs() * lean]
    }

    /// Angle from the nearest point of the orbit (Kepler).
    fn angle(&self, phase: f64) -> f64 {
        let e = self.eccentricity;
        let mean = (phase - self.near_phase + 0.5).rem_euclid(1.) * TAU - PI;
        let mut a = if e > 0.7 { PI * mean.signum() } else { mean };
        for _ in 0..12 {
            a -= (a - e * a.sin() - mean) / (1. - e * a.cos());
        }
        2. * ((1. + e).sqrt() * (0.5 * a).sin()).atan2((1. - e).sqrt() * (0.5 * a).cos())
    }

    /// How much more light the equator gets than the poles, 1 as on the Earth.
    /// Below zero the poles get more: beyond 54 degrees.
    pub(super) fn contrast(&self) -> f64 {
        let earth = Self {
            tilt_deg: 23.44,
            ..*self
        };
        (self.yearly(0.) - self.yearly(89.9)) / (earth.yearly(0.) - earth.yearly(89.9))
    }
}

/// Most axes lean a little. A late blow of another world knocked some over, as
/// Venus and Uranus.
pub(super) fn tilt(kind: Kind, spin: Spin, usual: f64, seed: u64, id: u16) -> f64 {
    let mut dice = chance(seed, id, "tilt");
    let struck = dice.gen_bool(if kind.has_ground() { 0.1 } else { 0.15 });
    let over = dice.gen_range(40.0..178.);
    match spin {
        Spin::Free if struck => over,
        Spin::Free => usual,
        // Tides stand it upright.
        _ => 0.,
    }
}
