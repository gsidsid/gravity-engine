# One planet with every climate

The wild flights of today land on seven small worlds, each with one climate. The globe is one recipe, `terra` in `crates/environment/src/planet/globe.rs`, with all of them on one planet. Add `globe=1` to a sandbox address to land there, for example `/sandbox.html?flight=dune&globe=1&at=25.86,-104.75`. The older worlds stay as they are, for old saves and for the ports.

A biome is a result, not a setting. The recipe makes the climate, the climate and the land make the values, and a material or a plant reads the values. Nothing may ask for the name of a biome. The names below are for people, maps and tests.

## From causes to values

1. **Warmth** falls from the equator to the poles along lines that wander by some hundred kilometres, and by 6.3 K for each kilometre of height.
2. **Rain** comes in belts: wet at the equator, dry near 25 degrees, wet again near 50, dry at the poles. The inside of a continent gets less.
3. **Wind** follows the same belts: trades from the east, westerlies, and easterlies at the poles.
4. **Mountains** stand in belts with plains between them. Volcanoes, sand seas, clay pans and layered red rock each have provinces of their own.
5. **Plants** share the ground by warmth and water. `Globe::need` is the moisture at which half of the fertile land is wood. It rises with warmth, because warm air takes back more water.

## Values

The table in [ground-values.md](ground-values.md) has the older values. These are new for each vertex, 0 to 1:

| Value | Meaning | Shader | Tile | `reading()` |
| --- | --- | --- | --- | --- |
| `iron` | Grey to rust red | `soil.x` | `earth[4k]` | `iron()` |
| `pale` | Dark basalt or peat to white salt, lime or quartz | `soil.y` | `earth[4k+1]` | `pale()` |
| `grain` | Clay 0, silt, sand 0.6, gravel 1 | `soil.z` | `earth[4k+2]` | `grain()` |
| `depth` | Bare ground to a metre of soil or peat | `soil.w` | `earth[4k+3]` | `depth()` |
| `pan` | Dried clay, level, without plants | `lasting.x` | `state[4k]` | `pan()` |
| `ice` | Glacier ice. The `snow` cover is lying snow | `lasting.y` | `state[4k+1]` | `ice()` |
| `sand` | Blown sand: dunes, sand sheets, beaches | `lasting.z` | `state[4k+2]` | `sand()` |
| `yearly` | Mean of the whole year, `200 + 127.5 * v` kelvin | `lasting.w` | `state[4k+3]` | `yearly()`, in kelvin |

The vertex attributes are `earth` and `state`. The surveys carry the same bytes as `soils`, first `earth` and then `state`. On the older worlds `iron`, `pale`, `grain` and `depth` have one value for the whole planet.

- Ground below 273 K in the yearly mean is frozen all year below its top. `kelvin` is a summer day.
- `prevailing({ theme, wind })` gives the direction of the wind that shapes snow and sand. `data.wind` is the wind of the chart, east and south in m/s.
- `Planet::climate_at(direction)` in Rust gives warmth, yearly mean, moisture and wind of the plains at any place, without the land.

## Kinds of land

`Surface::region` names a place. The share is that of 2,400 random places on seed 2026, without the sea. Warmth is that of a summer day.

| Kind | Share | Where | Ground | Plants | Weather |
| --- | ---: | --- | --- | --- | --- |
| Glacier | 5% | Cold and high, or near the poles | Blue ice, crevasses, dirt bands | None | Snow, spindrift |
| Snow field | 7% | Below 270 K with enough snow | Lying snow, sastrugi | None | Snow, spindrift |
| Polar desert | 5% | Below 279 K, moisture below 0.2 | Frost-sorted gravel, thin snow in hollows | Moss in cracks | Dry, strong wind |
| Dry tundra | 2% | Below 279 K, moisture 0.2 to 0.45 | Frozen gravel and silt, stone rings | Sedge, lichen, no trees | Light snow |
| Wet tundra | 4% | Below 279 K, moisture above 0.45 | Peat over frozen ground, polygons, pools | Sedge, moss, dwarf willow | Snow, drizzle |
| Bog | <1% | Below 286 K, wet hollows | Deep dark peat | Moss, sedge, few stunted trees | Mist, drizzle |
| Boreal forest | 4% | 279 to 286 K | Needle litter, grey soil | Dense conifers, clearings | Snow, rain |
| Broadleaf forest | 2% | 286 to 297 K | Deep brown soil, leaf litter | Closed crowns, ferns | Rain |
| Conifer rainforest | rare | 286 to 297 K, moisture above 0.82 | Moss over everything | Very tall conifers, ferns | Rain, fog |
| Prairie | 8% | Below 299 K, less water than wood needs | Deep dark soil | Closed grass, trees only along streams | Rain, thunder |
| Forest-steppe | rare | Between wood and prairie | Dark soil | Grass with groves | Rain, thunder |
| Steppe | <1% | Dry and cool | Pale soil between tussocks | Tussock grass, no trees | Wind |
| Cold desert | <1% | Dry, below 290 K | Gravel, salt | Scattered low shrubs | Wind, dust |
| Shrubland | 6% | Warm, half dry | Stony soil | Shrubs and grass, few trees | Dry, thunder |
| Savanna | 9% | Warm, wet part of the year | Red soil | Tall grass, single trees, groves | Thunder |
| Dry woodland | 1% | Warm, more water than savanna | Red soil | Open crowns over grass | Thunder |
| Tropical forest | 4% | Warm, moisture above 0.72 | Deep red clay | Closed crowns, several layers | Heavy rain |
| Swamp | <1% | Still water in low ground, above 286 K | Dark water, mud, tussocks | Cypress and mangrove in groves, reeds, duckweed, lilies, dead wood | Rain, mist |
| Bog | <1% | The same, 279 to 286 K | Dark water, peat | Alder, reeds, sedge | Mist |
| Lake | 1% | Still water deeper than 1.1 m | Open water | Reeds at the rim | As around it |
| Semi-desert | <1% | Edge of the deserts | Gravel and sand | Shrubs far apart | Dust |
| Stony desert | 17% | Dry | Gravel pavement, bare rock | Nearly none, a few in dry beds | Dust haze |
| Sand sea | 10% | Dry provinces with sand | Dunes, ripples | None on dunes | Blown sand, dust haze |
| Clay pan | 3% | Lowest ground of dry plains | Cracked clay, level to 1 in 200 | None | Dust haze |
| Red beds | 1% | Dry provinces with layered rock | Red ledges and scree | Nearly none | Dust |
| Lava field | <1% | Around volcanoes | Black basalt, no soil | None until rain has made soil | As around it |
| Alpine meadow, rock, scree | 7% | High or steep | Bare rock, fallen rock | Cushions and grass on ledges | Follows height |
| Beach | 1% | Within 6 m of the sea | Sand | None below the storm line | As around it |

## Still water

Where more rain falls than the air takes back, water stands in low ground all year (`planet/marsh.rs`). The ground is level at the height of that water and `pool` says how deep it is, so a swamp needs no second surface: the ground shader draws the water, its mirror image and what floats on it (`land/mere.ts`). `pool()` in `land/reading.ts` is -0.5 on dry ground, 0 at the edge and up to 1.5. Plants, dead wood and mist read it.

## Coasts

What a coast becomes follows from how hard its rock is, how much swell reaches it and how steep the land is (`planet/landform/coast.rs`).

| Coast | Where | Form |
| --- | --- | --- |
| Cliff | Hard rock in the open | A face of up to 42 m, a bench and fans of fallen rock at the foot, skerries before it |
| Beach | Between the others | A gentle bend of sand, two ridges of dunes behind it where the land is not steep |
| Tidal flat | Quiet water, or land that is almost level | Bars, creeks, and pools that the tide leaves |

The land changes only by its height above the sea, so each form follows the shore by itself. Worlds older than the globe keep `shore.rs`.

The colour of the sea follows the warmth of the coast (`inClimate` in `ocean/liquids.ts`): cold water is green and murky, warm water clear and blue.

## Check

`cargo run --release -p gravity-environment --example globe_map -- map.ppm 256 2026` draws a map of the kinds. With `find` as a fourth argument it samples random places at full detail instead, the second argument says how many, and prints the share and the cover of each kind, and the clearest places of each. `node scripts/anywhere.mjs measure 40 1 globe` in `apps/web` does the same for what is drawn.
