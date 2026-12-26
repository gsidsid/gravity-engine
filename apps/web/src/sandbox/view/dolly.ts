import {Vector3 as V,Quaternion as Q} from '@babylonjs/core/Maths/math.vector'
import {RADIUS,type Triple} from '../simulation/schema'
import {clamp,local} from '../simulation/frames'
import {lerp,logLerp,smooth} from './navigation'
type Frame=ReturnType<typeof local>
export type Lens={alpha:number,beta:number,radius:number,roll:number,fov:number}
const v=(x:Triple)=>new V(...x)
function orientation(back:V,sky:V,roll=0){
 const right=V.Cross(sky,back).normalize()
 const vertical=V.Cross(back,right).normalize()
 const roof=vertical.scale(Math.cos(roll)).add(right.scale(Math.sin(roll)))
 return Q.RotationQuaternionFromAxis(V.Cross(roof,back),roof,back)
}
function outward(x:Lens){
 return new V(Math.cos(x.alpha)*Math.sin(x.beta),Math.cos(x.beta),Math.sin(x.alpha)*Math.sin(x.beta))
}
function frame(q:Q){
 return {nose:new V(0,0,-1).applyRotationQuaternion(q),roof:V.Up().applyRotationQuaternion(q)}
}
export const mapLens=():Lens=>({alpha:1.025,beta:.59,radius:5*RADIUS,roll:0,fov:.69})

// One reversible optical path. Use metres in the local chart for both lenses
// and only change units at the GPU boundary. `ground` is the height of the land
// at an offset east and south of the ship, from the same origin as the lens. Map orientation is inertial, so
// a new flight sample or a change in time acceleration cannot turn the globe.
export function dolly(level:number,track:Lens,globe:Lens,h:Frame,ship:Q,alt:number,clearance:number,target:V,aspect:number,
 ground?:(x:number,z:number)=>number) {
 const panel=1-smooth(.025,1,level)
 const seat=1-smooth(1.04,1.38,level)
 const reveal=smooth(1.225,1.405,level)
 const station=smooth(1.34,2,level)*(1-smooth(2,2.89,level))
 const wide=smooth(2.32,3.03,level)
 const orbit=smooth(3.56,3.976,level)
 const angle=.4*panel
 const nose=V.Right().applyRotationQuaternion(ship)
 const roof=V.Up().applyRotationQuaternion(ship)
 const inner=orientation(nose.negate().scale(Math.cos(angle)).add(roof.scale(Math.sin(angle))),roof)
 // Pull up clear of the cabin before revealing its skin. The same transform
 // works at arbitrary roll and with either the nose or tail aimed at nadir.
 const path=smooth(1.125,2,level)
 const start=new V(8.92,1.66,-.12).applyRotationQuaternion(ship)
 const crest=new V(3.1,6.98,-.05).applyRotationQuaternion(ship)
 const exit=V.Lerp(start,crest,smooth(1,1.33,level))
 const depth=lerp(1.08-.58*panel,track.fov,smooth(1.21,2,level))
 // At low altitude the wide lens must rise out of the port structures
 // instead of retreating behind a service tower at the original elevation.
 const lift=wide*(1-smooth(650,3400,alt))
 const near=outward({...track,beta:lerp(track.beta,Math.min(track.beta,.925),lift)})
 near.y=Math.max(near.y,clamp((1-clearance)/track.radius,-.999,.96))
 near.normalize()
 // The last few millimetres of travel permit pulling past the first orbit
 // to inspect a distant apoapsis or a high-energy transfer.
 const far=Math.max(1750,track.radius*5.25)
 const mapRange=globe.radius*Math.max(1,1.155/aspect)
 const range=level<=3?logLerp(track.radius,far,clamp(level-2)):
   level<=4?logLerp(far,mapRange,level-3):mapRange*Math.exp(4.1*(level-4))
 // The land can rise behind the ship. Swing the lens up over it, so that the
 // ship stays in the middle.
 const above=(d:V)=>{
   const h=ground?.(d.x*range,d.z*range)??NaN
   return Number.isFinite(h)?d.y*range-h-1.5:0
 }
 if(level>1.2&&level<=3&&above(near)<0){
   const turn=Math.atan2(near.z,near.x),low=Math.asin(near.y),top=1.44
   const at=(e:number)=>new V(Math.cos(turn)*Math.cos(e),Math.sin(e),Math.sin(turn)*Math.cos(e))
   let a=low,b=low
   while(b<top&&above(at(b))<0){a=b;b=Math.min(top,b+.06)}
   for(let k=0;k<8;k++){const m=(a+b)/2;if(above(at(m))<0)a=m;else b=m}
   near.copyFrom(at(b))
 }
 const away=orientation(near,V.Up(),track.roll)
 const outer=outward(globe)
 const eciBack:Triple=[outer.z,outer.x,outer.y]
 const scope=orientation(v(h.project(eciBack)),v(h.project([0,0,1])))
 const fov=lerp(depth,globe.fov,smooth(3,3.75,level))
 const towardEarth=smooth(1.4e6,mapRange*.98,range)
 const rotation=Q.Slerp(Q.Slerp(inner,away,path),scope,smooth(3.015,3.91,level))
 const axes=frame(rotation)
 const radial=RADIUS+alt
 const base=new V(0,-radial*towardEarth,0).add(target.scale(station))
 const outside=axes.nose.scale(-range).add(base)
 const eye=V.Lerp(exit,outside,smooth(1.26,2,level))
 // A shallow exterior orbit can point under a mountain. Keep the lens out
 // of the apron and constrain the long dolly to an above-ground arc.
 const floor=level<2.5?clearance:Math.min(clearance,alt)
 if(level>1.2&&eye.y < 1-floor&&range<2.2*RADIUS){
   const limit=Math.sqrt(Math.max(0,(RADIUS+Math.max(0,alt-floor)+1)**2-eye.x*eye.x-eye.z*eye.z))
   if(limit>0)eye.y=Math.max(eye.y,limit-radial)
 }
 if(level>1.2&&level<=3){
   const h=ground?.(eye.x,eye.z)??NaN
   if(eye.y<h+1)eye.y=h+1
 }
 const factor=Math.min(1,14500/range)
 const position=eye.scale(factor)
 const center=new V(0,-radial/RADIUS,0).subtract(eye.scale(1/RADIUS))
 const eciEye=h.east.map((e,i)=>(e*eye.x+h.up[i]*(radial+eye.y)-h.north[i]*eye.z)*8/RADIUS) as Triple
 return {panel,seat,reveal,station,wide,orbit,angle,range,view:{...axes,eye:position},center,eciEye,fov,factor,
         height:(center.length()-1)*RADIUS}
}

