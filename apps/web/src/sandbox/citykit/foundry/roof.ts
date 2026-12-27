import { asset, type CityAsset } from '../asset.ts'
import { haul } from './roof/haul.ts'
import { kite } from './roof/kite.ts'
import { bloom } from './roof/bloom.ts'

export const roof: CityAsset[] = [
  asset(
    'rooftop-plant',
    'roof-foundry-bloom-reclaimer',
    [3.22, 2.256, 3.132],
    {
      mount: 'roof',
      use: 'Face the instrument desk toward the service walk. Connect greywater at the left rear and reclaimed irrigation water at the right. Lift the stirrer vertically.',
      clearance: [0.64, 0.92, 1.1, 1.24],
      sockets: [
        { name: 'greywater', at: [-0.614, 0.943, -1.128], normal: [0, 0, -1] },
        { name: 'irrigation', at: [1.218, 0.734, -1.128], normal: [0, 0, -1] },
        { name: 'agitator', at: [-0.614, 3.132, 0.036], normal: [0, 1, 0] },
      ],
    },
    bloom,
  ),
  asset(
    'rooftop-plant',
    'roof-foundry-kite-chimney',
    [3.056, 2.56, 5.07],
    {
      mount: 'roof',
      use: 'Centre over a 1.1 m exhaust opening. Turn the ladder toward the service walk. Keep the cowl, linked dampers or wind rotor clear.',
      clearance: [0.84, 1.32, 1.2, 0.88],
      sockets: [
        { name: 'curb-left', at: [-0.908, 0, 0], normal: [0, -1, 0] },
        { name: 'curb-right', at: [0.908, 0, 0], normal: [0, -1, 0] },
      ],
    },
    kite,
  ),
  asset(
    'rooftop-plant',
    'roof-foundry-haul-traction-drive',
    [3.84, 2.784, 3.19],
    {
      mount: 'roof',
      use: 'Centre above two shaft slots, 0.48 × 0.15 m each, at z = ±1.093 m. Car ropes run in front. Keep motor and brake ends accessible.',
      clearance: [1.16, 0.96, 1.25, 1.26],
      sockets: [
        { name: 'car-left', at: [-0.143, 0, 1.093], normal: [0, -1, 0] },
        { name: 'car-right', at: [0.143, 0, 1.093], normal: [0, -1, 0] },
        { name: 'weight-left', at: [-0.143, 0, -1.093], normal: [0, -1, 0] },
        { name: 'weight-right', at: [0.143, 0, -1.093], normal: [0, -1, 0] },
      ],
    },
    haul,
  ),
]
