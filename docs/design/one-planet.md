# One planet to roam

The goal is one globe that holds every port, climate and landform. A flight is a starting position on it. A pilot can fly from any port to any other, or to orbit and down elsewhere, without a loading screen. The sandbox and the online world use the same globe.

## What makes a flight a closed scene today

| Limit | Where | Effect |
| --- | --- | --- |
| Each theme is a planet of its own, with one set of climate, relief and landform numbers | `WorldKey` and `recipe` in `apps/worker/src/planet.rs` | Seven planets. Dunes and marsh can never meet |
| The site is always at +X on the equator. A flight at another place turns the planet under it, but not its spin | `Seat` in the same file | A site near a pole still turns as if it lay on the equator |
| Contact knows one flat square of 41 km around the site | `World::support` | Low flight beyond 20.5 km ends with an error |
| Positions on the ground are metres east and south of the site on one flat chart | Worker, tiles, plants, port, sea, instruments | The chart is good for some tens of kilometres, not for a globe |
| One port, planned together with its square of ground | `settlement.rs`, `roads.rs` | No second port |
| Colours, soils and plants ask for the theme by name | About 25 files in `apps/web/src/sandbox`, most of them for ports | A climate border would show as a hard line |
| Sun direction is fixed by theme | `morning` in `simulation/worlds.ts` | No time of day |
| A save holds a mission and a seed | `simulation/schema.ts` | A place cannot be stored |
| The online world has ships and orbits, but no ground | `apps/universe` | Nobody can land |

Weather, storms, wind, wet ground and snow are already functions of place and time on the whole globe. Plants belong to fixed cells, and the survey follows the ship.

## The design

1. **One recipe.** Temperature comes from latitude, height and season. Rain comes from belts of latitude, distance to the sea and mountains upwind. Rock, age and uplift vary over provinces. Erosion, dunes, glaciers and coasts follow from those, so today's themes are places on the globe and the land between them is new.
2. **Stations.** The globe is covered with fixed charts of about 20 km that overlap. A ship uses the closest one and changes only in the air. A parked ship keeps its station, and the station is part of its state, so contact never shifts under it. All heights come from the direction from the planet's centre, so two charts agree to within the size of their triangles.
3. **Names.** A piece of ground is named by generator version, planet, station, level and cell. Any cache, worker or player gets the same piece under the same name.
4. **Ports are sites in a list**, each with a direction on the globe and its own seed. The ground around a port is graded wherever it is seen. A port has a style, which is all that is left of the theme.
5. **Materials read the ground**: temperature, moisture, rock, soil and distance to water, never a name.
6. **Orbit and ground are one view.** The globe seen from orbit is the coarsest level of the same ground.

## Order

| Step | Change | What it breaks |
| --- | --- | --- |
| 1 | Start anywhere, plants in fixed cells, a survey that follows the ship, no flat floors | Nothing stored. Marks for plants move |
| 2 | Fly in true planet coordinates, with stations for contact and drawing. No more edge at 20.5 km | Contact bits away from today's sites. Offsets in instruments and recordings need a station |
| 3 | Materials without names | The look of each theme, so pictures need a new review |
| 4 | The one recipe, and ports in a list. Flights become starting positions with a time of day | Every site gets new ground. Site numbers in tests, showcase views and landing marks are recorded again |
| 5 | Saves store the recipe version, position, station and time | Old saves keep their old planet and stay playable, but cannot reach the new one |
| 6 | Up to orbit and down elsewhere, with pieces requested along the predicted path | Nothing |
| 7 | The online world takes the same recipe and stations. The server settles contact with the same Rust code, and clients draw from the same names | A new rules version. Existing online worlds keep their rules, because they have no ground |

Steps 2 and 3 are independent. Step 4 needs both.

## How it fits the online world

The recipe is a few hundred bytes. It goes into the start of an online world and is never sent as ground. Server and client compute the same heights, because heights use only operations that every processor rounds alike. Contact on different processors still needs a test. A server that owns a region needs only the stations inside it. The sandbox becomes the same world with one pilot and a local clock.

## Open risks

- Changing station must not be visible or felt. The test is a low flight over 200 km with height, slope and picture compared on both sides of every change.
- Rain that depends on mountains upwind needs a coarse map of the globe, computed once for each recipe. It must be the same on server and client.
- Ground at 400 m/s has to arrive faster than it does today. That is the loading work.
