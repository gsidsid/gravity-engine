# Planets

Start with [a complete recipe and contact tests](../crates/environment/tests/planet.rs). The [Rust module](../crates/environment/src/planet) has no browser, graphics or game dependencies.

## Make a world

1. Set `Definition` version, seed, radius, rotation, relief, feature scale, water fraction, climate and air column. Keep the full recipe with the world. A seed alone cannot recover an edited recipe.
2. Give each `Grade` a stable ID, surface direction, footprint, elevation, shoulder and priority. Higher priority wins overlaps, then higher ID. Keep the building footprint inside the flat part. `build()` validates before publishing.
3. Sample `surface(direction)` in the rotating body frame. Use its continuous eight-channel vegetation, rock and snow weights for material blending. Use `observe(position, epoch_us)` for inertial air velocity, local weather and visibility. Lengths are metres, temperatures are kelvins.
4. Stream `TileKey` children on the six cube faces. For descent use `patch(center, axes)` and `relief(spacing, amplitude)`. A detail window samples the same signed lattice as `contact`. Preserve the mesh diagonal, transform to body coordinates and reject points outside coverage.
5. For water, validate a `Sea` and sample in local east/south metres at elapsed **seconds**. Use the higher of solid and water contact, including wave normal and vertical speed. Visual capillary waves do not change hull contact.

## Give it weather

Set `Definition.weather` to a [`Systems`](../crates/environment/src/planet/storm.rs) table. Without it a planet has only the wind, clouds and showers of its climate, and results stay as they were. `Systems::temperate(spacing_m)` is a table for an Earth-like planet.

- On a planet without a `globe` each biome lists the storms that it can form, each with odds and a range of severity from 0 to 1. A biome without an entry forms none.
- The biome under the centre when a storm starts decides its kind. The storm then drifts with the prevailing wind, so a dust storm can cross a coast.
- `placed` adds a storm at a chosen place and time, for a scenario or an event.
- A planet without air has no weather. Very thin air carries no liquid rain and little dust. The same snowstorm falls as rain in warm air.

A storm is computed from the seed, the place and the time in whole microseconds. Nothing is stored or stepped. Save only the definition.

| Call | Use |
| --- | --- |
| `observe(position, epoch_us)` | Air and [`Weather`](../crates/environment/src/planet/weather.rs) at one point: wind, gust strength, rain and snow in mm/h, dust in kg/m³, visibility, cloud, storm kind, severity from 0 to 1 and the same as a level from `calm` to `extreme` |
| `storms(direction, reach_m, epoch_us)` | Storms nearby, with centre, radius, top, age and velocity, for a radar, a forecast or distant clouds |
| `lightning(direction, reach_m, from_us, until_us)` | Flashes in up to one minute. They do no damage |
| `ground_weather(direction, epoch_us, sun_w_m2)` | Wet ground from 0 to 1 and depth of fresh snow. It samples 32 times, so call it per place and not per ship. `sun_w_m2` is the sunlight that dries it |

The browser worker returns the last three together from `outlook`. Weather does not change the collision mesh.

### Weather from the climate

A definition with a `globe` has a climate for every place, and needs no table. A new kind of land or another planet then brings numbers, not code:

1. `climate_at` gives the usual warmth, moisture and wind of a place.
2. [`sky.rs`](../crates/environment/src/planet/sky.rs) adds the season and the passing highs and lows, which are 0.17 radii across. That gives the wind, humidity, cloud cover, rain or snow and fog of the day, and with the table of storms the odds of each kind. The seasons come from `seasons` of the definition ([`season.rs`](../crates/environment/src/planet/season.rs)): the lean, the length of the year, the eccentricity and when the planet is nearest to its star. They move the warmth and the tropical rains. The home planet leans like the Earth and has a year of 156 days of eight hours. Without `seasons` a globe has the lean and the year of the Earth on a circle. In the cold season snow lies above a line that follows the usual warmth of a place a month before (`Pack` in [`storm.rs`](../crates/environment/src/planet/storm.rs)). A flight with `&day=78` starts that many turns of the planet after midsummer in the north, and a year of the home planet has 1,096.
3. [`dust.rs`](../crates/environment/src/planet/dust.rs) lifts dust where the ground is dry and loose.
4. [`layers.rs`](../crates/environment/src/planet/layers.rs) says which clouds stand over the place, several at a time.

On a globe the ground brakes the wind in the lowest 400 m: forest a lot, snow, sand and water little. `ground_wind_m_s` is that wind ten metres up, wherever the weather is asked. Take it for whatever lies on the ground, such as blowing snow and dust.

Everything runs smoothly in place and time, and a drawing reads it only from `Weather`. Cloud has no list of types:

| Field | Meaning |
|---|---|
| `cloud`, `cloud_base_m`, `cloud_top_m`, `cloud_kg_m3` | Low cloud: cover, heights, water |
| `convection`, `cloud_cell_m`, `cloud_shear_m_s` | From a flat sheet at 0 to towers at 1, the size of its groups, its lean |
| `rolls`, `anvil`, `wave` | Long rolls along the wind, the flat head of a storm, lenses behind mountains |
| `middle` | Second layer at 3 to 4 km: `convection` 1 is a mackerel sky, 0 a grey sheet ahead of rain |
| `veil`, `cirrus` | Even sheet of high ice with a halo, and wisps |
| `fog`, `fog_top_m` | Thickness and depth of fog on low ground |

A new kind of storm is one entry in [`storms.json`](../crates/environment/src/planet/storms.json), or in `Definition.weather.kinds` for one planet only:

```json
{ "name": "ember", "blows": "along", "wind_m_s": 40, "gusts_m_s": 5,
  "dust_kg_m3": 1e-3, "cloud": 0.6, "top": 0.4, "odds": 0.2,
  "needs": [{ "of": "loose", "from": 0.2, "to": 0.6 }], "severity": [0.8, 1] }
```

`needs` says where and when it forms. Each one rises smoothly from `from` to `to`, and `of` is `warm`, `moist`, `low` (from a high at -1 to a low at 1), `wind` or `loose` ground. The fields are explained in [`kinds.rs`](../crates/environment/src/planet/kinds.rs).

`cargo run --release -p gravity-environment --example weather_map -- OUT.ppm` prints a year's weather for each kind of land.

## Another gas, another rain

Set `Definition.medium` for a planet that is not like Earth. Without it the air is Earth's and water rains. The numbers are in [`medium`](../crates/environment/src/medium.rs).

```rust
let titan = Medium::new(Gas::NITROGEN, Some(Substance::METHANE), 1.352, &air.layers[0]);
```

- `gas` sets the pressure, the heat that air carries to a ship and the heat of entry.
- `condensate` is the one substance that rains, snows, freezes on a ship and dries. Its melting point decides between rain and snow. Its triple point pressure decides whether it can be liquid. Air above its boiling point has no cloud, rain or snow. With `None` the sky stays clear and storms bring only wind and dust.
- `Medium::new` derives the speed of rain and snow and the air needed to lift dust from the gravity and the air at the ground. You can also set them yourself.

`rain`, `snow`, `ice` and `water` in other names then mean that substance. `rain_mm_h` is a depth of its liquid.

Air, nitrogen, carbon dioxide, water and methane are built in. [Tests](../crates/environment/tests/worlds.rs) run an airless world, Mars, Titan and an invented hot dense world with the same code.

Limits: one substance for each planet. Biomes, plants and cloud height still follow Earth's temperatures. Radiation from a hot shock layer is not included. Still air thicker than Earth's cools and heats a parked ship no faster than Earth's. A ship that flies between planets carries its ice over as the new planet's substance.

## Heat, ice and water on a ship

[`skin`](../crates/environment/src/skin.rs) computes what the air does to each part of a hull. Describe a part as a `Patch` with its position, normal, area and edge radius, and the air as a `Flow`.

- `Patch::load` gives the heat path and the force. Heat flows toward the temperature of air brought to rest, so the same law cools a ship at low speed and heats it on entry. It is an engineering estimate and does not resolve shocks between parts. Call `Flow::in_medium` and `Patch::surface_in` on a planet with its own `medium`.
- `Frost::advance` grows ice from cloud droplets and freezing rain, settles snow on upward faces, wets the skin in rain and removes all three by melting, airflow, drying and boiling. A skin above the boiling point at the local pressure sheds a film within seconds. Drying depends on sunlight, humidity, temperature and speed. Store `Frost` per part.

Ice adds no weight and does not reduce lift. Water does not run between parts.

## Fly the result

[World recipes and wire format](../apps/worker/src/planet.rs) serve [flight physics](../apps/worker/src/descent.rs) and the [visual worker](../apps/web/src/sandbox/view/landscape.worker.ts). The sandbox uses the +X equatorial site with east +Y, up +X and south −Z. [Settlement recipes](../apps/worker/src/planet/settlement.rs) select the Range, Frost or Copper apron. Store each structure as `[east, south, halfWidth, halfDepth, roofAboveApron]` in its layout file. Rebuild the worker after editing a survey.

`site_plan(JSON.stringify(world))` returns version 1 with the authored `central` list and procedural `districts`. Each district supplies its own `base` elevation, seed and list of blocks in absolute chart coordinates. The flight solver sweeps against the same rectangles that the cockpit plots. Match each pad edge to an interior mesh row and test custom seeds for pavement leaks.

Add an approach in [worlds.ts](../apps/web/src/sandbox/simulation/worlds.ts). Test the seam after a detail swap, a shallow crossing, a missed approach and a restore. The example streams detail inside one roughly 41 km landing region. It rejects low flight outside that region. Traffic, stones and plants are visual. The port uses conservative collision envelopes.

```sh
cargo test --locked -p gravity-environment --test planet --test storms --test worlds --test wing --test skin
GRAVITY_WASM_PROFILE=release tools/wasm.sh
node --test --test-concurrency=1 apps/web/scripts/{planet,port,navigation}-checks.mjs apps/web/src/sandbox/land/field.test.mjs
```
