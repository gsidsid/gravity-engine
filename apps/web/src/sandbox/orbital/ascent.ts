import {bodyOf, type Body} from '../simulation/body.ts'
import {add, cross, dot, local, mag, scale, triad, unit} from '../simulation/frames.ts'
import {cutoff, stopped} from '../simulation/burn.ts'
import type {NodeSpec, State, Tick, Triple} from '../simulation/schema.ts'
import {latest} from './elements.ts'
import {limits} from './controls.ts'

type Event={point:Triple,seconds:number,altitude:number}

// The same point gravity as the worker's vacuum coast. Universal anomaly
// avoids dividing by angular momentum on a vertical hop, or by eccentricity
// on a circular orbit. This is a display estimate, never a simulation step.
export function ballistic(state:State,body:Body,datum=0){
 const {position_m:p,velocity_m_s:v}=state
 const {mu,radius_m:radius}=body
 const r=mag(p),root=Math.sqrt(mu),ground=radius+datum
 if(!(r>0&&ground>0&&Number.isFinite(r+mag(v)+ground)))return
 const alpha=2/r-dot(v,v)/mu,q=dot(p,v)/root,k=Math.sqrt(Math.abs(alpha))
 if(r<=ground&&q<=0)return
 // Universal f and g coefficients. Use the series near parabolic energy
 // and on very short arcs where subtracting nearly equal sines loses time.
 function terms(x:number){
   const a=x*k,s=alpha>0?Math.sin:Math.sinh,z=alpha*x*x
   const u=k?s(a)/k:x
   const half=k?s(a*.5)/k:x*.5,y=2*half*half
   const w=Math.abs(z)<1e-4?x*x*x*(1/6-z/120+z*z/5040):(x-u)/alpha
   const g=r*u+q*y
   return {u,y,g,seconds:(g+w)/root,distance:r+q*u+(1-alpha*r)*y}
 }
 function at(x:number):Event{
   const {y,g,seconds,distance}=terms(x)
   return {point:add(scale(p,1-y/r),scale(v,g/root)),seconds,altitude:distance-radius}
 }
 function solve(lo:number,hi:number,beyond:(x:number)=>boolean){
   for(let i=0;i<44;i++){
     const mid=.5*(lo+hi)
     if(beyond(mid))hi=mid
     else lo=mid
   }
   return (lo+hi)/2
 }
 // First radial turning points. A descending arc may reach the ground
 // before its mathematical apoapsis. In that case never suggest waiting.
 const bound=alpha>0
 const angle=bound?Math.atan2(q*k,1-alpha*r):0
 const high=bound?(Math.PI-angle)/k:Infinity
 const low=bound?(angle>0?2*Math.PI-angle:-angle)/k:
   q>=0?0:k?Math.atanh(-q*k/(1-alpha*r))/k:-q
 const hits=low>0&&terms(low).distance<=ground
 let end=hits?solve(q>0?high:0,low,x=>terms(x).distance<=ground):
   bound?2*Math.PI/k:Infinity
 // Bound work and projection even very close to escape. The orbital
 // editor has the same 12 h horizon. Open orbits stop at six radii.
 const outside=(x:number)=>{
   const t=terms(x)
   return t.seconds>=latest||(!bound&&t.distance>=6*radius)
 }
 let cap=Math.sqrt(r)
 while(cap<end&&!outside(cap))cap*=2
 cap=Math.min(cap,end)
 const cut=outside(cap)
 if(cut)end=solve(0,cap,outside)
 if(!(end>0&&Number.isFinite(end)))return
 const apex=high>=0&&high<=end?at(high):undefined
 const impact=hits&&!cut?at(end):undefined
 const path:Triple[]=[],times:number[]=[],heights:number[]=[]
 for(let i=0;i<=96;i++){
   const {point,seconds,altitude}=at(i*end/96)
   path.push(point);times.push(seconds);heights.push(altitude-datum)
 }
 // A candidate finite burn uses the ignition frame, not the frame at
 // apoapsis. Resolve the desired horizontal direction into that triad.
 function axes(seconds:number){
   const x=solve(0,end,u=>terms(u).seconds>=seconds)
   const {u,y,distance}=terms(x)
   const position_m=at(x).point
   const velocity_m_s=add(scale(p,-root*u/(r*distance)),scale(v,1-y/distance))
   return triad({...state,position_m,velocity_m_s})
 }
 return {path,times,heights,datum,apex,impact,axes,escape:!bound&&!hits,rising:q>0}
}
export type Coast=NonNullable<ReturnType<typeof ballistic>>

// Both the plot and the readout can request the same immutable worker tick.
// Paused frames and pointer movement do not repeat the orbital solution.
const cached=new WeakMap<Tick,Coast|undefined>()
export function coastFor(t:Tick){
 if(t.setup.mission==='rings'||stopped(t)||t.craft.periapsis_m>120001)return
 if(!cached.has(t)){
   const datum=(t.air?.ground_m??0)+(t.air?.support_m??0)
   cached.set(t,ballistic(t.craft.state,bodyOf(t.setup),datum))
 }
 return cached.get(t)
}

// An ideal tangential transfer from the predicted apex to a 125 km circular
// orbit, or circularization there if the apex is already high enough. On
// descent quote the velocity change now, including arresting the fall.
export function insertion(t:Tick,coast:Coast){
 const {state,delta_v_m_s:available}=t.craft
 const {position_m:p,velocity_m_s:v}=state
 const {mu,radius_m:radius}=bodyOf(t.setup)
 if(coast.escape||coast.rising&&!coast.apex)return
 const apex=coast.apex
 const point=apex?.point??p,r=mag(point),target=Math.max(r,radius+125000)
 const momentum=cross(p,v),horizontal=mag(momentum)/r
 const raise=target>r
 const transfer=Math.sqrt(2*mu/r*(target/(r+target)))
 const along=transfer-horizontal
 const radial=apex?0:-dot(v,unit(p))
 const first=Math.hypot(along,radial)
 const second=raise?Math.sqrt(mu/target)-Math.sqrt(2*mu/target*(r/(r+target))):0
 const total=first+second
 const duration=first<=available?cutoff(t,1,first):Infinity
 const lead=apex?apex.seconds-duration/2:0
 const tooShort=!!coast.impact&&duration>coast.impact.seconds
 let node:NodeSpec|undefined
 // Supply a draft only above the atmosphere. The existing worker must
 // still approve fuel, alignment, heating and finite-burn clearance.
 if(apex&&!raise&&t.craft.altitude_m>120001&&first>.01&&lead>=.01&&lead<=latest&&
    duration<=300&&mag(momentum)>1){
   const {forward,radial,normal}=coast.axes(lead)
   const tangent=unit(cross(momentum,point),local(point).east)
   const dv=[forward,radial,normal].map(axis=>dot(tangent,axis)*along) as Triple
   if(dv.every((x,i)=>Math.abs(x)<=limits[i]))
     node={scope:'orbit',at:state.time_s+lead,delay:lead,dv,throttle:1}
 }
 return {target:target-radius,raise,first,second,total,along,radial,lead,duration,tooShort,available,node}
}
