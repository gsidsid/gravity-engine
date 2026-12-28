import type { Collector } from '../tenants/returnsFilm'
import type { ReturnLight } from '../tenants/returnsPlan'
import { salesLayout } from './salesPlan'

export const sill=.193,top=2.954
type WindowBay={panel:ReturnLight,x:number,z:number,width:number}
const glazing=new Map<number,WindowBay[]>()

/** The pressure shoes follow the actual vehicle axes, with no bar across
 * a display centreline. Clear, two-sided panes use the existing street
 * transparency queue and stay separate from the opaque shop model. */
export function salesPanes(family:number){
  let run=glazing.get(family)
  if(run)return run
  const {owner,v,mullions}=salesLayout(family)
  run=[]
  for(let j=1;j<mullions.length;j++){
    const l=mullions[j-1],r=mullions[j],width=r-l-.105
    const panel:ReturnLight={name:owner,wall:0,back:0,liner:0,glass:0,
      span:width+.038,sill:sill-.031,head:top+.024,height:top-sill,hatch:-1,bars:[0,1]}
    run.push({panel,x:(l+r)*.5,z:v-.461,width})
  }
  glazing.set(family,run)
  return run
}

export function salesGlass(out:Collector,stakes:Float32Array,i:number,family:number){
  const t=i*16,c=stakes[t],s=stakes[t+8],y=stakes[t+13]
  for(const q of salesPanes(family)){
    const x=stakes[t+12]+c*q.x+s*q.z,z=stakes[t+14]-s*q.x+c*q.z
    out.set(q.panel,x-.008*s,y,z-.008*c,c,s)
    out.set(q.panel,x+.008*s,y,z+.008*c,-c,-s)
  }
}
