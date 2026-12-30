import type { Yard } from '../../urban/admiralty/works'
import type { Volume } from './plan'
import { shoulders, shoulderBoxes } from './railheadDeck'
import { repair, repairBoxes } from './railheadRepair'
import { drums, drumBoxes } from './railheadDrums'

// The shoulder records deliberately exclude the crane's rail, the rear
// stop gate and the eastern connection to the main transfer concourse.
export function railheadBoxes(x:number,s:number):Volume[] {
  return [...shoulderBoxes(x,s),...(s<0?repairBoxes(x):drumBoxes(x))]
}

export function railhead(d:Yard,x:number,s:number) {
  shoulders(d,x,s)
  if(s<0)repair(d,x)
  else drums(d,x)
}
