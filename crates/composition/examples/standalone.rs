//! A lending library built only on the public composition API. It has no space,
//! physics or graphics. `docs/standalone-composition.md` walks through it.
//!
//! cargo run --locked --release -j 1 -p gravity-composition --example standalone
use bevy_ecs::prelude::*;
use gravity_composition::*;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::collections::BTreeMap;

const DAY: i64 = 86_400_000_000;
const SHELF: Id = Id(1);
const KEEPER: Id = Id(2);
const READER: Id = Id(3);

// ---- Lending: the plugin that owns the shelves ----

/// The component. Version 2 added `reserve`, the copies that never leave.
#[derive(Component, Clone, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
struct Shelf {
    title: String,
    owned: u32,
    copies: u32,
    reserve: u32,
    #[schemars(with = "String")]
    keeper: Id,
    note: String,
}
/// Version 1 lent every copy, so a reserve of zero keeps its behavior.
fn add_reserve(mut old: Value) -> Result<Value, String> {
    let shelf = old.as_object_mut().ok_or("expected a shelf")?;
    if shelf.insert("reserve".into(), json!(0)).is_some() {
        return Err("a version 1 shelf has no reserve".into());
    }
    Ok(old)
}
impl Contract for Shelf {
    const OWNER: &'static str = "library.lending";
    const NAME: &'static str = "lending.shelf";
    const MIGRATIONS: &'static [Conversion] = &[add_reserve];
    fn validate(&self) -> Result<(), String> {
        if self.copies > self.owned || self.reserve > self.owned {
            return Err(format!("more copies than the {} owned", self.owned));
        }
        Ok(())
    }
}
impl Stored for Shelf {
    fn check_links(&self, _: Id, world: &World) -> Result<(), String> {
        entity(world, self.keeper).map(|_| ())
    }
}

/// The typed command. Running short is an ordinary refusal, not an error.
#[derive(Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
struct Borrow {
    copies: u32,
    days: u16,
}
impl Contract for Borrow {
    const OWNER: &'static str = Shelf::OWNER;
    const NAME: &'static str = "lending.borrow";
    fn validate(&self) -> Result<(), String> {
        if self.copies == 0 || !(1..=60).contains(&self.days) {
            return Err("ask for at least one copy for 1 to 60 days".into());
        }
        Ok(())
    }
}
impl Operation for Borrow {
    const PHASE: Phase = Phase::Start;
    fn apply(self, world: &mut World, edge: &Edge) -> Result<Outcome, String> {
        let row = entity(world, edge.target)?;
        let mut shelf = world.get_mut::<Shelf>(row).ok_or("not a shelf")?;
        if shelf.copies.saturating_sub(shelf.reserve) < self.copies {
            return Ok(Outcome::new("REFUSED"));
        }
        shelf.copies -= self.copies;
        let due = edge.at.checked_add(i64::from(self.days) * DAY);
        let back = Return {
            copies: self.copies,
        };
        Ok(Outcome::new("LENT").then(Input::new(due.ok_or("due date")?, edge.target, back)?))
    }
}
#[derive(Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
struct Return {
    copies: u32,
}
impl Contract for Return {
    const OWNER: &'static str = Shelf::OWNER;
    const NAME: &'static str = "lending.return";
}
impl Operation for Return {
    const PHASE: Phase = Phase::Finish;
    fn apply(self, world: &mut World, edge: &Edge) -> Result<Outcome, String> {
        let row = entity(world, edge.target)?;
        let mut shelf = world.get_mut::<Shelf>(row).ok_or("not a shelf")?;
        shelf.copies = shelf.copies.checked_add(self.copies).ok_or("overflow")?;
        Ok(Outcome::new("RETURNED"))
    }
}

/// What anyone may see.
#[derive(Serialize, Deserialize, JsonSchema, Debug, PartialEq)]
struct Availability {
    title: String,
    copies: u32,
}
impl Contract for Availability {
    const OWNER: &'static str = Shelf::OWNER;
    const NAME: &'static str = "lending.availability";
}
impl Observation for Availability {
    fn read(world: &World, _: Id, subject: Id) -> Result<Option<Self>, String> {
        let shelf = entity(world, subject).ok();
        let shelf = shelf.and_then(|row| world.get::<Shelf>(row));
        Ok(shelf.map(|s| Self {
            title: s.title.clone(),
            copies: s.copies.saturating_sub(s.reserve),
        }))
    }
}
/// What only the shelf's keeper may see.
#[derive(Serialize, Deserialize, JsonSchema, Debug, PartialEq)]
struct Record {
    owned: u32,
    copies: u32,
    reserve: u32,
    note: String,
}
impl Contract for Record {
    const OWNER: &'static str = Shelf::OWNER;
    const NAME: &'static str = "lending.record";
}
impl Observation for Record {
    fn read(world: &World, observer: Id, subject: Id) -> Result<Option<Self>, String> {
        let shelf = entity(world, subject).ok();
        let shelf = shelf.and_then(|row| world.get::<Shelf>(row));
        Ok(shelf.filter(|s| s.keeper == observer).map(|s| Self {
            owned: s.owned,
            copies: s.copies,
            reserve: s.reserve,
            note: s.note.clone(),
        }))
    }
}

struct Lending;
impl Plugin for Lending {
    fn build(&self, app: &mut App) {
        app.declare(Module {
            name: Shelf::OWNER,
            version: 2,
            requires: &[],
            writes: &["lending.shelf"],
            fields: &[Field {
                path: "lending.shelf.copies",
                units: "book",
                range: "0..=owned",
                writable: true,
            }],
        })
        .stored::<Shelf>()
        .operation::<Borrow>()
        .operation::<Return>()
        .observation::<Availability>()
        .observation::<Record>();
    }
}

// ---- Notices: an optional plugin with its own data and one rule ----

#[derive(Component, Default, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
struct Notice {
    empty: bool,
    raised: u32,
}
impl Contract for Notice {
    const OWNER: &'static str = "library.notices";
    const NAME: &'static str = "notices.notice";
}
impl Stored for Notice {}

/// The rule. It reads another plugin's component and writes only its own.
fn post_notices(mut shelves: Query<(&Shelf, &mut Notice)>) {
    for (shelf, mut notice) in &mut shelves {
        let empty = shelf.copies <= shelf.reserve;
        if empty && !notice.empty {
            notice.raised = notice.raised.saturating_add(1);
        }
        notice.empty = empty;
    }
}
struct Notices;
impl Plugin for Notices {
    fn build(&self, app: &mut App) {
        app.declare(Module {
            name: Notice::OWNER,
            version: 1,
            requires: &[(Shelf::OWNER, 2)],
            writes: &["notices.notice"],
            fields: &[],
        })
        .stored::<Notice>()
        .systems(Notice::OWNER, post_notices.in_set(After(Phase::Settle)));
    }
}

// ---- Host code ----

fn lending() -> Result<Composition, String> {
    Composition::new(|app| {
        app.add_plugins(Lending);
    })
}
fn lending_with_notices() -> Result<Composition, String> {
    Composition::new(|app| {
        app.add_plugins((Lending, Notices));
    })
}
fn shelf() -> Shelf {
    Shelf {
        title: "Field Guide to Mosses".into(),
        owned: 5,
        copies: 5,
        reserve: 2,
        keeper: KEEPER,
        note: "spine repaired".into(),
    }
}
/// One shelf, its keeper and a reader. People need no components here.
fn people_and(shelf: Row) -> BTreeMap<Id, Row> {
    [
        (SHELF, shelf),
        (KEEPER, Row::default()),
        (READER, Row::default()),
    ]
    .into()
}
fn open(profile: &Composition) -> Result<Machine, String> {
    let row = Row::default().with(shelf())?.with(Notice::default())?;
    profile.start(Id(7), 0, people_and(row))
}

/// The inspector. It names no type: it asks the build which observations exist
/// and reads each as the given observer, so access rules still apply.
fn inspect(
    profile: &Composition,
    machine: &Machine,
    observer: Id,
    subject: Id,
) -> Result<Value, String> {
    let mut seen = BTreeMap::new();
    for kind in profile.describe().types {
        if kind.kind == Kind::Observation
            && let Some(value) = machine.project(kind.name, observer, subject)?
        {
            seen.insert(kind.name, value);
        }
    }
    Ok(json!(seen))
}

/// Takes one plugin's records, types and manifest entry out of a save. The
/// smaller build refuses the result if an action of that plugin is pending.
fn remove(profile: &Composition, module: &str, mut save: Snapshot) -> Snapshot {
    for kind in profile.describe().types {
        if kind.owner == module {
            save.state.bindings.remove(kind.name);
            for row in save.state.entities.values_mut() {
                row.0.remove(kind.name);
            }
        }
    }
    save.manifest.remove(module);
    save
}

/// Version 1 of the lending plugin, kept only to write a real version 1 save.
/// Its commands can be queued but not played, because they expect `Shelf`.
mod first {
    use super::*;
    #[derive(Component, Serialize, Deserialize, JsonSchema)]
    #[serde(deny_unknown_fields)]
    pub struct Shelf {
        title: String,
        owned: u32,
        copies: u32,
        #[schemars(with = "String")]
        keeper: Id,
        note: String,
    }
    impl Contract for Shelf {
        const OWNER: &'static str = super::Shelf::OWNER;
        const NAME: &'static str = super::Shelf::NAME;
    }
    impl Stored for Shelf {}
    pub fn install(app: &mut App) {
        app.declare(Module {
            name: Shelf::OWNER,
            version: 1,
            requires: &[],
            writes: &["lending.shelf"],
            fields: &[],
        })
        .stored::<Shelf>()
        .operation::<Borrow>()
        .operation::<Return>()
        .observation::<Availability>()
        .observation::<Record>();
    }
    /// All five copies are in, and a loan of four is waiting for day one.
    pub fn save() -> Result<Snapshot, String> {
        let shelf = Shelf {
            title: "Field Guide to Mosses".into(),
            owned: 5,
            copies: 5,
            keeper: KEEPER,
            note: "spine repaired".into(),
        };
        let people = people_and(Row::default().with(shelf)?);
        let mut machine = Composition::new(install)?.start(Id(7), 0, people)?;
        machine.submit(DAY, SHELF, Borrow { copies: 4, days: 1 })?;
        machine.cut()
    }
}

fn outcomes(machine: &Machine) -> Vec<&str> {
    let facts = machine.time().facts().iter();
    facts.map(|fact| fact.kind.as_str()).collect()
}
fn reload(profile: &Composition, save: &Snapshot) -> Result<Machine, String> {
    let raw = serde_json::to_vec(save).map_err(|e| e.to_string())?;
    profile.restore(author::parse(&raw)?)
}

fn run() -> Result<Value, String> {
    let full = lending_with_notices()?;
    let mut library = open(&full)?;

    // Three of five copies go out, which leaves the reserve. One more is refused.
    library.submit(
        DAY,
        SHELF,
        Borrow {
            copies: 3,
            days: 14,
        },
    )?;
    library.submit(2 * DAY, SHELF, Borrow { copies: 1, days: 7 })?;
    let malformed = library
        .submit(2 * DAY, SHELF, Borrow { copies: 0, days: 7 })
        .err();
    library.advance(2 * DAY, 16)?;
    let after = json!({
        "outcomes": outcomes(&library),
        "malformed": malformed,
        "reader sees": inspect(&full, &library, READER, SHELF)?,
        "keeper sees": inspect(&full, &library, KEEPER, SHELF)?,
    });

    // The return is still pending. A restored copy plays on identically.
    let save = library.cut()?;
    let mut restored = reload(&full, &save)?;
    library.advance(20 * DAY, 16)?;
    restored.advance(20 * DAY, 16)?;
    let same = library.cut()?.state == restored.cut()?.state && library.time() == restored.time();

    // The same save without notices, in a build that never had them.
    let small = lending()?;
    let mut plain = reload(&small, &remove(&full, Notice::OWNER, save))?;
    plain.advance(20 * DAY, 16)?;

    // A version 1 save, with its queued loan, brought to version 2.
    let old = first::save()?;
    let from = old.manifest.clone();
    let mut upgraded = small.restore(small.migrate(old, &from)?)?;
    upgraded.advance(DAY, 16)?;

    Ok(json!({
        "modules": full.manifest(),
        "day 2": after,
        "restored copy matches at day 20": same,
        "without notices": {
            "modules": small.manifest(),
            "outcomes": outcomes(&plain),
            "shelf": plain.observe::<Availability>(READER, SHELF)?,
        },
        "upgraded from version 1": {
            "outcomes": outcomes(&upgraded),
            "shelf": upgraded.observe::<Record>(KEEPER, SHELF)?,
        },
    }))
}
fn main() -> Result<(), String> {
    println!("{:#}", run()?);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn refusal(install: fn(&mut App)) -> String {
        Composition::new(install).err().expect("must not compose")
    }
    fn copies(machine: &Machine) -> u32 {
        let record = machine.observe::<Record>(KEEPER, SHELF).unwrap();
        record.unwrap().copies
    }
    fn notice(machine: &Machine) -> Value {
        machine.cut().unwrap().state.entities[&SHELF].0[Notice::NAME].clone()
    }

    #[test]
    fn the_guide_shows_the_actual_output() {
        let guide = include_str!("../../../docs/standalone-composition.md");
        let shown = guide.split("```json\n").nth(1).unwrap();
        let shown = shown.split("```").next().unwrap();
        assert_eq!(
            serde_json::from_str::<Value>(shown).unwrap(),
            run().unwrap()
        );
    }

    #[test]
    fn a_refusal_changes_nothing_and_a_loan_comes_back() {
        let full = lending_with_notices().unwrap();
        let mut library = open(&full).unwrap();
        library
            .submit(DAY, SHELF, Borrow { copies: 4, days: 1 })
            .unwrap();
        let before = library.cut().unwrap().state.entities;
        library.advance(DAY, 8).unwrap();
        assert_eq!(outcomes(&library), ["REFUSED"]);
        assert_eq!(library.cut().unwrap().state.entities, before);
        assert_eq!(library.time().pending().count(), 0);

        library
            .submit(2 * DAY, SHELF, Borrow { copies: 3, days: 1 })
            .unwrap();
        library.advance(2 * DAY, 8).unwrap();
        assert_eq!(
            (copies(&library), notice(&library)),
            (2, json!({"empty": true, "raised": 1}))
        );
        library.advance(3 * DAY, 8).unwrap();
        assert_eq!(
            (copies(&library), notice(&library)),
            (5, json!({"empty": false, "raised": 1}))
        );
    }

    #[test]
    fn a_notice_is_raised_once_each_time_the_shelf_empties() {
        let full = lending_with_notices().unwrap();
        let mut library = open(&full).unwrap();
        // Day 1 empties the shelf until day 5. Days 2 and 3 are refused, so the
        // rule runs again while nothing has changed. Day 6 empties it again.
        for (day, copies, days) in [(1, 3, 4), (2, 1, 1), (3, 1, 1), (6, 3, 1)] {
            library
                .submit(day * DAY, SHELF, Borrow { copies, days })
                .unwrap();
        }
        for (day, empty, raised) in [
            (1, true, 1),
            (2, true, 1),
            (3, true, 1),
            (5, false, 1),
            (6, true, 2),
            (7, false, 2),
        ] {
            library.advance(day * DAY, 8).unwrap();
            let expected = json!({"empty": empty, "raised": raised});
            assert_eq!(notice(&library), expected, "day {day}");
            // A restore must not raise it again either.
            library = reload(&full, &library.cut().unwrap()).unwrap();
        }
        assert_eq!(
            outcomes(&library),
            ["LENT", "REFUSED", "REFUSED", "RETURNED", "LENT", "RETURNED"]
        );
    }

    #[test]
    fn a_failed_step_rolls_back_the_valid_loan_before_it() {
        let full = lending_with_notices().unwrap();
        let mut library = open(&full).unwrap();
        library
            .submit(
                DAY,
                SHELF,
                Borrow {
                    copies: 3,
                    days: 30,
                },
            )
            .unwrap();
        // Returning nine books would exceed the five owned.
        let bad = library
            .submit(2 * DAY, SHELF, Return { copies: 9 })
            .unwrap();
        let before = library.cut().unwrap();
        let error = library.advance(2 * DAY, 8).unwrap_err();
        assert!(error.contains("more copies than the 5 owned"), "{error}");
        let after = library.cut().unwrap();
        assert_eq!((&after.state, &after.time), (&before.state, &before.time));
        assert_eq!((library.time().now(), copies(&library)), (0, 5));
        // Withdrawing the bad command lets the same loan go through.
        assert!(library.revoke(bad).unwrap());
        library.advance(2 * DAY, 8).unwrap();
        assert_eq!((outcomes(&library), copies(&library)), (vec!["LENT"], 2));
    }

    #[test]
    fn a_batch_with_one_bad_command_queues_none() {
        let mut library = open(&lending_with_notices().unwrap()).unwrap();
        let good = Input::new(DAY, SHELF, Borrow { copies: 1, days: 1 }).unwrap();
        let mut unknown = good.clone();
        unknown.operation = "lending.burn".into();
        let mut extra = good.clone();
        extra.data = json!({"copies": 1, "days": 1, "vip": true});
        let mut nowhere = good.clone();
        nowhere.target = Id(99);
        for bad in [unknown, extra, nowhere] {
            assert!(library.submit_all(vec![good.clone(), bad]).is_err());
            assert_eq!(library.time().pending().count(), 0);
        }
        library.submit_all(vec![good.clone(), good]).unwrap();
        assert_eq!(library.time().pending().count(), 2);
    }

    #[test]
    fn duplicate_writers_and_types_do_not_compose() {
        let second_claim = refusal(|app| {
            app.add_plugins(Lending).declare(Module {
                name: "library.sorting",
                version: 1,
                requires: &[],
                writes: &["lending.shelf"],
                fields: &[],
            });
        });
        assert_eq!(
            second_claim,
            "ambiguous writer for lending.shelf: library.lending, library.sorting"
        );
        let second_type = refusal(|app| {
            app.add_plugins(Lending).stored::<Shelf>();
        });
        assert!(second_type.contains("duplicate type lending.shelf"));
        // A forgotten declaration leaves the type without an owner.
        let unowned = refusal(|app| {
            app.stored::<Notice>();
        });
        assert!(unowned.contains("notices.notice"));
    }

    #[test]
    fn a_claim_inside_another_modules_component_is_not_refused() {
        // A known limit. Claims are compared as exact text, so a field path, or
        // any other spelling, does not conflict with the component around it.
        let both = Composition::new(|app| {
            app.add_plugins(Lending).declare(Module {
                name: "library.sorting",
                version: 1,
                requires: &[],
                writes: &["lending.shelf.copies", "lending", "Lending.Shelf"],
                fields: &[],
            });
        });
        let manifest = json!(both.unwrap().manifest());
        assert_eq!(
            manifest,
            json!({"library.lending": 2, "library.sorting": 1})
        );
    }

    #[test]
    #[should_panic(expected = "already added")]
    fn installing_one_plugin_twice_panics() {
        // Bevy stops this itself, so it never becomes an error value.
        let _ = Composition::new(|app| {
            app.add_plugins(Lending).add_plugins(Lending);
        });
    }

    #[test]
    fn an_undeclared_write_is_refused_by_name() {
        fn shred(mut shelves: Query<&mut Shelf>) {
            for mut shelf in &mut shelves {
                shelf.copies = 0;
            }
        }
        let nobody = refusal(|app| {
            app.add_plugins(Lending).add_systems(Advance, shred);
        });
        assert!(nobody.contains("shred can write lending.shelf, but no module added it"));
        let other = refusal(|app| {
            app.add_plugins((Lending, Notices))
                .systems(Notice::OWNER, shred);
        });
        assert!(other.starts_with("library.notices: system "), "{other}");
        assert!(
            other.ends_with("shred can write lending.shelf, which only library.lending may write")
        );
    }

    #[test]
    fn version_guards_fail_before_anything_runs() {
        // Notices asks for lending 2 exactly.
        let error = refusal(|app| {
            first::install(app);
            app.add_plugins(Notices);
        });
        assert_eq!(error, "library.notices requires library.lending@2");
        let error = refusal(|app| {
            app.add_plugins(Notices);
        });
        assert_eq!(error, "library.notices requires library.lending@2");

        // An old save opens only through migration, and never the other way.
        let (small, old) = (lending().unwrap(), first::save().unwrap());
        let from = old.manifest.clone();
        assert!(small.restore(old.clone()).is_err());
        let new = small.migrate(old, &from).unwrap();
        let earlier = Composition::new(first::install).unwrap();
        assert!(earlier.restore(new.clone()).is_err());
        assert!(earlier.migrate(new.clone(), &new.manifest).is_err());
        // Someone edits the manifest to pass the first check.
        let mut forged = new;
        forged.manifest = from;
        let error = earlier.restore(forged).err().unwrap();
        assert!(error.contains("component manifest differs"), "{error}");
    }

    #[test]
    fn migration_keeps_the_queue_and_refuses_an_unexpected_record() {
        let (small, old) = (lending().unwrap(), first::save().unwrap());
        let from = old.manifest.clone();
        let new = small.migrate(old.clone(), &from).unwrap();
        assert_eq!(new.time, old.time);
        assert_eq!(new.state.pending, old.state.pending);
        assert_eq!(new.state.entities[&SHELF].0[Shelf::NAME]["reserve"], 0);

        let mut odd = old;
        let row = odd.state.entities.get_mut(&SHELF).unwrap();
        row.0.get_mut(Shelf::NAME).unwrap()["reserve"] = json!(1);
        let error = small.migrate(odd, &from).err().unwrap();
        assert!(error.contains("has no reserve"), "{error}");
    }

    #[test]
    fn removal_is_explicit_and_leaves_lending_unchanged() {
        let (full, small) = (lending_with_notices().unwrap(), lending().unwrap());
        let mut library = open(&full).unwrap();
        library
            .submit(DAY, SHELF, Borrow { copies: 3, days: 2 })
            .unwrap();
        library.advance(DAY, 8).unwrap();
        let save = library.cut().unwrap();
        // The smaller build does not guess what to do with foreign records.
        assert!(small.restore(save.clone()).is_err());
        assert!(small.migrate(save.clone(), &save.manifest).is_err());

        let mut plain = reload(&small, &remove(&full, Notice::OWNER, save)).unwrap();
        library.advance(9 * DAY, 8).unwrap();
        plain.advance(9 * DAY, 8).unwrap();
        assert_eq!(plain.time(), library.time());
        assert_eq!(copies(&plain), copies(&library));
        let rows = plain.cut().unwrap().state.entities;
        assert!(rows.values().all(|row| !row.0.contains_key(Notice::NAME)));
    }

    #[test]
    fn a_save_restores_exactly_before_every_action() {
        let full = lending_with_notices().unwrap();
        let mut library = open(&full).unwrap();
        for (day, copies, days) in [(1, 2, 3), (2, 2, 1), (2, 1, 5), (4, 3, 2)] {
            library
                .submit(day * DAY, SHELF, Borrow { copies, days })
                .unwrap();
        }
        let mut twin = reload(&full, &library.cut().unwrap()).unwrap();
        let mut steps = 0;
        while library.step(8).unwrap() {
            twin.step(8).unwrap();
            assert_eq!(twin.time(), library.time());
            assert_eq!(twin.cut().unwrap().state, library.cut().unwrap().state);
            twin = reload(&full, &twin.cut().unwrap()).unwrap();
            steps += 1;
        }
        assert!(steps >= 4);
        assert_eq!(copies(&library), 5);
    }

    #[test]
    fn the_inspector_respects_the_observer() {
        let full = lending_with_notices().unwrap();
        let library = open(&full).unwrap();
        let reader = inspect(&full, &library, READER, SHELF).unwrap();
        assert_eq!(
            reader,
            json!({"lending.availability": {"title": "Field Guide to Mosses", "copies": 3}})
        );
        assert!(!reader.to_string().contains("spine"));
        let keeper = inspect(&full, &library, KEEPER, SHELF).unwrap();
        assert_eq!(keeper[Record::NAME]["note"], "spine repaired");
        // Stored components and commands cannot be read by name.
        assert!(library.project(Shelf::NAME, KEEPER, SHELF).is_err());
        assert!(library.project(Borrow::NAME, KEEPER, SHELF).is_err());
        assert_eq!(inspect(&full, &library, READER, Id(99)).unwrap(), json!({}));
    }
}
