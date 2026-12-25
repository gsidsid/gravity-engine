//! Hostile ship designs: blueprint text, legacy documents, edits and published
//! revisions whose files were changed after the fact.
//!
//! Runs are seeded. `PROPTEST_RNG_SEED` and `PROPTEST_CASES` widen the search. A
//! failing seed is written beside this file as `malformed.regressions`: keep it,
//! and add a named test for the cause.
use gravity_content::{digest, parse};
use gravity_fleet::Access::SharedService;
use gravity_workshop::Blueprint;
use proptest::{collection::vec, prelude::*, sample::Index, test_runner::*};
use serde_json::{Value, json};
use std::{fs, path::Path};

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

fn config(cases: u32) -> Config {
    let base = Config::default();
    Config {
        cases: std::env::var_os("PROPTEST_CASES").map_or(cases, |_| base.cases),
        rng_seed: match base.rng_seed {
            RngSeed::Random => RngSeed::Fixed(84),
            seed => seed,
        },
        failure_persistence: Some(Box::new(FileFailurePersistence::WithSource("regressions"))),
        ..base
    }
}

/// One change to a JSON document. Raw tokens reach forms that a `Value` cannot hold.
#[derive(Clone, Debug)]
enum Edit {
    Put(Index, Value),
    Raw(Index, &'static str),
    Scale(Index, f64),
    Drop(Index),
    Extra(Index),
    Again(Index),
}
fn hostile() -> impl Strategy<Value = Value> {
    let deep = (0..200).fold(json!(0), |v, _| Value::Array(vec![v]));
    prop::sample::select(vec![
        json!(null),
        json!(true),
        json!(""),
        json!("NaN"),
        json!("../../x"),
        json!("x".repeat(5000)),
        json!("9223372036854775807"),
        json!("-9223372036854775808"),
        json!("18446744073709551615"),
        json!([]),
        json!({}),
        json!(0),
        json!(-0.0),
        json!(1),
        json!(-1),
        json!(2),
        json!(4294967295u32),
        json!(u64::MAX),
        json!(i64::MIN),
        json!(1e308),
        json!(-1e308),
        json!(5e-324),
        json!(1e-9),
        json!(1e6),
        json!([0, 0, 0]),
        deep,
    ])
}
const RAW: &str = "@raw@";
fn edit() -> impl Strategy<Value = Edit> {
    prop_oneof![
        4 => (any::<Index>(), hostile()).prop_map(|(i, v)| Edit::Put(i, v)),
        1 => (any::<Index>(), prop::sample::select(vec!["1e999", "-1e999", "NaN", "Infinity", "01", "1.", "\"\\ud800\""]))
            .prop_map(|(i, s)| Edit::Raw(i, s)),
        4 => (any::<Index>(), prop::sample::select(vec![-1., 0., 0.5, 1.001, 2., 1e-6, 1e6, 1e12, 1e200]))
            .prop_map(|(i, k)| Edit::Scale(i, k)),
        1 => any::<Index>().prop_map(Edit::Drop),
        1 => any::<Index>().prop_map(Edit::Extra),
        1 => any::<Index>().prop_map(Edit::Again),
    ]
}
fn paths(v: &Value, at: String, out: &mut Vec<String>) {
    match v {
        Value::Object(m) => m.iter().for_each(|(k, v)| {
            let k = k.replace('~', "~0").replace('/', "~1");
            paths(v, format!("{at}/{k}"), out)
        }),
        Value::Array(a) => a
            .iter()
            .enumerate()
            .for_each(|(i, v)| paths(v, format!("{at}/{i}"), out)),
        _ => {}
    }
    out.push(at);
}
fn list(v: &Value, keep: impl Fn(&Value) -> bool) -> Vec<String> {
    let mut all = vec![];
    paths(v, String::new(), &mut all);
    all.retain(|p| keep(v.pointer(p).unwrap()));
    all
}
fn apply(doc: &mut Value, edits: &[Edit]) -> Vec<u8> {
    let mut raw = vec![];
    for e in edits {
        let (at, keep): (&Index, fn(&Value) -> bool) = match e {
            Edit::Put(i, _) | Edit::Raw(i, _) | Edit::Drop(i) => (i, |_| true),
            Edit::Scale(i, _) => (i, Value::is_number),
            Edit::Extra(i) => (i, Value::is_object),
            Edit::Again(i) => (i, |v| v.as_array().is_some_and(|a| !a.is_empty())),
        };
        let all = list(doc, keep);
        if all.is_empty() {
            continue;
        }
        let path = at.get(&all);
        let spot = doc.pointer_mut(path).unwrap();
        match e {
            Edit::Put(_, v) => *spot = v.clone(),
            Edit::Raw(_, s) => {
                *spot = json!(format!("{RAW}{}", raw.len()));
                raw.push(*s);
            }
            Edit::Scale(_, k) => {
                let n = spot.as_f64().unwrap() * k;
                *spot = if n.fract() == 0. && n.abs() < 9e15 {
                    json!(n as i64)
                } else {
                    json!(n)
                };
            }
            Edit::Extra(_) => spot["surprise"] = json!(1),
            Edit::Again(_) => {
                let a = spot.as_array_mut().unwrap();
                a.push(a[0].clone());
            }
            Edit::Drop(_) => {
                let Some((up, key)) = path.rsplit_once('/') else {
                    continue;
                };
                match doc.pointer_mut(up).unwrap() {
                    Value::Object(m) => drop(m.remove(key)),
                    Value::Array(a) => drop(a.remove(key.parse().unwrap())),
                    _ => unreachable!(),
                }
            }
        }
    }
    let mut text = doc.to_string();
    for (i, s) in raw.iter().enumerate() {
        text = text.replace(&format!("\"{RAW}{i}\""), s);
    }
    text.into_bytes()
}

const DOC: &[u8] = include_bytes!("../../../examples/workshop/shipyard.json");
fn doc() -> Value {
    serde_json::from_slice(DOC).unwrap()
}
fn yard() -> Blueprint {
    Blueprint::parse(DOC).unwrap()
}
fn text(b: &Blueprint) -> String {
    serde_json::to_string(b).unwrap()
}
/// Room for a compiled scene, which is far larger than its text.
const BUDGET: usize = 48 * 1024 * 1024;

/// Compile, then run one tick. A design that compiles is one a host would start.
fn build(b: &Blueprint) -> Result<bool, TestCaseError> {
    let before = text(b);
    let (built, peak) = meter::peak(|| b.compile(SharedService));
    prop_assert!(peak < BUDGET, "{} B", peak);
    prop_assert_eq!(text(b), before);
    match built {
        Ok(c) => {
            prop_assert!(c.world.validate().is_ok());
            let _ = c.world.propose(&[]);
            Ok(true)
        }
        Err(e) => {
            prop_assert!(!e.is_empty());
            Ok(false)
        }
    }
}
fn files(at: &Path) -> usize {
    fs::read_dir(at).map_or(0, |d| {
        d.flatten()
            .map(|e| match e.file_type().unwrap().is_dir() {
                true => files(&e.path()),
                false => 1,
            })
            .sum()
    })
}

proptest! {
    #![proptest_config(config(300))]
    #[test]
    fn damaged_blueprints_compile_or_explain(edits in vec(edit(), 1..4)) {
        let raw = apply(&mut doc(), &edits);
        let (got, peak) = meter::peak(|| Blueprint::parse(&raw));
        prop_assert!(peak < 64 * raw.len() + 65_536, "{} B for {} B", peak, raw.len());
        if let Ok(b) = got {
            build(&b)?;
        }
    }
    #[test]
    fn damaged_text_is_parsed_or_refused(cut in any::<Index>(), at in any::<Index>(), bit in 0u8..8) {
        let _ = Blueprint::parse(&DOC[..cut.index(DOC.len())]);
        let mut raw = DOC.to_vec();
        raw[at.index(DOC.len())] ^= 1 << bit;
        if let Ok(b) = Blueprint::parse(&raw) {
            build(&b)?;
        }
    }
    #[test]
    fn damaged_legacy_documents_migrate_or_explain(edits in vec(edit(), 0..3)) {
        let mut old = doc();
        old["schema"] = json!(0);
        let env = old["environment"].as_object_mut().unwrap();
        let radius = env.remove("primary_radius_m").unwrap();
        env.insert("radius_m".into(), radius);
        let raw = apply(&mut old, &edits);
        match Blueprint::migrate(&raw) {
            Ok(b) => prop_assert!(build(&b)?),
            Err(e) => prop_assert!(!e.is_empty() && !edits.is_empty(), "{}", e),
        }
    }
    /// An edit either yields a design that compiles or changes nothing.
    #[test]
    fn hostile_edits_never_change_the_original(
        moves in vec((any::<Index>(), hostile(), 0u8..8), 1..4),
    ) {
        let source = yard();
        let before = text(&source);
        let all = list(&doc(), |_| true);
        let patch = moves
            .iter()
            .map(|(i, v, op)| match op {
                0 => json!({"op":"remove","path":i.get(&all)}),
                1 => json!({"op":"replace","path":format!("{}/nowhere", i.get(&all)),"value":v}),
                2 => json!({"op":"copy","from":"/id","path":i.get(&all)}),
                _ => json!({"op":"replace","path":i.get(&all),"value":v}),
            })
            .collect::<Vec<_>>();
        if let Ok(patch) = parse(json!(patch).to_string().as_bytes())
            && let Ok(next) = source.revise(&patch)
        {
            prop_assert!(moves.iter().all(|m| m.2 > 2));
            prop_assert!(build(&next)?);
        }
        prop_assert_eq!(text(&source), before);
    }
}
proptest! {
    #![proptest_config(config(60))]
    /// Rewrite the published source and re-sign everything around it, as someone
    /// with write access could. Loading must still apply every rule.
    #[test]
    fn a_resigned_revision_still_has_to_be_consistent(edits in vec(edit(), 1..3)) {
        let tmp = tempfile::tempdir().unwrap();
        let path = yard().publish(tmp.path()).unwrap().restricted;
        prop_assert_eq!(text(&Blueprint::load(&path).unwrap()), text(&yard()));
        let raw = apply(&mut doc(), &edits);
        let mut manifest: Value = serde_json::from_slice(&fs::read(&path).unwrap()).unwrap();
        let hash = digest(&raw);
        let folder = path.parent().unwrap();
        fs::write(folder.join(format!("objects/{hash}.json")), &raw).unwrap();
        let entry = &mut manifest["entries"]["genesis"];
        entry["sha256"] = json!(hash);
        entry["bytes"] = json!(raw.len());
        entry["location"] = json!(format!("objects/{hash}.json"));
        let signed = manifest.to_string();
        let next = folder.join(format!("{}.manifest.json", digest(signed.as_bytes())));
        fs::write(&next, &signed).unwrap();
        if let Ok(b) = Blueprint::load(&next) {
            prop_assert!(b.designs().is_ok());
            // Parts, assemblies and the field still match their own entries.
            let (now, old) = (json!(b), json!(yard()));
            for part in ["environment", "parts", "assemblies"] {
                prop_assert_eq!(&now[part], &old[part]);
            }
        }
    }
    #[test]
    fn a_refused_design_publishes_nothing(edits in vec(edit(), 1..4)) {
        if let Ok(b) = Blueprint::parse(&apply(&mut doc(), &edits)) {
            let tmp = tempfile::tempdir().unwrap();
            match b.publish(tmp.path()) {
                Ok(p) => prop_assert!(Blueprint::load(&p.restricted).is_ok()),
                Err(_) => prop_assert_eq!(files(tmp.path()), 0),
            }
        }
    }
}

#[test]
fn wrong_versions_and_deep_nesting_are_refused() {
    for schema in [json!(0), json!(2), json!(u32::MAX), json!("1")] {
        let mut d = doc();
        d["schema"] = schema;
        let raw = d.to_string();
        let refused =
            Blueprint::parse(raw.as_bytes()).map_or(true, |b| b.compile(SharedService).is_err());
        assert!(refused && Blueprint::migrate(raw.as_bytes()).is_err());
    }
    for open in ["[", "{\"parts\":"] {
        let raw = open.repeat(200_000);
        let (got, peak) = meter::peak(|| Blueprint::parse(raw.as_bytes()).is_err());
        assert!(
            got && Blueprint::migrate(raw.as_bytes()).is_err() && peak < 262_144,
            "{peak}"
        );
    }
    for raw in ["", "null", "[]", "3", "{}", "\"x\""] {
        assert!(Blueprint::migrate(raw.as_bytes()).is_err(), "{raw}");
    }
}
