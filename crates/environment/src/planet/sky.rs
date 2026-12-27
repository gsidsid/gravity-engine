//! Weather from the climate of a place. One set of smooth rules serves every kind
//! of land and every planet with a climate map: a new biome or a new gas brings
//! numbers, not code of its own.
//!
//! The climate says what is usual at a place, the date moves it through the year,
//! and highs and lows, sized by the planet, pass over it. Clouds, rain, fog
//! and the odds of each kind of storm all follow from these three.
use super::{
    Chart, Planet, Zone, fade,
    kinds::Causes,
    noise, rotate,
    season::Season,
    storm::{Odds, Pack},
    weather::rotate_x,
};
use crate::medium::Substance;
use gravity_spatial::Vec3;

/// Size of highs and lows in radii of the planet. On an Earth it is 1,100 km.
pub(super) const FRONT: f64 = 0.1727;
/// Winds of a deep low, m/s.
const LOW_M_S: f64 = 11.;
/// One low becomes another in the time in which its wind crosses it this often.
const CROSSINGS: f64 = 2.6;
/// How far apart the pressure is compared to find that wind, in sizes of a low.
const REACH: f64 = 0.082;
/// Clouds keep their height over land that is evened out over about three times
/// this length, so that single peaks still stand in them.
const BROAD_M: f64 = 15_000.;
/// The land is read for this as a view with samples this far apart.
const LAND_M: f64 = 1000.;
/// Corners of a tetrahedron, which stand evenly around a place.
const SPREAD: [[f64; 3]; 4] = [[1., 1., 1.], [1., -1., -1.], [-1., 1., -1.], [-1., -1., 1.]];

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
    /// How deep lows get at this latitude, 0 to 1.
    pub track: f64,
    /// From cold ground at 0 to tropical warmth at 1.
    pub warm: f64,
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
        let own = self.cloud;
        let tall = 350. + 900. * own + 5200. * self.convection.powi(2) * own.sqrt();
        let deep = 1100. * fade(self.falls_mm_h / 3.);
        let own = base_m + tall + deep;
        // Groups are small where air rises, and one wide sheet where it lies still.
        let sheet = (1. - self.convection).powi(2) * fade((self.cloud - 0.3) / 0.6);
        let cell_m = 1500. + 3500. * self.convection + 34_000. * sheet;
        Body {
            base_m,
            top_m: own + (storm_top_m - own).max(0.) * storm,
            water_kg_m3: (0.06e-3 + 0.3e-3 * cloud + 0.7e-3 * self.convection * cloud)
                * (1. + 1.4 * storm + 0.5 * fade(self.falls_mm_h / 4.)),
            cell_m: cell_m + (8000. - cell_m) * storm * fade(2. * self.convection),
        }
    }
}

impl Planet {
    fn season(&self) -> Season {
        self.spec.seasons.unwrap_or_default()
    }

    /// How far into its summer a place is: 1 in the middle of it, -1 in the
    /// middle of winter. The north has its summer at time zero.
    fn summer(&self, body: Vec3, t: i64) -> f64 {
        let turn = self.season().turn(t as f64 * 1e-6);
        turn * (2. * fade((body.z / 0.3 + 1.) / 2.) - 1.)
    }

    /// Moisture that the time of the year adds to the mean of a wet place, and
    /// how far into its summer the place is, from 1 to -1.
    pub fn season_at(&self, body: Vec3, t: i64) -> [f64; 2] {
        let (summer, z) = (self.summer(body, t), body.z.abs());
        // The rains of the tropics follow the sun.
        let belt = fade((z - 0.05) / 0.12) * (1. - fade((z - 0.3) / 0.15));
        [0.14 * summer * belt, summer]
    }

    /// Pressure as a number from -1 in a high to 1 in a low. `air` drifts with
    /// the current that carries clouds and storms.
    pub(super) fn low(&self, air: Vec3, t: i64) -> f64 {
        let p = air / FRONT;
        let shift = t as f64 * 1e-6 * LOW_M_S / (CROSSINGS * FRONT * self.spec.radius_m);
        let field = &self.weather;
        let v = noise(field, p + Vec3::new(31.7, shift, -8.3))
            + 0.45 * noise(field, p * 2.3 + Vec3::new(-shift, 5.9, 12.1));
        (2.1 * v).tanh()
    }

    /// The same air for a place and any time. Clouds are drawn with it.
    pub(super) fn air(&self, body: Vec3, t: i64) -> Vec3 {
        let (c, r) = (&self.spec.climate, self.spec.radius_m);
        let s = t as f64 * 1e-6;
        rotate_x(
            rotate(body, -s * c.wind_east_m_s / r),
            s * c.wind_north_m_s / r,
        )
    }

    /// Height of the land around a place, without its peaks and valleys. It has
    /// no steps, because every point of the grid fades in and out.
    pub(super) fn broad_land_m(&self, body: Vec3) -> f64 {
        let at = body * (self.spec.radius_m / BROAD_M);
        let near = at.map(f64::round);
        let weight = |away: f64| {
            let x = away.abs();
            if x < 0.5 {
                0.75 - x * x
            } else {
                0.5 * (1.5 - x).max(0.).powi(2)
            }
        };
        let mut sum = 0.;
        for i in 0..27 {
            let point = near + Vec3::new(f64::from(i % 3), f64::from(i / 3 % 3), f64::from(i / 9))
                - Vec3::repeat(1.);
            let key = [point.x, point.y, point.z].map(|v| v as i64);
            let away = at - point;
            let land = self.broad.at(key, || {
                // One place could be a peak or the floor of a valley.
                let mean = |memo: &mut super::Memo| {
                    let near = SPREAD.map(|by| (point + Vec3::from(by) * 0.33).normalize());
                    near.map(|up| self.sample(up, LAND_M, memo).height_m.max(0.))
                };
                self.kept.lend(mean).iter().sum::<f64>() / SPREAD.len() as f64
            });
            sum += weight(away.x) * weight(away.y) * weight(away.z) * land;
        }
        sum
    }

    /// Usual warmth of a place on a day of the year, at the height of the plains.
    fn usual_k(&self, body: Vec3, zone: &Zone, t: i64) -> f64 {
        // Land and sea store half of what a nearer star would warm them by.
        let near = self.season().nearness(t as f64 * 1e-6).powf(0.25) - 1.;
        zone.yearly_k * (1. + 0.5 * near) + (zone.kelvin - zone.yearly_k) * self.summer(body, t)
    }

    /// Snow that the cold season has laid on the land around a place. It comes and
    /// goes a month of the Earth's year after the warmth, and dry land has little.
    pub(super) fn pack(&self, body: Vec3, zone: &Zone, t: i64) -> Pack {
        let d = &self.spec;
        let rain = d.medium().condensate.unwrap_or(Substance::WATER);
        let past = t.saturating_sub((self.season().year_s / 12. * 1e6) as i64);
        let lapse = d.climate.lapse_k_per_km.max(0.1) * 1e-3;
        let from_m = (self.usual_k(body, zone, past) - rain.melt_k) / lapse;
        Pack {
            depth_m: 0.45 * fade((zone.moist - 0.05) / 0.45),
            from_m,
            full_m: from_m + 5. * rain.scale() / lapse,
        }
    }

    /// Weather of a place from its climate, at the height of the plains.
    pub(super) fn regime(&self, body: Vec3, zone: &Zone, t: i64) -> Result<Regime, String> {
        let d = &self.spec;
        let rain = d.medium().condensate.unwrap_or(Substance::WATER);
        // Kelvins count from the melting point, and shrink with it.
        let above = |k: f64| (k - rain.melt_k) / rain.scale();
        let z = body.z.abs();
        let [rains, summer] = self.season_at(body, t);
        let kelvin = self.usual_k(body, zone, t);
        // Lows are deep between the trade winds and the pole, and weak elsewhere.
        let track = 0.35 + 0.65 * fade((z - 0.4) / 0.2) * (1. - 0.4 * fade((z - 0.85) / 0.1));
        let air = self.air(body, t);
        let here = self.low(air, t);
        let low = track * here;
        let moist = (zone.moist + rains * fade(zone.moist / 0.3)).clamp(0., 1.);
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
            2.2 * fade((drive - 0.76) / 0.6) * (1. - 0.5 * convection) * fade(moist / 0.3);
        // High ice comes ahead of a low, and at times over a desert as well.
        let veil = noise(
            &self.weather,
            air / (0.236 * FRONT) + Vec3::new(-14.2, 6.6, 9.1),
        );
        let cirrus = fade((0.3 + 0.4 * low + 1.1 * veil) / 0.95);
        // The turning planet makes the air circle a low, and friction lets it
        // cross to the middle. At the equator it only crosses.
        let chart = Chart::new(body, d.radius_m)?;
        let reach_m = REACH * FRONT * d.radius_m;
        let east = self.low(self.air(chart.direction(reach_m, 0.), t), t) - here;
        let south = self.low(self.air(chart.direction(0., reach_m), t), t) - here;
        let k = track * LOW_M_S / REACH * 0.18;
        let round = 0.9 * (2. * fade((body.z / 0.2 + 1.) / 2.) - 1.) * d.spin_rad_s.signum();
        let north = -south;
        let wind_m_s = [
            zone.wind_m_s[0] + k * (round * north + 0.4 * east),
            zone.wind_m_s[1] + k * (0.4 * north - round * east),
        ];
        // Still wet air cools at the ground until it gives up its water, here
        // more than there. Over warm land that hardly happens.
        let calm = 1. - fade((wind_m_s[0].hypot(wind_m_s[1]) - 4.) / 9.);
        let fog = fade((0.75 * damp + 0.25 * calm - 0.62 + 0.7 * patch) / 0.3)
            * calm
            * (1. - 0.75 * warm)
            * (1. - fade(falls_mm_h / 1.5));
        // What people decided for this place comes last.
        let own = self.places.weather_at(body);
        Ok(Regime {
            kelvin: kelvin - 3.5 * low * rain.scale(),
            wind_m_s,
            humidity,
            low,
            cloud: (cloud * own.cloud("low")).min(1.),
            convection,
            cirrus: (cirrus * own.cloud("veil")).min(1.),
            // Without cloud there is no rain, and more cloud alone brings none.
            falls_mm_h: falls_mm_h * own.cloud("low").min(1.),
            fog: (fog * own.fog).min(1.),
            track,
            warm,
        })
    }

    /// Cloud over a place that turns with the planet, how heaped it is, and high
    /// ice, each from 0 to 1. Then the snow of the season on the land there.
    /// This is the weather without its storms, which cost a thousand times more
    /// to find.
    pub fn overcast(&self, direction: Vec3, at_us: i64) -> Result<([f64; 3], Pack), String> {
        let zone = self.climate_at(direction)?;
        let r = self.regime(direction, &zone, at_us)?;
        let pack = self.pack(direction, &zone, at_us);
        Ok(([r.cloud, r.convection, r.cirrus], pack))
    }

    /// Odds of each kind of storm where and when one could be born. They follow
    /// from warmth, water, wind and loose ground, by the table of the planet.
    pub(super) fn chances(&self, origin: Vec3, born: i64) -> Result<Odds, String> {
        let rain = self.spec.medium().condensate.unwrap_or(Substance::WATER);
        let zone = self.climate_at(origin)?;
        let r = self.regime(origin, &zone, born)?;
        // Only dry land needs a look at its ground.
        let [sand, clay] = if zone.moist < 0.45 {
            self.loose_on(origin)
        } else {
            [0.; 2]
        };
        let causes: Causes = [
            (r.kelvin - rain.melt_k) / rain.scale(),
            zone.moist,
            r.low,
            r.wind_m_s[0].hypot(r.wind_m_s[1]),
            (sand + 0.7 * clay).min(1.),
        ];
        let kinds = self.spec.weather.iter().flat_map(|w| &w.kinds);
        let mut all: Vec<_> = kinds.map(|k| k.chance(&causes)).collect();
        let own = self.places.weather_at(origin);
        for c in &mut all {
            c.odds *= own.storm(c.kind.name());
        }
        // There is room for one storm at a time.
        let sum: f64 = all.iter().map(|c| c.odds).sum();
        for c in &mut all {
            c.odds /= sum.max(1.);
        }
        Ok(all.into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        column::Layer,
        planet::{Column, Definition, Kind, Weather, terra},
    };

    fn globe() -> Planet {
        sized(6_371_000.)
    }
    fn sized(radius_m: f64) -> Planet {
        let layer = |height_m, density_kg_m3| Layer {
            height_m,
            density_kg_m3,
            temperature_k: 288.,
            sound_m_s: 340.,
            wind_m_s: Vec3::zeros(),
        };
        let air = Column {
            layers: vec![layer(0., 1.22), layer(120_000., 0.)],
        };
        let earth = terra(2026, air).unwrap();
        let spec = Definition { radius_m, ..earth };
        spec.build().unwrap()
    }
    fn place(lat: f64, lon: f64) -> Vec3 {
        let ((s, c), (y, x)) = (lat.to_radians().sin_cos(), lon.to_radians().sin_cos());
        Vec3::new(c * x, c * y, s)
    }
    /// Weather above a place that turns with the planet.
    fn over(p: &Planet, up: Vec3, height: f64, t: i64) -> Weather {
        let turned = rotate(up, t as f64 * 1e-6 * p.spec.spin_rad_s);
        p.observe(turned * (p.spec.radius_m + height), t).unwrap().1
    }
    const DAY: i64 = 86_400_000_000;

    #[test]
    fn the_climate_makes_the_weather_of_a_place() {
        let p = globe();
        let mean = |up: Vec3, of: fn(&Regime) -> f64| {
            let zone = p.climate_at(up).unwrap();
            let all = (0..60).map(|k| of(&p.regime(up, &zone, k * 6 * DAY).unwrap()));
            all.sum::<f64>() / 60.
        };
        let (sand_sea, meadow) = (place(-23.188, 52.9814), place(42.2281, -139.4487));
        assert!(mean(sand_sea, |r| r.cloud) < 0.25 && mean(meadow, |r| r.cloud) > 0.4);
        assert!(mean(sand_sea, |r| r.falls_mm_h) < 0.01 && mean(sand_sea, |r| r.fog) < 0.02);
        assert!(mean(sand_sea, |r| r.convection) > mean(meadow, |r| r.convection));
        let kinds = |up: Vec3, kind: Kind| {
            (0..40)
                .map(|k| p.chances(up, k * 9 * DAY).unwrap())
                .map(|all| {
                    all.iter()
                        .filter(|c| c.kind == kind)
                        .map(|c| c.odds)
                        .sum::<f64>()
                })
                .sum::<f64>()
                / 40.
        };
        assert!(kinds(sand_sea, Kind::Dust) > 0.05 && kinds(meadow, Kind::Dust) < 1e-6);
        assert!(kinds(meadow, Kind::Rain) > 3. * kinds(sand_sea, Kind::Rain));
        let cold = (0..200)
            .map(|i| place(70., f64::from(i)))
            .find(|&up| p.climate_at(up).unwrap().moist > 0.3)
            .unwrap();
        assert!(kinds(cold, Kind::Snow) > 0.03 && kinds(sand_sea, Kind::Snow) == 0.);
        for i in 0..400 {
            let z = 1. - (2. * f64::from(i) + 1.) / 400.;
            let (s, c) = (f64::from(i) * 2.399963).sin_cos();
            let r = (1. - z * z).sqrt();
            let odds = p
                .chances(Vec3::new(r * c, r * s, z), i64::from(i) * DAY)
                .unwrap();
            assert!(odds.iter().map(|c| c.odds).sum::<f64>() < 0.95);
            assert!(
                odds.iter()
                    .all(|c| c.odds >= 0. && c.severity[0] <= c.severity[1])
            );
        }
    }

    #[test]
    fn highs_and_lows_grow_with_the_planet() {
        for radius_m in [6_371_000., 1_000_000., 700_000.] {
            let p = sized(radius_m);
            // Count how often the pressure turns along a circle.
            let at = |k: i32| p.low(place(50., 0.05 * f64::from(k)), 0);
            let turns = (0..7200).filter(|&k| at(k) * at(k + 1) < 0.).count();
            assert!((8..40).contains(&turns), "{radius_m} {turns}");
            // Their winds are as strong on any of them.
            let windy = (0..200).map(|k| {
                let up = place(50., 1.8 * f64::from(k));
                let zone = p.climate_at(up).unwrap();
                let [e, n] = p.regime(up, &zone, 0).unwrap().wind_m_s;
                (e - zone.wind_m_s[0]).hypot(n - zone.wind_m_s[1])
            });
            let mean = windy.sum::<f64>() / 200.;
            assert!((3. ..8.).contains(&mean), "{radius_m} {mean}");
        }
    }

    #[test]
    fn a_shower_comes_nearer_and_does_not_switch_the_sky() {
        let p = globe();
        const MINUTE: i64 = 60_000_000;
        let mut showers = 0;
        for lon in [-139.4487, -20., 60.] {
            let up = place(42.2281, lon);
            let all: Vec<_> = (0..1440)
                .map(|k| over(&p, up, 3000., k * 5 * MINUTE))
                .collect();
            for w in all.windows(3) {
                let near = |x: f64, y: f64, most: f64, name: &str| {
                    assert!((x - y).abs() < most, "{name}: {x} {y}");
                };
                near(w[0].cloud, w[2].cloud, 0.5, "cover");
                // Real towers climb at 5 m/s, and those of warm summers get high.
                near(w[0].cloud_top_m, w[2].cloud_top_m, 3000., "top");
                near(w[0].cloud_cell_m, w[2].cloud_cell_m, 9000., "cell");
            }
            showers += all
                .windows(2)
                .filter(|w| w[0].rain_mm_h < 1. && w[1].rain_mm_h >= 1.)
                .count();
            assert!(all.iter().all(|w| w.rain_mm_h < 1. || w.cloud > 0.3));
        }
        assert!(showers > 3, "{showers}");
    }

    #[test]
    fn a_new_kind_of_storm_is_one_row_of_data() {
        let row = r#"{ "name": "ember", "blows": "along", "wind_m_s": 40, "gusts_m_s": 5,
            "dust_kg_m3": 1e-3, "cloud": 0.6, "top": 0.4, "odds": 0.9,
            "needs": [{ "of": "loose", "from": 0.2, "to": 0.6 }], "severity": [0.8, 1] }"#;
        let mut d = globe().definition().clone();
        let kinds = &mut d.weather.as_mut().unwrap().kinds;
        kinds.push(serde_json::from_str(row).unwrap());
        // It comes back from a stored planet, which a planet without it leaves out.
        let text = serde_json::to_string(&d).unwrap();
        let p = serde_json::from_str::<Definition>(&text)
            .unwrap()
            .build()
            .unwrap();
        assert!(
            serde_json::to_string(globe().definition())
                .unwrap()
                .contains("\"kinds\":null")
        );
        let ember = Kind::new("ember").unwrap();
        let days = |up: Vec3| {
            let height = p.surface(up).unwrap().height_m + 12.;
            (0..300)
                .map(|k| over(&p, up, height, k * DAY / 4))
                .collect::<Vec<_>>()
        };
        let sand_sea = days(place(-23.188, 52.9814));
        assert!(
            sand_sea
                .iter()
                .any(|w| w.storm == Some(ember) && w.dust_kg_m3 > 1e-4)
        );
        let meadow = days(place(42.2281, -139.4487));
        assert!(meadow.iter().all(|w| w.storm != Some(ember)));
    }

    #[test]
    fn clouds_keep_their_height_over_high_land() {
        let p = globe();
        let r = p.definition().radius_m;
        let spots = (0..240).map(|i| {
            let z = 1. - (f64::from(i) + 0.5) / 120.;
            let (s, c) = (f64::from(i) * 2.399_963).sin_cos();
            let flat = (1. - z * z).sqrt();
            Vec3::new(c * flat, s * flat, z)
        });
        let mut high = 0;
        for up in spots {
            let land = p.broad_land_m(up);
            // It says what the ground around is like on average.
            let chart = Chart::new(up, r).unwrap();
            let around = (0..40).map(|k| {
                let (s, c) = (f64::from(k) * 2.4).sin_cos();
                let m = 22_000. * (f64::from(k) / 40.).sqrt();
                let up = chart.direction(c * m, s * m);
                p.kept
                    .lend(|memo| p.sample(up, LAND_M, memo))
                    .height_m
                    .max(0.)
            });
            let mean = around.sum::<f64>() / 40.;
            assert!((land - mean).abs() < 200. + 0.35 * mean, "{land} {mean}");
            // No step along a flight, and no steep slope either.
            let next = p.broad_land_m(chart.direction(100., 0.));
            assert!((next - land).abs() < 20., "{land} {next}");
            if mean > 600. {
                high += 1;
                let w = over(&p, up, land + 20., 0);
                assert!(w.cloud_base_m > land + 100. && w.cloud_top_m > w.cloud_base_m);
                assert!(w.layers.middle.base_m > w.cloud_base_m);
            }
        }
        assert!(high > 2, "{high}");
    }

    #[test]
    fn several_clouds_stand_over_each_other() {
        let p = globe();
        let look = |up: Vec3, k: i64| over(&p, up, 3000., k * DAY / 8);
        // Ahead of a low the veil comes first and the low cloud last.
        let cold = place(-52.186, 39.852);
        let all: Vec<_> = (0..1000).map(|k| look(cold, k)).collect();
        let after = |lag: usize| {
            let pairs = (0..980).map(|i| all[i].layers.veil * all[i + lag].cloud);
            pairs.sum::<f64>()
        };
        assert!(after(5) > 1.05 * after(0) && after(5) > 1.1 * after(14));
        // Skies differ, and some hold three layers at the same time.
        let count = |of: fn(&Weather) -> bool| all.iter().filter(|w| of(w)).count();
        assert!(count(|w| w.cloud > 0.4 && w.layers.middle.cover > 0.4 && w.cirrus > 0.4) > 50);
        assert!(count(|w| w.cloud < 0.2 && w.layers.middle.cover < 0.2) > 5);
        let heaps = |w: &Weather| w.layers.middle.cover > 0.4 && w.layers.middle.convection > 0.7;
        let sheet = |w: &Weather| w.layers.middle.cover > 0.4 && w.layers.middle.convection < 0.2;
        assert!(all.iter().any(heaps) && all.iter().any(sheet));
        // A desert has streets of small clouds and no grey sheets of rain.
        let pan = place(25.8649, -104.7515);
        let mean = |up: Vec3, of: fn(&Weather) -> f64| {
            (0..200).map(|k| of(&look(up, 5 * k))).sum::<f64>() / 200.
        };
        assert!(mean(pan, |w| w.layers.rolls) > 0.2);
        assert!(mean(pan, |w| w.layers.veil) < 0.5 * mean(cold, |w| w.layers.veil));
        // Lenses stand behind mountains only.
        let waves: Vec<_> = (0..2000)
            .map(|i| {
                let z = 1. - (2. * f64::from(i) + 1.) / 2000.;
                let (s, c) = (f64::from(i) * 2.399963).sin_cos();
                let r = (1. - z * z).sqrt();
                let up = Vec3::new(r * c, r * s, z);
                let zone = p.climate_at(up).unwrap();
                let regime = p.regime(up, &zone, 5 * DAY).unwrap();
                p.layers(up, &zone, &regime, 0., 5 * DAY).unwrap().wave
            })
            .collect();
        let many = |least: f64| waves.iter().filter(|w| **w > least).count();
        assert!((20..300).contains(&many(0.5)), "{}", many(0.5));
        assert!(many(0.05) < 1000, "{}", many(0.05));
    }

    #[test]
    fn bare_land_is_windier_than_forest_and_the_poles_have_wind() {
        let p = sized(1_000_000.);
        let (mut bare, mut grown, mut polar) = (vec![], vec![], vec![]);
        for i in 0..1800 {
            let z = 1. - (2. * f64::from(i) + 1.) / 1800.;
            let (s, c) = (f64::from(i) * 2.399963).sin_cos();
            let r = (1. - z * z).sqrt();
            let up = Vec3::new(r * c, r * s, z);
            let ground = p.surface(up).unwrap().height_m;
            if !(40. ..=1500.).contains(&ground) {
                continue;
            }
            let w = over(&p, up, ground + 10., 3 * DAY);
            let [east, south] = w.ground_wind_m_s;
            // Bursts under a storm come on top, along the ground.
            if w.storm.is_some() {
                continue;
            }
            // It is the wind that someone standing there would measure.
            assert!((east - w.steady_m_s[0]).abs() < 0.6 && (south - w.steady_m_s[2]).abs() < 0.6);
            let zone = p.climate_at(up).unwrap();
            // Against the wind high above, lows and all, only the ground counts.
            let [e, n] = p.regime(up, &zone, 3 * DAY).unwrap().wind_m_s;
            let speed = east.hypot(south) / e.hypot(n).max(3.);
            if zone.moist < 0.15 {
                bare.push(speed);
            } else if zone.moist > 0.6 && zone.kelvin > 288. {
                grown.push(speed);
            }
            if z.abs() > 0.9 {
                polar.push(east.hypot(south));
            }
        }
        let mean = |v: &[f64]| v.iter().sum::<f64>() / v.len() as f64;
        assert!(bare.len() > 5 && grown.len() > 5 && polar.len() > 5);
        assert!(
            mean(&bare) > 1.15 * mean(&grown),
            "{} of {}, {} of {}",
            mean(&bare),
            bare.len(),
            mean(&grown),
            grown.len()
        );
        assert!(mean(&polar) > 3., "{}", mean(&polar));
    }

    #[test]
    fn a_dust_storm_blows_along_the_wind_of_the_desert() {
        let p = globe();
        let sand_sea = place(-23.188, 52.9814);
        let height = p.surface(sand_sea).unwrap().height_m + 12.;
        let speed = |w: &Weather| w.steady_m_s[0].hypot(w.steady_m_s[2]);
        let all: Vec<_> = (0..3200)
            .map(|k| over(&p, sand_sea, height, k * 78_900_000_000))
            .collect();
        let calm = all.iter().filter(|w| w.storm.is_none());
        let most = calm.map(speed).fold(0., f64::max);
        let mut storms = 0;
        for w in &all {
            if w.storm == Some(Kind::Dust) && w.severity > 0.3 {
                assert!(speed(w) > most, "{} {most}", speed(w));
                storms += 1;
            }
        }
        assert!(storms >= 5, "{storms}");
    }

    #[test]
    fn winter_brings_the_snow_line_down() {
        let p = globe();
        let (mut fell, mut wet) = (0, 0);
        for lon in (0..360).step_by(10) {
            let up = place(50., f64::from(lon));
            let zone = p.climate_at(up).unwrap();
            let [summer, winter] = [4, 30].map(|day| p.pack(up, &zone, day * DAY));
            assert_eq!(summer.depth_m, winter.depth_m);
            assert!(winter.from_m < summer.from_m - 1000.);
            fell += i32::from(winter.at(0.) > 0.);
            wet += i32::from(summer.at(0.) == 0.);
            assert!(winter.at(6000.) >= winter.at(3000.) && winter.at(1e5) == winter.depth_m);
        }
        assert!(fell > 9 && wet > 27, "{fell} {wet}");
        let ground = |day: i64| p.ground_weather(place(50., 20.), day * DAY, 300.).unwrap();
        assert!(ground(30).snow_m >= ground(30).pack.at(0.));
        // The line lies far above the land of the tropics.
        let up = place(5., 20.);
        assert!(p.pack(up, &p.climate_at(up).unwrap(), 0).from_m > 2500.);
    }

    #[test]
    fn the_lean_and_the_orbit_make_the_seasons() {
        let made = |tilt_deg: f64, eccentricity: f64| {
            let mut spec = globe().definition().clone();
            let season = spec.seasons.as_mut().unwrap();
            (season.tilt_deg, season.eccentricity) = (tilt_deg, eccentricity);
            spec.build().unwrap()
        };
        let half = (0.5 * globe().definition().seasons.unwrap().year_s * 1e6) as i64;
        let swing = |p: &Planet, latitude: f64| {
            let up = place(latitude, 20.);
            let zone = p.climate_at(up).unwrap();
            let of = |t: i64| {
                let r = p.regime(up, &zone, t).unwrap();
                r.kelvin + 3.5 * r.low
            };
            of(0) - of(half)
        };
        let earth = made(23.44, Season::EARTH.eccentricity);
        assert_eq!(swing(&earth, 55.), swing(&globe(), 55.));
        assert!(swing(&earth, 55.) > 15. && swing(&earth, -55.) < -15.);
        // Without a lean the year is even, and a strong one makes it harsh.
        assert!(swing(&made(0., 0.), 55.).abs() < 0.01);
        assert!(swing(&made(50., 0.), 55.) > 1.6 * swing(&earth, 55.));
        // On a long orbit both sides are warm together, near the star.
        let long = made(0., 0.4);
        assert!(swing(&long, 55.) < -15. && swing(&long, -55.) < -15.);
    }

    #[test]
    fn summer_changes_sides_after_half_a_year() {
        let p = globe();
        let year_us = p.definition().seasons.unwrap().year_s * 1e6;
        let kelvin = |lat: f64, part: f64| {
            let up = place(lat, 30.);
            let zone = p.climate_at(up).unwrap();
            p.regime(up, &zone, (part * year_us) as i64).unwrap().kelvin
        };
        assert!(kelvin(55., 0.) > kelvin(55., 0.5) + 12.);
        assert!(kelvin(-55., 0.) < kelvin(-55., 0.5) - 12.);
        assert!((kelvin(1., 0.) - kelvin(1., 0.5)).abs() < 6.);
    }

    #[test]
    fn weather_has_no_step_from_one_climate_to_the_next() {
        for radius_m in [6_371_000., 1_000_000.] {
            let p = sized(radius_m);
            let step = (500. / radius_m).to_degrees();
            // From the pole over every belt to the other pole, 500 m at a time in
            // stretches, at a height that is above all land.
            for stretch in 0..18 {
                let lat = |i: i32| 85. - 10. * f64::from(stretch) - step * f64::from(i);
                let all: Vec<_> = (0..60)
                    .map(|i| over(&p, place(lat(i), 70.), 4500., 7 * DAY))
                    .collect();
                for (i, w) in all.windows(2).enumerate() {
                    let (a, b) = (&w[0], &w[1]);
                    let near = |x: f64, y: f64, most: f64, name: &str| {
                        assert!((x - y).abs() < most, "{name} {stretch} {i}: {x} {y}");
                    };
                    near(a.cloud, b.cloud, 0.12, "cloud");
                    near(a.cloud_base_m, b.cloud_base_m, 90., "base");
                    near(a.cloud_top_m, b.cloud_top_m, 700., "top");
                    near(a.cloud_kg_m3 * 1e3, b.cloud_kg_m3 * 1e3, 0.2, "water");
                    near(a.convection, b.convection, 0.03, "convection");
                    near(a.cirrus, b.cirrus, 0.05, "cirrus");
                    near(a.temperature_k, b.temperature_k, 1.5, "warmth");
                    near(a.fog, b.fog, 0.1, "fog");
                    let (a, b) = (&a.layers, &b.layers);
                    near(a.rolls, b.rolls, 0.1, "rolls");
                    near(a.anvil, b.anvil, 0.15, "anvil");
                    near(a.veil, b.veil, 0.05, "veil");
                    near(a.wave, b.wave, 0.1, "wave");
                    let (a, b) = (&a.middle, &b.middle);
                    near(a.cover, b.cover, 0.05, "middle");
                    near(a.convection, b.convection, 0.05, "heaps");
                    near(a.base_m, b.base_m, 20., "middle base");
                    near(a.top_m, b.top_m, 40., "middle top");
                }
            }
        }
        let p = globe();
        // The date turns smoothly as well, and the same instant is the same.
        let up = place(48., 10.);
        let now = over(&p, up, 4500., 100 * DAY);
        let then = over(&p, up, 4500., 100 * DAY + 1_000_000);
        assert!((now.cloud - then.cloud).abs() < 0.01);
        assert_eq!(now, over(&globe(), up, 4500., 100 * DAY));
    }
}
