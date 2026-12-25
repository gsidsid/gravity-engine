#![cfg(feature = "publish")]
//! Catalog revisions as transitions between immutable manifests. Every
//! resource has a restricted source. Visible ones also have an explicit public
//! projection. The crate keeps no mutable "current" pointer, so `Release` plays
//! the host and moves only after both scopes publish and verify.
use gravity_content::*;
use serde::Serialize;
use serde_json::{Value, json};
use std::{
    collections::{BTreeMap, BTreeSet},
    fs,
    path::{Path, PathBuf},
};

type Ids = BTreeSet<String>;
type Files = BTreeMap<PathBuf, Vec<u8>>;

fn ids<const N: usize>(names: [&str; N]) -> Ids {
    names.into_iter().map(String::from).collect()
}
fn sources(names: &Ids) -> Ids {
    names.iter().map(|id| format!("src.{id}")).collect()
}

#[derive(Clone, Serialize)]
struct Source {
    #[serde(skip)]
    id: String,
    #[serde(skip)]
    needs: Vec<String>,
    #[serde(skip)]
    visible: bool,
    #[serde(skip)]
    license: String,
    mesh: u32,
    process: String,
}
type Catalog = Vec<Source>;

/// ship -> frame -> alloy*          * hidden, restricted scope only
/// ship -> engine -> alloy*, tune*, plume
/// lamp stands alone
fn catalog() -> Catalog {
    [
        ("alloy", false, vec![]),
        ("tune", false, vec![]),
        ("plume", true, vec![]),
        ("lamp", true, vec![]),
        ("frame", true, vec!["alloy"]),
        ("engine", true, vec!["alloy", "tune", "plume"]),
        ("ship", true, vec!["frame", "engine"]),
    ]
    .into_iter()
    .enumerate()
    .map(|(i, (id, visible, needs))| Source {
        id: id.into(),
        needs: needs.into_iter().map(String::from).collect(),
        visible,
        license: "CC-BY-4.0".into(),
        mesh: i as u32,
        process: format!("SECRET-{id}-r1"),
    })
    .collect()
}
fn item<'a>(catalog: &'a mut Catalog, id: &str) -> &'a mut Source {
    catalog.iter_mut().find(|s| s.id == id).unwrap()
}
fn edit(catalog: &Catalog, change: impl FnOnce(&mut Catalog)) -> Catalog {
    let mut next = catalog.clone();
    change(&mut next);
    next
}

fn restricted(catalog: &Catalog) -> Result<Build, String> {
    let mut build = Build::new(Scope::Restricted);
    for s in catalog {
        let credit = Credit {
            author: "studio".into(),
            license: "internal".into(),
            origin: format!("vault/{}.blend", s.id),
        };
        let needs = s.needs.iter().map(|n| format!("src.{n}"));
        build.add(&format!("src.{}", s.id), "source.1", &credit, needs, s)?;
    }
    Ok(build)
}
fn public(catalog: &Catalog) -> Result<Build, String> {
    let hidden: BTreeSet<_> = catalog
        .iter()
        .filter(|s| !s.visible)
        .map(|s| &s.id)
        .collect();
    let mut build = Build::new(Scope::Public);
    for s in catalog.iter().filter(|s| s.visible) {
        let credit = Credit {
            author: "studio".into(),
            license: s.license.clone(),
            origin: "release".into(),
        };
        let needs = s.needs.iter().filter(|n| !hidden.contains(n)).cloned();
        build.add(&s.id, "card.1", &credit, needs, &json!({"mesh": s.mesh}))?;
    }
    Ok(build)
}

fn impact(old: &Manifest, new: &Manifest) -> Changes {
    new.changes_from(old).unwrap()
}

#[derive(Clone, Debug, PartialEq)]
struct Release {
    restricted: PathBuf,
    public: PathBuf,
}
impl Release {
    fn publish(base: &Path, catalog: &Catalog) -> Result<Self, String> {
        // Resolve both graphs before either scope writes a byte.
        let (private, open) = (restricted(catalog)?, public(catalog)?);
        let next = Self {
            restricted: private.publish(base)?,
            public: open.publish(base)?,
        };
        next.load()?;
        Ok(next)
    }
    fn update(&mut self, base: &Path, catalog: &Catalog) -> Result<(), String> {
        *self = Self::publish(base, catalog)?;
        Ok(())
    }
    fn load(&self) -> Result<(Manifest, Manifest), String> {
        Ok((
            Build::verify(&self.restricted, Scope::Restricted)?,
            Build::verify(&self.public, Scope::Public)?,
        ))
    }
}

fn files(root: &Path) -> Files {
    fn walk(root: &Path, at: &Path, out: &mut Files) {
        for entry in fs::read_dir(at).unwrap() {
            let path = entry.unwrap().path();
            if path.is_dir() {
                walk(root, &path, out);
            } else {
                let name = path.strip_prefix(root).unwrap().to_path_buf();
                out.insert(name, fs::read(&path).unwrap());
            }
        }
    }
    let mut out = Files::new();
    if root.exists() {
        walk(root, root, &mut out);
    }
    out
}
fn written(before: &Files, after: &Files) -> BTreeSet<PathBuf> {
    for (path, raw) in before {
        assert_eq!(after.get(path), Some(raw), "rewrote {}", path.display());
    }
    after
        .keys()
        .filter(|p| !before.contains_key(*p))
        .cloned()
        .collect()
}
fn object(scope: &str, build: &Build, id: &str) -> PathBuf {
    Path::new(scope).join(&build.manifest().entries[id].location)
}
fn forge(folder: &Path, manifest: &Manifest) -> PathBuf {
    let raw = bytes(manifest).unwrap();
    let path = folder.join(format!("{}.manifest.json", digest(&raw)));
    fs::write(&path, raw).unwrap();
    path
}

#[test]
fn a_swap_invalidates_only_itself_and_its_dependents() {
    let tmp = tempfile::tempdir().unwrap();
    let base = catalog();
    let mut live = Release::publish(tmp.path(), &base).unwrap();
    let (old_private, old_public) = live.load().unwrap();
    let before = files(tmp.path());

    let next = edit(&base, |c| item(c, "plume").mesh = 90);
    live.update(tmp.path(), &next).unwrap();
    let (private, open) = live.load().unwrap();
    assert_eq!(
        impact(&old_public, &open),
        Changes {
            changed: ids(["plume"]),
            dependents: ids(["engine", "ship"]),
            ..Default::default()
        }
    );
    assert_eq!(
        impact(&old_private, &private),
        Changes {
            changed: ids(["src.plume"]),
            dependents: ids(["src.engine", "src.ship"]),
            ..Default::default()
        }
    );
    // A dependency is an ID, so a consumer's own entry does not move. Comparing
    // entries alone would miss engine and ship.
    assert_eq!(old_public.entries["ship"], open.entries["ship"]);
    // One object and one manifest per scope. Everything else is reused.
    let expected = BTreeSet::from([
        object("public", &public(&next).unwrap(), "plume"),
        object("restricted", &restricted(&next).unwrap(), "src.plume"),
        live.public.strip_prefix(tmp.path()).unwrap().to_path_buf(),
        live.restricted
            .strip_prefix(tmp.path())
            .unwrap()
            .to_path_buf(),
    ]);
    assert_eq!(written(&before, &files(tmp.path())), expected);
}

#[test]
fn every_combination_of_swaps_matches_a_hand_written_closure() {
    let base = catalog();
    let reach: [(&str, Ids, Ids); 7] = [
        ("alloy", ids([]), ids([])),
        ("tune", ids([]), ids([])),
        ("plume", ids([]), ids([])),
        ("lamp", ids([]), ids([])),
        ("frame", ids(["alloy"]), ids([])),
        ("engine", ids(["alloy", "tune", "plume"]), ids(["plume"])),
        (
            "ship",
            ids(["frame", "engine", "alloy", "tune", "plume"]),
            ids(["frame", "engine", "plume"]),
        ),
    ];
    let visible = ids(["plume", "lamp", "frame", "engine", "ship"]);
    let (private, open) = (restricted(&base).unwrap(), public(&base).unwrap());
    for mask in 0u32..1 << base.len() {
        let mut swapped = Ids::new();
        let next = edit(&base, |c| {
            for (i, s) in c.iter_mut().enumerate().filter(|(i, _)| mask >> i & 1 == 1) {
                s.mesh += 100 + i as u32;
                swapped.insert(s.id.clone());
            }
        });
        let expect = |public_scope: bool| -> (Ids, Ids) {
            let stale = reach.iter().filter(|(id, all, shown)| {
                let deps = if public_scope { shown } else { all };
                (!public_scope || visible.contains(*id))
                    && !swapped.contains(*id)
                    && !deps.is_disjoint(&swapped)
            });
            let changed = if public_scope {
                &swapped & &visible
            } else {
                swapped.clone()
            };
            (changed, stale.map(|(id, ..)| id.to_string()).collect())
        };
        let got = impact(private.manifest(), restricted(&next).unwrap().manifest());
        let (changed, dependents) = expect(false);
        assert_eq!(got.changed, sources(&changed), "mask {mask}");
        assert_eq!(got.dependents, sources(&dependents), "mask {mask}");
        let got = impact(open.manifest(), public(&next).unwrap().manifest());
        assert_eq!((got.changed, got.dependents), expect(true), "mask {mask}");
    }
}

#[test]
fn a_new_consumer_is_added_and_not_a_dependent() {
    let base = catalog();
    let next = edit(&base, |c| {
        item(c, "plume").mesh = 90;
        let mut probe = c[2].clone();
        probe.id = "probe".into();
        probe.needs = vec!["ship".into()];
        c.push(probe);
    });
    let (old, new) = (public(&base).unwrap(), public(&next).unwrap());
    assert_eq!(
        impact(old.manifest(), new.manifest()),
        Changes {
            added: ids(["probe"]),
            changed: ids(["plume"]),
            dependents: ids(["engine", "ship"]),
            ..Default::default()
        }
    );
    assert_eq!(impact(old.manifest(), old.manifest()), Changes::default());
}

#[test]
fn a_full_size_chain_is_followed_to_its_end() {
    // IDs descend along the chain, so consumers sort before what they need.
    let chain = |root: u32| {
        let credit = Credit {
            author: "studio".into(),
            license: "CC0-1.0".into(),
            origin: "release".into(),
        };
        let mut build = Build::new(Scope::Public);
        let name = |i: u32| format!("n{:04}", 4095 - i);
        for i in 0..4096u32 {
            let needs = i.checked_sub(1).map(name);
            let value = if i == 0 { root } else { 0 };
            build
                .add(&name(i), "card.1", &credit, needs, &value)
                .unwrap();
        }
        build
    };
    let (old, new) = (chain(1), chain(2));
    let got = impact(old.manifest(), new.manifest());
    assert_eq!(got.changed, ids(["n4095"]));
    assert_eq!(got.dependents.len(), 4095);
    assert!(got.added.is_empty() && got.removed.is_empty());
}

#[test]
fn comparison_refuses_another_scope_or_format() {
    let base = catalog();
    let (private, open) = (restricted(&base).unwrap(), public(&base).unwrap());
    let (private, open) = (private.manifest(), open.manifest());
    assert!(open.changes_from(private).is_err());
    assert!(private.changes_from(open).is_err());
    let future = Manifest {
        format: 2,
        ..open.clone()
    };
    assert!(future.changes_from(open).is_err());
    assert!(open.changes_from(&future).is_err());
    assert!(future.changes_from(&future).is_err());
}

#[test]
fn comparison_of_an_unverified_cycle_still_ends() {
    let old = public(&catalog()).unwrap().manifest().clone();
    let mut looped = old.clone();
    let plume = looped.entries.get_mut("plume").unwrap();
    plume.requires.insert("ship".into());
    let mut next = looped.clone();
    next.entries.get_mut("engine").unwrap().credit.license = "CC0-1.0".into();
    let got = impact(&looped, &next);
    assert_eq!(got.changed, ids(["engine"]));
    assert_eq!(got.dependents, ids(["plume", "ship"]));
}

#[test]
fn rewiring_or_attribution_counts_even_when_the_object_is_identical() {
    let base = catalog();
    let old = public(&base).unwrap();
    let rewired = public(&edit(&base, |c| item(c, "frame").needs.push("lamp".into()))).unwrap();
    let relicensed = public(&edit(&base, |c| {
        item(c, "frame").license = "CC0-1.0".into()
    }))
    .unwrap();
    for next in [rewired, relicensed] {
        let (a, b) = (
            &old.manifest().entries["frame"],
            &next.manifest().entries["frame"],
        );
        assert_eq!(a.sha256, b.sha256);
        assert_eq!(
            impact(old.manifest(), next.manifest()),
            Changes {
                changed: ids(["frame"]),
                dependents: ids(["ship"]),
                ..Default::default()
            }
        );
    }
}

#[test]
fn removal_needs_every_consumer_to_let_go_first() {
    let tmp = tempfile::tempdir().unwrap();
    let base = catalog();
    let mut live = Release::publish(tmp.path(), &base).unwrap();
    let (_, old) = live.load().unwrap();

    let leaf = edit(&base, |c| c.retain(|s| s.id != "lamp"));
    assert_eq!(
        impact(&old, public(&leaf).unwrap().manifest()),
        Changes {
            removed: ids(["lamp"]),
            ..Default::default()
        }
    );
    let dangling = edit(&base, |c| c.retain(|s| s.id != "plume"));
    let kept = live.clone();
    let error = live.update(tmp.path(), &dangling).unwrap_err();
    assert_eq!(error, "unresolved dependency of src.engine");
    assert_eq!(live, kept);

    let released = edit(&dangling, |c| {
        item(c, "engine").needs.retain(|n| n != "plume")
    });
    live.update(tmp.path(), &released).unwrap();
    assert_eq!(
        impact(&old, &live.load().unwrap().1),
        Changes {
            removed: ids(["plume"]),
            changed: ids(["engine"]),
            dependents: ids(["ship"]),
            ..Default::default()
        }
    );
    // Removal drops the reference. The old release still opens in full.
    assert_eq!(kept.load().unwrap().1, old);
}

#[test]
fn redundant_updates_and_rollback_write_nothing() {
    let tmp = tempfile::tempdir().unwrap();
    let base = catalog();
    let first = Release::publish(tmp.path(), &base).unwrap();
    let mut live = first.clone();
    let before = files(tmp.path());
    // The same definitions in another valid order are the same revision.
    let reordered = edit(&base, |c| c.swap(0, 3));
    assert_ne!(reordered[0].id, base[0].id);
    for same in [&base, &reordered] {
        live.update(tmp.path(), same).unwrap();
        assert_eq!(live, first);
        assert_eq!(files(tmp.path()), before);
    }

    let swapped = edit(&base, |c| item(c, "plume").mesh = 90);
    let reduced = edit(&swapped, |c| c.retain(|s| s.id != "lamp"));
    let mut history = vec![first.load().unwrap()];
    for next in [&swapped, &reduced] {
        live.update(tmp.path(), next).unwrap();
        history.push(live.load().unwrap());
    }
    let before = files(tmp.path());
    live.update(tmp.path(), &base).unwrap();
    assert_eq!(live, first);
    assert_eq!(live.load().unwrap(), history[0]);
    assert_eq!(files(tmp.path()), before);
    // Undoing a transition invalidates what making it did.
    for (_, a) in &history {
        for (_, b) in &history {
            let (there, back) = (impact(a, b), impact(b, a));
            assert_eq!(there.added, back.removed);
            assert_eq!(there.changed, back.changed);
            assert_eq!(there.dependents, back.dependents);
        }
    }
    assert_eq!(impact(&history[2].1, &history[0].1).added, ids(["lamp"]));
}

#[test]
fn rejected_definitions_leave_the_release_and_store_untouched() {
    let tmp = tempfile::tempdir().unwrap();
    let base = catalog();
    let mut live = Release::publish(tmp.path(), &base).unwrap();
    let (kept, loaded, before) = (live.clone(), live.load().unwrap(), files(tmp.path()));
    type Edit = Box<dyn FnOnce(&mut Catalog)>;
    // Each edit also carries a valid swap, so a partial write would show.
    let cases: Vec<(&str, &str, Edit)> = vec![
        (
            "removed dependency",
            "unresolved",
            Box::new(|c| c.retain(|s| s.id != "plume")),
        ),
        (
            "unknown reference",
            "unresolved",
            Box::new(|c| item(c, "ship").needs.push("wing".into())),
        ),
        (
            "self reference",
            "unresolved",
            Box::new(|c| item(c, "lamp").needs.push("lamp".into())),
        ),
        (
            "cycle",
            "unresolved",
            Box::new(|c| item(c, "alloy").needs.push("ship".into())),
        ),
        (
            "repeated ID",
            "repeated",
            Box::new(|c| c.push(c[3].clone())),
        ),
        (
            "unsafe ID",
            "invalid",
            Box::new(|c| item(c, "lamp").id = "../lamp".into()),
        ),
        // Only the public scope sees this one. The restricted build is valid.
        (
            "missing license",
            "attribution",
            Box::new(|c| item(c, "ship").license.clear()),
        ),
        (
            "oversized source",
            "8 MiB",
            Box::new(|c| item(c, "ship").process = "x".repeat(MAX_BYTES)),
        ),
    ];
    for (name, reason, change) in cases {
        let next = edit(&base, |c| {
            item(c, "tune").mesh = 77;
            change(c);
        });
        let error = live.update(tmp.path(), &next).expect_err(name);
        assert!(error.contains(reason), "{name}: {error}");
        assert_eq!(live, kept, "{name}");
        assert_eq!(files(tmp.path()), before, "{name}");
        assert_eq!(live.load().unwrap(), loaded, "{name}");
    }
}

#[test]
fn an_interrupted_publication_keeps_the_last_release_and_can_be_retried() {
    let base = catalog();
    let next = edit(&base, |c| {
        for s in c.iter_mut() {
            s.mesh += 50;
        }
    });
    let clean = tempfile::tempdir().unwrap();
    let wanted = Release::publish(clean.path(), &next).unwrap();
    let relative = |root: &Path, path: &Path| path.strip_prefix(root).unwrap().to_path_buf();
    let targets = [
        ("restricted", restricted(&next).unwrap()),
        ("public", public(&next).unwrap()),
    ];
    // Block each new object in turn, so writes stop at every possible object.
    for (scope, build) in &targets {
        for id in build.manifest().entries.keys() {
            let tmp = tempfile::tempdir().unwrap();
            let mut live = Release::publish(tmp.path(), &base).unwrap();
            let (kept, loaded) = (live.clone(), live.load().unwrap());
            let blocked = tmp.path().join(object(scope, build, id));
            fs::write(&blocked, b"foreign").unwrap();
            let before = files(tmp.path());

            let error = live.update(tmp.path(), &next).unwrap_err();
            assert!(error.starts_with("immutable object"), "{error}");
            assert_eq!(live, kept);
            assert_eq!(live.load().unwrap(), loaded);
            let added = written(&before, &files(tmp.path()));
            // A manifest appears only after all of its objects.
            let manifests: Vec<_> = added
                .iter()
                .filter(|p| p.to_string_lossy().ends_with(".manifest.json"))
                .cloned()
                .collect();
            if *scope == "restricted" {
                assert!(manifests.is_empty());
                assert!(added.iter().all(|p| p.starts_with("restricted")));
            } else {
                // The scopes are separate commits. Restricted landed first.
                assert_eq!(manifests, [relative(clean.path(), &wanted.restricted)]);
            }
            fs::remove_file(blocked).unwrap();
            live.update(tmp.path(), &next).unwrap();
            assert_eq!(
                relative(tmp.path(), &live.public),
                relative(clean.path(), &wanted.public)
            );
            assert_eq!(kept.load().unwrap(), loaded);
        }
    }
}

#[test]
fn a_lost_object_breaks_only_the_releases_that_use_it() {
    let tmp = tempfile::tempdir().unwrap();
    let base = catalog();
    let next = edit(&base, |c| item(c, "plume").mesh = 90);
    let old = Release::publish(tmp.path(), &base).unwrap();
    let new = Release::publish(tmp.path(), &next).unwrap();
    let lose = |id: &str| {
        let path = tmp
            .path()
            .join(object("public", &public(&next).unwrap(), id));
        fs::remove_file(path).unwrap();
    };
    lose("plume");
    assert!(new.load().is_err());
    old.load().unwrap();
    // Unchanged objects are shared, so losing one affects both releases.
    lose("lamp");
    assert!(new.load().is_err() && old.load().is_err());
    assert_eq!(Release::publish(tmp.path(), &next).unwrap(), new);
    old.load().unwrap();
}

fn relabeled(manifest: &Manifest) -> Manifest {
    Manifest {
        scope: Scope::Public,
        ..manifest.clone()
    }
}

#[test]
fn scope_is_a_label_the_manifest_declares_for_itself() {
    // A known limit. Anyone who can write beside the restricted objects can
    // relabel their manifest. The separate folders keep them private.
    let tmp = tempfile::tempdir().unwrap();
    let live = Release::publish(tmp.path(), &catalog()).unwrap();
    let (private, _) = live.load().unwrap();
    let forged = forge(live.restricted.parent().unwrap(), &relabeled(&private));
    let accepted = Build::verify(&forged, Scope::Public).unwrap();
    assert_eq!(accepted.entries, private.entries);
}

#[test]
fn verification_rejects_inconsistent_manifests() {
    let tmp = tempfile::tempdir().unwrap();
    let live = Release::publish(tmp.path(), &catalog()).unwrap();
    let (private, open) = live.load().unwrap();
    let folder = live.public.parent().unwrap();
    type Forgery = Box<dyn FnOnce(&mut Manifest)>;
    let require = |id: &'static str, dep: &'static str| -> Forgery {
        Box::new(move |m| {
            m.entries.get_mut(id).unwrap().requires.insert(dep.into());
        })
    };
    let cases: Vec<(&str, Forgery)> = vec![
        (
            "unresolved dependency of engine",
            Box::new(|m| {
                m.entries.remove("plume");
            }),
        ),
        (
            "unresolved dependency of frame",
            require("frame", "src.alloy"),
        ),
        ("cyclic reference", require("plume", "ship")),
        ("cyclic reference", require("lamp", "lamp")),
    ];
    for (reason, change) in cases {
        let mut forged = open.clone();
        change(&mut forged);
        let error = Build::verify(&forge(folder, &forged), Scope::Public).unwrap_err();
        assert!(error.starts_with(reason), "{error}");
        assert!(!error.contains("src."), "{error}");
    }
    // An intact manifest is refused under another scope or another name.
    let mismatch = "manifest fingerprint, scope, size or format mismatch";
    let error = Build::verify(&live.restricted, Scope::Public).unwrap_err();
    assert_eq!(error, mismatch);
    let misnamed = folder.join(format!("{}.manifest.json", "0".repeat(64)));
    fs::copy(&live.public, &misnamed).unwrap();
    let error = Build::verify(&misnamed, Scope::Public).unwrap_err();
    assert_eq!(error, mismatch);
    // A relabeled one placed in the public folder fails only because the
    // restricted objects are not there.
    let forged = forge(folder, &relabeled(&private));
    let error = Build::verify(&forged, Scope::Public).unwrap_err();
    let absent = folder.join(&private.entries.values().next().unwrap().location);
    assert!(!absent.exists());
    assert!(
        error.starts_with(&format!("{}: ", absent.display())),
        "{error}"
    );
    live.load().unwrap();
}

/// Everything about a restricted source that could identify it: its content,
/// attribution, IDs, object digests and manifest digest.
fn markers(catalog: &Catalog) -> Vec<String> {
    let build = restricted(catalog).unwrap();
    let mut out: Vec<String> = [
        "SECRET-",
        "vault/",
        "src.",
        "source.1",
        "\"alloy\"",
        "\"tune\"",
    ]
    .map(String::from)
    .into();
    out.extend(build.manifest().entries.values().map(|e| e.sha256.clone()));
    out.push(fingerprint(build.manifest()).unwrap());
    out
}
fn leaks(files: &Files, markers: &[String]) -> Ids {
    let mut found = Ids::new();
    for (path, raw) in files {
        let text = format!("{} {}", path.display(), String::from_utf8_lossy(raw));
        found.extend(markers.iter().filter(|m| text.contains(*m)).cloned());
    }
    found
}

#[test]
fn restricted_metadata_never_reaches_the_public_tree() {
    let tmp = tempfile::tempdir().unwrap();
    let base = catalog();
    let mut live = Release::publish(tmp.path(), &base).unwrap();
    let mut secrets = markers(&base);
    let first = live.clone();

    // A private edit is invisible: same public manifest, no public write.
    let tuned = edit(&base, |c| {
        item(c, "tune").process = "SECRET-tune-r2".into();
        item(c, "engine").process = "SECRET-engine-r2".into();
    });
    let before = files(&tmp.path().join("public"));
    live.update(tmp.path(), &tuned).unwrap();
    assert_ne!(live.restricted, first.restricted);
    assert_eq!(live.public, first.public);
    assert_eq!(files(&tmp.path().join("public")), before);
    let private = impact(&first.load().unwrap().0, &live.load().unwrap().0);
    assert_eq!(private.changed, ids(["src.engine", "src.tune"]));
    assert_eq!(private.dependents, ids(["src.ship"]));
    secrets.extend(markers(&tuned));

    // Mixed edits, a rejected edit, a removal and a rollback.
    let mixed = edit(&tuned, |c| item(c, "engine").mesh = 91);
    let broken = edit(&mixed, |c| c.retain(|s| s.id != "alloy"));
    let reduced = edit(&mixed, |c| c.retain(|s| s.id != "lamp"));
    live.update(tmp.path(), &mixed).unwrap();
    assert!(live.update(tmp.path(), &broken).is_err());
    live.update(tmp.path(), &reduced).unwrap();
    live.update(tmp.path(), &base).unwrap();
    secrets.extend(markers(&mixed));
    secrets.extend(markers(&reduced));

    assert_eq!(leaks(&files(&tmp.path().join("public")), &secrets), ids([]));
    // The scan does find every marker where it belongs.
    let all: Ids = secrets.iter().cloned().collect();
    let held = leaks(&files(&tmp.path().join("restricted")), &secrets);
    // Hidden names appear there only with their src. prefix.
    assert_eq!(held, &all - &ids(["\"alloy\"", "\"tune\""]));

    // Keeping a hidden edge in the projection fails without naming its target.
    let mut naive = Build::new(Scope::Public);
    let credit = Credit {
        author: "studio".into(),
        license: "CC0-1.0".into(),
        origin: "release".into(),
    };
    let error = naive
        .add(
            "frame",
            "card.1",
            &credit,
            ["src.alloy".to_string()],
            &json!({}),
        )
        .unwrap_err();
    assert_eq!(error, "unresolved dependency of frame");
    assert!(naive.manifest().entries.is_empty());

    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let mode = fs::metadata(tmp.path().join("restricted"))
            .unwrap()
            .permissions()
            .mode();
        assert_eq!(mode & 0o777, 0o700);
    }
}

#[test]
fn the_builder_does_not_redact_what_a_projection_hands_it() {
    // A known limit, kept here so the privacy claim is not read too widely.
    let tmp = tempfile::tempdir().unwrap();
    let base = catalog();
    let mut careless = Build::new(Scope::Public);
    let credit = Credit {
        author: "studio".into(),
        license: "CC0-1.0".into(),
        origin: "release".into(),
    };
    let whole: Value = serde_json::to_value(&base[0]).unwrap();
    careless
        .add("alloy", "card.1", &credit, [], &whole)
        .unwrap();
    careless.publish(tmp.path()).unwrap();
    let found = leaks(&files(&tmp.path().join("public")), &markers(&base));
    assert!(found.contains("SECRET-") && found.contains("\"alloy\""));
}
