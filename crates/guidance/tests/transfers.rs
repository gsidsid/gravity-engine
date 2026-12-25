#![cfg(feature = "exploration")]
use gravity_dynamics::{Body, PointMass, coast, integrate};
use gravity_guidance::{
    Controller, Outcome, Trigger,
    exploration::Scenario,
    fleet::Context,
    transfers::{Axis, Cell, Fix, MISS, Query, Reason, Transfer, Windows},
};
use gravity_runtime::Id;
use gravity_spatial::{Rotation, Vec3};
use std::f64::consts::{PI, TAU};

const MU: f64 = 1e11;
const S: i64 = 1_000_000;
const ANY: u32 = u32::MAX;

fn circle(radius: f64, phase: f64, tilt: f64) -> Fix {
    let turn = Rotation::from_axis_angle(&Vec3::x_axis(), tilt);
    Fix {
        at_us: 0,
        r_m: turn * Vec3::new(phase.cos(), phase.sin(), 0.) * radius,
        v_m_s: turn * Vec3::new(-phase.sin(), phase.cos(), 0.) * (MU / radius).sqrt(),
    }
}
fn axis(from: i64, to: i64, count: u16) -> Axis {
    Axis {
        from_us: from * S,
        to_us: to * S,
        count,
    }
}
fn query(depart: Axis, arrive: Axis) -> Query {
    Query {
        depart,
        arrive,
        min_flight_us: S,
        max_flight_us: 100_000 * S,
        match_velocity: true,
        max_delta_v_m_s: 1e8,
        max_arrival_m_s: 1e8,
        clearance_m: 1.,
        keep: 4,
        refine_us: 1000,
    }
}
/// One departure at zero and one arrival, so the answer is one transfer unrefined.
fn single(from: Fix, to: Fix, flight_us: i64) -> Windows {
    let at = |t| Axis {
        from_us: t,
        to_us: t,
        count: 1,
    };
    query(at(0), at(flight_us))
        .search(MU, from, to, ANY)
        .unwrap()
}
/// Fly the departure state with the adaptive integrator, not the solver's conic.
fn flown(from: Fix, t: &Transfer) -> Body {
    let (r, v) = coast(
        MU,
        from.r_m.into(),
        from.v_m_s.into(),
        t.depart_us as f64 / 1e6,
    )
    .unwrap();
    integrate(
        Body {
            r_m: r.into(),
            v_m_s: Vec3::from(v) + t.departure_m_s,
            mass_kg: 1.,
        },
        &PointMass(MU),
        t.flight_us as f64 / 1e6,
        None,
        60,
    )
    .unwrap()
}

struct Random(u64);
impl Random {
    fn next(&mut self, low: f64, high: f64) -> f64 {
        self.0 = self.0.wrapping_add(0x9e37_79b9_7f4a_7c15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
        low + (high - low) * ((z ^ (z >> 31)) >> 11) as f64 / (1u64 << 53) as f64
    }
    fn unit(&mut self) -> Vec3 {
        let (z, a) = (self.next(-1., 1.), self.next(0., TAU));
        let r = (1. - z * z).sqrt();
        Vec3::new(r * a.cos(), r * a.sin(), z)
    }
}

/// A second Lambert solver, sharing no code or variables with the engine's. Bisects
/// Lagrange's time equation in the Lancaster-Blanchard variable x, then applies
/// Gooding's velocity formulas. `long` goes the other way around.
fn lagrange(r1: Vec3, r2: Vec3, seconds: f64, long: bool) -> (Vec3, Vec3) {
    let (n1, n2, c) = (r1.norm(), r2.norm(), (r2 - r1).norm());
    let s = (n1 + n2 + c) / 2.;
    let sign = if long { -1. } else { 1. };
    let q = sign * ((n1 * n2).sqrt() * (r1.angle(&r2) / 2.).cos() / s);
    let time = |x: f64| {
        let e = 1. - x * x;
        let a = s / 2. / e;
        if e > 0. {
            let alpha = 2. * x.acos();
            let beta = sign * 2. * ((s - c) / (2. * a)).sqrt().min(1.).asin();
            (a.powi(3) / MU).sqrt() * ((alpha - alpha.sin()) - (beta - beta.sin()))
        } else {
            let alpha = 2. * x.acosh();
            let beta = sign * 2. * ((c - s) / (2. * a)).sqrt().asinh();
            ((-a).powi(3) / MU).sqrt() * ((alpha.sinh() - alpha) - (beta.sinh() - beta))
        }
    };
    let (mut low, mut high) = (-1. + 1e-12, 1e6);
    for _ in 0..200 {
        let mid = (low + high) / 2.;
        if time(mid) > seconds {
            low = mid;
        } else {
            high = mid;
        }
    }
    let x = (low + high) / 2.;
    let y = (1. - q * q * (1. - x * x)).sqrt();
    let gamma = (MU * s / 2.).sqrt();
    let rho = (n1 - n2) / c;
    let sigma = (1. - rho * rho).max(0.).sqrt();
    let normal = r1.cross(&r2).normalize() * sign;
    let (e1, e2) = (r1 / n1, r2 / n2);
    let across = gamma * sigma * (y + q * x);
    (
        e1 * (gamma * ((q * y - x) - rho * (q * y + x)) / n1) + normal.cross(&e1) * (across / n1),
        e2 * (-gamma * ((q * y - x) + rho * (q * y + x)) / n2) + normal.cross(&e2) * (across / n2),
    )
}

#[test]
fn coplanar_circles_reach_the_hohmann_cost() {
    for (r1, r2, phase) in [(2e5, 3e5, 1.0_f64), (3e5, 2e5, -2.0), (2e5, 1.6e6, 2.5)] {
        let mean = (r1 + r2) / 2.;
        let first = (MU / r1).sqrt() * ((r2 / mean).sqrt() - 1.);
        let second = (MU / r2).sqrt() * (1. - (r1 / mean).sqrt());
        let (best, flight) = (first.abs() + second.abs(), PI * (mean.powi(3) / MU).sqrt());
        // One synodic period holds exactly one aligned departure.
        let rate = |r: f64| (MU / r.powi(3)).sqrt();
        let synodic = (TAU / (rate(r1) - rate(r2)).abs()).ceil() as i64;
        let depart = axis(0, synodic, 41);
        let arrive = axis(0, synodic + 2 * flight as i64, 61);
        let found = query(depart, arrive)
            .search(MU, circle(r1, 0., 0.), circle(r2, phase, 0.), ANY)
            .unwrap();
        let top = found.ranked[0];
        println!(
            "{r1:e} to {r2:e}: {best:.6} m/s in {flight:.1} s, found {:.9} above in {:.1} s, {} work",
            top.delta_v_m_s - best,
            top.flight_us as f64 / 1e6,
            found.work
        );
        assert!(found.complete && top.refined);
        // No pair of impulses beats Hohmann below a radius ratio of 11.94.
        for t in &found.ranked {
            assert!(t.delta_v_m_s > best - 1e-9);
        }
        assert!(top.delta_v_m_s < best + 1e-6);
        assert!((top.flight_us as f64 / 1e6 - flight).abs() < 1e-3 * flight);
    }
}

#[test]
fn planets_need_coasts_longer_than_one_propagation() {
    // Star and orbit sizes from the engine's system generator.
    let mu = 1.9e16;
    let planet = |radius: f64, phase: f64| Fix {
        at_us: 0,
        r_m: Vec3::new(phase.cos(), phase.sin(), 0.) * radius,
        v_m_s: Vec3::new(-phase.sin(), phase.cos(), 0.) * (mu / radius).sqrt(),
    };
    let (r1, r2) = (7.1e8, 2.3e9);
    let mean = (r1 + r2) / 2.;
    let best =
        (mu / r1).sqrt() * ((r2 / mean).sqrt() - 1.) + (mu / r2).sqrt() * (1. - (r1 / mean).sqrt());
    let day = 86_400;
    let q = Query {
        max_flight_us: 60 * day * S,
        ..query(axis(0, 20 * day, 21), axis(5 * day, 60 * day, 56))
    };
    let (from, to) = (planet(r1, 0.), planet(r2, 2.));
    let found = q.search(mu, from, to, ANY).unwrap();
    let top = found.ranked[0];
    let days = |us: i64| us as f64 / 86_400e6;
    println!(
        "leave day {:.2}, fly {:.2} days, {:.6} above {best:.3} m/s, miss {:.1e} m",
        days(top.depart_us),
        days(top.flight_us),
        top.delta_v_m_s - best,
        top.miss_m
    );
    assert!(top.flight_us > 7 * day * S && top.miss_m <= MISS * r2);
    assert!((-1e-9..1e-6).contains(&(top.delta_v_m_s - best)));
}

#[test]
fn seeded_cases_match_a_second_solver() {
    let mut rng = Random(88);
    let (mut tested, mut worst, mut opposed, mut open) = (0, 0_f64, 0, 0);
    for case in 0..2000 {
        let r1 = rng.unit() * rng.next(2e5, 1e6);
        let n2 = rng.next(2e5, 1e6);
        let r2 = if case % 4 == 0 {
            // From 0.1 down to 1e-6 radians short of the far side, in any plane.
            let off = 10_f64.powf(rng.next(-6., -1.));
            let side = r1.cross(&rng.unit()).normalize();
            opposed += 1;
            (-r1.normalize() * off.cos() + side * off.sin()) * n2
        } else {
            rng.unit() * n2
        };
        if r1.angle(&r2) < 0.05 {
            continue;
        }
        let half = PI * ((r1.norm() + n2).powi(3) / 8. / MU).sqrt();
        let flight_us = (rng.next(0.1, 1.9) * half * 1e6) as i64;
        let seconds = flight_us as f64 / 1e6;
        let v1 = rng.unit() * rng.next(100., 700.);
        // Choose the arrival state, then coast it back for the search's input.
        let end = rng.unit() * rng.next(100., 700.);
        let Ok((r0, v0)) = coast(MU, r2.into(), end.into(), -seconds) else {
            continue;
        };
        let from = Fix {
            at_us: 0,
            r_m: r1,
            v_m_s: v1,
        };
        let to = Fix {
            at_us: 0,
            r_m: r0.into(),
            v_m_s: v0.into(),
        };
        let (r2, end) = coast(MU, r0, v0, seconds).unwrap();
        let (r2, end) = (Vec3::from(r2), Vec3::from(end));
        let cost = |(a, b): (Vec3, Vec3)| (a - v1).norm() + (end - b).norm();
        let mut ways = [false, true].map(|long| lagrange(r1, r2, seconds, long));
        ways.sort_by(|a, b| cost(*a).total_cmp(&cost(*b)));
        let found = single(from, to, flight_us);
        let Some(t) = found.ranked.first() else {
            println!("case {case}: {:?}", found.cells);
            continue;
        };
        tested += 1;
        // Speed along a nearly undefined plane magnifies rounding by 1/sin(angle).
        let angle = r1.angle(&r2).sin();
        let scale = cost(ways[0]) / angle;
        let gap = (t.departure_m_s + v1 - ways[0].0)
            .norm()
            .max((end - t.arrival_m_s - ways[0].1).norm());
        worst = worst.max(gap / scale);
        if ways[0].0.norm() > (2. * MU / r1.norm()).sqrt() {
            open += 1;
        }
        assert!(gap < 1e-7 * scale, "case {case}: {gap} of {scale}");
    }
    println!("{tested} compared, {opposed} near opposite, {open} open paths, worst {worst:e}");
    assert!(tested > 1900 && open > 20);
}

#[test]
fn refined_inclined_window_arrives_and_beats_a_finer_grid() {
    let (from, to) = (circle(2e5, 0., 0.1), circle(3.2e5, 2., -0.25));
    let q = query(axis(0, 6000, 31), axis(300, 9000, 45));
    let found = q.search(MU, from, to, ANY).unwrap();
    let top = found.ranked[0];
    // Distance between the flown ship and the coasting target at arrival.
    let error = |t: &Transfer| {
        let seconds = t.arrive_us as f64 / 1e6;
        let (goal, _) = coast(MU, to.r_m.into(), to.v_m_s.into(), seconds).unwrap();
        (flown(from, t).r_m - Vec3::from(goal)).norm()
    };
    let fine = Query {
        refine_us: 0,
        ..query(axis(0, 6000, 241), axis(300, 9000, 271))
    }
    .search(MU, from, to, ANY)
    .unwrap();
    println!(
        "best {:.4} m/s, fine grid {:.4}, flown errors {:?} m",
        top.delta_v_m_s,
        fine.ranked[0].delta_v_m_s,
        found.ranked.iter().map(error).collect::<Vec<_>>()
    );
    assert!(top.refined && found.complete);
    assert!(top.delta_v_m_s <= fine.ranked[0].delta_v_m_s);
    assert!(found.ranked.is_sorted_by_key(|t| t.delta_v_m_s.to_bits()));
    for t in &found.ranked {
        assert!(error(t) < 0.001 && t.miss_m <= MISS * 3.2e5);
        assert!((t.departure_m_s.norm() + t.arrival_speed_m_s - t.delta_v_m_s).abs() < 1e-9);
    }
}

#[test]
fn an_exhausted_search_returns_a_marked_prefix() {
    let (from, to) = (circle(2e5, 0., 0.), circle(3e5, 1., 0.1));
    let q = query(axis(0, 5000, 12), axis(200, 8000, 15));
    let full = q.search(MU, from, to, ANY).unwrap();
    assert!(full.complete && !full.ranked.is_empty());
    assert_eq!(q.search(MU, from, to, full.work).unwrap(), full);
    let mut partial_windows = 0;
    for allowance in (0..full.work).step_by(97).chain([full.work - 1]) {
        let part = q.search(MU, from, to, allowance).unwrap();
        assert!(!part.complete && part.work <= allowance);
        assert_eq!(part, q.search(MU, from, to, allowance).unwrap());
        let seen = part
            .cells
            .iter()
            .position(|c| *c == Cell::Unsearched)
            .unwrap_or(part.cells.len());
        assert_eq!(part.cells[..seen], full.cells[..seen]);
        assert!(part.cells[seen..].iter().all(|c| *c == Cell::Unsearched));
        partial_windows += usize::from(!part.ranked.is_empty() && seen < full.cells.len());
    }
    assert!(partial_windows > 0);
    let none = q.search(MU, from, to, 0).unwrap();
    assert!(none.ranked.is_empty() && none.work == 0);
}

#[test]
fn every_rejection_names_its_reason() {
    let (from, to) = (circle(2e5, 0., 0.), circle(3e5, 1., 0.));
    let base = query(axis(0, 2000, 3), axis(500, 2500, 3));
    let cells = |q: Query| q.search(MU, from, to, ANY).unwrap();
    let first = |q: Query| cells(q).cells[0];
    assert!(matches!(first(base), Cell::Open { .. }));
    assert_eq!(cells(base).cells[6], Cell::Rejected(Reason::TooShort));
    let q = Query {
        max_flight_us: 400 * S,
        ..base
    };
    assert_eq!(first(q), Cell::Rejected(Reason::TooLong));
    let q = Query {
        max_delta_v_m_s: 1.,
        ..base
    };
    assert_eq!(first(q), Cell::Rejected(Reason::DeltaV));
    assert!(cells(q).ranked.is_empty());
    let q = Query {
        max_arrival_m_s: 1.,
        ..base
    };
    assert_eq!(first(q), Cell::Rejected(Reason::ArrivalSpeed));
    let q = Query {
        clearance_m: 1.99e5,
        ..base
    };
    assert!(cells(q).cells.contains(&Cell::Rejected(Reason::Clearance)));
    // The target sits exactly behind, then exactly ahead, of the primary.
    for phase in [PI, 0.] {
        let speed = (MU / 27e15_f64).sqrt();
        let flight = 900 * S;
        let target = circle(3e5, phase - speed * 900., 0.);
        let found = single(from, target, flight);
        assert_eq!(found.cells, [Cell::Rejected(Reason::InLine)]);
    }
}

#[test]
fn a_limit_above_the_best_window_finds_it_from_a_coarse_grid() {
    let (from, to) = (circle(2e5, 0., 0.), circle(3e5, 1., 0.));
    let mut q = query(axis(0, 5000, 9), axis(200, 8000, 11));
    let free = q.search(MU, from, to, ANY).unwrap().ranked[0];
    q.max_delta_v_m_s = free.delta_v_m_s + 0.01;
    let found = q.search(MU, from, to, ANY).unwrap();
    assert!(!found.cells.iter().any(|c| matches!(c, Cell::Open { .. })));
    assert!((found.ranked[0].delta_v_m_s - free.delta_v_m_s).abs() < 0.01);
    q.max_delta_v_m_s = free.delta_v_m_s - 0.01;
    let found = q.search(MU, from, to, ANY).unwrap();
    assert!(found.complete && found.ranked.is_empty());
}

#[test]
fn the_reported_lowest_point_matches_the_flown_path() {
    let mut rng = Random(7);
    let mut turned = 0;
    for _ in 0..200 {
        let from = circle(rng.next(2e5, 6e5), 0., 0.);
        let to = circle(rng.next(2e5, 6e5), rng.next(0., TAU), rng.next(-1., 1.));
        let at = |t| Axis {
            from_us: t,
            to_us: t,
            count: 1,
        };
        let found = Query {
            clearance_m: 5000.,
            ..query(at(0), at((rng.next(100., 3500.) * 1e6) as i64))
        }
        .search(MU, from, to, ANY)
        .unwrap();
        let Some(t) = found.ranked.first() else {
            continue;
        };
        let start = from.v_m_s + t.departure_m_s;
        let height = |dt: f64| {
            let (r, _) = coast(MU, from.r_m.into(), start.into(), dt).unwrap();
            Vec3::from(r).norm()
        };
        // Bracket the lowest sample, then narrow it down.
        let step = t.flight_us as f64 / 1e6 / 400.;
        let near = (0..=400)
            .min_by(|a, b| height(f64::from(*a) * step).total_cmp(&height(f64::from(*b) * step)))
            .unwrap();
        let (mut low, mut high) = (
            f64::from((near - 1).max(0)) * step,
            f64::from((near + 1).min(400)) * step,
        );
        for _ in 0..100 {
            let third = (high - low) / 3.;
            if height(low + third) < height(high - third) {
                high -= third;
            } else {
                low += third;
            }
        }
        let lowest = height((low + high) / 2.);
        assert!(
            (lowest - t.lowest_m).abs() < 0.01,
            "{lowest} {}",
            t.lowest_m
        );
        turned += u32::from(t.lowest_m < from.r_m.norm().min(to.r_m.norm()) - 1.);
    }
    println!("{turned} paths passed periapsis");
    assert!(turned > 30);
}

#[test]
fn a_ship_on_its_way_down_must_leave_before_it_is_too_low() {
    // Falls from 200 km to 40 km from the center and climbs back, once per orbit.
    let mut from = circle(2e5, 0., 0.);
    from.v_m_s *= (2. * 4e4 / 2.4e5_f64).sqrt();
    let period = TAU * (1.2e5_f64.powi(3) / MU).sqrt();
    let to = circle(3e5, 1., 0.);
    let q = Query {
        clearance_m: 1e5,
        refine_us: 0,
        ..query(axis(0, 2 * period as i64, 41), axis(6000, 6000, 1))
    };
    let found = q.search(MU, from, to, ANY).unwrap();
    let mut left = 0;
    for (row, cell) in found.cells.iter().enumerate() {
        let seconds = q.depart.at(row as u16) as f64 / 1e6;
        let lowest = (0..=200)
            .map(|i| {
                let dt = seconds * f64::from(i) / 200.;
                let (r, _) = coast(MU, from.r_m.into(), from.v_m_s.into(), dt).unwrap();
                Vec3::from(r).norm()
            })
            .fold(f64::MAX, f64::min);
        if lowest < 1e5 {
            assert_eq!(*cell, Cell::Rejected(Reason::Clearance), "{seconds}");
        } else {
            left += 1;
        }
    }
    println!("{left} of 41 departures come before the ship is too low");
    assert!((2..10).contains(&left) && !found.ranked.is_empty());
}

#[test]
fn bad_input_is_refused() {
    let (from, to) = (circle(2e5, 0., 0.), circle(3e5, 1., 0.));
    let good = query(axis(0, 2000, 3), axis(500, 2500, 3));
    good.search(MU, from, to, ANY).unwrap();
    let edits: [fn(&mut Query); 20] = [
        |q| q.depart.count = 0,
        |q| q.depart.count = 1,
        |q| q.depart.to_us = -1,
        |q| q.depart.from_us = -1,
        |q| q.arrive.to_us = i64::MAX,
        |q| (q.depart.from_us, q.depart.to_us) = (i64::MIN, i64::MAX),
        |q| (q.depart.count, q.arrive.count) = (300, 300),
        |q| (q.arrive.to_us, q.arrive.count) = (q.arrive.from_us + 1, 3),
        |q| q.min_flight_us = 0,
        |q| q.max_flight_us = q.min_flight_us - 1,
        |q| q.max_flight_us = i64::MAX,
        |q| q.max_delta_v_m_s = f64::NAN,
        |q| q.max_delta_v_m_s = -1.,
        |q| q.max_arrival_m_s = f64::INFINITY,
        |q| q.clearance_m = 0.,
        |q| q.clearance_m = f64::NAN,
        |q| q.keep = 0,
        |q| q.keep = 33,
        |q| q.refine_us = -1,
        |q| q.refine_us = i64::MAX,
    ];
    for (i, edit) in edits.iter().enumerate() {
        let mut q = good;
        edit(&mut q);
        assert!(q.search(MU, from, to, ANY).is_err(), "edit {i}");
    }
    for mu in [0., -1., f64::NAN, f64::INFINITY] {
        assert!(good.search(mu, from, to, ANY).is_err());
    }
    let states: [fn(&mut Fix); 7] = [
        |f| f.r_m = Vec3::zeros(),
        |f| f.r_m.x = f64::NAN,
        |f| f.v_m_s.y = f64::INFINITY,
        |f| f.v_m_s = Vec3::zeros(),
        |f| f.v_m_s = f.r_m * -1e-4,
        |f| f.at_us = 1,
        |f| f.at_us = i64::MIN,
    ];
    for edit in states {
        let mut bad = from;
        edit(&mut bad);
        assert!(good.search(MU, bad, to, ANY).is_err());
        assert!(good.search(MU, to, bad, ANY).is_err());
    }
}

#[test]
fn a_pilot_search_reads_only_its_observation() {
    let s: Scenario =
        serde_json::from_str(include_str!("../../../examples/exploration/convoy.json")).unwrap();
    let (domain, _) = s.world().unwrap();
    let view = domain.model.observe(1, 1).unwrap();
    let context = Context {
        actor: 1,
        generation: Id(4),
        rules: "rules".into(),
        content: "content".into(),
    };
    let handle = Id(view.contacts[0].handle);
    let now = view.ship.now();
    let job = |allowance| {
        Controller::new(Trigger::Once { at_us: now })
            .unwrap()
            .issue(context.cut(&view).unwrap(), now, None, allowance)
            .unwrap()
            .unwrap()
    };
    let at = |from: i64, to: i64, count| Axis {
        from_us: now + from * S,
        to_us: now + to * S,
        count,
    };
    let q = query(at(1, 600, 7), at(300, 1500, 9));
    let ready = |allowance| match q.solve(&job(allowance), &context, &view, handle) {
        gravity_guidance::Decision {
            outcome: Outcome::Ready(found),
            work,
            ..
        } => (found, work),
        other => panic!("{other:?}"),
    };
    let (found, work) = ready(100_000);
    assert!(found.complete && !found.ranked.is_empty() && work == found.work);
    // Running out keeps the partial answer, unlike an overrun charge.
    let (part, work) = ready(30);
    assert!(!part.complete && work <= 30);

    // An undisclosed vessel changes neither the view nor the answer.
    let mut shadow = domain.clone();
    let mut secret = shadow.model.ships[&2].clone();
    (secret.owner, secret.beacon_w) = (3, 1e19);
    secret.service.clear();
    shadow.model.ships.insert(53, secret);
    let same = shadow.model.observe(1, 1).unwrap();
    assert_eq!(
        q.solve(&job(100_000), &context, &same, handle).outcome,
        Outcome::Ready(found)
    );

    let missing = q.solve(&job(100_000), &context, &view, Id(u64::MAX));
    assert_eq!(missing.outcome, Outcome::Hold);
    let mut moved = view.clone();
    moved.contacts[0].r_m.x += 1.;
    let stale = q.solve(&job(100_000), &context, &moved, handle);
    assert_eq!(stale.outcome, Outcome::Rejected("stale observation".into()));
    let mut early = q;
    early.depart.from_us = now - 1;
    let early = early.solve(&job(100_000), &context, &view, handle);
    assert!(matches!(early.outcome, Outcome::Rejected(_)));
}
