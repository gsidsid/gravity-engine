//! Shadow geometry on lines where the contacts have closed forms.
use gravity_dynamics::eclipse::{Crossing, Phase, Search, Shadow};
use gravity_dynamics::perturbations::Fixed;
use gravity_spatial::Vec3;

const SUN_R: f64 = 6.957e8;
const R: f64 = 6.378e6;
const AU: f64 = 1.496e11;
const SPEED: f64 = 7_500.;
const EARTH: Fixed = Fixed(Vec3::new(0., 0., 0.));
const SUN: Fixed = Fixed(Vec3::new(-AU, 0., 0.));

fn search() -> Search {
    Search {
        speed_m_s: SPEED * 1.000001,
        resolution_s: 1.,
        samples: 100_000,
    }
}
/// Straight up past the shadow, `behind` the body and `aside` from the axis.
fn pass(behind: f64, aside: f64) -> impl Fn(f64) -> Vec3 {
    move |t: f64| Vec3::new(behind, SPEED * t, aside)
}
fn phases(c: &[Crossing]) -> Vec<Phase> {
    let mut all: Vec<_> = c.first().map(|c| c.from).into_iter().collect();
    all.extend(c.iter().map(|c| c.to));
    for w in c.windows(2) {
        assert!(w[0].t_s < w[1].t_s && w[0].to == w[1].from);
    }
    all
}
/// Radius of the outer and inner cone at a distance behind the body.
fn cones(behind: f64) -> (f64, f64) {
    let edge = |sine: f64| (R + behind * sine) / (1. - sine * sine).sqrt();
    (edge((SUN_R + R) / AU), edge((R - SUN_R) / AU))
}

#[test]
fn crossings_match_the_cones_and_do_not_depend_on_resolution() {
    use Phase::*;
    let shadow = Shadow::new(&SUN, SUN_R, &EARTH, R).unwrap();
    let mut worst = 0_f64;
    for behind in [6.6e6, 4.2e7, 3.844e8] {
        for aside in [0., 1.5e6] {
            let (outer, inner) = cones(behind);
            let half = |edge: f64| (edge * edge - aside * aside).sqrt() / SPEED;
            let want = [-half(outer), -half(inner), half(inner), half(outer)];
            let path = pass(behind, aside);
            let mut seen = vec![];
            for resolution_s in [0.001, 0.1, 1., 10.] {
                let s = Search {
                    resolution_s,
                    ..search()
                };
                let found = shadow.crossings(&path, -5000., 5000., s).unwrap();
                assert_eq!(phases(&found), [Sunlit, Penumbra, Umbra, Penumbra, Sunlit]);
                for (c, t) in found.iter().zip(want) {
                    worst = worst.max((c.t_s - t).abs());
                }
                seen.push(found);
            }
            // Converged: the four searches differ by less than the rounding of the margins.
            for other in &seen {
                for (a, b) in seen[0].iter().zip(other) {
                    assert!((a.t_s - b.t_s).abs() < 1e-7);
                }
            }
        }
    }
    println!("worst contact error {worst:.2e} s");
    assert!(worst < 1e-7);
}

#[test]
fn a_crossing_is_the_first_time_in_the_new_phase() {
    let shadow = Shadow::new(&SUN, SUN_R, &EARTH, R).unwrap();
    let path = pass(4.2e7, 0.);
    let at = |t: f64| shadow.light(t, path(t)).unwrap().phase;
    for c in shadow.crossings(&path, -5000., 5000., search()).unwrap() {
        assert_eq!((at(c.t_s.next_down()), at(c.t_s)), (c.from, c.to));
    }
}

#[test]
fn grazing_passes() {
    use Phase::*;
    let shadow = Shadow::new(&SUN, SUN_R, &EARTH, R).unwrap();
    let behind = 4.2e7;
    let (outer, inner) = cones(behind);
    let run = |aside: f64, resolution_s: f64| {
        let s = Search {
            resolution_s,
            ..search()
        };
        shadow
            .crossings(&pass(behind, aside), -5000., 5000., s)
            .unwrap()
    };
    // One metre inside an edge lasts a second or two. One metre outside never happens.
    for (edge, deep, shallow) in [
        (outer, vec![Sunlit, Penumbra, Sunlit], vec![]),
        (
            inner,
            vec![Sunlit, Penumbra, Umbra, Penumbra, Sunlit],
            vec![Sunlit, Penumbra, Sunlit],
        ),
    ] {
        let found = run(edge - 1., 0.1);
        assert_eq!(phases(&found), deep);
        let middle = found.len() / 2;
        let lasts = found[middle].t_s - found[middle - 1].t_s;
        let want = 2. * (2. * edge - 1.).sqrt() / SPEED;
        assert!((lasts - want).abs() < 1e-4, "{lasts} {want}");
        assert_eq!(phases(&run(edge + 1., 0.1)), shallow);
    }
}

#[test]
fn no_eclipse_and_inside_the_body() {
    use Phase::*;
    let shadow = Shadow::new(&SUN, SUN_R, &EARTH, R).unwrap();
    let run = |behind: f64, aside: f64| {
        let path = pass(behind, aside);
        phases(&shadow.crossings(&path, -5000., 5000., search()).unwrap())
    };
    // On the lit side, and well beside the shadow.
    assert_eq!(run(-7e6, 0.), []);
    assert_eq!(run(4.2e7, 7e6), []);
    // Through the body, in front of its center and behind it.
    assert_eq!(run(-1e6, 0.), [Sunlit, Inside, Sunlit]);
    assert_eq!(
        run(1e6, 0.),
        [Sunlit, Penumbra, Umbra, Inside, Umbra, Penumbra, Sunlit]
    );
    // Along the axis, from the lit side through the center and out into the umbra.
    let axis = |t: f64| Vec3::new(SPEED * t, 0., 0.);
    let found = shadow.crossings(&axis, -2000., 2000., search()).unwrap();
    assert_eq!(phases(&found), [Sunlit, Inside, Umbra]);
    assert!((found[0].t_s + R / SPEED).abs() < 1e-7);
    assert!((found[1].t_s - R / SPEED).abs() < 1e-7);
    for (x, phase) in [(0., Inside), (R * 1.001, Umbra), (-R * 1.001, Sunlit)] {
        let light = shadow.light(0., Vec3::x() * x).unwrap();
        assert_eq!(light.phase, phase);
        assert_eq!(light.fraction, f64::from(phase == Sunlit));
    }
    // A path that starts in the shadow reports only what changes later.
    let found = shadow
        .crossings(&pass(4.2e7, 0.), 0., 5000., search())
        .unwrap();
    assert_eq!(phases(&found), [Umbra, Penumbra, Sunlit]);
}

#[test]
fn the_sun_sets_gradually_at_the_edge_of_the_lit_side() {
    // A sun that fills much of the sky makes the band between the two cones wide.
    let sun = Fixed(Vec3::x() * -4e9);
    let shadow = Shadow::new(&sun, SUN_R, &EARTH, R).unwrap();
    let mut last = 1.;
    // Just above the ground, from the lit side to the dark side.
    for i in -12..=12 {
        let angle = f64::from(i) * 0.02;
        let place = Vec3::new(angle.sin(), angle.cos(), 0.) * (R * (1. + 1e-9));
        let light = shadow.light(0., place).unwrap();
        // The horizon hides everything below it. The disc has a radius of about 0.175.
        let disc = (SUN_R / (place - sun.0).norm()).asin();
        let up = (sun.0 - place).normalize().dot(&place.normalize()).asin();
        let x = (up / disc).clamp(-1., 1.);
        let want = 0.5 + (x * (1. - x * x).sqrt() + x.asin()) / std::f64::consts::PI;
        assert!(
            (light.fraction - want).abs() < 3e-3,
            "{angle} {light:?} {want}"
        );
        let phase = if x == 1. {
            Phase::Sunlit
        } else if x == -1. {
            Phase::Umbra
        } else {
            Phase::Penumbra
        };
        assert_eq!(light.phase, phase, "{angle}");
        assert!(light.fraction <= last);
        last = light.fraction;
    }
    assert_eq!(last, 0.);
}

#[test]
fn beyond_the_tip_the_sun_becomes_a_ring() {
    use Phase::*;
    let shadow = Shadow::new(&SUN, SUN_R, &EARTH, R).unwrap();
    let tip = R * AU / (SUN_R - R);
    let far = 2. * tip;
    let fast = Search {
        speed_m_s: SPEED * 1.1,
        ..search()
    };
    let found = shadow
        .crossings(&pass(far, 0.), -5000., 5000., fast)
        .unwrap();
    assert_eq!(
        phases(&found),
        [Sunlit, Penumbra, Annular, Penumbra, Sunlit]
    );
    let middle = shadow.light(0., Vec3::x() * far).unwrap().fraction;
    let (sun, body) = ((SUN_R / (AU + far)).asin(), (R / far).asin());
    let ring = 1. - ((body / 2.).sin() / (sun / 2.).sin()).powi(2);
    assert!((middle - ring).abs() < 1e-12 && ring > 0.5);
    // The visible share has no jump at either contact.
    for c in found {
        let x = |t: f64| shadow.light(t, pass(far, 0.)(t)).unwrap().fraction;
        assert!((x(c.t_s) - x(c.t_s.next_down())).abs() < 1e-9);
    }

    // A sun smaller than the body casts a shadow that never closes.
    let lamp = Fixed(Vec3::x() * -1e9);
    let shadow = Shadow::new(&lamp, 1e6, &EARTH, R).unwrap();
    assert_eq!(shadow.light(0., Vec3::x() * 1e12).unwrap().phase, Umbra);
}

#[test]
fn bodies_can_move() {
    // Everything drifts together, so the contacts stay where they were.
    let drift = Vec3::new(3_000., -20_000., 9_000.);
    let sun = move |t: f64| SUN.0 + drift * t;
    let earth = move |t: f64| drift * t;
    let path = move |t: f64| pass(4.2e7, 0.)(t) + drift * t;
    let still = Shadow::new(&SUN, SUN_R, &EARTH, R).unwrap();
    let moving = Shadow::new(&sun, SUN_R, &earth, R).unwrap();
    let a = still
        .crossings(&pass(4.2e7, 0.), -5000., 5000., search())
        .unwrap();
    let b = moving.crossings(&path, -5000., 5000., search()).unwrap();
    assert_eq!(phases(&a), phases(&b));
    for (a, b) in a.iter().zip(&b) {
        assert!((a.t_s - b.t_s).abs() < 1e-6);
    }
}

#[test]
fn random_lines_agree_with_dense_sampling() {
    let shadow = Shadow::new(&SUN, SUN_R, &EARTH, R).unwrap();
    let mut seed = 87_u64;
    let mut roll = || {
        seed ^= seed << 13;
        seed ^= seed >> 7;
        seed ^= seed << 17;
        (seed % 2_000_001) as f64 / 1e6 - 1.
    };
    let mut changes = 0;
    for _ in 0..1000 {
        let mut place = |size: f64| Vec3::new(roll(), roll(), roll()) * size;
        let (from, to) = (place(2e7), place(2e7));
        let velocity = (to - from) / 4000.;
        let path = move |t: f64| from + velocity * t;
        let s = Search {
            speed_m_s: velocity.norm() * 1.000001,
            ..search()
        };
        let found = shadow.crossings(&path, 0., 4000., s).unwrap();
        changes += found.len();
        let mut next = found.iter().peekable();
        let mut phase = shadow.light(0., path(0.)).unwrap().phase;
        for i in 1..=4000 {
            let t = f64::from(i);
            while let Some(c) = next.next_if(|c| c.t_s <= t) {
                assert_eq!(c.from, phase);
                phase = c.to;
            }
            assert_eq!(shadow.light(t, path(t)).unwrap().phase, phase);
        }
    }
    println!("{changes} changes on 1000 lines");
    assert!(changes > 400);
}

#[test]
fn a_search_that_cannot_be_trusted_is_refused() {
    let shadow = Shadow::new(&SUN, SUN_R, &EARTH, R).unwrap();
    let path = pass(4.2e7, 0.);
    let refuse = |from: f64, to: f64, s: Search, why: &str| {
        let e = shadow.crossings(&path, from, to, s).unwrap_err();
        assert!(e.contains(why), "{e}");
    };
    let good = search();
    let slow = Search {
        speed_m_s: SPEED * 0.9,
        ..good
    };
    refuse(-5000., 5000., slow, "faster");
    let few = Search {
        samples: 20,
        ..good
    };
    refuse(-5000., 5000., few, "budget");
    for (from, to) in [(1., 1.), (2., 1.), (f64::NAN, 1.), (0., f64::INFINITY)] {
        refuse(from, to, good, "invalid");
    }
    for bad in [0., -1., f64::NAN] {
        let speed = Search {
            speed_m_s: bad,
            ..good
        };
        let fine = Search {
            resolution_s: bad,
            ..good
        };
        refuse(0., 1., speed, "invalid");
        refuse(0., 1., fine, "invalid");
    }
    // Far from zero, adjacent times are further apart than the step.
    let fine = Search {
        resolution_s: 1e-9,
        ..good
    };
    let late = 1e9;
    let touching = move |t: f64| Vec3::new(4.2e7, cones(4.2e7).0 + (t - late) * 1e-3, 0.);
    let e = shadow
        .crossings(&touching, late, late + 1., fine)
        .unwrap_err();
    assert!(e.contains("resolution"), "{e}");
    let lost = |_: f64| Vec3::new(f64::NAN, 0., 0.);
    assert!(shadow.crossings(&lost, 0., 1., good).is_err());
    let near = Fixed(Vec3::x() * -7e8);
    let touching = Shadow::new(&near, SUN_R, &EARTH, R).unwrap();
    assert!(touching.light(0., Vec3::x() * 7e6).is_err());
}
