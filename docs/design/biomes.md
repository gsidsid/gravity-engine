# One planet with every climate

The globe is one recipe, `terra` in `crates/environment/src/planet/globe.rs`. It has a radius of 1,000 km, 9.81 m/s² at the surface, a day of eight hours and the air of the Earth. Every wild flight lands on it, for example `/sandbox.html?flight=dune&at=23.54,-115.88`. Without `at` a flight goes to a place from the list in `simulation/worlds.ts`. The flight pages of the three ports still use older worlds, and `globe=0` opens those for old saves.

Climates and continents follow the radius. Single mountains, dunes and rivers keep their real size. In Rust the size is `definition().radius_m`. In the page `simulation/body.ts` has it: `RADIUS`, `mu` and `spin` are those of the current flight, so never copy them into a constant.

A biome is a result, not a setting. The recipe makes the climate, the climate and the land make the values, and a material or a plant reads the values. Nothing may ask for the name of a biome. The names below are for people, maps and tests.

## From causes to values

1. **Warmth** falls from the equator to the poles with the square of the sine of latitude, along lines that wander, and by 6.3 K for each kilometre of height. The yearly mean at sea level is 299 K at the equator and 257 K at the poles. A summer day is warmer than that by what the tilt gives.
2. **Rain** comes where air rises. It rises where the sun stands highest, sinks dry on both sides of that, and rises again where it meets the cold. The tilt moves this belt north and south through the year, so the equator is wet, savanna lies where the rain comes for part of the year, and deserts lie beyond. The wind then carries water inland: mountains take it on their windward side, and the land behind them stays dry.
3. **Wind** follows the same belts: trades from the east, westerlies, and easterlies at the poles.
4. **Mountains** stand in belts with plains between them. Sand seas, clay pans and layered red rock each have provinces of their own. Belts have an age. Where one still rises it is steep and high. Where it has stopped and little rain falls, `Land::planed` wears it down to a long gentle plain with single hills (`landform/hill.rs`): each has a hollow foot and a steep head that is a peak or ends level in a hard bed. Beds 26 m thick come out of those slopes as ledges.
5. **Fire** comes up in two ways (`planet/fire.rs`). Nine hot spots each leave a chain of wide shields of runny lava, young and black at one end, old and green at the other. Arcs of steep cones follow the mountain belts at a set distance. `Planet::fire_at(direction)` gives how crowded, how old and how runny the volcanoes of a place are.
6. **Plants** share the ground by warmth and water. `Globe::need` is the moisture at which half of the fertile land is wood. It rises with warmth, because warm air takes back more water.

## Seasons

`Definition.seasons` (`planet/season.rs`) has the tilt, the length of the year, the eccentricity of the orbit and when the planet is nearest to its star. The tilt sets how far summer differs from winter and how far the rains travel, so it shapes the deserts and forests as well as the weather of a day. The home planet leans by 23.44 degrees and has a year of 52 days. A globe without `seasons` keeps the older climate.

## Ice

`planet/polar.rs` turns warmth into ice, and nothing asks for the latitude. `Planet::sea_ice(direction)` gives how much of the sea is covered and how thick that ice is. Polar land with cold summers lies under an ice sheet, up to 1.3 km thick, that thins towards its edge and ends at the sea in a cliff. Only mountains higher than the sheet stand out of it.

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

| `lava` | Lava or cinders that no soil covers yet | `fired.x` | `burnt[4k]` | `lava()` |
| `rough` | Smooth, ropy lava 0 to torn blocks 1 | `fired.y` | `burnt[4k+1]` | `rough()` |
| `ash` | Share of the lava that is loose cinders and ash | `fired.z` | `burnt[4k+2]` | `ash()` |
| `heat` | Warm ground: steam and sulfur | `fired.w` | `burnt[4k+3]` | `heat()` |

The vertex attributes are `earth`, `state` and `burnt`. The surveys carry the same bytes as `soils`, in this order. On the older worlds `iron`, `pale`, `grain` and `depth` have one value for the whole planet.

- Ground below 273 K in the yearly mean is frozen all year below its top. `kelvin` is a summer day.
- `prevailing({ theme, wind })` gives the direction of the wind that shapes snow and sand. `data.wind` is the wind of the chart, east and south in m/s.
- `Planet::climate_at(direction)` in Rust gives warmth, yearly mean, moisture and wind of the plains at any place, without the land.

## Kinds of land

`Surface::region` names a place. The share is that of 6,000 random places on seed 2026, without the sea. Warmth is that of a summer day.

| Kind | Share | Where | Ground | Plants | Weather |
| --- | ---: | --- | --- | --- | --- |
| Glacier | 8% | Cold and high, or near the poles | Blue ice, crevasses, dirt bands | None | Snow, spindrift |
| Snow field | 1% | Below 270 K with enough snow | Lying snow, sastrugi | None | Snow, spindrift |
| Polar desert | rare | Below 279 K, moisture below 0.2 | Frost-sorted gravel, thin snow in hollows | Moss in cracks | Dry, strong wind |
| Dry tundra | <1% | Below 279 K, moisture 0.2 to 0.45 | Frozen gravel and silt, stone rings | Sedge, lichen, no trees | Light snow |
| Wet tundra | 1% | Below 279 K, moisture above 0.45 | Peat over frozen ground, polygons, pools | Sedge, moss, dwarf willow | Snow, drizzle |
| Boreal forest | 5% | 279 to 286 K | Needle litter, grey soil | Dense conifers, clearings | Snow, rain |
| Broadleaf forest | 12% | 286 to 297 K | Deep brown soil, leaf litter | Closed crowns, ferns | Rain |
| Conifer rainforest | <1% | 286 to 297 K, moisture above 0.82 | Moss over everything | Very tall conifers, ferns | Rain, fog |
| Prairie | 8% | Below 299 K, less water than wood needs | Deep dark soil | Closed grass, trees only along streams | Rain, thunder |
| Forest-steppe | rare | Between wood and prairie | Dark soil | Grass with groves | Rain, thunder |
| Steppe | rare | Dry and cool | Pale soil between tussocks | Tussock grass, no trees | Wind |
| Cold desert | rare | Dry, below 290 K | Gravel, salt | Scattered low shrubs | Wind, dust |
| Shrubland | 5% | Warm, half dry | Stony soil | Shrubs and grass, few trees | Dry, thunder |
| Savanna | 9% | Warm, wet part of the year | Red soil | Tall grass, single trees, groves | Thunder |
| Dry woodland | 4% | Warm, more water than savanna | Red soil | Open crowns over grass | Thunder |
| Tropical forest | 2% | Warm, moisture above 0.72 | Deep red clay | Closed crowns, several layers | Heavy rain |
| Swamp | 4% | Still water in low ground, above 286 K | Dark water, mud, tussocks | Cypress and mangrove in groves, reeds, duckweed, lilies, dead wood | Rain, mist |
| Bog | 2% | The same, 279 to 286 K | Dark water, peat | Alder, reeds, sedge | Mist |
| Lake | 3% | Still water deeper than 1.1 m | Open water | Reeds at the rim | As around it |
| Semi-desert | 1% | Edge of the deserts | Gravel and sand | Shrubs far apart | Dust |
| Stony desert | 20% | Dry | Gravel pavement, bare rock | Nearly none, a few in dry beds | Dust haze |
| Sand sea | 6% | Dry provinces with sand | Dunes, ripples | None on dunes | Blown sand, dust haze |
| Clay pan | 1% | Lowest ground of dry plains | Cracked clay, level to 1 in 200 | None | Dust haze |
| Red beds | 1% | Dry provinces with layered rock | Red ledges and scree | Nearly none | Dust |
| Lava field | 1% | On and between volcanoes | Ropy or blocky basalt, lava tubes, columns in walls | None until rain has made soil, sooner where it is warm and wet | As around it |
| Ash field | <1% | Cinder cones, plains around stiff volcanoes | Black ash and cinders, red where they fell hot | Single pioneers | As around it |
| Alpine meadow, rock, scree | 7% | High or steep | Bare rock, fallen rock | Cushions and grass on ledges | Follows height |
| Beach | rare | Within 6 m of the sea | Sand | None below the storm line | As around it |

## Still water

Where more rain falls than the air takes back, water stands in low ground all year (`planet/marsh.rs`). The ground is level at the height of that water and `pool` says how deep it is, so a swamp needs no second surface: the ground shader draws the water, its mirror image and what floats on it (`land/mere.ts`). `pool()` in `land/reading.ts` is -0.5 on dry ground, 0 at the edge and up to 1.5. Plants, dead wood and mist read it. Under trees the water keeps to winding creeks between banks just under half a metre high (`banks`), and trees stand on the banks. Only kinds that breathe through their foot stand at the edge.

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

`cargo run --release -p gravity-environment --example globe_sites -- 12000 8` finds landing places of each flight and sites for the ports. A change to the climate moves all kinds of land, so pick them again: `simulation/worlds.ts`, `worlds/home.json` and the places in the tests. `globe_map -- map.ppm 1600 look` draws the planet in natural colours, with a view down on each pole. `cargo run --release -p gravity-environment --example globe_map -- map.ppm 256 2026` draws a map of the kinds. With `find` as a fourth argument it samples random places at full detail instead, the second argument says how many, and prints the share and the cover of each kind, and the clearest places of each. `node scripts/anywhere.mjs measure 40 1 globe` in `apps/web` does the same for what is drawn.
