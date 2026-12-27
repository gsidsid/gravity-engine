import { asset, type CityAsset } from './asset.ts'
import { trike } from './foundry/vehicles/trike.ts'
import { pod } from './foundry/vehicles/pod.ts'
import { cabin } from './foundry/vehicles/cabin.ts'

export const transit: CityAsset[] = [
  asset(
    'micro-transit',
    'transit-foundry-plover-trike',
    [0.93, 2.06, 1.29],
    {
      use: 'Park the steering end toward the lane. Leave one side clear for mounting. Clip a 0.24 m × 0.37 m parcel to the tail rack.',
      clearance: [0.66, 0.46, 1.2, 0.76],
      sockets: [{ name: 'parcel-rack', at: [0, 0.676, -0.758], normal: [0, 1, 0] }],
    },
    trike,
  ),
  asset(
    'micro-transit',
    'transit-foundry-mica-kneeling-pod',
    [1.9, 3.82, 2.54],
    {
      use: 'Face +X toward a raised 0.24 m stop. Preserve a 1.6 m approach for chairs and pushchairs.',
      clearance: [1.6, 0.48, 1.4, 0.34],
      sockets: [{ name: 'boarding-lip', at: [0.909, 0.2295, 0], normal: [1, 0, 0] }],
    },
    pod,
  ),
  asset(
    'micro-transit',
    'transit-foundry-tinwing-rail-cabin',
    [2.37, 2.89, 3.57],
    {
      use: 'Place skids on the transfer deck or hang on a +Z rail with a 0.60 m × 0.08 m flange at y=3.22 m top, web width 0.26 m. Board from +X.',
      clearance: [1.3, 0.54, 1.14, 0.55],
      sockets: [
        { name: 'fore-wheel', at: [0.245, 3.22, 0.682], normal: [0, -1, 0] },
        { name: 'aft-wheel', at: [-0.245, 3.22, -0.682], normal: [0, -1, 0] },
        { name: 'boarding-lip', at: [1.18, 0.302, 0], normal: [1, 0, 0] },
      ],
    },
    cabin,
  ),
]
