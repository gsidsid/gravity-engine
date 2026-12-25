use super::{Chart, Planet, fade, noise, rotate};
use crate::{Air, Atmosphere};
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

/// Additional wind in east/up/south coordinates. The column still owns
/// co-rotation, prevailing inertial wind, and the transition to vacuum.
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub struct Weather {
    pub wind_m_s: [f64; 3],
    pub cloud: f64,
    pub precipitation: f64,
    pub visibility_m: f64,
    pub temperature_k: f64,
}

fn rotate_x(v: Vec3, theta: f64) -> Vec3 {
    let (s, c) = theta.sin_cos();
    Vec3::new(c * v.x + s * v.z, v.y, c * v.z - s * v.x)
}
impl Planet {
    /// Sample air and local observations at one epoch. Positions and returned
    /// air velocities use inertial axes relative to the planet centre.
    pub fn observe(&self, p: Vec3, t: i64) -> Result<(Air, Weather), String> {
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
        let epoch = t as f64 * 1e-6;
        let height = (radial - d.radius_m).max(0.);
        let at = Chart::new(p / radial, d.radius_m)?;
        let vacuum = a.density_kg_m3 == 0.;
        if vacuum {
            return Ok((
                a,
                Weather {
                    wind_m_s: [0.; 3],
                    cloud: 0.,
                    precipitation: 0.,
                    visibility_m: 1e7,
                    temperature_k: a.temperature_k,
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
        let cloud = (c.humidity + 0.42 * front + 0.33 * cell).clamp(0., 1.);
        let precipitation = fade((cloud - 0.62) / 0.34) * (0.64 + 0.36 * cell);
        let dust = (1. - c.humidity) * fade((c.wind_east_m_s.hypot(c.wind_north_m_s) - 3.) / 20.);
        let thin = 1. - fade(height / c.mixing_height_m);
        let visible =
            1. / (1. / 74000. + thin * (precipitation / 3800. + dust / 5400. + cloud / 62000.));
        // Limit weather to the mixing layer. The time-varying gusts remain
        // deterministic during rejected solver trials and a resumed approach.
        let (drift, eddy) = (epoch * 0.0055).sin_cos();
        let q = p * 3.9 + Vec3::new(8.35 + eddy * 8., drift * 8., height * 0.00047);
        let g = c.gust_m_s;
        let polar = (1. - u.z * u.z).max(0.).sqrt();
        let gust_e = noise(field, q);
        let gust_n = noise(field, q + Vec3::new(4.93, 3.6, -8.02));
        let gust_u = noise(field, q * 1.6 + Vec3::repeat(5.1));
        let wind = [
            thin * polar * (c.wind_east_m_s + g * gust_e),
            thin * 0.14 * g * gust_u,
            -thin * polar * (c.wind_north_m_s + g * gust_n),
        ];
        a.velocity_m_s += at.east * wind[0] + at.up * wind[1] + at.south * wind[2];
        let base = a.temperature_k;
        let temp = c.equator_k + (c.pole_k - c.equator_k) * u.z * u.z
            - c.lapse_k_per_km * height * 0.001
            - 4. * precipitation
            + 2. * front;
        a.temperature_k = base + (temp.clamp(base * 0.6, base * 1.6) - base) * thin;
        a.sound_m_s *= (a.temperature_k / base).sqrt();
        a.density_kg_m3 = (a.density_kg_m3 * (base / a.temperature_k)).min(100.);
        a.until_us = t.saturating_add(250000);
        Ok((
            a,
            Weather {
                wind_m_s: wind,
                cloud,
                precipitation,
                visibility_m: visible,
                temperature_k: a.temperature_k,
            },
        ))
    }
}
impl Atmosphere for Planet {
    fn sample(&self, p: Vec3, t: i64) -> Result<Air, String> {
        self.observe(p, t).map(|a| a.0)
    }
}
