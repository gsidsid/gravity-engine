import { asset, type CityAsset } from './asset.ts'
import { workshop } from './shops/joinery.ts'
import { arc } from './shops/arc.ts'
import { mote } from './shops/mote.ts'
import { wake } from './shops/wake.ts'

export const shops: CityAsset[] = [
  asset(
    'shopfront',
    'shop-foundry-wake-broth',
    [6.4, 4.8, 4.2],
    {
      use: 'Face the three-seat counter toward the night market. Preserve access to the flue and the right-hand aisle.',
      clearance: [0.18, 0.72, 1.9, 0.94],
      sockets: [
        { name: 'kitchen-feed', at: [0, 0.49, -2.4], normal: [0, 0, -1] },
        { name: 'pass', at: [-0.337, 1.073, 1.338], normal: [0, 0, 1] },
        { name: 'flue-cap', at: [-1.238, 4.2, -1.478], normal: [0, 1, 0] },
      ],
    },
    (g, theme, fine) => wake(workshop(g, theme, fine)),
  ),
  asset(
    'shopfront',
    'shop-foundry-arc-wheel-works',
    [7.6, 5.4, 4.34],
    {
      use: 'Face the lift toward a cycle lane. Keep the front apron open for wheel changes and the left aisle clear for parts transfer.',
      clearance: [0.24, 0.78, 2.7, 0.52],
      sockets: [
        { name: 'power', at: [0, 0.49, -2.7], normal: [0, 0, -1] },
        { name: 'lift-spindle', at: [-1.222, 1.315, 1.394], normal: [0, 0, 1] },
        { name: 'parts-counter', at: [2.235, 1.099, 1.4555], normal: [0, 0, 1] },
      ],
    },
    (g, theme, fine) => arc(workshop(g, theme, fine)),
  ),
  asset(
    'shopfront',
    'shop-foundry-mote-nursery',
    [5.8, 4.2, 4.06],
    {
      use: 'Turn the seedling feed toward foot traffic. Keep the right-hand return clear for tank refills.',
      clearance: [0.21, 0.75, 1.68, 0.47],
      sockets: [
        { name: 'irrigation', at: [0, 0.49, -2.1], normal: [0, 0, -1] },
        { name: 'collection', at: [0.34, 0.934, 1.1815], normal: [0, 0, 1] },
        { name: 'ridge', at: [0.417, 4.06, -0.373], normal: [0, 1, 0] },
      ],
    },
    (g, theme, fine) => mote(workshop(g, theme, fine)),
  ),
]
