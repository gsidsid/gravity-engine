# Endless plants, rocks and ground

Work in progress. The sandbox draws the loose rock. The rest is not in the game yet.

Every plant, leaf, stone and slab of rock is a pure function of a seed and a place. The same seed and place give the same result in any order. There is no list of finished shapes to repeat.

| Part | Where | What it holds |
| --- | --- | --- |
| Exact numbers | `apps/web/src/sandbox/genesis/exact.ts` | keys, draws and noise from + - * / sqrt floor and 32-bit integers |
| Worlds | `world.ts`, `processes.ts`, `matter.ts`, `testworlds.ts` | physics in, landforms and covers out. No list of biomes |
| Plants | `genome.ts`, `founders.ts`, `natives.ts`, `grow.ts`, `leaf.ts` | families as data, inherited by genus, species, valley and individual |
| Bark and dead wood | `bark.ts`, `decay.ts` | skin that cracks as the stem outgrows it, and rot by years, warmth and wet |
| Quick draws | `swift.ts` | the draws of `exact.ts` without arrays, equal to the last bit |
| Plants in the engine | `pack.ts`, `gardener.worker.ts`, `grove.ts` | each near tree grown in a worker into a slot of one buffer |
| Stones | `rocks.ts`, `stone.ts`, `blocks.ts` | blocks between beds and cracks |
| Solid rock | `crates/environment/src/planet/bedrock.rs` | distance to cliffs with roofs, cracks and debris |
| Loose rock | `crates/environment/src/planet/rubble.rs` | broken blocks from grit to house size, resting on the ground and on each other. The terrain supplies height, normal, `crest`, `face` and `loose`. One query has a fixed cost ceiling |
| Triangles | `crates/environment/src/planet/mesh.rs` | any solid to triangles, with sharp edges and no gaps between levels. The solid gives a safe step, a `field` that is zero on the surface, and if it can a cheap bound |
| Loose rock in the sandbox | `apps/worker/src/planet/stones.rs`, `land/rubble.ts`, `land/boulders.ts` | tiles of 8 to 512 m. Each stone is meshed once in its own frame, stands on the heights that ships touch, and carries its colour in its corners. Stones over 40 pixels get their full surface from `rockcache.ts`, through `land/rockface.ts` |
| Likeness | `variety.ts` | nearest-neighbour likeness, so that "nothing repeats" is a test |

`tools/genesis/draw.sh` without arguments lists the offline pictures and measurements. They run on one processor core and need no browser. `node --test apps/web/src/sandbox/genesis/*.test.mjs` runs the tests.

## Rules

- Numbers that reach a height or a contact use only + - * / sqrt and floor.
- Shapes come from causes (gravity, cracks, water, age), never from a list per biome or planet.
- A detail smaller than the caller's `fine` fades out. It never pops.
- A new family or world is data. If it needs code, the core is missing a cause.
- Judge pictures beside photographs, from close up and far away. Stretched, tiled, smooth or evenly spaced surfaces are faults.

## Add a plant family

Add one entry to `founders.ts`. Name only the genes that differ from the plain plant. `genome.ts` lists every gene with its range and meaning. `node --test apps/web/src/sandbox/genesis/flora.test.mjs` checks the entry, its descendants and its seedlings. `node tools/genesis/garden.mjs look plants FAMILY` writes a scene of six seedlings, and `target/genesis/trace target/genesis/look.bin target/genesis/look.png 40` draws it. The same tool shows leaves, bark and a tree as it decays.

- Forms come from combinations. A pad cactus is a swollen stem (`swell`) that narrows with each flush (`pinch`) and is flat (`flatten`). A palm is a stem that keeps only its top leaves (`holds`). A pitcher is a leaf whose margins meet (`roll`).
- `warm_k` and `wet` decide where a family lives. `methanereed` lives at 94 K, and nothing else does.
- Gravity limits height through `tallest`. Real trees stand at about half the height at which they would buckle, so the margin is 2.
- The number of leaves on a twig grows with the square of its length, up to about 160,000 leaves a plant. Past that each leaf is larger.
- New genes go at the end of the list, so that earlier draws stay the same.
