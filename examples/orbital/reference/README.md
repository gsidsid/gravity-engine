# Gravity Engine | Reference clock lab 0.1

This is an executable companion to the engine specification. The point of the lab is to make a few disputed design choices falsifiable before building a networked game.

## Run locally

Use a recent Node.js release with its built-in test runner. The recorded run used Node.js 24.24.0. No package installation or network connection is required for the main suite. Run these commands in the unzipped directory.

```sh
node --test flight.test.mjs
node report.mjs
```

The first command checks 19 cases. The second prints the scenario results. Compare them with `results.json`. The included `test-output.txt` records an example run. Test durations vary by machine.

An optional check uses Python 3, SciPy and NumPy. The recorded run used Python 3.12.16, SciPy 1.17.0 and NumPy 2.3.5. It launches Node locally, samples a fixed set of inclined orbits, integrates those orbits independently, checks the finite plan and reconstructs its targeting solution. Run it in the same directory.

```sh
python3 independent_check.py
python3 solve.py
```

## Read the experiments

| File | Purpose |
|---|---|
| `flight.mjs` | Pure 3D two-body propagation, RK4 finite burns, constant-rate experimental tracks and bounded pairwise encounter search |
| `fixtures.mjs` | Reference route, illustrative plan scheduling, forecast copies, coasting checkpoint, angular windows and head-on interception |
| `flight.test.mjs` | Assertions for math, limited scheduling, trajectory invalidation, restart, tangencies and extreme speed |
| `report.mjs`, `results.json` | Regenerable figures in SI units with explicit suffixes |
| `solve.py`, `independent_check.py` | Separate DOP853 reference and an offline root solve that produced the reference control values |
| `independent-output.txt` | Recorded discrepancies for the numerical cross-check |

### Reproduce the broken approach

The vehicle carries two sealed 120 kg drums, a 1,000 kg hull and 150 kg usable propellant. The release is 25 km above Nacre. The first burn begins at separation. The second ends at 626.893508 s. Directions are radians from inertial +X toward +Y. Both are held fixed for the duration of their respective burns.

The target is 50 m inward of the depot with the same instantaneous velocity. The nominal control tape delivers approximately 6.75 kg of reserve. Add a third drum without changing the tape and inspect `overloaded`. Compare that result with `impulse`, where a velocity change is requested regardless of how long thrust would take.

In `fixtures.mjs`, change the leak from 12 kg to 5 kg in a scratch copy, then run the report. The burn now has enough fuel to start. Check what happens when the lighter craft executes the same duration. Restore the original value before running the tests. This illustrates why the planner must invalidate a forecast even when a command remains executable.

### Reproduce an encounter between samples

In `opposed()` the two circular tracks approach one another at an ordinary combined speed near 24 km/s. At 100× both endpoints of a one-second sweep look clear. The conservative detector searches between them. After the first crossing, recompute the rest of the interval at ordinary speed. The tests also check a third location that only the superseded trajectory would have reached.

## Contract and limits

- State vectors use metres and metres per second. Durations passed to the numerical kernel use seconds. The scheduling fixture uses safe integer microseconds relative to release. Its values stay within JavaScript's exact integer range.
- The ideal station-transfer derivation uses an exact half-period. The finite-burn fixture rounds control boundaries to microseconds and compares against the prescribed endpoint. Differences at the millimetre scale are expected.
- `advance` is a deliberately small event fixture. Events have trusted unique IDs. Durations are atomic for checkpoint purposes. Restarts are supported during coast, and the fixture rejects mid-burn checkpoints and overlapping events. It does not persist authority, reservations or sockets. The puncture is a scripted mass loss with no impulse.
- `coast` supports nonradial point-mass orbits over the tested domain. It does not check terrain or model drag. The boost model is a fictional constant-rate Kepler arc. Sweep queries return a possible contact and may drop conservatively when the search budget expires. A separate physical solver would determine actual impact and damage.
- A user-defined rehearsal cannot prove another player's future. The in-memory forecast clones state, while production will need an access-filtered snapshot and an authoritative command validator.
- The tests are correctness fixtures. They establish neither browser frame rate nor server capacity. Do not use the lab as a flight controller, a production game engine or a network service.
