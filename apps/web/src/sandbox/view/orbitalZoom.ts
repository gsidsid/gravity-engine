import {Quaternion as Q, Vector3 as V} from '@babylonjs/core/Maths/math.vector'
import {lenses, logLerp, smooth} from './navigation.ts'

/**
 * Leave the local frame looking down. Then move the focus AND the view
 * around the sphere on the same arc. Interpolating two eye positions on
 * opposite sides of a planet would put the camera inside it.
 */
export function overhead(level:number,range:number,radial:number,closest:number,far:number,away:Q,scope:Q){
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
 const rotation=Q.Slerp(vertical,scope,turn)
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
 const travel=room>0?gained*room/(room+radial*gained/span):room*smooth(0,span,gained)
 const arm=Math.max(0,radial+travel-gained)
 const base=centre.add(new V(0,0,arm).applyRotationQuaternion(rotation))
 return {rotation,base}
}
