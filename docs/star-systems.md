# Star systems from data

One file of settings makes a whole system: the star, its planets and moons, rings and belts. Write the file by hand, or let a seed write it and then edit it. What you leave out follows from the rest.

```sh
cargo run --release -p gravity-cosmos --example system -- examples/systems/sol.json
cargo run --release -p gravity-cosmos --example system -- seed:7 home
cargo run --release -p gravity-cosmos --example system -- seed:7 home settings > my.json
```

The first prints our solar system as a table. The second makes a system with a planet for life. The third writes its settings file. `json` in place of `settings` prints every derived value.

## What seeds reach

`census` counts the kinds of bodies and the features of the ground over many seeds:

```sh
cargo run --release -p gravity-cosmos --example census -- 150
```

A feature of our own system with a count of 0 hangs on a value set by hand. So the generator also makes small frozen dwarfs beyond the giants, some with a twin (Pluto and Charon), a giant that others flung outwards (Neptune), dwarfs that a giant caught and that now run backwards (Triton), and planets with deep seas that formed among the ice and drifted in.

## The steps

| Step | Takes | Gives | Where |
| --- | --- | --- | --- |
| Star | Mass, age | Stage, class, brightness, size, colour temperature, where water stays liquid, where ice was solid | `factory/star.rs` |
| Place | Star, distance | Light, temperature of a bare ball, the light that strips air, zone | `Place` in `factory/planet.rs` |
| Limits | Place, mass | Kinds that can exist here, the most air that stays, whether water and life can | `Limits` |
| Planet | Settings within the limits | Everything the ground step needs: radius, gravity, day, tilt, air by gas, temperatures, liquid, ice, craters, activity | `Body` |
| World | One `Body` | Ground, seas, air, clouds, haze, dust and storms. Minerals come next. The home planet has its own, see [one planet with every climate](design/biomes.md) | `factory/ground.rs` |
| Field | Belts and rings | Extent, ice and temperature | `Made::fields` |

A moon goes through the same steps as a planet, with its planet as host for its tides.

## Kinds and climates

`kind` says what the bulk is: `iron`, `rock`, `ocean`, `ice`, `gas_dwarf`, `ice_giant` or `gas_giant`. `climate` is the state of the surface, and nobody sets it. It follows from place, mass and air:

| Climate | Meaning | Example |
| --- | --- | --- |
| `gas` | No ground | Jupiter |
| `molten` | Seas of rock | Worlds next to their star |
| `airless` | Craters, dust, black sky | The Moon |
| `thin` | A trace of air | Mars, Pluto |
| `greenhouse` | Hot under thick air | Venus |
| `dry` | Air without open water | |
| `temperate` | Air and open water | The Earth |
| `frozen` | Air over frozen water | |
| `cryogenic` | Cold enough for liquid methane or nitrogen | Titan |
| `foreign` | Warmer, with seas of ammonia, carbon dioxide, ethane or sulfur | |

## Stock

`stock` says what a body was born with more of than its neighbours. Air, seas and ground all follow from it, so it is what makes a world foreign. Leave it out for a usual mixture. The generator gives one to about half of the larger planets. In a system with more carbon than oxygen, most planets get carbon.

| Stock | Air | Ground |
| --- | --- | --- |
| `carbon` | Carbon monoxide, methane, brown smoke | Tar, graphite, pale carbides |
| `hydrogen` | Thick hydrogen and helium with methane, green or blue. It keeps far planets warm | Grey and green rock without rust |
| `sulfur` | Sulfur dioxide, yellow haze, clouds of acid and sulfur | Yellow and brown, seas of sulfur between 385 and 700 K |
| `chlorine` | Yellow-green | Salt and rust, green water |
| `ammonia` | Ammonia and nitrogen, orange smoke | Violet and pale |
| `steam` | Water vapour where seas boiled | Pale clay |

What is too much for the warmth of a body snows out, so very cold ones have thinner air. The shares are guesses that keep within chemistry, not measurements.

## Sky

`factory/sky.rs` writes a `Veil` into the definition, for air of 5,000 Pa and more:

- **Clouds.** Every vapour rises, cools and condenses at the height where the air can hold no more of it. So one planet can have several decks, each with its substance, base, top, temperature, mean cover, depth and colour, and whether its rain reaches the ground. The substances are constants in `gravity_environment::medium`: water, ammonia, methane, ethane, nitrogen, carbon dioxide, sulfuric acid, sulfur, salt and rock.
- **Haze.** Sunlight makes smoke from methane, cream to brick red, and yellow smoke from sulfur gases where the air above is cold. Oxygen burns it and rain washes it out. How much is left differs more between worlds than their gases do, so some skies are clear and some closed. Smoke far up is a line of its own around the planet, as on Titan and Pluto.
- **Winds.** `Flow` holds the belts, which follow from spin and size, and the round storms, which need spin, warmth and a sea. On a slow planet smoke gathers over the pole that has winter. On a quick one the poles are clear.
- **Dust.** Storms on dry ground without a sea. Now and then one covers the planet.
- **Aurora.** A ring around each magnetic pole at night, from a molten core that turns and the wind of the star. Oxygen shines green, nitrogen violet, carbon dioxide blue, hydrogen red.
- **Heat.** From 750 K at the star on, vapour of metals makes the air dark and blue. Over ground of more than 1,000 K a red glow leaks through.
- **Gas.** It scatters blue light as its molecules do. Methane swallows red light, chlorine blue.

The Earth comes out half under water clouds, Venus closed under acid from 56 km up, Titan orange. `Veil::cloudy`, `hazy`, `dusty` and `aurora` say what is over a place, and `Veil::over` gives the colour from above. The game does not draw it yet. The example `ground` does, and `BARE=1` takes it away to show the land.

## One side always lit

A planet locked to its star gets a `Facing` in its definition: the warmth under the star and on the far side, where thick air evens out the two. The star stands over longitude 0, latitude 0. So a sea can lie open there while the rest is ice, clouds gather over it, lava can stay liquid on one side only, and on small worlds water or carbon dioxide ends up as frost on the side that never sees light. Rock and salt boil off by day and make clouds at night.

Lava shines by itself (`Brine::glows_k`): the hottest part is open, and towards the shore plates of crust close it, with light in the cracks.

`cargo run --release -p gravity-cosmos --example census -- 200 names` counts how many bodies of random systems have each of these, and names some to look at.

## Seas

`Body::sea` is the share of the ground under the liquid that is stable there. The ground step sinks the land until that much of it lies under zero height. `History::sea` holds the colour of the liquid and where it freezes. Its floor shows through where it is shallow, and its ice is pale with broken edges.

`History::lands` says how land and sea are spread, so that no two worlds share their kind of coast:

| Field | Low | High | Follows from |
| --- | --- | --- | --- |
| `many` | One great land | Thousands of islands | Plates gather land. A still crust has only swells |
| `ragged` | Round shores | Bays within bays | Plates |
| `chains` | -1: straits between lands | 1: arcs of islands | Plates grow arcs. Rain eats ice along cracks |
| `bent` | Straight | Winding | Plates |
| `lean` | Land everywhere | Land on one side | Chance. Where little liquid is, it gathers at one pole, as on Titan |

## Set something by hand

Any optional field of `BodySettings` replaces what the rules would choose. A value outside `Limits` is refused with the reason. To keep it, say why in `because`:

```json
{ "name": "Ember", "mass_earth": 0.02, "orbit": { "distance_km": 5.8e7 }, "kind": "ice",
  "because": "A comet core that arrived a thousand years ago" }
```

The exception is then listed in `Body::exceptions`. A changed body never changes its neighbours: each draws from its own stream of the seed.

## Rules in use

- **Star.** Brightness follows mass, and grows over the steady life: the Sun began with 0.7 of its light of today and will end near 1.9. After it come subgiant, giant, and white dwarf, neutron star or black hole by mass.
- **Water zone.** From recent Venus to early Mars in Kopparapu and others, [2014](https://arxiv.org/abs/1404.5292).
- **Air.** Escape speed to the fourth power over the light that strips air, after the cosmic shoreline of Zahnle and Catling, [2017](https://arxiv.org/abs/1702.03386). The two thresholds are fitted to our solar system: Mars and Ganymede lie between them, Titan and Triton above, the Moon and Mercury below.
- **Warmth.** One layer of infrared depth, fitted to Venus, Mars and Titan. Where there are seas, rain and volcanoes hold carbon dioxide at the level that keeps them liquid, up to 7 bar.
- **Spin.** The time in which tides stop a body, against the age of the star. An orbit with an eccentricity over 0.1 gives three turns in two orbits, as Mercury.
- **Tilt and seasons.** Most axes lean a little, and one planet in ten was knocked over by a late blow, unless `tilt_deg` says otherwise. Tides stand the others upright. A moon near its planet leans as the planet does, a far one follows the orbit around the star (Laplace). `Seasons::light` gives the sunlight by latitude and time of the year, and `yearly` its mean, from tilt, `eccentricity` and `near_phase`. The warmth of equator and poles follows from it. Beyond 54 degrees of tilt the poles are the warmer ones.
- **Heat from below.** What is left from the start by mass and age, plus tides. Io comes out active and the Moon dead.

They sort worlds well and are not a climate model. With orbit, mass and kind alone, all 13 bodies in the test get their true climate, and every radius is within 20%. Temperatures of the full file are within 10% for 10 of the 13. Io is 12% off, Triton and Pluto about 20%.

## Scale

Everything is worked out at true size and shrunk last, so light, warmth, air and gravity at the ground stay true. `scale` in the settings holds four numbers:

| Setting | Default | Effect |
| --- | --- | --- |
| `bodies` | 1/6.371 | Radii of planets and moons. The Earth gets 1,000 km, the Moon 273 km |
| `stars` | 1/50 | Radius of the star. With 1/50 the Sun stays wider than Jupiter |
| `orbits` | 1/50 | Distances from the star. Equal to `stars`, so the Sun looks as wide as it really does. At 3 g all the way, the closest trip to Mars takes 4 hours |
| `moons` | 0.75 | Distances of moons and rings, in radii of the planet, are raised to this power |

- A day that is not locked shrinks by the square root of `bodies`: 24 hours become 9.5. The spin then takes the same share off the weight as on the real planet.
- A year shrinks by `orbits^1.5 / stars`, so an Earth year is 52 days.
- The generator raises `orbits` for small stars, whose planets lie close, until each body has room.

## Giants

`Made::giant` gives a planet without ground its clouds: a `gravity_environment::giant::Giant`, whose `colour` and `glow` answer for any place on it. Draw one with `cargo run --release -p gravity-cosmos --example giants -- examples/systems/sol.json Jupiter OUT.ppm`.

| Look | Comes from |
| --- | --- |
| Number of bands | Spin, size and wind, after [Rhines](https://doi.org/10.1017/S0022112075001504). Less heat means less friction and faster wind, so cold planets get few wide bands |
| Clouds on top | Warmth: blue methane under 80 K, brown and cream ammonia to 170 K, white water to 350 K, then clear deep blue, dark sodium at 1,000 K, rock clouds over 1,400 K |
| Contrast, folds, storms | Heat from below, which falls with age and grows with mass. A planet that was knocked over has lost it: Uranus |
| Haze | Warmth over gravity, so light planets are veiled: Saturn. Some between 230 and 750 K have yellow sulfur haze |
| Own light | Over about 900 K. A locked one has a hot side whose middle the winds carry east |
| Great storm, corners around the poles, red tar | Chance, more likely with heat from below or quick spin |

Not yet: drawing them in the game, clouds that drift, flight into the air.

## Ground

`Made::ground` turns any body but a giant into a planet `Definition`, the same type that the home planet uses. So flight, contact and weather need nothing new. Each process is on only where the body allows it:

| Process | Follows from |
| --- | --- |
| Craters | `craters` of the body. The largest are a fifth of its radius. Air burns up the small ones. Wide ones are rare and most are worn. Ice slumps sooner than rock, so its craters are shallow (6 km wide ones begin to on Charon, 2.5 km on Ganymede). Rims never cross: a larger crater keeps its surroundings clear, and only much smaller ones may lie on its floor |
| Old basins | On rock with old ground, and on ice so cold that nitrogen lies on it. The widest impacts of all, gathered on one side (`Basins`). Lava or nitrogen ice filled them, so those plains are low, smooth and young: the dark plains of the Moon, the bright heart of Pluto. Lava also ran over the rims into the land between and into old craters at its shore, in many flows with different shares of iron. Nitrogen ice is stiff and stays in its bowl |
| A renewed side | Meltwater, mud, lava or snow made half of the ground anew (`Renewed`): on ice moons that were molten once, where rivers ran, and on ice that still moves. It lies lower and has few craters |
| A torn belt | The sea inside a once molten ice moon grew as it froze, and the crust tore open along the edge of its renewed side: Charon |
| Lava plains | `activity`, on rock without basins. In some regions lava filled the low land, and only later craters mark it |
| Bright rays | Young craters without wind or frost |
| Volcanoes | `activity` over 0.2. Io has many and no craters, Mars a few great shields with lava flows, the Moon none |
| Faults | Kind and `activity`: canyons with ledges and side canyons on Mars, wrinkles and winding lava channels on the Moon, scarps on Mercury, long cracks between double ridges on Europa, the same under frost on Triton, bright cliffs on Dione. Each is a line of its own with two ends |
| Dimples | A net of ridges around hollows, where the body is colder than 65 K and still warm inside. Large moons that run backwards were caught, which melted them not long ago: Triton |
| Brightness | `albedo`, on ice. If not given, it follows from heat inside, tides and the snow of a sister with geysers: Enceladus and its neighbours. Dark ice near the Sun is brown. Young craters show bright on dark ground: Callisto |
| Bright lanes | Ice kneaded by tides in a lock with a sister, but not enough to melt. Straight bands of ridges at all angles cut each other off and leave blocks of old dark land, on small bodies few and wide: Ganymede, Ariel, Miranda |
| Giant crater | Small ice bodies with old ground. One impact nearly broke them: Mimas |
| Crust | Airless rock. Over 950 K lava under black skin with glowing cracks, on the day side if it is locked. Below 400 K with strong tides sulfur: Io. Between 290 and 600 K with enough gravity, often rust around white basins of dried seas. Hot or active basalt, now and then carbon, else grey dust |
| Plains of ice | Colder than 65 K with a trace of air, and quiet inside: nitrogen ice fills the low land: Pluto |
| Stains | Red tar in a belt on such a planet, and at the poles of its moon: Pluto, Charon. Dark dust on the side that flies ahead, on an outer moon of a giant: Iapetus. Sulfur salts on the side that trails, close to one: Europa. Dark red poles on Io |
| Lava lakes | `activity` over 0.6: dark lakes with rings of red and white fallout on ground covered in sulfur: Io |
| Polar caps | Thin air on a body that could keep water, where the mean of the year stays under 191.5 K. Wind that carries dust cuts troughs into it: at one pole they wind around it and a canyon cuts in, at the other a smaller cap has a few wide ones side by side. Loose frost and dark sand lie around the ice. Air too thin for that, as on Triton, leaves pinkish frost with a ragged edge and dark streaks |
| Units | Ground of another colour is mostly ground of another kind. Bright regions are younger, so they are higher and their craters fainter (`varied`). Dust from outside is the exception and only tints, unless it is so thick (`Stain::thick_m`) that it buries craters |
| Colours | Materials with hues measured on NASA photos in natural colour (`factory/hue.rs`): two that make ground dark, two that make it bright, each in regions of its own, and one each for fresh ice or rock, frost and fallout. Warm ice near a giant turns brown with clay, less so where nothing new came up. Far out methane becomes red tar, unless new frost covers it. Also lava with and without titanium, rust, salt, sulfur in four forms, soot. `Soil::light` gives the result |
| Dunes and dust storms | Air dense enough for its strongest wind to lift sand: Mars, not Pluto |
| Old gullies | Thin air on a rocky body that could keep water |
| Mountain chains | None. The land swells and sinks over a third of the radius, by less than a hundredth of it |

- Heights and craters shrink by `bodies`, as widths do, so they keep the shapes that they have at true size and large bodies look round from orbit. On small moons the craters are deep against the radius, as they are in truth.
- Pressure and temperature hold at the mean height of the ground, since a dry world has no sea level.
- A definition with humidity 0 has no water in its air: no snow, plants, rain or cloud, only rock and dust.
- Air under 1 Pa counts as none.
- Heights count from `radius_m` up. On the smallest moons the mean ground lies up to 7% of the radius above it, and the pull there is that much weaker.
- Tides can make a small cold moon too active, since the rule takes every body to be soft inside. `sol.json` sets Mimas by hand.
- Beside seas of water, heat from below makes plates fold up mountain chains. Rain cuts valleys. Snow lies where the year stays under 262 K. Life colours the land by the light of its star: green under a yellow one, nearly black under a red one.
- Not there yet: river valleys, beds of rock.

```sh
cargo run --release -p gravity-cosmos --example ground -- examples/systems/sol.json Mars mars.ppm
```

draws the body and windows of 150, 20 and 3 km, and prints the definition.

## Points of interest

`Made::interests` surveys a finished body and proposes places as entries for the [list of places](design/places.md), with the kind `interest`. `interest::survey` does the same for any planet, the home planet too.

| Purpose | Looks for |
| --- | --- |
| `spaceport` | Wide level ground near the equator |
| `base` | Level ground with many kinds of ground in reach |
| `industry` | Level ground beside something rare on that planet |
| `city` | Mild, level land by water and growth, under air |
| `sight` | The highest and lowest place, the greatest wall, the hearts of rare land |

Each entry has a score, the height, the slope and what is in reach: water, ice, sand, sulfur, iron, basalt, fresh rock, growth. Ores are not known yet, so `finds` tells what the ground looks like from orbit. A new purpose is one more case in `crates/cosmos/src/interest.rs`.

```sh
cargo run --release -p gravity-cosmos --example interests -- examples/systems/sol.json Mars
```

## Ice

`planet/polar.rs` in `gravity-environment` turns warmth into ice: `pack` on the sea and `sheet` on land. The factory, the maps and the sea all ask these two, and none of them knows a latitude. The warmth comes from `Body::equator_k`, `pole_k` and `Seasons::warmth`, and those from star, distance, tilt and air. Closer to its star the Earth has less ice. A planet on its side has it around the equator.

## The Moon in the game

`worlds/moon.json` holds the size, the orbit and the ground of the Moon, as the factory makes them. The page draws it in the sky from that file: `aloft/orbit.ts` says where it is, `aloft/moon.ts` maps and lights it. After a change to the factory, write the file again:

```sh
cargo run --release -p gravity-cosmos --example planet -- examples/systems/sol.json Moon > worlds/moon.json
```

`worlds/sky.json` holds the other planets as points in that sky: orbit, size, light and mean colour. `aloft/wanderers.ts` puts them in the plane of the sun, so Venus never leaves it by more than 47 degrees. Written with:

```sh
cargo run --release -p gravity-cosmos --example sky -- examples/systems/sol.json Earth > worlds/sky.json
```

A ship cannot fly there yet, and the Moon does not pull on it.

## Limits of this version

- `Made::definition` puts the bodies on circles, because [`System`](cosmos.md) has no ellipses yet. Eccentricity only drives tides.
- `System` ends at 1e12 m from the star. With `Scale::TRUE` that is 6.7 au, so only the inner planets export at true size.
- One star. No pairs of stars, no moons of moons. Only the Moon is drawn in the game.
- Dead stars get a border where gravity is 10,000 g instead of their real surface.
- Tests: `cargo test --release -p gravity-cosmos --test factory --test ground`.
