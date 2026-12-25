//! Hostile catalogs: documents, edits, and manifests that were rewritten and
//! re-signed. A digest in a file name proves nothing about who wrote the file, so
//! every rule must hold for a manifest whose own fingerprint is correct.
//!
//! Runs are seeded. `PROPTEST_RNG_SEED` and `PROPTEST_CASES` widen the search. A
//! failing seed is written beside this file as `malformed.regressions`: keep it,
//! and add a named test for the cause.
use gravity_content::*;
use proptest::{collection::vec, prelude::*, sample::Index, test_runner::*};
use serde_json::{Value, json};
use std::fs;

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

fn credit() -> Credit {
    Credit {
        author: "test".into(),
        license: "local fixture".into(),
        origin: "generated".into(),
    }
}

proptest! {
    #![proptest_config(config(4000))]
    #[test]
    fn documents_parse_or_fail_cleanly(raw in vec(any::<u8>(), 0..400), edits in vec(edit(), 0..4)) {
        let typed = apply(&mut json!(credit()), &edits);
        for raw in [&raw, &typed] {
            let (got, peak) = meter::peak(|| parse::<Value>(raw).ok());
            prop_assert!(peak < 256 * raw.len() + 65_536, "{} B", peak);
            if let Some(v) = got {
                // The canonical form is a fixed point.
                let once = bytes(&v).unwrap();
                prop_assert_eq!(bytes(&parse::<Value>(&once).unwrap()).unwrap(), once);
            }
            if let Ok(c) = parse::<Credit>(raw) {
                let _ = c.validate();
            }
        }
    }
    #[test]
    fn edits_are_all_or_nothing(
        moves in vec((prop::sample::select(vec!["/author", "/license", "/origin", "", "/x", "/author/0", "/a~1b"]), hostile(), 0u8..6), 0..5),
    ) {
        let old = credit();
        let ops = moves.iter().map(|(path, v, op)| match op {
            0 => json!({"op":"remove","path":path}),
            1 => json!({"op":"add","path":path,"value":v}),
            _ => json!({"op":"replace","path":path,"value":v}),
        });
        let raw = json!(ops.collect::<Vec<_>>()).to_string();
        if let Ok(patch) = parse::<Patch>(raw.as_bytes()) {
            let open = |p: &[&str]| matches!(p, ["", "author" | "license"]);
            if let Ok(next) = revise(&old, &patch, open, Credit::validate) {
                prop_assert!(next.validate().is_ok());
                prop_assert_eq!(&next.origin, &old.origin);
                prop_assert!(moves.iter().all(|m| m.2 > 1 && open(&m.0.split('/').collect::<Vec<_>>())));
            }
        }
        prop_assert_eq!(old, credit());
    }
    #[test]
    fn identifiers_accept_only_the_documented_alphabet(s in "\\PC{0,8}|[A-Za-z0-9_.-]{0,84}") {
        let good = s.len() <= 80
            && s.chars().next().is_some_and(|c| c.is_ascii_alphanumeric())
            && s.chars().all(|c| c.is_ascii_alphanumeric() || "_.-".contains(c));
        prop_assert_eq!(identifier(&s), good);
    }
}

#[test]
fn size_and_depth_limits_hold() {
    assert_eq!(parse::<Value>(b"{} \n"), Ok(json!({})));
    for tail in ["{}", "x", "\0", ",", "null"] {
        assert!(parse::<Value>(format!("{{}}{tail}").as_bytes()).is_err());
    }
    let deep = "[".repeat(1_000_000);
    let (got, peak) = meter::peak(|| parse::<Value>(deep.as_bytes()).is_err());
    assert!(got && peak < 262_144, "{peak}");
    let (got, peak) = meter::peak(|| parse::<Value>(&vec![b' '; MAX_BYTES + 1]).is_err());
    assert!(got && peak < MAX_BYTES + 65_536, "{peak}");
    let ops: Vec<_> = (0..257)
        .map(|_| json!({"op":"replace","path":"/author","value":"x"}))
        .collect();
    let patch = parse(json!(ops).to_string().as_bytes()).unwrap();
    assert!(revise(&credit(), &patch, |_| true, |_| Ok(())).is_err());
}

#[cfg(feature = "publish")]
mod catalog {
    use super::*;
    use std::{
        path::{Path, PathBuf},
        sync::LazyLock,
    };

    fn build() -> Build {
        let mut b = Build::new(Scope::Public);
        b.add("joint", "part.v1", &credit(), [], &json!({"roll":2}))
            .unwrap();
        b.add(
            "rig",
            "part.v1",
            &credit(),
            ["joint".into()],
            &json!({"yaw":1}),
        )
        .unwrap();
        b
    }
    /// Store `raw` under its true fingerprint, next to the published objects.
    fn sign(folder: &Path, raw: &[u8]) -> PathBuf {
        let path = folder.join(format!("{}.manifest.json", digest(raw)));
        fs::write(&path, raw).unwrap();
        path
    }
    proptest! {
        #![proptest_config(config(800))]
        #[test]
        fn a_resigned_manifest_must_still_be_closed_and_true(edits in vec(edit(), 0..4)) {
            // One published catalog serves every case: each manifest has its own name.
            static HOME: LazyLock<(tempfile::TempDir, PathBuf)> = LazyLock::new(|| {
                let tmp = tempfile::tempdir().unwrap();
                let path = build().publish(tmp.path()).unwrap();
                (tmp, path)
            });
            let path = &HOME.1;
            let folder = path.parent().unwrap();
            let raw = apply(&mut serde_json::from_slice(&fs::read(path).unwrap()).unwrap(), &edits);
            let next = sign(folder, &raw);
            let (got, peak) = meter::peak(|| Build::verify(&next, Scope::Public));
            prop_assert!(peak < 1 << 20, "{} B", peak);
            let Ok(m) = got else {
                prop_assert!(!edits.is_empty());
                return Ok(());
            };
            prop_assert_eq!((m.format, m.scope), (1, Scope::Public));
            for (id, e) in &m.entries {
                let object = fs::read(folder.join("objects").join(format!("{}.json", e.sha256))).unwrap();
                prop_assert_eq!((&e.id, e.bytes, &e.sha256), (id, object.len() as u64, &digest(&object)));
                prop_assert!(!e.requires.contains(id));
                prop_assert!(e.requires.iter().all(|r| m.entries.contains_key(r)));
            }
        }
    }
    proptest! {
        // Every case publishes, which waits for the disk.
        #![proptest_config(config(150))]
        #[test]
        fn a_refused_definition_leaves_the_build_unchanged(
            id in "[a-z./]{0,6}|joint",
            schema in "[a-z /]{0,4}",
            author in "[a-z\n]{0,3}",
            needs in vec(prop::sample::select(vec!["joint", "rig", "ghost"]), 0..3),
        ) {
            let mut b = build();
            let before = b.manifest().clone();
            let who = Credit { author, ..credit() };
            let made = b.add(&id, &schema, &who, needs.iter().map(|s| s.to_string()), &json!(5));
            if made.is_err() {
                prop_assert_eq!(b.manifest(), &before);
            } else {
                prop_assert!(identifier(&id) && !before.entries.contains_key(&id));
                prop_assert!(!needs.contains(&"ghost"));
            }
            let tmp = tempfile::tempdir().unwrap();
            let path = b.publish(tmp.path()).unwrap();
            prop_assert_eq!(&Build::verify(&path, Scope::Public).unwrap(), b.manifest());
        }
    }

    #[test]
    fn versions_paths_cycles_and_sizes_are_refused() {
        let tmp = tempfile::tempdir().unwrap();
        let path = build().publish(tmp.path()).unwrap();
        let folder = path.parent().unwrap();
        let clean: Value = serde_json::from_slice(&fs::read(&path).unwrap()).unwrap();
        let verify = |f: &dyn Fn(&mut Value)| {
            let mut m = clean.clone();
            f(&mut m);
            Build::verify(&sign(folder, m.to_string().as_bytes()), Scope::Public)
        };
        assert!(verify(&|_| ()).is_ok());
        fs::write(tmp.path().join("secret.json"), b"{}").unwrap();
        type Change<'a> = &'a dyn Fn(&mut Value);
        let cases: [(&str, Change); 7] = [
            ("version 0", &|m| m["format"] = json!(0)),
            ("version 2", &|m| m["format"] = json!(2)),
            ("scope", &|m| m["scope"] = json!("restricted")),
            ("escape", &|m| {
                let e = &mut m["entries"]["joint"];
                e["location"] = json!("../secret.json");
                e["sha256"] = json!(digest(b"{}"));
                e["bytes"] = json!(2);
            }),
            ("self reference", &|m| {
                m["entries"]["joint"]["requires"] = json!(["joint"])
            }),
            ("cycle", &|m| {
                m["entries"]["joint"]["requires"] = json!(["rig"])
            }),
            ("size", &|m| {
                m["entries"]["joint"]["bytes"] = json!(u64::MAX)
            }),
        ];
        for (name, change) in cases {
            assert!(verify(change).is_err(), "{name}");
        }
        // A stored object that no longer matches its fingerprint, at the same length.
        let e = &clean["entries"]["joint"];
        let object = folder.join(e["location"].as_str().unwrap());
        let held = fs::read(&object).unwrap();
        for at in 0..held.len() {
            let mut bent = held.clone();
            bent[at] ^= 1;
            fs::write(&object, bent).unwrap();
            assert!(verify(&|_| ()).is_err(), "byte {at}");
        }
        fs::write(&object, held).unwrap();
        assert!(verify(&|_| ()).is_ok());
        // A manifest longer than the limit is refused after a bounded read.
        let long = sign(folder, &vec![b' '; MAX_BYTES + 4096]);
        let (got, peak) = meter::peak(|| Build::verify(&long, Scope::Public).is_err());
        assert!(got && peak < 3 * MAX_BYTES, "{peak}");
        assert!(Build::verify(folder, Scope::Public).is_err());
    }
}
