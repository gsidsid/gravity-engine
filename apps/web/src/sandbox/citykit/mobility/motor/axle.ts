import type { Car } from '../../../urban/fleet/schedule'
import { type Axes, type Coating, type V, Y } from '../../../vessel/geometry'
import { casing } from './axleTyre'
import { rim } from './axleRim'
import { drive } from './axleHub'

// All section drawings use tyre half-width laterally, rolling radius
// radially. The stationary kingpin and the spin/swivel group live in
// wheels.ts. A point on the tread never depends on camera range.
type Course=[depth:number,radius:number]
function wheel(b:Car,s:number,z:number) {
  const {t,model,r,halfTyre:d,fine}=b
  const p:V=[s*b.track,r,z],axis:Axes=[[s,0,0],Y,[0,0,s]]
  const n=fine?40:model===4||model===0?28:20
  const heavy=model===1||model===2||model===5
  const power=z<0&&(heavy||model===3)
  const seat=[.66,.548,.571,.627,.694,.596][model]
  const core=[.246,.313,.291,.328,.258,.292][model]+(power?.026:0)
  const at=(x:number,y:number,a:number):V=>[
    p[0]+s*d*x,r+r*y*Math.cos(a),z+s*r*y*Math.sin(a),
  ]
  const turn=(m:Coating,path:Course[],count=n,centre=p,flat=false)=>{
    const drawing=path.map(([x,y]):Course=>[x*d,y*r])
    t.turn(m,centre,drawing,count,axis,0,2*Math.PI,flat)
  }
  return {b,t,model,r,d,s,z,p,axis,n,fine,seat,core,heavy,power,at,turn}
}
export type Wheel=ReturnType<typeof wheel>

export function rollingSet(b:Car,s:number,z:number){
  const q=wheel(b,s,z)
  casing(q)
  rim(q)
  drive(q)
}
