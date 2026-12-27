import type { V } from '../../vessel/geometry'
import { type Yard } from './coachwork.ts'
import { scoria } from './scoria.ts'
import { firn } from './firn.ts'
import { traction, roadWheel } from './traction.ts'
import { alpine } from './alpine.ts'

export function chassis(a:Yard,p:V,r:number,h:number) {
  if(a.fine)traction(a,p,r,h)
  else roadWheel(a,p,r,h)
  if(a.ice)return firn(a)
  if(a.dust)return scoria(a)
  alpine(a,p,r,h)
}
