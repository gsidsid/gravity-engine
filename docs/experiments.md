# Build a ship and replay a burn

## Inspect a design

The [shipyard](../examples/workshop/shipyard.json) describes hardware and initial conditions. The [variant](../examples/workshop/variant.json) replaces selected fields. Inspect the compiled mass, resource connections and diagnostics before changing the flight plan.

```sh
./gravity workshop schema
./gravity workshop inspect examples/workshop/shipyard.json
./gravity workshop revise examples/workshop/shipyard.json examples/workshop/variant.json
```

## Save a flight in progress

The [voyage](../examples/experiment/voyage.json) schedules a burn, disconnects the pilot and resumes the session. It expects ignition at 500,123 µs and shutdown at 1,400,123 µs. Save during the burn, then compare the resumed flight against uninterrupted execution.

```sh
./gravity snapshot --profile orbital examples/experiment/voyage.json --cut 1000000 --output .local/voyage
./gravity restore --profile orbital .local/voyage/cut.json
./gravity replay-diff --profile orbital examples/experiment/voyage.json --cut 1000000
```

Use decimal strings for exact microsecond offsets in JSON. Use `--blueprint` to select another compatible design. A snapshot includes private state and is tied to the executable that wrote it. Share the authored inputs and the reproduction command.

## Compare plans and repeat a failure

Run `./gravity sweep --profile orbital --output .local/sweep` with the [matrix fixture](../examples/experiment/matrix.json). The report compares up to 128 variations with the base flight and identifies the first tick that changes. The seed identifies a run. Orbital flight itself uses no randomness.

Each failure keeps its `input`. Copy it to `.local/sweep/failed.json` and run `./gravity run-scenario --profile orbital .local/sweep/failed.json`. The same build reproduces the `proof`. An `invalid` variation never ran and retains its original input.

To compare two flights, or a saved flight against a newer build, name both files:

```sh
./gravity replay-diff --profile orbital first.json --against second.json
```

Each file is a case, a report with one result, or one result from a report. You can also pass one file with `{"left": …, "right": …}`. Two cases are compared at every tick. Reordering commands in one tick changes the input even when it preserves the flight. Reports only share observations at ticks both sides sampled. Differences may have begun earlier than the first unequal sample. A match at `last_equal_sample` proves agreement at that observation alone. A difference returns `divergent` and exits with code 1. A damaged report returns `invalid`.
