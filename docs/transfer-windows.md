# Find when to leave for a moving target

`gravity_guidance::transfers` searches a grid of departure and arrival times between two bodies that orbit the same primary. It returns the cheapest windows, and a reason for every cell that has no transfer. The code is in [transfers.rs](../crates/guidance/src/transfers.rs) and the checks are in [its tests](../crates/guidance/tests/transfers.rs).

```sh
cargo test --locked --release -j 2 -p gravity-guidance --test transfers -- --nocapture --test-threads=1
```

The module needs the `fleet` feature, which is on by default. The tests also need `exploration`, also on by default.

## Ask for a window

```rust
use gravity_guidance::transfers::{Axis, Query};

let minute = 60_000_000;
let query = Query {
    // 31 departures over 90 minutes, 41 arrivals from 10 minutes to 3 hours.
    depart: Axis { from_us: now, to_us: now + 90 * minute, count: 31 },
    arrive: Axis { from_us: now + 10 * minute, to_us: now + 180 * minute, count: 41 },
    min_flight_us: 5 * minute,
    max_flight_us: 120 * minute,
    match_velocity: true,
    max_delta_v_m_s: 400.0,
    max_arrival_m_s: 200.0,
    clearance_m: 110_000.0,
    keep: 4,
    refine_us: 1_000,
};
let decision = query.solve(&job, &context, &observation, contact_handle);
```

`solve` works like `fleet::Rendezvous::solve`. It reads only the pilot's `Observation`. It rejects a stale cut and holds when the contact is not in view. The first departure cannot precede the decision.

`Query::search(mu, from, to, allowance)` takes two `Fix` states instead, for example two planets on a chart. The caller must pass only states that the recipient is allowed to see. The search cannot check that.

## Read the answer

`ranked` lists the windows, cheapest first. Each starts from a cell that is cheaper than its eight neighbors, so the list holds separate windows and not several cells of the same one. Refinement then moves both times in ever smaller steps until they change by at most `refine_us`. Windows that end up within one grid step of each other are merged.

| Field | Meaning |
| --- | --- |
| `depart_us`, `arrive_us`, `flight_us` | When to leave, when to arrive, time of flight |
| `delta_v_m_s` | Departure change, plus the arrival change if `match_velocity` is set |
| `departure_m_s`, `arrival_m_s` | The two velocity changes as vectors |
| `arrival_speed_m_s` | Speed relative to the target before the arrival change |
| `lowest_m` | Closest point of the path to the primary's center |
| `miss_m` | Gap to the target after propagating the departure state with `gravity_dynamics::coast` |
| `refined` | False if refinement was off, ran out of allowance or hit its limit of 600 tries |

`cells` has one row per departure and one column per arrival, enough to draw a contour plot.

| Cell | Meaning |
| --- | --- |
| `Open` | A transfer within every limit, with its cost |
| `TooShort`, `TooLong` | Time of flight outside the limits, including arrival before departure |
| `InLine` | Both ends lie on one line through the primary, so no orbital plane is defined |
| `NoSolution` | The solver or the propagator found no path |
| `Missed` | The propagated path ended more than 10⁻⁸ of the target's distance from the target |
| `Clearance` | The wait before departure or the transfer passes below `clearance_m` |
| `DeltaV`, `ArrivalSpeed` | Over the limit. Refinement can still find a window nearby that is within it, so `ranked` can hold a window when no cell is `Open` |
| `Unsearched` | The allowance ran out first |

Each cell tries both ways around the primary and keeps the cheaper one. The reported reason follows two rules:

- If neither way gives a path, the cell reports the reason that comes later in this table.
- If every path found is over a limit, the cell judges the one with the least total excess over both limits. It reports `DeltaV` if that path is over the velocity change limit, even when it also arrives too fast, and `ArrivalSpeed` otherwise.

## Work limits

The search charges one unit for each transfer tried and one for each started week of coasting. It never exceeds the allowance, and wall time never affects the result. When the allowance runs out, `complete` is false. Every cell before the first `Unsearched` one is then the same as in a full search, and `ranked` covers only those cells. To continue, ask again from the first unfinished departure.

A normal planner job discards everything when it overruns. This search stops before the overrun, so `solve` returns a `Ready` outcome with `complete: false`. Check that flag before you treat the first window as the best one.

A grid holds at most 65,536 cells and a query keeps at most 32 windows. States can be coasted at most 64 weeks from their fix.

Release build on an Apple laptop that was busy with other builds, best of three runs, four windows kept and refined to 1 ms:

| Grid | Work charged | Time |
| --- | ---: | ---: |
| 24 by 32 | 5,829 | 64 ms |
| 64 by 64 | 11,449 | 142 ms |
| 256 by 256 | 116,194 | 1.8 s |

Refining one window tries at most 600 transfers, so on small grids it is most of the work. Start with a small grid and set the job's allowance from this table. A job accepts at most 2,000,000 units.

## What was checked

| Question | Check | Result |
| --- | --- | --- |
| Is the cost the best possible for circular orbits in one plane? | Compared with the Hohmann formula going out, coming in, and out to eight times the radius | Within 10⁻⁶ m/s, and never below it. Time of flight within 0.1% |
| Are the paths right? | 2,000 seeded cases against a second Lambert solver written for the test, which shares no code or variables with the engine's. Every plane, both ways around, 500 cases between 0.1 and 10⁻⁶ radians from opposite, 264 open paths | All agree. The largest difference is 2 × 10⁻¹⁴ of the cost, after allowing for the undefined plane near opposite |
| Does the ship arrive? | All four refined windows between two orbits 0.35 radians apart in inclination, flown with the adaptive integrator in `gravity-dynamics` | Within 0.003 mm of the target. The test allows 1 mm |
| Is refinement worth it? | The same window against a grid of 65,311 cells | 281.395 m/s against 281.564 m/s |
| Do long trips work? | Planets sized like the ones the engine generates, with a 15.4 day flight | Within 10⁻⁶ m/s of Hohmann, 0.02 mm from the target |
| Is the closest point right? | 114 paths through periapsis, compared with the lowest point found along the path | Within 1 cm |

The tests also cover allowances from zero to a full search in steps of 97 units, each rejection except `NoSolution` and `Missed`, 20 invalid queries, invalid states and an undisclosed vessel that must not change the answer. No case was found that produces `NoSolution`. `Missed` does occur, as described under Limits, but no test covers it.

## Limits

- Both bodies are assumed to coast around one point mass. A burn by the target, a third body or drag makes the window wrong. Search again from a fresh observation before committing.
- Velocity changes are instantaneous. A window is a starting point for `fleet::Rendezvous`, which plans finite burns and checks thrust, propellant and reserve. The connection between the two is not automated. `Rendezvous` accepts a lead of at most 60 s and a transfer of at most 30 minutes.
- Leaving or arriving at a planet counts only the speed relative to it. Climbing out of its gravity and capture are not included.
- Paths of one revolution or more are not searched. Some targets in nearly the same orbit are cheaper to reach that way.
- A coarse grid can step over a narrow window. In inclined transfers the cost rises sharply as the two ends approach opposite sides of the primary, with a separate low point on each side. Use at least ten steps per orbit of the faster body, then compare with a finer grid.
- Refinement stays inside the grid's outer times. A window at the edge can improve beyond it.
- A body at rest, or moving exactly toward or away from the primary, is refused.
- The target's own coast is not checked against `clearance_m`.
- Very long flights, hundreds of local orbit periods or more, can fail the check on the end point and report `Missed`. When the two ends are within about 10⁻⁸ rad of exactly opposite, one way can be dropped, probably by the same check, and the cell then shows the dearer way.
