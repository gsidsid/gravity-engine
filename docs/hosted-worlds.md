# Run plugins in a multiplayer world

[gravity-hosted](../crates/hosted) turns any set of [plugins](adding-a-module.md) into a persistent multiplayer world. It keeps the same journal, sessions, keys and operator endpoints as the flight world. Plugins are chosen when the program is built.

## Add your plugin

Generate a module or bring your own. Then add one dependency to [crates/hosted/Cargo.toml](../crates/hosted/Cargo.toml):

```toml
gravity-fuel-depot={path="../fuel-depot"}
```

In [main.rs](../crates/hosted/src/main.rs), replace the line that installs the example with your own, and take `depot` out of the `use` line:

```rust
app.add_plugins(gravity_fuel_depot::Install);
```

Run `cargo check --offline -p gravity-hosted` once to update `Cargo.lock`. Then start the world with your module's own example:

```sh
apps/host/disposable.sh cargo run --locked --release -j 1 -p gravity-hosted -- --start examples/fuel-depot/basic.json
```

A program can install several plugins, one line each. A start file must list exactly the installed plugins under `modules`, so a program with two needs a start file that names both and has the entities of both.

You can also leave this package alone and write your own program. It is the same dozen lines as `main.rs`. Its package needs `gravity-hosted`, `gravity-composition`, `anyhow` and your plugins.

## Start it

The shipped program has a small [depot](../crates/hosted/src/depot.rs) as its example. This runs it in a temporary database that is deleted when you stop it:

```sh
apps/host/disposable.sh cargo run --locked --release -j 1 -p gravity-hosted -- --start crates/hosted/start/depot.json
```

To keep a world, set up [a database](database.md) and run the same program with `GRAVITY_DATABASE_URL`.

- `--start` gives the entities and commands of a new world. A generated module's `examples/NAME/basic.json` works as it is when that module is the only plugin.
- Pilot 1 acts as entity 1, pilot 2 as entity 2, and so on. The start file must contain those entities.
- The first line of output has the port, and the `rules` and `content` that a client needs to join.
- `--describe` lists every order and view with its JSON schema.
- `--verify` replays the whole journal and reports the hash. `--inspect` reports the latest state without replaying.
- `--help` lists the flags for keys, origins, public addresses and the operator listener. [Run on a server](deploy.md) explains what they protect.

## Orders

A pilot sends an operation by name, addressed to an entity:

```json
{"operation": "depot.take", "data": {"units": 4}}
```

**Add a `sender` field to every operation that pilots may send.** The server fills it in with the entity of the pilot who signed in, and refuses an order that already contains it. An operation without the field can only be used by other plugins.

```rust
pub struct Take {
    #[schemars(with = "String")]
    pub sender: Id,
    pub units: u32,
}
```

Check in `apply` whether that sender may give the order. The server only guarantees who it is.

The answer comes in two steps. The receipt says whether the order was recorded. An event follows, and its `cause` is the order's ID.

| Receipt | Meaning |
| --- | --- |
| `ACCEPTED` | Recorded. Wait for the event |
| `COOLDOWN` | An earlier order of this pilot broke a plugin or went over the limit below. Wait and send a new one |
| `FORBIDDEN` | Wrong channel, or not an operation for pilots |

| Event | Meaning |
| --- | --- |
| Your outcome, such as `TAKEN` | What `apply` returned. Names longer than 80 bytes are cut |
| `REFUSED` | The order broke a plugin, or the entity does not exist. Nothing changed |
| `TOO_MANY_WAITING` | The order would leave more actions waiting than the pilot may have. Nothing changed |
| `CANCELLED` | Another plugin cancelled the order before its phase |

An order with an unknown name, a forged sender or data that does not fit the schema gets the error `MALFORMED` and is not recorded. The connection stays open.

## Delayed actions

An operation can queue others for later with `Outcome::then` or `defer`, such as a delivery that arrives after a minute. These wait in the saved world. Every tick loads them, and all that are due at the same moment must fit in one tick. So the server limits how many a pilot's orders may leave waiting:

- 64 for each pilot.
- 4 for each pilot while more than 1,024 are waiting in all. A few busy pilots can't use up the room of the others.

An order that would go over is refused with `TOO_MANY_WAITING`, and the pilot waits as described under "When a plugin fails". Orders that leave nothing waiting are not affected. Actions count for the pilot whose order led to them, through any number of steps. If a waiting action queues more than one new action and passes the limit that way, the newest are dropped, and the server logs a warning.

A tick can run 4,096 actions, and 1,024 for one pilot. A pilot who needs more is treated like one who breaks a plugin. If the pilots together need more than fits, the one who needs most is.

Actions queued by the start file or by a plugin's own systems belong to no pilot and have no limit. That includes a system that queues because an order changed a component, so let the operation queue instead. Keep the others well below 4,096 in one tick. If they alone need more, they are dropped.

A plugin should still set a lower limit where the game has one, such as one delivery per stock, and return an `Outcome` for it.

## What a pilot sees

Each observation that a plugin returns for that pilot becomes one section, named `observation.entity`, such as `depot.level.3`. Nothing else leaves the server. If `observe` returns `None`, the pilot can't tell a hidden entity from a missing one.

One pilot is sent at most 2,000 sections, 32 KB in one section and 256 KB in all. A section named `omitted` counts what did not fit. Observation names can have up to 43 characters.

## When a plugin fails

One bad order must not stop the world. If a plugin returns `Err`, panics, breaks a link or never finishes, the tick is tried again without the pilot who caused it. The others don't notice.

- All orders of that pilot in that tick are refused. The pilot then waits 1 second, and twice as long each further time, up to a minute.
- So return an `Outcome` such as `SHORT` for an ordinary refusal. Keep `Err` for broken state.
- An order for an entity that does not exist counts too. Otherwise a pilot could tell a hidden entity from a missing one. If your entities disappear during play, clients will meet this, so have them send orders only for what they still see.
- A waiting action that fails later is dropped, and the server logs a warning. After a second failure in the same tick, or one that names no action, such as a panic, all actions of that pilot that are due in this tick are dropped. The pilot waits as after a bad order, even if another pilot's order removed what the action needed. So check for that in `apply` and return an `Outcome`.
- A failing action that belongs to no pilot is dropped the same way, and no pilot waits for it.
- The server can find only so many such pilots in one tick:
  - 24, if the error names the order or action that failed. That is when its own `apply` returned `Err`. With several failing actions each it is 12.
  - 2 or 3 on a full server for anything else, and about 7 when hardly anyone else is active. A panic, a chain that never ends and a follow-up that fails at the same moment name nobody, so the server has to search.
- If more pilots than that break plugins in one tick, the orders of all pilots in it are refused, or their due actions dropped. Pilots who were not found don't have to wait and can send the order again. Those who were found wait, so the others are found in the next ticks.
- If the plugins fail with no order and no waiting action left to blame, the world stops. Fix the plugin and start it again. The last committed tick is safe.
- A plugin that blocks forever inside one call can't be interrupted, because plugins are Rust code in the same process. Only install plugins you trust.

## Changing plugins

A world opens only with the exact plugins that made it. Otherwise the server names the difference and leaves the world unchanged:

```text
world depot was made with other plugins: plugin depot is version 2, the world has version 1
```

[Upgrade steps](plugin-upgrades.md) work on saves of a composition. No command applies them to a hosted world yet, so a changed plugin needs a new world.

## Cost

Every tick rebuilds the world from its saved image. That keeps recovery and replay exact even if a plugin forgets to save something, and it makes the cost grow with the size of the world, not with the number of orders.

| Entities | Quiet tick | 32 orders | 32 orders and one that breaks a plugin |
| --- | --- | --- | --- |
| 100 | 1.1 ms (5.3) | 2.5 ms (4.5) | 5.7 ms (10.1) |
| 1,000 | 6.3 ms (45.5) | 10.5 ms (47.1) | 21.8 ms (61.6) |
| 4,000 | 29.9 ms (168.6) | 43.2 ms (74.3) | 76.6 ms (183.5) |

Median time to compute a tick, with the 95th percentile in brackets, over 60 ticks. These are the slower of two runs of [cost.rs](../crates/hosted/examples/cost.rs) on an Apple M2 that was heavily loaded with other builds, so expect better on a quiet machine. Saving comes on top. Its median was 1 to 15 ms with 1,000 entities.

Waiting actions cost time in every tick too. With 1,000 entities and 2,048 actions waiting, the most that a full server's pilots can have, a quiet tick took 7.5 ms and the tick in which all of them were due took 9 ms.

A tick in which 40 pilots broke a plugin at once took 112 ms with 1,000 entities and 470 ms with 4,000. At worst a tick can take about a third longer than that.

At the default 20 ticks per second a tick has 50 ms. Use `--hz` to choose fewer for a large world. Use the flight world or [your own model](extension.md) if you need thousands of moving entities at 60 ticks per second.

If steps take longer than a tick, the world runs slowly and still computes every tick. If a pause of the computer or the database puts the server 500 ms behind, it tells every pilot and resumes from there. It stops with `writer paused` if that happens twice within a second or takes 2 seconds or more. The committed world is safe, so have your service manager start it again. A debug build on a busy computer can reach this, so use `--release`.

Older outcomes are dropped from the live state, except the last one for each entity and those that waiting actions follow from. The journal keeps them all.

## Check it

```sh
cargo test --locked -p gravity-hosted
apps/host/disposable.sh cargo test --locked --release -p gravity-hosted --test online -- --ignored
```

The first command runs a plugin that fails in every way listed above. The second plays the shipped world with two pilots over a socket, through a stop, a crash and a replay.
