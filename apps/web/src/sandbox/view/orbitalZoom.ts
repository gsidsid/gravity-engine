import {Quaternion as Q, Vector3 as V} from '@babylonjs/core/Maths/math.vector'
import {lenses, logLerp, smooth} from './navigation.ts'

// Track the pose actually displayed on the preceding draw. Choosing the
// short arc afresh between both endpoints can swap paths by 180 degrees
// under a small drag, or even when only the local horizon is moving.
export function orbitArc(){
 let previous:{a:Q,b:Q,t:number,view:Q,span:'map'|'chase'}|undefined
 return {
   reset(){previous=undefined},
   turn(a:Q,b:Q,t:number,span:'map'|'chase'='map'){
     let view:Q
     // A direct cockpit-to-map jump can skip the ordinary reset in
     // between. Never transport a pose between those two frames.
     if(!previous||previous.span!==span)view=Q.Slerp(a,b,t)
     else{
       const p=previous
       // Follow input at both ends before advancing along the part
       // of the arc still in front of the lens. Only incremental
       // rotations are interpolated, even through a full turn.
       const local=a.multiply(p.a.conjugate())
       const orbit=b.multiply(p.b.conjugate())
       const advanced=Q.Slerp(local,orbit,p.t).multiply(p.view).normalize()
       view=t>p.t?Q.Slerp(advanced,b,(t-p.t)/(1-p.t)):
         t<p.t?Q.Slerp(advanced,a,(p.t-t)/p.t):advanced
     }
     previous={a,b,t,view,span}
     return view
   }
 }
}
export type OrbitArc=ReturnType<typeof orbitArc>

// Match the exponential distance on either side of the full-map shortcut.
// Ease its logarithmic speed to the deep-space rate over the last quarter.
export function followRange(level:number,far:number,full:number){
 const pull=4.1
 if(level>=4)return full*Math.exp(pull*(level-4))
 const rise=Math.log(full/far)
 const t=Math.max(0,4*level-15)
 return far*Math.exp((level-3)*rise+.25*(rise-pull)*t*t*(1-t))
}

/** A landmark's scale depends on height above the surface. Interpolate
 * log height from rest at closest orbit to the speed of the distant map.
 * A parked map must not follow the altitude of the ship underneath it. */
export function orbitRange(level:number,closest:number,mapRange:number,radius:number){
 const pull=4.1
 if(level>=4)return mapRange*Math.exp(pull*(level-4))
 const width=4-lenses.nearOrbit
 const t=(level-lenses.nearOrbit)/width
 const near=closest-radius,high=mapRange-radius
 const leave=width*pull*mapRange/high
 const rise=t*t*((3-2*t)*Math.log(high/near)-(1-t)*leave)
 return radius+near*Math.exp(rise)
}

/**
 * Leave the local frame looking down. Then move the focus and the view
 * around the sphere on the same arc. Interpolating two eye positions on
 * opposite sides of a planet would put the camera inside it.
 */
export function overhead(level:number,range:number,radial:number,closest:number,far:number,away:Q,scope:Q,arc?:OrbitArc){
 const centre=new V(0,-radial,0)
 if(level>=lenses.nearOrbit)return {rotation:scope,base:centre}
 const above=V.Up()
 const back=new V(0,0,1).applyRotationQuaternion(away).normalize()
 // Take the shortest swing to the vertical without losing the camera roll.
 const vertical=Q.FromUnitVectorsToRef(back,above,new Q()).multiply(away).normalize()
 // The real ground is stored in a local tangent plane until 14.5 km.
 // Aiming at the planet any earlier would move it out from under the ship.
 const elevated=3.18
 if(level<=elevated)return {rotation:Q.Slerp(away,vertical,smooth(3,elevated,level)),base:V.Zero()}

 const turn=smooth(elevated,lenses.nearOrbit,level)
 const rotation=arc?arc.turn(vertical,scope,turn):Q.Slerp(vertical,scope,turn)
 // Never subtract a growing fraction of a planet radius from the lens
 // height. Rise monotonically from the last unscaled view to the first
 // orbital one, even when the latter is on the night side.
 const start=logLerp(far,closest,(elevated-3)/(lenses.nearOrbit-3))
 const span=closest-start
 const gained=Math.max(0,range-start)
 const room=span-radial
 // Move the aim towards the centre with zero initial slope, preserving
 // the speed of the eye at the join. Near a high ship the map can
 // actually be closer to sea level than its launch position.
 // Ease the last half of the rising arm to the same zero radial speed
 // as a descending one. Only the altitude changes, never the bearing.
 const settle=Math.max(0,2*gained/span-1)
 const lifted=gained+(span-gained)*settle*settle
 const travel=room>0?lifted*room/(room+radial*lifted/span):room*smooth(0,span,gained)
 const arm=Math.max(0,radial+travel-gained)
 const base=centre.add(new V(0,0,arm).applyRotationQuaternion(rotation))
 return {rotation,base}
}
