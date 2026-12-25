//! Faults at exact command instants, checked against an independent reference.
//! The reference keeps propellant in integers of 1e-18 kg and uses the rocket
//! equation for motion. It shares no code with the vehicle, its tank network or
//! its integrator. Guarantees and limits are in docs/command-edges.md.
use gravity_dynamics::Body;
use gravity_flight::*;
use std::collections::{BTreeMap, BTreeSet, VecDeque};

const T: i64 = 9_007_199_254_740_993;
/// Reference units per milligram.
const MG: u128 = 1_000_000_000_000;
const FLOW: u64 = 2_000_003;
const EXHAUST: f64 = 3_000.;
const CAPACITY: u64 = 45_000_000;
const POSITION_M: f64 = 1e-7;
const VELOCITY_M_S: f64 = 1e-9;

#[derive(Clone, Copy, Debug, PartialEq)]
enum Fault {
    Close,
    Open,
    Leak(u64),
    Cancel(Option<&'static str>),
    Shed(f64),
    /// Cargo taken aboard at the craft's own velocity.
    Load(i64),
}
#[derive(Clone, Debug)]
struct Script {
    fuel_mg: u64,
    legs: Vec<(&'static str, Burn)>,
    /// Applied after work up to the instant and before any ignition at it.
    faults: Vec<(i64, Fault)>,
    end: i64,
}
impl Script {
    fn idle() -> Self {
        Self {
            fuel_mg: 1_000_000,
            legs: vec![],
            faults: vec![],
            end: 1,
        }
    }
}
/// At, plan, burn, state, reason, whole milligrams used and trajectory changes so far.
type Fact = (i64, String, String, String, String, u64, u64);

fn start() -> Body {
    // Gravity here is 1e-14 m/s², so motion between burns is a straight line.
    Body {
        r_m: Vector::new(1e7, 0., 0.),
        v_m_s: Vector::new(30., 1_000., -20.),
        mass_kg: 1_000.,
    }
}
fn engine() -> Engine {
    Engine {
        id: "drive".into(),
        flow_mg_s: FLOW,
        exhaust_m_s: EXHAUST,
        capacity_mg: CAPACITY,
    }
}
fn burn(id: &str, start_us: i64, duration_us: i64, throttle_ppm: u32) -> Burn {
    Burn {
        id: id.into(),
        start_us,
        duration_us,
        reserve_mg: 0,
        power: Power {
            axis: Vector::y(),
            throttle_ppm,
        },
    }
}

// ---- Reference ------------------------------------------------------------------

struct Reference {
    now: i64,
    available: u128,
    consumed: u128,
    open: bool,
    dry_kg: f64,
    cargo_mg: i64,
    legs: VecDeque<(&'static str, Burn)>,
    active: Option<(&'static str, Burn, u128)>,
    facts: Vec<Fact>,
    refused: Vec<(i64, Fault)>,
    /// Accepted configuration and trajectory changes.
    config: u64,
    revision: u64,
    r: Vector,
    v: Vector,
}
impl Reference {
    fn fuel_mg(&self) -> u64 {
        self.available.div_ceil(MG) as u64
    }
    fn spent_mg(&self) -> u64 {
        (self.consumed / MG) as u64
    }
    fn mass(&self) -> f64 {
        self.dry_kg + self.cargo_mg as f64 / 1e6 + self.available as f64 / 1e18
    }
    fn say(&mut self, plan: &str, burn: &str, state: &str, reason: &str, used: u64) {
        let fact = [plan, burn, state, reason].map(String::from);
        let [plan, burn, state, reason] = fact;
        self.facts
            .push((self.now, plan, burn, state, reason, used, self.revision));
    }
    fn stop(&mut self, state: &str, reason: &str) {
        if let Some((plan, burn, before)) = self.active.take() {
            let used = (self.consumed / MG - before / MG) as u64;
            self.revision += 1;
            self.say(plan, &burn.id, state, reason, used);
        }
    }
    fn travel(&mut self, us: i64) {
        self.now += us;
        let mut coast_s = us as f64 / 1e6;
        if let Some((_, burn, _)) = &self.active {
            let rate = u128::from(FLOW) * u128::from(burn.power.throttle_ppm);
            let used = (rate * us as u128).min(self.available);
            let seconds = used as f64 / rate as f64 / 1e6;
            self.available -= used;
            self.consumed += used;
            let after = self.mass();
            let log = (used as f64 / 1e18 / after).ln_1p();
            let axis = burn.power.axis;
            let reach = seconds - after / (rate as f64 / 1e12) * log;
            self.r += self.v * seconds + axis * EXHAUST * reach;
            self.v += axis * EXHAUST * log;
            coast_s -= seconds;
        }
        self.r += self.v * coast_s;
    }
    /// Work up to `at`, including endings at it but not ignitions.
    fn reach(&mut self, at: i64) {
        while self.now < at {
            let mut next = at;
            if let Some((_, leg)) = self.legs.front() {
                next = next.min(leg.start_us);
            }
            if let Some((_, leg, _)) = &self.active {
                let rate = u128::from(FLOW) * u128::from(leg.power.throttle_ppm);
                let empty = self.now + self.available.div_ceil(rate) as i64;
                next = next.min(leg.start_us + leg.duration_us).min(empty);
            }
            self.travel(next - self.now);
            if let Some((_, leg, _)) = &self.active {
                if leg.start_us + leg.duration_us == self.now {
                    self.stop("FINISHED", "");
                } else if self.available == 0 {
                    self.stop("INTERRUPTED", "DEPLETED");
                }
            }
            if self.now < at {
                self.ignite();
            }
        }
    }
    fn ignite(&mut self) {
        while self
            .legs
            .front()
            .is_some_and(|(_, b)| b.start_us == self.now)
        {
            let (plan, leg) = self.legs.pop_front().unwrap();
            let need =
                u128::from(FLOW) * u128::from(leg.power.throttle_ppm) * leg.duration_us as u128
                    + u128::from(leg.reserve_mg) * MG;
            if !self.open {
                self.say(plan, &leg.id, "SKIPPED", "FEED_LOST", 0);
            } else if need > self.available {
                self.say(plan, &leg.id, "SKIPPED", "RESERVE", 0);
            } else {
                self.revision += 1;
                self.say(plan, &leg.id, "IGNITED", "", 0);
                self.active = Some((plan, leg, self.consumed));
            }
        }
    }
    fn configure(&mut self) {
        self.config += 1;
        self.revision += 1;
    }
    fn apply(&mut self, fault: Fault) {
        let fraction = self.consumed % MG;
        let ok = match fault {
            Fault::Close => {
                if self.open {
                    self.configure();
                }
                self.open = false;
                self.stop("INTERRUPTED", "FEED_LOST");
                true
            }
            Fault::Open => {
                if !self.open {
                    self.configure();
                }
                self.open = true;
                true
            }
            Fault::Leak(mg) => {
                let ok = mg < self.fuel_mg() || mg == self.fuel_mg() && fraction == 0;
                if ok {
                    self.available -= u128::from(mg) * MG;
                    self.revision += 1;
                    if self.available == 0 {
                        self.stop("INTERRUPTED", "DEPLETED");
                    }
                }
                ok
            }
            Fault::Cancel(plan) => {
                let hit = |p: &str| plan.is_none_or(|q| q == p);
                if self.active.as_ref().is_some_and(|a| hit(a.0)) {
                    self.stop("INTERRUPTED", "LATE");
                }
                for (p, b) in std::mem::take(&mut self.legs) {
                    if hit(p) {
                        self.say(p, &b.id, "CANCELLED", "LATE", 0);
                    } else {
                        self.legs.push_back((p, b));
                    }
                }
                true
            }
            Fault::Shed(kg) => {
                self.dry_kg -= kg;
                self.configure();
                true
            }
            Fault::Load(mg) => {
                // The exchange validates a whole craft, which has no overdue leg.
                let due = self
                    .legs
                    .front()
                    .is_some_and(|(_, b)| b.start_us == self.now);
                if !due {
                    self.cargo_mg += mg;
                    self.revision += 1;
                }
                !due
            }
        };
        if !ok {
            self.refused.push((self.now, fault));
        }
    }
}
fn expect(s: &Script) -> Reference {
    let body = start();
    let mut m = Reference {
        now: 0,
        available: u128::from(s.fuel_mg) * MG,
        consumed: 0,
        open: true,
        dry_kg: body.mass_kg - s.fuel_mg as f64 / 1e6,
        cargo_mg: 0,
        legs: s.legs.clone().into(),
        active: None,
        facts: vec![],
        refused: vec![],
        config: 0,
        revision: 0,
        r: body.r_m,
        v: body.v_m_s,
    };
    for &(at, fault) in &s.faults {
        // Several faults may share an instant. Ignition waits for all of them.
        if m.now < at {
            m.ignite();
            m.reach(at);
        }
        m.apply(fault);
    }
    m.ignite();
    m.reach(s.end);
    m.ignite();
    m
}

// ---- Vehicle under test -----------------------------------------------------------

struct Run {
    ship: Vehicle,
    records: Vec<Record>,
    refused: Vec<(i64, Fault)>,
    /// Every instant at which the vehicle stopped, relative to the epoch.
    stops: Vec<i64>,
}
fn craft(epoch: i64, s: &Script) -> Vehicle {
    let mut ship = Vehicle::new("deep", 1., epoch, start(), engine(), s.fuel_mg).unwrap();
    let mut plans: Vec<Plan> = vec![];
    for (plan, leg) in &s.legs {
        let mut leg = leg.clone();
        leg.start_us += epoch;
        if plans.last().is_none_or(|p| p.id != *plan) {
            plans.push(Plan {
                id: (*plan).into(),
                legs: VecDeque::new(),
            });
        }
        plans.last_mut().unwrap().legs.push_back(leg);
    }
    for plan in plans {
        ship.arm(plan, epoch).unwrap();
    }
    ship
}
fn encoded(ship: &Vehicle) -> Vec<u8> {
    bincode::serialize(ship).unwrap()
}
fn strike(ship: &mut Vehicle, fault: Fault, records: &mut Vec<Record>) -> bool {
    match fault {
        Fault::Close => ship.set_feed(false, records).unwrap(),
        Fault::Open => ship.set_feed(true, records).unwrap(),
        Fault::Cancel(plan) => {
            ship.cancel(plan, "LATE", records).unwrap();
        }
        Fault::Shed(kg) => ship.shed_dry(kg).unwrap(),
        Fault::Leak(mg) => return ship.post_fuel(-(mg as i64), records).is_ok(),
        Fault::Load(mg) => {
            let v = ship.state().unwrap().v_m_s;
            return ship.post_cargo(mg, v).is_ok();
        }
    }
    true
}
fn fly(epoch: i64, s: &Script, cuts: &[i64], restore: bool) -> Run {
    let cuts: BTreeSet<i64> = cuts
        .iter()
        .copied()
        .chain(s.faults.iter().map(|f| f.0))
        .chain([s.end])
        .filter(|t| (1..=s.end).contains(t))
        .collect();
    let mut run = Run {
        ship: craft(epoch, s),
        records: vec![],
        refused: vec![],
        stops: vec![],
    };
    let mut faults = s.faults.iter().peekable();
    for &cut in &cuts {
        while run.ship.now() < epoch + cut {
            let next = run.ship.next_boundary(epoch + cut);
            run.ship.arrive(next, &mut run.records).unwrap();
            let now = next - epoch;
            run.stops.push(now);
            while let Some(&(_, fault)) = faults.next_if(|f| f.0 == now) {
                let before = (encoded(&run.ship), run.records.len());
                if !strike(&mut run.ship, fault, &mut run.records) {
                    assert_eq!(before, (encoded(&run.ship), run.records.len()));
                    run.refused.push((now, fault));
                }
            }
            run.ship.start_due(&mut run.records).unwrap();
        }
        run.ship.validate().unwrap();
        if restore {
            run.ship = bincode::deserialize(&encoded(&run.ship)).unwrap();
        }
    }
    assert!(faults.next().is_none());
    run
}
/// Facts relative to the epoch and to the revision of a new craft.
fn facts(epoch: i64, records: &[Record]) -> Vec<Fact> {
    let new = craft(0, &Script::idle()).revision;
    records
        .iter()
        .map(|r| {
            (
                r.at_us - epoch,
                r.plan.clone(),
                r.burn.clone(),
                r.state.clone(),
                r.reason.clone(),
                r.spent_mg,
                r.revision - new,
            )
        })
        .collect()
}
/// Exact accounts and command times, then motion. Returns the motion error.
fn agree(label: &str, epoch: i64, run: &Run, m: &Reference) -> (f64, f64) {
    assert_eq!(facts(epoch, &run.records), m.facts, "{label}");
    assert_eq!(run.refused, m.refused, "{label}");
    assert_eq!(run.ship.fuel_mg(), m.fuel_mg(), "{label}");
    assert_eq!(run.ship.spent_mg(), m.spent_mg(), "{label}");
    assert_eq!(run.ship.cargo_mg as i64, m.cargo_mg, "{label}");
    assert_eq!(run.ship.connected(), m.open, "{label}");
    let new = craft(0, &Script::idle());
    assert_eq!(run.ship.config - new.config, m.config, "{label}");
    assert_eq!(run.ship.revision - new.revision, m.revision, "{label}");
    // The public mass carries the undelivered fraction of a milligram.
    let mass = run.ship.mass_kg();
    assert!((mass - m.mass()).abs() < 1e-12 * mass, "{label}");
    let body = run.ship.state().unwrap();
    let error = ((body.r_m - m.r).norm(), (body.v_m_s - m.v).norm());
    assert!(
        error.0 <= POSITION_M && error.1 <= VELOCITY_M_S,
        "{label}: {error:?}"
    );
    error
}
/// Same decisions and same exact accounts, whatever the cuts.
fn same_ledger(label: &str, a: &Run, b: &Run) {
    assert_eq!(a.records, b.records, "{label}");
    assert_eq!(a.refused, b.refused, "{label}");
    assert_eq!(a.ship.mass_kg().to_bits(), b.ship.mass_kg().to_bits());
    assert_eq!(
        (a.ship.fuel_mg(), a.ship.spent_mg()),
        (b.ship.fuel_mg(), b.ship.spent_mg())
    );
    assert_eq!(
        (a.ship.config, a.ship.revision),
        (b.ship.config, b.ship.revision)
    );
}

// ---- Campaign -----------------------------------------------------------------------

struct Dice(u64);
impl Dice {
    fn roll(&mut self, n: i64) -> i64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        (self.0 % n as u64) as i64
    }
}
fn scenario(d: &mut Dice) -> Script {
    let mut at = 1 + d.roll(200_000);
    let mut legs = vec![];
    for i in 0..3 + d.roll(3) {
        let duration = match d.roll(5) {
            0 => 1 + d.roll(40),
            _ => 1 + d.roll(900_000),
        };
        let axis = Vector::from_fn(|_, _| d.roll(2_001) as f64 - 1_000.5).normalize();
        let mut leg = burn(&format!("b{i}"), at, duration, 1 + d.roll(1_000_000) as u32);
        leg.power.axis = axis;
        if d.roll(5) == 0 {
            leg.reserve_mg = 1 + d.roll(5_000_000) as u64;
        }
        legs.push((if i < 2 { "first" } else { "second" }, leg));
        at += duration;
        // A third of the legs start on the instant the previous one ends.
        if d.roll(3) != 0 {
            at += 1 + d.roll(300_000);
        }
    }
    let end = at + 100_000;
    let fuel_mg = 2_000_000 + d.roll(4_000_000) as u64;
    let mut faults = vec![];
    for _ in 0..1 + d.roll(4) {
        // Half of the faults land on, or 1 µs beside, a command edge.
        let when = if d.roll(2) == 0 {
            let leg = &legs[d.roll(legs.len() as i64) as usize].1;
            let edge = leg.start_us + if d.roll(2) == 0 { 0 } else { leg.duration_us };
            (edge + d.roll(3) - 1).max(1)
        } else {
            1 + d.roll(end - 1)
        };
        let fault = match d.roll(7) {
            0 => Fault::Close,
            1 => Fault::Open,
            2 => Fault::Cancel([None, Some("first"), Some("second")][d.roll(3) as usize]),
            3 => Fault::Shed(1. + d.roll(20_000) as f64 / 1e3),
            4 => Fault::Load(1 + d.roll(9_000_000)),
            // Often more than the tank still holds, which must be refused.
            _ => Fault::Leak(1 + d.roll(fuel_mg as i64) as u64),
        };
        faults.push((when, fault));
    }
    faults.sort_by_key(|f| f.0);
    let mut script = Script {
        fuel_mg,
        legs,
        faults,
        end,
    };
    // A burn is only lit with enough propellant, so running dry needs a leak that
    // leaves less than the rest of the burn. Aim one at a third of the burns.
    if d.roll(3) == 0 {
        let leg = &script.legs[d.roll(script.legs.len() as i64) as usize].1;
        let (at, rest) = (leg.start_us + leg.duration_us / 3, leg.duration_us / 2);
        let need = FLOW * u64::from(leg.power.throttle_ppm) / 1_000_000 * rest as u64 / 1_000_000;
        script.faults.retain(|f| f.0 < at);
        let held = expect(&Script {
            end: at,
            ..script.clone()
        })
        .fuel_mg();
        if at > 0 && held > need + 1 {
            let left = 1 + d.roll(need as i64 + 1) as u64;
            script.faults.push((at, Fault::Leak(held - left)));
        }
    }
    script
}

#[test]
fn seeded_faults_match_the_reference_in_every_partition() {
    let mut seen = BTreeMap::<String, u32>::new();
    let mut worst = (0f64, 0f64);
    for seed in 1..=160u64 {
        let mut d = Dice(seed.wrapping_mul(0x9E37_79B9_7F4A_7C15));
        let s = scenario(&mut d);
        let m = expect(&s);
        let whole = fly(T, &s, &[], false);

        let mut scattered = vec![];
        for _ in 0..60 {
            let at = 1 + d.roll(s.end);
            scattered.extend(at..at + 1 + d.roll(3));
        }
        let edges: Vec<i64> = m
            .facts
            .iter()
            .flat_map(|f| [f.0 - 1, f.0, f.0 + 1])
            .collect();
        for (name, cuts) in [("scattered", scattered), ("edges", edges)] {
            let label = format!("seed {seed} {name}");
            let run = fly(T, &s, &cuts, true);
            same_ledger(&label, &run, &whole);
            let e = agree(&label, T, &run, &m);
            worst = (worst.0.max(e.0), worst.1.max(e.1));
        }
        let e = agree(&format!("seed {seed}"), T, &whole, &m);
        worst = (worst.0.max(e.0), worst.1.max(e.1));

        // A restore on every edge the vehicle chooses itself is bit exact.
        let resumed = fly(T, &s, &whole.stops, true);
        assert_eq!(resumed.stops, whole.stops);
        assert_eq!(encoded(&resumed.ship), encoded(&whole.ship), "seed {seed}");
        same_ledger("restored", &resumed, &whole);
        // Absolute time never enters the physics.
        let early = fly(-5, &s, &[], false);
        assert_eq!(facts(-5, &early.records), m.facts);
        assert_eq!(early.ship.state(), whole.ship.state());

        for f in &m.facts {
            *seen.entry(format!("{} {}", f.3, f.4)).or_default() += 1;
        }
        for (_, fault) in &m.refused {
            let name = if matches!(fault, Fault::Leak(_)) {
                "refused leak"
            } else {
                "refused load"
            };
            *seen.entry(name.into()).or_default() += 1;
        }
    }
    println!("outcomes {seen:?}");
    println!("worst {:.3e} m, {:.3e} m/s", worst.0, worst.1);
    for kind in [
        "IGNITED ",
        "FINISHED ",
        "SKIPPED RESERVE",
        "SKIPPED FEED_LOST",
        "INTERRUPTED FEED_LOST",
        "INTERRUPTED DEPLETED",
        "INTERRUPTED LATE",
        "CANCELLED LATE",
        "refused leak",
        "refused load",
    ] {
        assert!(seen.get(kind).is_some_and(|n| *n >= 3), "too few {kind}");
    }
}

// ---- Exact instants ---------------------------------------------------------------

fn row(at: i64, burn: &str, state: &str, reason: &str, used: u64) -> (i64, String, u64) {
    (at, format!("{burn} {state} {reason}"), used)
}
fn rows(run: &Run) -> Vec<(i64, String, u64)> {
    run.records
        .iter()
        .map(|r| row(r.at_us - T, &r.burn, &r.state, &r.reason, r.spent_mg))
        .collect()
}

/// Full throttle uses 2.000003 mg/us, so each number here can be done by hand.
#[test]
fn a_command_on_an_edge_has_one_outcome() {
    let end = 1_000 + 100_001;
    let base = Script {
        fuel_mg: 1_000_000,
        legs: vec![
            ("p", burn("a", 1_000, 100_001, 1_000_000)),
            ("p", burn("b", end, 50_000, 1_000_000)),
        ],
        faults: vec![],
        end: 200_000,
    };
    let lit = |at, id: &str| row(at, id, "IGNITED", "", 0);
    let done = |at, id: &str, used| row(at, id, "FINISHED", "", used);
    let cut = |at, id: &str, why: &str, used| row(at, id, "INTERRUPTED", why, used);
    let cases = [
        // One microsecond before the end the first burn is cut and the next cancelled.
        (
            end - 1,
            Fault::Cancel(None),
            vec![
                lit(1_000, "a"),
                cut(end - 1, "a", "LATE", 200_000),
                row(end - 1, "b", "CANCELLED", "LATE", 0),
            ],
            200_000,
        ),
        // At the end the first burn has finished, and the next has not started.
        (
            end,
            Fault::Cancel(None),
            vec![
                lit(1_000, "a"),
                done(end, "a", 200_002),
                row(end, "b", "CANCELLED", "LATE", 0),
            ],
            200_002,
        ),
        // One microsecond later the next burn has used 2.000003 mg, plus 0.300003 carried.
        (
            end + 1,
            Fault::Cancel(None),
            vec![
                lit(1_000, "a"),
                done(end, "a", 200_002),
                lit(end, "b"),
                cut(end + 1, "b", "LATE", 2),
            ],
            200_004,
        ),
        // A closed valve cuts, skips or cuts the next burn in the same three places.
        (
            end - 1,
            Fault::Close,
            vec![
                lit(1_000, "a"),
                cut(end - 1, "a", "FEED_LOST", 200_000),
                row(end, "b", "SKIPPED", "FEED_LOST", 0),
            ],
            200_000,
        ),
        (
            end,
            Fault::Close,
            vec![
                lit(1_000, "a"),
                done(end, "a", 200_002),
                row(end, "b", "SKIPPED", "FEED_LOST", 0),
            ],
            200_002,
        ),
        (
            end + 1,
            Fault::Close,
            vec![
                lit(1_000, "a"),
                done(end, "a", 200_002),
                lit(end, "b"),
                cut(end + 1, "b", "FEED_LOST", 2),
            ],
            200_004,
        ),
        // 100,000.15 mg are used at 51,000 and 11 mg stay. 10.85 mg last 5.42 us.
        (
            51_000,
            Fault::Leak(899_989),
            vec![
                lit(1_000, "a"),
                cut(51_006, "a", "DEPLETED", 100_011),
                row(end, "b", "SKIPPED", "RESERVE", 0),
            ],
            100_011,
        ),
    ];
    for (at, fault, expected, spent) in cases {
        let s = Script {
            faults: vec![(at, fault)],
            ..base.clone()
        };
        let every: Vec<i64> = (at - 20..at + 20).collect();
        for (cuts, restore) in [(vec![], false), (every, true)] {
            let run = fly(T, &s, &cuts, restore);
            assert_eq!(rows(&run), expected, "{fault:?} at {at}");
            assert_eq!(run.ship.spent_mg(), spent, "{fault:?} at {at}");
            agree("by hand", T, &run, &expect(&s));
        }
    }
}

/// The reserve is judged on what is left after the carried fraction, and a burn that
/// ends as the tank empties has finished.
#[test]
fn the_reserve_is_exact_to_a_fraction_of_a_milligram() {
    let run = |fuel_mg, legs: Vec<Burn>| {
        let s = Script {
            fuel_mg,
            legs: legs.into_iter().map(|b| ("p", b)).collect(),
            faults: vec![],
            end: 1_100_000,
        };
        let run = fly(T, &s, &[], false);
        agree("reserve", T, &run, &expect(&s));
        rows(&run)
    };
    // The first burn leaves 799,997.699997 mg, which the tank shows as 799,998. The
    // second needs 600,000.9 mg, so 199,996.799997 mg can be held back, not 199,997.
    for (reserve_mg, state, reason) in [(199_996, "IGNITED", ""), (199_997, "SKIPPED", "RESERVE")] {
        let mut second = burn("b", 200_000, 300_000, 1_000_000);
        second.reserve_mg = reserve_mg;
        let seen = run(
            1_000_000,
            vec![burn("a", 1_000, 100_001, 1_000_000), second],
        );
        assert_eq!(seen[2], row(200_000, "b", state, reason, 0));
    }
    // One second of full thrust needs exactly 2,000,003 mg.
    let all = burn("a", 1_000, 1_000_000, 1_000_000);
    assert_eq!(
        run(2_000_003, vec![all.clone()])[1],
        row(1_001_000, "a", "FINISHED", "", 2_000_003)
    );
    assert_eq!(
        run(2_000_002, vec![all])[0],
        row(1_000, "a", "SKIPPED", "RESERVE", 0)
    );
}

/// After one second of full thrust no fraction is carried, so a command may take
/// the rest of the propellant. That ends the burn at once.
#[test]
fn a_command_that_empties_the_tank_ends_the_burn() {
    let s = Script {
        fuel_mg: 5_000_000,
        legs: vec![("p", burn("a", 1_000, 2_000_000, 1_000_000))],
        faults: vec![(1_001_000, Fault::Leak(5_000_000 - 2_000_003))],
        end: 1_500_000,
    };
    for (cuts, restore) in [(vec![], false), (vec![1_000_999, 1_001_001], true)] {
        let run = fly(T, &s, &cuts, restore);
        assert_eq!(
            rows(&run),
            [
                row(1_000, "a", "IGNITED", "", 0),
                row(1_001_000, "a", "INTERRUPTED", "DEPLETED", 2_000_003),
            ]
        );
        assert_eq!((run.ship.fuel_mg(), run.ship.burning()), (0, false));
        agree("drained", T, &run, &expect(&s));
    }
}

/// 1,000,000 mg at 2.000003 mg/us last 499,999.25 us, so the tank is empty at 500,000.
#[test]
fn manual_thrust_empties_the_tank_on_one_instant() {
    let full = Power {
        axis: Vector::y(),
        throttle_ppm: 1_000_000,
    };
    let run = |cuts: &[i64]| {
        let mut ship = craft(T, &Script::idle());
        let mut records = vec![];
        assert!(ship.set_manual(Some(full.clone())).unwrap());
        for cut in cuts {
            ship.advance(T + cut, &mut records).unwrap();
            let lit = *cut < 500_000;
            assert_eq!((ship.burning(), ship.fuel_mg() > 0), (lit, lit), "{cut}");
            let used = (2_000_003 * *cut as u64 / 1_000_000).min(1_000_000);
            assert_eq!(ship.spent_mg(), used, "{cut}");
            assert_eq!(ship.fuel_mg(), 1_000_000 - used, "{cut}");
            ship = bincode::deserialize(&encoded(&ship)).unwrap();
        }
        assert!(records.is_empty());
        ship
    };
    let whole = run(&[600_000]);
    let edges: Vec<i64> = (499_980..500_020).chain([600_000]).collect();
    let grid: Vec<i64> = (1..=60).map(|i| i * 10_000).collect();
    for cuts in [edges, grid] {
        let cut = run(&cuts);
        assert_eq!(cut.revision, whole.revision);
        let (a, b) = (cut.state().unwrap(), whole.state().unwrap());
        assert!((a.r_m - b.r_m).norm() <= POSITION_M);
        assert!((a.v_m_s - b.v_m_s).norm() <= VELOCITY_M_S);
    }
}

/// The vehicle steps a burn every 16,667 us. Save on those edges and beside them.
#[test]
fn a_restore_on_a_substep_edge_continues_the_same_flight() {
    let s = Script {
        fuel_mg: 5_000_000,
        legs: vec![("p", burn("a", 1_000, 900_001, 777_777))],
        faults: vec![(400_000, Fault::Shed(7.5)), (700_000, Fault::Close)],
        end: 1_000_000,
    };
    let whole = fly(T, &s, &[], false);
    let steps: Vec<i64> = (1..=20).map(|i| 1_000 + i * 16_667).collect();
    assert_eq!(whole.stops[1..=20], steps);
    for edge in steps {
        let saved = fly(
            T,
            &Script {
                faults: vec![],
                end: edge,
                ..s.clone()
            },
            &[],
            true,
        );
        assert!(saved.ship.now() > 1 << 53 && saved.ship.burning());
        // 1.555556331 mg/us never lands on a whole milligram here.
        let units = u128::from(FLOW) * 777_777 * (edge - 1_000) as u128;
        assert_ne!(units % MG, 0);
        assert_eq!(saved.ship.spent_mg(), (units / MG) as u64);

        // The same edge gives the same bytes. One microsecond away costs rounding only.
        let same = fly(T, &s, &[edge], true);
        assert_eq!(encoded(&same.ship), encoded(&whole.ship), "{edge}");
        for beside in [edge - 1, edge + 1] {
            let run = fly(T, &s, &[beside], true);
            same_ledger("beside", &run, &whole);
            agree("beside", T, &run, &expect(&s));
        }
    }
}

/// Coast is sampled from its anchor, so stops and restores do not touch it at all.
#[test]
fn a_restored_coast_is_bit_exact() {
    let mut low = craft(T, &Script::idle());
    low.mu_m3_s2 = 1e11;
    low.set_motion(Vector::x() * 200_000., Vector::y() * 500_000f64.sqrt())
        .unwrap();
    let end = T + 3_600_000_000;
    let mut whole = low.clone();
    whole.advance(end, &mut vec![]).unwrap();
    let mut d = Dice(28);
    for _ in 0..8 {
        let mut ship = low.clone();
        while ship.now() < end {
            let next = (ship.now() + 1 + d.roll(400_000_000)).min(end);
            ship.advance(next, &mut vec![]).unwrap();
            ship = bincode::deserialize(&encoded(&ship)).unwrap();
        }
        assert_eq!(encoded(&ship), encoded(&whole));
        assert_eq!(ship.state(), whole.state());
    }
}

#[test]
fn a_rejected_command_changes_nothing() {
    let s = Script {
        fuel_mg: 5_000_000,
        legs: vec![
            ("p", burn("a", 1_000, 300_000, 777_777)),
            ("q", burn("b", 400_000, 100_000, 500_000)),
        ],
        faults: vec![],
        end: 600_000,
    };
    // A substep edge inside the first burn, with part of a milligram carried.
    let edge = 1_000 + 3 * 16_667;
    let mut ship = craft(T, &s);
    let mut records = vec![];
    ship.advance(T + edge, &mut records).unwrap();
    let mut calm = (ship.clone(), records.clone());

    let now = ship.now();
    let fuel = ship.fuel_mg() as i64;
    let good = |start: i64| burn("c", T + start, 1_000, 500_000);
    let order = |id: &str, legs: Vec<Burn>| Plan {
        id: id.into(),
        legs: legs.into(),
    };
    let mut refuse = |name: &str, f: &dyn Fn(&mut Vehicle, &mut Vec<Record>) -> bool| {
        let before = (encoded(&ship), records.clone());
        assert!(f(&mut ship, &mut records), "{name} was accepted");
        assert_eq!(before, (encoded(&ship), records.clone()), "{name}");
    };
    let arm = |plan: Plan, why: &'static str| {
        move |v: &mut Vehicle, _: &mut Vec<Record>| v.arm(plan.clone(), T) == Err(why)
    };
    let mut wide = good(700_000);
    wide.power.axis *= 2.;
    let mut idle = good(700_000);
    idle.power.throttle_ppm = 0;
    refuse("empty plan", &arm(order("r", vec![]), "INVALID_PLAN"));
    refuse(
        "same plan",
        &arm(order("q", vec![good(700_000)]), "PLAN_EXISTS"),
    );
    refuse(
        "active plan",
        &arm(order("p", vec![good(700_000)]), "PLAN_EXISTS"),
    );
    refuse("long axis", &arm(order("r", vec![wide]), "INVALID_BURN"));
    refuse("no throttle", &arm(order("r", vec![idle]), "INVALID_BURN"));
    refuse("due now", &arm(order("r", vec![good(edge)]), "TOO_LATE"));
    // The first leg is good. The second is not, so neither is queued.
    refuse(
        "overlap",
        &arm(
            order(
                "r",
                vec![good(700_000), {
                    let mut late = good(700_999);
                    late.id = "d".into();
                    late
                }],
            ),
            "INTERVAL_CONFLICT",
        ),
    );
    refuse(
        "overlap queue",
        &arm(order("r", vec![good(499_999)]), "INTERVAL_CONFLICT"),
    );
    refuse("manual during a plan", &|v, _| {
        v.set_manual(Some(burn("m", 0, 1, 1).power)) == Ok(false)
    });
    refuse("unknown plan", &|v, r| {
        v.cancel(Some("r"), "LATE", r) == Ok(false)
    });
    refuse("back in time", &|v, r| v.advance(now - 1, r).is_err());
    refuse("over a week", &|v, r| {
        v.advance(now + 604_800_000_001, r).is_err()
    });
    refuse("past a boundary", &|v, r| {
        v.arrive(now + 16_668, r).is_err()
    });
    refuse("wrong solved mass", &|v, r| {
        let body = v.state().unwrap();
        v.arrive_solved(now + 16_667, body, r).is_err()
    });
    refuse("fuel overdraft", &|v, r| v.post_fuel(-fuel - 1, r).is_err());
    refuse("fuel in use", &|v, r| v.post_fuel(-fuel, r).is_err());
    refuse("tank full", &|v, r| {
        v.post_fuel(CAPACITY as i64 - fuel + 1, r).is_err()
    });
    refuse("cargo overdraft", &|v, _| {
        v.post_cargo(-1, Vector::zeros()).is_err()
    });
    refuse("cargo at no speed", &|v, _| {
        v.post_cargo(1, Vector::x() * f64::NAN).is_err()
    });
    for kg in [0., -1., f64::NAN, 1e6] {
        refuse("dry mass", &|v, _| v.shed_dry(kg).is_err());
    }
    refuse("frame change in a burn", &|v, _| {
        v.reframe_coast(now, "moon", 1., Vector::x() * 1e7, Vector::zeros())
            .is_err()
    });
    refuse("motion at the center", &|v, _| {
        v.set_motion(Vector::zeros(), Vector::zeros()).is_err()
    });

    // The craft that was refused so often flies on exactly like one left alone.
    for (ship, records) in [(&mut ship, &mut records), (&mut calm.0, &mut calm.1)] {
        ship.advance(T + s.end, records).unwrap();
    }
    assert_eq!(encoded(&ship), encoded(&calm.0));
    assert_eq!(records, calm.1);
    assert_eq!(facts(T, &records), expect(&s).facts);
}
