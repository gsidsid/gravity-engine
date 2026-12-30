import { specify, standardOf } from '../../citykit/letterpress/measure'
import type { Yard, Pose } from '../../port/fabrication'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, type Coating, X,Y,Z, sub, add, mul, unit, cross } from '../../vessel/geometry'

import {type Interchange} from './survey'
export {concoursePlan, rail, floor, walk, edge, signs, type Design, type Interchange} from './survey'
export const finish={
 ivory:metal.ceramic(0xd4d2c5),talc:metal.ceramic(0xacb1af),jet:metal.carbon(0x29333a),
 graphite:metal.elastic(0x1b2328),iron:metal.carbon(0x44505a),hull:metal.enamel(0x455667),
 brass:metal.satin(0xaf8754),zinc:metal.turned(0xb9bfbb),copper:metal.enamel(0x9e522e),
 dusk:metal.glass(0x193748),reed:metal.enamel(0x29665e),linen:metal.grit(0xc4bda9),
 stone:metal.grit(0x878783),ground:metal.grit(0x63676a),track:metal.grit(0x3a4248),amber:metal.grit(0xd39438),
 honey:metal.optic(0xffcf83), opal:metal.optic(0xffebc4),cloud:metal.optic(0xbbe7f4),
 green:metal.optic(0x61dcb5), clear:metal.clear(0x8cbad2)
}

type Creation=(w:Works)=>void
export function placement(b:Interchange,x=0,y=0,z=0,yaw=0,sy=1):Pose {
 const c=Math.cos(b.turn),s=Math.sin(b.turn)
 return [b.x+c*x-s*z,b.base+y,b.z+s*x+c*z,-(b.turn+yaw)*2/Math.PI,1,sy,1]
}

export function mounts(yard:Yard,site:Interchange,level:'near'|'far'){
 const far=level==='far'
 const standard=standardOf(yard)
 function part(name:string,make:Creation,poses:Pose[],detail?:Creation,radius=108){
  const tag='Concourse • '+level+' • '+name
  // Yard.parts and the close-detail builder each allocate a fresh Works.
  // Carry the station's commission into both deferred drawing callbacks.
  yard.order(tag,w=>make(specify(w,standard)),...poses)
  if(detail&&!far)yard.detail(tag,w=>detail(specify(w,standard)),radius)
 }
 const pose=(x=0,y=0,z=0,a=0,sy=1)=>placement(site,x,y,z,a,sy)
 return {part, pose, site, far}
}
export type Mount=ReturnType<typeof mounts>

// Vertical stack of profiled horizontal sections. The last two values are the
// displacement in X and the negative displacement in Z. All sizes are radii.
type Profile=[h:number,rx:number,rz:number,cut:number,dx?:number,dz?:number]
export function stack(w:Works,m:Coating,at:V,...rows:Profile[]){
 w.g.loft(m,rows,at,[Y,X,[0,0,-1]])
}
export function cast(w:Works,m:Coating,at:V,rx:number,h:number,rz:number,chamfer:number){
 stack(w,m,at,[-h/2,rx,rz,chamfer],[h/2,rx,rz,chamfer])
}
export function planar(w:Works,m:Coating,c:V,u:V,v:V){
 const a=add(c,u),b=sub(c,u)
 w.g.face([add(a,v),sub(a,v),sub(b,v),add(b,v)],m,cross(u,v))
}
export const panel=(w:Works,m:Coating,x:number,y:number,z:number,width:number,h:number,side=1)=>
 planar(w,m,[x,y,z],[side*width/2,0,0],[0,h/2,0])
export const strip=(w:Works,m:Coating,x:number,y:number,z:number,width:number,d:number)=>
 planar(w,m,[x,y,z],[width/2,0,0],[0,0,-d/2])

// A plate bent along an arbitrary section in the y,z plane. The hull, inner
// return and both exposed edges stay closed, including at the crown.
export function skin(w:Works,stock:Coating,liner:Coating,a:number,b:number,profile:[number,number][],thickness:number){
 const g=w.g,at=(x:number,i:number,h=0):V=>[x,profile[i][0]-h,profile[i][1]]
 for(let i=1;i<profile.length;i++){
  const j=i-1
  g.face([at(a,j),at(b,j),at(b,i),at(a,i)],stock,Y)
  g.face([at(a,j,thickness),at(b,j,thickness),at(b,i,thickness),at(a,i,thickness)],liner,[0,-1,0])
  for(const x of [a,b])g.face([at(x,j),at(x,i),at(x,i,thickness),at(x,j,thickness)],stock,[x===a?-1:1,0,0])
 }
 for(const i of [0,profile.length-1])g.face([at(a,i),at(b,i),at(b,i,thickness),at(a,i,thickness)],stock,mul(Z,i?1:-1))
}

// Handrail lengths are specified by the two ends of the usable opening.
// The glass infill is omitted to keep an open view across the railway.
export function railings(w:Works,a:V,b:V,detail:boolean){
 const g=w.g,dp=sub(b,a),distance=Math.hypot(...dp),step=unit(dp)
 const point=(u:number,y:number)=>add(add(a,mul(step,u)),mul(Y,y))
 g.beam(finish.iron,point(0,.086),point(distance,.086),.16,.136)
 if(!detail) {
  g.beam(finish.zinc,point(0,1.11),point(distance,1.11),.101,.09)
 }else{
  g.pipe(finish.zinc,point(0,1.116),point(distance,1.116),.044,10)
  for(const y of [.37,.632,.893]) g.pipe(finish.iron,point(0,y),point(distance,y),.021,6)
 }
 const n=Math.ceil(distance/(detail?2.14:4.5))
 for(let i=0;i<=n;i++){
  const x=i*distance/n
  g.beam(finish.iron,point(x,0),point(x,1.104),.071,.079)
  if(detail)g.box(finish.brass,point(x,1.004),[.102,.079,.099])
 }
}
