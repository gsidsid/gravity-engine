//! Loose rock: same place, same stone, at a bounded cost.
#[path = "../src/planet/bedrock.rs"]
#[allow(dead_code)]
mod bedrock;
#[path = "../src/planet/rubble.rs"]
#[allow(dead_code)]
mod rubble;
use bedrock::*;
use rubble::*;

struct Hill;
impl Lie for Hill {
    fn height(&self, x: f64, z: f64) -> f64 {
        0.5 * x + 1.3 * noise(5, [x / 9., 0., z / 9.])
    }
    fn ground(&self, x: f64, z: f64) -> Ground {
        let h = |a: f64, b: f64| self.height(x + a, z + b);
        Ground {
            height: h(0., 0.),
            normal: unit([h(-0.5, 0.) - h(0.5, 0.), 1., h(0., -0.5) - h(0., 0.5)]),
            crest: 0.,
            face: 0.5,
            loose: 1.,
        }
    }
}
fn field() -> Rubble {
    let rock = |bed_m, crack_m, dissolves| Rock {
        bed_m,
        crack_m,
        hard: 1.,
        grain_m: 0.03,
        dissolves,
    };
    Rubble::new(
        77,
        &[rock(7., 9., 0.1), rock(0.4, 0.7, 0.), rock(1.2, 2., 0.6)],
        14.,
    )
}
/// Points on and just above the ground, spread over `wide` metres.
fn points(n: i64, wide: f64) -> Vec<P> {
    (0..n)
        .map(|i| {
            let (x, z) = ((draw(1, i) - 0.5) * wide, (draw(2, i) - 0.5) * wide);
            [x, Hill.height(x, z) + 1.5 * draw(3, i) * draw(4, i), z]
        })
        .collect()
}

#[test]
fn any_order_gives_the_same_bits() {
    let (f, again, all) = (field(), field(), points(3000, 60.));
    let mut nest = Nest::default();
    let one: Vec<_> = all
        .iter()
        .map(|&p| f.near(&mut nest, &Hill, p, 0.003))
        .collect();
    let mut other = Nest::default();
    // Fill the nest with a far place, so that cells lose their slots.
    for p in points(2000, 9000.) {
        again.near(&mut other, &Hill, p, 0.003);
    }
    for (p, a) in all.iter().zip(&one).rev() {
        let b = again.near(&mut other, &Hill, *p, 0.003);
        assert_eq!(
            (a.distance.to_bits(), a.kind, a.key, a.rock),
            (b.distance.to_bits(), b.kind, b.key, b.rock)
        );
    }
    for (p, a) in all.iter().zip(&one).step_by(300) {
        assert_eq!(
            a.distance.to_bits(),
            f.near(&mut Nest::default(), &Hill, *p, 0.003)
                .distance
                .to_bits()
        );
    }
}

#[test]
fn cost_has_a_ceiling() {
    let f = field();
    for p in points(60, 2000.) {
        let mut nest = Nest::default();
        f.near(&mut nest, &Hill, p, 0.0005);
        assert!(nest.cells <= 4 * CLASSES as u64 && nest.full <= DETAIL as u64);
        assert!(
            nest.built <= 36 * CLASSES as u64,
            "{} cells built from cold",
            nest.built
        );
    }
}

#[test]
fn far_away_and_deep_below_stay_finite() {
    let (f, mut nest) = (field(), Nest::default());
    for y in [-1e6, -40., 0., 40., 1e6] {
        for x in [0., -3e6, 7e6] {
            let d = f
                .near(&mut nest, &Hill, [x, Hill.height(x, 1.) + y, 1.], 0.01)
                .distance;
            assert!(
                d.is_finite() && (y.abs() < 1. || d.signum() == y.signum()),
                "{x} {y} {d}"
            );
        }
    }
}

#[test]
fn small_stones_shrink_away_and_never_pop() {
    let (f, mut nest) = (field(), Nest::default());
    for p in points(400, 40.) {
        let mut fine = 0.01;
        let mut last = f.near(&mut nest, &Hill, p, fine).distance;
        while fine < 0.3 {
            let next = fine * 1.01;
            let d = f.near(&mut nest, &Hill, p, next).distance;
            // Only what is close is a surface. Farther out it is a step length.
            if d.abs() < fine && last.abs() < fine {
                assert!((d - last).abs() < 0.6 * fine, "{p:?} {fine} {last} {d}")
            }
            last = d;
            fine = next;
        }
    }
}

#[test]
fn many_are_small_and_few_are_large() {
    let (f, mut nest) = (field(), Nest::default());
    let mut seen = std::collections::BTreeMap::new();
    for i in -12..12 {
        for j in -12..12 {
            for s in f.stones(&mut nest, &Hill, i as f64 * 2.5, j as f64 * 2.5) {
                seen.insert(s.key, s.half * 2.);
            }
        }
    }
    let count = |a: f64| seen.values().filter(|&&w| w >= a).count();
    let (a, b, c) = (count(0.2), count(0.6), count(1.8));
    assert!(a > 4 * b && b > 3 * c && c > 3, "{a} {b} {c}");
    // Sizes run on without steps between the classes.
    let mut w: Vec<f64> = seen
        .values()
        .copied()
        .filter(|w| *w > 0.2 && *w < 1.5)
        .collect();
    w.sort_by(f64::total_cmp);
    assert!(
        w.windows(2).all(|p| p[1] / p[0] < 1.12),
        "a gap in the sizes"
    );
}
