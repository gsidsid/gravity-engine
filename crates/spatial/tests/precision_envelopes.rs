//! Measured operating ranges of the public frame API.
//!
//! Truth comes from a separate path: rotations with integer quaternions have exactly rational
//! matrices, and the kinematics are evaluated in double-double arithmetic (about 32 digits).
//! Limits come from `lift_with_bound` and `lower_with_bound`, which count operations. They are never
//! fitted to a measurement.
//! `cargo test --release -p gravity-spatial --test precision_envelopes -- --nocapture` prints the
//! tables published in docs/frame-precision.md.
use gravity_spatial::{ErrorBound, Frame, Motion, Point, Rotation, Vec3, rotation};

/// Unit roundoff of f64.
const U: f64 = f64::EPSILON / 2.;
/// Rotating by a normalized quaternion: normalization (8u) plus two nested cross products (24u).
const ROTATE: f64 = 32. * U;
/// Specification 14, "Representation changes": 1 mm and 0.01 mm/s for one local handoff.
const HANDOFF_M: f64 = 1e-3;
const HANDOFF_M_S: f64 = 1e-5;
const SEED: u64 = 0x4752_4156_4954_5931;

// ---- Independent truth -------------------------------------------------------------------------

#[derive(Copy, Clone, Debug)]
struct Dd(f64, f64);

impl Dd {
    fn sum(a: f64, b: f64) -> Self {
        let s = a + b;
        let t = s - a;
        Dd(s, (a - (s - t)) + (b - t))
    }
    fn add(self, o: Self) -> Self {
        let (s, t) = (Self::sum(self.0, o.0), Self::sum(self.1, o.1));
        let s = Self::sum(s.0, s.1 + t.0);
        Self::sum(s.0, s.1 + t.1)
    }
    fn neg(self) -> Self {
        Dd(-self.0, -self.1)
    }
    fn mul(self, o: Self) -> Self {
        let p = self.0 * o.0;
        let e = self.0.mul_add(o.0, -p) + (self.0 * o.1 + self.1 * o.0);
        Self::sum(p, e)
    }
    fn div(self, n: f64) -> Self {
        let q = self.0 / n;
        let r = self.add(Dd(q, 0.).mul(Dd(n, 0.)).neg());
        Self::sum(q, (r.0 + r.1) / n)
    }
}

type D3 = [Dd; 3];

fn exact(v: Vec3) -> D3 {
    [Dd(v.x, 0.), Dd(v.y, 0.), Dd(v.z, 0.)]
}
fn add(a: D3, b: D3) -> D3 {
    std::array::from_fn(|i| a[i].add(b[i]))
}
fn sub(a: D3, b: D3) -> D3 {
    std::array::from_fn(|i| a[i].add(b[i].neg()))
}
fn cross(a: D3, b: D3) -> D3 {
    std::array::from_fn(|i| {
        let (j, k) = ((i + 1) % 3, (i + 2) % 3);
        a[j].mul(b[k]).add(a[k].mul(b[j]).neg())
    })
}
/// Distance between the truth and an observed f64 vector.
fn gap(truth: D3, seen: Vec3) -> f64 {
    let d = sub(truth, exact(seen));
    Vec3::new(d[0].0, d[1].0, d[2].0).norm()
}

/// Integer quaternion `[w, x, y, z]`. Its rotation matrix is `integers / norm²`.
#[derive(Copy, Clone, Debug)]
struct Spin([i64; 4]);

impl Spin {
    fn matrix(self) -> ([[i64; 3]; 3], i64) {
        let [a, b, c, d] = self.0;
        (
            [
                [
                    a * a + b * b - c * c - d * d,
                    2 * (b * c - a * d),
                    2 * (b * d + a * c),
                ],
                [
                    2 * (b * c + a * d),
                    a * a - b * b + c * c - d * d,
                    2 * (c * d - a * b),
                ],
                [
                    2 * (b * d - a * c),
                    2 * (c * d + a * b),
                    a * a - b * b - c * c + d * d,
                ],
            ],
            a * a + b * b + c * c + d * d,
        )
    }
    fn apply(self, v: D3, inverse: bool) -> D3 {
        let (m, n) = self.matrix();
        std::array::from_fn(|i| {
            (0..3)
                .fold(Dd(0., 0.), |sum, j| {
                    let k = if inverse { m[j][i] } else { m[i][j] };
                    sum.add(v[j].mul(Dd(k as f64, 0.)))
                })
                .div(n as f64)
        })
    }
    fn quaternion(self) -> Rotation {
        let [w, x, y, z] = self.0.map(|v| v as f64);
        rotation([x, y, z, w]).unwrap()
    }
}

fn limit(position_m: f64, velocity_m_s: f64) -> ErrorBound {
    ErrorBound {
        position_m,
        velocity_m_s,
    }
}

/// A frame under test together with its exact rotation.
#[derive(Copy, Clone, Debug)]
struct Case {
    frame: Frame,
    spin: Spin,
}

impl Case {
    fn lift(&self, x: D3, u: D3) -> (D3, D3) {
        let arm = self.spin.apply(x, false);
        let o = &self.frame.origin;
        (
            add(exact(o.position_m.coords), arm),
            add(
                add(exact(o.velocity_m_s), self.spin.apply(u, false)),
                cross(exact(self.frame.omega_rad_s), arm),
            ),
        )
    }
    fn lower(&self, p: D3, v: D3) -> (D3, D3) {
        let o = &self.frame.origin;
        let arm = sub(p, exact(o.position_m.coords));
        let rate = sub(
            sub(v, exact(o.velocity_m_s)),
            cross(exact(self.frame.omega_rad_s), arm),
        );
        (self.spin.apply(arm, true), self.spin.apply(rate, true))
    }
    fn local(&self, x: Vec3, u: Vec3) -> Motion {
        Motion {
            frame: self.frame.id,
            at_us: self.frame.origin.at_us,
            position_m: x.into(),
            velocity_m_s: u,
        }
    }
    /// The library's own limits, `(m, m/s)`. Every check below holds them against the truth.
    fn lift_limit(&self, s: &Motion, (ep, ev): (f64, f64)) -> (f64, f64) {
        let (state, bound) = self.frame.lift_with_bound(*s, limit(ep, ev)).unwrap();
        assert_eq!(state, self.frame.lift(*s).unwrap());
        (bound.position_m, bound.velocity_m_s)
    }
    fn lower_limit(&self, s: &Motion, (ep, ev): (f64, f64)) -> (f64, f64) {
        let (state, bound) = self.frame.lower_with_bound(*s, limit(ep, ev)).unwrap();
        assert_eq!(state, self.frame.lower(*s).unwrap());
        (bound.position_m, bound.velocity_m_s)
    }
}

// ---- Seeded inputs -----------------------------------------------------------------------------

struct Rng(u64);

impl Rng {
    fn next(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9e37_79b9_7f4a_7c15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
        z ^ (z >> 31)
    }
    fn unit(&mut self) -> f64 {
        (self.next() >> 11) as f64 * U
    }
    fn vector(&mut self, length: f64) -> Vec3 {
        loop {
            let v = Vec3::from_fn(|_, _| 2. * self.unit() - 1.);
            if (0.1..=1.).contains(&v.norm()) {
                return v.normalize() * length;
            }
        }
    }
    fn spin(&mut self) -> Spin {
        loop {
            let q = std::array::from_fn(|_| (self.next() % 19) as i64 - 9);
            if q != [0; 4] {
                return Spin(q);
            }
        }
    }
    /// Child frame `id` of `parent` with the given origin distance, origin speed and spin rate.
    fn case(&mut self, id: u64, parent: u64, [o, v, w]: [f64; 3]) -> Case {
        let spin = self.spin();
        Case {
            frame: Frame {
                id,
                origin: Motion {
                    frame: parent,
                    at_us: 9_007_199_254_740_993,
                    position_m: self.vector(o).into(),
                    velocity_m_s: self.vector(v),
                },
                child_to_parent: spin.quaternion(),
                omega_rad_s: self.vector(w),
                acceleration_m_s2: Vec3::zeros(),
            },
            spin,
        }
    }
}

fn raise(worst: &mut (f64, f64), seen: (f64, f64)) {
    *worst = (worst.0.max(seen.0), worst.1.max(seen.1));
}

fn assert_within(seen: (f64, f64), limit: (f64, f64), context: &dyn std::fmt::Debug) {
    assert!(
        seen.0 <= limit.0 && seen.1 <= limit.1,
        "error {seen:?} exceeds derived limit {limit:?}: {context:?}"
    );
}

// ---- Checks ------------------------------------------------------------------------------------

/// The oracle itself, against pure integer arithmetic that needs no rounding at all.
#[test]
fn oracle_agrees_with_integer_arithmetic() {
    let mut rng = Rng(SEED);
    for _ in 0..2_000 {
        let mut case = rng.case(2, 1, [1., 1., 1.]);
        let (m, n) = case.spin.matrix();
        let mut int = |span: i64| -> [i64; 3] {
            std::array::from_fn(|_| (rng.next() % (2 * span as u64 + 1)) as i64 - span)
        };
        let (o, v, w, x, u) = (
            int(1 << 50),
            int(1 << 40),
            int(64),
            int(1 << 20),
            int(1 << 20),
        );
        let float = |a: [i64; 3]| Vec3::new(a[0] as f64, a[1] as f64, a[2] as f64);
        case.frame.origin.position_m = float(o).into();
        case.frame.origin.velocity_m_s = float(v);
        case.frame.omega_rad_s = float(w);
        // Multiples of n make every rotated component an integer.
        let turn = |a: [i64; 3]| -> [i64; 3] {
            std::array::from_fn(|i| (0..3).map(|j| m[i][j] * a[j]).sum())
        };
        let (arm, rate) = (turn(x), turn(u));
        let scaled = |a: [i64; 3]| exact(float(a.map(|k| k * n)));
        let (p, q) = case.lift(scaled(x), scaled(u));
        for i in 0..3 {
            let (j, k) = ((i + 1) % 3, (i + 2) % 3);
            let whole = |d: Dd| d.0 as i128 + d.1 as i128;
            assert_eq!(whole(p[i]), (o[i] + arm[i]) as i128);
            assert_eq!(
                whole(q[i]),
                (v[i] + rate[i] + w[j] * arm[k] - w[k] * arm[j]) as i128
            );
        }
    }
}

/// One change of parent, there and back, at every origin and arm scale.
#[test]
fn single_change_of_parent() {
    let mut rng = Rng(SEED);
    println!("\nOne change of parent. Worst of 2,000 cases per row.");
    println!(
        "| origin m | arm m | lift m | lift m/s | return m | return m/s | return m relative to arm | share of limit |"
    );
    println!("| --- | --- | --- | --- | --- | --- | --- | --- |");
    for origin in [0., 1e3, 1e6, 1e9, 1e12, 1e13, 1e15, 1e18] {
        for arm in [1., 1e3, 1e6, 1e9] {
            let (mut up, mut back, mut share) = ((0., 0.), (0., 0.), 0f64);
            for k in 0..2_000 {
                let w = [0., 7.292e-5, 0.1, 10.][k % 4];
                let case = rng.case(2, 1, [origin, 3e4, w]);
                let start = case.local(rng.vector(arm), rng.vector(1e3));
                let truth = (exact(start.position_m.coords), exact(start.velocity_m_s));
                let (p, v) = case.lift(truth.0, truth.1);
                let lifted = case.frame.lift(start).unwrap();
                let seen = (
                    gap(p, lifted.position_m.coords),
                    gap(v, lifted.velocity_m_s),
                );
                let limit = case.lift_limit(&start, (0., 0.));
                assert_within(seen, limit, &case);
                raise(&mut up, seen);

                let end = case.frame.lower(lifted).unwrap();
                // Lowering is accurate for the state it was given. The loss is in storing that state.
                let (x, u) =
                    case.lower(exact(lifted.position_m.coords), exact(lifted.velocity_m_s));
                let own = (gap(x, end.position_m.coords), gap(u, end.velocity_m_s));
                assert_within(own, case.lower_limit(&lifted, (0., 0.)), &case);
                let seen = (
                    gap(truth.0, end.position_m.coords),
                    gap(truth.1, end.velocity_m_s),
                );
                let limit = case.lower_limit(&lifted, limit);
                assert_within(seen, limit, &case);
                raise(&mut back, seen);
                share = share.max(seen.0 / limit.0).max(seen.1 / limit.1);
            }
            // A bound far above every error would be safe and useless.
            assert!(share > 0.05, "origin {origin:e} arm {arm:e}: {share}");
            println!(
                "| {origin:.0e} | {arm:.0e} | {:.1e} | {:.1e} | {:.1e} | {:.1e} | {:.1e} | {share:.2} |",
                up.0,
                up.1,
                back.0,
                back.1,
                back.0 / arm
            );
        }
    }
}

/// The published range holds the specification's handoff budget. The same check trips beyond it.
#[test]
fn handoff_budget_holds_in_range_and_fails_outside() {
    let worst = |origin: f64, arm: f64, w: f64| {
        let mut rng = Rng(SEED);
        let mut worst = (0., 0.);
        for _ in 0..4_000 {
            let case = rng.case(2, 1, [origin, 3e4, w]);
            let start = case.local(rng.vector(arm), rng.vector(1e3));
            let end = case.frame.lower(case.frame.lift(start).unwrap()).unwrap();
            raise(
                &mut worst,
                (
                    (end.position_m - start.position_m).norm(),
                    (end.velocity_m_s - start.velocity_m_s).norm(),
                ),
            );
        }
        worst
    };
    let fits = |(p, v): (f64, f64)| p <= HANDOFF_M && v <= HANDOFF_M_S;
    // The published corner is guaranteed by the derived limit, not only by samples.
    let mut rng = Rng(SEED);
    for _ in 0..1_000 {
        let case = rng.case(2, 1, [4e12, 3e4, 0.01]);
        let start = case.local(rng.vector(1e10), rng.vector(1e3));
        let up = case.lift_limit(&start, (0., 0.));
        let limit = case.lower_limit(&case.frame.lift(start).unwrap(), up);
        assert!(fits(limit), "published corner is not guaranteed: {limit:?}");
    }
    println!("\nHandoff budget, 1 mm and 0.01 mm/s. Worst of 4,000 returns.");
    println!(
        "| origin m | arm m | spin rad/s | m | m/s | within budget |\n| --- | --- | --- | --- | --- | --- |"
    );
    for (origin, arm, w, expected) in [
        (1e12, 1e6, 7.292e-5, true),
        (4e12, 1e10, 0.01, true),
        (1e14, 1e6, 7.292e-5, false),
        // A fast spin turns an acceptable position error into an unacceptable velocity error.
        (1e10, 1e3, 1., true),
        (1e12, 1e3, 1., false),
        // Neither origin nor spin matters once the arm itself is too long.
        (0., 1e11, 0., true),
        (0., 1e14, 0., false),
    ] {
        let seen = worst(origin, arm, w);
        println!(
            "| {origin:.0e} | {arm:.0e} | {w} | {:.1e} | {:.1e} | {} |",
            seen.0,
            seen.1,
            fits(seen)
        );
        assert_eq!(
            fits(seen),
            expected,
            "origin {origin:e} arm {arm:e} spin {w}: {seen:?}"
        );
    }
}

/// Turret on a ship, near a moon, near a planet, in a system frame.
#[test]
fn nested_parents_and_shortest_route() {
    const CHAIN: [[f64; 3]; 4] = [
        [1.5e11, 3e4, 7.292e-5],
        [4e8, 1e3, 2.7e-6],
        [2e6, 1.6e3, 0.05],
        [20., 1., 1.],
    ];
    let mut rng = Rng(SEED);
    let mut lifted = [(0., 0.); 4];
    let mut returned = [(0., 0.); 4];
    for _ in 0..2_000 {
        // chain[0] is a child of the system frame 1. chain[3] is the turret, frame 5.
        let chain: [Case; 4] =
            std::array::from_fn(|i| rng.case(i as u64 + 2, i as u64 + 1, CHAIN[i]));
        let start = chain[3].local(rng.vector(1.), rng.vector(10.));
        let origin = (exact(start.position_m.coords), exact(start.velocity_m_s));
        let (mut state, mut truth, mut limit) = (start, origin, (0., 0.));
        for hops in 0..4 {
            let case = &chain[3 - hops];
            limit = case.lift_limit(&state, limit);
            truth = case.lift(truth.0, truth.1);
            state = case.frame.lift(state).unwrap();
            let seen = (
                gap(truth.0, state.position_m.coords),
                gap(truth.1, state.velocity_m_s),
            );
            assert_within(seen, limit, case);
            raise(&mut lifted[hops], seen);

            // Turn around at this ancestor and descend all the way back to the turret.
            let (mut down, mut slack) = (state, limit);
            for case in &chain[3 - hops..] {
                slack = case.lower_limit(&down, slack);
                down = case.frame.lower(down).unwrap();
            }
            let seen = (
                gap(origin.0, down.position_m.coords),
                gap(origin.1, down.velocity_m_s),
            );
            assert_within(seen, slack, &chain);
            raise(&mut returned[hops], seen);
        }
    }
    println!("\nNested parents, 1 m from a turret. Worst of 2,000 chains.");
    println!(
        "| turned around at | in that frame m | m/s | back at turret m | m/s |\n| --- | --- | --- | --- | --- |"
    );
    for (i, name) in ["ship", "moon", "planet", "system"].iter().enumerate() {
        println!(
            "| {name} | {:.1e} | {:.1e} | {:.1e} | {:.1e} |",
            lifted[i].0, lifted[i].1, returned[i].0, returned[i].1
        );
    }
    // Going through the nearest common ancestor has to be worth it, by orders of magnitude.
    assert!(returned[3].0 > 1e3 * returned[0].0);
}

/// Repeated handoffs between two siblings at one instant, against the unchanged truth.
#[test]
fn repeated_handoffs_accumulate_within_limits() {
    println!(
        "\nRepeated handoffs between siblings 100 m apart, spin 0.01 rad/s. Worst of 20 pairs."
    );
    println!(
        "| origin m | 1 cycle m | 100 cycles m | 10,000 cycles m | 10,000 cycles m/s |\n| --- | --- | --- | --- | --- |"
    );
    for origin in [1e6, 1e9, 1e12] {
        let mut rng = Rng(SEED);
        let mut marks = [(0., 0.); 3];
        for _ in 0..20 {
            let a = rng.case(2, 1, [origin, 7.8e3, 0.01]);
            let mut b = rng.case(3, 1, [origin, 7.8e3, 0.01]);
            b.frame.origin.position_m = a.frame.origin.position_m + rng.vector(100.);
            b.frame.origin.velocity_m_s = a.frame.origin.velocity_m_s + rng.vector(1.);
            let start = a.local(rng.vector(10.), rng.vector(1.));
            let truth = (exact(start.position_m.coords), exact(start.velocity_m_s));
            let (mut state, mut limit) = (start, (0., 0.));
            for cycle in 1..=10_000 {
                for (from, to) in [(&a, &b), (&b, &a)] {
                    limit = from.lift_limit(&state, limit);
                    state = from.frame.lift(state).unwrap();
                    limit = to.lower_limit(&state, limit);
                    state = to.frame.lower(state).unwrap();
                }
                if let Some(i) = [1, 100, 10_000].iter().position(|&c| c == cycle) {
                    let seen = (
                        gap(truth.0, state.position_m.coords),
                        gap(truth.1, state.velocity_m_s),
                    );
                    assert_within(seen, limit, &(cycle, a, b));
                    raise(&mut marks[i], seen);
                }
            }
        }
        println!(
            "| {origin:.0e} | {:.1e} | {:.1e} | {:.1e} | {:.1e} |",
            marks[0].0, marks[1].0, marks[2].0, marks[2].1
        );
    }
}

/// Lifted velocity must be the time derivative of lifted position, and likewise acceleration.
#[test]
fn lifted_states_are_consistent_in_time() {
    // Prescribed motion sampled at an integer offset from a common epoch.
    #[derive(Debug)]
    struct Path {
        at: Case,
        accel: Vec3,
        x: Vec3,
        u: Vec3,
    }
    impl Path {
        fn sample(&self, us: i64) -> Motion {
            let t = us as f64 * 1e-6;
            let mut case = self.at;
            let o = &mut case.frame.origin;
            o.at_us += us;
            o.position_m += o.velocity_m_s * t + self.accel * (t * t / 2.);
            o.velocity_m_s += self.accel * t;
            case.frame.acceleration_m_s2 = self.accel;
            case.frame.child_to_parent =
                Rotation::from_scaled_axis(case.frame.omega_rad_s * t) * case.frame.child_to_parent;
            case.frame
                .lift(case.local(self.x + self.u * t, self.u))
                .unwrap()
        }
    }
    println!("\nCentral differences of lifted states. Worst of 500 paths, 100 m arm, 0.2 rad/s.");
    println!(
        "| origin m | half step s | velocity gap m/s | acceleration gap m/s² |\n| --- | --- | --- | --- |"
    );
    for origin in [1e3, 1e9, 1e12] {
        for half_us in [500_000, 15_625, 1_000] {
            let h = half_us as f64 * 1e-6;
            let mut rng = Rng(SEED);
            let mut worst = (0., 0.);
            for _ in 0..500 {
                let path = Path {
                    at: rng.case(2, 1, [origin, 7.8e3, 0.2]),
                    accel: rng.vector(9.8),
                    x: rng.vector(100.),
                    u: rng.vector(5.),
                };
                let (before, now, after) =
                    (path.sample(-half_us), path.sample(0), path.sample(half_us));
                assert_eq!(after.at_us - before.at_us, 2 * half_us);
                let w = path.at.frame.omega_rad_s;
                let arm = path.at.frame.child_to_parent * path.x;
                let rate = path.at.frame.child_to_parent * path.u;
                let accel = path.accel + 2. * w.cross(&rate) + w.cross(&w.cross(&arm));
                let seen = (
                    ((after.position_m - before.position_m) / (2. * h) - now.velocity_m_s).norm(),
                    ((after.velocity_m_s - before.velocity_m_s) / (2. * h) - accel).norm(),
                );
                // Truncation from the third and fourth derivatives, then rounding divided by h.
                let (w, x, u) = (w.norm(), 100. + 5. * h, 5.);
                let round_p = 8. * U * (origin + 7.8e3 * h + 9.8 * h * h) + 4. * ROTATE * x;
                let round_v = 8. * U * (7.8e3 + 9.8 * h) + 4. * ROTATE * (u + w * x);
                let limit = (
                    h * h / 6. * (3. * w.powi(2) * u + w.powi(3) * x) + round_p / h + round_v,
                    h * h / 6. * (4. * w.powi(3) * u + w.powi(4) * x) + round_v / h + 8. * U * 9.8,
                );
                assert_within(seen, limit, &path);
                raise(&mut worst, seen);
            }
            println!("| {origin:.0e} | {h} | {:.1e} | {:.1e} |", worst.0, worst.1);
        }
    }
}

/// Epochs are compared as integers, including where f64 can no longer tell them apart.
#[test]
fn epochs_are_exact_over_the_whole_range() {
    let mut rng = Rng(SEED);
    let base = rng.case(2, 1, [7e6, 7.8e3, 1e-3]);
    let edge = 1i64 << 53;
    assert_eq!(edge as f64, (edge + 1) as f64);
    for at_us in [i64::MIN, -edge - 1, -1, 0, 1, edge, edge + 1, i64::MAX] {
        let mut case = base;
        case.frame.origin.at_us = at_us;
        let local = case.local(rng.vector(10.), rng.vector(1.));
        let lifted = case.frame.lift(local).unwrap();
        assert_eq!((lifted.at_us, lifted.frame), (at_us, 1));
        assert_eq!(case.frame.lower(lifted).unwrap().at_us, at_us);
        for wrong in [at_us.checked_sub(1), at_us.checked_add(1)]
            .into_iter()
            .flatten()
        {
            assert!(
                case.frame
                    .lift(Motion {
                        at_us: wrong,
                        ..local
                    })
                    .is_err()
            );
            assert!(
                case.frame
                    .lower(Motion {
                        at_us: wrong,
                        ..lifted
                    })
                    .is_err()
            );
            assert!(
                lifted
                    .render_relative(&Motion {
                        at_us: wrong,
                        ..lifted
                    })
                    .is_err()
            );
        }
    }
    // What the check prevents: relabelling a state by 1 µs at orbital speed costs over 1 mm.
    let slip = base.frame.origin.velocity_m_s.norm() * 1e-6;
    assert!(slip > HANDOFF_M, "{slip}");
}

/// Magnitudes across the f64 range. Every result is finite and accurate, or a typed refusal.
#[test]
fn extremes_are_accurate_or_refused_and_replay_identically() {
    // Lengths and speeds enter linearly, so truth is evaluated after an exact power-of-two scaling.
    let sweep = |low: f64, high: f64| {
        let mut rng = Rng(SEED);
        let (mut good, mut refused, mut digest) = (0u32, 0u32, 0xcbf2_9ce4_8422_2325u64);
        for _ in 0..50_000 {
            let mut size = || 10f64.powf(low + (high - low) * rng.unit());
            let (o, v, x, u) = (size(), size(), size(), size());
            let w = 10f64.powf(12. * rng.unit() - 9.);
            let case = rng.case(2, 1, [o, v, w]);
            let start = case.local(rng.vector(x), rng.vector(u));
            match case.frame.lift(start) {
                Ok(seen) => {
                    seen.validate().unwrap();
                    let k = 2f64.powi(if high > 200. { -600 } else { 0 });
                    let mut small = case;
                    small.frame.origin.position_m *= k;
                    small.frame.origin.velocity_m_s *= k;
                    let from = small.local(start.position_m.coords * k, start.velocity_m_s * k);
                    let (p, q) =
                        small.lift(exact(from.position_m.coords), exact(from.velocity_m_s));
                    let error = (
                        gap(p, seen.position_m.coords * k),
                        gap(q, seen.velocity_m_s * k),
                    );
                    assert_within(
                        error,
                        {
                            let limit = case.lift_limit(&start, (0., 0.));
                            (limit.0 * k, limit.1 * k)
                        },
                        &(case, start),
                    );
                    good += 1;
                    for value in seen.position_m.iter().chain(seen.velocity_m_s.iter()) {
                        digest = (digest ^ value.to_bits()).wrapping_mul(0x100_0000_01b3);
                    }
                }
                Err(reason) => {
                    assert_eq!(reason, "nonfinite motion");
                    // Refusal is only legitimate when some term really approaches the f64 limit.
                    assert!(o.max(v).max(x).max(u).max(w * x) > f64::MAX / 16.);
                    refused += 1;
                }
            }
        }
        (good, refused, digest)
    };
    println!("\nExtremes, 50,000 seeded frames per row, spin 1e-9 to 1e3 rad/s.");
    println!("| magnitudes | accurate | refused | digest |\n| --- | --- | --- | --- |");
    for (low, high) in [(-100., 100.), (300., 308.2)] {
        let first = sweep(low, high);
        assert_eq!(first, sweep(low, high), "replay diverged");
        println!(
            "| 1e{low} to 1e{high} | {} | {} | {:016x} |",
            first.0, first.1, first.2
        );
        assert_eq!(first.1 > 0, high > 300., "{first:?}");
        assert!(first.0 > 0);
    }
}

#[test]
fn malformed_and_overflowing_inputs_are_refused() {
    let case = Rng(SEED).case(2, 1, [1e9, 1e3, 0.1]);
    let good = case.local(Vec3::new(1., 2., 3.), Vec3::new(4., 5., 6.));
    let lifted = case.frame.lift(good).unwrap();
    for bad in [f64::NAN, f64::INFINITY, f64::NEG_INFINITY] {
        for axis in 0..3 {
            let (mut p, mut v, mut spin, mut accel, mut origin) = (good, good, case, case, case);
            p.position_m[axis] = bad;
            v.velocity_m_s[axis] = bad;
            spin.frame.omega_rad_s[axis] = bad;
            accel.frame.acceleration_m_s2[axis] = bad;
            origin.frame.origin.position_m[axis] = bad;
            assert!(case.frame.lift(p).is_err() && case.frame.lift(v).is_err());
            for frame in [spin.frame, accel.frame, origin.frame] {
                assert!(frame.lift(good).is_err() && frame.lower(lifted).is_err());
            }
        }
    }
    // Finite operands whose sum, difference or cross product is not representable.
    let mut far = case;
    far.frame.child_to_parent = Rotation::identity();
    far.frame.origin.position_m = Point::new(f64::MAX, 0., 0.);
    assert!(
        far.frame
            .lift(far.local(Vec3::x() * f64::MAX, Vec3::zeros()))
            .is_err()
    );
    let opposite = Motion {
        position_m: Point::new(-f64::MAX, 0., 0.),
        ..lifted
    };
    assert!(far.frame.lower(opposite).is_err());
    let mut fast = case;
    fast.frame.omega_rad_s = Vec3::z() * 1e200;
    assert!(
        fast.frame
            .lift(fast.local(Vec3::x() * 1e200, Vec3::zeros()))
            .is_err()
    );
    // Identity: wrong frame, or a frame that is its own parent.
    assert!(case.frame.lift(lifted).is_err() && case.frame.lower(good).is_err());
    let mut own = case;
    own.frame.origin.frame = 2;
    assert!(own.frame.lift(good).is_err());
    for q in [
        [0.; 4],
        [1e-13, 0., 0., 0.],
        [1e200, 0., 0., 0.],
        [f64::NAN, 0., 0., 1.],
    ] {
        assert!(rotation(q).is_err());
    }
}

/// The norm guard admits long products of rotations and nothing that costs much more than they do.
#[test]
fn rotation_guard_edge_is_bounded() {
    let mut rng = Rng(SEED);
    let mut worst = 0f64;
    for k in 0..4_000 {
        let mut case = rng.case(2, 1, [0., 0., 0.]);
        let sign = if k % 2 == 0 { 1. } else { -1. };
        let stretch =
            |d: f64| Rotation::new_unchecked(case.spin.quaternion().into_inner() * (1. + sign * d));
        let start = case.local(rng.vector(1.), Vec3::zeros());
        case.frame.child_to_parent = stretch(1.1e-14);
        assert!(case.frame.lift(start).is_err());
        case.frame.child_to_parent = stretch(0.9e-14);
        let up = case.lift_limit(&start, (0., 0.));
        let lifted = case.frame.lift(start).unwrap();
        let end = case.frame.lower(lifted).unwrap();
        let error = (end.position_m - start.position_m).norm();
        assert!(error <= case.lower_limit(&lifted, up).0);
        worst = worst.max(error);
    }
    println!(
        "\nQuaternion norm at 0.9e-14 from one: return error {worst:.1e} of the arm, 1 mm at {:.1e} m",
        HANDOFF_M / worst
    );
    assert!(HANDOFF_M / worst > 1e10, "{worst:e}");
    // A chain of 256 rotations that nobody renormalized is still accepted.
    for _ in 0..1_000 {
        let mut case = rng.case(2, 1, [0., 0., 0.]);
        for _ in 0..255 {
            case.frame.child_to_parent *= rng.spin().quaternion();
        }
        let start = case.local(rng.vector(1.), Vec3::zeros());
        case.frame.lift(start).unwrap();
    }
}

/// `lift` succeeds when the origin absorbs a detail. The bound says that it happened.
#[test]
fn absorbed_detail_is_reported_by_the_bound() {
    let mut case = Rng(SEED).case(2, 1, [0., 0., 0.]);
    case.frame.child_to_parent = Rotation::identity();
    let start = case.local(Vec3::x(), Vec3::zeros());
    let recovered = |x: f64| {
        let mut far = case.frame;
        far.origin.position_m = Point::new(x, 0., 0.);
        let (up, bound) = far.lift_with_bound(start, ErrorBound::default()).unwrap();
        let (down, bound) = far.lower_with_bound(up, bound).unwrap();
        (down.position_m.x, bound.position_m)
    };
    let (kept, bound) = recovered(2f64.powi(52));
    assert!(kept == 1. && bound < 1., "{bound}");
    let (lost, bound) = recovered(2f64.powi(54));
    assert!(lost == 0. && bound >= 1., "{bound}");
}

/// A bound that cannot be trusted is refused, and so is a bound that cannot be represented.
#[test]
fn malformed_bounds_are_refused() {
    let case = Rng(SEED).case(2, 1, [1e9, 1e3, 0.1]);
    let start = case.local(Vec3::x(), Vec3::y());
    let lifted = case.frame.lift(start).unwrap();
    for bad in [f64::NAN, f64::INFINITY, -1e-9] {
        for input in [limit(bad, 0.), limit(0., bad)] {
            assert!(case.frame.lift_with_bound(start, input).is_err());
            assert!(case.frame.lower_with_bound(lifted, input).is_err());
        }
    }
    let mut fast = case;
    fast.frame.omega_rad_s = Vec3::z() * 1e3;
    assert!(
        fast.frame
            .lift_with_bound(start, limit(f64::MAX / 10., 0.))
            .is_err()
    );
    // Invalid states are refused as they are without a bound.
    assert!(
        case.frame
            .lift_with_bound(lifted, ErrorBound::default())
            .is_err()
    );
    assert!(
        case.frame
            .lower_with_bound(start, ErrorBound::default())
            .is_err()
    );
}

/// The limits are sharp enough to notice each term of the kinematics going missing.
#[test]
fn limits_reject_wrong_kinematics() {
    let mut rng = Rng(SEED);
    // A half turn is its own inverse, so the mirrored rotation below would be correct for it.
    let case = loop {
        let case = rng.case(2, 1, [1e9, 3e4, 1e-3]);
        if case.spin.0[0] != 0 && case.spin.0[1..] != [0; 3] {
            break case;
        }
    };
    let start = case.local(rng.vector(1e3), rng.vector(10.));
    let limit = case.lift_limit(&start, (0., 0.));
    let (p, v) = case.lift(exact(start.position_m.coords), exact(start.velocity_m_s));
    let gaps = |frame: Frame| {
        let seen = frame.lift(start).unwrap();
        (gap(p, seen.position_m.coords), gap(v, seen.velocity_m_s))
    };
    assert_within(gaps(case.frame), limit, &case);
    let mut still = case.frame;
    still.omega_rad_s = Vec3::zeros();
    assert!(gaps(still).1 > 1e6 * limit.1);
    let mut mirrored = case.frame;
    mirrored.child_to_parent = case.frame.child_to_parent.inverse();
    assert!(gaps(mirrored).0 > 1e6 * limit.0);
    let mut tilted = case.frame;
    // One nanoradian across the arm moves its tip by 1 µm.
    let arm = case.frame.child_to_parent * start.position_m.coords;
    let across = arm.cross(&case.frame.omega_rad_s).normalize();
    tilted.child_to_parent = Rotation::from_scaled_axis(across * 1e-9) * tilted.child_to_parent;
    assert!(gaps(tilted).0 > limit.0);
}

/// Subtracting in f64 before narrowing keeps f32 relative accuracy at any common origin.
#[test]
fn camera_rebase_keeps_single_precision() {
    let mut rng = Rng(SEED);
    println!(
        "\nCamera rebase. Worst relative error of 2,000 pairs, f32 roundoff is {:.1e}.",
        f32::EPSILON / 2.
    );
    println!(
        "| common origin m | separation m | subtract, then narrow | narrow, then subtract |\n| --- | --- | --- | --- |"
    );
    for origin in [1e6, 1e9, 1e12] {
        for reach in [10., 1e6] {
            let mut worst = (0f64, 0f64);
            for _ in 0..2_000 {
                let camera = rng.case(2, 1, [origin, 0., 0.]).frame.origin;
                let target = Motion {
                    position_m: camera.position_m + rng.vector(reach),
                    ..camera
                };
                let truth = sub(
                    exact(target.position_m.coords),
                    exact(camera.position_m.coords),
                );
                let seen = target.render_relative(&camera).unwrap();
                // Render axes are simulation (y, z, x).
                let seen = Vec3::new(seen[2] as f64, seen[0] as f64, seen[1] as f64);
                let naive =
                    target.position_m.coords.cast::<f32>() - camera.position_m.coords.cast::<f32>();
                let size = (target.position_m - camera.position_m).norm();
                raise(
                    &mut worst,
                    (gap(truth, seen) / size, gap(truth, naive.cast()) / size),
                );
            }
            println!(
                "| {origin:.0e} | {reach:.0e} | {:.1e} | {:.1e} |",
                worst.0, worst.1
            );
            assert!(worst.0 <= f32::EPSILON as f64 / 2. * (1. + 1e-6));
        }
    }
    let camera = rng.case(2, 1, [0., 0., 0.]).frame.origin;
    let at = |x: f64| Motion {
        position_m: Point::new(x, 0., 0.),
        ..camera
    };
    assert!(at(f32::MAX as f64).render_relative(&camera).is_ok());
    assert!(
        at(f32::MAX as f64 * 1.001)
            .render_relative(&camera)
            .is_err()
    );
    assert!(at(f64::MAX).render_relative(&at(-f64::MAX)).is_err());
}
