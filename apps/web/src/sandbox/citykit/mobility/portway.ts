import type { Capital } from '../../urban/chart'
import trunkEnds from './trunkEnds.json' with {type:'json'}

export type PortRail={x:number,z:number,y:number,dx:number,dz:number,length:number}
/** Open end of the covered station gallery and number of full 64 m
 * sections to its downstream interchange. Direction is gate-local +X. */
export { trunkEnds }
const themes=['alpine','badlands','ice'] as const
export function portRail(city:Capital):PortRail|undefined {
  if(!city.gate)return
  const [x,z,y,,c,s,role]=city.gate
  const p=trunkEnds[themes[role]]
  return {x:x+p.x*c+p.z*s,z:z-p.x*s+p.z*c,y:y+p.y,dx:c,dz:-s,length:p.sections*64}
}
