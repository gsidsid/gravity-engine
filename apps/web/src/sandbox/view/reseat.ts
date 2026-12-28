import { selectedStand } from '../berths/operations.ts'
import { chartVelocity, nextSurvey } from '../land/prediction.ts'
import { surveyReach } from '../land/tile.ts'
import { initialSurvey, launchContact } from '../simulation/launch.ts'
import type { Setup, Tick, Triple } from '../simulation/schema.ts'
import type { Spot } from '../simulation/survey.ts'
import { worldFor, type WorldKey } from '../simulation/worlds.ts'
import { foresee } from './crew.ts'

/** Keep the physical chart fixed. Only the 128 m-aligned planting and
 * water window follows the craft. A stand starts without horizontal speed,
 * so its opening window is predictable even before the first flight tick. */
export function arrivalSurvey(world: WorldKey, from: Spot, at?: Spot, tick?: Tick): Spot {
  if (!world.globe || !at || Math.hypot(at[0] - from[0], at[1] - from[1]) <= 1500) return from
  const velocity: Triple = tick ? chartVelocity(world.place, tick.craft.state) : [0, 0, 0]
  return nextSurvey(from, at[0], at[1], velocity, true,
    tick && tick.craft.altitude_m - (tick.air?.ground_m ?? 0), surveyReach(world.port)) ?? from
}

/** Only speculate before physics accepts the jump. A blocked landing
 * must leave the current flight and all its workers untouched. */
export function prepareTerrain(setup: Setup, live?: { canReuse(setup: Setup): boolean } | null) {
  const world = setup.start === 'orbit' ? undefined : worldFor(setup)
  if (!world || live?.canReuse(setup)) return foresee()
  const stand = selectedStand(setup)
  const at = arrivalSurvey(world, initialSurvey(setup), stand && [stand.x, stand.z])
  foresee(world, at, launchContact(setup))
}
