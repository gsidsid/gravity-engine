# Planets

Start with [a complete recipe and contact tests](../crates/environment/tests/planet.rs). The [Rust module](../crates/environment/src/planet) has no browser, graphics or game dependencies.

## Make a world

1. Set `Definition` version, seed, radius, rotation, relief, feature scale, water fraction, climate and air column. Keep the full recipe with the world. A seed alone cannot recover an edited recipe.
2. Give each `Grade` a stable ID, surface direction, footprint, elevation, shoulder and priority. Higher priority wins overlaps, then higher ID. Keep the building footprint inside the flat part. `build()` validates before publishing.
3. Sample `surface(direction)` in the rotating body frame. Use its continuous eight-channel vegetation, rock and snow weights for material blending. Use `observe(position, epoch_us)` for inertial air velocity, local weather and visibility. Lengths are metres, temperatures are kelvins.
4. Stream `TileKey` children on the six cube faces. For descent use `patch(center, axes)` and `relief(spacing, amplitude)`. A detail window samples the same signed lattice as `contact`. Preserve the mesh diagonal, transform to body coordinates and reject points outside coverage.
5. For water, validate a `Sea` and sample in local east/south metres at elapsed **seconds**. Use the higher of solid and water contact, including wave normal and vertical speed. Visual capillary waves do not change hull contact.

## Fly the result

[World recipes and wire format](../apps/worker/src/planet.rs) serve [flight physics](../apps/worker/src/descent.rs) and the [visual worker](../apps/web/src/sandbox/view/landscape.worker.ts). The sandbox uses the +X equatorial site with east +Y, up +X and south −Z. [Settlement recipes](../apps/worker/src/planet/settlement.rs) select the Range, Frost or Copper apron. Store each structure as `[east, south, halfWidth, halfDepth, roofAboveApron]` in its layout file. Rebuild the worker after editing a survey.

`site_plan(JSON.stringify(world))` returns version 1 with the authored `central` list and procedural `districts`. Each district supplies its own `base` elevation, seed and list of blocks in absolute chart coordinates. The flight solver sweeps against the same rectangles that the cockpit plots. Match each pad edge to an interior mesh row and test custom seeds for pavement leaks.

Add an approach in [worlds.ts](../apps/web/src/sandbox/simulation/worlds.ts). Test the seam after a detail swap, a shallow crossing, a missed approach and a restore. The example streams detail inside one roughly 41 km landing region. It rejects low flight outside that region. Traffic, stones and plants are visual. The port uses conservative collision envelopes.

```sh
cargo test --locked -p gravity-environment --test planet
GRAVITY_WASM_PROFILE=release tools/wasm.sh
node --test --test-concurrency=1 apps/web/scripts/{planet,port,navigation}-checks.mjs apps/web/src/sandbox/land/field.test.mjs
```
