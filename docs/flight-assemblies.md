# Building a flyable assembly

The [two-pontoon test craft](../apps/web/tests/installation.test.mjs) is a small working example. One pontoon carries its own engine, tank and attitude jet. The other carries a lift motor, tank and translation jet. The craft turns under straight thrust. After separation the engine continues burning its own share of fuel and spins the detached pontoon. The test takes the detached part all the way through the Rust solver, including a partial burn, cutoff, coast and replay.

## From an airframe to a force

1. Describe the airframe as an ordered array of [parts](../apps/web/src/sandbox/simulation/airframe.ts). Use metres with the nose along +X, up along +Y and starboard along +Z. Each part has 4 to 128 points in a convex hull. Split concave shapes into parts to leave holes open. This worker accepts up to 32 parts. Preserve their indices across saved versions.
2. Give every part a positive relative dry mass. Use `on` for the index of the part carrying it. The worker rejects attachment cycles. Add hinge endpoints for control surfaces, `release_j_kg` for a joint with a specified breaking energy, and a `system` for a pressure compartment, tank, engine or fairing. Give engines relative `thrust_share` values corresponding to their rated thrust.
3. Compile the points once with [the airframe worker](../apps/worker/src/airframe.rs). It uses Parry's convex volume integrals to return the centres and diagonal moments per unit mass. Retain the original parts with the returned data. The contact solver reuses the hulls.
4. Add an [installation](../apps/web/src/sandbox/simulation/installation.ts). Each nozzle gives its part index, position in the **same drawing frame**, rated force **on the craft** in newtons and exhaust speed in m/s. Put exhaust graphics on the opposite axis. Each attitude valve responds to one signed command axis such as `[0,-1,0]`. Put any cant in `force_n`. The main tanks give their part and relative capacity.
5. Resolve the installation for the current mass and wear. Supply the original dry mass, the current attached wet mass and the remaining main fuel. The default model places the fuel on the connected tank parts and computes their contribution to balance. A vehicle with a measured balanced inertia and a regulated attitude system can supply a calibration. The intact stock Kestrel has a faster equivalent calculation.

`powered` returns the delivered openings, total force, torque, angular acceleration and fuel flow. `translate` resolves a requested translation through the remaining manifolds. For each valve the moment is the cross product of the arm from the current centre of mass and its force. Opposed jets can consume gas even when the net force vanishes. The six signed attitude commands go to [the steering integrator](../apps/worker/src/sandbox.rs). A controller should request forces subject to those capacities. Loss of authority follows from the remaining arms, flow and inertia.

Kestrel's main drive and four downward motors share the main tanks. Its RCS attitude and translation valves share a separate central supply. Cutting an RCS line leaves no gas aboard a released valve. With **Level** on, the lift controller can spend spare valve range on roll and pitch. At full collective there may be no differential thrust available. A hover brake can also cant the lift motors as long as there is enough thrust to maintain lift.

## At a strike

The [worker](../apps/web/src/sandbox/simulation/flight.worker.ts) advances the mass centre while the drawing origin remains the reference for seats and contacts. A strike loads the struck part and its connections. [Structural damage](../apps/worker/src/harm.rs) records separate wear, bend and separation groups. The hardware policy ends Kestrel's flight on a hull, cockpit or main tank failure, or destruction of every main engine. A detached nacelle takes its linked wing, fin, hinges and valves. There is no random roll penalty.

Call `separation` once with the before and after wear, current fuel and **delivered** openings. It partitions the connected fuel, vents ruptured tanks and carries each burning outlet with its group. Each Kestrel engine has a local header with 0.5% of the total capacity. A detached motor with an empty header stops. A valve already closed at the break stays closed.

When a swept hit severs a joint during flight, the worker shortens the step to the impact and recomputes it with the same pilot input. The remaining time runs on the surviving installation. This lets a small header run dry while the main tank keeps feeding the other motors, even inside one frame. The solver allows eight retries per command and a small overlap at the endpoint. It passes the fuel already metered in that interval as `paid_burn_kg` to avoid charging for it twice. A standalone release defaults to fuel measured at the break.

If older debris and surveyed obstacles are both in reach, the worker orders those hits by time. A wall, tree or rock wins an exact tie. A new impulse changes the remaining trajectory and a broken joint removes its pieces before the next sweep. One flight step allows six surveyed contacts, even if a tumbling piece needs many shorter steps. The quick standalone survey still handles flights with no debris.

On a custom assembly, `separation` records the tank parts contributing to each outlet. Fuel has the mass distribution of its host. A burning fragment updates its centre and inertia as those tanks drain. The contact hull stays in the original drawing frame. Kestrel and earlier saves use the calibrated distribution where the released fuel follows the dry mass of the group.

The [loose body solver](../apps/worker/src/debris.rs) stores centre position, velocity, rotation, spin, member IDs and remaining outlet fuel. It follows the planet across local coordinate changes. A group must clear its parent before a returning hit can load the ship again. Swept convex contacts exchange linear and angular momentum. Wind, aerodynamic loads, water, terrain and nearby structures also act on the loose bodies. The saved flight includes these states.

## Cost and limits

Each original part can belong to only one body. Distant unpowered pieces on clear orbital arcs use a two-body coast. A powered fragment, an atmospheric crossing or an approaching contact shortens the step. Resting fragments follow the turning surface and can wake on impact. When the pilot is parked or lost, [the aftermath loop](../apps/web/src/sandbox/simulation/aftermath.ts) stops requesting advances once everything rests. The result display records the original impact time.

This is a single flight and its checkpoint. A new **World** launch starts a new flight. Debris has no cross-session server catalogue. The solver uses convex parts, a bounded contact budget and lumped stores. It does not simulate tank slosh or arbitrary fracture of a loose piece. The stock cockpit, control mixer and visual mesh ownership still need bindings for each new playable vehicle. The test tug exercises the physics without adding a second vehicle to **World**.

## Reproduce

Run from the repository root after installing the [client tools](../CONTRIBUTING.md#setup).

```sh
GRAVITY_WASM_PROFILE=release tools/wasm.sh
cd apps/web
node --test --test-concurrency=1 tests/installation.test.mjs tests/mounted-propulsion.test.mjs tests/debris-coast.test.mjs tests/structure-contact.test.mjs tests/ship-cuts.test.mjs tests/kestrel-damage.test.mjs
```

For pilot checks see [runway, water and vertical landings](sandbox.md#landing-and-saving).
