import type { Car } from '../../../urban/fleet/schedule'
import { chariot } from './chariot'
import { estate } from './estate'
import { tram } from './tram'
import { wheels } from './wheels'
import { longroofAxles } from './longroofAxle'
import { fareWheels } from './fareWheels'

/** +Z front. The schedule owns gauge, wheelbase, lamps and operating
 * envelope. Each body is assembled in full at its selected detail. */
export function passengerBody(b: Car) {
  if (b.model === 0) chariot(b)
  else if (b.model === 4) estate(b)
  else if (b.model === 3) tram(b)
  else throw Error('Unsupported passenger vehicle ' + b.model)
  if (b.model === 0) fareWheels(b)
  else if (b.model === 4) longroofAxles(b)
  else wheels(b)
}
