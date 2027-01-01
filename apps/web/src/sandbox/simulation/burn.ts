import { engines } from '../avionics/vehicle.ts'
import { massWithoutFuel, type Maneuver, type Tick, type Triple } from './schema.ts'
import { mainExhaust } from '../avionics/propellant.ts'

export type Step=(from:Tick,dt:number,power:number,nose?:Triple)=>Tick
export const elapsed=(t:Tick)=>t.craft.state.time_s
/** Whether the flight is over and what is left falls to the ground. A rock or a
 * trunk can break the ship before it touches the ground. */
export const downed=({air,hardware,craft}:Tick)=>!!air&&(air.crashed||
 !air.landed&&!air.failed&&!!hardware?.failed&&craft.altitude_m-(air.ground_m??-Infinity)<100)
export const stopped=(t?:Tick)=>Boolean(t?.air?.landed||t?.air?.crashed||t?.craft.impact||t?.air?.failed||t?.hardware?.failed)
export const thrust=(t:Tick,power:number)=>power*(t.hardware?.thrust_fraction??1)*engines(t.setup).mainN
const dry=(t:Tick)=>massWithoutFuel(t.setup,t.hardware,t.air)
export const burnFuel=(t:Tick,dv:number)=>-(dry(t)+t.craft.state.fuel_kg)*Math.expm1(-dv/mainExhaust(t.setup))
export function delivered(start:Tick,end:Tick){
 // The trim manifold and the lift jets cannot pay off a planned axial burn.
 if(end.mainImpulse!==undefined)return end.mainImpulse
 const mass=(dry(start)+dry(end))/2
 return mainExhaust(start.setup)*Math.log((mass+start.craft.state.fuel_kg)/(mass+end.craft.state.fuel_kg))
}
export function cutoff(t:Tick,power:number,dv:number){
 const force=thrust(t,power)
 return force>0?burnFuel(t,dv)*mainExhaust(t.setup)/force:Infinity
}
export function interrupted(t:Tick):Maneuver['reason']{
 if(t.craft.impact||t.air?.landed||t.air?.crashed)return 'impact'
 if(t.hardware?.failed||t.air?.failed)return 'failure'
 if(!thrust(t,1))return 'drive'
 if(t.craft.state.fuel_kg<=0)return 'fuel'
}

// Propagate the actuators through a finite burn, stopping at the requested
// impulse, first terminal event or the forecast horizon. The nominal rocket
// equation alone cannot predict a hot drive or changing shield mass.
export function burnTrial(start:Tick,advance:Step,power:number,heading:Triple,dv:number,limit:number,
 sample?:(s:Tick)=>void,interval=15){
 let t=start,remaining=dv
 const max=elapsed(t)+limit
 for(let i=0;i<1600&&remaining>1e-6&&max-elapsed(t)>1e-8&&!interrupted(t);i++){
   const hot=(t.hardware?.drive.heat??0)>.7
   const step=Math.min(max-elapsed(t),cutoff(t,power,remaining),interval,hot||t.craft.altitude_m<=120001?.25:15)
   if(step<1e-9)break
   const next=advance(t,step,power,heading)
   if(elapsed(next)<=elapsed(t))break
   remaining-=delivered(t,next)
   t=next
   sample?.(t)
 }
 const reason:Maneuver['reason']=remaining>1e-5?interrupted(t)??((t.hardware?.thrust_fraction??1)<(start.hardware?.thrust_fraction??1)?'drive':'duration'):undefined
 return {t,reason,duration:elapsed(t)-elapsed(start)}
}
