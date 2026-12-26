import { exhaust } from '../simulation/frames.ts'
import type { Setup } from '../simulation/schema.ts'

// Effective exhaust speeds in m/s. The sandbox's Kestrel has a high
// specific impulse drive. Unfitted reference runs retain the chemical
// model. Rust meters both feeds against the same wet mass.
export const driveFor = (setup: Pick<Setup, 'vehicle'>) =>
  setup.vehicle === 'kestrel' ? 'kestrel' : undefined
export const mainExhaust = (setup: Pick<Setup, 'vehicle'>) =>
  driveFor(setup) ? 2150 * 9.80665 : exhaust
export const liftExhaust = (setup: Pick<Setup, 'vehicle'>) =>
  (driveFor(setup) ? 1150 : 345) * 9.80665
