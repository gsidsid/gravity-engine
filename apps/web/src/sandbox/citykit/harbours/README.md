# Architecture of the capital ports

A pilot should be able to identify the destination before the letters come into view. Keep occupied floors horizontal. Use square structural sections, deep rectangular openings, straight service routes and short 45° returns. Preserve the shadow behind a lip at all distances. Reserve round sections for rotating plant, tanks and pipes. Let load paths, access and the local climate account for the large differences in silhouette.

| Port | Read on approach | Read on foot |
| --- | --- | --- |
| Alpine • Range | A cantilever with a carrier berth to the west, a suspended rail hall to the east and a split flight-control pier between them. Daylight passes through the pier. | Stone coffers with glazed slots over the central walk. Tall rain separators flank a recessed control room, leaving its two vertical light channels clear. Look for a ventilated and a sealed fan well on the shed. |
| Ice • Frost | A long excavated face behind the stands. Three independent portals lead toward the freight, flight and cold locks. Road and passage openings continue between the rock bearings. | Insulated hall with raised snow breaks, heated sills, protected coil racks and an inland maintenance route. The ducts and barred walk above the flight lock connect to the heat recovery plant. |
| Badlands • Copper | A dock with a hull on the blocks, an overhead plate crane and an asymmetrical hoist and heat exchanger. Two moving leaves cover the separate C4 yard. | Exposed pipe saddles, fan filters and open grilles above the passenger walk. Look under the reclamation plant for the wash screens and pipeways between the thrust bearings. |

## What draws where

- [The harbour book](index.ts) returns the terrain-scale assemblies for a theme. Each record contains a stable name, a list of solid volumes and a drawing routine. [The terminal drawing module](../../urban/admiralty/drawing.ts) streams them in gate coordinates.
- [The apron](../../urban/admiralty/apron.ts) owns the shared approach clearances, guidance and moving walks. [The canopy](../fabric/concourse.ts) and [the equipment banks](fieldPlant.ts) vary inside those limits. Keep the two stand centres at local X = ±196 m and Z = 356 m.
- [Dispatch counters](../fabric/dispatchBooth.ts) share queue and roof limits. The west pair handle the baggage conveyor and return belt. Check-in and transfers occupy the east side. Keep the canopies and cooling equipment specific to the local climate.
- On approach, inspect [the rain separators](citadel.ts), [the cliff works](../summits/snowBridge.ts) and [the wash gallery](wash.ts). On Ice the long tension ties break up the freight slope, the cold dock has a slotted snow fence and the middle lock carries the return main. Keep the three excavations clear all the way to their rear doors.
- [The command yard](../fabric/command.ts) selects stock and the weathering treatment. [Material coordinates](../fabric/surfaces.ts) are measured on each piece. Preserve marked faces, heated floors and optical surfaces. Check a shadowed face as well as a sunlit one.
- [Residential and civic elevations](../../urban/stacks/elevation.ts) draw from the same district plan as the [street furnishings](../../urban/fittings.ts). Construction lots, projector plazas and elevated exhibition halls reserve space separately. The registry describes freestanding kit. The carrier, rock face and slipway have their own foundations.
- [Lane alignment](../orbits/alignment.ts) and the [interchange survey](../orbits/survey.ts) connect the elevated belts. Vehicle lifts pair landing geometry with the travel schedule. A visual junction does not imply a route transfer between independent traffic schedules.

## Changing a volume

Dimensions are in metres, with +Y up and +Z toward the apron. A harbour box in [plan.ts](plan.ts) is `[centreX, centreZ, halfWidth, halfDepth, floorY, crownY]`. Split the box wherever a ship, street, lift or rail line travels through open space. A single box across an open portal creates a false obstacle and blocks its light.

On a build host with the web dependencies and Node 24, the following commands compare the source volumes with the saved worker and terminal surveys.

```sh
node apps/web/src/sandbox/citykit/harbours/survey.mjs
node apps/web/scripts/terminal-clearance.mjs --check
```

After intentionally changing those envelopes, run both commands with `--write` in place of `--check` or the default. Inspect the changes in [anchorages.json](../../urban/admiralty/anchorages.json) and [headroom.json](../../urban/admiralty/headroom.json). Build the client and flight worker from the same survey. A change confined to the inside of a reserved volume normally leaves the survey intact.

Check a long approach, the back of the structure, an oblique view of the approach lettering, both stands, the passage below the canopy and the underside supports. For the launch corridor, check the actual vehicle at its launch position as well as the full upright vertical projection. An empty vertical projection alone does not certify a turning or pitching trajectory.

## Visual references

The original structures apply a few principles from the locations studied. [New Babbage](https://starcitizen.tools/New_Babbage_Interstellar_Spaceport) and [Levski](https://starcitizen.tools/Levski) informed the overlap of excavated ground and protected arrivals. [Orison](https://starcitizen.tools/Orison) and [Seraphim Station](https://starcitizen.tools/Seraphim_Station) informed the separation between suspended piers, working edges and inhabited bays. [Lorville](https://starcitizen.tools/Lorville) informed the scale of the industrial equipment. [Forge World](https://www.halopedia.org/Forge_World) informed the deep axial cuts and cast returns around openings.
