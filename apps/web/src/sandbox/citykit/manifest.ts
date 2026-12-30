import { postalExample } from './merchants/drop.ts'
import { vergeExamples } from './streetside/verge.ts'
import { serviceExamples } from './streetside/register.ts'
import { serviceDecks } from './serviceDecks.ts'
import { districtExamples } from './districts.ts'
import type { CityAsset, CitySocket } from './asset.ts'
import { workshopExamples } from './workshop/layouts.ts'
import { railExamples } from './rail/layouts.ts'
import { marketExamples } from './market/layouts.ts'
import { civicExamples } from './civic/layouts.ts'
import { infrastructureExamples } from './infrastructure/layouts.ts'
import { foundryExamples } from './foundry/layouts.ts'
import type { V } from '../vessel/geometry'

export type CityTransform = { at: V; yaw: number }
export type CityExample = {
  name: string
  /** Place relative to a level deck. Positive yaw turns local +Z toward +X. */
  placements: ({ id: string } & CityTransform)[]
  /** Endpoints use the zero-based placement index and the local socket name. */
  joins?: { from: [number,string]; to: [number,string] }[]
  /** Existing building, track or deck supplied by the district. */
  host?: string
}

export function worldSocket(socket: CitySocket, {at, yaw}: CityTransform): CitySocket {
  const c=Math.cos(yaw), s=Math.sin(yaw)
  const rotate=([x,y,z]: V): V => [c*x+s*z,y,c*z-s*x]
  const [x,y,z]=rotate(socket.at)
  return { name: socket.name, at: [at[0]+x,at[1]+y,at[2]+z], normal: rotate(socket.normal) }
}

// The entries use exactly the same dimensions and fittings as the builders.
// This can be serialized without creating any Works or material instances.
export function placementManifest(assets: readonly CityAsset[]) {
  return {
    units: 'm', up: '+Y', front: '+Z', origin: 'floor at footprint centre',
    clearanceOrder: ['side', 'back', 'front', 'above'],
    angles: 'radians', positiveYaw: '+Z towards +X',
    sockets: 'Positions and outward unit normals are local. Join points at the same position with opposing normals.',
    clearances: 'Metres beyond the envelope. Side applies to both sides. Keep the working volume free above underside. A listed pair of mated sockets shares the approach at that interface.',
    detail: { inspection: ['inspection'], near: [true, 'near', 'full', 'fine', 'high', 1], far: [false, 'far', 'low', 'coarse', 0] },
    assets: assets.map(({ id, category, themes, width, depth, height, placement }) =>
      ({ id, category, themes, width, depth, height, ...placement })),
    examples,
  }
}

const examples: CityExample[] = [
  ...foundryExamples,
  ...infrastructureExamples,
  ...civicExamples,
  ...marketExamples,
  ...railExamples,
  ...workshopExamples,
  ...districtExamples,
  ...serviceDecks,
  ...serviceExamples,
  ...vergeExamples,
  postalExample,
  {
    name: 'Arrival court under the return mains',
    placements: [
      { id: 'suspended-utility-stay-siphon', at: [0, 0, -3.75], yaw: 0 },
      { id: 'street-furniture-concourse-bench', at: [-2.4, 0, 0], yaw: 0 },
      { id: 'street-furniture-umbrella-dryer', at: [.65, 0, .03], yaw: 0 },
      { id: 'street-furniture-tactile-district-map', at: [4.1, 0, .5], yaw: -Math.PI / 2 },
    ],
  },

  {
    name: 'Parcel return under paired air lines',
    host: 'Carry four hanger sockets on the underside of a 5.2 m service deck. Bring the post below its east end.',
    placements: [
      { id: 'suspended-utility-pneumatic-post', at: [-4,0,0], yaw: 0 },
      { id: 'suspended-utility-pneumatic-post', at: [4,0,0], yaw: 0 },
      { id: 'kiosk-night-post', at: [4.7,0,0], yaw: 0 },
      { id: 'micro-transit-foldbike-exchange', at: [.55,0,.18], yaw: 0 },
      { id: 'micro-transit-outrigger-monowheel', at: [-2.14,0,.23], yaw: 0 },
      { id: 'kiosk-cell-carousel', at: [-5.6,0,.15], yaw: 0 },
    ],
    joins: [
      { from: [0,'post-out'], to: [1,'post-in'] },
      { from: [0,'bypass-in'], to: [1,'bypass-out'] },
    ],
  },
  {
    name: 'Crosscut ferry and upper transit lobby',
    host: 'Set the keel 562.5 mm below the apron. Continue the haul line along X. Support the landing bridge on two pads at Z = 4.8335 m. Continue the walk from Z = 5.3195 m.',
    placements: [
      { id: 'micro-transit-crosscut-ferry', at: [0,-.5625,0], yaw: 0 },
      { id: 'public-space-waiting-pavilion', at: [0,0,12.07], yaw: Math.PI },
      { id: 'kiosk-dew-still', at: [-8.26,0,5.8], yaw: Math.PI/2 },
      { id: 'garden-stormwater-tree-ring', at: [9.34,0,7.97], yaw: 0 },
      { id: 'street-furniture-tactile-district-map', at: [7.21,0,2.16], yaw: -Math.PI/2 },
      { id: 'micro-transit-landing-bridge', at: [0,-.5625,3.5695], yaw: 0 },
    ],
    joins: [{ from: [0,'boarding-lip'], to: [5,'ferry-end'] }],
  },
  {
    name: 'Crosscut maintenance berth',
    host: 'Static mooring for inspection. Support the cable machinery at the keel datum. Continue the line west along X. The fixed walk begins at Z = 5.3195 m.',
    placements: [
      { id: 'micro-transit-crosscut-ferry', at: [0,-.5625,0], yaw: 0 },
      { id: 'micro-transit-landing-bridge', at: [0,-.5625,3.5695], yaw: 0 },
      { id: 'micro-transit-haul-gallery', at: [4.558,-.5625,0], yaw: 0 },
      { id: 'micro-transit-overspeed-brake', at: [7.888,-.5625,0], yaw: 0 },
      { id: 'micro-transit-rope-tractor', at: [10.098,-.5625,0], yaw: 0 },
    ],
    joins: [
      { from: [0,'boarding-lip'], to: [1,'ferry-end'] },
      { from: [0,'haul-east'], to: [2,'haul-west'] },
      { from: [2,'haul-east'], to: [3,'haul-west'] },
      { from: [3,'haul-east'], to: [4,'haul-west'] },
    ],
  },
  {
    name: 'Loaded tug on shore power',
    host: 'A level service bay runs east along X. Leave the drawbar free. The rescue pack faces the service walk along −Z.',
    placements: [
      { id: 'micro-transit-shore-rectifier', at: [-.52,0,0], yaw: Math.PI/2 },
      { id: 'micro-transit-platform-tug', at: [1.47,0,0], yaw: Math.PI/2 },
      { id: 'micro-transit-cut-rescue', at: [-.84,0,-2.46], yaw: Math.PI },
    ],
    joins: [{ from: [0,'power'], to: [1,'power'] }],
  },
  {
    name: 'Service row and cooling gallery',
    host: 'An independent steel grillage carries the roof plant 6 m above the shop floor.',
    placements: [
      { id: 'shopfront-ember-flatbread', at: [-6.2,0,-4], yaw: 0 },
      { id: 'shopfront-relay-service', at: [0,0,-4], yaw: 0 },
      { id: 'shopfront-leaf-press', at: [6.59,0,-4], yaw: 0 },
      { id: 'daily-life-mill-cart', at: [-7,0,1.2], yaw: Math.PI },
      { id: 'street-furniture-concourse-bench', at: [.25,0,3.26], yaw: Math.PI },
      { id: 'street-furniture-umbrella-dryer', at: [3.35,0,3.17], yaw: Math.PI },
      { id: 'rooftop-plant-cyclone-trap', at: [-6.11,6,-4], yaw: 0 },
      { id: 'rooftop-plant-counterflow-condenser', at: [.45,6,-4], yaw: 0 },
      { id: 'rooftop-plant-selective-heliostat', at: [6.6,6,-4], yaw: 0 },
    ],
  },
  {
    name: 'Viaduct resurfacing bay',
    host: 'Seat both davit shoes on the roof rails 7.25 m above the work lane. Leave the lift path empty.',
    placements: [
      { id: 'construction-laminate-paver', at: [0,0,0], yaw: 0 },
      { id: 'construction-scissor-cradle', at: [6.05,0,2.2], yaw: -Math.PI/2 },
      { id: 'construction-glazing-davit', at: [7.6,7.25,-2.54], yaw: -Math.PI/2 },
      { id: 'suspended-utility-power-festoon', at: [0,0,-7.88], yaw: 0 },
    ],
  },
]
