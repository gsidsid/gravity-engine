# Air, ground and landing in shared worlds (T124 design)

Design of 25 December 2026. Nothing is built yet.

## Decision

Add a separate optional package, `crates/landing`, that wraps the existing physical world. Its model holds `space: Physical` and `ground: Ground`, the same way `crates/berthing` wraps `Physical`. A world without it keeps the same code path, saved bytes and rules name, so "bit for bit as before" follows from the structure and is still tested.

`Ground` takes over a ship when it comes below a ceiling: the highest possible ground, or the top of the air if there is any, plus one tick of travel. Any ship it could touch comes too. It gives ships back above the ceiling after 2 s clear. One owner moves each ship at any time.

## Which ground and air

`gravity_environment::planet::Definition` from T094, whose radius must equal `primary_radius_m`. No second terrain. Contact uses `Planet::tile`, not `Planet::patch`: tiles share exact vertices with their neighbours, so two ships, or one ship crossing an edge, meet the same ground. Patches with different centres do not. Use the lowest tile level with points 4 m apart or closer.

The planet's angle must come from whole microseconds since the world's start. At our test epoch (2^53 us) a clock in floating-point seconds moves in steps of about 2 us, which is about 1 mm of ground at 465 m/s.

## How contact works

- Contact runs in a frame fixed to the ground at the site. The ground is then still and numbers stay small. Gravity, centrifugal and Coriolis terms are added in the half steps that `coupling` already uses for gravity.
- The contact solver is rebuilt every tick from the ships' own states. Nothing from the solver or the terrain is saved.
- A ship that is slower than 2 cm/s with no thrust for 2 s is parked: a fixed place on the planet, no solver. Thrust, or another ship coming within reach, wakes it.
- If one ship's ground step fails, that ship gets the T115 outcome. A pilot must never be able to turn it into an error for the world.

## What is saved

The planet definition once. Per ship: owner of motion (space or ground), clear time, and for a parked ship its place and attitude on the planet. Ship motion, fuel, heat and power stay where they are now.

## Cost, measured with a private probe

Release libraries, a 32-box hull, gravity 1.6 m/s2, 17 x 17 grid. The Mac was very busy (load 19 to 80), so times are upper estimates. Sizes and motion are not affected by load.

| Case | Result |
| --- | --- |
| Keep the solver, 32 ships at separate sites | 4.9 MB of state. 13.5 MB with a 33 x 33 grid |
| One moving ship, solver rebuilt each tick | 0.6 ms |
| 32 moving ships, solver kept | 7 to 9 ms |
| 32 moving ships, solver rebuilt | 15 to 16 ms |
| Ground height, one point | 0.7 us |
| Air, one point | 0.3 us |

The server encodes and hashes the whole world every tick (`crates/store/src/lib.rs`, `prepare`), so the first row rules out saving the solver. Rebuilding rests as well as keeping it: under 5 mm/s, about 3 mm of drift in 10 s, on level ground and on a 10 degree slope. Parking removes that drift. Parked ships should cost almost nothing, which part 1 must confirm.

32 ships moving on the ground at once will probably miss the 12 ms target. Part 4 measures it properly.

One warning: peak impact changed from 1,145 to 983 N s when I split the tick in four on level ground, with one ship. Impact limits depend on the step, so part 1 must compare both with the standalone surface program before choosing.

## Parts

1. **Land on an airless planet. The smallest useful part.** Ships land, park, survive save and restore, and take off, while others keep flying. Several ships can share a site. Includes a small example world, because neither existing world has an engine strong enough to hover: the shipyard ship reaches about 4 to 9 m/s2 against 10.4, and the built-in fleet about 3 against 10. An observation says "landed", and forecasts of a landed ship stay on the ground instead of falling through it. A definition with air is refused until part 3.
2. **Use it on the server.** An optional `planet` in the shipyard document, a server profile with its own rules name, landed state sent to pilots, restart and replay against a database, and the guide.
3. **Air: drag and heating.** Drag from one authored area per ship, not from its shape, because shared ships can't steer their attitude yet. Heat goes to the existing cells and feeds the existing overheating prediction. Compare with `gravity-aero` for the same ship.
4. **Crowds.** Measure step time with 32 ships parked, landing one after another, and all moving at one site. Then set and document a limit.

Part 1 needs T115 approved and T094's planet module settled. Parts 2 and 3 need only part 1. Part 4 needs part 2. Not included: steering, lift, wheels, water, and drawing terrain in the multiplayer browser view.

## Tests for part 1

- Another ship's path is bit for bit the same with and without the landing.
- Handover between space and ground within 1 mm and 0.01 mm/s, both ways.
- A parked ship stays on its spot for a simulated day.
- Save and restore during descent, at touchdown, parked and at takeoff give identical bytes afterwards.
- Hard landing, landing on a parked ship, crossing a tile edge, a pole, and a grazing pass at full speed. None stops the world.
- Fuel and power balance throughout.

## Changes to shared files

- `crates/coupling/src/lib.rs`: `step_physics` accepts motion already solved elsewhere and skips those ships. T115's `down` list is already almost this. Heat from outside is a new input to `Rig::advance` in part 3.
- `Cargo.toml` and `Cargo.lock`: one new workspace package, no new outside dependency. The integrator owned these before 0.1.0.
- `crates/workshop` and `apps/universe`: part 2 only.
