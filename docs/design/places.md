# Places made by hand

`crates/environment/src/planet/place.rs` reads the list. The home planet has its own in `worlds/home.json`.

The globe makes itself from causes. Sometimes a person wants to decide something: a spaceport here, a crater there, rain over this valley. Each such decision is one entry in a list that belongs to the planet. The entry says where it is, how far it reaches and what it changes. Everything else around it stays generated, and the two blend.

There is no other way to make an exception. Code that asks for the name of a port or a place is a fault.

## One entry

```json
{
  "id": "range-04",
  "kind": "spaceport",
  "name": "Range 04",
  "at": [45.3095, 118.4629],
  "area": { "round_m": 9000, "edge_m": 9000 },
  "climate": { "kelvin": 289, "moist": 0.55 },
  "light": { "strength": 1, "colour": [1, 0.82, 0.6], "width_m": 9000 },
  "data": { "layout": "alpine", "seed": 7 }
}
```

| Field | Meaning |
| --- | --- |
| `id` | Unique on the planet and never used again. |
| `kind` | A row of the table of kinds, `KINDS` in `apps/worker/src/planet/home.rs`. |
| `at`, `turn_deg` | Latitude and longitude in degrees, and the turn of its own axes, east towards south. |
| `area` | A circle (`round_m`), a box (`half_m`), or a box with round corners (both). It fades out over `edge_m`. |
| `order` | Where two entries overlap, the higher one is applied last. The default is 0. |
| `ground` | One of the shapes below. Without it the land stays as it is. |
| `climate` | `kelvin` (mean of a summer day at the height of the plains), `moist` (0 to 1) and `wind_m_s` (east, north). Snow, plants, storms and the name of the biome follow from them, so a biome is fixed by its climate. |
| `weather` | Factors on what the climate gives, 0 to 10: `clouds` (`low` with its steady rain, `middle`, `veil`), `storms` by the name of their kind, `fog`, `dust`. 1 or nothing is no change. A storm counts where it is born and then drifts with the wind for some kilometres, so storms need a wide area. |
| `sown` | How much of the generated `trees`, `grass` and `rocks` stays, 0 to 1. Without trees there is grass, without grass bare soil. |
| `light` | How its lights look at night from far away. |
| `data` | For the code of the kind only. |

`id`, `kind`, `at` and `area` are needed, the rest is not.

| `ground` | Effect |
| --- | --- |
| `{"level": {"height_m": 180}}` | One height. |
| `{"raise": {"by_m": -40}}` | The same land, higher or lower. |
| `{"mountain": {"height": 0.85}}` | How high mountains stand, as a share of the tallest on the planet. Valleys, crests, snow and scree form in it as in any other range. 0 makes a plain. |
| `{"crater": {"depth_m": 330, "rim_m": 80}}` | A bowl as wide as `round_m`, with a rim. |

## How it is applied

1. `Definition.places` holds the entries. `build` checks them and sorts them by `order` and `id`, so the order in the file has no meaning.
2. At a direction each entry has a weight: 1 inside its area, 0 beyond its edge, smooth between. Only `+ - * /`, square root and floor are used, as for all that reaches a height.
3. Climate first, then mountains, then the other shapes, then the grades and roads of a port, then plants and rocks.
4. Beyond its edge an entry changes nothing, not even in the last bit. A test holds that.

The index has cells of 1/32 of the radius, so thousands of entries cost no more than the few that are near.

`Planet::places().at(direction)` gives the entries at a place with their weights, and `weather_at(direction)` the mixed factors on the weather.

## Who reads it

Terrain, contact, weather, plants and stones need nothing special: they read the surface and the climate. The page imports the same file in `simulation/home.ts`. There `ports` lists the spaceports, `portOf(mission)` gives the one that a flight goes to, and `portSeen(world)` the one that shows from another chart.

A spaceport has a chart of its own around its `at`. Its buildings are solid and drawn on that chart, and its ground, grades and roads are the same from every chart within 60 km. Two ports need 150 km between them.

## Adding something

| To add | Do this |
| --- | --- |
| A shaped mountain, a crater, a fixed climate, a clearing | One entry of the kind `land` in `worlds/home.json`. |
| A spaceport | One entry of the kind `spaceport`. `data.layout` names one of the three sets of layout files, `data.seed` its surroundings. Pick rather level land about 180 m high. |
| A proposal for a base or a city | One entry of the kind `interest`, with a score in `data`. Nothing stands there until somebody builds. |
| A kind of place | One row in `KINDS`, with the function that checks its `data`. |
| A biome | Nothing, if climate and soil make it. For a name on maps, one line in `region` of `globe.rs`. |

After a change run `cargo test -p gravity-worker --features trajectory,contact,surface home`, build with `tools/wasm.sh` and look at it with `/sandbox.html?flight=meadow&at=LAT,LON`.

## Examples in the list

The wall of mountains east of Range 04 and its northern foothills are entries, and so is Verdigris Crater, 25 km north of the Copper terminal. The three spaceports fix their climate, so a change of the climate recipe never turns the Frost terminal green.

## Not yet

- Buildings of a port are drawn only on flights that go to it.
- The height of a port is fixed at 180 m, because its page code still uses that number.
