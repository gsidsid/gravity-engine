import {apronDatum,selectedStand} from '../berths/operations.ts'
import {worldFor,type Place} from './worlds.ts'
import {offsetOn,sameChart,seatOf} from './stations.ts'
import { RADIUS, type Knot, type State, type NodeSpec, type Tick, type Track, type Triple, type Reply } from './schema.ts'
import { add, body, clamp, cross, dot, local, mag, scale, spin, sub, surfaceVelocity, unit, zero } from './frames.ts'

import { type Step, burnTrial, cutoff, elapsed, interrupted, stopped } from './burn.ts'
export const reference=(t:Tick):Track['kind']=>t.craft.altitude_m<=120001?'surface':t.range<=22000?'station':'inertial'
export const horizon=(t:Tick)=>reference(t)==='station'?1200:reference(t)==='inertial'?100:t.craft.altitude_m>1500?30:12

function spinZ(v:Triple,theta:number):Triple{
 const c=Math.cos(theta),s=Math.sin(theta)
 return [v[0]*c-v[1]*s,v[0]*s+v[1]*c,v[2]]
}

// The same reference point and basis are used for both trials. A rendezvous
// is a moving station frame. Surface geometry rotates with the ground. In
// empty space display departure from an unaccelerated tangent at the epoch.
// A flight can change its ground chart while a plan is open. The points of the
// plan stay on the chart that they were set on, `place`.
export type Anchor = {kind:Track['kind']; state:State; place?:Place}
export const anchorFor=(t:Tick,kind=reference(t)):Anchor=>({kind,state:t.craft.state,...t.setup.place?{place:t.setup.place}:{}})
export function relativeFrame(start:Tick,anchor:Anchor=anchorFor(start)){
 const {kind,state:s,place}=anchor
 const ground=start.setup.mission==='landing'||worldFor(start.setup)?spinZ(seatOf(place).up,spin*s.time_s):unit(s.position_m)
 function basis(t:Tick){
  if(kind==='station')return local(t.station.state.position_m)
  if(kind==='surface')return local(spinZ(ground,spin*(elapsed(t)-s.time_s)))
  return local(s.position_m)
 }
 function position(t:Tick):Triple{
   const plane=basis(t),r=t.craft.state.position_m
   if(kind==='surface'){
     const [x,,z]=plane.project(r)
     if(t.air?.environment&&worldFor(t.setup)){
       const [east,south]=sameChart(t.setup.place,place)?t.air.environment.offset_m:offsetOn(place,t.craft.state)
       return [east,t.craft.altitude_m,south]
     }
     return [x,t.craft.altitude_m,z]
   }
   const origin=kind==='station'?t.station.state.position_m:
     add(s.position_m,scale(s.velocity_m_s,elapsed(t)-s.time_s))
   return plane.project(sub(r,origin))
 }
 // Angular velocity of the local east / north basis. For a moving
 // rendezvous, differentiate both longitude and latitude at the station.
 function omega(t:Tick):Triple{
    if(kind==='surface')return [0,0,spin]
    if(kind==='inertial')return zero
    const {position_m:r,velocity_m_s:v}=t.station.state
    const b=basis(t)
    const longitude=dot(v,b.east)/Math.max(.001,Math.hypot(r[0],r[1]))
    return sub([0,0,longitude],scale(b.east,dot(v,b.north)/mag(r)))
 }
 function velocity(t:Tick):Triple{
   const plane=basis(t),{velocity_m_s:v,position_m:r}=t.craft.state
   if(kind==='inertial')return plane.project(sub(v,s.velocity_m_s))
   if(kind==='station'){
     const port=t.station.state
     return plane.project(sub(sub(v,port.velocity_m_s),cross(omega(t),sub(r,port.position_m))))
   }
   const relative=surfaceVelocity(t.craft.state)
   const chart=plane.project(relative)
   const [x,y,z]=plane.project(r)
   // Planet sites use the gnomonic projection, range deck uses a
   // normalized sphere, and all elevations use the actual radial axis.
   const vertical=dot(relative,unit(r))
   if(t.air?.environment&&worldFor(t.setup)){
     const scale=RADIUS/Math.max(1,y)
     return [(chart[0]-x*chart[1]/y)*scale,vertical,(chart[2]-z*chart[1]/y)*scale]
   }
   return [chart[0],vertical,chart[2]]
 }
 return {kind,place,position,basis,omega,velocity,anchor}
}

// Piecewise closest approach with an interpolated epoch, avoiding a readout
// that jumps by one whole sample on a fast pass.
function nearest(path:Knot[]){
 let best=path[0]
 for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],v=sub(b.p,a.p)
   const f=clamp(-dot(a.p,v)/Math.max(1e-16,dot(v,v)))
   const p=add(a.p,scale(v,f))
   if(mag(p)<mag(best.p))best={p,time:a.time+(b.time-a.time)*f}
 }
 return best
}

// The adapter supplies the exact same acceptance, heat, contact and force
// limits as live flight. This isolated trial assumes the pilot is pointed
// down the requested vector at ignition. It never slews the live craft.
export function neighborhood(start:Tick,spec:NodeSpec,revision:number,advance:Step):Reply{
 const frame=relativeFrame(start)
 const now=elapsed(start),span=horizon(start)
 const at=spec.at??now+spec.delay
 const late=at<now-1e-6
 const ignition=clamp(at,now,now+span)
 const knot=(t:Tick):Knot=>({p:frame.position(t),v:frame.velocity(t),time:elapsed(t)})
 const coast=[knot(start)],initial=frame.kind==='surface'?undefined:body(start.pose).nose
 const stride=span/(frame.kind==='station'?64:40)
 function trace(from:Tick,to:number,out:Knot[],nose:Triple|undefined=initial){
   let t=from
   // Bound even degenerate endpoints (early contact or a rounded time).
   for(let i=0;i<128&&to-elapsed(t)>1e-8&&!stopped(t);i++){
     const h=Math.min(to-elapsed(t),stride)
     const next=advance(t,h,0,nose)
     if(elapsed(next)<=elapsed(t))break
     t=next
     out.push(knot(t))
   }
   return t
 }
 const origin=trace(start,ignition,coast)
 const prefix=coast.slice(0,-1)
 const end=trace(origin,now+span,coast)
 const {dv,throttle}=spec
 const {east,up,north}=frame.basis(origin)
 const direction=unit(add(add(scale(east,dv[0]),scale(up,dv[1])),scale(north,dv[2])),east)
 const point=origin.craft.state
 const nominal=cutoff(origin,throttle,mag(dv)),limit=Math.min(300,span)
 const planned=[knot(origin)]
 const blocked=late?'late':at>now+span?'duration':interrupted(origin)??(mag(dv)>origin.craft.delta_v_m_s+1e-6?'fuel':nominal>limit?'duration':undefined)
 const {t:thrust,duration,reason}=blocked||!mag(dv)?
    {t:origin,duration:Number.isFinite(nominal)?nominal:0,reason:blocked}:
    burnTrial(origin,advance,throttle,direction,mag(dv),limit,s=>planned.push(knot(s)),Math.min(stride,Math.max(.25,nominal/8)))
 const finish=planned.length>1?trace(thrust,Math.max(now+span,elapsed(thrust)+span*.25),planned,direction):end
 const track:Track={kind:frame.kind,coast,planned,node:frame.position(origin),axes:[[1,0,0],[0,1,0],[0,0,-1]]}
 if(frame.kind==='station'){
   track.target=zero
   track.closest=nearest(planned.length>1?[...prefix,...planned]:coast)
 }else if(frame.kind==='surface'){
   if(start.setup.mission==='landing')track.target=zero
   else if(worldFor(start.setup)?.port){
     const stand=selectedStand(start.setup)
     track.target=[stand?.x??0,apronDatum+(stand?.deck??0),stand?.z??0]
   }
 }
 if(stopped(finish))track.end=finish.air?.landed?'contact':'failure'
 return {kind:'forecast',revision,track,craft:thrust.craft,range:thrust.range,
   maneuver:{...spec,duration,at,point,direction,enough:!reason,...reason?{reason}:{}}}
}

