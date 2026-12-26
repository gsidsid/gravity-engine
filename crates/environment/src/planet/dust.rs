//! Fine dust that hangs over dry ground in fair weather. Storms add their own.
use super::fade;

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

#[cfg(test)]
mod tests {
    use super::*;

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
}
