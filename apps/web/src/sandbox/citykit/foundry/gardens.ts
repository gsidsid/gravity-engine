import { asset, type CityAsset } from '../asset.ts'
import { planting } from './gardens/botany.ts'
import { gantry } from './gardens/gantry.ts'
import { heatgate } from './gardens/heatgate.ts'
import { orchids } from './gardens/arbor.ts'
import { cistern } from './gardens/cistern.ts'
import { rill } from './gardens/rill.ts'
import { thermal } from './gardens/basin.ts'
import { windprune } from './gardens/windprune.ts'
import { indexer } from './gardens/indexer.ts'
import { orchard } from './gardens/orchard.ts'

export const gardens: CityAsset[] = [
  asset(
    'garden',
    'garden-foundry-gale-orchard',
    [5.58, 1.92, 3.39],
    {
      use: 'Face the crop toward the picking aisle. Feed the left rear stud and return drainage through the right. Leave space at the front to service the training wires, indexing trays or branch prop.',
      clearance: [0.51, 0.73, 1.42, 0.52],
      sockets: [
        { name: 'feed', at: [-2.019, 0.301, -0.957], normal: [0, 0, -1] },
        { name: 'drain', at: [2.019, 0.301, -0.957], normal: [0, 0, -1] },
      ],
    },
    (w, theme, fine) => {
      const bed = planting(w, theme, fine)
      if (bed.ice) indexer(bed)
      else if (bed.dust) windprune(bed)
      else orchard(bed)
    },
  ),
  asset(
    'garden',
    'garden-foundry-thermal-reeds',
    [4.22, 4.4, 2.9],
    {
      use: 'Line up the rear heat-exchange ports with the plant trench. Keep the front edge clear to lift the rake, clean the spillways or reach the shade winch.',
      clearance: [0.36, 0.88, 0.85, 0.61],
      sockets: [
        { name: 'thermal-supply', at: [-0.498, 0.307, -2.172], normal: [0, 0, -1] },
        { name: 'thermal-return', at: [0.498, 0.307, -2.172], normal: [0, 0, -1] },
      ],
    },
    (w, theme, fine) => {
      const bed = planting(w, theme, fine)
      if (bed.ice) rill(bed)
      else if (bed.dust) cistern(bed)
      else thermal(bed)
    },
  ),
  asset(
    'garden',
    'garden-foundry-orchid-walk',
    [5.82, 3.24, 4.52],
    {
      use: 'Span a 1.72 m pedestrian path with 2.3 m clear headroom. Bring mist and return to the separate rear footings. Leave access to the front controls.',
      clearance: [0.65, 1.2, 1.45, 0.64],
      sockets: [
        { name: 'mist', at: [-2.348, 0.386, -1.609], normal: [0, 0, -1] },
        { name: 'return', at: [2.348, 0.386, -1.609], normal: [0, 0, -1] },
      ],
    },
    (w, theme, fine) => {
      const bed = planting(w, theme, fine)
      if (bed.ice) heatgate(bed)
      else if (bed.dust) gantry(bed)
      else orchids(bed)
    },
  ),
]
