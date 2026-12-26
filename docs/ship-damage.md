# Damage by degrees

In a physical world one hard hit or one overheated part loses the whole ship. With damage by degrees, hits and heat wear down the parts they reach. An engine loses thrust before it fails, and every pilot who can see the ship sees its damage. The rules and their limits are in [the design](design/damage.md).

## Start a world with damage

Add `--damage` to a server built with `--features physical`:

```sh
cargo run --locked --release -p gravity-universe --features physical --bin gravity-universe -- \
  --world dockyard --profile physical --damage
```

The choice is made when the world is created. It gives the world the rules `gravity.physical.1.6.0`. An older physical world keeps its rules and its bytes until you [upgrade it](world-upgrades.md) with `Worn::initial` as the initial world and `Worn::convert` as the converter.

## Read damage in a client

A client must offer the features `damage.v1`, `wreck.v1` and `debris.v1`, or a world with damage refuses it. It then receives the section `damage` for the own ship and `damage.HANDLE` next to `contact.HANDLE` for each ship in sight. A ship that was never harmed has no such section. A client that predicts motion may be shown a part of another ship up to 1% too whole or too worn for a while, and on a slow connection damage waits until all ships are where they should be. The message is `ShipDamage` in [operations.proto](../apps/universe/proto/operations.proto).

| Field | Meaning |
| --- | --- |
| `parts` | Number of parts of the design |
| `levels` | Four bytes for each part, by ascending part number: damage as two bytes, low byte first, then cause and char |
| `marks` | Up to 16 recent hits, oldest first. Point and normal are in the frame of the part, in metres. `at_us` is 0 for a ship in another region, because its clock may run at another rate |
| `lost` | The ship no longer works |
| `away` | Parts that broke off, as pairs: how many parts to skip, then how many are gone |
| `center_m` | Only once parts are gone: the center of mass in the frame of the design. A ship's position is that of its center of mass |

Show a flash for a mark that was not there before. In the first message about a ship all marks are old.

The cause is 0 for none, 1 for impact, 2 for heat, 3 for air load and 4 for overload. Nothing raises the last two yet.

## Draw wrecks and debris

A pilot receives every wreck and all debris within 250 km that the planet does not hide, as with ships. A client that does not predict gets the 10 nearest of each.

| Section | Message | When it is sent |
| --- | --- | --- |
| `wreck.HANDLE` | `Wreck`: position, velocity, orientation, spin and radius | When the client's own prediction would be off by half a pixel, as after a collision |
| `hull.HANDLE` | `WreckHull`: design, parts, center of mass, damage and marks | Once, and again when it is hit |
| `debris.SEED` | `Debris`: design, parts, mass, motion, time and seed | Once. It leaves the view about a second later |

- **Place a part.** Take its place in the design, subtract `center_m`, turn the result by `orientation_xyzw`, and add `position_m`.
- **Move it.** `gravity_foresight::Orbit` moves wrecks to the time of each frame: along the orbit, turning at a constant rate. Debris holds its motion at `at_us`, so the client moves it from there itself, for as long as it wants to show it.
- **Same fragments for everyone.** Make all random choices for debris from its `seed`.
- **When a wreck falls apart**, its two sections go and a `debris` section comes. If the parts of a ship leave, they appear in its `away` list. On a fast connection that is in the same frame as their wrecks and debris.
- **On a slow connection** all ships come first, then the motion of wrecks. Their `hull` and debris wait with the damage of ships until everything is where it should be, the nearest first. Draw nothing for a wreck without its `hull`. Debris that has to wait for more than a second is left out.
- **In another region** the clock may run at another rate. `born_us` and the times of marks are then 0, and debris begins at the place and time at which the pilot first sees it.

Handles and seeds come from the motion of the piece at its start. They are the same for every pilot, and say nothing about which ship or how many wrecks there are.

When a ship changes to [another region](design/regions.md), its damage and the wrecks near it go with it, and pilots in other regions see it too.

## Use the ready-made drawing

`apps/web/src/fleet` draws all of this with Babylon.js. Give `FleetView` the scene and the look of your designs, `take` every frame that arrives, and `draw` as often as the screen needs it:

```ts
const fleet = new FleetView(scene, designs)
fleet.take(project(cut), cut.frame.atUs) // for every frame, in order
fleet.draw(atUs, origin) // origin: the place that the scene has at its zero
```

- **What it shows.** Paint chips and dents come first, then soot around a hit, then holes with the frame of the part behind them. Fresh hits and torn edges glow for a few seconds. Parts that broke off are missing, wrecks drift as pieces of the same hull, and debris becomes fragments and sparks.
- **Any shape.** `Design` holds the skin as triangles, the part that each stretch of skin belongs to, and a box for each part. Nothing else about a ship is assumed. The messages name a ship's design by number (`Measurement.design`, `Engineering.design`), but don't describe it, so the client has to have the look already.
- **Cost.** All ships and pieces of one design are one draw call, up to 256 of them. Damage changes one row of a texture and never the mesh.

See it with a recorded fight between a winged craft, a launch vehicle and a freighter:

```sh
cargo run --locked --release -p gravity-universe --features physical --example skirmish -- /tmp/fight
node apps/web/scripts/fleet.mjs /tmp/fight   # pictures in apps/web/artifacts/fleet
```

The *Fleet pictures* workflow does the same on GitHub.

## Use it in your own world

`Physical::with_damage()` turns a world into a `Damaged` one, and `damage().ship(id)` returns the record of a harmed ship. The events are the same as before, with three more: `ENGINE_LOST` when the last of the thrust is gone, `PARTS_LOST` when parts break off, and `BROKEN_UP` when the ship is lost by that.

A destroyed part lets go of its neighbours. `damage().wreckage()` holds the solid pieces and tells you what left as debris. `Damaged::scrap` removes a lost ship, so that its pilot can have a new one.

Measure the cost with:

```sh
cargo run --locked --release -p gravity-coupling --example damage_bench -- 100 256
# 100 ships of 256 parts for 60 seconds, 10 destroyed and replaced each second
cargo run --locked --release -p gravity-coupling --example wreck_bench -- 100 256 60 10
```

On a busy Mac with 100 ships of 256 parts, all damaged, a tick took under 1 ms longer than without damage, which is within the noise. The saved world grew from 1.84 to 2.08 MB.

## In the flight sandbox

The sandbox ship follows the same rules, which live in [`gravity_assembly::wear`](../crates/assembly/src/wear.rs). Its parts are those of the air model, and they are joined where they touch. `hardware.parts` in a saved flight lists the damage and soot of each part from 0 to 1, with the side that it came from. `hardware.marks` lists where the hull struck the ground. The nose, cabin, pod and drive keep one temperature each and are as strong as their weakest body section. 

Wings, fins and flaps bend when the air presses harder than they can bear, and when they are struck. At twice the load that it can bear a wing bends by 0.35 rad in a second, and at 0.5 rad it snaps. A destroyed part lets go of its neighbours, and what is no longer joined to the heaviest sound group leaves, by the rules of shared worlds: up to seven solid pieces, the rest as debris. A lost part no longer lifts, drags or weighs, takes no more harm and steers nothing. A wing breaks beside the hull, but loses the lift of its stub too.

| Field of `hardware.parts` | Meaning |
| --- | --- |
| `bend` | Turn of the part about its root, in radians |
| `away` | 1 to 7 for the solid piece it left with, 255 for debris |

`vessel/scars.ts` hands the state of each part to the hull shader, and `light/plating.ts` turns it into torn sheets, cracks, lost blocks and soot. `node scripts/tour.mjs OUT --only damage` in `apps/web` takes pictures of a ship in set states.

`vessel/cuts.ts` cuts the hull along the joints before anything breaks, for 3 ms or 15% of a frame at most. The cuts get torn edges, the thickness of the skin and an inside of frames, stringers, pipes and cables. A break then only picks triangles. `vessel/pieces.ts` releases the pieces, at most 24 chunks of debris among them, and `vessel/fall.ts` lets them tumble, strike the ground and lie still. After a crash the ship itself does the same. This is only drawn: the flight knows nothing about the pieces, and nothing can collide with them. When 15 of 17 parts go at once, that frame takes about 70 ms longer on a cloud machine without a graphics card, and later frames 0.6 ms.

### Trees and rocks

The ship strikes the rocks and tree trunks that are drawn: a rock has the triangles of its finest mesh, a trunk the axis and radii that the page grows its tree on. `simulation/solid.ts` finds what is near the ship, and `planet/solid.rs` in `apps/worker` works out up to six blows in a step. Every blow goes to the part that touched, with the energy that the motion lost.

- **Rocks** don't move. Those less than 0.5 m wide are ignored, because the feet press them into the ground.
- **Trunks** break when the blow has more energy than 38.7 J times the width in centimetres to the power of 2.31, as measured on living conifers by Dorren and Berger (2006). The ship takes 30% of what it costs. A 0.87 m trunk stops the ship at 4 m/s and breaks at 45 m/s.
- **Broken trees** tip over from the foot, away from the blow, and stay there. `felled` in a saved flight lists the last 256 of them. Older ones stand again. They are drawn up to 240 m away.

Crowns, branches and fallen trunks are not solid, and forecasts and the autopilot don't expect to hit anything. Suggested landings keep clear of trees and rocks.
