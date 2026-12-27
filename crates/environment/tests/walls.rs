//! The ground of the globe has slopes and cliffs, but nowhere a step.
use gravity_environment::column::{Column, Layer};
use gravity_environment::planet::{Memo, Planet, terra};
use gravity_spatial::Vec3;

fn globe() -> Planet {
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
    terra(2026, air).unwrap().build().unwrap()
}

/// Walks tracks over the planet. Wherever the height changes more between two
/// samples than the slopes beside them explain, it narrows the place down to a
/// tenth of a millimetre. A slope has vanished by then, and a step has not.
#[test]
fn no_step_stands_in_the_ground() {
    const PLACES: u32 = 1800;
    const EVERY_M: f64 = 6.;
    let planet = globe();
    let radius_m = planet.definition().radius_m;
    let walk = |part: u32| {
        let mut memo = Memo::default();
        let (mut land, mut steps) = (0, Vec::new());
        for i in (part..PLACES).step_by(4) {
            let z = 1. - (2. * f64::from(i) + 1.) / f64::from(PLACES);
            let (sin, cos) = (f64::from(i) * 2.399_963).sin_cos();
            let flat = (1. - z * z).sqrt();
            let start = Vec3::new(flat * cos, flat * sin, z);
            if planet.view(start, 200., &mut memo).unwrap().height_m < 2. {
                continue;
            }
            land += 1;
            let side = start.cross(&Vec3::new(0.3, 0.5, 0.81)).normalize();
            let at = |x: f64| (start * radius_m + side * x).normalize();
            let mut height = |x: f64| planet.view(at(x), 0.5, &mut memo).unwrap().height_m;
            let row: Vec<f64> = (0..200).map(|j| height(EVERY_M * f64::from(j))).collect();
            for (j, w) in row.windows(4).enumerate() {
                if (w[2] - w[1] - 0.5 * (w[1] - w[0] + w[3] - w[2])).abs() < 0.6 {
                    continue;
                }
                let mut from = (EVERY_M * (j + 1) as f64, w[1]);
                let mut to = (EVERY_M * (j + 2) as f64, w[2]);
                while to.0 - from.0 > 1e-4 {
                    let x = 0.5 * (from.0 + to.0);
                    let mid = (x, height(x));
                    if (mid.1 - from.1).abs() > (to.1 - mid.1).abs() {
                        to = mid;
                    } else {
                        from = mid;
                    }
                }
                let step = (to.1 - from.1).abs();
                if step > 0.1 {
                    let n = at(from.0);
                    let lat = n.z.asin().to_degrees();
                    let lon = n.y.atan2(n.x).to_degrees();
                    steps.push(format!("{step:.2} m at {lat:.6},{lon:.6}"));
                }
            }
        }
        (land, steps)
    };
    let (land, steps) = std::thread::scope(|s| {
        let hands: Vec<_> = (0..4).map(|part| s.spawn(move || walk(part))).collect();
        hands.into_iter().fold((0, Vec::new()), |mut all, hand| {
            let (land, steps) = hand.join().unwrap();
            all.0 += land;
            all.1.extend(steps);
            all
        })
    });
    assert!(land > 500, "{land}");
    assert!(steps.is_empty(), "{steps:#?}");
}

/// The same at shores, where cliffs, points and bends depend on how the land
/// around lies. Walls of 5 m stood at the first two places once.
#[test]
fn no_step_stands_at_the_shore() {
    let planet = globe();
    let radius_m = planet.definition().radius_m;
    let mut memo = Memo::default();
    for [lat, lon] in [
        [24.48161, 167.27915_f64],
        [24.48227, 167.27765],
        [34.54823, -84.20233],
        [22.72089, -112.25637],
        [10.09132, -44.71369],
        [0.6014, -169.5607],
        [1.6846, -160.0432],
    ] {
        let (lat, lon): (f64, f64) = (f64::to_radians(lat), lon.to_radians());
        let up = Vec3::new(lat.cos() * lon.cos(), lat.cos() * lon.sin(), lat.sin());
        let east = up.cross(&Vec3::z()).normalize();
        let north = up.cross(&east);
        for way in 0..8 {
            let (sin, cos) = (f64::from(way) * std::f64::consts::PI / 8.).sin_cos();
            let mut height = |x: f64| {
                let at = up * radius_m + (east * cos + north * sin) * x;
                planet
                    .view(at.normalize(), 0.25, &mut memo)
                    .unwrap()
                    .height_m
            };
            let mut last = height(-75.);
            for i in 1..=1000 {
                let x = -75. + 0.15 * f64::from(i);
                let next = height(x);
                if (next - last).abs() > 0.5 {
                    let (mut from, mut to) = ((x - 0.15, last), (x, next));
                    while to.0 - from.0 > 1e-4 {
                        let x = 0.5 * (from.0 + to.0);
                        let mid = (x, height(x));
                        if (mid.1 - from.1).abs() > (to.1 - mid.1).abs() {
                            to = mid;
                        } else {
                            from = mid;
                        }
                    }
                    let step = (to.1 - from.1).abs();
                    assert!(
                        step < 0.1,
                        "{step:.2} m, way {way}, {x:.1} m from {lat},{lon}"
                    );
                }
                last = next;
            }
        }
    }
}
