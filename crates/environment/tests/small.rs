//! The small shapes of gentle land: valleys, beds, thin ledges and heaps.
use gravity_environment::{
    column::{Column, Layer},
    planet::{Memo, Planet, terra},
};
use gravity_spatial::Vec3;

fn globe(small: f64) -> Planet {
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
    let mut spec = terra(2026, air).unwrap();
    spec.globe.as_mut().unwrap().small = small;
    spec.build().unwrap()
}
/// A place some metres east and north of another.
fn beside(p: &Planet, [lat, lon]: [f64; 2], x: f64, y: f64) -> Vec3 {
    let (la, lo) = (lat.to_radians(), lon.to_radians());
    let up = Vec3::new(la.cos() * lo.cos(), la.cos() * lo.sin(), la.sin());
    let east = Vec3::new(-lo.sin(), lo.cos(), 0.);
    (up * p.definition().radius_m + east * x + up.cross(&east) * y).normalize()
}
/// Prairie, shrubs, savanna, wet tundra, thin beds in savanna and in prairie.
const PLACES: [[f64; 2]; 6] = [
    [46.6424, 145.0388],
    [10.0544, -127.3136],
    [-6.3393, 100.3416],
    [67.7313, 178.191],
    [-7.4937, 160.528],
    [-42.4865, 90.6056],
];

#[test]
fn small_valleys_do_not_depend_on_who_asked_before() {
    let p = globe(1.);
    let mut shared = Memo::default();
    for at in PLACES {
        for k in 0..8 {
            let n = beside(&p, at, f64::from(k * 377 % 1009), f64::from(k * 733 % 907));
            let one = p.view(n, 4., &mut shared).unwrap();
            let own = p.view(n, 4., &mut Memo::default()).unwrap();
            assert_eq!(one.height_m.to_bits(), own.height_m.to_bits());
        }
    }
}

#[test]
fn no_step_stands_in_gentle_land() {
    let p = globe(1.);
    let mut memo = Memo::default();
    for at in PLACES {
        let mut row = |from: f64, step: f64| -> Vec<f64> {
            (0..=400)
                .map(|i| {
                    let n = beside(&p, at, from + step * f64::from(i), 0.);
                    p.view(n, 1., &mut memo).unwrap().height_m
                })
                .collect()
        };
        for part in 0..4 {
            let from = 400. * f64::from(part);
            let steepest = |row: &[f64]| {
                row.windows(2)
                    .map(|w| (w[1] - w[0]).abs())
                    .enumerate()
                    .fold((0, 0.), |a, b| if b.1 > a.1 { b } else { a })
            };
            let (i, rise) = steepest(&row(from, 1.));
            // A slope shrinks with the distance and a step does not.
            let close = steepest(&row(from + i as f64, 0.0025)).1;
            assert!(close < 0.02 + 0.02 * rise, "{at:?} {rise} {close}");
        }
    }
}

/// How far the land departs from the mean of its surroundings, against its slope.
/// Lidar of steppe, hills, mountains and dry fans has 0.028 to 0.046 of this.
fn relief(p: &Planet, at: [f64; 2]) -> f64 {
    let mut memo = Memo::default();
    let (n, step) = (60_usize, 16.);
    let mut h = vec![0.; n * n];
    for (i, h) in h.iter_mut().enumerate() {
        let (x, y) = ((i % n) as f64, (i / n) as f64);
        *h = p
            .view(beside(p, at, x * step, y * step), 4., &mut memo)
            .unwrap()
            .height_m;
    }
    let (mut own, mut slope, mut count) = (0., 0., 0.);
    for y in 2..n - 2 {
        for x in 2..n - 2 {
            let at =
                |dx: isize, dy: isize| h[y.wrapping_add_signed(dy) * n + x.wrapping_add_signed(dx)];
            let around = 0.25 * (at(-2, 0) + at(2, 0) + at(0, -2) + at(0, 2));
            own += (at(0, 0) - around).powi(2);
            slope += ((at(2, 0) - at(-2, 0)).powi(2) + (at(0, 2) - at(0, -2)).powi(2)) / 16.;
            count += 1.;
        }
    }
    f64::sqrt(own / count) / f64::sqrt(slope / count) / step
}

#[test]
fn gentle_land_is_cut_as_finely_as_real_land() {
    let (now, smooth) = (globe(1.), globe(0.));
    for at in &PLACES[1..4] {
        let (new, old) = (relief(&now, *at), relief(&smooth, *at));
        println!("{at:?} {old:.3} {new:.3}");
        assert!(
            (0.025..0.055).contains(&new) && new > 1.5 * old,
            "{at:?} {old} {new}"
        );
    }
}

/// Water gathers in the small valleys, so their floors are moister than the
/// rises, but the land as a whole is no moister than without them. Seen from
/// afar it has the same mean, or it would change colour on the way down.
#[test]
fn small_valleys_are_moister_than_the_land_around() {
    let (with, without) = (globe(1.), globe(0.));
    let mut gain = 0.;
    for at in &PLACES[1..3] {
        let (mut a, mut b, mut c) = (Memo::default(), Memo::default(), Memo::default());
        let (mut low, mut high, mut far) = (vec![], vec![], 0.);
        for i in 0..1600 {
            let [x, y] = [i % 40, i / 40].map(|k| f64::from(k) * 31. - 620.);
            let n = beside(&with, *at, x, y);
            let old = without.view(n, 4., &mut a).unwrap();
            let new = with.view(n, 4., &mut b).unwrap();
            let more = new.moisture - old.moisture;
            // How far the valleys have cut here.
            if new.height_m - old.height_m < -1.5 {
                low.push(more);
            } else if new.height_m - old.height_m > -0.4 {
                high.push(more);
            }
            gain += more / 3200.;
            far += (with.view(n, 256., &mut c).unwrap().moisture - new.moisture) / 1600.;
        }
        let mean = |v: &[f64]| v.iter().sum::<f64>() / v.len() as f64;
        assert!(
            low.len() > 40 && high.len() > 40,
            "{} {}",
            low.len(),
            high.len()
        );
        assert!(
            mean(&low) > mean(&high) + 0.08,
            "{} {}",
            mean(&low),
            mean(&high)
        );
        assert!(far.abs() < 0.04, "{at:?} {far}");
    }
    assert!(gain.abs() < 0.025, "{gain}");
}
