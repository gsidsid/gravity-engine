import type { Coating } from '../../vessel/geometry'
import type { Yard } from '../../urban/admiralty/works'
import { castText } from '../letterpress/cast'
import { Z } from '../../vessel/geometry'
import { weld } from '../fabric/armour'

// One badge with one baseline, even on the overhead top reading.
export function a1(d:Yard,x:number,y:number,z:number,h:number,m:Coating){
  const rise=Math.min(.122,h*.029)
  castText(d.t,d.theme,'A1',h*1.158,h,m,Z,(a,b,c)=>[x+a,y+b,z+rise+c],rise+.017,weld,true)
}
