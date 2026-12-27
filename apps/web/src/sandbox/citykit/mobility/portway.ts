import type { Capital } from '../../urban/chart'

export type PortRail={x:number,z:number,y:number,dx:number,dz:number,length:number}
/** Open end of the covered station gallery and number of full 64 m
 * sections to its downstream interchange. Direction is gate-local +X. */
export const trunkEnds = {
  alpine:   {x:3520,y:-416,z:-1490,sections:12,depth:298},
  badlands: {x:2220,y:-523,z:-1590,sections:13,depth:329},
  ice:      {x:4180,y:-580,z:-1660,sections:6,depth:298},
}
const themes=['alpine','badlands','ice'] as const
export function portRail(city:Capital):PortRail|undefined {
  if(!city.gate)return
  const [x,z,y,,c,s,role]=city.gate
  const p=trunkEnds[themes[role]]
  return {x:x+p.x*c+p.z*s,z:z-p.x*s+p.z*c,y:y+p.y,dx:c,dz:-s,length:p.sections*64}
}
