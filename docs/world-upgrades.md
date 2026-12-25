# Upgrade a saved world to new rules

A saved world is tied to the rules it was made with. If you change how the simulation behaves, or the shape of its saved state, give the rules a new name. A server with the new name then refuses the old world until you upgrade it. An upgrade never happens on its own.

An upgrade happens once, offline, at the world's last tick. It replays the whole history under the old rules, converts the final state with a function you supply, and records the change in one transaction. The old history stays in place and can still be verified.

`gravity world` has no upgrade command, and a slot can't be upgraded with it. The conversion is particular to each change of rules, and the program must contain both the old and new simulation code to prove the old history. This repository keeps only one version of its built-in rules. Upgrades are a library call for the project that owns the rules.

## Write the upgrade program

Depend on both versions of your simulation crate, renaming the old one in `Cargo.toml`. Keep the program with the release it belongs to.

```rust
use gravity_store::{Key, Plan, connect, upgrade};

let done = upgrade(
    &connect().await?,
    &Key::new("dockyard", "main")?,
    Plan {
        from: old::RULES,
        to: new::RULES,
        tick: 240,
        initial: new_initial_world, // what the new server passes to Journal::acquire
    },
    |saved: &Domain<old::World>| new::from_old(&saved.model),
)
.await?;
```

The converter receives the full saved state and returns the new model. The clock, tick rate, held controls and event numbers carry over and can't be changed. Check in the converter whatever your rules conserve, such as total fuel, cargo and money, and return an error if it doesn't balance. The upgrade also requires that the result is valid, reads back identically and can advance one tick.

## Run it

1. Note the rules name that the old server prints when it starts, as `rules`. Use it as `from`. Don't work it out from the new build: a name can contain the identity of content such as a ship design, and that may have changed too.
2. Stop the server at a known tick, for example with `--stop-at`, and note that tick.
3. Back up the database. There is no downgrade. To go back, restore the backup and run the old build.
4. On a [managed database](database.md), run the new build's `gravity-migrate`.
5. As the migration role, run `vacuumdb --analyze-only` on the database, so that PostgreSQL has fresh statistics. Without them the replay can take many times longer. The server's own role gathers nothing and still reports success.
6. Run the upgrade program as the migration role. It must be able to write the `upgrades` table, which a server only reads.
7. Start the new server. It continues from the same tick.

If the program stops with an error, the world is unchanged. A wrong `from` or `tick` is refused with a message that gives the right one. If the connection fails at the very end, run the program again. An upgrade that had already succeeded reports that the world runs under the new rules.

The upgrade can't tell whether `to` and `initial` match what the new server uses. If either is wrong, the upgrade succeeds and the server then refuses the world with "migration required". Restore the backup and run the upgrade again. Without a backup, upgrade once more to a third rules name, with the correct `initial`, and give the server that name.

## What is refused

- a world under other rules, or at another tick than you declared
- history that doesn't verify under the old rules
- a new initial world with a different start time or tick rate
- rules this world has already used, since a rules name identifies one part of its history
- a world that uses [custody](custody.md), which would no longer open afterwards
- a writer that commits during the upgrade. A writer that is idle is shut out instead, and its next commit fails.

## Verify each part

`gravity_store::audit` replays the part of the history that belongs to the rules you name. For an earlier part, its report gives the rules that replaced it in `replaced_by`. The active part starts at `from_tick`.

## Limits

- One world at a time.
- No upgrade path exists yet for worlds that use [custody](custody.md). Custody keeps its own record of each district's rules and starting state.
- A player who resends an old command gets the original answer only if the new rules encode that command the same way. Otherwise the answer is `ID_CONFLICT`. The command is never run twice.
- The replay takes time and memory in proportion to the history. The world is offline meanwhile.
