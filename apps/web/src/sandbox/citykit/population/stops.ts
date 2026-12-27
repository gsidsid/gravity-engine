import type { CityTransform } from '../manifest.ts'
import { railExamples } from '../rail/layouts.ts'
import { verticalExamples } from '../foundry/vertical/layouts.ts'

// Centre the entire installation in its reserved court. Members retain
// their actual sockets, gauge, routing direction and individual elevations.
export type Member = CityTransform & { id: string }
export type Task = 'post' | 'glycol' | 'ash' | 'sounder' | 'express' | 'lift' |
  'drift' | 'crosscut' | 'threshold' | 'davit' | 'bridge' | 'relief'
export type Stop = {
  id: Task
  // Structure extent before adding the access and service margins.
  size: [width: number, depth: number, height: number]
  clear: [side: number, back: number, front: number, above: number]
  members: Member[]
  // Only take the extra close pass on hardware within arm's reach.
  // The whole set of machines remains present in both drawings.
  inspection?: string[]
}
const at = (id: string, x: number, z: number, y = 0, yaw = 0): Member => ({ id, at: [x, y, z], yaw })
const pipe = (id: string, x: number, z = 0) => at('suspended-utility-' + id, x, z)
const haul = (id: string, x: number, z: number) => at('micro-transit-' + id, x, z)
const civic = (id: string, x: number, z: number, y = 0, yaw = 0) =>
  at('public-space-' + id, x, z, y, yaw)

// Rotate the complete 600 mm line into a long court rather than turning
// the individual rails. A shaft counterweight keeps its real return gap.
const drift = railExamples[0].placements.map(({ id, at: [x, y, z], yaw }) =>
  at(id, z - 3, -x + 0.492, y, yaw + Math.PI / 2))
const shaft = verticalExamples[0].placements.map(({ id, at: [x, y, z], yaw }) =>
  at(id, x, z - 1.362, y, yaw))

export const stops: Stop[] = [
  {
    id: 'post', size: [20.6, 4.6, 6.85], clear: [0.884, 0.93, 1.734, 0.68],
    members: [
      pipe('pneumatic-post', -4.757), pipe('pulse-reservoir', 1.1),
      pipe('four-way-sorter', 4.49), pipe('capsule-arrester', 7.39),
      at('kiosk-night-post', -4.216, 0.531),
    ],
  },
  {
    id: 'glycol', size: [11.42, 4.2, 7.861], clear: [0.881, 0.893, 1.811, 0.67],
    members: [pipe('twin-isolator', -2.583), pipe('differential-meter', 0.114), pipe('sediment-drain', 2.697)],
    inspection: ['suspended-utility-differential-meter', 'suspended-utility-sediment-drain'],
  },
  {
    id: 'ash', size: [10.93, 5.24, 8.561], clear: [0.92, 1.128, 1.78, 0.771],
    members: [at('utility-foundry-cinder-shunt', 0, 0), civic('freight-crossing', 0, 0.178)],
  },
  {
    id: 'sounder', size: [9.4, 5.18, 8.941], clear: [0.846, 1.577, 1.898, 0.57],
    members: [
      at('utility-foundry-district-sounder', 0, 0),
      at('street-furniture-fare-wings', -0.776, 0.307),
      at('street-foundry-tern-crossing', 1.971, 0.496),
    ],
  },
  {
    id: 'express', size: [15.84, 4.16, 6.271], clear: [0.776, 1.215, 1.76, 0.541],
    members: [
      pipe('delivery-conveyor', -4.622), pipe('delivery-conveyor', -1.2),
      pipe('cable-elbow', 1.572), pipe('tram-contactor', 4.551),
      at('kiosk-freight-tare', -2.281, 0.188),
    ],
    inspection: ['suspended-utility-delivery-conveyor', 'suspended-utility-tram-contactor', 'kiosk-freight-tare'],
  },
  {
    id: 'lift', size: [6.92, 7.25, 8.883], clear: [0.971, 0.818, 1.91, 0.686],
    members: [...shaft, civic('lift-approach', 0, 2.646)],
  },
  {
    id: 'drift', size: [21.44, 6.86, 3.833], clear: [0.77, 0.912, 1.383, 0.781],
    members: drift,
  },
  {
    id: 'crosscut', size: [15.47, 9.94, 3.472], clear: [1.582, 0.812, 1.461, 0.97],
    members: [
      haul('crosscut-ferry', -4.611, -2.476), haul('landing-bridge', -4.611, 1.0935),
      haul('haul-gallery', -0.053, -2.476), haul('overspeed-brake', 3.277, -2.476),
      haul('rope-tractor', 5.487, -2.476),
    ],
    inspection: ['micro-transit-landing-bridge', 'micro-transit-overspeed-brake'],
  },
  {
    id: 'threshold', size: [8.272, 14.361, 4.785], clear: [0.821, 1.79, 1.923, 0.722],
    members: [
      civic('rail-intake', 0, 3.97, 0.516),
      civic('barrier-free-ramp', 0.047, -2.64, 0, Math.PI),
    ],
  },
  {
    id: 'bridge', size: [5.293, 12.897, 4.513], clear: [0.84, 1.69, 1.637, 0.54],
    members: [
      civic('covered-passage', 0, -3.096, 0.162),
      at('construction-temporary-footbridge', 0, 2.438, 0.202),
    ],
  },
  {
    id: 'davit', size: [9.774, 7.631, 7.291], clear: [1.213, 0.882, 1.62, 1.71],
    members: [
      civic('spiral-access', -2.872, 0),
      at('construction-glazing-davit', 1.656, 0.481, 3.238),
    ],
  },
  {
    id: 'relief', size: [9.681, 5.738, 3.682], clear: [0.55, 0.548, 1.727, 0.45],
    members: [
      at('life-foundry-bunk', -0.863, -0.614),
      at('life-foundry-washstand', -3.471, 0.432, 0, Math.PI / 2),
      at('life-foundry-lockout-kit', 1.583, -0.218, 0.82),
      at('daily-life-maintenance-binders', 3.053, -0.431, 0.82),
    ],
  },
]
