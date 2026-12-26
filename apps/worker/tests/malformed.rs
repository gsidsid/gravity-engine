//! Hostile input at every entry point the browser worker exports: JSON requests,
//! forecast cuts and replication chunks. Natively these are the same functions
//! that wasm-bindgen exports, except that a panic there would end the worker.
//!
//! The generator is a small seeded one, so this package needs no new dependency.
//! `GRAVITY_FUZZ_SEED` and `GRAVITY_FUZZ_SCALE` widen the search. A failure prints
//! the exact request: add it to `REGRESSIONS` with its cause.
#![cfg(all(
    feature = "trajectory",
    feature = "surface",
    feature = "flight",
    feature = "stream",
    feature = "predictive"
))]
use gravity_worker::{Planner, Receiver};
use serde_json::{Value, json};
use std::{
    any::Any,
    collections::BTreeMap,
    panic::{AssertUnwindSafe, catch_unwind, resume_unwind},
    sync::LazyLock,
    time::{Duration, Instant},
};

/// Peak heap use of one call on this thread.
mod meter {
    use std::{
        alloc::{GlobalAlloc, Layout, System},
        cell::Cell,
    };
    thread_local! {
        static LIVE: Cell<isize> = const { Cell::new(0) };
        static PEAK: Cell<isize> = const { Cell::new(0) };
    }
    struct Meter;
    fn add(n: isize) {
        let _ = LIVE.try_with(|live| {
            live.set(live.get() + n);
            let _ = PEAK.try_with(|peak| peak.set(peak.get().max(live.get())));
        });
    }
    // SAFETY: every call is forwarded unchanged to the system allocator.
    unsafe impl GlobalAlloc for Meter {
        unsafe fn alloc(&self, l: Layout) -> *mut u8 {
            add(l.size() as isize);
            unsafe { System.alloc(l) }
        }
        unsafe fn alloc_zeroed(&self, l: Layout) -> *mut u8 {
            add(l.size() as isize);
            unsafe { System.alloc_zeroed(l) }
        }
        unsafe fn dealloc(&self, p: *mut u8, l: Layout) {
            add(-(l.size() as isize));
            unsafe { System.dealloc(p, l) }
        }
        unsafe fn realloc(&self, p: *mut u8, l: Layout, n: usize) -> *mut u8 {
            add(n as isize - l.size() as isize);
            unsafe { System.realloc(p, l, n) }
        }
    }
    #[global_allocator]
    static METER: Meter = Meter;
    pub fn peak<T>(work: impl FnOnce() -> T) -> (T, usize) {
        let base = LIVE.get();
        PEAK.set(base);
        let out = work();
        (out, (PEAK.get() - base) as usize)
    }
}

/// SplitMix64.
struct Rng(u64);
impl Rng {
    fn new(stream: u64) -> Self {
        Self(setting("GRAVITY_FUZZ_SEED", 84) ^ (stream << 32))
    }
    fn next(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9e37_79b9_7f4a_7c15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
        z ^ (z >> 31)
    }
    fn below(&mut self, n: usize) -> usize {
        (self.next() % n as u64) as usize
    }
    fn pick<T: Clone>(&mut self, from: &[T]) -> T {
        from[self.below(from.len())].clone()
    }
}
fn setting(name: &str, default: u64) -> u64 {
    std::env::var(name).map_or(default, |v| v.parse().expect(name))
}
fn scaled(cases: usize) -> usize {
    cases * setting("GRAVITY_FUZZ_SCALE", 1) as usize
}

static HOSTILE: LazyLock<Vec<Value>> = LazyLock::new(|| {
    vec![
        json!(null),
        json!(true),
        json!(""),
        json!("NaN"),
        json!("x".repeat(300)),
        json!("9223372036854775807"),
        json!("-9223372036854775808"),
        json!("18446744073709551615"),
        json!("1"),
        json!([]),
        json!({}),
        json!(0),
        json!(-0.0),
        json!(1),
        json!(-1),
        json!(4294967295u32),
        json!(u64::MAX),
        json!(i64::MIN),
        json!(i64::MAX),
        json!(1e308),
        json!(-1e308),
        json!(5e-324),
        json!(1e-9),
        json!(1e6),
        json!([0, 0, 0]),
        json!([1e200, 1e200, 1e200]),
        (0..200).fold(json!(0), |v, _| Value::Array(vec![v])),
    ]
});
const RAW: [&str; 6] = ["1e999", "-1e999", "NaN", "Infinity", "01", "\"\\ud800\""];
const SCALE: [f64; 9] = [-1., 0., 0.5, 1.001, 2., 1e-6, 1e6, 1e12, 1e200];

fn paths(v: &Value, at: String, out: &mut Vec<String>) {
    match v {
        Value::Object(m) => m
            .iter()
            .for_each(|(k, v)| paths(v, format!("{at}/{k}"), out)),
        Value::Array(a) => a
            .iter()
            .enumerate()
            .for_each(|(i, v)| paths(v, format!("{at}/{i}"), out)),
        _ => {}
    }
    out.push(at);
}
/// Change one to three places in a request, sometimes also its text.
fn damage(doc: &Value, rng: &mut Rng) -> String {
    let mut doc = doc.clone();
    let mut raw = None;
    for _ in 0..1 + rng.below(3) {
        let mut all = vec![];
        paths(&doc, String::new(), &mut all);
        let path = rng.pick(&all);
        let spot = doc.pointer_mut(&path).unwrap();
        match rng.below(12) {
            0..=3 => *spot = rng.pick(&HOSTILE),
            4 => {
                *spot = json!("@raw@");
                raw = Some(rng.pick(&RAW));
            }
            5 => {
                if let Some(m) = spot.as_object_mut() {
                    m.insert("surprise".into(), json!(1));
                }
            }
            6 => {
                if let Some(a) = spot.as_array_mut().filter(|a| !a.is_empty()) {
                    a.push(a[0].clone());
                }
            }
            7 => {
                if let Some((up, key)) = path.rsplit_once('/') {
                    match doc.pointer_mut(up).unwrap() {
                        Value::Object(m) => drop(m.remove(key)),
                        Value::Array(a) => drop(a.remove(key.parse().unwrap())),
                        _ => unreachable!(),
                    }
                }
            }
            _ => {
                let k = rng.pick(&SCALE);
                if let Some(n) = spot.as_f64() {
                    let n = n * k;
                    *spot = if n.fract() == 0. && n.abs() < 9e15 {
                        json!(n as i64)
                    } else {
                        json!(n)
                    };
                } else if let Some(n) = spot.as_str().and_then(|s| s.parse::<i64>().ok()) {
                    *spot = json!(((n as f64 * k) as i64).to_string());
                }
            }
        }
    }
    let mut text = doc.to_string();
    if let Some(raw) = raw {
        text = text.replace("\"@raw@\"", raw);
    }
    // Requests are ASCII, so any cut or replaced byte is still a valid string.
    if rng.below(8) == 0 {
        text.truncate(rng.below(text.len()));
    } else if rng.below(8) == 0 {
        let at = rng.below(text.len());
        text.replace_range(at..=at, rng.pick(&["\"", "-", "9", ",", "}", "e", " "]));
    }
    text
}

struct Entry {
    name: &'static str,
    call: fn(&str) -> Result<String, String>,
    /// Longest accepted request, in bytes.
    limit: usize,
    cases: usize,
    sample: Value,
    /// Output fields that are null by design. Any other null is a lost number.
    nullable: &'static [&'static str],
}
fn thermal() -> Value {
    json!({"skin_k":900.,"core_k":320.,"coating_kg":200.})
}
/// A world without land, so that a damaged seed costs little.
fn open_sea() -> Value {
    json!({"theme":"ocean","seed":7,"port":false})
}
fn craft_parts() -> Value {
    let slab = |x: [f64; 2], y: f64, z: [f64; 2]| {
        let mut points = vec![];
        for (x, y) in [(x[0], y), (x[0], -y), (x[1], y), (x[1], -y)] {
            points.push([x, y, z[0]]);
            points.push([x, y, z[1]]);
        }
        json!(points)
    };
    json!([{"points_m":slab([-6., 6.], 1., [-1., 1.])},
        {"points_m":slab([-2., 1.], 0.1, [0.95, 6.]),"lifting":true},
        {"points_m":slab([-3., -2.01], 0.08, [1., 6.]),"lifting":true,
            "hinge":{"ends_m":[[-2., 0., 1.],[-2., 0., 6.]],"travel_rad":[-0.4,0.4],"rate_rad_s":2.}}])
}
fn entries() -> Vec<Entry> {
    let craft = json!({"position_m":[6771000.,0.,0.],"velocity_m_s":[0.,7672.5,0.],"fuel_kg":8000.,"time_s":10.});
    let low = json!({"position_m":[6421000.,0.,0.],"velocity_m_s":[-120.,2000.,0.],"fuel_kg":900.,"time_s":60.});
    let mut surface: Value =
        serde_json::from_str(include_str!("../../../examples/surface/entry.json")).unwrap();
    surface["segments"][0]["duration_us"] = json!("200000");
    surface["trace_every_ticks"] = json!(2);
    let mut landing: Value =
        serde_json::from_str(include_str!("../../../examples/surface/landing.json")).unwrap();
    let first = landing["segments"][0].clone();
    landing["segments"] = json!([first]);
    landing["segments"][0]["duration_us"] = json!("200000");
    let scenario: Value = serde_json::from_str(include_str!(
        "../../../examples/orbital/contracts/nacre-kite.json"
    ))
    .unwrap();
    let envelope: Value = serde_json::from_str(include_str!(
        "../../../examples/orbital/contracts/arm-plan.json"
    ))
    .unwrap();
    let base = Entry {
        name: "",
        call: gravity_worker::timer,
        limit: 4096,
        cases: 4000,
        sample: json!(null),
        nullable: &[],
    };
    vec![
        Entry {
            name: "timer",
            limit: 4 * 1024 * 1024,
            cases: 800,
            sample: json!([{"id":"t","epoch_us":"9007199254740993","initial_units":100,"units_per_us":1,
                "start_us":"10","end_us":"50","loss_us":"20","loss_units":30,"stop_us":"60","cut_us":"30"}]),
            ..base
        },
        Entry {
            name: "surface entry",
            call: gravity_worker::surface,
            limit: 65_536,
            cases: 200,
            sample: surface,
            nullable: &["support", "apoapsis_m"],
        },
        Entry {
            name: "surface landing",
            call: gravity_worker::surface,
            limit: 65_536,
            cases: 50,
            sample: landing,
            nullable: &["support", "apoapsis_m"],
        },
        Entry {
            name: "steer",
            call: gravity_worker::steer,
            limit: 2048,
            sample: json!({"attitude_xyzw":[0.,0.,0.6,0.8],"omega_rad_s":[0.1,-0.2,0.],"axes":[1.,0.,-0.5],
                "authority":0.8,"assist":true,"step_s":0.05,"rcs_kg":40.}),
            ..base
        },
        Entry {
            name: "hardware",
            call: gravity_worker::hardware,
            limit: 49_152,
            cases: 2000,
            sample: json!({"step_s":0.25,"nose":[1.,0.,0.],"velocity_m_s":[-50.,7000.,0.],"heat_w":4e6,
                "dynamic_pressure_pa":20000.,"fuel_kg":20.,"burned_kg":2.,"coating_kg":2.,"ablated_kg":0.01,
                "impact_m_s":3.,"up":[0.,1.,0.]}),
            ..base
        },
        Entry {
            name: "descent",
            call: gravity_worker::descent,
            limit: 49_152,
            cases: 1500,
            sample: json!({"state":low,"dry_kg":2900.,"shield_kg":300.,"thermal":thermal(),
                "nose":[1.,0.,0.],"throttle":0.5,"step_s":0.1,"pad":[1.,0.,0.],"slender_drag":0.14,
                "airframe":{"attitude_xyzw":[0.,0.,0.,1.],"omega_rad_s":[0.1,0.,-0.05],
                    "stick":[0.2,0.,-0.5],"inertia_kg_m2":60000.,"flaps_rad":[0.1],
                    "parts":craft_parts()}}),
            ..base
        },
        Entry {
            name: "airframe",
            call: gravity_worker::airframe,
            limit: 32_768,
            cases: 300,
            sample: craft_parts(),
            ..base
        },
        Entry {
            name: "skin",
            call: gravity_worker::skin,
            limit: 65_536,
            cases: 300,
            sample: json!({"world":open_sea(),"position_m":[6373500.,0.,0.],
                "velocity_m_s":[20.,560.,0.],"time_s":600.,"attitude_xyzw":[0.,0.,0.6,0.8],
                "omega_rad_s":[0.1,0.,0.],"sun_w_m2":[300.,900.,0.],"step_s":1.,
                "patches":[{"offset_m":[5.,0.,0.],"normal":[1.,0.,0.],"area_m2":4.,"radius_m":0.5,
                    "rating_pa":60000.}],
                "inner_k":[290.],"backing_w_m2_k":5.,"frost":[{"ice_m":0.001,"snow_m":0.02,"wet":0.5}]}),
            ..base
        },
        Entry {
            name: "outlook",
            call: gravity_worker::outlook,
            limit: 1024,
            cases: 60,
            sample: json!({"world":open_sea(),"position_m":[6373500.,0.,0.],"time_s":600.,
                "reach_m":40000.,"span_s":5.,"sun_w_m2":900.}),
            ..base
        },
        Entry {
            name: "sandbox",
            call: gravity_worker::sandbox,
            cases: 2500,
            sample: json!({"state":craft,"step_s":30.,"throttle":0.7,"aim":"retrograde","samples":16,"dry_kg":2900.}),
            nullable: &["apoapsis_m", "period_s"],
            ..base
        },
        Entry {
            name: "sandbox start",
            call: gravity_worker::sandbox,
            cases: 2500,
            sample: json!({"altitude_m":400000.,"eccentricity":0.1,"fuel_kg":500.,"step_s":60.,"throttle":0.4,
                "aim":{"inertial":[0.,0.6,0.8]},"samples":8,"dry_kg":2900.}),
            nullable: &["apoapsis_m", "period_s"],
            ..base
        },
        Entry {
            name: "orbit",
            call: gravity_worker::orbit,
            limit: 2048,
            cases: 800,
            sample: json!({"at_us":"9007199254740993","altitude_m":1350000,"eccentricity":0.2,"samples":32}),
            ..base
        },
        Entry {
            name: "flight",
            call: gravity_worker::flight,
            limit: 4 * 1024 * 1024,
            cases: 120,
            sample: json!([{"id":"flight-test","scenario":scenario,"envelope":envelope,
                "loss":{"at_us":"9007199879370265","loss_mg":"12000000"}}]),
            ..base
        },
    ]
}
/// Requests that once broke an entry point, with the cause.
const REGRESSIONS: &[(&str, &str)] = &[];

/// The path of a null that should have been a number.
fn lost_number(v: &Value, allowed: &[&str]) -> Option<String> {
    match v {
        Value::Null => Some(String::new()),
        Value::Array(a) => a
            .iter()
            .enumerate()
            .find_map(|(i, v)| Some(format!("/{i}{}", lost_number(v, allowed)?))),
        Value::Object(m) => m
            .iter()
            .filter(|(k, v)| !(v.is_null() && allowed.contains(&k.as_str())))
            .find_map(|(k, v)| Some(format!("/{k}{}", lost_number(v, allowed)?))),
        _ => None,
    }
}
/// Call an entry point once and hold it to the rules. Returns whether it accepted
/// the request, its peak heap use and its time, or what went wrong.
fn check(e: &Entry, input: &str) -> Result<(bool, usize, Duration), String> {
    let start = Instant::now();
    let (got, peak) = meter::peak(|| catch_unwind(AssertUnwindSafe(|| (e.call)(input))));
    let time = start.elapsed();
    if peak > 32 << 20 {
        return Err(format!("{peak} B of heap"));
    }
    match got {
        Ok(Ok(out)) => {
            let out: Value = serde_json::from_str(&out).map_err(|e| format!("not JSON: {e}"))?;
            match lost_number(&out, e.nullable) {
                Some(path) => Err(format!("null in output at {path}")),
                None => Ok((true, peak, time)),
            }
        }
        Ok(Err(why)) if why.is_empty() => Err("silent refusal".into()),
        Ok(Err(_)) => Ok((false, peak, time)),
        Err(cause) => Err(format!("panic: {}", message(&*cause))),
    }
}
fn message(cause: &(dyn Any + Send)) -> String {
    cause
        .downcast_ref::<String>()
        .cloned()
        .or_else(|| cause.downcast_ref::<&str>().map(|s| s.to_string()))
        .unwrap_or_default()
}

#[test]
fn damaged_requests_are_answered_or_refused() {
    let mut failures = BTreeMap::new();
    for (stream, e) in entries().iter().enumerate() {
        assert!(check(e, &e.sample.to_string()).unwrap().0, "{}", e.name);
        let mut rng = Rng::new(stream as u64);
        let (cases, mut ok, mut most, mut slowest) = (scaled(e.cases), 0, 0, Duration::ZERO);
        let start = Instant::now();
        for _ in 0..cases {
            let request = damage(&e.sample, &mut rng);
            match check(e, &request) {
                Ok((took, peak, time)) => {
                    ok += usize::from(took);
                    most = most.max(peak);
                    slowest = slowest.max(time);
                }
                // Keep one request for each distinct problem.
                Err(why) => {
                    failures.entry((e.name, why)).or_insert(request);
                }
            }
        }
        eprintln!(
            "{:16} {cases} cases, {ok} accepted, peak {most} B, slowest {slowest:.1?}, total {:.1?}",
            e.name,
            start.elapsed()
        );
        assert!(ok > 0 && ok < cases, "{}: one-sided generator", e.name);
    }
    for ((name, why), request) in &failures {
        eprintln!("{name}: {why}\n  {request}");
    }
    assert!(failures.is_empty(), "{} distinct failures", failures.len());
}
#[test]
fn past_failures_stay_fixed() {
    for (name, input) in REGRESSIONS {
        let all = entries();
        check(all.iter().find(|e| e.name == *name).unwrap(), input).unwrap();
    }
}
#[test]
fn length_depth_and_type_limits_hold() {
    for e in entries() {
        let sample = e.sample.to_string();
        let long = sample.clone() + &" ".repeat(e.limit + 1 - sample.len());
        let (ok, peak, _) = check(&e, &long).unwrap();
        assert!(!ok && peak < 65_536, "{}: {peak}", e.name);
        if e.limit < 1 << 20 {
            assert!(
                check(&e, &long[..e.limit]).unwrap().0,
                "{} at its limit",
                e.name
            );
        }
        for open in ["[", "{\"a\":", "[{\"id\":"] {
            let deep = open.repeat(e.limit.min(200_000) / open.len());
            let (ok, peak, _) = check(&e, &deep).unwrap();
            assert!(!ok && peak < 262_144, "{}: {peak}", e.name);
        }
        for odd in ["", "null", "0", "[]", "{}", "\"x\"", "[null]"] {
            assert!(!check(&e, odd).unwrap().0, "{} accepted {odd}", e.name);
        }
    }
}

const E: i64 = 9_007_199_254_740_993;
/// The private bincode layout of `gravity_flight::Vehicle`, written out by hand
/// because this package does not depend on that crate. If the layout changes, the
/// clean cut in `a_bad_cut_or_request_leaves_the_planner_usable` is refused.
fn cut() -> Vec<u8> {
    let mut b = vec![];
    fn int(b: &mut Vec<u8>, all: &[u64]) {
        all.iter().for_each(|v| b.extend(v.to_le_bytes()));
    }
    fn real(b: &mut Vec<u8>, all: &[f64]) {
        all.iter().for_each(|v| b.extend(v.to_le_bytes()));
    }
    fn text(b: &mut Vec<u8>, s: &str) {
        int(b, &[s.len() as u64]);
        b.extend(s.bytes());
    }
    let (fuel, capacity, flow) = (500_000_000, 800_000_000, 3_000_000);
    text(&mut b, "inertial");
    text(&mut b, "main");
    int(&mut b, &[flow]);
    real(&mut b, &[3000.]);
    int(&mut b, &[capacity]);
    real(&mut b, &[3.986004418e14, 1000.]);
    // Cargo, revision and configuration, then the clock and its anchor.
    int(&mut b, &[0, 1, 1]);
    text(&mut b, &E.to_string());
    text(&mut b, &E.to_string());
    real(&mut b, &[6_771_000., 0., 0., 0., 7672.5, 0., 1500.]);
    // Two ports and the valve between them.
    int(&mut b, &[2]);
    for (id, units) in [("1", fuel), ("2", 0)] {
        text(&mut b, id);
        text(&mut b, "mg");
        int(&mut b, &[capacity, units]);
    }
    int(&mut b, &[1]);
    for s in ["3", "1", "2"] {
        text(&mut b, s);
    }
    int(&mut b, &[flow * 2 + 1_000_000]);
    b.push(1);
    b.extend([0; 4]);
    // Residual, spent, no plans, nothing active and no manual input.
    int(&mut b, &[0, 0, 0]);
    b.extend([0, 0]);
    b
}
fn job() -> Value {
    let at = |us: i64| (E + us).to_string();
    json!({"job":"7","source":{"scope":"pilot","generation":"2","subject":"1","owner_epoch":"1","config":"1",
        "revision":"1","rules":"fleet.1","content":"test.1","at_us":at(0),"valid_until_us":at(500_000)},
        "stages":[
            {"at_us":at(100_000),"edit":{"op":"schedule","plan":{"id":"p","legs":[{"id":"a","start_us":at(1_001_337),
                "duration_us":"2125001","reserve_mg":1,"power":{"axis":[0.,0.,1.],"throttle_ppm":480_003}}]}}},
            {"at_us":at(2_000_000),"edit":null},
            {"at_us":at(9_000_000),"edit":{"op":"feed","enabled":false}}],
        "limits":{"work":2000,"stages":16,"horizon_us":60_000_000,"cache_bytes":1_000_000,"output_bytes":1_000_000}})
}
fn readings(p: &mut Planner) -> Value {
    let out = p.evaluate(&cut(), &job().to_string()).unwrap();
    let mut out: Value = serde_json::from_str(&out).unwrap();
    out["trace"]["readings"].take()
}

#[test]
fn a_bad_cut_or_request_leaves_the_planner_usable() {
    let mut p = Planner::new();
    let clean = readings(&mut p);
    assert_eq!(clean.as_array().unwrap().len(), 3);
    let mut rng = Rng::new(100);
    let (cases, mut ok, mut most) = (scaled(700), 0, 0);
    for i in 0..cases {
        let mut bytes = cut();
        let mut request = job().to_string();
        if i % 2 == 0 {
            for _ in 0..1 + rng.below(3) {
                let at = rng.below(bytes.len());
                match rng.below(8) {
                    0 => bytes.truncate(at.max(1)),
                    1 => drop(bytes.splice(at..at, [rng.next() as u8])),
                    _ => bytes[at] ^= 1 << rng.below(8),
                }
            }
        } else {
            request = damage(&job(), &mut rng);
        }
        let run = || meter::peak(|| p.evaluate(&bytes, &request).is_ok());
        match catch_unwind(AssertUnwindSafe(run)) {
            Ok((took, peak)) => {
                ok += usize::from(took);
                most = most.max(peak);
            }
            Err(cause) => {
                eprintln!("planner failed on cut {bytes:?}\nand request {request}");
                resume_unwind(cause)
            }
        }
        if i % 50 == 0 {
            assert_eq!(readings(&mut p), clean, "case {i}");
        }
    }
    eprintln!("planner          {cases} cases, {ok} accepted, peak {most} B");
    assert!(ok > 0 && ok < cases && most < 32 << 20);
    for n in 0..cut().len() {
        assert!(p.evaluate(&cut()[..n], &job().to_string()).is_err());
    }
    assert!(
        p.evaluate(&vec![0; 64 * 1024 + 1], &job().to_string())
            .is_err()
    );
    // A good request, padded with spaces to the limit and one past it.
    let good = job().to_string();
    let long = good.clone() + &" ".repeat(512 * 1024 + 1 - good.len());
    assert!(p.evaluate(&cut(), &long).is_err());
    assert!(p.evaluate(&cut(), &long[..long.len() - 1]).is_ok());
    assert_eq!(readings(&mut p), clean);
}

mod stream {
    use super::*;
    use gravity_transport::{FRAME_LIMIT, wire};
    use prost::Message;

    fn frame(id: u64, base: u64, byte: u8) -> wire::Frame {
        wire::Frame {
            id,
            base,
            count: 1,
            tick: id,
            changed: vec![wire::Section {
                key: "model".into(),
                value: Some(wire::Payload {
                    feature: "fixture".into(),
                    data: vec![byte; 24],
                }),
            }],
            removed: vec![],
            ..Default::default()
        }
    }
    #[test]
    fn damaged_chunks_never_publish_a_partial_projection() {
        let mut rng = Rng::new(200);
        let (cases, mut installed) = (scaled(6000), 0);
        for _ in 0..cases {
            let mut r = Receiver::new(0);
            r.receive(&frame(1, 0, 1).encode_to_vec()).unwrap().unwrap();
            assert!(
                r.receive(&frame(2, 1, 2).encode_to_vec()).is_err(),
                "undrained"
            );
            r.take().unwrap();
            let mut bytes = frame(2, 1, 2).encode_to_vec();
            for _ in 0..1 + rng.below(3) {
                let at = rng.below(bytes.len());
                match rng.below(8) {
                    0 => bytes.truncate(at.max(1)),
                    1 => drop(bytes.splice(at..at, [rng.next() as u8])),
                    _ => bytes[at] ^= 1 << rng.below(8),
                }
            }
            let (got, peak) = meter::peak(|| r.receive(&bytes));
            assert!(peak < 1 << 20, "{peak} B for {bytes:?}");
            let shown = r.take();
            let ack = got
                .ok()
                .flatten()
                .map(|a| wire::Ack::decode(a.as_slice()).unwrap());
            let whole = ack.is_some_and(|a| !a.missing_base);
            assert_eq!(shown.is_some(), whole, "{bytes:?}");
            if let Some(view) = shown {
                wire::Frame::decode(view.as_slice()).unwrap();
                installed += 1;
                continue;
            }
            // The refused chunk left the acknowledged base in place.
            r.receive(&frame(3, 1, 3).encode_to_vec()).unwrap().unwrap();
            let view = wire::Frame::decode(r.take().unwrap().as_slice()).unwrap();
            assert_eq!(view.changed, frame(3, 1, 3).changed);
        }
        eprintln!("receiver         {cases} cases, {installed} installed");
        assert!(installed > 0 && installed < cases);
        // A good chunk with an unknown field 100, padded to the limit and one past it.
        let padded = |size: usize| {
            let mut bytes = frame(1, 0, 1).encode_to_vec();
            bytes.extend([0xa2, 0x06]);
            let rest = size - bytes.len() - 3;
            bytes.extend([
                rest as u8 | 0x80,
                (rest >> 7) as u8 | 0x80,
                (rest >> 14) as u8,
            ]);
            bytes.resize(size, 0);
            bytes
        };
        assert!(
            Receiver::new(0)
                .receive(&padded(FRAME_LIMIT))
                .unwrap()
                .is_some()
        );
        assert!(Receiver::new(0).receive(&padded(FRAME_LIMIT + 1)).is_err());
    }
}
