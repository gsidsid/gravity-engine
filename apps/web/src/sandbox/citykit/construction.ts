import { asset, type CityAsset } from './asset.ts'
import { coreDrill } from './construction/drill.ts'
import { mastHoist } from './construction/hoist.ts'
import { panelSetter } from './construction/setter.ts'

export const construction: CityAsset[] = [
  asset(
    'construction',
    'construction-foundry-panel-setter',
    [3.92, 4.8, 3.285],
    {
      use: 'Glaze a façade from a level transfer terrace. Keep the five suction lips flush with the back of a pane.',
      clearance: [1.2, 1, 0.18, 1.2],
      sockets: [
        { name: 'pane', at: [0, 2.37, 2.4], normal: [0, 0, 1] },
        { name: 'counterweight-cover', at: [0, 1.441, -1.402], normal: [0, 1, 0] },
      ],
    },
    panelSetter,
  ),
  asset(
    'construction',
    'construction-foundry-mast-hoist',
    [2.93, 3.7, 6.42],
    {
      use: 'Land the lowered bridge against a deck at 2.73 m. Preserve a 1.82 × 2 m clear opening on the receiving floor.',
      clearance: [0.6, 0.75, 1.8, 0.8],
      sockets: [
        { name: 'landing', at: [0, 2.73, 1.85], normal: [0, 0, 1] },
        { name: 'mast-cap', at: [0, 6.403, -1.21], normal: [0, 1, 0] },
      ],
    },
    mastHoist,
  ),
  asset(
    'construction',
    'construction-foundry-core-drill',
    [2.56, 4.2, 1.849],
    {
      use: 'Cut an underpass service sleeve at 1.115 m axis height. Place the teeth at the wall and leave the pendant side open.',
      clearance: [0.85, 1.2, 0, 0.6],
      sockets: [
        { name: 'cutting-shoe', at: [0.368, 1.115, 2.1], normal: [0, 0, 1] },
        { name: 'rear-rail', at: [-0.732, 0.211, -2.1], normal: [0, 0, -1] },
      ],
    },
    coreDrill,
  ),
]
