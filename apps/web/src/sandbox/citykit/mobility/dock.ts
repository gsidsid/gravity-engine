import { type Yard,pair } from './coachwork.ts'
import { dustExchange } from './exchange-dust.ts'
import { iceExchange } from './exchange-ice.ts'
import { alpineExchange } from './exchange-alpine.ts'
import { dockfloor } from './dockfloor.ts'
import { pedestal,receiver } from './receiver.ts'
import { foldcycle } from './foldcycle.ts'

export function dockFixtures(a:Yard,loaded:boolean) {
  dockfloor(a)
  if(a.ice)iceExchange(a)
  else if(a.dust)dustExchange(a)
  else alpineExchange(a)
  for(const s of pair) {
    pedestal(a,s*.455)
    receiver(a,s*.455,loaded&&s===1)
  }
}

export function dock(a:Yard) {
  dockFixtures(a,true)
  foldcycle(a,.455)
}
