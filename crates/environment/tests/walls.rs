//! The ground of the globe has slopes and cliffs, but nowhere a step.
use gravity_environment::column::{Column, Layer};
use gravity_environment::planet::{Memo, terra};
use gravity_spatial::Vec3;

/// Walks tracks over the planet. Wherever the height changes more between two
/// samples than the slopes beside them explain, it narrows the place down to a
/// tenth of a millimetre. A slope has vanished by then, and a step has not.
#[test]
fn no_step_stands_in_the_ground() {
    const PLACES: u32 = 1800;
    const EVERY_M: f64 = 6.;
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
