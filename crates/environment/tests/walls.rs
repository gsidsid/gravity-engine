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

#[test]
fn a_parent_tile_and_its_children_can_visit_the_coast_in_either_order() {
    let (first, second) = (globe(), globe());
    let (mut a, mut b) = (Memo::default(), Memo::default());
    for (lat, lon) in [
        (34.54823_f64, -84.20233_f64),
        (22.72089, -112.25637),
        (10.09132, -44.71369),
        (0.6014, -169.5607),
    ] {
        let (s, c) = lat.to_radians().sin_cos();
        let (y, x) = lon.to_radians().sin_cos();
        let up = Vec3::new(c * x, c * y, s);
        let east = up.cross(&Vec3::z()).normalize();
        for i in -8..=8 {
            let offset = east * (32. * f64::from(i));
            let at = (up * first.definition().radius_m + offset).normalize();
            let levels = [
                24_544., 1953., 976., 512., 256., 128., 64., 32., 16., 8., 0.25,
            ];
            let descent = levels.map(|step| first.view(at, step, &mut a).unwrap());
            for (step, expected) in levels.into_iter().zip(descent).rev() {
                assert_eq!(second.view(at, step, &mut b).unwrap(), expected);
                assert_eq!(
                    first.view_height(at, step, &mut a).unwrap(),
                    expected.height_m
                );
            }
        }
    }
}

/// A centre and a coverage sample of the 256-wide chart. Both lie above
/// deep water. At this scale ice raises them just short of the tide line.
/// An unguarded broad section exposed dry land and moved the apparent bed
/// by over 800 metres even though the survey moved by less than a metre.
#[test]
fn orbital_ice_keeps_the_submerged_plain_and_does_not_rewrite_a_survey() {
    use std::f64::consts::{FRAC_PI_2, PI, TAU};

    let (first, second) = (globe(), globe());
    let (mut a, mut b) = (Memo::default(), Memo::default());
    let step = TAU / 256.;
    let spacing = step * first.definition().radius_m;
    for (x, y) in [(245., 46.), (157.375, 42.375)] {
        let (z, r) = ((y + 0.5) * step - FRAC_PI_2).sin_cos();
        let (s, c) = ((x + 0.5) * step - PI).sin_cos();
        let n = Vec3::new(r * c, r * s, z);
        let orbital = first.view(n, spacing, &mut a).unwrap();
        let plan = second.planning_height(n, spacing, &mut b).unwrap();
        assert!(first.plain_m(n) < -800. && (11.0..12.0).contains(&plan));
        assert_eq!(orbital.height_m.to_bits(), plan.to_bits());
        assert_eq!(second.view(n, spacing, &mut b).unwrap(), orbital);
        assert_eq!(first.planning_height(n, spacing, &mut a).unwrap(), plan);
    }
}

/// At both chart vertices the raw sea floor is deep, but the climate brings
/// it close to the tide. Filtering the bed alone created a dry island.
#[test]
fn a_raised_seabed_stays_below_the_tide_on_the_flight_chart() {
    let planet = globe();
    let mut memo = Memo::default();
    for ([lat, lon], stride, x, z, height) in [
        ([-36_068_400, -170_201_800], 64, 53, -33, 11.535623),
        ([17_182_500, 94_060_600], 16, 23, 40, 11.449449),
    ] {
        let [(s, c), (y, x0)] = [lat, lon].map(|i| (f64::from(i) * 1e-6).to_radians().sin_cos());
        let up = Vec3::new(c * x0, c * y, s).normalize();
        let chart = planet.lattice(up, 8., 8192).unwrap();
        let (i, j) = (x * stride, z * stride);
        let p = chart.vertex(&mut memo, i, j, stride as u32).unwrap();
        assert!((p.height_m - height).abs() < 0.001, "{lat} {lon}: {p:?}");
        assert_eq!(
            chart.vertex_height(&mut memo, i, j, stride as u32).unwrap(),
            p.height_m
        );
    }
}

/// The flight mesh may filter a far cliff. Its observation must never set the
/// elevation chosen for permanent provincial streets, in either query order.
#[test]
fn a_permanent_grade_keeps_the_full_shore_section() {
    let (first, second) = (globe(), globe());
    let (mut a, mut b) = (Memo::default(), Memo::default());
    let (s, c) = 34.54823_f64.to_radians().sin_cos();
    let (y, x) = (-84.20233_f64).to_radians().sin_cos();
    let chart = first.lattice(Vec3::new(c * x, c * y, s), 8., 8192).unwrap();
    let step = 512. * 0.43;
    for (i, j, expected) in [(3, 4, 0.), (5, 3, 55.555250)] {
        let n = chart
            .direction(f64::from(i) * 512., f64::from(j) * 512.)
            .unwrap();
        let flight = first.view_height(n, step, &mut a).unwrap();
        let works = first.planning_height(n, step, &mut a).unwrap();
        assert_eq!(second.planning_height(n, step, &mut b).unwrap(), works);
        assert_eq!(second.view_height(n, step, &mut b).unwrap(), flight);
        assert!((works - expected).abs() < 0.001);
    }
}

/// A server and a browser come to a shore by different ways and must stand on the
/// same ground, to the last bit.
#[test]
fn a_shore_is_the_same_whoever_looked_first() {
    const PLACES: u32 = 20_000;
    let radius_m = globe().definition().radius_m;
    let differ = |part: u32| {
        let (first, second) = (globe(), globe());
        let (mut a, mut b) = (Memo::default(), Memo::default());
        let (mut shores, mut other) = (0, Vec::new());
        for i in (part..PLACES).step_by(4) {
            let z = 0.6 - 1.2 * (f64::from(i) + 0.5) / f64::from(PLACES);
            let (sin, cos) = (f64::from(i) * 2.399_963).sin_cos();
            let flat = (1. - z * z).sqrt();
            let up = Vec3::new(flat * cos, flat * sin, z);
            let own = first.view(up, 1., &mut a).unwrap().height_m;
            if !(8. ..20.).contains(&own) {
                continue;
            }
            shores += 1;
            let side = up.cross(&Vec3::z()).normalize() * 50.;
            for t in [side, -side] {
                let at = (up * radius_m + t).normalize();
                second.view(at, 1., &mut b).unwrap();
            }
            let again = second.view(up, 1., &mut b).unwrap().height_m;
            if own.to_bits() != again.to_bits() {
                other.push((i, own - again));
            }
        }
        (shores, other)
    };
    let (shores, other) = std::thread::scope(|s| {
        let hands: Vec<_> = (0..4).map(|part| s.spawn(move || differ(part))).collect();
        hands.into_iter().fold((0, Vec::new()), |mut all, hand| {
            let (shores, other) = hand.join().unwrap();
            all.0 += shores;
            all.1.extend(other);
            all
        })
    });
    println!("{shores} shores");
    assert!(shores > 300, "{shores}");
    assert!(other.is_empty(), "{} of {shores}: {other:?}", other.len());
}
