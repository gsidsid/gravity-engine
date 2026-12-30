import type { Yard } from '../../urban/admiralty/works'
import { locks } from './locks'
import { shafts } from './shafts'
import { passage } from './passage'
import { summit } from './summit'

/** Ice command. Full height from the paired concourse footings through
 * the frost lock, exposed lift, pressure crossing and upper watch. */
export function polarGate(d:Yard) {
  locks(d)
  shafts(d)
  passage(d)
  summit(d)
}
