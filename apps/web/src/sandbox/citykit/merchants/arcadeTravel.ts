import { type Stall, cabinet, register, slate } from './arcadeKit'
import { chart } from './arcadeTravelChart'
import { flatFiles, drafting, compass, editions } from './arcadeTravelDesk'

export { porters } from './arcadeTravelPorter'

// The hall map is a removable relief fixed to the chart drawers. Collect
// editions from the lower counter beside the reader, clear of the rule.
export function chartHouse(b:Stall){
  flatFiles(b)
  chart(b)
  drafting(b)
  cabinet(b,2.251,.028,4.474,.952,1.624,b.field,slate)
  register(b,.432,.95,.559)
  compass(b)
  editions(b)
}

