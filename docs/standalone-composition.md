# A standalone composition

[`standalone.rs`](../crates/composition/examples/standalone.rs) is a lending library written the way an outside project would use [gravity-composition](../crates/composition/src/lib.rs). It has no space, physics, database or graphics. It uses only the public API and changes no engine file.

```sh
cargo run --locked --release -j 1 -p gravity-composition --example standalone
cargo test --locked --release -j 1 -p gravity-composition --example standalone
```

## Dependencies

A package of your own needs these five. The example's `use` lines rely on all of them.

```toml
[dependencies]
gravity-composition = { path = "../Gravity Engine/crates/composition" }
bevy_ecs = { version = "=0.17.3", default-features = false, features = ["std"] }
schemars = "1.2"
serde = { version = "1", features = ["derive"] }
serde_json = "1"
```

- Set `path` to your checkout. The crate is not published.
- `bevy_ecs` must be the version the engine uses, because components and systems cross the boundary. The engine pins `bevy_app` to 0.17.3, and its lockfile has `bevy_ecs` 0.17.3.
- `App`, `Plugin`, `Module`, `Field` and `Id` come from `gravity_composition`, so you need neither `bevy_app` nor `gravity-runtime`.

## The pieces

| Piece | In the example | Registered with |
| --- | --- | --- |
| Component | `Shelf`: a title, its copies, a reserve, a keeper and a private note | `.stored::<Shelf>()` |
| Typed command | `Borrow`: copies and days. A loan queues its own `Return` | `.operation::<Borrow>()` |
| Observation | `Availability` for everyone, `Record` for the keeper only | `.observation::<Record>()` |
| Rule | `post_notices` marks a shelf that is down to its reserve | `.systems(Notice::OWNER, ...)` |
| Inspector | `inspect` lists the observations a build offers and reads each one as a given observer | Uses `describe` and `project` |

`Lending` owns the shelves. `Notices` is an optional plugin that adds the rule and its own `Notice` component, and requires `library.lending` at exactly version 2.

## What the run shows

```json
{
  "day 2": {
    "keeper sees": {
      "lending.availability": {"copies": 0, "title": "Field Guide to Mosses"},
      "lending.record": {"copies": 2, "note": "spine repaired", "owned": 5, "reserve": 2}
    },
    "malformed": "lending.borrow: ask for at least one copy for 1 to 60 days",
    "outcomes": ["LENT", "REFUSED"],
    "reader sees": {
      "lending.availability": {"copies": 0, "title": "Field Guide to Mosses"}
    }
  },
  "modules": {"library.lending": 2, "library.notices": 1},
  "restored copy matches at day 20": true,
  "upgraded from version 1": {
    "outcomes": ["LENT"],
    "shelf": {"copies": 1, "note": "spine repaired", "owned": 5, "reserve": 0}
  },
  "without notices": {
    "modules": {"library.lending": 2},
    "outcomes": ["LENT", "REFUSED", "RETURNED"],
    "shelf": {"copies": 3, "title": "Field Guide to Mosses"}
  }
}
```

A test compares this block with the real output.

- **Normal and rejected actions.** Three of five copies go out on day 1. On day 2 one more is `REFUSED`, because the last two are the reserve. A refusal is an ordinary recorded outcome and changes no component. A malformed command never enters the queue.
- **Inspection.** The keeper sees the full record. The reader sees only availability. The inspector names no type, so it works for plugins it has never met.
- **Restore.** The save is taken while the return is pending. The original and the restored copy match on day 20.
- **Removal.** `remove` takes the notices out of a save, and a build without that plugin plays on. An action of the removed plugin must not be pending.
- **Migration.** A version 1 save had no reserve. Its queued loan of four copies survives the upgrade and is honored, because the conversion sets the reserve to zero. The [upgrade guide](plugin-upgrades.md) has the full rules.

## Mistakes the tests cover

| Mistake | Result |
| --- | --- |
| A command breaks a component's limits | The whole advance rolls back, including a valid loan earlier in it |
| One bad command in a batch | None of the batch is queued |
| Two modules claim the same `writes` entry | `ambiguous writer for lending.shelf` |
| A system can write another module's component, or no module added it | `... can write lending.shelf, which only library.lending may write` |
| One type is registered twice | `duplicate type lending.shelf` |
| One plugin is installed twice | Bevy panics with `already added`. This is not an error value |
| A plugin needs another version of its provider | `library.notices requires library.lending@2` |
| An old save is restored without migration, or a new one in the old build | Refused |

## Limits

- **Some writes can't be checked.** The parameters of a system show what it can write. Operations, systems that take the whole world and queued `Commands` don't show it, so `describe().unchecked` lists them for review. The [plugin guide](adding-a-module.md#when-a-system-is-refused) explains each refusal.
- **`writes` entries are compared as exact text.** A second module that claims `lending.shelf` is refused. One that claims `lending.shelf.copies`, `lending` or `Lending.Shelf` is not. Claim whole components by their contract name, and use `fields` to describe what is inside. One test records this.
- `submit` trusts its caller. This host could submit a `Return` directly. A networked host must decide which commands a client may send.
- The version 1 plugin in the example only writes a save with a queued loan. It cannot play one.
- Saves go through JSON in memory. Files, databases and killed processes are not covered.
