# Places made by hand

Status: design, not built yet.

The globe makes itself from causes. Sometimes a person wants to decide something: a spaceport here, a crater there, rain over this valley. Each such decision is one entry in a list that belongs to the planet. The entry says where it is, how far it reaches and what it changes. Everything else around it stays generated, and the two blend.

There is no other way to make an exception. Code that asks for the name of a port or a place is a fault.

## One entry

```json
{
  "id": "range-04",
  "kind": "spaceport",
  "name": "Range 04",
  "at": [41.2, -96.7],
  "turn_deg": 0,
  "area": { "round_m": 9000, "edge_m": 3000 },
  "ground": { "level": { "height_m": 180 } },
  "climate": { "kelvin": 289, "moist": 0.6 },
  "weather": { "cloud": 0.3, "storms": { "thunder": 0 } },
  "sown": { "trees": 0, "grass": 0.6, "rocks": 0 },
  "data": { "layout": "alpine", "seed": 7 }
}
```

| Field | Meaning |
| --- | --- |
| `id` | Unique on the planet and never used again. Saves and addresses name a place by it. |
| `kind` | An entry of the table of kinds. It says which code builds the thing and what `data` may hold. |
| `at`, `turn_deg` | Latitude and longitude in degrees, and the turn of its own east and south axes. |
| `area` | A circle (`round_m`) or a box (`half_m`), and the width of the soft edge outside of it. |
| `order` | Where two entries overlap, the higher one is applied last. The default is 0. |
| `ground` | One of `level`, `raise`, `mountain`, `crater`. Without it the land stays. |
| `climate` | Warmth, moisture and wind of the plains. Biomes, snow, plants and storms follow from it, so a biome is fixed by its climate and not by its name. |
| `weather` | Cloud and storms, each as a factor on what the climate gives. |
| `sown` | How much of the generated trees, shrubs, grass and rocks stay, 0 to 1. |
| `data` | For the code of the kind only. |

All parts except `id`, `kind`, `at` and `area` are optional.

## How it is applied

1. `Definition.places` holds the entries. `build` checks them and sorts them by `order` and `id`, so the result never depends on the order in the file.
2. At a direction each entry has a weight from 0 to 1: one inside its area, zero beyond its edge, smooth between. It uses only `+ - * /`, square root and floor, like all else that reaches a height.
3. **Climate first.** `rain`, `plain_k` and `wind` are mixed with the values of the entry by that weight. All that follows from them blends by itself: the snow line, the kind of forest, the storms.
4. **Ground second**, where grades are applied today. A port with thousands of parts still makes its own grades and roads from `data`. They are part of the same step.
5. **Plants and rocks last.** `sown` is a value of the surface like `sand`, so the page and the solid rocks read the same number.

An entry far away costs one comparison. The lookup goes through cells, so thousands of settlements are fine.

## Who reads it

| Reader | What it does |
| --- | --- |
| Terrain, contact, weather in Rust | Nothing special. They read the surface and the climate. |
| Ground and plants in the page | Nothing special. They read the values of each vertex. |
| Buildings | Entries of a kind that builds something, if they are within sight of the ship. |
| Loading | The same list. It asks for what is ahead before the ship is there. |
| Orbit view | Names, lights and level ground of the entries, from the same list. |
| A flight | Starts `near` an entry or at any latitude and longitude. |

## Adding something

| To add | Do this |
| --- | --- |
| A place, a shaped mountain, a fixed climate | One entry in the list of the planet. |
| A kind of place | One entry in the table of kinds, with the function that builds it and a check of its `data`. |
| A kind of ground, storm or cloud | One entry in its table. |
| A biome | Nothing, if the climate and the soil make it. For a name on maps, one row of the table of regions. |
| A planet | One file with its size, gravity, spin, air, sea, recipe and its list of places. |

## Files

`worlds/home.json` is the home planet with its places. Rust includes it when it is compiled and the page imports it, so both always have the same one. An online world stores the definition with its places at its start, as it stores the rest.

A flight names its world by `{ planet, seed, at }`. This replaces the theme, `port`, `town` and `globe`.

## Points of interest

The generator can propose places for a base or a city: near ore, in the heart of a rare biome, on level ground by the sea. A proposal is an entry with the kind `interest` and a score in `data`, without any other part. It changes nothing until somebody builds there.

## First users

1. The three spaceports, each on ground that suits it: Range 04 on temperate plains, the Frost terminal on snow, the Copper terminal in the red beds. A port keeps its layout files. Its `data` names the layout.
2. One example of each other part: a crater, a valley with fixed rain, a meadow without trees.
