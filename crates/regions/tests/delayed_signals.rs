//! Light-time delay against closed forms and solvers that share no code with it.
use gravity_regions::{
    Occluder, Receiver, Signal, V,
    delay::{Archive, Emission, Extent, Knot, LIGHT_M_S, Limits, MAX_SPEED_M_S, Missing},
    link::{BOLTZMANN_J_K, Demand, Listener, Transmitter, budget, decibels},
};
use gravity_runtime::Id;
use std::collections::BTreeMap;

const S: i64 = 1_000_000;
/// Beyond 2^53, where a time stored as a float would lose microseconds.
const EPOCH: i64 = 9_007_199_254_740_993;

fn limits(knots: usize) -> Limits {
    Limits {
        sources: 16,
        bodies: 8,
        knots,
        reach_m: 1e13,
    }
}
fn receiver(position_m: V) -> Receiver {
    Receiver {
        observer: Id(1),
        position_m,
        channel: 7,
        threshold_w_m2: 0.,
        max_m: 1e13,
        scope: (10..16).map(|n| (Id(n), Id(n + 90))).collect(),
        validity_us: S,
    }
}
fn knot(at_us: i64, position_m: V, velocity_m_s: V) -> Knot<Emission> {
    Knot {
        at_us,
        position_m,
        velocity_m_s,
        value: Emission {
            watts: 1e6,
            channel: 7,
        },
    }
}
fn body(at_us: i64, position_m: V, velocity_m_s: V, radius_m: f64) -> Knot<Extent> {
    Knot {
        at_us,
        position_m,
        velocity_m_s,
        value: Extent { radius_m },
    }
}
/// A repeatable stream of numbers in 0..1.
struct Dice(u64);
impl Dice {
    fn roll(&mut self) -> f64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        (self.0 >> 11) as f64 / (1u64 << 53) as f64
    }
    fn vector(&mut self, size: f64) -> V {
        V::from_fn(|_, _| (self.roll() - 0.5) * 2. * size)
    }
}

#[test]
fn uniform_motion_matches_the_closed_form() {
    let mut dice = Dice(0x9e37_79b9_7f4a_7c15);
    let mut worst = 0f64;
    for case in 0..2000 {
        let fraction = [0., 1e-5, 0.01, 0.5, 0.899][case % 5];
        let scale = [1e3, 1e7, 1.5e11][case % 3];
        let v = dice.vector(1.).normalize() * fraction * LIGHT_M_S;
        let at = dice.vector(scale);
        let from = dice.vector(scale);
        // Enough time before `now` for the slowest closing geometry.
        let span = (scale * 4. / LIGHT_M_S / (1. - fraction) * 1e6) as i64 + 2 * S;
        let now = EPOCH + span;
        let mut a = Archive::new(limits(8)).unwrap();
        for i in 0..5 {
            let t = span * i / 4;
            a.record_source(Id(10), knot(EPOCH + t, from + v * (t as f64 / 1e6), v))
                .unwrap();
        }
        let seen = a.observe(now, Id(1), &receiver(at), 8).unwrap();
        assert!(seen.missing.is_empty(), "{case}");
        // |r - v d| = c d, with r the present separation.
        let r = from + v * (span as f64 / 1e6) - at;
        let (rv, gap) = (r.dot(&v), LIGHT_M_S * LIGHT_M_S - v.norm_squared());
        let d = (-rv + (rv * rv + gap * r.norm_squared()).sqrt()) / gap;
        let hit = seen.delayed.arrivals[0];
        let error = (hit.delay_s - d).abs() * LIGHT_M_S;
        worst = worst.max(error / (r.norm() + scale));
        assert!((hit.direction - (r - v * d).normalize()).norm() < 1e-9);
        let distance = seen.delayed.view.hits[0].distance_m;
        assert!((hit.delay_s * LIGHT_M_S / distance - 1.).abs() < 1e-15);
    }
    println!("worst light-path error over distance {worst:e}");
    assert!(worst < 1e-12, "{worst:e}");
}

/// Position on a Kepler ellipse by bisecting Kepler's equation.
fn ellipse(mu: f64, a: f64, e: f64, tilt: f64, phase: f64, t: f64) -> (V, V) {
    let n = (mu / a.powi(3)).sqrt();
    let mean = (n * t + phase).rem_euclid(std::f64::consts::TAU);
    let (mut lo, mut hi) = (0., std::f64::consts::TAU);
    for _ in 0..70 {
        let m = (lo + hi) / 2.;
        if m - e * m.sin() < mean {
            lo = m
        } else {
            hi = m
        }
    }
    let (s, c) = ((lo + hi) / 2.).sin_cos();
    let b = a * (1. - e * e).sqrt();
    let rate = n / (1. - e * c);
    let plane = |x: f64, y: f64| V::new(x, y * tilt.cos(), y * tilt.sin());
    (
        plane(a * (c - e), b * s),
        plane(-a * s * rate, b * c * rate),
    )
}

#[test]
fn orbiting_sources_match_an_independent_solve() {
    // Low planetary orbit seen from afar, eccentric orbit, and a planet seen
    // from another one.
    let cases = [
        ("low orbit", 3.986e14, 7e6, 0.001, 1., 4e8, 1.),
        ("eccentric", 3.986e14, 2.6e7, 0.7, 1.1, 1.5e11, 2.),
        ("planet", 1.327e20, 1.5e11, 0.09, 0.03, 7.8e11, 3600.),
    ];
    for (name, mu, a, e, tilt, away, step) in cases {
        let at = V::new(away * 0.6, -away * 0.8, away * 0.01);
        let mut h = Archive::new(limits(8192)).unwrap();
        let steps = ((away + 2. * a) / LIGHT_M_S / step) as i64 + 200;
        let cadence = (step * 1e6) as i64;
        let truth = |s: f64| ellipse(mu, a, e, tilt, 2.9, s);
        let mut worst = (0f64, 0f64);
        for i in 0..=steps {
            let t = i * cadence;
            let (p, v) = truth(t as f64 / 1e6);
            h.record_source(Id(10), knot(EPOCH + t, p, v)).unwrap();
        }
        // Off the knots on purpose.
        for back in 0..150 {
            let t = steps * cadence - back * cadence / 3 - 1;
            let out = h.observe(EPOCH + t, Id(1), &receiver(at), 8).unwrap();
            let hit = out.delayed.arrivals[0];
            let now = t as f64 / 1e6;
            let (mut lo, mut hi) = (0., (away + 3. * a) / LIGHT_M_S);
            for _ in 0..100 {
                let d = (lo + hi) / 2.;
                if (truth(now - d).0 - at).norm() > LIGHT_M_S * d {
                    lo = d
                } else {
                    hi = d
                }
            }
            let seen = at + hit.direction * out.delayed.view.hits[0].distance_m;
            worst.0 = worst.0.max((hit.delay_s - lo).abs());
            worst.1 = worst.1.max((seen - truth(now - lo).0).norm());
        }
        println!(
            "{name}: delay error {:e} s, position error {:e} m",
            worst.0, worst.1
        );
        assert!(
            worst.0 < 1e-10 && worst.1 < 1e-2 * step.max(1.),
            "{name} {worst:?}"
        );
    }
}

/// Source and receiver 1000 light-seconds apart would need long tables, so use
/// ten. Everything is at rest unless a test moves it.
const FAR: f64 = 10. * LIGHT_M_S;
fn still(a: &mut Archive, id: u64, p: V, seconds: std::ops::RangeInclusive<i64>) {
    for s in seconds {
        a.record_source(Id(id), knot(EPOCH + s * S, p, V::zeros()))
            .unwrap();
    }
}
fn bytes(a: &Archive, at_s: i64, r: &Receiver) -> Vec<u8> {
    let out = a.observe(EPOCH + at_s * S, Id(at_s as u64), r, 8).unwrap();
    serde_json::to_vec(&out.delayed).unwrap()
}

#[test]
fn a_change_is_seen_one_light_time_later_and_never_before() {
    let r = receiver(V::zeros());
    let p = V::new(FAR, 0., 0.);
    let mut quiet = Archive::new(limits(64)).unwrap();
    still(&mut quiet, 10, p, 0..=20);
    let mut busy = quiet.clone();
    let early: Vec<_> = (0..=20).map(|s| bytes(&busy, s, &r)).collect();
    // At 20 s it brightens, turns its beacon to another channel at 23 s, and
    // leaves at half the speed of light from 25 s.
    let v = V::new(0., LIGHT_M_S / 2., 0.);
    let mut k = knot(EPOCH + 20 * S, p, V::zeros());
    k.value.watts = 5e6;
    busy.record_source(Id(10), k).unwrap();
    k.at_us = EPOCH + 23 * S;
    k.value.channel = 8;
    busy.record_source(Id(10), k).unwrap();
    k.at_us = EPOCH + 25 * S;
    busy.record_source(Id(10), k).unwrap();
    k.velocity_m_s = v;
    k.value.channel = 7;
    busy.record_source(Id(10), k).unwrap();
    for s in 26..=50 {
        k.at_us = EPOCH + s * S;
        k.position_m = p + v * (s - 25) as f64;
        busy.record_source(Id(10), k).unwrap();
    }
    still(&mut quiet, 10, p, 21..=50);
    for (s, delivered) in early.iter().enumerate() {
        assert_eq!(*delivered, bytes(&busy, s as i64, &r), "rewritten at {s}");
    }
    for s in 0..30 {
        assert_eq!(
            bytes(&quiet, s, &r),
            bytes(&busy, s, &r),
            "early news at {s}"
        );
    }
    let see = |us: i64| {
        let o = busy.observe(EPOCH + us, Id(1), &r, 8).unwrap();
        assert!(o.missing.is_empty());
        o.delayed
            .view
            .hits
            .first()
            .map(|h| (h.distance_m, h.flux_w_m2))
    };
    let flux = |w: f64, d: f64| w / (4. * std::f64::consts::PI * d * d);
    let same = |x: Option<(f64, f64)>, w: f64| {
        let (d, f) = x.unwrap();
        assert!((d / FAR - 1.).abs() < 1e-14 && (f / flux(w, FAR) - 1.).abs() < 1e-12);
    };
    same(see(30 * S - 1), 1e6);
    same(see(30 * S + 1), 5e6);
    same(see(33 * S - 1), 5e6);
    assert_eq!(see(33 * S + 1), None);
    assert_eq!(see(35 * S - 1), None);
    assert!(see(35 * S + 1).is_some() && see(40 * S).unwrap().0 > FAR * 1.01);
    // Before its first light arrives it cannot be seen.
    assert_eq!(see(10 * S - 1), None);
    assert!(see(10 * S + 1).is_some());
}

#[test]
fn an_ended_source_shines_until_its_last_light_arrives() {
    let r = receiver(V::zeros());
    let mut a = Archive::new(limits(64)).unwrap();
    still(&mut a, 10, V::new(FAR, 0., 0.), 0..=20);
    a.end_source(Id(10)).unwrap();
    assert!(
        a.record_source(Id(10), knot(EPOCH + 21 * S, V::zeros(), V::zeros()))
            .is_err()
    );
    a.advance(EPOCH + 40 * S);
    let count = |a: &Archive, us: i64| {
        let o = a.observe(EPOCH + us, Id(1), &r, 8).unwrap();
        assert!(o.missing.is_empty());
        o.delayed.view.hits.len()
    };
    assert_eq!(count(&a, 30 * S - 1), 1);
    assert_eq!(count(&a, 30 * S + 1), 0);
    // Retiring waits for the full declared reach, then refuses the past.
    let kept = a.clone();
    a.retire(EPOCH + 40 * S);
    assert_eq!(count(&a, 40 * S), 0);
    assert!(a.observe(EPOCH + 29 * S, Id(1), &r, 8).is_err());
    let blocked = a.record_source(Id(10), knot(EPOCH + 40 * S, V::zeros(), V::zeros()));
    assert!(blocked.is_err(), "its light may still be under way");
    let reach_us = (1e13 / LIGHT_M_S * 1e6) as i64;
    a.retire(EPOCH + 20 * S + reach_us + 1);
    let later = EPOCH + 21 * S + reach_us;
    a.record_source(Id(10), knot(later, V::zeros(), V::zeros()))
        .unwrap();
    assert_eq!(count(&kept, 29 * S), 1);
}

#[test]
fn history_is_bounded_and_older_queries_report_a_gap() {
    let r = receiver(V::zeros());
    let near = Receiver {
        max_m: FAR / 4.,
        ..r.clone()
    };
    let mut a = Archive::new(limits(16)).unwrap();
    let mut size = 0;
    for s in 0..400 {
        still(&mut a, 10, V::new(FAR, 0., 0.), s..=s);
        if s == 16 {
            size = serde_json::to_vec(&a).unwrap().len()
        }
    }
    assert!(serde_json::to_vec(&a).unwrap().len() <= size + 64, "grew");
    let get = |s: i64, r: &Receiver| a.observe(EPOCH + s * S, Id(1), r, 8).unwrap();
    // Knots 384 to 399 remain.
    for s in 395..400 {
        assert_eq!(
            (get(s, &r).delayed.view.hits.len(), get(s, &r).missing.len()),
            (1, 0)
        );
    }
    for s in [0, 5, 200, 393] {
        let o = get(s, &r);
        assert!(o.delayed.view.hits.is_empty() && o.delayed.arrivals.is_empty());
        assert_eq!(
            o.missing,
            BTreeMap::from([(Id(10), Missing::Trimmed)]),
            "{s}"
        );
    }
    // A short-sighted receiver is told nothing is there only once light has had
    // time to cross its whole range.
    assert_eq!(get(385, &near).missing.len(), 1);
    assert_eq!(get(387, &near).missing.len(), 0);
    // A source that never existed that early is dark, which is not a gap.
    let mut young = Archive::new(limits(16)).unwrap();
    still(&mut young, 10, V::new(FAR, 0., 0.), 0..=9);
    let o = young.observe(EPOCH + 9 * S, Id(1), &r, 8).unwrap();
    assert!(o.missing.is_empty() && o.delayed.view.hits.is_empty());
    // A source the host forgot to record on time is a gap as well.
    young.advance(EPOCH + 30 * S);
    let o = young.observe(EPOCH + 30 * S, Id(1), &r, 8).unwrap();
    assert_eq!(o.missing[&Id(10)], Missing::Unrecorded);
    assert!(young.observe(EPOCH + 30 * S + 1, Id(1), &r, 8).is_err());
    let far = Receiver { max_m: 1.1e13, ..r };
    assert!(young.observe(EPOCH + 9 * S, Id(1), &far, 8).is_err());
}

#[test]
fn light_is_blocked_where_the_body_was_when_it_passed() {
    let r = receiver(V::zeros());
    // The source is 10 light-seconds away. A body crosses the line of sight at
    // its middle, which the light arriving at `t` passes at `t - 5`.
    let v = V::new(0., 1e6, 0.);
    let mid = V::new(FAR / 2., 0., 0.);
    let mut a = Archive::new(limits(64)).unwrap();
    for s in 0..=40 {
        still(&mut a, 10, V::new(FAR, 0., 0.), s..=s);
        let t = (s - 20) as f64;
        a.record_body(Id(5), body(EPOCH + s * S, mid + v * t, v, 2e6))
            .unwrap();
    }
    let open = |us: i64| {
        let o = a.observe(EPOCH + us, Id(1), &r, 8).unwrap();
        assert!(o.missing.is_empty());
        !o.delayed.view.hits.is_empty()
    };
    // It covers the line from 18 s to 22 s.
    for (us, seen) in [
        (20 * S, true),
        (23 * S - 100, true),
        (23 * S + 100, false),
        (25 * S, false),
        (27 * S - 100, false),
        (27 * S + 100, true),
    ] {
        assert_eq!(open(us), seen, "{us}");
    }
    // The instantaneous rule disagrees at both ends.
    let now = |s: f64| {
        let signal = Signal {
            entity: Id(10),
            position_m: V::new(FAR, 0., 0.),
            watts: 1e6,
            channel: 7,
        };
        let b = Occluder {
            center_m: mid + v * (s - 20.),
            radius_m: 2e6,
        };
        !r.project(0, Id(1), &[signal], &[b], 8)
            .unwrap()
            .hits
            .is_empty()
    };
    assert!(!now(20.) && now(25.));
}

#[test]
fn occlusion_matches_dense_sampling_of_curved_motion() {
    let mut dice = Dice(77);
    let (mut blocked, mut close) = (0, 0);
    for case in 0..400 {
        // One arc of a few seconds, with strong curvature.
        let (at, from) = (dice.vector(6e8), dice.vector(6e8));
        let (span, middle) = (8., (at + from) / 2.);
        let ends = [
            (middle + dice.vector(1e8), dice.vector(3e7)),
            (middle + dice.vector(1e8), dice.vector(3e7)),
        ];
        let radius = 1e6 + dice.roll() * 1.2e8;
        let mut a = Archive::new(limits(8)).unwrap();
        for (i, (p, v)) in ends.iter().enumerate() {
            let t = EPOCH + i as i64 * 8 * S;
            a.record_source(Id(10), knot(t, from, V::zeros())).unwrap();
            a.record_body(Id(5), body(t, *p, *v, radius)).unwrap();
        }
        let delay = (from - at).norm() / LIGHT_M_S;
        let now = 8 * S - (dice.roll() * 1e5) as i64;
        if now as f64 / 1e6 <= delay {
            continue;
        }
        let [(p, v), (q, w)] = ends;
        let hermite = |t: f64| {
            let s = t / span;
            p * ((1. + 2. * s) * (1. - s) * (1. - s))
                + v * (span * s * (1. - s) * (1. - s))
                + q * (s * s * (3. - 2. * s))
                + w * (span * s * s * (s - 1.))
        };
        let n = 40_000;
        let nearest = (0..=n)
            .map(|i| {
                let f = i as f64 / n as f64;
                let light = from + (at - from) * f;
                (hermite(now as f64 / 1e6 - delay * (1. - f)) - light).norm()
            })
            .fold(f64::INFINITY, f64::min);
        if (nearest - radius).abs() < 100. {
            close += 1;
            continue;
        }
        let o = a.observe(EPOCH + now, Id(1), &receiver(at), 8).unwrap();
        assert!(o.missing.is_empty());
        assert_eq!(o.delayed.view.hits.is_empty(), nearest < radius, "{case}");
        blocked += (nearest < radius) as i32;
    }
    println!("{blocked} blocked, {close} too close to call");
    assert!((80..320).contains(&blocked) && close < 5);
}

#[test]
fn a_body_without_enough_history_is_a_gap_unless_another_blocks() {
    let r = receiver(V::zeros());
    let mut a = Archive::new(limits(24)).unwrap();
    for s in 0..=40 {
        still(&mut a, 10, V::new(FAR, 0., 0.), s..=s);
        if s <= 30 {
            let p = V::new(FAR / 2., 1e9, 0.);
            a.record_body(Id(5), body(EPOCH + s * S, p, V::zeros(), 1e6))
                .unwrap();
        }
    }
    let get = |a: &Archive, s| a.observe(EPOCH + s * S, Id(1), &r, 8).unwrap();
    assert_eq!(get(&a, 34).delayed.view.hits.len(), 1);
    // The light passed the body at 31 s, after its last knot.
    assert_eq!(get(&a, 36).missing[&Id(10)], Missing::Unrecorded);
    let mut gone = a.clone();
    gone.end_body(Id(5)).unwrap();
    assert_eq!(get(&gone, 36).delayed.view.hits.len(), 1);
    // A body opened now cannot shade light that has already arrived.
    let mut late = gone.clone();
    // Not even one that encloses the receiver.
    let wall = body(EPOCH + 40 * S, V::new(1e6, 0., 0.), V::zeros(), 2e6);
    late.record_body(Id(6), wall).unwrap();
    assert_eq!(get(&late, 40).delayed, get(&gone, 40).delayed);
    for s in 41..=43 {
        still(&mut late, 10, V::new(FAR, 0., 0.), s..=s);
        late.record_body(
            Id(6),
            Knot {
                at_us: EPOCH + s * S,
                ..wall
            },
        )
        .unwrap();
    }
    assert_eq!(get(&late, 40).delayed, get(&gone, 40).delayed);
    assert!(get(&late, 42).delayed.view.hits.is_empty());
    // Blocked for certain, whatever the unrecorded body did.
    for s in 41..=43 {
        still(&mut a, 10, V::new(FAR, 0., 0.), s..=s);
    }
    let mut wall = Knot {
        at_us: EPOCH + 43 * S,
        ..wall
    };
    a.record_body(Id(6), wall).unwrap();
    wall.at_us += S;
    a.record_body(Id(6), wall).unwrap();
    still(&mut a, 10, V::new(FAR, 0., 0.), 44..=44);
    assert!(get(&a, 44).missing.is_empty() && get(&a, 44).delayed.view.hits.is_empty());
    // Its own knots before 21 s are gone.
    assert_eq!(get(&a, 30).missing[&Id(10)], Missing::Trimmed);
}

#[test]
fn hidden_sources_leave_no_trace() {
    let r = Receiver {
        max_m: 2. * FAR,
        ..receiver(V::zeros())
    };
    let cap = 1;
    let base = |a: &mut Archive, s: i64| {
        still(a, 12, V::new(FAR, 0., 0.), s..=s);
        let rock = body(EPOCH + s * S, V::new(0., FAR / 2., 0.), V::zeros(), 1e8);
        a.record_body(Id(5), rock).unwrap();
    };
    let mut plain = Archive::new(limits(64)).unwrap();
    (0..=30).for_each(|s| base(&mut plain, s));
    let view = |a: &Archive, r: &Receiver, s: i64| {
        let o = a.observe(EPOCH + s * S, Id(1), r, cap).unwrap();
        serde_json::to_string(&o.delayed).unwrap()
    };
    // (name, position, channel, assigned, first second recorded, last)
    let cases = [
        ("behind the rock", V::new(0., FAR, 0.), 7, true, 0, 30),
        ("out of range", V::new(0., 0., 3. * FAR), 7, true, 0, 30),
        ("other channel", V::new(1e6, 0., 1.), 8, true, 0, 30),
        ("not assigned", V::new(1e6, 0., 1.), 7, false, 0, 30),
        ("not recorded on time", V::new(0., 0., FAR), 7, true, 0, 9),
        (
            "light still under way",
            V::new(0., 0., 1.9 * FAR),
            7,
            true,
            12,
            30,
        ),
    ];
    for (name, p, channel, assigned, first, last) in cases {
        // Global identities that sort before and after the visible one.
        for id in [10, 15] {
            let mut scope = r.scope.clone();
            if !assigned {
                scope.remove(&Id(id));
            }
            let r = Receiver { scope, ..r.clone() };
            let mut a = Archive::new(limits(64)).unwrap();
            for s in 0..=30 {
                if (first..=last).contains(&s) {
                    let mut k = knot(EPOCH + s * S, p, V::zeros());
                    k.value.channel = channel;
                    a.record_source(Id(id), k).unwrap();
                }
                base(&mut a, s);
            }
            for s in 20..=30 {
                assert_eq!(view(&plain, &r, s), view(&a, &r, s), "{name} at {s}");
            }
        }
    }
    // The comparison can fail: one more visible source fills the only slot.
    let mut a = Archive::new(limits(64)).unwrap();
    for s in 0..=30 {
        still(&mut a, 10, V::new(0., 0., FAR), s..=s);
        base(&mut a, s);
    }
    assert_ne!(view(&plain, &r, 25), view(&a, &r, 25));
    // Global identities never appear, and the view admits like any other.
    let o = plain
        .observe(EPOCH + 25 * S, Id(3), &r, cap)
        .unwrap()
        .delayed;
    assert!(!serde_json::to_string(&o).unwrap().contains("\"12\""));
    let intent = o.view.decide(1).unwrap();
    assert!(intent.handle == Id(102) && o.view.admit(intent, EPOCH + 25 * S));
}

#[test]
fn at_rest_it_agrees_with_the_instantaneous_view() {
    let mut dice = Dice(5);
    let mut seen = 0;
    for _ in 0..300 {
        let r = Receiver {
            max_m: 1.2e6,
            threshold_w_m2: 1e-7,
            ..receiver(dice.vector(1e6))
        };
        let mut a = Archive::new(limits(4)).unwrap();
        let mut signals = vec![];
        let mut blocking = vec![];
        for id in 10..16 {
            let p = dice.vector(1e6);
            signals.push(Signal {
                entity: Id(id),
                position_m: p,
                watts: 1e6,
                channel: 7,
            });
        }
        for _ in 0..4 {
            let b = Occluder {
                center_m: dice.vector(1e6),
                radius_m: dice.roll() * 4e5,
            };
            blocking.push(b);
        }
        for t in [EPOCH, EPOCH + S] {
            for s in &signals {
                a.record_source(s.entity, knot(t, s.position_m, V::zeros()))
                    .unwrap();
            }
            for (i, b) in blocking.iter().enumerate() {
                let k = body(t, b.center_m, V::zeros(), b.radius_m);
                a.record_body(Id(i as u64), k).unwrap();
            }
        }
        let late = a.observe(EPOCH + S, Id(4), &r, 3).unwrap();
        let instant = r.project(EPOCH + S, Id(4), &signals, &blocking, 3).unwrap();
        assert!(late.missing.is_empty());
        assert_eq!(late.delayed.view, instant);
        seen += instant.hits.len();
    }
    assert!((150..850).contains(&seen), "{seen}");
}

#[test]
fn restoring_at_any_moment_gives_identical_results() {
    let r = receiver(V::new(3., -5., 0.1));
    let run = |restore: bool| {
        let mut a = Archive::new(limits(24)).unwrap();
        let mut out = vec![];
        for s in 0..90 {
            for id in (10..13).filter(|id| *id != 11 || s <= 70) {
                let (p, v) = ellipse(3.986e14, 1e7 * id as f64, 0.3, 0.4, id as f64, s as f64);
                let far = V::new(FAR / 2., FAR / 9., 0.);
                a.record_source(Id(id), knot(EPOCH + s * S, p + far, v))
                    .unwrap();
            }
            // A body sweeps through, hiding some sources for a while.
            let v = V::new(0., 1e5, 4e6);
            let p = V::new(FAR / 4., FAR / 18., 0.) + v * (s - 45) as f64;
            a.record_body(Id(1), body(EPOCH + s * S, p, v, 6e7))
                .unwrap();
            if s == 70 {
                a.end_source(Id(11)).unwrap()
            }
            if s == 80 {
                a.retire(EPOCH + s * S)
            }
            if restore {
                let saved = serde_json::to_vec(&a).unwrap();
                let back: Archive = serde_json::from_slice(&saved).unwrap();
                assert_eq!(back, a);
                assert_eq!(serde_json::to_vec(&back).unwrap(), saved);
                a = back;
            }
            let o = a.observe(EPOCH + s * S, Id(s as u64), &r, 8).unwrap();
            let count = o.delayed.view.hits.len();
            out.push((serde_json::to_vec(&o.delayed).unwrap(), o.missing, count));
        }
        out
    };
    let a = run(false);
    assert_eq!(a, run(true));
    let hits: std::collections::BTreeSet<_> = a.iter().map(|(_, _, n)| *n).collect();
    assert!(hits.len() >= 3 && a[89].1.is_empty(), "{hits:?}");
}

#[test]
fn malformed_history_is_refused_without_effect() {
    let nan = f64::NAN;
    let l = limits(4);
    for bad in [
        Limits { sources: 0, ..l },
        Limits { bodies: 257, ..l },
        Limits { knots: 1, ..l },
        Limits {
            knots: 65536,
            sources: 65536,
            ..l
        },
        Limits { reach_m: nan, ..l },
        Limits {
            reach_m: 1.1e16,
            ..l
        },
    ] {
        assert!(Archive::new(bad).is_err(), "{bad:?}");
    }
    let mut a = Archive::new(Limits {
        sources: 1,
        bodies: 1,
        ..l
    })
    .unwrap();
    let (o, x) = (V::zeros(), V::new(1., 0., 0.));
    a.record_source(Id(10), knot(EPOCH, o, o)).unwrap();
    a.record_body(Id(5), body(EPOCH, o, o, 1.)).unwrap();
    let before = a.clone();
    let mut dim = knot(EPOCH + S, o, o);
    dim.value.watts = -1.;
    for k in [
        dim,
        knot(EPOCH - 1, o, o),
        knot(EPOCH, x, o),
        knot(EPOCH + S, x * nan, o),
        knot(EPOCH + S, x * 1.1e16, o),
        knot(EPOCH + S, o, x * nan),
        knot(EPOCH + S, o, x * (MAX_SPEED_M_S * 1.001)),
        // The ends are at rest, but the path between them is too fast.
        knot(EPOCH + S, x * (0.65 * LIGHT_M_S), o),
    ] {
        assert!(a.record_source(Id(10), k).is_err(), "{k:?}");
    }
    assert!(a.record_source(Id(11), knot(EPOCH, o, o)).is_err(), "full");
    for k in [body(EPOCH + S, o, o, 2.), body(EPOCH + S, o, o, nan)] {
        assert!(a.record_body(Id(5), k).is_err());
    }
    assert!(a.end_source(Id(99)).is_err() && a.end_body(Id(99)).is_err());
    assert_eq!(a, before);
    let mut roomy = Archive::new(l).unwrap();
    roomy.record_source(Id(10), knot(EPOCH, o, o)).unwrap();
    assert!(
        roomy.record_body(Id(5), body(EPOCH - 1, o, o, 1.)).is_err(),
        "past"
    );
    let bad = Receiver {
        max_m: nan,
        ..receiver(o)
    };
    assert!(a.observe(EPOCH, Id(1), &bad, 8).is_err());
    assert!(a.observe(EPOCH, Id(1), &receiver(o), 0).is_err());
    // Saved histories pass the same rules.
    let good = serde_json::to_value(&a).unwrap();
    assert!(serde_json::from_value::<Archive>(good.clone()).is_ok());
    let early = serde_json::json!((EPOCH - 1).to_string());
    let late = serde_json::json!((EPOCH + 1).to_string());
    // Only the edited value is wrong. Each path must exist in a real save.
    let edits: [(&str, serde_json::Value); 10] = [
        ("/sources/10/knots", serde_json::json!([])),
        ("/sources/10/knots/0/velocity_m_s/0", 1e9.into()),
        ("/sources/10/knots/0/value/watts", (-1.).into()),
        ("/bodies/5/knots/0/value/radius_m", (-1.).into()),
        ("/limits/knots", 1.into()),
        ("/limits/sources", 0.into()),
        ("/clock_us", early),
        ("/floor_us", late),
        ("/sources/10/trimmed", true.into()),
        ("/bodies/5/trimmed", true.into()),
    ];
    for (path, value) in edits {
        let mut saved = good.clone();
        *saved.pointer_mut(path).unwrap() = value;
        assert!(serde_json::from_value::<Archive>(saved).is_err(), "{path}");
    }
    // Sources and bodies each hold the clock forward on their own.
    for other in ["sources", "bodies"] {
        let mut saved = good.clone();
        saved[other] = serde_json::json!({});
        assert!(serde_json::from_value::<Archive>(saved.clone()).is_ok());
        saved["clock_us"] = serde_json::json!((EPOCH - 1).to_string());
        assert!(serde_json::from_value::<Archive>(saved).is_err(), "{other}");
    }
    // A full history that has dropped knots is a real save.
    for s in 1..6 {
        a.record_source(Id(10), knot(EPOCH + s * S, o, o)).unwrap();
        let saved = serde_json::to_value(&a).unwrap();
        assert_eq!(saved["sources"]["10"]["trimmed"], s >= l.knots as i64);
        assert_eq!(serde_json::from_value::<Archive>(saved).unwrap(), a);
    }
}

#[test]
fn link_budget_matches_the_decibel_form() {
    // A 20 W X-band beacon with a 48 dBi dish, heard by a 74 dBi ground dish.
    let tx = Transmitter {
        watts: 20.,
        gain: 10f64.powf(4.8),
        hz: 8.4e9,
    };
    let rx = Listener {
        gain: 10f64.powf(7.4),
        noise_k: 25.,
        bandwidth_hz: 1e6,
        loss: 10f64.powf(0.2),
    };
    let demand = Demand {
        bits_s: 1e5,
        eb_n0: 10f64.powf(0.1),
    };
    for d in [1e9, 1.5e11, 7.8e11, 2e13] {
        let b = budget(&tx, &rx, &demand, d).unwrap();
        let path = 20. * d.log10() + 20. * 8.4e9f64.log10() - 147.552_216_778;
        let received = 10. * 20f64.log10() + 48. + 74. - 2. - path;
        assert!((decibels(b.received_w) - received).abs() < 1e-6, "{d}");
        let noise = -228.599_167_2 + 10. * 25f64.log10() + 60.;
        assert!((decibels(b.noise_w) - noise).abs() < 1e-6);
        let margin = received + 228.599_167_2 - 10. * 25f64.log10() - 50. - 1.;
        assert!((decibels(b.margin) - margin).abs() < 1e-6);
        let shannon = 1e6 * (b.received_w / b.noise_w).ln_1p() / std::f64::consts::LN_2;
        assert!((b.capacity_bits_s / shannon - 1.).abs() < 1e-14);
        assert!(b.supported_bits_s <= b.capacity_bits_s);
        // The margin alone is not enough once bandwidth is the limit.
        assert_eq!(
            b.carries(&demand),
            b.margin >= 1. && b.capacity_bits_s >= 1e5
        );
        let most = Demand {
            bits_s: b.supported_bits_s,
            ..demand
        };
        assert!(budget(&tx, &rx, &most, d).unwrap().carries(&most));
    }
    let close = budget(&tx, &rx, &demand, 1e9).unwrap();
    let wide = Demand {
        bits_s: 1e9,
        ..demand
    };
    assert!(budget(&tx, &rx, &wide, 1e9).unwrap().margin > 1. && !close.carries(&wide));
}

#[test]
fn link_power_agrees_with_the_flux_in_view_and_never_exceeds_what_was_sent() {
    let r = receiver(V::zeros());
    let mut a = Archive::new(limits(64)).unwrap();
    still(&mut a, 10, V::new(FAR, 0., 0.), 0..=20);
    let hit = a
        .observe(EPOCH + 20 * S, Id(1), &r, 8)
        .unwrap()
        .delayed
        .view
        .hits[0]
        .clone();
    // The same megawatt, sent evenly in every direction.
    let tx = Transmitter {
        watts: 1e6,
        gain: 1.,
        hz: 1e9,
    };
    let rx = Listener {
        gain: 5e3,
        noise_k: 100.,
        bandwidth_hz: 1e4,
        loss: 1.,
    };
    let demand = Demand {
        bits_s: 10.,
        eb_n0: 2.,
    };
    let b = budget(&tx, &rx, &demand, hit.distance_m).unwrap();
    let wave = LIGHT_M_S / 1e9;
    let area = 5e3 * wave * wave / (4. * std::f64::consts::PI);
    assert!((b.received_w / (hit.flux_w_m2 * area) - 1.).abs() < 1e-12);
    assert_eq!(b.noise_w, BOLTZMANN_J_K * 100. * 1e4);
    let touching = budget(&Transmitter { hz: 1e6, ..tx }, &rx, &demand, 0.).unwrap();
    assert_eq!(touching.received_w, 1e6);
    let off = budget(&Transmitter { watts: 0., ..tx }, &rx, &demand, 1.).unwrap();
    assert!(off.supported_bits_s == 0. && !off.carries(&demand));
    assert_eq!(decibels(off.margin), f64::NEG_INFINITY);
    for n in -300..300 {
        let x = 1.37 * 10f64.powi(n);
        assert!((decibels(x) - 10. * x.log10()).abs() < 1e-12 * (1. + n.abs() as f64 * 10.));
    }
    let nan = f64::NAN;
    for (tx, rx, demand, d) in [
        (Transmitter { watts: -1., ..tx }, rx, demand, 1.),
        (Transmitter { gain: nan, ..tx }, rx, demand, 1.),
        (Transmitter { hz: 0., ..tx }, rx, demand, 1.),
        (tx, Listener { noise_k: 0., ..rx }, demand, 1.),
        (
            tx,
            Listener {
                bandwidth_hz: 0.,
                ..rx
            },
            demand,
            1.,
        ),
        (tx, Listener { loss: 0.5, ..rx }, demand, 1.),
        (
            tx,
            rx,
            Demand {
                eb_n0: 0.69,
                ..demand
            },
            1.,
        ),
        (
            tx,
            rx,
            Demand {
                bits_s: 0.,
                ..demand
            },
            1.,
        ),
        (tx, rx, demand, nan),
        (tx, rx, demand, -1.),
    ] {
        assert!(budget(&tx, &rx, &demand, d).is_err());
    }
}
