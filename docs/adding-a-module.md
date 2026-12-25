# Add a Bevy plugin

Use [gravity-composition](../crates/composition/src/lib.rs) to add a low-stock indicator to the [working pump example](../crates/composition/tests/plugins.rs). The pump owns the inventory. The plugin reports whether a visible balance is below 50 units without reading the private lot number. No renderer, new dependency or runtime edit is needed.

## Try it in a local checkout

From the repository root, copy the example into a new integration test. The copy includes the imports, pump plugin, two linked reservoirs and their tests.

```sh
cp -n crates/composition/tests/plugins.rs crates/composition/tests/gauge.rs
```

Append this Rust block to the new `gauge.rs` file.

```rust
#[derive(Serialize, Deserialize, JsonSchema, Debug, PartialEq)]
struct LowStock(bool);

impl Contract for LowStock {
    const OWNER: &'static str = "bench.gauge";
    const NAME: &'static str = "gauge.low_stock";
}

impl Observation for LowStock {
    fn read(w: &World, observer: Id, subject: Id) -> Result<Option<Self>, String> {
        Ok(Balance::read(w, observer, subject)?.map(|b| Self(b.units < 50)))
    }
}

struct Gauge;
impl Plugin for Gauge {
    fn build(&self, app: &mut App) {
        app.declare(Module {
            name: LowStock::OWNER,
            version: 1,
            requires: &[("bench.pump", 2)],
            writes: &[],
            fields: &[],
        }).observation::<LowStock>();
    }
}

#[test]
fn gauge_respects_visibility() -> Result<(), String> {
    let profile = Composition::new(|app| { app.add_plugins((Pump, Gauge)); })?;
    let mut sim = profile.start(Id(5), E, rows(60, 90))?;
    assert_eq!(sim.observe::<LowStock>(Id(1), Id(1))?, Some(LowStock(false)));
    sim.submit(E + 1, Id(1), Transfer { qty: 15 })?;
    sim.advance(E + 1, 2)?;
    let saved = profile.restore(sim.cut()?)?;
    assert_eq!(saved.observe::<LowStock>(Id(1), Id(1))?, Some(LowStock(true)));
    assert_eq!(saved.observe::<LowStock>(Id(2), Id(1))?, None);
    Ok(())
}
```

```sh
cargo test --locked --release -j 1 -p gravity-composition --test gauge gauge_respects_visibility -- --exact
```

Expect **one passing test**. Reservoir 1 goes from 60 to 45 units. The budget of two covers the [debit and credit](../crates/composition/tests/plugins.rs#L65-L94) at the same microsecond. After restore, the owner sees the warning. A second observer still gets `None` because the gauge reuses [the pump's access check](../crates/composition/tests/plugins.rs#L95-L113).

## Adapt it

- Give each plugin a stable name, exact dependency versions and only the writes it owns. Register its types in [`Plugin::build`](../crates/composition/tests/plugins.rs#L114-L140). Keep the factory deterministic across restore and fork.
- Pick the [contract](../crates/composition/src/registry.rs#L18-L41) for each type. Use `Stored` for saved components, `Operation` for scheduled changes and `Observation` for permitted reads. Validate links by [stable ID](../crates/composition/tests/plugins.rs#L38-L48).
- Add systems with [`app.systems(MODULE, ...)` and explicit phase ordering](../crates/composition/tests/upgrade_matrix.rs#L154-L195). They run on `Advance`. When saved data changes, follow the [upgrade guide](plugin-upgrades.md).
- For state that changes as time passes, add a system that uses `Timeline::delta`. The generator guide has a [worked example](new-module.md#change-state-as-time-passes).
- An operation does not know who sent it. If only some may give the order, carry the sender's ID in its data, check it in `apply`, and have the host set that ID itself from the signed-in session. Never accept it from a client. The [plugin server](hosted-worlds.md#orders) does this for a field named `sender`.
- An operation that queues another with `Outcome::then` makes the saved world larger until that one runs, and slows every step of the plugin server. Set a limit in `apply`, such as one delivery for each stock, and return an `Outcome` when it is reached. The plugin server also limits how many actions [each pilot can leave waiting](hosted-worlds.md#delayed-actions). It refuses an order over that limit with `TOO_MANY_WAITING`.

## When a system is refused

`Composition::new` compares what each system can write with the `writes` of its module. It refuses a mismatch before a world exists, and names the module, the system and the data:

```text
bench.alarm: system plant::drain can write tank.level, which only bench.tank may write
```

A system that asks for `&mut Tank` counts as a writer, even if it never changes the value.

| The message ends with | What to do |
| --- | --- |
| `which only bench.tank may write` | Read the component, and send its owner an [operation](../crates/composition/tests/plugins.rs#L65-L94) to change it |
| `which no module lists in writes, its owner is bench.tank` | Add the component's contract name, such as `tank.level`, to the `writes` of the owner that the message names |
| `but no module added it, use app.systems(MODULE, ...)` | Replace `app.add_systems(Advance, ...)` with `app.systems(MODULE, ...)` |
| `which is not a registered component` | Register it with `stored`, or with `transient` if it can be rebuilt |
| `which is not saved, use a stored component or app.cache` | Keep the state in a stored component. Use `cache` only for a resource that every restore and fork can rebuild |
| `can write every component, name the ones it needs in its query` | Replace `EntityMut` with a query for the components it uses |
| `would run outside the schedule, use app.systems(MODULE, ...)` | Bevy observers are refused, because nothing orders or replays them. Make it a system |

Some code can't be checked, because its writes are not known before it runs: operations, systems that take `&mut World` or `DeferredWorld`, and writes queued with `Commands`. They still compose, and `describe().unchecked` lists each one with its module. Review that list when you add a plugin. Two things are not listed: component hooks, and a system's own `Local` values, which are not saved.

## Give the same result after a restore

A world that is saved and restored must go on exactly like one that kept running. The engine does its part: when an order or a system adds or removes an entity or a component, the world continues from its own image at the end of that instant. So queries visit entities in the same order either way. With 1,000 entities that took about 2 ms for each such instant, and 0.2 ms for others.

Bevy also remembers things that no save contains. Don't let results depend on them:

- `Local` values, which start again after a restore.
- The filters `Changed` and `Added`, and `RemovedComponents`. After a restore, everything counts as added and changed. Use them only to skip work that would give the same result again.
- Components declared with `transient` and resources declared with `cache`. They are gone after a restore. Adding a transient component also makes the world continue from its image, so a system that adds them back in every instant makes every instant slow.
- `Entity` handles kept from an earlier instant. Keep the stable `Id`.

To test your plugin, save it at every step, restore it, and compare it with one that kept running, as [order.rs](../crates/composition/tests/order.rs) does.
