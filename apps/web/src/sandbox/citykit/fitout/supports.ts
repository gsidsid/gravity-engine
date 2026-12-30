import { arcadeFoot } from './ballastPads.ts'
import type { Site } from '../../urban/fronts/site'
import { bench } from './supportsKit.ts'
import { suspension } from './supportsRange.ts'
import { exchanger } from './supportsFrost.ts'
import { girder } from './supportsCopper.ts'

// Preserve the surveyed foot centres and the full 6.4 m central passage.
// Both rows support the same roof beam. The corner also collects runoff
// and the inner foot carries the aisle light. Nothing touches the signs.
export function arcadeSeat(b:Site,s:number,corner:boolean){
  const x=(corner?b.edge-.706:b.side+.821)*s
  const z=b.front+b.plan.porch*(corner?.693:.634)
  return {x,z}
}
export function arcade(b:Site,s:number,corner:boolean){
  const {x,z}=arcadeSeat(b,s,corner)
  const theme=b.ice?'ice':b.dry?'badlands':'alpine'
  const key=b.plan.street[s<0?0:1][0]+(corner?' corner':' aisle')
  const p=bench(b.t,theme,key,x,z,b.fine)
  const flip=(b.id+(corner?1:0))%2===0
  const hand=s*(corner?-1:1)
  const frame={...p,b,hand,h:b.ceiling,corner,flip}
  if(b.ice)exchanger(frame)
  else if(b.dry)girder(frame)
  else suspension(frame)
  if(!b.ice)arcadeFoot(frame)
  return frame
}
export type Bearing=ReturnType<typeof bench>&{
  b:Site;hand:number;h:number;corner:boolean;flip:boolean
}
