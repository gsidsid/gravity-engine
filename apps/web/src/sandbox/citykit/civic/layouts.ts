import type { CityExample } from '../manifest.ts'

// All z offsets through the balcony chain are derived from the actual
// trimmed deck faces. Landing covers run to the joints. The deeper steel
// returns stay on their own side of the expansion gap.
export const civicExamples: CityExample[] = [
  {
    name: 'Old works lookout over the delivery lane',
    host: 'Keep the open span over the lane free beneath the deck. Provide a 2 m landing at the foot of the stair.',
    placements: [
      { id: 'public-space-balcony-lookout', at: [0,0,-6.1975], yaw: 0 },
      { id: 'public-space-aerial-footbridge', at: [0,0,0], yaw: 0 },
      { id: 'public-space-service-stair', at: [0,0,7.533], yaw: 0 },
    ],
    joins: [
      { from: [0,'entry'], to: [1,'far'] },
      { from: [1,'near'], to: [2,'upper'] },
    ],
  },
  {
    name: 'Understorey maintenance yard',
    host: 'Face the condensation mesh toward the mist channel. Keep the tool side of the pruning bench available from the main walk.',
    placements: [
      { id: 'garden-vine-gate', at: [0,0,4.22], yaw: 0 },
      { id: 'garden-pruning-table', at: [-2.46,0,-.27], yaw: Math.PI/2 },
      { id: 'garden-wire-espalier', at: [0,0,-4.05], yaw: 0 },
      { id: 'garden-mist-harp', at: [3.47,0,-.19], yaw: -Math.PI/2 },
      { id: 'garden-compost-tumbler', at: [-5.58,0,-3.04], yaw: 0 },
    ],
  },
  {
    name: 'Night train left luggage apron',
    host: 'The high counter faces the broad transfer aisle. Maintain queue space ahead of the scale and the ticket board.',
    placements: [
      { id: 'street-furniture-rail-schedule', at: [-3.18,0,-2.91], yaw: 0 },
      { id: 'street-furniture-luggage-scale', at: [-.931,0,-2.78], yaw: 0 },
      { id: 'street-furniture-parcel-sling', at: [2.14,0,-2.84], yaw: 0 },
      { id: 'street-furniture-porters-trolley', at: [4.73,0,-2.639], yaw: 0 },
      { id: 'street-furniture-reading-bar', at: [4.51,0,1.01], yaw: -Math.PI/2 },
      { id: 'street-furniture-glass-hoppers', at: [-3.53,0,1.41], yaw: Math.PI/2 },
    ],
  },
]
