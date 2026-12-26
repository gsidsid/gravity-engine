use gravity_environment::column::{Column, Layer};
use gravity_environment::planet::*;
use gravity_spatial::Vec3;

fn at(lat: f64, lon: f64) -> Vec3 {
    let ((z, r), (s, c)) = (lat.to_radians().sin_cos(), lon.to_radians().sin_cos());
    Vec3::new(r * c, r * s, z)
}

/// What a globe calls a sea of sand once was a level plain in half of all
/// places, for clay had filled the land over its dunes.
#[test]
fn a_sea_of_sand_stands_in_dunes() {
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
    let (mut seas, mut flat) = (0, 0);
    for i in 0..1600 {
        // Spread evenly over the warm belts.
        let lat = (0.62 * ((f64::from(i) + 0.5) / 800. - 1.))
            .asin()
            .to_degrees();
        let lon = (f64::from(i) * 137.507_764).rem_euclid(360.) - 180.;
        let mut memo = Memo::default();
        let mut see = |lat, lon, spacing| planet.view(at(lat, lon), spacing, &mut memo).unwrap();
        if see(lat, lon, 200.).region(Some(SEA_M)) != Region::SandSea
            || see(lat, lon, 8.).region(Some(SEA_M)) != Region::SandSea
        {
            continue;
        }
        // Relief along two lines of 1.2 km, over the mean slope of each.
        let relief = [(1., 0.), (0., 1.)].map(|(north, east)| {
            let line: Vec<f64> = (0..=40)
                .map(|k| {
                    let d = (f64::from(k) / 20. - 1.) * 600. / 1e6_f64.to_radians();
                    let lon = lon + east * d / lat.to_radians().cos();
                    see(lat + north * d, lon, 8.).height_m
                })
                .collect();
            let slope = (line[40] - line[0]) / 40.;
            let off = line.iter().zip(0..).map(|(h, k)| h - slope * f64::from(k));
            let (low, high) = off.fold((f64::MAX, f64::MIN), |(a, b), h| (a.min(h), b.max(h)));
            high - low
        });
        seas += 1;
        flat += i32::from(relief[0].max(relief[1]) < 8.);
    }
    assert!(seas > 6, "only {seas} seas of sand");
    assert!(flat * 10 <= seas, "{flat} of {seas} are flat");
}
