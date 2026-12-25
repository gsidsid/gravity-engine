# Fly a world one request at a time

A session keeps one private orbital world open while you look, decide, act and move time forward. You can save a moment, return to it, or copy the world and try two ideas side by side. Nothing leaves your machine: the program reads requests from stdin, writes replies to stdout, and has no network, database or live world. Time only passes when you ask for it.

Use [run-scenario](experiments.md) instead when the whole flight is already written down.

## Complete a flight

Run this from the repository root with `python3`. The client uses only the standard library. It first asks Cargo to build the program, which can take minutes the first time or while other builds are running, and says so on stderr. To skip that, pass a program you already built: `Session(scenario, binary="target/release/gravity-session")`.

```python
from tools.session import Session

with Session("examples/session/free-flight.json") as world:
    # Take the controls. A command runs at the next tick unless it names one.
    world.act({"id": "pilot", "action": {"kind": "claim"}})
    seen = world.step(ticks=1)
    print(seen["receipts"][0]["code"])

    # Burn along the current velocity for 0.9 s, starting one second from now.
    ship = seen["observation"]
    speed = sum(v * v for v in ship["velocity_m_s"]) ** 0.5
    prograde = [v / speed for v in ship["velocity_m_s"]]
    start = int(ship["offset_us"]) + 1_000_000
    burn = {
        "id": "push",
        "offset_us": str(start),
        "duration_us": "900000",
        "reserve_mg": 0,
        "power": {"axis": prograde, "throttle_ppm": 800_000},
    }
    arm = {"kind": "arm", "plan": "raise", "legs": [burn]}
    world.act({"id": "arm", "grant": "pilot", "action": arm})
    print(world.step(ticks=1)["receipts"][0]["code"])

    # Try stopping early on a copy, then finish the burn on the original.
    world.step(event="IGNITED")
    world.fork("early")
    stop = {"id": "stop", "grant": "pilot"}
    world.act({**stop, "action": {"kind": "cancel", "plan": "raise"}}, branch="early")
    done = world.step(event="FINISHED")
    world.step(to_tick=done["tick"], branch="early")
    print("used", done["observation"]["spent_mg"], "mg")

    result = world.compare("main", "early")
    print("first difference at tick", result["first_difference"]["tick"])
    print("apart by", round(result["apart"]["velocity_m_s"], 2), "m/s")

    # Keep the flight as a scenario that run-scenario can repeat.
    scenario = world.save("done")["scenario"]
    print(len(scenario["commands"]), "commands,", scenario["stop_tick"], "ticks")
```

It prints

```text
CLAIMED
SCHEDULED
used 1620000 mg
first difference at tick 62
apart by 2.99 m/s
2 commands, 115 ticks
```

## Speak the protocol directly

Any language can use the program. `python3 tools/session.py examples/session/free-flight.json` builds it and connects it to your terminal or pipe. To build and run it yourself:

```sh
cargo build --locked --release -j 2 -p gravity-experiment --features orbital --bin gravity-session
target/release/gravity-session examples/workshop/shipyard.json examples/session/free-flight.json < examples/session/voyage.jsonl
```

The arguments are a [ship design](../examples/workshop/shipyard.json), a [scenario](../examples/session/free-flight.json) and an optional rules name. The [example requests](../examples/session/voyage.jsonl) fly a burn, fork it and compare the results. Each line is one JSON object, and gets one line back in the same order:

```json
{"v":1,"id":7,"op":"step","ticks":60}
{"v":1,"id":7,"ok":true,"result":{"branch":"main","tick":60}}
{"v":1,"id":8,"ok":false,"error":{"code":"out_of_range","message":"this branch can step to ticks 60 to 3600"}}
```

Results are shortened here. `v` is the protocol version. `id` is optional, a nonnegative integer or a string of at most 64 bytes, and comes back unchanged. Blank lines are ignored. The session ends at `close` or when its input ends, with exit status 0. If it cannot start, it writes the reason to stderr and exits with status 2.

| Operation | Fields | What it does |
| --- | --- | --- |
| `describe` | | Lists operations with their JSON Schemas, the command schema, limits, use so far, branches and saves. |
| `observe` | `branch` | Reads the ship and its contacts now. |
| `act` | `commands`, `discard_pending`, `branch` | Queues commands for later ticks. All of them are accepted or none are. `discard_pending` first drops queued commands that have not flown. |
| `step` | `ticks`, `to_tick`, `to_us` or `event`, plus `samples`, `branch` | Moves time forward. `event` stops at the first tick with that event, or at any event or receipt for `"any"`. Add a tick or instant to limit the search. |
| `save` | `name`, `branch` | Keeps this moment in memory, queued commands included. Also returns a `scenario` that reaches it from the start, without the commands still queued. |
| `restore` | `save`, `branch` | Returns a branch to a save. A new branch name starts another branch there. |
| `fork` | `name`, `branch` | Copies a branch, with its queued commands, to a new name. |
| `compare` | `left`, `right` | Finds the first tick where two branches were given different commands, and reads both. |
| `close` | `branch`, `save` | Drops a branch or a save. With no fields, ends the session. |

`branch` defaults to `main`, the branch the session starts with. If a field is repeated in a request, the last one counts.

## Read the ship

Every reading has these parts:

- `observation` is what the observer named by the scenario may see: its own ship and the contacts its sensors detect. Positions are in metres and velocities in metres per second, in the ship's `frame`. Masses ending in `_mg` are milligrams.
- `control` has your ship's `epoch` and `config`, and your `lease` once you have claimed it.
- `pending` counts queued commands.
- `proof` holds hashes of the whole world, for checking that two runs are the same.

A `step` also returns `from_tick`, the `samples`, `events` and `receipts` since then, and `stop`, which says why it stopped: `target`, `event`, or `limit` when no such event came.

The clock runs at 60 ticks per second. Exact times are decimal strings of microseconds. `offset_us` counts from the start of the flight and `at_us` from the world's own epoch. `to_us` must fall exactly on a tick, and the error for one that does not names the ticks on either side. Events carry their exact time, which can be between ticks.

## Wait for an event

**A search that finds nothing still moves the branch.** If the event never comes, or its name is misspelt, the branch flies to the limit you gave. With no limit it flies as far as one step may, often to the end of the scenario, where nothing more can be done. Give a limit, such as `"event":"FINISHED","ticks":600`, or `save` first, and check that `stop` is `event`.

| Event | When |
| --- | --- |
| `CLAIMED`, `RELEASED` | You took the controls, or lost them by `release`, `leave` or `resume`. |
| `SCHEDULED` | A plan was armed. |
| `IGNITED`, `FINISHED` | A burn started, or ran its full time. |
| `INTERRUPTED` | A burn stopped early. Its `record.reason` says why: `DEPLETED`, `RESERVE`, `FEED_LOST`, or the reason it was cancelled. |
| `CANCELLED`, `SKIPPED` | A burn was removed before it started, or could not start. |
| `FEED_OPEN`, `FEED_CLOSED` | The fuel valve moved. |
| `MANUAL_MODE`, `WATCHDOG` | A takeover, or manual thrust that lapsed. |
| `FUEL_SENT`, `FUEL_RECEIVED` | You gave fuel, or were given some. The giver sees only `FUEL_SENT`. It comes in the same step as the receipt, so do not search for it afterwards. |
| `RESUMED` | The world resumed after a pause. |
| `OVERHEAT`, `POWER_LOST`, `IMPACT` | Your ship's hardware failed for this reason. |
| `SURFACE_IMPACT` | Your ship reached the planet. It is lost and stays where it hit. |

## Give commands

Commands use the scenario format. `tick` defaults to the next tick and `actor` to the observer. Every action except `sample`, `leave` and `resume` needs an `id` that is new on that branch, with 1 to 64 letters, digits, `.`, `_` or `-`.

| Action | Notes |
| --- | --- |
| `claim`, `release` | Take or give up control. Pass the claim's `id` as `grant` in later orders. |
| `arm` | Schedule a `plan` of burns. Each leg has an `id`, `offset_us`, `duration_us`, `reserve_mg` of fuel to leave, and `power` with a unit `axis` and `throttle_ppm` up to 1,000,000. Start at least 0.25 s after the tick that runs the command. |
| `cancel` | Stop a `plan`, burning or not. |
| `valve` | Open or close the fuel feed with `open`. |
| `sample` | Thrust by hand. Use `generation` from `control.lease` and a `sequence` that rises each time. Send `"power": null` first, then thrust, and repeat within 0.5 s to keep it on. If it lapses, a `WATCHDOG` event shuts the engine off and `generation` goes up. Samples get no receipt, and one with the wrong numbers is ignored, so check `burning`. |
| `takeover` | Drop the plan and allow manual control. |
| `donate` | Pass `amount_mg` of fuel `to` another ship. See [below](#pass-fuel-to-another-ship). |
| `leave`, `resume` | Disconnect the session, or resume a paused world. `resume` needs `"actor": 0` and a tick to itself. |

`act` only checks the form of a command. Whether it worked is in its receipt after the tick that runs it. Success is a code such as `CLAIMED`, `SCHEDULED`, `CANCELLED` or, for `donate`, `TRANSFERRED`. These codes mean it had no effect:

| Receipt | What to do |
| --- | --- |
| `LEASE_REQUIRED` | Claim first, and pass that claim's `id` as `grant`. |
| `OCCUPIED` | Someone holds the controls. |
| `STALE_CONFIG`, `STALE_OWNER` | The ship changed after the command was queued. Queue it again. |
| `TOO_LATE` | Start the burn later. |
| `INTERVAL_CONFLICT`, `PLAN_EXISTS`, `QUEUE_FULL` | It clashes with a plan already armed. Cancel that one or choose another time or name. |
| `TOO_FREQUENT` | Two burns of this ship would start less than 250 ms apart, counting plans already armed. Spread them out. |
| `INVALID_PLAN`, `INVALID_BURN` | Check the axis length, throttle, duration and reserve. |
| `MANUAL_ACTIVE` | Send a sample with `"power": null` first. |
| `NOT_PENDING` | There is no such plan to cancel. |
| `UNAVAILABLE` | The other ship is out of reach or does not accept you. |
| `STALE_RECIPIENT` | `recipient_epoch` is wrong. |
| `STOCK_LIMIT` | The amount is zero, more than you have, or more than the other tank can hold. |
| `REPAIR_REQUIRED` | The hardware has failed, so the valve cannot open. |

For your own ship, `act` fills in the current `epoch` and `config`. If an earlier queued command will change the configuration, such as closing the valve, step past it before queueing the next order.

### Pass fuel to another ship

```json
{"id":"give","grant":"pilot","action":{"kind":"donate","to":"9007199254741003","recipient_epoch":1,"amount_mg":5000000}}
```

`to` is the other ship's `entity` in the ship design. Observations name ships only by a private `handle`, which does not work here. `recipient_epoch` is that ship's ownership epoch, which is always 1 in this profile. The transfer needs all of these:

- You have claimed your own ship.
- The ships are within 20 m and 10 m/s of each other. Check `relative_m` and `relative_m_s` in `contacts`.
- The other ship's `service_peers` in the design lists your actor number.
- The scenario is not `isolated`.

The example cannot do this as it stands. It observes actor 1, and actor 2's ship lists no service peers. Actor 2 may give to actor 1, but starts 55 m away. To try it, copy the design, set the second ship's `offset_m` to `[0,15,0]`, and set the scenario's `observer` to 2. In Python, pass your copy as `Session(scenario, blueprint="my-design.json")`.

## Errors and limits

A refused request changes nothing, and the session stays open.

| Code | Meaning |
| --- | --- |
| `malformed` | Not one JSON object with a string `op`, or a bad `id`. |
| `too_large` | The line is over 1 MiB. |
| `unsupported_version` | `v` is missing or is not 1. |
| `unknown_op` | No such operation. |
| `invalid` | A field is missing, unknown or has a bad value. |
| `not_found`, `exists` | A branch or save name is missing or already taken. |
| `out_of_range` | A tick is in the past or beyond the scenario's `stop_tick`. |
| `over_budget` | A limit below was reached. |
| `refused` | The engine could not fly the step. Drop the queued commands with `discard_pending`. |
| `internal` | A fault in the program. Please report it. |

A session holds 16 branches and 32 saves, up to 64 MiB of saves, and flies 5,000,000 ticks in all. An `event` search counts twice, because it looks ahead on a copy before flying. A step stopped by a budget changes nothing, but the ticks it flew first still count. Each branch holds 10,000 commands or 1 MiB of them, with 256 in one tick. The scenario's `budget` sets the most ticks and milliseconds for one `step`, and its `stop_tick` is the furthest a branch can go. `describe` reports all of these.

## Repeat a flight

A session steps the same code as `run-scenario`, so the same commands give the same readings and state hashes however you divide the steps. The `history` hash also covers the rules name, which defaults to the hash of each program. To compare it with a `run-scenario` report, start the session with that report's `signature.rules`.

If you start from a scenario that already has commands, they are queued on `main`. Saves last as long as the session. To keep a flight, store the scenario from `save` and run it with `./gravity run-scenario --profile orbital FILE`, or open a session with it and step to its last tick. Raise its `stop_tick` first if you want to fly on. Use [snapshot](experiments.md) for a saved world on disk.

## Check it

```sh
cargo test --locked --release -j 2 -p gravity-experiment --features orbital --test session
python3 -m unittest tools.test_session
```
