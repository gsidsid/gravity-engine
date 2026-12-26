# One source for heights and biomes (a proposal, not a decision)

Two parts of the engine make ground today:

| | `Shape` (`crates/environment/src/planet/landform.rs`) | Generator (`genesis/processes.ts` on `work/T194`) |
| --- | --- | --- |
| Form | A height for any single place, from the place alone | A region of cells on which processes act for many steps |
| Used by | Contact, drawn tiles, weather | Offline pictures and tests |
| Biomes | `Cover` and `Biome`, from noise for rain and a set lapse of heat | Snow, forest and desert from heat, rain shadow, soil and slope |
| Can't do | Real drainage, rain shadow, lakes above the sea, debris that comes from somewhere | Answer for one place in microseconds; agree where two regions overlap |

## Proposal
1. `Planet::sample` stays the only source of heights and covers for contact, drawing and weather. The generator never answers a query beside it.
2. The generator moves to Rust as an optional part of `Shape`, `settled`. It starts from the land that `Shape` gives without small features, runs its processes on it, and returns only the difference: height, soil, rain, drainage and standing liquid.
3. Its windows have fixed addresses on the planet and overlap. A place blends the windows around it with weights that reach zero, with their slope, at each window's edge. Which tile or player asked, and in what order, then can't matter. Below the finest settled cells, `Shape` adds its gullies, beds, blocks and craters as it does now.
4. `Cover` reads rain, soil and heat from there where they exist. `Shape::of` takes over the generator's rules from physical causes, such as what the crust can carry. The TypeScript copy is deleted when the Rust one matches its pictures.

A definition without `settled` keeps its exact bits.

## Tests before anything uses it
- The same place gives the same bits from any tile, level and order, on several worlds.
- No step in height, slope or cover across window edges, cube edges and poles.
- Each level keeps the mean of the one above it.

## Open questions
- **Cost.** A window of 320 by 320 cells takes 8 to 15 s in the browser's language today. Contact can't wait for that, so settled cells must stay coarse, perhaps 60 to 250 m, and be made before a landing. This has to be measured first.
- **Blending.** Two windows may put a river in slightly different places. A blend would then show two shallow beds. Starting both from the same land, and passing rivers down from the coarser level, should keep them close. A test has to show it.
- **Overlap of processes.** Water, craters, glaciers, volcanoes and dunes exist on both sides. For each one, only one side may act on a given size.
