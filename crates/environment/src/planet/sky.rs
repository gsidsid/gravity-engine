//! Weather from the climate of a place. One set of smooth rules serves every kind
//! of land and every planet with a climate map: a new biome or a new gas brings
//! numbers, not code of its own.
//!
//! The climate says what is usual at a place, the date moves it through the year,
//! and highs and lows of some hundred kilometres pass over it. Clouds, rain, fog
//! and the odds of each kind of storm all follow from these three.
use super::{
    Chance, Chart, Kind, Planet, Zone, fade, noise, rotate, storm::Odds, weather::rotate_x,
};
use crate::medium::Substance;
use gravity_spatial::Vec3;

/// Size of highs and lows, and the days in which one becomes another.
const FRONT_M: f64 = 1_100_000.;
const FRONT_DAYS: f64 = 3.;
/// Winds of a deep low, m/s.
const LOW_M_S: f64 = 11.;
/// How far apart the pressure is compared to find that wind.
const REACH_M: f64 = 90_000.;

/// What the climate, the date and the passing weather make of a place, before
/// any storm. All of it is smooth in place and time.
#[derive(Clone, Copy, Debug)]
pub(super) struct Regime {
    /// Mean of this day at the height of the plains.
    pub kelvin: f64,
    /// Wind near the ground, east and north.
    pub wind_m_s: [f64; 2],
    /// Relative humidity near the ground.
    pub humidity: f64,
    /// From a high at -1 to a deep low at 1.
    pub low: f64,
    pub cloud: f64,
    pub convection: f64,
    pub cirrus: f64,
    /// Liquid that falls from layers of cloud, mm/h as a liquid.
    pub falls_mm_h: f64,
    pub fog: f64,
}

/// Properties of a cloud that a drawing needs.
#[derive(Clone, Copy, Debug)]
pub(super) struct Body {
    pub base_m: f64,
    pub top_m: f64,
    pub water_kg_m3: f64,
    pub cell_m: f64,
}

impl Regime {
    /// Cloud from its convection and cover. `storm_top_m` is zero in fair weather.
    pub fn body(&self, humidity: f64, cloud: f64, storm: f64, storm_top_m: f64) -> Body {
        let base_m = 150. + 3125. * (1. - humidity);
        // A sheet is thin. Towers stand taller the warmer and wetter the air is.
        let tall = 350. + 900. * cloud + 5200. * self.convection.powi(2) * cloud.sqrt();
        let deep = 1100. * fade(self.falls_mm_h / 3.);
        let own = base_m + tall + deep;
        Body {
            base_m,
            top_m: own + (storm_top_m - own).max(0.) * storm,
            water_kg_m3: (0.06e-3 + 0.3e-3 * cloud + 0.7e-3 * self.convection * cloud)
                * (1. + 1.4 * storm + 0.5 * fade(self.falls_mm_h / 4.)),
            cell_m: 1500.
                + 3500. * self.convection
                + 34_000. * (1. - self.convection).powi(2) * fade((cloud - 0.3) / 0.6)
                + 9000. * storm,
        }
    }
}

impl Planet {
    /// How far into its summer a place is: 1 in the middle of it, -1 in the
    /// middle of winter. The north has its summer at time zero.
    fn summer(&self, body: Vec3, t: i64) -> f64 {
        const YEAR_S: f64 = 365.25 * 86_400.;
        let turn = (t as f64 * 1e-6 / YEAR_S * std::f64::consts::TAU).cos();
        turn * (2. * fade((body.z / 0.3 + 1.) / 2.) - 1.)
    }

    /// Pressure as a number from -1 in a high to 1 in a low. `air` drifts with
    /// the current that carries clouds and storms.
    fn low(&self, air: Vec3, t: i64) -> f64 {
        let p = air * (self.spec.radius_m / FRONT_M);
        let shift = t as f64 * 1e-6 / (FRONT_DAYS * 86_400.);
        let field = &self.weather;
        let v = noise(field, p + Vec3::new(31.7, shift, -8.3))
            + 0.45 * noise(field, p * 2.3 + Vec3::new(-shift, 5.9, 12.1));
        (2.1 * v).tanh()
    }

    /// The same air for a place and any time. Clouds are drawn with it.
    fn air(&self, body: Vec3, t: i64) -> Vec3 {
        let (c, r) = (&self.spec.climate, self.spec.radius_m);
        let s = t as f64 * 1e-6;
        rotate_x(
            rotate(body, -s * c.wind_east_m_s / r),
            s * c.wind_north_m_s / r,
        )
    }

    /// Weather of a place from its climate, at the height of the plains.
    pub(super) fn regime(&self, body: Vec3, zone: &Zone, t: i64) -> Result<Regime, String> {
        let d = &self.spec;
        let rain = d.medium().condensate.unwrap_or(Substance::WATER);
        // Kelvins count from the melting point, and shrink with it.
        let above = |k: f64| (k - rain.melt_k) / rain.scale();
        let z = body.z.abs();
        let summer = self.summer(body, t);
        let kelvin = zone.yearly_k + (zone.kelvin - zone.yearly_k) * summer;
        // Lows are deep between the trade winds and the pole, and weak elsewhere.
        let track = 0.35 + 0.65 * fade((z - 0.4) / 0.2) * (1. - 0.4 * fade((z - 0.85) / 0.1));
        let air = self.air(body, t);
        let here = self.low(air, t);
        let low = track * here;
        // The rains of the tropics follow the sun.
        let belt = fade((z - 0.05) / 0.12) * (1. - fade((z - 0.3) / 0.15));
        let moist = (zone.moist + 0.14 * summer * belt * fade(zone.moist / 0.3)).clamp(0., 1.);
        let km = d.radius_m / 60_000.;
        let patch = noise(
            &self.weather,
            air * km + Vec3::new(3.3, -21.7, 0.4 * summer),
        );
        // Lows lift the air, which wets it. Highs press it down and dry it.
        let damp = 0.22 + 0.68 * fade(moist * 0.85) + 0.05 * patch;
        let humidity = (damp + 0.2 * low * fade(moist / 0.35)).clamp(0.04, 1.);
        let warm = fade((above(kelvin) - 6.) / 22.);
        let convection =
            (warm * (0.4 + 0.6 * moist) * (1. - 0.35 * low.max(0.)) + 0.12 * patch).clamp(0., 1.);
        let drive = 0.9 * moist + 0.62 * low * fade(moist / 0.25) + 0.16 * patch;
        let cloud = fade((drive + 0.12) / 1.02);
        let falls_mm_h =
            5. * fade((drive - 0.72) / 0.6) * (1. - 0.5 * convection) * fade(moist / 0.3);
        // High ice comes ahead of a low, and at times over a desert as well.
        let veil = noise(
            &self.weather,
            air * (d.radius_m / 260_000.) + Vec3::new(-14.2, 6.6, 9.1),
        );
        let cirrus = fade((0.3 + 0.4 * low + 1.1 * veil) / 0.95);
        // The turning planet makes the air circle a low, and friction lets it
        // cross to the middle. At the equator it only crosses.
        let chart = Chart::new(body, d.radius_m)?;
        let east = self.low(self.air(chart.direction(REACH_M, 0.), t), t) - here;
        let south = self.low(self.air(chart.direction(0., REACH_M), t), t) - here;
        let k = track * LOW_M_S * FRONT_M / REACH_M * 0.18;
        let round = 0.9 * (2. * fade((body.z / 0.2 + 1.) / 2.) - 1.) * d.spin_rad_s.signum();
        let north = -south;
        let wind_m_s = [
            zone.wind_m_s[0] + k * (round * north + 0.4 * east),
            zone.wind_m_s[1] + k * (0.4 * north - round * east),
        ];
        let calm = 1. - fade((wind_m_s[0].hypot(wind_m_s[1]) - 2.5) / 6.);
        let fog = fade((humidity - 0.76 + 0.12 * patch) / 0.2)
            * calm
            * (1. - 0.75 * warm)
            * (1. - fade(falls_mm_h / 1.5));
        Ok(Regime {
            kelvin: kelvin - 3.5 * low * rain.scale(),
            wind_m_s,
            humidity,
            low,
            cloud,
            convection,
            cirrus,
            falls_mm_h,
            fog,
        })
    }

    /// Odds of each kind of storm where and when one could be born. They follow
    /// from warmth, water, wind and loose ground.
    pub(super) fn chances(&self, origin: Vec3, born: i64) -> Result<Odds, String> {
        let rain = self.spec.medium().condensate.unwrap_or(Substance::WATER);
        let zone = self.climate_at(origin)?;
        let r = self.regime(origin, &zone, born)?;
        let [sand, clay] = self.loose_at(origin)?;
        let above = (r.kelvin - rain.melt_k) / rain.scale();
        let moist = fade((zone.moist - 0.08) / 0.4);
        let lift = 0.55 + 0.45 * r.low;
        let gusty = fade((r.wind_m_s[0].hypot(r.wind_m_s[1]) - 5.) / 11.);
        let row = |kind, odds: f64, low: f64, high: f64| Chance {
            kind,
            odds,
            severity: [low, high],
        };
        let warm = fade((above - 8.) / 16.);
        // Snow and rain are one kind of storm on two sides of the melting point.
        let cold = if above < 0. { Kind::Snow } else { Kind::Rain };
        Ok([
            row(
                Kind::Thunder,
                0.24 * warm * moist * lift,
                0.25,
                0.7 + 0.3 * warm,
            ),
            row(cold, 0.42 * moist * lift, 0.1, 0.65 + 0.35 * moist),
            row(
                Kind::Dust,
                0.3 * (sand + 0.7 * clay).min(1.) * (0.4 + 0.6 * gusty) * fade((above + 5.) / 15.),
                0.1,
                0.6 + 0.4 * gusty,
            ),
            row(Kind::Gale, 0.03 + 0.16 * gusty, 0.1, 0.6 + 0.4 * gusty),
        ])
    }
}
