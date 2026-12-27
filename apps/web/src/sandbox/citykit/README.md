# CityKit

Import from `apps/web/src/sandbox/citykit/index.ts`. The catalog is data and geometry builders. Reading the manifest does not draw anything. The district supplies the floor, building structure, surroundings, lights and upload policy.

## One local mesh

```ts
import { Works } from '../port/kit'
import type { PortTheme } from '../berths/reserve'
import { cityKit } from '../citykit'

const theme: PortTheme = 'ice'
const w = new Works()
const ferry = cityKit.find(a => a.id === 'micro-transit-crosscut-ferry')!
ferry.draw(w, theme, 'near')
```

The origin is on the floor at the centre of the declared footprint. Coordinates are metres, +Y up, +Z front, +X right. Width spans X, depth spans Z, height is measured from zero. Each envelope fits all complete detail modes and all three themes. Assets can be asymmetric within the envelope. Use the stable ID for selection.

| Select | Values |
| --- | --- |
| Climate | `alpine`, `ice`, `badlands` |
| Near | `true`, `'near'`, `'fine'`, `'full'`, `'high'`, positive numbers |
| Inspection | `'inspection'` adds localized material wear to selected flat panels of the near mesh |
| Far | `false`, `'far'`, `'coarse'`, `'low'`, zero |

Use one detail mode per instance. Reserve near for close inspection. Cache repeat builds by ID, theme and detail where the district renderer supports it. All modes append the entire object to the supplied Works. Inspection spends up to about 12% additional triangles on equipment panel surfaces. The caller owns the accumulated batch, including lamp records. Metalwork uses port stocks and equipment UV bands. Explicit atlas surfaces are preserved.

## A placed assembly

```ts
import { Works } from '../port/kit'
import { cityKitManifest, drawCityPlacement } from '../citykit'

const berth = cityKitManifest.examples.find(e => e.name === 'Crosscut maintenance berth')!
const w = new Works()
for (const placement of berth.placements) {
  drawCityPlacement(w, placement, 'badlands', 'far')
}
```

The placement helper translates and rotates only the newly appended ranges, including lamp and fitting records. Positive yaw turns +Z toward +X. Angles are radians. Apply the transform once. Local mesh instances on a scene transform can use the first example instead.

## Fitting to the district

- `cityKitManifest.assets` provides the dimensions, themes, mount, use, clearance and sockets of each entry. The same placement data sits on `asset.placement`.
- Reserve `clearance` beyond the envelope in the order `[side, back, front, above]`. Side applies to both sides. Rotate the working space with the part. For suspended fittings, `underside` gives the lowest occupied level relative to the local floor. Read the host notes for the needed support.
- Each example's `placements` supplies an ID, world translation and yaw. `joins` pairs a zero-based placement index with a named socket. Adjacent mates may share the approach at their coupled interface. Keep unrelated equipment clear.
- `worldSocket(socket, placement)` transforms the position and outward unit normal. Fit two sockets by matching positions with opposing normals. A socket may denote the centre of a bore, an axis, a surface or a reserved route.
- The crosscut ferry has a keel elevation 0.5625 m below the walk and a 74 mm tow line 0.317 m above the keel. Its bridge, line gallery, emergency brake and shore tractor meet on these datums. The example is a stationary maintenance position. Leave the path clear before moving a vessel.
- Shops show occupancy through equipment, stock, tools and work in progress. The catalog includes no characters.

## Capital districts

The [harbour guide](harbours/README.md) describes the three port silhouettes, the coordinate system of the elevated decks, and the checks that keep client geometry and the worker survey aligned. The [street planner](../urban/fittings.ts) issues placements for occupied districts. [Highway connections](orbits/interchange.ts) and [projector plazas](projectors/plan.ts) have dedicated surveys.
