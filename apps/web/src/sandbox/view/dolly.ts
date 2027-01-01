import {followRange,orbitRange,overhead,type OrbitArc} from './orbitalZoom'
import {avoidTerrain} from './terrainCamera'
import type {CityArm} from './cityCamera'
import {clearHull} from './hullCamera'
import {Vector3 as V,Quaternion as Q} from '@babylonjs/core/Maths/math.vector'
import {RADIUS,type Triple} from '../simulation/schema'
import {clamp,local} from '../simulation/frames'
import {lenses,lerp,logLerp,smooth} from './navigation'
type Frame=ReturnType<typeof local>
export type Lens={alpha:number,beta:number,radius:number,roll:number,fov:number,planet?:boolean}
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
// Follow the local horizon and keep the ship under the reticle. A pilot
// can still ask for an inertial, planet-centred view of a waypoint or node.
export const mapLens=(alpha=1.025):Lens=>({alpha,beta:.59,radius:5*RADIUS,roll:0,fov:.69})
export const planetLens=(alpha:number,beta:number):Lens=>({...mapLens(alpha),beta,planet:true})
// A ray toward the ship must clear the solid planet even at the lowest
// elevation. Allow a view toward space from below an orbiting vehicle.
export const mapTilt=(alt:number)=>Math.PI/2-.08+Math.acos(RADIUS/(RADIUS+Math.max(0,alt)))

// Frame the target above centre without moving the eye. ArcRotateCamera's
// screen offset translates the view *after* terrain clearance and can sink
// an otherwise safe camera several metres into an uphill slope.
export function frameAbove(view:{eye:V,nose:V,roof:V},fov:number,fraction:number){
 if(!fraction)return view
 const a=Math.atan(2*fraction*Math.tan(fov/2)),c=Math.cos(a),s=Math.sin(a)
 const {eye,nose,roof}=view
 return {eye,nose:nose.scale(c).subtract(roof.scale(s)),roof:roof.scale(c).add(nose.scale(s))}
}

// One reversible optical path. Use metres in the local chart for both lenses
// and only change units at the GPU boundary. `ground` is the height of the land
// at an offset east and south of the ship, from the same origin as the lens. `tip`
// turns the view from outside to another up than away from the planet.
export function dolly(level:number,track:Lens,globe:Lens,h:Frame,ship:Q,alt:number,clearance:number,target:V,aspect:number,
 levelHorizon=false, ground?:(x:number,z:number)=>number, tip?:Q,arc?:OrbitArc,city?:CityArm) {
 const swinging=level>1.125&&level<lenses.close
 if(!swinging&&(level<=(globe.planet?3.18:3)||level>=(globe.planet?lenses.nearOrbit:3.5)))arc?.reset()
 const panel=1-smooth(.025,1,level)
 const seat=1-smooth(1.04,1.38,level)
 const reveal=smooth(1.225,1.405,level)
 const station=smooth(1.34,2,level)*(1-smooth(2,2.89,level))
 const wide=smooth(2.32,3.03,level)
 const orbit=smooth(3.05,lenses.map,level)
 const angle=.4*panel
 const nose=V.Right().applyRotationQuaternion(ship)
 const roof=V.Up().applyRotationQuaternion(ship)
 // A horizon is ill-defined when looking almost vertically. Retain
 // the actual roof through a pole or an inverted maneuver. Blend the
 // pilot view only for upright, low-bank atmospheric flight.
 const axis=nose.negate().scale(Math.cos(angle)).add(roof.scale(Math.sin(angle)))
 const levelWeight=levelHorizon?(1-panel)*smooth(.19,.82,roof.y)*(1-smooth(.62,.94,Math.abs(axis.y))):0
 const inner=orientation(axis,V.Lerp(roof,V.Up(),levelWeight))
 // Lift above the bow before moving aft. At the start of the exterior
 // draw (1.225) the entire nose is still below the pilot's field of view.
 const path=smooth(1.125,lenses.close,level)
 const aft=smooth(1.21,1.4,level)
 const exit=new V(lerp(8.92,3.1,aft),lerp(1.66,6.98,smooth(1,1.33,level)),lerp(-.12,-.05,aft)).applyRotationQuaternion(ship)
 const depth=lerp(1.08-.58*panel,track.fov,smooth(1.21,2,level))
 // Raise the wide lens before it can retreat into a ridge or look
 // under the orbital shell. Ease out once the entire zoom stays above it.
 const lift=smooth(2,2.95,level)*(1-smooth(10500,29000,alt))
 // Only explicit globe presets interpolate a move to the planet centre.
 const far=Math.max(5800,track.radius*15)
 const close=clamp(track.radius*.335,18,38)
 const mapRange=globe.radius*Math.max(1,1.155/aspect)
 const closest=Math.max(1.152*RADIUS,mapRange*.23)
 const range=level<=2?logLerp(close,track.radius,clamp((level-lenses.close)/(2-lenses.close))):
   level<=3?logLerp(track.radius,far,level-2):
   !globe.planet?followRange(level,far,mapRange):
   level<=lenses.nearOrbit?logLerp(far,closest,(level-3)/(lenses.nearOrbit-3)):
   orbitRange(level,closest,mapRange,RADIUS)
 // A view from beneath the hull would hit level ground almost
 // vertically. Round that corner ahead of the final clearance check.
 const margin=3.06+Math.min(36,.023*range)
 const limitBeta=Math.PI/2+Math.atan2(Math.max(0,clearance-margin),range)
 const near=outward({...track,beta:Math.min(limitBeta,lerp(track.beta,Math.min(track.beta,.925),lift))})
 near.y=Math.max(near.y,clamp((1-clearance)/track.radius,-.999,.96))
 near.normalize()
 // Continue the last safe bearing into the overhead arc. Dropping
 // terrain clearance at exactly level three can swing behind a ridge.
 if(ground&&level>1.2&&level<3.18&&alt<8500){
   const weight=globe.planet?1:1-smooth(3.14,3.18,level)
   const open=weight<1?near.clone():undefined
   avoidTerrain(near,Math.min(far,range),ground)
   city?.(near,range)
   if(open)V.LerpToRef(open,near,weight,near).normalize()
 }
 const upright=orientation(near,V.Up(),levelHorizon||tip?0:track.roll)
 const away=tip?tip.multiply(upright):upright
 const fov=lerp(depth,globe.fov,smooth(3,3.75,level))
 const radial=RADIUS+alt
 let rotation:Q,base:V
 if(level>3&&!globe.planet){
   const back=outward({...globe,beta:clamp(globe.beta,.025,mapTilt(alt))})
   const scope=orientation(back,V.Up())
   const turn=smooth(3,3.5,level)
   rotation=arc&&turn<1?arc.turn(away,scope,turn):Q.Slerp(away,scope,turn)
   base=V.Zero()
 }else if(level>3){
   const outer=outward(globe)
   const eciBack:Triple=[outer.z,outer.x,outer.y]
   const scope=orientation(v(h.project(eciBack)),v(h.project([0,0,1])))
   const view=overhead(level,range,radial,closest,far,away,scope,arc)
   rotation=view.rotation
   base=view.base
 }else{
   // A roll through inverted flight or a drag across the bow can
   // exchange the two shortest turns while the pilot is between views.
   rotation=swinging&&arc?arc.turn(inner,away,path,'chase'):Q.Slerp(inner,away,path)
   base=target.scale(station)
 }
 const axes=frame(rotation)
 const outside=axes.nose.scale(-range).add(base)
 const eye=V.Lerp(exit,outside,smooth(1.26,lenses.close,level))
 // A shallow exterior orbit can point under a mountain. Keep the lens out
 // of the apron and constrain the long dolly to an above-ground arc.
 const floor=level<2.5?clearance:Math.min(clearance,alt)
 if(level>1&&range<14500){
   let land=ground?.(eye.x,eye.z)??NaN
   // In a low inverted pass the ground can block the lift. Slide forward
   // in the tangent plane so the clearance clamp cannot pin us to the roof.
   if(level<1.405){
     const blocked=1+Math.max(-floor,Number.isFinite(land)?land:-Infinity)-eye.y
     if(blocked>0){
       const step=Math.min(8,2*blocked)*smooth(1,1.2,level)*(1-smooth(1.24,1.405,level))
       eye.x+=nose.x*step
       eye.z+=nose.z*step
       land=ground?.(eye.x,eye.z)??NaN
     }
   }
   if(eye.y<land+1)eye.y=land+1
   // Guard the ship-centred chord over the hull. Keep station
   // framing independent and sample the ground at the corrected eye.
   if(level>1.225&&level<lenses.close&&target.lengthSquared()===0&&clearHull(eye,axes,nose,roof,level,floor)){
     land=ground?.(eye.x,eye.z)??NaN
     if(eye.y<land+1)eye.y=land+1
   }
 }
 if(level>1&&level<3.18&&eye.y < 1-floor&&range<2.2*RADIUS){
   const limit=Math.sqrt(Math.max(0,(RADIUS+Math.max(0,alt-floor)+1)**2-eye.x*eye.x-eye.z*eye.z))
   if(limit>0)eye.y=Math.max(eye.y,limit-radial)
 }
 const factor=Math.min(1,14500/range)
 const position=eye.scale(factor)
 const center=new V(0,-radial/RADIUS,0).subtract(eye.scale(1/RADIUS))
 const eciEye=h.east.map((e,i)=>(e*eye.x+h.up[i]*(radial+eye.y)-h.north[i]*eye.z)*8/RADIUS) as Triple
 const eciBack=level>=lenses.map?h.east.map((e,i)=>-e*axes.nose.x-h.up[i]*axes.nose.y+h.north[i]*axes.nose.z) as Triple:undefined
 return {panel,seat,reveal,station,wide,orbit,angle,range,view:{...axes,eye:position},center,eciEye,eciBack,fov,factor,
         height:(center.length()-1)*RADIUS}
}

