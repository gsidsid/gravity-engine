//! Partition independence of travel. Each script is advanced with several sets
//! of shared-time cuts, then compared with a Runge-Kutta reference that shares
//! no propagation, guard or ledger code with the engine. Tolerances and measured
//! values are recorded in docs/travel-cadence.md.
mod common;
use common::*;
use gravity_dynamics::{
    Body,
    encounters::{Path, Track},
};
use gravity_spatial::Vec3;
use gravity_travel::*;

const BUDGET: usize = 200_000;
/// Largest reference step in trajectory seconds.
const STEP_S: f64 = 0.05;
/// Position and velocity agreement for runs that share the same event instants.
const POSITION_M: f64 = 2e-6;
const VELOCITY_M_S: f64 = 2e-9;
/// Safety stops are floored to the microsecond from a bracket of at most 1 µs.
/// This holds when the closing speed makes the guard's padding negligible.
const EARLY_US: f64 = 2.;
/// Distance at which the guard already treats a craft as touching: 0.5 mm of
/// declared track error plus its roundoff allowance, rounded up.
const PADDING_M: f64 = 5.01e-4;

// ---- Separately stepped reference -------------------------------------------

#[derive(Clone, Copy, Debug)]
struct Reference {
    at_us: i64,
    r: Vec3,
    v: Vec3,
    step_s: f64,
}
impl Reference {
    fn new(state: Body, step_s: f64) -> Self {
        Self {
            at_us: 0,
            r: state.r_m,
            v: state.v_m_s,
            step_s,
        }
    }
    fn kick(&mut self, h: f64) {
        let pull = |r: Vec3| -r * (MU / r.norm().powi(3));
        let (r, v) = (self.r, self.v);
        let (k1, a1) = (v, pull(r));
        let (k2, a2) = (v + a1 * (h / 2.), pull(r + k1 * (h / 2.)));
        let (k3, a3) = (v + a2 * (h / 2.), pull(r + k2 * (h / 2.)));
        let (k4, a4) = (v + a3 * h, pull(r + k3 * h));
        self.r += (k1 + (k2 + k3) * 2. + k4) * (h / 6.);
        self.v += (a1 + (a2 + a3) * 2. + a4) * (h / 6.);
    }
    fn coast(&mut self, until_us: i64, rate: u16) {
        let path_s = (until_us - self.at_us) as f64 * f64::from(rate) / 1e6;
        let n = (path_s / self.step_s).ceil().max(1.) as usize;
        for _ in 0..n {
            self.kick(path_s / n as f64);
        }
        self.at_us = until_us;
    }
    /// First instant, in µs from the epoch, at which `gap` is no longer positive.
    /// Marches in 1 ms ticks and bisects the first tick that closes.
    fn crossing(mut self, rate: u16, limit_us: i64, gap: impl Fn(f64, Vec3) -> f64) -> f64 {
        while self.at_us < limit_us {
            let before = self;
            self.coast(self.at_us + 1000, rate);
            if gap(self.at_us as f64, self.r) > 0. {
                continue;
            }
            let (mut lo, mut hi) = (0., 1000.);
            for _ in 0..60 {
                let mid = (lo + hi) / 2.;
                let mut probe = before;
                probe.kick(mid * f64::from(rate) / 1e6);
                if gap(before.at_us as f64 + mid, probe.r) > 0. {
                    lo = mid
                } else {
                    hi = mid
                }
            }
            return before.at_us as f64 + hi;
        }
        panic!("reference never reached the boundary")
    }
    fn turn(&mut self, angle: f64) {
        self.v = turned(self.r, self.v, angle);
    }
}
/// Impulsive plane change about the local vertical. Speed and |r × v| survive.
fn turned(r: Vec3, v: Vec3, angle: f64) -> Vec3 {
    let k = r / r.norm();
    let (s, c) = angle.sin_cos();
    v * c + k.cross(&v) * s + k * (k.dot(&v) * (1. - c))
}

// ---- Scripted flights over chosen cuts ----------------------------------------

#[derive(Clone, Copy)]
enum Act {
    Request(u64, Request),
    Interrupt(u64, Interrupt),
    Turn(u64, f64),
}
/// Actions happen at shared instants, so every valid partition contains them.
struct Script {
    start: Traffic,
    acts: Vec<(i64, Act)>,
    until: i64,
}
struct Flight {
    traffic: Traffic,
    events: Vec<Event>,
    cuts: usize,
}
impl Script {
    fn fly(&self, extra: &[i64], restore: bool) -> Flight {
        let mut cuts = extra.to_vec();
        cuts.extend(self.acts.iter().map(|a| a.0));
        cuts.push(self.until);
        cuts.retain(|t| (0..=self.until).contains(t));
        cuts.sort();
        cuts.dedup();
        let mut traffic = self.start.clone();
        let mut events = vec![];
        for &cut in &cuts {
            let step = traffic.advance(EPOCH + cut, BUDGET).unwrap();
            assert!(step.pending.is_empty(), "unplanned contact at {cut}");
            assert_eq!(step.traffic.now(), EPOCH + cut);
            events.extend(step.events);
            traffic = if restore {
                bincode::deserialize(&bincode::serialize(&step.traffic).unwrap()).unwrap()
            } else {
                step.traffic
            };
            for (_, act) in self.acts.iter().filter(|a| a.0 == cut) {
                match *act {
                    Act::Request(id, r) => events.push(traffic.request(id, r).unwrap()),
                    Act::Interrupt(id, cause) => {
                        events.push(traffic.interrupt(id, cause).unwrap().unwrap())
                    }
                    Act::Turn(id, angle) => {
                        let mut state = traffic.craft(id).unwrap().state();
                        state.v_m_s = turned(state.r_m, state.v_m_s, angle);
                        traffic.replace_ordinary(id, state).unwrap();
                    }
                }
            }
        }
        Flight {
            traffic,
            events,
            cuts: cuts.len(),
        }
    }
    /// Coarse, uniform, irregular and transition-hugging partitions.
    fn partitions(&self) -> Vec<(&'static str, Flight)> {
        let whole = self.fly(&[], false);
        let every = |dt: i64| (1..=self.until / dt).map(|n| n * dt).collect::<Vec<_>>();
        let mut seed = 77_i64;
        let mut at = 0;
        let mut irregular = vec![];
        while at < self.until {
            seed = seed * 16807 % 2_147_483_647;
            // Alternate between microsecond and multi-second steps.
            at += 1 + seed % if seed % 3 == 0 { 9 } else { 2_900_000 };
            irregular.push(at);
        }
        let edges: Vec<i64> = whole
            .events
            .iter()
            .flat_map(|e| (-4..=4).map(|d| e.at_us - EPOCH + d))
            .collect();
        let fine = self.fly(&every(100_000), false);
        let restored = self.fly(&every(100_000), true);
        assert_eq!(fine.traffic, restored.traffic);
        assert_eq!(fine.events, restored.events);
        vec![
            ("1 s", self.fly(&every(S), false)),
            ("irregular", self.fly(&irregular, false)),
            ("edges ±4 µs", self.fly(&edges, false)),
            ("0.1 s", fine),
            ("whole", whole),
        ]
    }
}
fn boost(rate: u16, duration_us: i64) -> Request {
    Request { rate, duration_us }
}
/// Inbound or outbound point of an inclined ellipse, 4,000 × 20,000 km.
fn ellipse(radius: f64, inbound: bool) -> Body {
    let (peri, apo) = (4e6, 2e7);
    let speed2 = MU * (2. / radius - 2. / (peri + apo));
    let across = (2. * MU * peri * apo / (peri + apo)).sqrt() / radius;
    let radial = (speed2 - across * across).sqrt() * if inbound { -1. } else { 1. };
    let up = Vec3::new(0.48, 0.6, 0.64);
    let side = up.cross(&Vec3::new(0.3, -0.2, 0.9)).normalize();
    Body {
        r_m: up * radius,
        v_m_s: up * radial + side * across,
        mass_kg: 1000.,
    }
}
fn craft(id: u64, state: Body) -> Craft {
    Craft::new(id, state, 5., 100_000_000, 0)
}
fn specific(b: &Body) -> f64 {
    b.v_m_s.norm_squared() / 2. - MU / b.r_m.norm()
}
fn momentum(b: &Body) -> Vec3 {
    b.r_m.cross(&b.v_m_s)
}
fn transitions(f: &Flight) -> Vec<(u64, u64, Transition)> {
    f.events
        .iter()
        .map(|e| (e.subject, e.revision, e.transition))
        .collect()
}
fn at(f: &Flight, id: u64, wanted: Transition) -> i64 {
    let mut hits = f
        .events
        .iter()
        .filter(|e| e.subject == id && e.transition == wanted);
    let event = hits.next().expect("missing transition");
    assert!(hits.next().is_none(), "repeated {wanted:?}");
    event.at_us - EPOCH
}
/// Absolute instants of one craft's transitions, in µs from the epoch.
fn timeline(f: &Flight, id: u64) -> Vec<(i64, Transition)> {
    f.events
        .iter()
        .filter(|e| e.subject == id)
        .map(|e| (e.at_us - EPOCH, e.transition))
        .collect()
}
/// Same events in the same order with the same revisions. Returns the greatest
/// difference in instant between any two partitions.
fn spread(flights: &[(&str, Flight)]) -> i64 {
    let base = &flights[0].1;
    let mut most = 0;
    for (name, f) in flights {
        assert_eq!(transitions(f), transitions(base), "{name}");
        for i in 0..f.events.len() {
            let times = flights.iter().map(|(_, f)| f.events[i].at_us);
            most = most.max(times.clone().max().unwrap() - times.min().unwrap());
        }
    }
    most
}
/// Error against the reference, asserted at the stated tolerance.
fn agree(label: &str, state: Body, truth: Reference) {
    let dr = (state.r_m - truth.r).norm();
    let dv = (state.v_m_s - truth.v).norm();
    println!("{label}: position {dr:.3e} m, velocity {dv:.3e} m/s");
    assert!(dr <= POSITION_M && dv <= VELOCITY_M_S, "{label}");
}

// ---- Checks -------------------------------------------------------------------

#[test]
fn reference_is_converged_and_matches_a_closed_form() {
    let mut fine = Reference::new(circle(0., 1.), STEP_S);
    fine.coast(120 * S, 4);
    let exact = circle(480., 1.);
    println!("reference vs circle {:.3e} m", (fine.r - exact.r_m).norm());
    assert!((fine.r - exact.r_m).norm() < POSITION_M / 4.);
    let state = ellipse(8e6, true);
    let ends = [STEP_S, STEP_S / 2.].map(|h| {
        let mut run = Reference::new(state, h);
        run.coast(10 * S, 64);
        run
    });
    println!("reference halving {:.3e} m", (ends[0].r - ends[1].r).norm());
    assert!((ends[0].r - ends[1].r).norm() < POSITION_M / 4.);
    assert!((ends[0].v - ends[1].v).norm() < VELOCITY_M_S / 4.);
}

#[test]
fn turn_and_cancelled_boost_agree_across_partitions() {
    const CANCEL: i64 = 23_456_789;
    const TURN: i64 = 30 * S;
    const AGAIN: i64 = 60 * S;
    const END: i64 = 120 * S;
    const ANGLE: f64 = 0.2;
    let initial = ellipse(1.2e7, false);
    let config = Profile {
        cooling_mw: 700,
        ..profile()
    };
    let script = Script {
        start: Traffic::new(config, EPOCH, vec![craft(1, initial)], vec![]).unwrap(),
        acts: vec![
            (0, Act::Request(1, boost(16, 10 * S))),
            (CANCEL, Act::Interrupt(1, Interrupt::Cancel)),
            (TURN, Act::Turn(1, ANGLE)),
            (AGAIN, Act::Request(1, boost(4, 5 * S))),
        ],
        until: END,
    };
    let flights = script.partitions();
    // Scheduled, commanded and cooldown transitions are integers.
    assert_eq!(spread(&flights), 0);
    let mut truth = Reference::new(initial, STEP_S);
    truth.coast(20 * S, 1);
    truth.coast(CANCEL, 16);
    truth.coast(TURN, 1);
    truth.turn(ANGLE);
    truth.coast(AGAIN + 20 * S, 1);
    truth.coast(AGAIN + 25 * S, 4);
    truth.coast(END, 1);
    // Hand-written ledgers: 1 W spool, 1 mW per kg of extra rate, 10% to heat
    // less 700 mW of cooling. Heat never drops below zero.
    let run = (CANCEL - 20 * S) as u128;
    let short = 5 * S as u128;
    let spool = 20 * S as u128;
    let energy = 100_000_000_000_000 - 2 * spool * 1_000 - run * 15_000 - short * 3_000;
    let arc = END as u128 + run * 15 + short * 3;
    // First run gains 800 mW, then cools fully. Later spool nets -600 mW and the
    // 4x leg -400 mW, so the final store is empty.
    assert!(run * 800 < (AGAIN - CANCEL) as u128 * 700);
    for (name, f) in &flights {
        let c = f.traffic.craft(1).unwrap();
        assert_eq!(
            timeline(f, 1),
            [
                (0, Transition::Spooling),
                (20 * S, Transition::Traversing),
                (
                    CANCEL,
                    Transition::Dropped(Cause::External(Interrupt::Cancel))
                ),
                (CANCEL + 30 * S, Transition::Ready),
                (AGAIN, Transition::Spooling),
                (AGAIN + 20 * S, Transition::Traversing),
                (AGAIN + 25 * S, Transition::Dropped(Cause::Planned)),
                (AGAIN + 55 * S, Transition::Ready),
            ],
            "{name}"
        );
        assert_eq!(c.mode(), Mode::Ready);
        assert_eq!(c.energy_nj(), energy, "{name}");
        assert_eq!(c.heat_nj(), 0, "{name}");
        assert_eq!(c.elapsed_arc_us(), arc, "{name}");
        assert_eq!(c.state().mass_kg, initial.mass_kg);
        agree(&format!("turn {name} ({} cuts)", f.cuts), c.state(), truth);
        let end = c.state();
        let de = (specific(&end) / specific(&initial) - 1.).abs();
        let dl = (momentum(&end).norm() / momentum(&initial).norm() - 1.).abs();
        println!("  relative energy {de:.2e}, |momentum| {dl:.2e}");
        assert!(de < 1e-12 && dl < 1e-12, "{name}");
    }
    // Control: skipping the turn or the acceleration is far outside tolerance.
    let mut wrong = Reference::new(initial, STEP_S);
    wrong.coast(END, 1);
    let end = flights[0].1.traffic.craft(1).unwrap().state();
    assert!((end.r_m - wrong.r).norm() > 1e5);
}

#[test]
fn exclusion_boundary_stops_early_within_two_microseconds() {
    const END: i64 = 40 * S;
    let initial = ellipse(8e6, true);
    let script = Script {
        start: Traffic::new(profile(), EPOCH, vec![craft(1, initial)], vec![]).unwrap(),
        acts: vec![(0, Act::Request(1, boost(64, 10 * S)))],
        until: END,
    };
    let flights = script.partitions();
    let mut spooled = Reference::new(initial, STEP_S);
    spooled.coast(20 * S, 1);
    let reach = profile().excluded_m + 5.;
    let exact = spooled.crossing(64, 30 * S, |_, r| r.norm() - reach);
    let most = spread(&flights);
    println!("exclusion crossing {exact:.4} µs, spread {most} µs");
    assert!(most <= 2);
    for (name, f) in &flights {
        let stop = at(f, 1, Transition::Dropped(Cause::Safety));
        let early = exact - stop as f64;
        println!("exclusion {name} ({} cuts): early {early:.4} µs", f.cuts);
        assert!((0. ..=EARLY_US).contains(&early), "{name} {early}");
        let c = f.traffic.craft(1).unwrap();
        let until_us = EPOCH + stop + 30 * S;
        assert_eq!(c.mode(), Mode::Cooldown { until_us });
        let run = (stop - 20 * S) as u128;
        // Each run's own stop explains its ledgers without a residual.
        assert_eq!(
            c.energy_nj(),
            100_000_000_000_000 - 20_000_000 * 1_000 - run * 63_000
        );
        assert_eq!(c.heat_nj(), 20_000_000 * 100 + run * 6_300);
        assert_eq!(c.elapsed_arc_us(), END as u128 + run * 63);
        let mut truth = spooled;
        truth.coast(stop, 64);
        truth.coast(END, 1);
        agree(&format!("exclusion {name}"), c.state(), truth);
        let end = c.state();
        assert!((specific(&end) / specific(&initial) - 1.).abs() < 1e-12);
        assert!((momentum(&end) - momentum(&initial)).norm() < 1e-12 * momentum(&initial).norm());
    }
    // Move the last cut before the crossing through every nearby microsecond and
    // then back in a geometric sweep. This probes the bracket phase directly.
    let near = exact.floor() as i64;
    let offsets = (-3..400).chain((0..200).map(|n| (400. * 1.045_f64.powi(n)) as i64));
    let mut stops = vec![];
    for back in offsets.filter(|&n| near - n > 20 * S) {
        let f = script.fly(&[near - back], false);
        assert_eq!(transitions(&f), transitions(&flights[0].1));
        stops.push(at(&f, 1, Transition::Dropped(Cause::Safety)));
    }
    let (low, high) = (*stops.iter().min().unwrap(), *stops.iter().max().unwrap());
    println!(
        "exclusion sweep of {} cuts: early {:.4} to {:.4} µs",
        stops.len(),
        exact - high as f64,
        exact - low as f64
    );
    assert!(high as f64 <= exact && exact - low as f64 <= EARLY_US);
    // A stop that moves by δ µs moves the endpoint by about 63 v δ.
    let ends: Vec<_> = flights
        .iter()
        .map(|(_, f)| f.traffic.craft(1).unwrap().state().r_m)
        .collect();
    let gap = ends
        .iter()
        .flat_map(|a| ends.iter().map(move |b| (a - b).norm()))
        .fold(0., f64::max);
    println!("exclusion endpoint spread {gap:.4} m");
    assert!(gap <= 2e-6 * 63. * 35_000. + POSITION_M);
}

/// Travel has no reservation object. The closest supported conflicts are a drive
/// that is already committed and two boosts authorized through one moving port.
#[test]
fn contested_port_and_committed_drive_resolve_identically() {
    const END: i64 = 35 * S;
    let first = circle(-20., 1.);
    let second = circle(-50., 1.);
    let drift = Vec3::new(40., -30., 100.);
    // Crossed by the first craft about 2 s into its boost.
    let port = circle(32., 1.).r_m - drift * 22.;
    let start = Traffic::new(
        profile(),
        EPOCH,
        vec![craft(1, first), craft(2, second)],
        vec![Obstacle {
            track: Track {
                id: 9,
                revision: 1,
                start: Body {
                    r_m: port,
                    v_m_s: drift,
                    mass_kg: 10.,
                },
                path: Path::Line,
                extent_m: 2_000.,
                error_m: 0.,
            },
            region: Region::Forbidden,
        }],
    )
    .unwrap();
    let script = Script {
        start,
        acts: vec![
            (0, Act::Request(1, boost(16, 10 * S))),
            (0, Act::Request(2, boost(16, 10 * S))),
        ],
        until: END,
    };
    let flights = script.partitions();
    let most = spread(&flights);
    println!("port spread {most} µs");
    assert!(most <= 2);
    for (id, initial) in [(1, first), (2, second)] {
        let mut spooled = Reference::new(initial, STEP_S);
        spooled.coast(20 * S, 1);
        let exact = spooled.crossing(16, 30 * S, |t, r| {
            (r - port - drift * (t / 1e6)).norm() - 2_005.
        });
        for (name, f) in &flights {
            let stop = at(f, id, Transition::Dropped(Cause::Safety));
            let early = exact - stop as f64;
            println!("port craft {id} {name}: early {early:.4} µs");
            assert!((0. ..=EARLY_US).contains(&early), "{name} {early}");
            let c = f.traffic.craft(id).unwrap();
            let until_us = EPOCH + stop + 30 * S;
            assert_eq!(c.mode(), Mode::Cooldown { until_us });
            let run = (stop - 20 * S) as u128;
            assert_eq!(
                c.energy_nj(),
                100_000_000_000_000 - 20_000_000 * 1_000 - run * 15_000
            );
            assert_eq!(c.heat_nj(), 20_000_000 * 100 + run * 1_500);
            assert_eq!(c.elapsed_arc_us(), END as u128 + run * 15);
            let mut truth = spooled;
            truth.coast(stop, 16);
            truth.coast(END, 1);
            agree(&format!("port craft {id} {name}"), c.state(), truth);
        }
    }
    // A committed drive refuses a second plan in spool, traversal and cooldown.
    let mut held = script.start.clone();
    held.request(1, boost(16, 10 * S)).unwrap();
    for until in [0, 5 * S, 21 * S, 30 * S] {
        let mut cut = held.advance(EPOCH + until, BUDGET).unwrap().traffic;
        assert_ne!(cut.craft(1).unwrap().mode(), Mode::Ready);
        let bytes = bincode::serialize(&cut).unwrap();
        assert!(cut.request(1, boost(4, S)).is_err());
        assert_eq!(bytes, bincode::serialize(&cut).unwrap());
    }
}

#[test]
fn supply_and_heat_limits_land_on_the_same_microsecond() {
    const END: i64 = 60 * S;
    let full = ship(1, 0., 1., 5.);
    // 20 J of spool, then 15 W. The charge pays for 3,333,333 whole µs and
    // leaves 5,000 nJ that cannot buy another.
    let charged = Craft::new(1, circle(-20., 1.), 5., 70_000, 0);
    // 2 J of spool heat, then 1.5 W into a store with 4 J left.
    let hot = Profile {
        heat_limit_mj: 6_000,
        ..profile()
    };
    for (config, c, cause, after) in [
        (profile(), charged, Cause::Energy, 3_333_333),
        (hot, full, Cause::Thermal, 2_666_666),
    ] {
        let run = after as u128;
        let energy = c.energy_nj() - 20_000_000 * 1_000 - run * 15_000;
        let stop = 20 * S + after;
        let script = Script {
            start: Traffic::new(config, EPOCH, vec![c], vec![]).unwrap(),
            acts: vec![(0, Act::Request(1, boost(16, 10 * S)))],
            until: END,
        };
        let flights = script.partitions();
        assert_eq!(spread(&flights), 0);
        let mut truth = Reference::new(circle(-20., 1.), STEP_S);
        truth.coast(20 * S, 1);
        truth.coast(stop, 16);
        truth.coast(END, 1);
        for (name, f) in &flights {
            assert_eq!(
                timeline(f, 1),
                [
                    (0, Transition::Spooling),
                    (20 * S, Transition::Traversing),
                    (stop, Transition::Dropped(cause)),
                    (stop + 30 * S, Transition::Ready),
                ],
                "{name}"
            );
            let c = f.traffic.craft(1).unwrap();
            assert_eq!(c.energy_nj(), energy, "{cause:?} {name}");
            assert_eq!(c.heat_nj(), 20_000_000 * 100 + run * 1_500);
            assert_eq!(c.elapsed_arc_us(), END as u128 + run * 15);
            if cause == Cause::Energy {
                assert_eq!(c.energy_nj(), 5_000);
            }
            agree(&format!("{cause:?} {name}"), c.state(), truth);
        }
    }
}

/// The guard stops at its padded surface. A shallow pass closes that last half
/// millimetre slowly, so the stop is early by more than the rounding alone.
#[test]
fn grazing_pass_stops_at_the_padded_surface() {
    const NEAREST: i64 = 25_300_000;
    let reach = profile().excluded_m + 5.;
    for (rate, depth) in [(4, 1e-3), (16, 1e-2), (64, 1.), (64, 1e4)] {
        // Fly the closest approach backward to find the start.
        let peri = reach - depth;
        let speed = (2. * MU * 2e7 / (peri * (peri + 2e7))).sqrt();
        let mut back = Reference::new(
            Body {
                r_m: Vec3::x() * peri,
                v_m_s: Vec3::y() * -speed,
                mass_kg: 1000.,
            },
            STEP_S,
        );
        back.coast(NEAREST - 20 * S, rate);
        back.coast(NEAREST, 1);
        let initial = Body {
            r_m: back.r,
            v_m_s: -back.v,
            mass_kg: 1000.,
        };
        let script = Script {
            start: Traffic::new(profile(), EPOCH, vec![craft(1, initial)], vec![]).unwrap(),
            acts: vec![(0, Act::Request(1, boost(rate, 10 * S)))],
            until: 26 * S,
        };
        let mut spooled = Reference::new(initial, STEP_S);
        spooled.coast(20 * S, 1);
        let exact = spooled.crossing(rate, 26 * S, |_, r| r.norm() - reach);
        let padded = spooled.crossing(rate, 26 * S, |_, r| r.norm() - reach - PADDING_M);
        let mut flights = script.partitions();
        for k in 0..60 {
            let cut = padded as i64 - 1 - k * k * 97;
            flights.push(("near", script.fly(&[cut], false)));
        }
        let most = spread(&flights);
        let stops: Vec<_> = flights
            .iter()
            .map(|(_, f)| at(f, 1, Transition::Dropped(Cause::Safety)) as f64)
            .collect();
        let low = stops.iter().copied().fold(f64::MAX, f64::min);
        let high = stops.iter().copied().fold(f64::MIN, f64::max);
        println!(
            "graze {rate}x {depth} m deep: early {:.2} to {:.2} µs, padding {:.2} µs, spread {most} µs",
            exact - high,
            exact - low,
            exact - padded
        );
        assert!(high <= exact && padded - low <= EARLY_US, "{rate} {depth}");
        assert!(most <= 2);
    }
}

#[test]
fn saved_cut_continues_and_failed_prediction_changes_nothing() {
    const CUT: i64 = 21_234_567;
    let initial = ellipse(8e6, true);
    let mut live = Traffic::new(profile(), EPOCH, vec![craft(1, initial)], vec![]).unwrap();
    live.request(1, boost(64, 10 * S)).unwrap();
    let live = live.advance(EPOCH + CUT, BUDGET).unwrap().traffic;
    assert!(matches!(
        live.craft(1).unwrap().mode(),
        Mode::Traversing { rate: 64, .. }
    ));
    let saved = bincode::serialize(&live).unwrap();
    let unchanged = |t: &Traffic| assert_eq!(saved, bincode::serialize(t).unwrap());

    // The restored cut has the same events, state and work as the original.
    let restored: Traffic = bincode::deserialize(&saved).unwrap();
    restored.validate().unwrap();
    let truth = live.advance(EPOCH + 40 * S, BUDGET).unwrap();
    assert_eq!(truth, restored.advance(EPOCH + 40 * S, BUDGET).unwrap());
    assert!(
        truth
            .events
            .iter()
            .any(|e| e.transition == Transition::Dropped(Cause::Safety))
    );
    unchanged(&live);

    // Every allowance below the measured need fails, and none leaves a trace.
    let need = truth.work;
    println!("continuation needs {need} units");
    for budget in 1..need {
        assert!(live.advance(EPOCH + 40 * S, budget).is_err(), "{budget}");
    }
    unchanged(&live);
    let exact = live.advance(EPOCH + 40 * S, need).unwrap();
    assert_eq!(exact.events, truth.events);
    assert_eq!(exact.traffic, truth.traffic);
    for (until, budget) in [
        (CUT - 1, BUDGET),
        (CUT + 3_600 * S + 1, BUDGET),
        (CUT + S, 0),
        (CUT + S, 2_000_001),
    ] {
        assert!(live.advance(EPOCH + until, budget).is_err());
    }
    unchanged(&live);

    // A private branch may be cancelled, turned and then fail. The host's cut and
    // its own later answer are the same as if the branch had never existed.
    let mut branch = live.clone();
    branch.interrupt(1, Interrupt::Cancel).unwrap();
    let mut state = branch.craft(1).unwrap().state();
    state.v_m_s = turned(state.r_m, state.v_m_s, 0.3);
    branch.replace_ordinary(1, state).unwrap();
    state.r_m = Vec3::zeros();
    assert!(branch.replace_ordinary(1, state).is_err());
    assert!(branch.advance(EPOCH + 40 * S, 1).is_err());
    unchanged(&live);
    assert_eq!(truth, live.advance(EPOCH + 40 * S, BUDGET).unwrap());

    // A truncated save is refused.
    assert!(bincode::deserialize::<Traffic>(&saved[..saved.len() - 1]).is_err());
}
