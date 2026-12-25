# Physics errors and their known limits

One command shows the errors in the recorded physics comparisons it indexes, how many samples each had and which limit applies. It also lists the errors in those reports that it leaves out, with the reason. It reads files that already exist. It does not build or simulate anything.

```sh
python3 tools/validation_index/index.py
python3 tools/validation_index/index.py --group thermal --json
python3 tools/validation_index/index.py --require-known
python3 -m unittest tools.validation_index.test_index
```

A result describes a recorded report. It does not show that current source still gives the same answer. To check that, use the [verification plan](verification.md) and the scripts listed under Refreshing a report.

## Reading the output

| Status | Meaning | Exit code |
| --- | --- | --- |
| WITHIN | Compared with outside truth, and the largest error is inside a stated limit | 0 |
| EXCEEDS | The largest error is outside a stated limit | 1 |
| NO-LIMIT | Compared with outside truth, but nobody has stated a limit | 0, or 1 with `--require-known` |
| NO-COMPARISON | No outside truth, or no recorded figure. A known limit is still shown | 0, or 1 with `--require-known` |
| UNREADABLE | The report or its limit is missing, malformed or incomplete | 1 |
| UNLISTED | A JSON report holds an error that is neither shown nor listed as left out | 1 |

An unusable index exits with 2. Anything the files do not state prints as `unknown`.

Each entry names its kind of truth:

- **Independent**: a separate program solved the same problem.
- **Analytic**: the answer is known in closed form.
- **Internal**: the engine compared with itself, such as its own conservation check or a second build of the same code. This never counts as WITHIN, because a model can agree with itself and still be wrong. It still fails when it exceeds a stated limit.

*Samples* counts the runs or cases in the report. Several step rates of one case are several runs, not several independent cases, and the label says so.

## What the recorded evidence covers

Read on 25 December 2026 from reports made on one Apple silicon Mac: 56 figures WITHIN, 2 NO-LIMIT, 11 NO-COMPARISON. The table shows the figure closest to its limit in each entry. Run the command for the rest.

| Area | Entry | Truth | Samples | Closest figure | Limit |
| --- | --- | --- | --- | --- | --- |
| Trajectory | One-hour coasts | Independent | 24 seeded starts | velocity 2.3e-10 m/s | 1e-6 m/s |
| Trajectory | Two finite burns at the live step rate | Independent | 2 payload masses | velocity 4.9e-10 m/s | 1e-6 m/s |
| Trajectory | Two-burn adapter at 60, 120 and 240 Hz | Independent | 6 runs of two payload masses | position 1e-07 m | 0.1 m |
| Trajectory | Controlled flight replay | Independent | 1 recording | body rate 2.5e-07 rad/s | 1e-5 rad/s |
| Trajectory | Atmospheric entry path | Independent | 9 runs of three coating cases | position 0.00013 m | 0.1 m |
| Handoff | Moon flybys across frame changes | Independent | 24 flybys | end velocity 2e-10 m/s | 1e-6 m/s |
| Handoff | One frame change and back | Analytic | unknown | position 0.00036 m | 0.001 m |
| Handoff | Repeated separation and docking | Analytic | 80 cycles of one case | spin 8.1e-13 rad/s | 1e-6 rad/s |
| Handoff | Motion through a thermal breakup | Analytic | 5 runs of one case | position 8.8e-05 m | 0.001 m |
| Handoff | Powered release and redocking | Analytic | 5 runs of one case | position 4.6e-06 m | 0.0001 m |
| Handoff | 32 groups separating and rejoining at once | Analytic | 32 groups in one run | position 0.0016 m | 0.005 m |
| Thermal | Atmospheric entry heating | Independent | 9 runs of three coating cases | threshold time 1 µs | 5 µs |
| Thermal | Core heating through a thermal failure | Analytic | 5 runs of one case | core temperature 0 K | 1e-8 K |
| Thermal | Reaction wheel waste heat | Independent | 1 recording | stored heat 2.6e-05 J | 0.01 J |
| Impulse | Spinning separation by a piston | Independent | 5 runs of one case | spin after 0.0038 rad/s | 0.01 rad/s |
| Impulse | Joint overload under spin-up | Analytic | 5 runs of one case | onset time 0 µs | exact, rounded up to 1 µs |
| Impulse | Flat impact, default solver setting | Analytic | 1 impact | sideways impulse 4.7e-06 N s | 1e-5 N s |
| Impulse | Flat impact, 32 solver iterations | Analytic | 1 impact | sideways impulse 9.5e-11 N s | 1e-8 N s |
| Impulse | Flat impact, all solver settings | Analytic | 12 settings of one impact | contact time 1 µs | 1.000001 µs |

One more figure compares the engine with itself. A ten-minute forecast with two burns came out the same in the browser and in a native program, in 61 readings and three runs. The specification allows 1 m and 0.01 m/s. Both run the same code, so this shows that the browser build keeps the result. It does not show that the physics is right, and it covers one flight in Chrome on one Mac.

Each comparison is narrow. The entry figures cover planar flight without thrust, lift or spin, with one thermal cell. The piston, latch, overload, breakup and impact figures each come from one authored case. The two-burn errors do not shrink from 60 to 240 Hz because they are already at the rounding floor. The report includes a run at 1 Hz, about 80 times worse, to show that the rate reaches the solver.

## What is not covered

- **Few impact solver iterations.** With 1 or 2 internal iterations, the flat impact misses the normal impulse by 3.1 N s and adds 1.9 N s sideways. The default of 16 is within its limit, and so is 32. No limit is stated for the other settings.
- **No limit and no comparison.** Repeated promotion into contact, entry with lift, spin or several thermal cells, landing on terrain with friction, and the berthing latch reaction.
- **Internal checks only.** The heat ledger of the launch, landing and entry scenarios, the momentum balance of an intercept, and the ten-minute forecast in the browser.

"No recorded comparison" means that no report in the index has the figure. Tests for some of these behaviors exist, but passing tests do not record a measured error.

### Figures left out of indexed reports

The command prints these under LEFT OUT.

- **The engine's own residuals** of energy, heat, mass, momentum and spin in the mechanisms, entry and scenario reports, and its bookkeeping errors while joining and splitting. They have no outside truth. One heat ledger and one intercept are shown as examples.
- **Impact heat, electricity and heat supplied, and the time of the thermal breakup.** The script checks these, but the report holds an amount and not an error.
- **Pointing and allocation errors of the flight controller.** They measure distance from a command.
- **The energy balance of the SciPy flight reference.** It checks the reference, not the engine.
- **The short flight and the clock estimates of the browser client check.** The script holds the short flight to tighter limits than the ten-minute one. The clock figures measure time on a network.
- **The other rows of the frame tables.** Only the edge of the published range is shown.

In JSON reports, any value whose path contains "error" or "residual" must be shown or listed, or the command fails with UNLISTED. The same applies to the paths under `watch`. Text reports have no such check.

### Reports that are not indexed

- [convoy.json](../evidence/cosmos/convoy.json) records the final gap against the commanded gap (0.00029 m) and a forecast against the engine's own flight. Neither is an outside comparison.
- [travel.json](../evidence/cosmos/travel.json) records arrival distances of the engine's own legs. It names no outside reference.
- [physics/independent.txt](../evidence/physics/independent.txt) covers the supplied JavaScript reference, not the engine.

Two newer comparisons are not in the index because they were still under review when it was written: [travel under different step partitions](travel-cadence.md) and [forecasts after losing sight of a target](forecast-horizons.md).

## Limits and build identity

The tool reads each limit from the script or specification that states it, so a limit is never copied into the index. The whole number must be readable. `1E-8` is read as written. A name, `1_0e-9`, or a number that is part of a larger expression such as `1e-3 * 1e-5` makes the figure UNREADABLE, as does text that moved or a file that states two different values.

The tool reads the number and not the logic around it. It would not notice a check that scales the error before comparing it, or one that never runs.

The mechanisms report, the launch, landing and entry scenarios and the browser forecast record which build they tested. The others show `tested build unknown`, so nothing ties them to a source revision. The SHA-256 beside each path identifies the report that was read. The frame change figures come from a written table that does not state its sample size.

## Refreshing a report

These scripts need a built release or debug executable, SciPy and NumPy. Save a new report only after its script passes.

| Report | Produced by |
| --- | --- |
| [evidence/physics/rust-scipy.log](../evidence/physics/rust-scipy.log) | [crates/dynamics/check_scipy.py](../crates/dynamics/check_scipy.py) |
| [evidence/physics/native-browser.json](../evidence/physics/native-browser.json) | [tools/sdk.sh](../tools/sdk.sh), which needs Chrome and PostgreSQL. Keep the last line of its output |
| [evidence/cosmos/independent.txt](../evidence/cosmos/independent.txt) | [crates/cosmos/check_flyby.py](../crates/cosmos/check_flyby.py) |
| [evidence/avionics/independent.json](../evidence/avionics/independent.json) | [examples/avionics/verify.py](../examples/avionics/verify.py) |
| [evidence/surface/independent.json](../evidence/surface/independent.json) | [examples/surface/verify.py](../examples/surface/verify.py) |
| [evidence/surface/cases.json](../evidence/surface/cases.json) | [examples/surface/cases.py](../examples/surface/cases.py) |
| [evidence/mechanisms/independent.json](../evidence/mechanisms/independent.json) | [examples/mechanisms/verify.py](../examples/mechanisms/verify.py) |
| [evidence/cosmos/interception.json](../evidence/cosmos/interception.json) | the interception profile, see [the cosmos guide](cosmos.md) |
| [docs/frame-precision.md](frame-precision.md) | [precision_envelopes.rs](../crates/spatial/tests/precision_envelopes.rs) |

## Adding a comparison

Add an entry to [sources.json](../tools/validation_index/sources.json).

- `report` is the file with the figures. `select` picks them with a JSON `path`, where `*` visits every child, or a text `pattern` with one `{number}` followed by its unit. Set `at_least` to the number of values a complete report has, so a truncated one fails.
- `limit` names the file that states the limit and a `pattern` with one `{number}`. Use `equality` instead when the check requires an exact match. Set `inclusive` when the check uses `<=`. Use `null` if there is none.
- `samples` names where the report states or holds its sample count. Give only `of` if it does not.
- `left_out` gives the figures of an indexed report that you do not show, with a `reason`. Its `paths` may use `**` for any depth. A path that matches nothing fails.
- `watch` adds paths whose names do not say that they hold an error.
- `comparison` is `independent`, `analytic` or `internal`.

Move a profile out of `gaps` only when a report with measured errors exists.
