use super::{Chart, FINE_M, Kind, Layers, Planet, Zone, dust, fade, noise, rotate, sky::Regime};
use crate::{Air, Atmosphere, medium::Substance};
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};

/// SI parameters of a continuous, advected local weather field. This is a
/// deterministic source of forcing for a flight model, not a fluid solver.
#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Climate {
    pub seed: u32,
    pub equator_k: f64,
    pub pole_k: f64,
    pub lapse_k_per_km: f64,
    pub humidity: f64,
    pub wind_east_m_s: f64,
    pub wind_north_m_s: f64,
    pub gust_m_s: f64,
    pub cell_m: f64,
    pub mixing_height_m: f64,
}
impl Climate {
    pub(super) fn validate(&self) -> Result<(), String> {
        if !(1. ..=10000.).contains(&self.equator_k)
            || !(1. ..=10000.).contains(&self.pole_k)
            || !(0. ..=50.).contains(&self.lapse_k_per_km)
            || !(0. ..=1.).contains(&self.humidity)
            || !(0. ..=500.).contains(&self.gust_m_s)
            || !(100. ..=1e7).contains(&self.cell_m)
            || !(1. ..=1e6).contains(&self.mixing_height_m)
            || !(0. ..=1000.).contains(&self.wind_east_m_s.hypot(self.wind_north_m_s))
        {
            return Err("invalid climate or wind budget".into());
        }
        Ok(())
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Cloud {
    Clear,
    Cumulus,
    Stratus,
    Storm,
}

/// Severity in words, for a display or a rule such as closing a port.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Inclemency {
    Calm,
    Light,
    Moderate,
    Severe,
    Extreme,
}

impl Inclemency {
    pub fn of(severity: f64) -> Self {
        match severity {
            s if s < 0.05 => Self::Calm,
            s if s < 0.25 => Self::Light,
            s if s < 0.5 => Self::Moderate,
            s if s < 0.8 => Self::Severe,
            _ => Self::Extreme,
        }
    }
}

/// Additional wind in east/up/south coordinates. The column still owns
/// co-rotation, prevailing inertial wind, and the transition to vacuum.
/// Every value is a function of place and time alone.
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub struct Weather {
    /// Wind with its gusts.
    pub wind_m_s: [f64; 3],
    /// The same wind without gusts, for drawings that add gusts of their own.
    pub steady_m_s: [f64; 3],
    /// The same ten metres above the ground, wherever it is asked, east and south.
    pub ground_wind_m_s: [f64; 2],
    /// Apparent cover of the entire column.
    pub cloud: f64,
    /// Effective cover, base and top in metres for liquid water at
    /// the observation height. Used by local weather adjustments.
    #[serde(skip)]
    pub local_cloud: (f64, f64, f64),
    /// Strength of rain and snow together, 0 to 1, for display.
    pub precipitation: f64,
    pub visibility_m: f64,
    pub temperature_k: f64,
    pub rain_mm_h: f64,
    /// As liquid. Fresh snow is about ten times as deep.
    pub snow_mm_h: f64,
    pub dust_kg_m3: f64,
    /// Rain and cloud drops in the air here. They wet or ice a ship.
    pub water_kg_m3: f64,
    pub snow_kg_m3: f64,
    /// Root mean square speed of the gusts that shake a ship. They are already
    /// part of the wind.
    pub turbulence_m_s: f64,
    /// Inclemency from 0 (fair) to 1 (extreme).
    pub severity: f64,
    pub inclemency: Inclemency,
    /// The strongest storm at this point.
    pub storm: Option<Kind>,
    pub humidity: f64,
    pub cloud_kind: Cloud,
    /// Heights above the reference sphere.
    pub cloud_base_m: f64,
    pub cloud_top_m: f64,
    /// Water in the cloud: thin haze has 0.03 g, a thunderhead 2.5 g.
    pub cloud_kg_m3: f64,
    /// Size of the groups in which clouds stand, or of a sheet.
    pub cloud_cell_m: f64,
    /// From a flat sheet at 0 to towers at 1.
    pub convection: f64,
    /// Wind at the top of the clouds minus that at their base, east and south.
    pub cloud_shear_m_s: [f64; 2],
    /// High thin ice cloud, 0 to 1. It is not part of `cloud`.
    pub cirrus: f64,
    #[serde(flatten)]
    pub layers: Layers,
    /// How thick the fog on low ground is, 0 to 1, and how deep it lies.
    pub fog: f64,
    pub fog_top_m: f64,
    /// Distance that the prevailing wind has blown since time zero, east, up
    /// and south. Gusts and storm wind are left out, so it can be sought.
    pub transport_m: [f64; 3],
}

/// Depth of the layer that the ground slows, and the length of its roughness.
const LAYER_M: f64 = 400.;
const ROUGH_M: f64 = 0.5;
/// The same for snow, sand and water.
const BARE_M: f64 = 0.004;

pub(super) fn rotate_x(v: Vec3, theta: f64) -> Vec3 {
    let (s, c) = theta.sin_cos();
    Vec3::new(c * v.x + s * v.z, v.y, c * v.z - s * v.x)
}
impl Planet {
    /// Sample air and local observations at one epoch. Positions and returned
    /// air velocities use inertial axes relative to the planet centre.
    pub fn observe(&self, p: Vec3, t: i64) -> Result<(Air, Weather), String> {
        self.observe_over(p, t, None)
    }

    /// The same where the height of the ground is known already.
    pub(super) fn observe_over(
        &self,
        p: Vec3,
        t: i64,
        ground_m: Option<f64>,
    ) -> Result<(Air, Weather), String> {
        let d = &self.spec;
        let radial = p.norm();
        if !(d.radius_m * 0.5..=1e14).contains(&radial) {
            return Err("weather position outside radial domain".into());
        }
        let column = d
            .air
            .bind(d.radius_m, Vec3::z() * d.spin_rad_s, i64::MIN, i64::MAX)?;
        let mut a = column.sample(p, t)?;
        let c = d.climate;
        let medium = d.medium();
        // A dry planet keeps the wind of its storms. The figures of water below
        // then have no effect.
        let dry = medium.condensate.is_none();
        let rain = medium.condensate.unwrap_or(Substance::WATER);
        let epoch = t as f64 * 1e-6;
        let height = (radial - d.radius_m).max(0.);
        let at = Chart::new(p / radial, d.radius_m)?;
        let vacuum = a.density_kg_m3 == 0.;
        if vacuum {
            return Ok((
                a,
                Weather {
                    wind_m_s: [0.; 3],
                    steady_m_s: [0.; 3],
                    ground_wind_m_s: [0.; 2],
                    cloud: 0.,
                    local_cloud: (0., 0., 0.),
                    precipitation: 0.,
                    visibility_m: 1e7,
                    temperature_k: a.temperature_k,
                    rain_mm_h: 0.,
                    snow_mm_h: 0.,
                    dust_kg_m3: 0.,
                    water_kg_m3: 0.,
                    snow_kg_m3: 0.,
                    turbulence_m_s: 0.,
                    severity: 0.,
                    inclemency: Inclemency::Calm,
                    storm: None,
                    humidity: 0.,
                    cloud_kind: Cloud::Clear,
                    cloud_base_m: 0.,
                    cloud_top_m: 0.,
                    cloud_kg_m3: 0.,
                    cloud_cell_m: 0.,
                    convection: 0.,
                    cloud_shear_m_s: [0.; 2],
                    cirrus: 0.,
                    layers: Layers::default(),
                    fog: 0.,
                    fog_top_m: 0.,
                    transport_m: [0.; 3],
                },
            ));
        }
        // Eastward advection is a longitude rotation, avoiding the date-line
        // seam. Northward motion warps the noise domain continuously at poles.
        let u = rotate(
            at.up,
            -epoch * (d.spin_rad_s + c.wind_east_m_s / d.radius_m),
        );
        let v = rotate_x(u, epoch * c.wind_north_m_s / d.radius_m);
        let p = v * (d.radius_m / c.cell_m);
        let field = &self.weather;
        let front = noise(field, p * 0.32 + Vec3::new(-3.2, 1.6, 3.7));
        let cell = noise(field, p + Vec3::new(4., -0.43, 7.697));
        // Fronts and rain change the temperature by less on a colder world.
        let front_k = 2. * front * rain.scale();
        // On a globe the wind and the rain are those of the place. The fronts
        // still drift with one wind, or they would tear.
        let here = rotate(at.up, -epoch * d.spin_rad_s);
        let zone = match d.globe {
            Some(_) => self.climate_at(here)?,
            None => Zone {
                kelvin: c.equator_k + (c.pole_k - c.equator_k) * u.z * u.z,
                yearly_k: 0.,
                moist: c.humidity,
                wind_m_s: [c.wind_east_m_s, c.wind_north_m_s],
            },
        };
        let regime = match d.globe {
            Some(_) => Some(self.regime(here, &zone, t)?),
            None => None,
        };
        let front_k = if regime.is_some() { 0. } else { front_k };
        let zone = regime.map_or(zone, |r| Zone {
            kelvin: r.kelvin,
            wind_m_s: r.wind_m_s,
            moist: r.humidity,
            ..zone
        });
        let calm_k = zone.kelvin - c.lapse_k_per_km * height * 0.001 + front_k;
        let freezing = 1. - fade((calm_k - 271. * rain.scale()) / (4. * rain.scale()));
        // Below the triple point nothing is liquid. Above the boiling point no
        // vapour condenses, so there is no cloud either. A world without a
        // medium of its own keeps the simpler rules it was made with.
        let own = d.medium.is_some();
        let pressure = medium.gas.pressure_pa(a.density_kg_m3, a.sound_m_s);
        let least = rain.triple_pa / Substance::WATER.triple_pa;
        let liquid = fade((pressure - 611. * least) / (300. * least));
        let condenses = if own {
            fade((rain.boiling_k(pressure) - calm_k) / (10. * rain.scale()))
        } else {
            1.
        };
        let mut cloud = if dry {
            0.
        } else {
            (zone.moist + 0.42 * front + 0.33 * cell).clamp(0., 1.) * condenses
        };
        if let Some(r) = regime.filter(|_| !dry) {
            // Small gaps and heaps in the cover of the region.
            cloud = (r.cloud + 0.22 * cell * fade(4. * r.cloud) * fade(4. * (1. - r.cloud)))
                .clamp(0., 1.)
                * condenses;
        }
        let mut precipitation = fade((cloud - 0.62) / 0.34) * (0.64 + 0.36 * cell);
        let dust = (1. - zone.moist) * fade((zone.wind_m_s[0].hypot(zone.wind_m_s[1]) - 3.) / 20.);
        let thin = 1. - fade(height / c.mixing_height_m);
        let mut rain_mm_h = 12. * precipitation * thin * (1. - freezing);
        let mut snow_mm_h = 4. * precipitation * thin * freezing;
        if own {
            rain_mm_h *= liquid;
            precipitation *= freezing + (1. - freezing) * liquid;
        }
        // Limit weather to the mixing layer. The time-varying gusts remain
        // deterministic during rejected solver trials and a resumed approach.
        let (drift, eddy) = (epoch * 0.0055).sin_cos();
        let q = p * 3.9 + Vec3::new(8.35 + eddy * 8., drift * 8., height * 0.00047);
        let g = c.gust_m_s;
        // East and north mean nothing at the very pole.
        let polar = (1. - u.z * u.z).max(0.).sqrt();
        let polar = d.globe.map_or(polar, |_| fade(polar / 0.06));
        let gust_e = noise(field, q);
        let gust_n = noise(field, q + Vec3::new(4.93, 3.6, -8.02));
        let gust_u = noise(field, q * 1.6 + Vec3::repeat(5.1));
        let mut wind = [
            thin * polar * (zone.wind_m_s[0] + g * gust_e),
            thin * 0.14 * g * gust_u,
            -thin * polar * (zone.wind_m_s[1] + g * gust_n),
        ];
        let mut humidity = if dry {
            0.
        } else {
            let own = if regime.is_some() { 0.05 } else { 0.2 };
            (zone.moist + own * front).clamp(0., 1.) * condenses
        };
        let (mut dust_kg_m3, mut turbulence_m_s, mut severity) = (0., 0., 0.);
        let ambient_humidity = humidity;
        let mut bank = None;
        let (mut tower, mut shroud) = (0., 0.);
        let (mut storm, mut storm_top) = (None, 0.);
        let (mut fog, mut fog_top_m, mut mist) = (0., 0., 0.);
        a.until_us = t.saturating_add(250000);
        let mut steady = wind;
        let mut ground_wind_m_s = [wind[0], wind[2]];
        if let Some(systems) = &d.weather {
            let body = rotate(at.up, -epoch * d.spin_rad_s);
            // Friction slows the wind within 400 m of the actual ground.
            let ground_m = (height < d.relief_m + LAYER_M).then(|| {
                ground_m.unwrap_or_else(|| {
                    self.kept
                        .lend(|memo| self.sample(body, FINE_M, memo))
                        .height_m
                })
            });
            let above = ground_m.map_or(height, |m| (radial - d.radius_m - m).max(0.));
            // Forest brakes it far more than snow, sand or water.
            let rough_m = match d.globe {
                Some(_) => {
                    let warm = fade((zone.kelvin - rain.melt_k) / (12. * rain.scale()));
                    let land = ground_m.map_or(1., |m| fade(m / 30.));
                    let grown = fade((zone.moist - 0.12) / 0.45) * warm * land;
                    BARE_M * (ROUGH_M / BARE_M).powf(grown)
                }
                None => ROUGH_M,
            };
            let holds = |m: f64| ((m / rough_m).ln_1p() / (LAYER_M / rough_m).ln_1p()).min(1.);
            let slow = holds(above);
            let lift = fade(above / 150.);
            let along = d.globe.map(|_| {
                let speed = wind[0].hypot(wind[2]);
                [wind[0], wind[2]].map(|v| v / speed.max(1.))
            });
            let chart = Chart::new(body, d.radius_m)?;
            let mut m = self.storm_mix(chart, above, height, along, t);
            if dry {
                (m.showers_mm_h, m.snow_mm_h, m.local.cover) = (0., 0., 0.);
            }
            for v in [&mut m.showers_mm_h, &mut m.snow_mm_h, &mut m.local.cover] {
                *v *= condenses;
            }
            turbulence_m_s = m.turbulence.hypot(0.35 * g) * thin;
            let shake = if turbulence_m_s > 0. {
                self.eddies(v, height, t, systems.turbulence_m)
            } else {
                [0.; 3]
            };
            let fair = [wind[0], wind[2]];
            for (i, w) in wind.iter_mut().enumerate() {
                let hold = if i == 1 { lift } else { slow };
                steady[i] = (*w + m.wind[i]) * hold + m.burst[i];
                *w = (*w + m.wind[i] + turbulence_m_s * shake[i]) * hold + m.burst[i];
            }
            // The wind at ten metres sets sand in motion, wherever it is asked.
            ground_wind_m_s = [fair[0] + m.wind[0], fair[1] + m.wind[2]].map(|v| v * holds(10.));
            let blows = ground_wind_m_s[0].hypot(ground_wind_m_s[1]);
            // Warm air holds more water.
            let supply = (0.065 * rain.steepness() * (calm_k - 288. * rain.scale()))
                .exp()
                .min(1.5);
            // Layers of cloud rain steadily between and around the storms.
            let steady_mm_h = regime
                .filter(|_| !dry)
                .map_or(0., |r| r.falls_mm_h * (0.75 + 0.5 * cell) * condenses);
            let showers = (m.showers_mm_h + thin * steady_mm_h) * supply;
            rain_mm_h = (showers + m.snow_mm_h) * (1. - freezing) * liquid;
            // Cold cloud drops far less water than warm cloud.
            snow_mm_h = (0.2 * showers + m.snow_mm_h) * freezing;
            // Thin air cannot lift dust.
            // Rain washes the air clean and binds the ground.
            let mut hangs = 0.;
            if d.globe.is_some() && above < 8. * dust::depth_m(c.mixing_height_m) {
                let [sand, clay] = self.loose_at(here)?;
                hangs = dust::fair_kg_m3(sand, clay, 0., blows)
                    * dust::left(above, c.mixing_height_m)
                    * self.places.weather_at(here).dust
                    * (1. - fade((rain_mm_h + snow_mm_h) / 2.));
            }
            dust_kg_m3 = (m.dust_kg_m3 + hangs) * fade(a.density_kg_m3 / medium.dust_air_kg_m3);
            precipitation = 1. - (-rain_mm_h / 12. - snow_mm_h / 2.).exp();
            humidity = 1. - (1. - humidity) * (1. - 0.9 * precipitation);
            if d.globe.is_some() && !dry {
                // The storm's footprint, ambient humidity and column of
                // water above the land are independent of aircraft height.
                // Evaporative cooling and moisture below are local samples.
                bank = Some((
                    cloud.max(m.column.cover * condenses),
                    m.column.strength,
                    m.column.top_m(),
                ));
            }
            cloud = cloud.max(m.local.cover);
            severity = m.severity;
            tower = m.tower;
            storm = m.kind.filter(|_| severity > 0.01);
            (shroud, storm_top) = (
                m.local.strength,
                d.globe.map_or(m.cloud_top_m, |_| m.local.top_m()),
            );
            // Fog fills the lowest air and thins out upward.
            if let Some(r) = regime.filter(|_| !dry) {
                fog = r.fog * condenses * (1. - severity).powi(2) * (1. - fade(rain_mm_h / 2.));
                fog_top_m = 35. + 110. * fog;
            }
            mist = 0.028 * fog * fog * (-2. * above / fog_top_m.max(1.)).exp();
            a.until_us = t.saturating_add(50000);
        }
        let towers = regime.map_or_else(
            || fade((zone.kelvin - 278. * rain.scale()) / (24. * rain.scale())),
            |r| r.convection,
        );
        let mut layers = match regime.filter(|_| !dry) {
            Some(r) => self.layers(here, &zone, &r, tower, t)?.thinned(condenses),
            None => Layers::default(),
        };
        let force = match d.globe {
            Some(_) => shroud,
            None => fade(2.5 * severity * f64::from(u8::from(storm_top > 0.))),
        };
        let regime = regime.unwrap_or(Regime {
            kelvin: zone.kelvin,
            wind_m_s: zone.wind_m_s,
            humidity,
            low: 0.,
            cloud,
            convection: towers,
            cirrus: fade(0.45 + 0.9 * front),
            falls_mm_h: 0.,
            fog: 0.,
            track: 0.,
            warm: 0.,
        });
        let body = regime.body(humidity, cloud, force, storm_top);
        // Every layer of cloud rises with the land under it.
        let land_m = d.globe.map_or(0., |_| self.broad_land_m(here));
        layers.middle.base_m += land_m;
        layers.middle.top_m += land_m;
        let cloud_base_m = land_m + body.base_m;
        let (cover, column) = match bank {
            Some((cover, strength, top)) => {
                (cover, regime.body(ambient_humidity, cover, strength, top))
            }
            None => (cloud, body),
        };
        let cloud_kind = if cover < 0.05 {
            Cloud::Clear
        } else if storm.is_some_and(|k| d.weather.as_ref().is_some_and(|w| w.flashes(k))) {
            Cloud::Storm
        } else if d.globe.map_or(humidity > 0.7, |_| regime.convection < 0.35) {
            Cloud::Stratus
        } else {
            Cloud::Cumulus
        };
        let cloud_top_m = if d.globe.is_some() {
            land_m + body.top_m
        } else {
            storm_top.max(cloud_base_m + 400. + 2600. * cloud)
        };
        let top = if d.globe.is_some() {
            land_m + column.top_m
        } else {
            cloud_top_m
        };
        // Overlapping cells may contribute different shares of moisture
        // at altitude. Even then their water must end inside the column.
        let cloud_top_m = cloud_top_m.min(top);
        // Cloud cover describes the column, while the flux striking a hull
        // belongs at the observer. The mixing layer can extend kilometres
        // above the last rain-bearing cloud. Taper the flux inside its crest.
        let crest = ((cloud_top_m - cloud_base_m) * 0.4).clamp(1., 600.);
        let falling = fade((cloud_top_m - height) / crest);
        rain_mm_h *= falling;
        snow_mm_h *= falling;
        let (visible, chill) = if d.weather.is_some() {
            if falling < 1. {
                precipitation = 1. - (-rain_mm_h / 12. - snow_mm_h / 2.).exp();
            }
            // Extinction per metre over 3.912 gives the inverse of visibility.
            // What falls slowly stays in the air for longer and hides more.
            let blur = 0.365e-3 * rain_mm_h.powf(0.63) * (6. / medium.rain_m_s)
                + 4e-3 * snow_mm_h.powf(0.9) / medium.snow_m_s
                + 600. * dust_kg_m3;
            let inverse = 1. / 74000. + thin * cloud / 62000. + (blur + mist) / 3.912;
            (1. / inverse, 8. * precipitation)
        } else {
            precipitation *= falling;
            let inverse =
                1. / 74000. + thin * (precipitation / 3800. + dust / 5400. + cloud / 62000.);
            (1. / inverse, 4. * precipitation)
        };
        // Drops in rain (Marshall and Palmer) and in cloud, and falling snow.
        let inside = fade((height - cloud_base_m) / 200.) * fade((cloud_top_m - height) / 200.);
        let heavy = rain.liquid_kg_m3 / Substance::WATER.liquid_kg_m3;
        let water_kg_m3 = 7.2e-5 * rain_mm_h.powf(0.88) * heavy * (6. / medium.rain_m_s)
            + 3e-4 * cloud * inside * thin;
        let snow_kg_m3 = snow_mm_h / 3600. * heavy / medium.snow_m_s;
        // An invented liquid that falls very slowly must not outweigh the air.
        let [water_kg_m3, snow_kg_m3] = [water_kg_m3, snow_kg_m3].map(|v| v.min(1.));
        a.velocity_m_s += at.east * wind[0] + at.up * wind[1] + at.south * wind[2];
        let base = a.temperature_k;
        let temp = zone.kelvin - c.lapse_k_per_km * height * 0.001 - chill * rain.scale() + front_k;
        a.temperature_k = base + (temp.clamp(base * 0.6, base * 1.6) - base) * thin;
        a.sound_m_s *= (a.temperature_k / base).sqrt();
        a.density_kg_m3 = (a.density_kg_m3 * (base / a.temperature_k)).min(100.);
        Ok((
            a,
            Weather {
                wind_m_s: wind,
                steady_m_s: steady,
                ground_wind_m_s,
                cloud: cover,
                local_cloud: (cloud, cloud_base_m, cloud_top_m),
                precipitation,
                visibility_m: visible,
                temperature_k: a.temperature_k,
                rain_mm_h,
                snow_mm_h,
                dust_kg_m3,
                water_kg_m3,
                snow_kg_m3,
                turbulence_m_s,
                severity,
                inclemency: Inclemency::of(severity),
                storm,
                humidity,
                cloud_kind,
                cloud_base_m: land_m + column.base_m,
                cloud_top_m: top,
                cloud_kg_m3: column.water_kg_m3 * heavy,
                cloud_cell_m: column.cell_m,
                convection: towers,
                // Clouds ride the current aloft, over the wind near the ground.
                cloud_shear_m_s: [
                    (c.wind_east_m_s - zone.wind_m_s[0]) * polar,
                    -(c.wind_north_m_s - zone.wind_m_s[1]) * polar,
                ],
                cirrus: regime.cirrus * if dry { 0. } else { condenses },
                layers,
                fog,
                fog_top_m,
                transport_m: [
                    polar * c.wind_east_m_s * epoch,
                    0.,
                    -polar * c.wind_north_m_s * epoch,
                ],
            },
        ))
    }
}
impl Atmosphere for Planet {
    fn sample(&self, p: Vec3, t: i64) -> Result<Air, String> {
        self.observe(p, t).map(|a| a.0)
    }
}
