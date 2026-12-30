import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import type { Coating } from '../../vessel/geometry'
import type { ReturnLight } from './returnsPlan'
import { cabinet } from './returnsJoinery'
import { serviceWall } from '../fitout/serviceWall'
import { bathing, laundry } from '../merchants/diningServiceLinen'
import { repairBench, toolDock } from '../merchants/diningServiceTool'
import { cutOff, handoff, recoil } from './returnsTrade'
import { diningKiosk } from '../merchants/diningKiosk'

// The public returns window uses the opposite face from the attended
// counter. All parts are measured back from the same glazing stops used by
// the installed transparent surface. No extra footprint behind the shop.
export function serviceCase(g:Works,theme:PortTheme,lod:number,p:ReturnLight,trim:Coating){
  if(p.name==='BROTH')return diningKiosk(g,theme,lod,p,trim)
  const b=cabinet(g,theme,lod,p,trim)
  serviceWall(g,theme,lod,p)
  switch(p.name){
    case 'STEAM PRESS':
      laundry(b)
      handoff(b[3],'CLAIM')
      break
    case 'BATHS':
      bathing(b)
      handoff(b[2],'LINEN')
      break
    case 'TOOL HIRE':
      cutOff(b[0])
      repairBench(b[1])
      handoff(b[2],'RETURN')
      recoil(b[3])
      toolDock(b[4])
      break
  }
}
