# Flight commands at exact instants

[The command edge tests](../crates/flight/tests/command_edges.rs) fly finite burns through the public `Vehicle` API while valves close, tanks leak, plans are cancelled late and the craft changes. They compare every flight with a separate reference.

```sh
cargo test --locked --release -j 1 -p gravity-flight --test command_edges -- --nocapture --test-threads=1
```

## Guarantees

These held for every split of simulation time that was tested, with a binary save and restore at every cut.

| Item | Guarantee |
| --- | --- |
| Ignition, end, interruption, skip and cancellation | same microsecond, order and reason |
| Fuel left, fuel spent and fuel per burn | same whole milligrams |
| Carried fraction of a milligram | same, checked through `mass_kg` to the last bit |
| Configuration and trajectory revisions | same count |
| Cargo | same whole milligrams |
| Coast | bit-exact |
| Motion after a burn | within 1e-7 m and 1e-9 m/s of the reference |

A save and restore at an instant where the vehicle already stops, such as a 16,667 µs substep edge, gives the same bytes at the end of the flight. A cut anywhere else during a burn can change motion, within the tolerance above.

## Order at one instant

1. Propellant is used up to the instant.
2. A burn that ends there is `FINISHED`, even if the tank empties at the same time.
3. A burn whose tank is empty is `INTERRUPTED` with `DEPLETED`.
4. The host applies its commands. A closed valve, an emptied tank or a cancellation interrupts the burn here.
5. A burn that starts there ignites or is skipped.

This order needs the host to call `arrive`, apply its commands, then call `start_due`. One command does not fit there: `post_cargo` is refused while a burn is due to start at that instant. Send it after `start_due`. `validate` also fails between the two calls in that case. `advance` does steps 1 to 3 and 5 together, so a command applied after `advance` meets a burn that has already ignited.

With two back-to-back burns, a cancellation has these outcomes:

| Cancelled | First burn | Second burn |
| --- | --- | --- |
| 1 µs before the first ends | `INTERRUPTED` | `CANCELLED` |
| as the first ends | `FINISHED` | `CANCELLED` |
| 1 µs after | `FINISHED` | `INTERRUPTED`, 2 mg used |

A valve closed at the same three instants gives the same results, with `FEED_LOST` as the reason and `SKIPPED` in place of `CANCELLED`.

## Propellant

- Flow is counted in units of 1e-12 mg. Whole milligrams leave the tank and the rest is carried.
- The carried fraction passes from one burn to the next. Two equal burns can therefore report amounts that differ by 1 mg. Their sum is exact.
- The tank empties on the first microsecond at which nothing is left.
- The reserve is checked at ignition only, against the exact amount left. A leak after ignition can use the reserve.
- Reopening a valve does not restart a burn.

## Refused commands

One test sends 25 bad commands during a burn, on a substep edge with a fraction carried. They cover plans, manual thrust, cancellation, time, fuel, cargo, dry mass, frame and motion. After each one the serialized vehicle and the records are unchanged. The flight then ends with the same bytes as one that was left alone.

## Full change counters

`revision` and `config` cannot pass `u64::MAX`. A command that would need to raise a full counter returns an error, and the serialized vehicle and the records stay as they were:

| Full counter | Refused |
| --- | --- |
| `revision` | `cancel` during a burn |
| `revision` | `arrive`, `arrive_solved` or `advance`, if a burn or manual thrust would end on the way |
| `revision` | `start_due`, or `advance`, if a burn would ignite |
| `revision` | `post_fuel`, `set_motion`, `post_cargo`, `reframe_coast` and any change of manual thrust |
| either | `set_feed` when it moves the valve, and `shed_dry` |

A refused `advance` is undone as a whole, including boundaries it had already passed. A command that raises no full counter still works, such as coasting, arming a plan or cancelling one that has not started.

The craft stays valid but cannot get past that point, so the host has to replace it. No normal flight makes that many changes. A restored save could carry such a counter, because `validate` accepts it.

[The counter limit tests](../crates/flight/tests/counter_limits.rs) try 17 commands on 8 kinds of craft with room for 0 to 3 more changes in one counter, or none in both. A command that fits must give the same result as it does far from the limit.

The undo covers errors within 1,024 changes of a limit. Elsewhere, an `advance` that fails for another reason, such as the work budget, keeps the boundaries it passed.

## Method

The reference counts propellant in integers of 1e-18 kg and gets motion from the rocket equation. It uses none of the vehicle, tank network or integrator code.

- 160 fixed seeds give 3 to 5 burns and up to 5 faults each. Half of the general faults fall on, or 1 µs beside, the start or end of a burn. About a third of the seeds also try to add a leak that leaves less than a burn needs.
- Each seed flies whole, with 60 scattered groups of cuts, with cuts at and 1 µs beside every event, and with a restore at every stop the vehicle makes.
- Flights start at 9,007,199,254,740,993 µs, which is above 2^53. Each is repeated from −5 µs with the same result.
- Smaller tests use hand-calculated instants and amounts.

The largest motion error measured on an Apple M2 with rustc 1.90.0 was 3.7e-8 m and 2.0e-12 m/s.

## Not covered

- Motion in strong gravity during a burn. The reference has almost none, so that its solution is exact. Coast is checked in strong gravity, but only between partitions.
- `arrive_solved` with a valid solution, and motion supplied by another integrator.
- Commands that arrive with a time in the past. The host decides what to do with those.
- More than one tank or engine.
