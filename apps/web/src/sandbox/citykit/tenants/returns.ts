import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import type { Coating } from '../../vessel/geometry'
import type { ReturnLight } from './returnsPlan'
import { cabinet } from './returnsJoinery'
import { serviceWall } from '../fitout/serviceWall'
import { folded, hanging, recuperator, towels } from './returnsLinen'
import { cells, cutOff, handoff, recoil, urns } from './returnsTrade'
import { larder } from '../merchants/larder'

// The public returns window uses the opposite face from the attended
// counter. All parts are measured back from the same glazing stops used by
// the installed transparent surface. No extra footprint behind the shop.
export function serviceCase(g:Works,theme:PortTheme,lod:number,p:ReturnLight,trim:Coating){
  const b=cabinet(g,theme,lod,p,trim)
  serviceWall(g,theme,lod,p)
  switch(p.name){
    case 'STEAM PRESS':
      recuperator(b[0])
      hanging(b[1],0)
      hanging(b[2],1)
      handoff(b[3],'CLAIM')
      folded(b[4],1)
      folded(b[5],2)
      break
    case 'BATHS':
      urns(b[0],true)
      towels(b[1])
      handoff(b[2],'LINEN')
      break
    case 'BROTH':
      handoff(b[1],'')
      larder(b,theme)
      break
    case 'TOOL HIRE':
      cutOff(b[0])
      cells(b[1],0)
      handoff(b[2],'RETURN')
      recoil(b[3])
      cells(b[4],2)
      break
  }
}
