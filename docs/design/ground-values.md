# What a place tells a material or a plant

A material, a plant, a stone or a sound asks the ground what it is like at a place. It never asks for the name of a theme. One planet has a desert next to a marsh, and every border between them must blend on its own.

## The values

| Value | Range | Meaning | Shader | Script |
| --- | --- | --- | --- | --- |
| `moist` | 0 to 1 | Water that roots can reach over a year | `biome.x` | `climate[4k]` |
| `rock` | 0 to 1 | Share of bare rock | `biome.y` | `climate[4k+1]` |
| `kelvin` | 200 to 327.5 | Mean temperature of a summer day at the ground | `biome.z` | `climate[4k+2]` |
| `trees` | 0 to 1 | Share under trees | `biome.w` | `climate[4k+3]` |
| `meadow`, `forest`, `riparian`, `steppe` | 0 to 1 | Plant cover | `green` | `pasture` |
| `scrub`, `desert`, `snow`, `stone` | 0 to 1 | The other cover. All eight add up to 1 | `dry` | `arid` |
| slope | 0 to 1 | `n.y` is 1 on level ground | `n` | `normal` |
| `crest` | −1 to 1 | A gully bed, or a spur | none yet | `crest` |
| `uplift`, `face`, `loose` | 0 to 1 | High in a range, a scarp face, ground under fallen rock | none yet | `shape` |
| `pool` | −0.5 to 1.5 | Metres of still water, below 0 on dry ground | `pooled` | `pool()` |
| height above the sea | metres | Exists only where `SHORE` is defined | `p.y-SHORE` | `h - data.sea` |
| `iron` | 0 to 1 | Grey rock and soil to rust red | `soil.x` | `earth[4k]` |
| `pale` | 0 to 1 | Dark basalt or peat to white salt, lime or quartz | `soil.y` | `earth[4k+1]` |
| `grain` | 0 to 1 | Clay, silt, sand, gravel | `soil.z` | `earth[4k+2]` |
| `depth` | 0 to 1 | Bare ground to a metre of soil or peat | `soil.w` | `earth[4k+3]` |
| `pan`, `ice`, `sand`, `yearly` | 0 to 1 | Dried clay, glacier ice, blown sand, warmth of the whole year | `lasting` | `state` |
| wetness now, fresh snow now | 0 to 1, metres | Weather of the last hours | not in every shader yet, ask before you guess | `ground_weather` |
| wind | m/s | Prevailing wind, and the shared air flow around ships | `prevailing` | `wind` |

`earth` and `state` have a value for each vertex on the globe, see [biomes.md](biomes.md). On the older worlds the four numbers of `earth` are the same everywhere.

## Rules

1. Do not add a theme name, in a script, a `#define` or a list. The name stays only in the style of a port.
2. Turn a value into a look with a smooth curve, not a threshold that draws a line.
3. Use the cause. Snow lies where `snow` says so, not where it is cold. Red ground comes from `iron`, not from `desert`.
4. If the value that you need is missing, ask for it. Do not guess it from another one, or two authors will guess differently.
5. The result depends only on the values, the seed and the position in the world. The camera and the middle of the survey must not change it.
6. Plants use `rivals` in `genesis/settle.ts`, which asks every kind how well it does. A new kind needs a genome and no place in a list.

## Replace a name

| Old | New |
| --- | --- |
| `GLACIAL` | `dry.z` for lying snow, `smoothstep(276.,268.,biome.z)` for frozen ground |
| `DESERT` | `dry.y`, and `earth` for the colour and grain of sand |
| `BADLANDS` | `soil.x` for red beds, `dry.w` for bare stone |
| `WOODLAND` | `biome.w` for ground under trees, `green.y` for forest soil |
| `MEADOW` | `green.x` |
| `MARSH` | `green.z` and `biome.x` for wet soil, `SHORE` for the edge of the water, `soil.w` for peat |

`#define`s that switch a feature on for cost, such as the texture of light under trees, are fine when the survey decides: turn it on when any place in the survey has trees.

## Check

`node scripts/anywhere.mjs measure` in `apps/web` measures 280 random places on six old planets and on the globe. `pictures` shows 49 of them. To test a border, open `/sandbox.html?flight=alpine&at=LATITUDE,LONGITUDE` where two kinds of cover meet.
