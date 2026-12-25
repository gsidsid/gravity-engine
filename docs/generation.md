# Endless plants, rocks and ground

Work in progress. Nothing here is drawn in the game yet.

Every plant, leaf, stone and slab of rock is a pure function of a seed and a place. The same seed and place give the same result in any order. There is no list of finished shapes to repeat.

| Part | Where | What it holds |
| --- | --- | --- |
| Exact numbers | `apps/web/src/sandbox/genesis/exact.ts` | keys, draws and noise from + - * / sqrt floor and 32-bit integers |
| Worlds | `world.ts`, `processes.ts`, `matter.ts`, `testworlds.ts` | physics in, landforms and covers out. No list of biomes |
| Plants | `genome.ts`, `founders.ts`, `natives.ts`, `grow.ts`, `leaf.ts` | families as data, inherited by genus, species, valley and individual |
| Plants in the engine | `pack.ts`, `gardener.worker.ts`, `grove.ts` | each near tree grown in a worker into a slot of one buffer |
| Stones | `rocks.ts`, `stone.ts`, `blocks.ts` | blocks between beds and cracks |
| Solid rock | `crates/environment/src/planet/bedrock.rs` | distance to cliffs with roofs, cracks and debris. Not yet compiled into the crate |
| Loose rock | `crates/environment/src/planet/rubble.rs` | broken blocks from grit to house size, resting on the ground and on each other. The terrain supplies height, normal, `crest`, `face` and `loose`. One query has a fixed cost ceiling |
| Likeness | `variety.ts` | nearest-neighbour likeness, so that "nothing repeats" is a test |

`tools/genesis/draw.sh` without arguments lists the offline pictures and measurements. They run on one processor core and need no browser. `node --test apps/web/src/sandbox/genesis/*.test.mjs` runs the tests.

## Rules

- Numbers that reach a height or a contact use only + - * / sqrt and floor.
- Shapes come from causes (gravity, cracks, water, age), never from a list per biome or planet.
- A detail smaller than the caller's `fine` fades out. It never pops.
- A new family or world is data. If it needs code, the core is missing a cause.
- Judge pictures beside photographs, from close up and far away. Stretched, tiled, smooth or evenly spaced surfaces are faults.
