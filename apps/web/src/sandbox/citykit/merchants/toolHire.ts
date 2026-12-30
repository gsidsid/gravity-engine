import type { Bay } from '../tenants/returnsJoinery'
import { consumables, sockets } from './toolHireStores'
import { corer, winch } from './toolHireIce'
import { pump, recovery } from './toolHireCopper'
import { railSaw, wash } from './toolHireRange'

// Same measured five panes and return drawer. Each tenant hires out
// complete equipment for the work done locally, including the fittings
// and consumables required to put it straight back into service.
export function cutOff(b:Bay){
  if(b.ice)corer(b)
  else if(b.dry)pump(b)
  else railSaw(b)
}

export function recoil(b:Bay){
  if(b.ice)winch(b)
  else if(b.dry)recovery(b)
  else wash(b)
}

export function cells(b:Bay,start:number){
  if(start===0)consumables(b)
  else sockets(b)
}
