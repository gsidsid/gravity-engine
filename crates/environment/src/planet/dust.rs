//! Fine dust that hangs over dry ground in fair weather. Storms add their own.
use super::{Planet, Surface, fade};
use gravity_spatial::Vec3;
use std::{collections::HashMap, sync::Mutex};

/// Dust from a place spreads over the land around it, so the air knows the
/// ground only in steps of this many metres.
const REGION_M: f64 = 5000.;
/// The ground of a region is read as a view with samples this far apart.
const COARSE_M: f64 = 600.;
/// Regions to keep. A flight crosses a new one every few seconds at most.
const MOST: usize = 4096;

/// Wind ten metres up that sets loose sand in motion, m/s.
const STARTS_M_S: f64 = 6.5;
/// The most that wind without a storm keeps in the air.
const MOST_KG_M3: f64 = 1.2e-5;

/// Dust in the air near the ground, kg/m3 in air as dense as Earth's.
///
/// `sand` is the share of loose sand and `clay` that of dried clay, both 0 to 1.
/// Clay holds the finest grains, but it lies under a crust until sand strikes it.
/// `moist` is the water in the ground, 0 to 1, which binds the grains.
pub fn fair_kg_m3(sand: f64, clay: f64, moist: f64, wind_m_s: f64) -> f64 {
    let [sand, clay] = [sand, clay].map(|v| v.clamp(0., 1.));
    let dry = 1. - fade((moist - 0.08) / 0.3);
    let fine = (0.5 * sand + clay).min(1.);
    // What earlier winds lifted takes days to settle, so calm air is not clear.
    let stands = 1.2e-7 * fine;
    // Grains that hop over the ground grow with the cube of the wind (Kawamura
    // 1951, White 1979) and beat the fine dust loose.
    let start = STARTS_M_S * (1. + 0.35 * clay * (1. - sand));
    let hops = if wind_m_s > start {
        let r = wind_m_s / start;
        r.powi(3) * (1. - 1. / (r * r)) * (1. + 1. / r)
    } else {
        0.
    };
    (dry * (stands + 3e-7 * fine * hops)).min(MOST_KG_M3)
}

/// Share of the dust near the ground that is left at a height above it. Eddies
/// carry it through a part of the layer that the ground mixes.
pub fn left(above_m: f64, mixing_height_m: f64) -> f64 {
    (-above_m.max(0.) / depth_m(mixing_height_m)).exp()
}
pub fn depth_m(mixing_height_m: f64) -> f64 {
    (0.2 * mixing_height_m).clamp(150., 1200.)
}

/// Shares of loose sand and dried clay by region. They depend only on the
/// place, so keeping them never changes a result.
#[derive(Default)]
pub(super) struct Loose(Mutex<HashMap<[i64; 3], [f64; 2]>>);

/// A copy starts without any.
impl Clone for Loose {
    fn clone(&self) -> Self {
        Self::default()
    }
}

/// Loose sand and dried clay on a piece of ground, both without its water.
fn of(ground: &Surface) -> [f64; 2] {
    let dry = 1. - fade((ground.moisture - 0.08) / 0.3);
    // Wind has long since blown the sand out from between the stones of other
    // deserts, and a little silt is left.
    let stony = 0.3 * (ground.cover.desert - ground.soil.sand - ground.soil.pan).max(0.);
    [
        dry * (ground.soil.sand + stony).min(1.),
        dry * ground.soil.pan,
    ]
}

impl Planet {
    /// Shares of loose sand and dried clay in the land around a place.
    pub(super) fn loose_at(&self, direction: Vec3) -> Result<[f64; 2], String> {
        let p = direction * (self.spec.radius_m / REGION_M);
        let low = [p.x, p.y, p.z].map(f64::floor);
        let part = [p.x - low[0], p.y - low[1], p.z - low[2]].map(fade);
        let mut out = [0.; 2];
        for corner in 0..8 {
            let far = [corner & 1, corner >> 1 & 1, corner >> 2].map(|v| v == 1);
            let share: f64 = (0..3)
                .map(|i| if far[i] { part[i] } else { 1. - part[i] })
                .product();
            if share == 0. {
                continue;
            }
            let key: [i64; 3] = std::array::from_fn(|i| low[i] as i64 + i64::from(far[i]));
            let kept = self.loose.0.lock().ok().and_then(|m| m.get(&key).copied());
            let ground = match kept {
                Some(v) => v,
                None => {
                    let up = Vec3::new(key[0] as f64, key[1] as f64, key[2] as f64).normalize();
                    let v = of(&self.kept.lend(|memo| self.sample(up, COARSE_M, memo)));
                    if let Ok(mut all) = self.loose.0.lock() {
                        if all.len() >= MOST {
                            all.clear();
                        }
                        all.insert(key, v);
                    }
                    v
                }
            };
            for (o, v) in out.iter_mut().zip(ground) {
                *o += share * v;
            }
        }
        Ok(out)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        column::Layer,
        planet::{Column, terra},
    };

    #[test]
    fn dust_follows_wind_and_loose_dry_ground() {
        // Sight in km from the extinction that `observe` uses for dust.
        let sight =
            |sand, clay, moist, wind| 3.912e-3 / (600. * fair_kg_m3(sand, clay, moist, wind));
        assert!((40. ..100.).contains(&sight(0.9, 0.1, 0.03, 3.)));
        assert!((5. ..14.).contains(&sight(0.9, 0.1, 0.03, 10.)));
        assert!((1. ..4.).contains(&sight(0.9, 0.1, 0.03, 16.)));
        // Meadows, wet sand and bare rock give none.
        assert_eq!(fair_kg_m3(0., 0., 0.5, 25.), 0.);
        assert_eq!(fair_kg_m3(1., 0., 0.6, 25.), 0.);
        assert_eq!(fair_kg_m3(0., 0., 0., 25.), 0.);
        let mut last = 0.;
        for step in 0..=400 {
            let now = fair_kg_m3(0.8, 0.2, 0.05, step as f64 * 0.1);
            assert!(now >= last && now - last < 3e-7, "{step}: {last} {now}");
            last = now;
        }
        assert!(last <= MOST_KG_M3);
    }

    #[test]
    fn dust_thins_with_height() {
        assert_eq!(left(0., 5000.), 1.);
        assert!((left(1000., 5000.) - (-1f64).exp()).abs() < 1e-12);
        assert!(left(-20., 5000.) <= 1.);
    }

    #[test]
    fn dust_follows_the_land_of_a_globe() {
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
        let planet = terra(2026, air).unwrap().build().unwrap();
        let at = |lat: f64, lon: f64| {
            let ((s, c), (y, x)) = (lat.to_radians().sin_cos(), lon.to_radians().sin_cos());
            Vec3::new(c * x, c * y, s)
        };
        let sand_sea = planet.loose_at(at(-23.188, 52.9814)).unwrap();
        let clay_pan = planet.loose_at(at(25.8649, -104.7515)).unwrap();
        let stony = planet.loose_at(at(26.2901, -124.8136)).unwrap();
        println!("{sand_sea:?} {clay_pan:?} {stony:?}");
        let hangs = |[sand, clay]: [f64; 2]| fair_kg_m3(sand, clay, 0., 12.);
        let meadow = planet.loose_at(at(42.2281, -139.4487)).unwrap();
        assert!(sand_sea[0] > 0.5 && clay_pan[1] > 0.1);
        assert!(hangs(sand_sea) > hangs(stony) && hangs(stony) > 1e-7);
        assert_eq!(hangs(meadow), 0.);
        // No step on the way into the desert, and the same again from memory.
        let way = |i: i32| planet.loose_at(at(-23.188, 52.9814 + 5e-4 * f64::from(i)));
        let first: Vec<_> = (0..800).map(|i| way(i).unwrap()).collect();
        for (i, pair) in first.windows(2).enumerate() {
            assert!((pair[1][0] - pair[0][0]).abs() < 0.03, "{i}: {pair:?}");
        }
        assert_eq!(way(77).unwrap(), first[77]);
        assert_eq!(
            planet
                .clone()
                .loose_at(at(-23.188, 52.9814 + 5e-4 * 77.))
                .unwrap(),
            first[77]
        );
    }
}
