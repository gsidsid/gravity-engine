//! Optional playtest conditions belong to an observation, never to the
//! planet key. The same chart, terrain, port and moving storms serve every
//! setting. Omitting the level uses the original observations unchanged.
use super::{Air, Planet, SEA_M, Vec3, Weather, World, WorldKey, rotate};
use gravity_environment::planet::{Cloud, Ground, Inclemency};
use serde::Deserialize;

#[derive(Clone, Copy, Default, Deserialize)]
#[serde(try_from = "u8")]
pub(crate) struct WeatherLevel(Option<u8>);

impl TryFrom<u8> for WeatherLevel {
    type Error = &'static str;
    fn try_from(level: u8) -> Result<Self, Self::Error> {
        if level > 100 {
            return Err("weather must be an integer from 0 to 100");
        }
        Ok(Self(Some(level)))
    }
}

fn ease(x: f64) -> f64 {
    let t = x.clamp(0., 1.);
    t * t * (3. - 2. * t)
}

impl WeatherLevel {
    pub(crate) fn check(self, world: Option<WorldKey>) -> Result<(), String> {
        if self.0.is_some() && !world.is_some_and(|w| w.globe) {
            return Err("weather selection needs a globe".into());
        }
        Ok(())
    }

    /// Explicit weather controls the background. Only actual moving storm
    /// cells can produce a storm advisory or lightning, including on replay.
    pub(super) fn activity(self) -> f64 {
        self.0.map_or(1., |n| ease((f64::from(n) - 35.) / 65.))
    }

    pub(crate) fn observe(self, world: &World, r: Vec3, at: i64) -> Result<(Air, Weather), String> {
        let (mut air, mut sky) = world.observe(r, at)?;
        let Some(level) = self.0 else {
            return Ok((air, sky));
        };
        let d = world.planet.definition();
        let h = (r.norm() - d.radius_m).max(0.);
        if air.density_kg_m3 == 0. || h >= d.climate.mixing_height_m {
            return Ok((air, sky));
        }
        let up = r.normalize();
        let epoch = (at + world.key.start_us()) as f64 * 1e-6;
        let ground = rotate(up, -epoch * d.spin_rad_s);
        let before = sky.wind_m_s;
        let column = Column::new(&world.planet, ground, level)?;
        column.apply(h, &mut sky);
        // Preserve inertial corotation. Only the east/up/south contribution
        // of the old wind changes. Flight, airframe and sensors use this air.
        let east = Vec3::z()
            .cross(&up)
            .try_normalize(1e-12)
            .unwrap_or_else(Vec3::y);
        for (i, axis) in [east, up, east.cross(&up)].into_iter().enumerate() {
            air.velocity_m_s += axis * (sky.wind_m_s[i] - before[i]);
        }
        let ratio = sky.temperature_k / air.temperature_k;
        air.temperature_k = sky.temperature_k;
        air.sound_m_s *= ratio.sqrt();
        air.density_kg_m3 /= ratio;
        Ok((air, sky))
    }

    pub(super) fn ground(
        self,
        planet: &Planet,
        body: Vec3,
        t: i64,
        sun: f64,
    ) -> Result<Ground, String> {
        let Some(level) = self.0 else {
            return planet.ground_weather(body, t, sun);
        };
        let column = Column::new(planet, body, level)?;
        planet.ground_weather_with(body, t, sun, |h, sky| column.apply(h.max(0.), sky))
    }
}

struct Column {
    level: f64,
    activity: f64,
    dry: f64,
    surface_m: f64,
    mixing_m: f64,
}

impl Column {
    fn new(planet: &Planet, body: Vec3, level: u8) -> Result<Self, String> {
        // Read the actual climate at the sample, including a port's local
        // climate. The active station and the world theme can both change
        // during a flight. Cold polar deserts and open water never lift sand.
        let zone = planet.climate_at(body)?;
        let surface_m = planet.surface(body)?.height_m.max(SEA_M);
        let dry = ease((0.38 - zone.moist) / 0.20)
            * ease((zone.kelvin - 268.) / 12.)
            * ease((surface_m - SEA_M) / 24.);
        Ok(Self {
            level: f64::from(level) / 100.,
            activity: WeatherLevel(Some(level)).activity(),
            dry,
            surface_m,
            mixing_m: planet.definition().climate.mixing_height_m,
        })
    }

    fn apply(&self, height: f64, w: &mut Weather) {
        let Self {
            level,
            activity,
            dry,
            surface_m,
            mixing_m,
        } = *self;
        let above = (height - surface_m).max(0.);
        let thin = 1. - ease(height / mixing_m);
        // Cloud cover is a column property. Restore the orbital weather
        // continuously near the top of the atmosphere's mixing layer.
        let local = 1. - ease(2. * height / mixing_m - 1.);
        let blend = |old: f64, new: f64| old + (new - old) * local;
        let cover = |cloud: f64| level * (1. + 0.75 * (1. - level) * cloud) * (1. - 0.78 * dry);
        let sky = cover(w.cloud);
        w.cloud = blend(w.cloud, sky);
        let (drops, base, top) = w.local_cloud;
        let wet = cover(drops);
        let cloud = blend(drops, wet);
        w.local_cloud.0 = cloud;
        w.layers.middle.cover = blend(
            w.layers.middle.cover,
            level * w.layers.middle.cover.max(0.8 * sky),
        );
        for share in [
            &mut w.layers.rolls,
            &mut w.layers.anvil,
            &mut w.layers.veil,
            &mut w.layers.wave,
            &mut w.cirrus,
        ] {
            *share *= blend(1., level);
        }
        w.cloud_kg_m3 = blend(
            w.cloud_kg_m3,
            sky * (0.0002 + 0.0013 * level * (0.5 + 0.5 * w.convection)),
        );
        // Keep the wind profile and its natural fronts and gusts. The
        // transport integral needs a time-independent multiplier so gusts
        // cannot move a whole preceding flight's worth of particles.
        let drive = level * (0.65 + 1.9 * level);
        let speed = w.ground_wind_m_s[0].hypot(w.ground_wind_m_s[1]);
        let gain = blend(1., drive / (1. + speed / 42.));
        for wind in w
            .wind_m_s
            .iter_mut()
            .chain(&mut w.steady_m_s)
            .chain(&mut w.ground_wind_m_s)
            .chain(&mut w.cloud_shear_m_s)
        {
            *wind *= gain;
        }
        w.turbulence_m_s *= gain;
        for distance in &mut w.transport_m {
            *distance *= blend(1., drive);
        }

        // Suppress falling water above the local cloud. Keep the natural
        // variations in its supply, with a dry lower quarter of the dial.
        let depth = (top - base).max(1.);
        let falling = ease((top - height) / depth);
        let force = ease((level - 0.25) / 0.75);
        let rate =
            force * force.sqrt() * (25. + 7. * w.precipitation) * falling * thin * (1. - dry);
        // Remove the original precipitation chill, then apply evaporative
        // cooling and partition rain and snow at the resulting temperature.
        let cool = 6. * (1. - (-rate / 12.).exp());
        w.temperature_k += thin * (8. * w.precipitation - cool);
        let frozen = ((275.15 - w.temperature_k) / 4.).clamp(0., 1.);
        w.rain_mm_h = rate * (1. - frozen);
        w.snow_mm_h = 0.25 * rate * frozen;
        w.precipitation = 1. - (-w.rain_mm_h / 12. - w.snow_mm_h / 2.).exp();
        w.dust_kg_m3 = 1.8e-5
            * force
            * force
            * dry
            * (1. - ease(rate / 2.))
            * (1. - ease(above / 3000.))
            * thin;
        w.humidity = blend(w.humidity, 0.35 * w.humidity + 0.65 * wet);
        w.fog *= blend(1., level * (1. - w.precipitation));

        // Water, extinction and visibility use the same terrestrial fall
        // speeds and coefficients as the planetary sampler.
        let inside = ease((height - base) / 200.) * ease((top - height) / 200.);
        w.water_kg_m3 = 7.2e-5 * w.rain_mm_h.powf(0.88) + 3e-4 * cloud * inside * thin;
        w.snow_kg_m3 = w.snow_mm_h / 3600.;
        let extinction = 0.365e-3 * w.rain_mm_h.powf(0.63)
            + 4e-3 * w.snow_mm_h.powf(0.9)
            + 600. * w.dust_kg_m3
            + 0.028 * w.fog.powi(2) * (-2. * above / w.fog_top_m.max(1.)).exp();
        w.visibility_m = 1. / (1. / 74000. + thin * cloud / 62000. + extinction / 3.912);
        w.severity *= activity;
        w.storm = w.storm.filter(|_| w.severity > 0.01);
        w.severity = w
            .severity
            .max(level * w.precipitation.max(w.dust_kg_m3 / 1.8e-5));
        w.inclemency = Inclemency::of(w.severity);
        w.cloud_kind = if w.cloud < 0.05 {
            Cloud::Clear
        } else if w.storm.is_some() && w.cloud_kind == Cloud::Storm {
            Cloud::Storm
        } else if w.convection < 0.35 {
            Cloud::Stratus
        } else {
            Cloud::Cumulus
        };
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::planet::{Seat, Theme, outlook};
    use serde_json::{Value, json};

    fn island() -> WorldKey {
        WorldKey {
            theme: Theme::Meadow,
            seed: 2026,
            port: false,
            town: false,
            place: Some([-800_000, 1_880_000]),
            globe: true,
            day: 0,
        }
    }

    #[test]
    fn only_a_globe_request_accepts_an_integer_weather_level() {
        for value in ["-1", "101", "256", "0.25", "null", "true", "\"50\""] {
            assert!(
                serde_json::from_str::<WeatherLevel>(value).is_err(),
                "{value}"
            );
        }
        for level in [0, 1, 50, 100] {
            let chosen: WeatherLevel = serde_json::from_value(json!(level)).unwrap();
            chosen.check(Some(island())).unwrap();
            assert!(chosen.check(None).is_err());
            assert!(
                chosen
                    .check(Some(WorldKey {
                        globe: false,
                        ..island()
                    }))
                    .is_err()
            );
        }
        let mut key = json!(island());
        key["weather"] = json!(90);
        assert!(serde_json::from_value::<WorldKey>(key).is_err());
    }

    #[test]
    fn calm_and_storm_use_the_same_physical_air_in_flight_and_skin() {
        let key = island();
        let world = key.resolve().unwrap();
        let up = world.seat.unwrap().up;
        let d = world.planet.definition();
        let r = up * (d.radius_m + 145.);
        let v = Vec3::z().cross(&r) * d.spin_rad_s;
        let position: [f64; 3] = r.into();
        let velocity: [f64; 3] = v.into();
        let flight = |level| {
            let input = json!({
                "world":key, "weather":level, "throttle":0., "dry_kg":8900., "shield_kg":0.,
                "step_s":0., "nose":[1.,0.,0.], "state":{"position_m":position,
                    "velocity_m_s":velocity, "time_s":0., "fuel_kg":3100.}
            });
            serde_json::from_str::<Value>(&crate::descent::run(&input.to_string()).unwrap())
                .unwrap()
        };
        let clear = flight(0);
        let storm = flight(100);
        assert_eq!(clear, flight(0));
        assert_eq!(storm, flight(100));
        assert_eq!(clear["ground_m"], storm["ground_m"]);
        assert!(clear["airspeed_m_s"].as_f64().unwrap() < 1e-8);
        assert!(storm["airspeed_m_s"].as_f64().unwrap() > 10.);
        assert_eq!(clear["environment"]["storm"], Value::Null);
        assert_eq!(clear["environment"]["cloud"], 0.);
        let skin = json!({
            "world":key, "weather":100, "position_m":position, "velocity_m_s":velocity,
            "time_s":0., "step_s":0.25, "attitude_xyzw":[0.,0.,0.,1.], "omega_rad_s":[0.,0.,0.],
            "patches":[{"normal":[0.,1.,0.], "area_m2":5., "radius_m":0.5,
                "rating_pa":60000., "offset_m":[0.,0.,0.]}], "inner_k":[290.], "backing_w_m2_k":10.
        });
        let measured: Value =
            serde_json::from_str(&crate::skin::run(&skin.to_string()).unwrap()).unwrap();
        let flow = &measured["flow"];
        let air = &storm["environment"];
        assert_eq!(flow["velocity_m_s"], air["relative_air_m_s"]);
        for field in ["water_kg_m3", "snow_kg_m3", "temperature_k", "humidity"] {
            assert_eq!(flow[field], air[field], "{field}");
        }
    }

    #[test]
    fn the_same_globe_has_snow_in_frost_dust_in_copper_and_rain_at_the_island() {
        let key = island();
        let world = key.resolve().unwrap();
        let d = world.planet.definition();
        // Keep the requesting chart and its theme fixed. Weather follows
        // the actual sample direction even across station boundaries.
        let at = |place, height| Seat::new(place).unwrap().up * (d.radius_m + height);
        let extreme = WeatherLevel(Some(100));
        let over = |p| extreme.observe(&world, p, 0).unwrap().1;
        let snow = over(at([-71_158_700, -144_331_400], 550.));
        let sand = over(at([25_801_200, 36_304_600], 550.));
        let sea = key.place.unwrap();
        let rain = over(at(sea, 145.));
        assert!(snow.snow_mm_h > 1. && snow.rain_mm_h == 0. && snow.dust_kg_m3 == 0.);
        assert!(sand.dust_kg_m3 > 1e-6 && sand.precipitation == 0.);
        assert!(rain.rain_mm_h > 10. && rain.snow_mm_h == 0. && rain.dust_kg_m3 == 0.);
        assert!(rain.visibility_m < 2000.);
        let high = d.climate.mixing_height_m;
        for height in [high + 1., 45_000., 200_000.] {
            let p = at(sea, height);
            assert_eq!(over(p), world.observe(p, 0).unwrap().1);
        }
        let clear = WeatherLevel(Some(0));
        let above = clear.observe(&world, at(sea, high + 0.1), 0).unwrap().1;
        let below = clear.observe(&world, at(sea, high - 0.1), 0).unwrap().1;
        assert!((above.fog - below.fog).abs() < 1e-4);
        assert!((above.cloud - below.cloud).abs() < 1e-4);
    }

    #[test]
    fn the_weather_dial_does_not_make_the_entire_anvil_rain() {
        let world = island().resolve().unwrap();
        let up = world.seat.unwrap().up;
        let r = world.planet.definition().radius_m;
        let level = WeatherLevel(Some(100));
        let sample = |h: f64| level.observe(&world, up * (r + h), 0).unwrap().1;
        let low = sample(100.);
        assert!(low.precipitation > 0.);
        for h in [low.cloud_top_m + 1., low.cloud_top_m + 500., 15_000.] {
            let w = sample(h);
            assert_eq!(w.rain_mm_h + w.snow_mm_h + w.precipitation, 0.);
            assert!((w.cloud_top_m - low.cloud_top_m).abs() < 1e-5);
            assert!(
                serde_json::to_value(w)
                    .unwrap()
                    .get("local_cloud")
                    .is_none()
            );
        }
        // A taller optical column cannot change local cooling or icing.
        let mut sky = world.observe(up * (r + 1200.), 0).unwrap().1;
        let mut taller = sky;
        taller.cloud_top_m += 4000.;
        taller.cloud_base_m += 800.;
        let storm = Column::new(&world.planet, up, 100).unwrap();
        for w in [&mut sky, &mut taller] {
            storm.apply(1200., w);
        }
        assert_eq!(sky.precipitation, taller.precipitation);
        assert_eq!(sky.temperature_k, taller.temperature_k);
        assert_eq!(sky.water_kg_m3, taller.water_kg_m3);
        assert_eq!(sky.snow_kg_m3, taller.snow_kg_m3);
    }

    #[test]
    fn outlook_replays_the_same_accumulation_and_does_not_invent_storms() {
        let key = island();
        let world = key.resolve().unwrap();
        let up = world.seat.unwrap().up;
        let position: [f64; 3] = (up * (world.planet.definition().radius_m + 145.)).into();
        let mut samples = 0;
        let measured = world
            .planet
            .ground_weather_with(up, 0, 400., |_, _| samples += 1)
            .unwrap();
        assert_eq!(samples, 32);
        assert_eq!(measured, world.planet.ground_weather(up, 0, 400.).unwrap());
        let lookup = |level: Option<u8>| {
            let mut query = json!({"world":key, "position_m":position, "time_s":0.,
                "reach_m":60000., "span_s":30., "sun_w_m2":400.});
            if let Some(value) = level {
                query["weather"] = json!(value);
            }
            serde_json::from_str::<Value>(&outlook(&query.to_string()).unwrap()).unwrap()
        };
        let natural = lookup(None);
        let wet = lookup(Some(100));
        let dry = lookup(Some(0));
        assert_eq!(wet["storms"], natural["storms"]);
        assert_eq!(wet["lightning"], natural["lightning"]);
        assert_eq!(dry["storms"], json!([]));
        assert_eq!(dry["lightning"], json!([]));
        assert_eq!(dry["ground"]["wet"], 0.);
        assert_eq!(wet["ground"]["wet"], 1.);
        assert_eq!(natural, lookup(None));
    }
}
