use gravity_environment::column::{Column, Layer};
use gravity_environment::planet::*;
use gravity_spatial::Vec3;

fn at(lat: f64, lon: f64) -> Vec3 {
    let ((z, r), (s, c)) = (lat.to_radians().sin_cos(), lon.to_radians().sin_cos());
    Vec3::new(r * c, r * s, z)
}

/// A flood that ends where the climate does once left walls of 50 to 97 m
/// between a marsh and the sea. Between two places on either side of a jump
/// half of the way still holds it, down to the metre where it stands.
#[test]
fn a_marsh_ends_without_a_wall() {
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
    let (mut wet, mut walls) = (0, vec![]);
    let known = [
        (42.0547, -40.4101),
        (9.6405, 66.5922),
        (-8.2976, 168.4469),
        (49.2372, -166.6425),
        (52.6462, -19.6598),
        (-55.7827, -34.5195),
    ];
    let spread = (0..1200).map(|i| {
        let lat = (0.92 * ((f64::from(i) + 0.5) / 600. - 1.))
            .asin()
            .to_degrees();
        (lat, (f64::from(i) * 137.507_764).rem_euclid(360.) - 180.)
    });
    for (lat, lon) in known.into_iter().chain(spread) {
        let mut memo = Memo::default();
        let mut see = |lat| planet.view(at(lat, lon), 1., &mut memo).unwrap();
        // Six hundred metres to the north, in degrees.
        let (mut a, mut b) = (lat, lat + 600. / 1e6_f64.to_radians());
        let (mut from, mut to) = (see(a), see(b));
        wet += i32::from(from.pool_m > 0.);
        for _ in 0..9 {
            if (from.height_m - to.height_m).abs() < 6. {
                break;
            }
            let middle = 0.5 * (a + b);
            let half = see(middle);
            if (half.height_m - from.height_m).abs() > (half.height_m - to.height_m).abs() {
                (b, to) = (middle, half);
            } else {
                (a, from) = (middle, half);
            }
        }
        if (from.height_m - to.height_m).abs() >= 6. && from.pool_m.max(to.pool_m) > -0.5 {
            walls.push((lat, lon, from.height_m, to.height_m));
        }
    }
    assert!(wet > 20, "only {wet} places in the water");
    assert!(walls.is_empty(), "{walls:.4?}");
}
