import type { Car } from '../../../urban/fleet/schedule'
import { wheels } from '../motor/wheels'
import { freightWheels } from './freightWheels'
import { driver } from './cab'
import { frame } from './chassis'
import { coldChain } from './cold'
import { impact } from './impact'
import { sweeper } from './sweeper'
import { tractor } from './tractor'
export { gauge } from './chassis'

// All six wheel, steering and lamp channels use the existing service
// register. Only the subassembly detail changes with range.
export function heavy(b:Car) {
  if(b.model===2||b.model===5)freightWheels(b)
  else wheels(b)
  frame(b)
  impact(b,1)
  impact(b,-1)
  driver(b)
  if(b.model===1)sweeper(b)
  else if(b.model===2)tractor(b)
  else coldChain(b)
}
