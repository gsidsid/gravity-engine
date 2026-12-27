import { frontagesExamples } from './frontages/layouts.ts'
import { habitatExamples } from './habitat/layouts.ts'
import { undercroftExamples } from './undercroft/layouts.ts'
import { verticalExamples } from './vertical/layouts.ts'
import type { CityExample } from '../manifest.ts'

// Centres and yaw in metres and radians. Each example uses a common deck
// datum. The indicated roofs, guide rails and service lines are host works.
const right = Math.PI / 2
export const foundryExamples: CityExample[] = [
  ...frontagesExamples,
  ...habitatExamples,
  ...undercroftExamples,
  ...verticalExamples,
  {
    name: 'Lower freight concourse and elevated pump deck',
    placements: [
      { id: 'shop-foundry-arc-wheel-works', at: [0, 0, -4.2], yaw: 0 },
      { id: 'transit-foundry-plover-trike', at: [-2.8, 0, 3.5], yaw: Math.PI },
      { id: 'street-foundry-calyx-fountain', at: [3.12, 0, 3.24], yaw: -right },
      { id: 'street-foundry-tern-crossing', at: [-6.14, 0, 3.6], yaw: right },
      { id: 'shop-foundry-wake-broth', at: [7.69, 0, -4.3], yaw: 0 },
      { id: 'street-foundry-finch-perch', at: [7, 0, 3.75], yaw: Math.PI },
      { id: 'roof-foundry-bloom-reclaimer', at: [6.54, 6.45, -4.7], yaw: 0 },
      { id: 'roof-foundry-kite-chimney', at: [.56, 6.45, -4.65], yaw: right },
    ],
  },
  {
    name: 'Upper archive and winter garden',
    placements: [
      { id: 'kiosk-foundry-longprint', at: [-11.64, 0, .05], yaw: right },
      { id: 'public-foundry-sky-archive', at: [0, 0, -3], yaw: 0 },
      { id: 'garden-foundry-orchid-walk', at: [-.8, 0, 8.1], yaw: Math.PI },
      { id: 'shop-foundry-mote-nursery', at: [-11.26, 0, 6.81], yaw: right },
      { id: 'garden-foundry-gale-orchard', at: [9.63, 0, 5.49], yaw: -right },
      { id: 'garden-foundry-thermal-reeds', at: [10.93, 0, -3.21], yaw: -right },
    ],
  },
  {
    name: 'Lift exchange and stormwater terraces',
    placements: [
      { id: 'public-foundry-tide-stairs', at: [-7.12, 0, -2.1], yaw: 0 },
      { id: 'public-foundry-switch-court', at: [6.1, 0, -2.3], yaw: 0 },
      { id: 'transit-foundry-mica-kneeling-pod', at: [5.43, 0, 8.61], yaw: right },
      { id: 'transit-foundry-tinwing-rail-cabin', at: [-4.5, 0, 9.6], yaw: Math.PI },
      { id: 'roof-foundry-haul-traction-drive', at: [-4.5, 6.5, 9.6], yaw: Math.PI },
    ],
  },
  {
    name: 'Facade replacement staging deck',
    placements: [
      { id: 'construction-foundry-panel-setter', at: [-4.05, 0, .75], yaw: 0 },
      { id: 'construction-foundry-mast-hoist', at: [1.84, 0, 1.39], yaw: Math.PI },
      { id: 'construction-foundry-core-drill', at: [7.35, 0, .88], yaw: -right },
    ],
  },
  {
    name: 'Pressure wash and webbing repair at the freight gate',
    host: 'Support the sounders and collector on 7.22 m and 5.88 m soffits. Run the ash return on an independent 6.88 m hanger line. Feed the street gate and sink from the floor.',
    placements: [
      { id: 'kiosk-foundry-scrubgate', at: [0, 0, 0], yaw: 0 },
      { id: 'kiosk-foundry-selvedge', at: [5.09, 0, -.187], yaw: 0 },
      { id: 'utility-foundry-cinder-shunt', at: [6.81, 0, -.42], yaw: 0 },
      { id: 'utility-foundry-district-sounder', at: [-3.48, 0, 7.1], yaw: Math.PI },
      { id: 'utility-foundry-gantry-charge', at: [6.34, 0, 6.33], yaw: Math.PI },
      { id: 'transit-foundry-plover-trike', at: [5.582, 0, 6.154], yaw: Math.PI },
    ],
  },
  {
    name: 'Single berth off a shared landing',
    host: 'Support the lockout kit on an 820 mm bench. The bed opens toward the mat. Leave the adjacent door landing clear for the washstand.',
    placements: [
      { id: 'life-foundry-bunk', at: [0, 0, -.36], yaw: 0 },
      { id: 'life-foundry-lockout-kit', at: [2.23, .82, -.282], yaw: 0 },
      { id: 'life-foundry-washstand', at: [-3.09, 0, .41], yaw: right },
    ],
  },
]
