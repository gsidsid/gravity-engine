//! Two plugins, two schema versions, every registration order.
//!
//! `press` produces batches. `tally` is an optional consumer that mirrors them.
//! Version 1 counts units, version 2 counts grams. Saves are taken mid-flight,
//! with actions still pending, and pass through bytes as a host would store them.
//! docs/plugin-upgrades.md explains the rules these tests pin down.
use bevy_ecs::prelude::*;
use gravity_composition::*;
use serde_json::{Value, json};
use std::{cell::Cell, collections::BTreeMap};

const E: i64 = 9_007_199_254_740_993;
const GRAMS: u64 = 250;

thread_local! {
    /// Records converted on this thread. Shows that a failure came after real work.
    static CONVERTED: Cell<usize> = const { Cell::new(0) };
}
fn to_grams(mut old: Value, fields: &[(&str, &str)]) -> Result<Value, String> {
    let table = old.as_object_mut().ok_or("expected a record")?;
    for (from, to) in fields {
        let units = table
            .remove(*from)
            .and_then(|v| v.as_u64())
            .ok_or_else(|| format!("expected {from}"))?;
        let grams = units.checked_mul(GRAMS).ok_or("mass overflow")?;
        table.insert((*to).into(), grams.into());
    }
    CONVERTED.set(CONVERTED.get() + 1);
    Ok(old)
}

/// Both releases share this source, so the compiler keeps their behavior equal.
/// Only field names, number types, versions, limits and migrations differ.
macro_rules! release {
    ($module:ident, version $version:literal, $number:ty, $scale:expr,
     $hot:ident, $ready:ident, $amount:ident, batch_max $batch_max:expr, make_max $make_max:expr,
     mirrored $mirrored:literal,
     $batch_up:expr, $amount_up:expr, $count_up:expr) => {
        mod $module {
            use super::*;
            use schemars::JsonSchema;
            use serde::{Deserialize, Serialize};

            #[derive(Component, Clone, Serialize, Deserialize, JsonSchema)]
            #[serde(deny_unknown_fields)]
            pub struct Batch {
                pub $hot: $number,
                pub $ready: $number,
                pub lots: u32,
            }
            impl Contract for Batch {
                const NAME: &'static str = "press.batch";
                const OWNER: &'static str = "press";
                const MIGRATIONS: &'static [Conversion] = $batch_up;
                fn validate(&self) -> Result<(), String> {
                    if self.$hot > $batch_max || self.$ready > $batch_max {
                        return Err("batch exceeds the press".into());
                    }
                    Ok(())
                }
            }
            impl Stored for Batch {}

            #[derive(Serialize, Deserialize, JsonSchema)]
            #[serde(deny_unknown_fields)]
            pub struct Make {
                pub $amount: $number,
            }
            impl Contract for Make {
                const NAME: &'static str = "press.make";
                const OWNER: &'static str = "press";
                const MIGRATIONS: &'static [Conversion] = $amount_up;
                fn validate(&self) -> Result<(), String> {
                    if self.$amount == 0 || self.$amount > $make_max {
                        return Err("unsupported lot size".into());
                    }
                    Ok(())
                }
            }
            impl Operation for Make {
                const PHASE: Phase = Phase::Start;
                fn apply(self, w: &mut World, e: &Edge) -> Result<Outcome, String> {
                    let handle = entity(w, e.target)?;
                    let mut batch = w.get_mut::<Batch>(handle).ok_or("no press")?;
                    batch.$hot += self.$amount;
                    let release = Release {
                        $amount: self.$amount,
                    };
                    Ok(Outcome::new("MADE").then(Input::new(e.at + 20, e.target, release)?))
                }
            }
            #[derive(Serialize, Deserialize, JsonSchema)]
            #[serde(deny_unknown_fields)]
            pub struct Release {
                pub $amount: $number,
            }
            impl Contract for Release {
                const NAME: &'static str = "press.release";
                const OWNER: &'static str = "press";
                const MIGRATIONS: &'static [Conversion] = $amount_up;
            }
            impl Operation for Release {
                const PHASE: Phase = Phase::Finish;
                fn apply(self, w: &mut World, e: &Edge) -> Result<Outcome, String> {
                    let handle = entity(w, e.target)?;
                    let mut batch = w.get_mut::<Batch>(handle).ok_or("no press")?;
                    batch.$hot = batch.$hot.checked_sub(self.$amount).ok_or("lot missing")?;
                    batch.$ready += self.$amount;
                    Ok(Outcome::new("RELEASED"))
                }
            }

            #[derive(Component, Clone, Serialize, Deserialize, JsonSchema)]
            #[serde(deny_unknown_fields)]
            pub struct Count {
                pub $ready: $number,
                pub lots: u32,
            }
            impl Contract for Count {
                const NAME: &'static str = "tally.count";
                const OWNER: &'static str = "tally";
                const MIGRATIONS: &'static [Conversion] = $count_up;
            }
            impl Stored for Count {
                /// Only version 2 promises that the mirror is exact at every cut.
                fn check_links(&self, id: Id, w: &World) -> Result<(), String> {
                    let batch = w.get::<Batch>(entity(w, id)?).ok_or("no press to tally")?;
                    if $mirrored && (self.$ready, self.lots) != (batch.$ready, batch.lots) {
                        return Err("tally disagrees with its press".into());
                    }
                    Ok(())
                }
            }
            /// The same schema in both releases, so its fingerprint must not move.
            #[derive(Serialize, Deserialize, JsonSchema)]
            #[serde(deny_unknown_fields)]
            pub struct Audit {
                pub strict: bool,
            }
            impl Contract for Audit {
                const NAME: &'static str = "tally.audit";
                const OWNER: &'static str = "tally";
            }
            impl Operation for Audit {
                const PHASE: Phase = Phase::Publish;
                fn apply(self, w: &mut World, e: &Edge) -> Result<Outcome, String> {
                    let count = w.get::<Count>(entity(w, e.target)?).ok_or("no tally")?;
                    let short = self.strict && count.$ready < 10 * $scale;
                    Ok(Outcome::new(if short { "SHORT" } else { "ENOUGH" }))
                }
            }

            // Each system relies on the other plugin through a named phase only.
            fn lots(time: Res<Timeline>, mut presses: Query<(&Id, &mut Batch)>) {
                for (id, mut batch) in &mut presses {
                    let released = |e: &&Edge| e.target == *id && e.kind == Release::NAME;
                    batch.lots += time.due.iter().filter(released).count() as u32;
                }
            }
            fn mirror(mut tallies: Query<(&Batch, &mut Count), Changed<Batch>>) {
                for (batch, mut count) in &mut tallies {
                    (count.$ready, count.lots) = (batch.$ready, batch.lots);
                }
            }
            pub struct Press;
            impl Plugin for Press {
                fn build(&self, app: &mut App) {
                    app.declare(Module {
                        name: "press",
                        version: $version,
                        requires: &[],
                        writes: &["press.batch"],
                        fields: &[],
                    })
                    .stored::<Batch>()
                    .operation::<Make>()
                    .operation::<Release>()
                    .systems("press", lots.in_set(Before(Phase::Settle)));
                }
            }
            pub struct Tally;
            impl Plugin for Tally {
                fn build(&self, app: &mut App) {
                    app.declare(Module {
                        name: "tally",
                        version: $version,
                        requires: &[("press", $version)],
                        writes: &["tally.count"],
                        fields: &[],
                    })
                    .operation::<Audit>()
                    .stored::<Count>()
                    .systems("tally", mirror.in_set(After(Phase::Settle)));
                }
            }
            pub fn alone() -> Composition {
                Composition::new(|a| {
                    a.add_plugins(Press);
                })
                .unwrap()
            }
            /// Producer first, then consumer first.
            pub fn orders() -> [Composition; 2] {
                [
                    Composition::new(|a| {
                        a.add_plugins(Press).add_plugins(Tally);
                    })
                    .unwrap(),
                    Composition::new(|a| {
                        a.add_plugins(Tally).add_plugins(Press);
                    })
                    .unwrap(),
                ]
            }
        }
    };
}
release!(v1, version 1, u32, 1, hot, ready, units,
    batch_max 1_000_000, make_max 10_000, mirrored false, &[], &[], &[]);
release!(v2, version 2, u64, GRAMS, hot_g, ready_g, grams,
    batch_max 1_000_000, make_max 50_000, mirrored true,
    &[|v| to_grams(v, &[("hot", "hot_g"), ("ready", "ready_g")])],
    &[|v| to_grams(v, &[("units", "grams")])],
    &[|v| to_grams(v, &[("ready", "ready_g")])]);

fn station(ready: u32, lots: u32, tallied: Option<u32>) -> Row {
    let row = Row::default()
        .with(v1::Batch {
            hot: 0,
            ready,
            lots,
        })
        .unwrap();
    match tallied {
        Some(ready) => row.with(v1::Count { ready, lots }).unwrap(),
        None => row,
    }
}
fn stations(first: Row, second: Row) -> BTreeMap<Id, Row> {
    [(Id(1), first), (Id(2), second)].into()
}
/// A version 1 world with two lots queued and, with the consumer, one audit.
fn world(p: &Composition, first: u32, second: u32) -> Machine {
    let tallied = p.manifest().contains_key("tally");
    let rows = stations(
        station(4, 1, tallied.then_some(4)),
        station(0, 0, tallied.then_some(0)),
    );
    let mut m = p.start(Id(7), E, rows).unwrap();
    m.submit(E + 10, Id(1), v1::Make { units: first }).unwrap();
    m.submit(E + 20, Id(2), v1::Make { units: second }).unwrap();
    if tallied {
        m.submit(E + 35, Id(1), v1::Audit { strict: true }).unwrap();
    }
    m
}
fn bytes(cut: &Snapshot) -> Vec<u8> {
    serde_json::to_vec(cut).unwrap()
}
fn load(raw: &[u8]) -> Snapshot {
    author::parse(raw).unwrap()
}
fn finish(mut m: Machine) -> Snapshot {
    m.advance(E + 100, 100).unwrap();
    m.cut().unwrap()
}
/// What a host does with a stored save: replace it only on success.
fn upgrade(slot: &mut Vec<u8>, to: &Composition, from: &Manifest) -> Result<(), String> {
    *slot = bytes(&to.migrate(load(slot), from)?);
    Ok(())
}
fn refused<T>(result: Result<T, String>, reason: &str) {
    let error = result.err().expect("must be refused");
    assert!(error.contains(reason), "expected {reason:?} in {error:?}");
}

#[test]
fn old_and_new_records_match_in_every_registration_order() {
    let (old, new) = (v1::orders(), v2::orders());
    for pair in [&old, &new] {
        assert_eq!(pair[0].manifest(), pair[1].manifest());
        assert_eq!(
            pair[0].describe().fingerprints,
            pair[1].describe().fingerprints
        );
    }
    let versions = |p: &Composition| -> BTreeMap<String, u32> {
        let prints = p.describe().fingerprints;
        prints.iter().map(|(k, f)| (k.clone(), f.version)).collect()
    };
    let expected = |v: u32| -> BTreeMap<String, u32> {
        [
            ("press.batch", v),
            ("press.make", v),
            ("press.release", v),
            ("tally.audit", 1),
            ("tally.count", v),
        ]
        .map(|(k, v)| (k.to_string(), v))
        .into()
    };
    assert_eq!(versions(&old[0]), expected(1));
    assert_eq!(versions(&new[0]), expected(2));

    for writer in &old {
        let mut m = world(writer, 12, 3);
        m.advance(E + 15, 100).unwrap();
        let before = m.cut().unwrap();
        // Action 5 was scheduled by the first lot. Its parent is that lot's fact.
        assert_eq!(
            serde_json::to_value(&before.state.entities).unwrap(),
            json!({
                "1": {"press.batch": {"hot": 12, "ready": 4, "lots": 1},
                      "tally.count": {"ready": 4, "lots": 1}},
                "2": {"press.batch": {"hot": 0, "ready": 0, "lots": 0},
                      "tally.count": {"ready": 0, "lots": 0}}
            })
        );
        assert_eq!(
            serde_json::to_value(&before.state.pending).unwrap(),
            json!({"2": {"units": 3}, "3": {"strict": true}, "5": {"units": 12}})
        );
        for reader in &new {
            let after = reader
                .migrate(load(&bytes(&before)), writer.manifest())
                .unwrap();
            assert_eq!(
                serde_json::to_value(&after.state.entities).unwrap(),
                json!({
                    "1": {"press.batch": {"hot_g": 3000, "ready_g": 1000, "lots": 1},
                          "tally.count": {"ready_g": 1000, "lots": 1}},
                    "2": {"press.batch": {"hot_g": 0, "ready_g": 0, "lots": 0},
                          "tally.count": {"ready_g": 0, "lots": 0}}
                })
            );
            assert_eq!(
                serde_json::to_value(&after.state.pending).unwrap(),
                json!({"2": {"grams": 750}, "3": {"strict": true}, "5": {"grams": 3000}})
            );
            assert_eq!(&after.manifest, reader.manifest());
            assert_eq!(&after.state.bindings, reader.describe().fingerprints);
            assert_eq!(after.time, before.time);
            assert_eq!(
                (after.seed, after.state.next),
                (before.seed, before.state.next)
            );
        }
    }
}

#[test]
fn pending_actions_finish_as_if_the_upgrade_never_happened() {
    let (old, new) = (v1::orders(), v2::orders());
    let reference = finish(world(&old[0], 12, 3));
    let kinds: Vec<_> = reference
        .time
        .facts()
        .iter()
        .map(|f| f.kind.as_str())
        .collect();
    assert_eq!(kinds, ["MADE", "MADE", "RELEASED", "ENOUGH", "RELEASED"]);
    let expected = new[0].migrate(reference, old[0].manifest()).unwrap();
    assert_eq!(
        serde_json::to_value(&expected.state.entities[&Id(1)]).unwrap(),
        json!({"press.batch": {"hot_g": 0, "ready_g": 4000, "lots": 2},
               "tally.count": {"ready_g": 4000, "lots": 2}})
    );
    // Before anything, between causes, on an event, and after the last one.
    for at in [0, 9, 10, 15, 20, 30, 34, 35, 40, 77] {
        for (writer, reader) in [(0, 0), (0, 1), (1, 0), (1, 1)] {
            let mut m = world(&old[writer], 12, 3);
            m.advance(E + at, 100).unwrap();
            let mut slot = bytes(&m.cut().unwrap());
            upgrade(&mut slot, &new[reader], old[writer].manifest()).unwrap();
            let end = finish(new[reader].restore(load(&slot)).unwrap());
            assert_eq!(bytes(&end), bytes(&expected), "upgraded at {at}");
        }
    }
}

#[test]
fn the_consumer_is_optional_but_never_dropped_or_invented() {
    // The producer upgrades by itself and computes the same batches.
    let mut lone = world(&v1::alone(), 12, 3);
    lone.advance(E + 15, 100).unwrap();
    let mut slot = bytes(&lone.cut().unwrap());
    upgrade(&mut slot, &v2::alone(), v1::alone().manifest()).unwrap();
    let end = finish(v2::alone().restore(load(&slot)).unwrap());
    assert_eq!(
        serde_json::to_value(&end.state.entities[&Id(1)]).unwrap(),
        json!({"press.batch": {"hot_g": 0, "ready_g": 4000, "lots": 2}})
    );

    // A consumer cannot be composed without the provider version it was built for.
    let orphan = Composition::new(|a| {
        a.add_plugins(v2::Tally);
    });
    refused(orphan, "tally requires press@2");
    let lagging = Composition::new(|a| {
        a.add_plugins(v1::Tally).add_plugins(v2::Press);
    });
    refused(lagging, "tally requires press@1");

    let [both, _] = v1::orders();
    let mut m = world(&both, 12, 3);
    m.advance(E + 15, 100).unwrap();
    let full = m.cut().unwrap();
    let alone = lone.cut().unwrap();
    for smaller in [v1::alone(), v2::alone()] {
        refused(smaller.restore(full.clone()), "incompatible checkpoint");
        refused(
            smaller.migrate(full.clone(), &full.manifest),
            "unsupported module transition",
        );
    }
    for larger in v1::orders().iter().chain(&v2::orders()) {
        refused(larger.restore(alone.clone()), "incompatible checkpoint");
        refused(
            larger.migrate(alone.clone(), &alone.manifest),
            "unsupported module transition",
        );
    }
    // Hiding the consumer in the manifest still leaves its types in the save.
    let mut hidden = full.clone();
    hidden.manifest.remove("tally");
    refused(
        v2::alone().migrate(hidden.clone(), &hidden.manifest),
        "unknown or missing type",
    );
    refused(v1::alone().restore(hidden), "component manifest differs");
}

/// Removing a feature is an application decision, made under the old build.
#[test]
fn deliberate_consumer_removal_must_resolve_its_pending_actions() {
    let strip = |mut cut: Snapshot| {
        cut.manifest.remove("tally");
        cut.state
            .bindings
            .retain(|name, _| !name.starts_with("tally."));
        for row in cut.state.entities.values_mut() {
            row.0.remove("tally.count");
        }
        cut
    };
    let [both, _] = v1::orders();
    let mut m = world(&both, 12, 3);
    m.advance(E + 15, 100).unwrap();
    refused(
        v1::alone().restore(strip(m.cut().unwrap())),
        "unregistered type tally.audit",
    );
    let audits: Vec<_> = m
        .time()
        .pending()
        .filter(|e| e.kind.starts_with("tally."))
        .map(|e| e.id)
        .collect();
    assert_eq!(audits, [Id(3)]);
    for id in audits {
        assert!(m.revoke(id).unwrap());
    }
    let mut slot = bytes(
        &v1::alone()
            .restore(strip(m.cut().unwrap()))
            .unwrap()
            .cut()
            .unwrap(),
    );
    upgrade(&mut slot, &v2::alone(), v1::alone().manifest()).unwrap();
    let end = finish(v2::alone().restore(load(&slot)).unwrap());
    let kinds: Vec<_> = end.time.facts().iter().map(|f| f.kind.as_str()).collect();
    assert_eq!(kinds, ["MADE", "MADE", "RELEASED", "RELEASED"]);
    assert_eq!(
        serde_json::to_value(&end.state.entities[&Id(1)]).unwrap(),
        json!({"press.batch": {"hot_g": 0, "ready_g": 4000, "lots": 2}})
    );
}

#[test]
fn a_failed_migration_leaves_the_stored_world_whole() {
    let [old, _] = v1::orders();
    let plain = || station(4, 1, Some(4));
    // Valid under version 1. Each fails later in the upgrade than the one before.
    let cases = [
        // (what, stations, queued lot, reason, records converted before the refusal)
        (
            "second batch",
            stations(plain(), station(4001, 1, Some(4001))),
            3,
            "batch exceeds the press",
            2,
        ),
        (
            "pending lot",
            stations(plain(), plain()),
            201,
            "unsupported lot size",
            3,
        ),
        (
            "cross-record",
            stations(plain(), station(4, 1, Some(9))),
            3,
            "tally disagrees with its press",
            5,
        ),
    ];
    for (what, rows, lot, reason, work) in cases {
        let mut m = old.start(Id(7), E, rows).unwrap();
        let queued = m.submit(E + 20, Id(2), v1::Make { units: lot }).unwrap();
        let mut slot = bytes(&m.cut().unwrap());
        let original = slot.clone();
        for new in v2::orders() {
            CONVERTED.set(0);
            refused(upgrade(&mut slot, &new, old.manifest()), reason);
            assert_eq!(CONVERTED.get(), work, "{what}");
            assert_eq!(slot, original, "{what}: the stored save changed");
            // It is still wholly version 1: refused by the new build, played by the old.
            refused(new.restore(load(&slot)), "incompatible checkpoint");
        }
        assert_eq!(
            bytes(&finish(old.restore(load(&slot)).unwrap())),
            bytes(&finish(m.fork().unwrap())),
            "{what}"
        );
        // Resolving the cause under the old build makes the same upgrade succeed.
        if what == "pending lot" {
            assert!(m.revoke(queued).unwrap());
            slot = bytes(&m.cut().unwrap());
            for new in v2::orders() {
                upgrade(&mut slot.clone(), &new, old.manifest()).unwrap();
            }
        }
    }
}

#[test]
fn incompatible_versions_are_refused() {
    let ([old, _], [new, _]) = (v1::orders(), v2::orders());
    let mut m = world(&old, 12, 3);
    m.advance(E + 15, 100).unwrap();
    let save = m.cut().unwrap();

    refused(new.restore(save.clone()), "incompatible checkpoint");
    refused(
        new.migrate(save.clone(), new.manifest()),
        "unsupported module transition",
    );
    // From a release this build has never seen.
    let mut future = save.clone();
    future.manifest.insert("press".into(), 3);
    refused(
        new.migrate(future.clone(), &future.manifest),
        "unsupported module transition",
    );
    for version in [0, 3] {
        let mut odd = save.clone();
        odd.state.bindings.get_mut("press.batch").unwrap().version = version;
        refused(
            new.migrate(odd, old.manifest()),
            "unversioned schema change press.batch",
        );
    }
    // The schema changed but nobody raised its version.
    let mut silent = save.clone();
    silent.state.bindings.get_mut("tally.audit").unwrap().digest = "edited".into();
    refused(
        new.migrate(silent, old.manifest()),
        "unversioned schema change tally.audit",
    );
    // One old record that already carries a new field cannot pass as converted.
    let mut mixed = save;
    let row = mixed.state.entities.get_mut(&Id(2)).unwrap();
    row.0.get_mut("press.batch").unwrap()["hot_g"] = 1.into();
    row.0.get_mut("press.batch").unwrap()["note"] = "leftover".into();
    refused(new.migrate(mixed, old.manifest()), "unknown field `note`");
}

#[test]
fn rollback_needs_the_retained_original() {
    let ([old, _], [new, _]) = (v1::orders(), v2::orders());
    let mut m = world(&old, 12, 3);
    m.advance(E + 15, 100).unwrap();
    let original = bytes(&m.cut().unwrap());
    let mut slot = original.clone();
    upgrade(&mut slot, &new, old.manifest()).unwrap();
    let upgraded = load(&slot);

    for old in v1::orders() {
        refused(old.restore(upgraded.clone()), "incompatible checkpoint");
        refused(
            old.migrate(upgraded.clone(), new.manifest()),
            "unsupported module transition",
        );
        // Relabeling the save does not turn its records back.
        let mut relabeled = upgraded.clone();
        relabeled.manifest = old.manifest().clone();
        refused(old.restore(relabeled.clone()), "component manifest differs");
        refused(
            old.migrate(relabeled.clone(), old.manifest()),
            "unversioned schema change press.batch",
        );
        relabeled.state.bindings = old.describe().fingerprints.clone();
        refused(old.restore(relabeled), "unknown field `hot_g`");
        // The copy taken before the upgrade does work, and loses nothing.
        assert_eq!(
            bytes(&finish(old.restore(load(&original)).unwrap())),
            bytes(&finish(m.fork().unwrap()))
        );
    }
    // Upgrading twice is refused instead of scaling the masses again.
    refused(
        upgrade(&mut slot, &new, old.manifest()),
        "unsupported module transition",
    );
    assert_eq!(bytes(&load(&slot)), bytes(&upgraded));
}

proptest::proptest! {
    #![proptest_config(proptest::test_runner::Config::with_cases(64))]
    /// Upgrade then run equals run then upgrade, for any lots and any instant.
    #[test]
    fn upgrade_commutes_with_time(first in 1u32..200, second in 1u32..200, at in 0i64..60, order in 0usize..4) {
        let (old, new) = (&v1::orders()[order % 2], &v2::orders()[order / 2]);
        let late = new.migrate(finish(world(old, first, second)), old.manifest()).unwrap();
        let mut m = world(old, first, second);
        m.advance(E + at, 100).unwrap();
        let cut = new.migrate(m.cut().unwrap(), old.manifest()).unwrap();
        let early = finish(new.restore(cut).unwrap());
        proptest::prop_assert_eq!(bytes(&early), bytes(&late));
        let made = |id| &late.state.entities[&Id(id)].0["press.batch"]["ready_g"];
        proptest::prop_assert_eq!(made(1), &json!((4 + u64::from(first)) * GRAMS));
        proptest::prop_assert_eq!(made(2), &json!(u64::from(second) * GRAMS));
    }
}
