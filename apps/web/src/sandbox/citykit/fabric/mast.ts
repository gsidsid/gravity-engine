import type { Yard } from '../../urban/admiralty/works'
import type { Program } from '../spine/plan'
import { commandSpine } from '../spine/spine'

/** Floor and ceiling are absolute elevations. A riser has a single
 * bearing centre. Only a horizontal roof terrace can change its width. */
export type Tier = [floor:number, ceiling:number, halfWidth:number, halfDepth:number]

export function mast(d:Yard, x:number, z:number, tiers:readonly Tier[], use:Program, seed:number) {
  let last:Tier|undefined
  for (const [i,tier] of tiers.entries()) {
    const [a,b,u,v]=tier
    if (!(a<b && u>0 && v>0) || last && (last[1]!==a || last[2]<u || last[3]<v))
      throw new RangeError('An occupied tier needs a continuous bearing on the floor beneath it')
    commandSpine(d,[[a,x,z,u,v],[b,x,z,u,v]],use,seed+i*7,true)
    last=tier
  }
}
