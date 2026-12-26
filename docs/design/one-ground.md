# One source for heights and biomes (a proposal, not a decision)

Two parts of the engine make ground today:

| | `Shape` (`crates/environment/src/planet/landform.rs`) | Generator (`genesis/processes.ts` on `work/T194`) |
| --- | --- | --- |
| Form | A height for any single place, from the place alone | A region of cells on which processes act for many steps |
| Used by | Contact, drawn tiles, weather | Offline pictures and tests |
| Biomes | `Cover` and `Biome`, from noise for rain and a set lapse of heat | Snow, forest and desert from heat, rain shadow, soil and slope |
| Can't do | Real drainage, rain shadow, lakes above the sea, debris that comes from somewhere | Answer for one place in microseconds; agree where two regions overlap |

## Proposal
1. `Planet::sample` stays the only source of heights and covers for contact, drawing and weather.
2. The generator moves to Rust as an optional part of `Shape`, `settled`, with its own version number. It returns only a difference in height, with its slope, plus soil, rain, drainage and standing liquid. A definition without it keeps its exact bits.
3. The order is `form`, settled, the small gullies of `cut`, then the rest as now. Craters and volcanoes are in the land that settling starts from, because they steer water. The difference is taken against that same land, so they count once.
4. One coarse level comes first and fixes the rivers as lines with addresses and levels. Closer windows keep those lines and blend only the land between them.
5. Settling starts at 250 m cells. That brings lakes, rain shadow, large valleys and soil, and overlaps least with `Shape`. Closer cells come later, if they pay for themselves.
6. A place whose window isn't ready answers "not ready". It never gives a height that changes later.
7. `Cover` reads rain, soil and heat from there where they exist. The TypeScript copy is deleted when the Rust one matches its pictures.

## Who makes what
`c` is the settled cell. A form needs about 8 cells to have a shape.

| | Settled, wider than 8 c | `Shape` |
| --- | --- | --- |
| Folds, uplift | No, starts from `form` | All sizes |
| Valleys, rivers, lakes, fans | Yes | Gullies narrower than 8 c |
| Rain, soil, debris | Yes | Reads them. Settled debris replaces `loose` |
| Craters, volcanoes, glaciers, dunes | Only their effect on water and debris | All sizes |
| Beds, cliffs, blocks | No | All sizes |

Rounding of ridges happens once: by `wear` or by creep, not both.

## Measured on the TypeScript generator
On one x86 core of a shared cloud machine, with `lee`, for a square of 41 km around a landing site (20.5 km to each side):

| Cells | Time |
| --- | --- |
| 250 m | 3.4 s |
| 125 m | 17 s |
| 62.5 m | 81 s |

Two overlapping windows, both refined from the same land at 250 m, differ in height by this many metres (half of all places / 95 % / the most):

| World, cells | All ground | Near rivers |
| --- | --- | --- |
| `lee`, 125 m | 1.7 / 12 / 179 | 2.7 / 14 / 85 |
| `temperate`, 125 m | 3.8 / 106 / 342 | 18 / 62 / 132 |
| `titan`, 125 m | 0.0 / 13 / 209 | 3.4 / 34 / 82 |
| `lee`, 62.5 m | 0.6 / 2.6 / 30 | 1.2 / 6.2 / 17 |
| `temperate`, 62.5 m | 6.3 / 119 / 243 | 53 / 128 / 129 |

So a blend alone is not enough: it would hide differences of over 100 m. Rivers have to be fixed first.

## Limits to hold
- Reading settled ground adds at most 1 µs to a height, from at most 4 windows.
- At most 2 s of work, spread over the workers, for all ground within 20.5 km of a site. It is done before a ship can reach contact, never during flight near the ground.
- Weather far away uses the coarse level only.
- Server and client both settle, or the server sends the result with its hash.
- Heights use only `+ - * /`, `sqrt` and `floor`, a fixed number of steps and a fixed order of cells.

## Tests before anything uses it
- The same place gives the same bits from any tile, level and order, on several worlds, and on ARM and x86.
- No step in height, slope or cover across window edges, cube edges and poles.
- Each level keeps the mean of the one above it.

## Still open
- The same bits on ARM and x86 have not been checked.
- How the coarse level covers a whole planet, or stays cheap at any place.
- What plants, rocks and solid cliffs need to read at a place.
