# Generate a module

One command creates a small, working engine module and registers it everywhere the project checks. Start from it when your change needs its own package. For a single new observation or rule, a [plugin in an existing package](adding-a-module.md) is less work.

```sh
python3 -m tools.scaffold new fuel-depot --summary "Meters fuel at a depot."
```

This only shows the plan: the files it would create and a patch of its edits to shared files. Add `--write` to make the changes. `--json` prints the same plan for a script.

## What you get

| Path | Content |
| --- | --- |
| `crates/fuel-depot/src/lib.rs` | A Bevy plugin with a saved component, an operation and an observation that only the owner can read |
| `crates/fuel-depot/src/scenario.rs`, `main.rs` | A headless scenario that saves, restores and replays itself |
| `crates/fuel-depot/tests/scenario.rs` | Tests for exact restore, a refused command, privacy, damaged saves and bad input |
| `examples/fuel-depot/basic.json` | The example input |
| `profiles/fuel-depot.toml` | The entry that `./gravity describe` and `./gravity run-scenario` use |
| `docs/fuel-depot.md` | A guide with the steps for replacing the example with your own model |

It also adds one entry to each of these shared files:

| File | Entry |
| --- | --- |
| [Cargo.lock](../Cargo.lock) | The package. Its dependencies are already locked, so nothing is downloaded |
| [Module map](README.md) | A row with your summary and a link to the guide |
| [Work packages](../tools/coverage/coverage_map.json) | The module, under G04 unless you pass `--work-package`. Pick the closest title in [work/packages.json](../work/packages.json), such as G14 for resources |
| [Source inputs](../tools/coverage/coverage_sources.py) | The example and profile, so that editing them reruns the module's checks |
| [Verification recipes](../tools/validation/suite.py) | A native test recipe |

Then check it and make it yours:

```sh
python3 tools/repository.py
python3 -m tools.profile_audit
./gravity check -p fuel-depot --target-test scenario
./gravity run-scenario --profile fuel-depot
```

The module runs in its own scenario. To run it in a persistent multiplayer world, [add it to the plugin server](hosted-worlds.md) with one dependency and one line. The flight world does not load plugins.

## Change state as time passes

The generated module changes only when an order arrives. For something that fills, cools or decays, add a system.

The clock stops at every queued order and at the instant the host asks for. Systems run at each stop. `Timeline::delta` is the time since the previous stop, in microseconds. It is 0 when a stop repeats to handle orders queued for the same instant.

This refills the generated `Stock`. First add two saved fields to it, `per_second: u32` and `owed: u32`, and set them wherever a `Stock` is written, including the example and the tests.

```rust
fn refill(time: Res<Timeline>, mut stocks: Query<&mut Stock>) {
    for mut stock in &mut stocks {
        let due = time.delta as u128 * u128::from(stock.per_second) + u128::from(stock.owed);
        let room = stock.capacity - stock.units;
        let added = (due / 1_000_000).min(u128::from(room)) as u32;
        stock.units += added;
        stock.owed = if added == room { 0 } else { (due % 1_000_000) as u32 };
    }
}
```

Register it at the end of the chain in `Install::build`:

```rust
.systems(OWNER, refill.in_set(Before(Phase::Finish)));
```

- `Before(Phase::Finish)` adds the elapsed time before any order at that instant is handled.
- `owed` carries the part of a unit that is not due yet, in millionths. Without it, a host that advances in small steps would get a different result from one that advances in a single step.
- Test that. Advance one machine in a single step and another in many uneven steps, then compare their saves.
- A system changes state but does not record an outcome. To announce a moment, such as a full stock, work out when it will happen and queue an operation for that instant with `Outcome::then`. Have that operation check the state again, because an earlier order may have changed it.

## Working next to others

`--write` changes shared files. If someone else owns them, reserve the five paths first or hand that person the dry run. Don't add the crate alone. The workspace picks up every folder in `crates/`, so until `Cargo.lock` has its entry, all `--locked` builds fail.

Changing `Cargo.lock` also changes the build revision that experiment reports record.

## Names

Use 2 to 32 lower-case letters and digits, starting with a letter, with single hyphens between words. A name is refused if a module, program, profile, example or guide already uses it, or if the launcher or build reserves it. There is no option to choose another folder. A path that passes through a symbolic link is refused.

## Interrupted runs

A run that fails or is stopped with Ctrl-C undoes its own work. If the process is killed outright, the next `--write` undoes what it left before doing anything else. A dry run tells you when that is the case.

The tool never overwrites a file that someone else created or saved during a run. It stops and undoes its own part. The check comes immediately before each replacement, so a save in that same instant can still be lost.

If someone edited the leftovers of a killed run, the tool lists those paths and changes nothing. Restore them, or delete `.local/scaffold` to keep everything as it is.

## Remove it

```sh
python3 -m tools.scaffold remove fuel-depot
python3 -m tools.scaffold remove fuel-depot --write
```

Removal takes out exactly what was generated and keeps other edits to the shared files. It refuses if any generated file has changed, or if the module's folders contain anything else, so it cannot delete your work. It also refuses while another package depends on the module, and names each `Cargo.toml` to edit first. It does not look for links from other pages. `python3 tools/repository.py` finds those.

To remove a module you have changed, first copy or commit anything you want to keep. Then restore the generated files and run `remove` again, or do it by hand: delete its folders in `crates/` and `examples/`, its profile and its guide, and take its entry out of the five shared files. Run `python3 tools/repository.py` and `python3 -m tools.profile_audit` afterwards.

## Check the generator

```sh
python3 -m unittest tools.scaffold.test_scaffold
nice python3 -m tools.scaffold.verify
```

The first command needs no build. The second makes a temporary copy of the workspace, generates a module there, and runs formatting, Clippy, the module's tests, its profile and the project audits. It then removes the module and compares every file. It uses this checkout's `target/` for third-party builds, and keeps the copy's engine crates apart so that neither can leave stale output for the other.

The templates are in [tools/scaffold/template](../tools/scaffold/template). Run both checks after changing them or the composition API.
