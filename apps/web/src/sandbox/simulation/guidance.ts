import { equipment } from '../avionics/vehicle.ts'
import { MISSIONS,airAt, type Maneuver, type Request, type Tick, type Triple } from './schema.ts'
import { add, align, angle, body, local, mag, scale, sub, surfaceVelocity, unit } from './frames.ts'
import { cutoff, delivered, elapsed, interrupted } from './burn.ts'

import { canStart, compile, demand, endState, gateMiss, trim, type Trim } from '../maneuver/path.ts'
import { selectedStand } from '../berths/operations.ts'
import { nextCircuit } from '../avionics/orbit.ts'
import { courseCommand } from '../maneuver/forecast.ts'

export type Program={node:Maneuver,left:Triple,automatic:boolean,started:boolean,wind?:Trim,missed?:boolean,circuit?:{fuel:number,rcs:number,lap:number}}
export const rates=[.05,.1,.25,.5,1,2,5,10,50,100,500]

export function guide(t:Tick,program?:Program){
 if(program)return program.left
 // A stand overrides the generic mission's cruise objective. A prograde
 // cue in a straight descent points the engine into the sky.
 if(equipment(t.setup.vehicle).airControl&&t.systems?.active){
   const frame=local(t.craft.state.position_m)
   const stand=selectedStand(t.setup), offset=t.air?.environment?.offset_m
   if(stand&&offset){
     const dx=stand.x-offset[0], dz=stand.z-offset[1]
     if(Math.hypot(dx,dz)>Math.min(12,stand.radius*.35))return add(scale(frame.east,dx),scale(frame.north,-dz))
   }
   const [vx,,vz]=frame.project(surfaceVelocity(t.craft.state))
   if(Math.hypot(vx,vz)>2&&!stand)return add(scale(frame.east,vx),scale(frame.north,-vz))
   const [x,,z]=frame.project(body(t.pose).nose)
   return Math.hypot(x,z)<.02?frame.east:add(scale(frame.east,x),scale(frame.north,-z))
 }
 if(t.setup.stand || MISSIONS[t.setup.mission].aim==='radial-out')return local(t.craft.state.position_m).up
 if(airAt(t))return surfaceVelocity(t.craft.state)
}
export const pointingError=(t:Tick,aim?:Triple)=>aim&&mag(aim)>1e-8?angle(body(t.pose).nose,aim):0

export function loadProgram(node:Maneuver,automatic:boolean,start?:Tick):Program{
 if(node.path){
   if(!start||!automatic||!node.enough||node.reason||!node.course||!canStart(start,node.course)||node.scope!=='local')throw Error('A path needs a live local flight')
   const course=compile(start,node.path),at=elapsed(start)
   const left=demand(start,course).direction
   return {node:{...node,at,point:start.craft.state,course,direction:left,duration:course.nodes.at(-1)!.time-at},left,automatic:true,started:false}
 }
 return {node,automatic,left:scale(node.direction,mag(node.dv)),started:false}
}
export function stepRate(t:Tick,rate:number,burning:boolean,steering:boolean,p?:Program){
 const inAir=airAt(t)
 // Gusts always move a winged ship a little.
 const turning=mag(t.pose.omega_rad_s)>(inAir&&inAir.dynamic_pressure_pa>.5?.05:.0001)
 const close=inAir&&t.craft.altitude_m-(inAir.ground_m??0)<3000
 const lining=(steering||p?.automatic)&&pointingError(t,guide(t,p))>.15
 const due=p&&p.node.at-elapsed(t)<=2
 return Math.min(rate,turning||lining||close||due?1:inAir||burning?10:500)
}

type Controls={rate:number,assist:boolean,steering:boolean,throttle:number,manual:boolean,program?:Program}
type Pulse={request:Extract<Request,{kind:'pilot'}>,missed:boolean,ignition:boolean,window:boolean}

// Both pilot modes drive the same actuator commands. The scheduler must never
// integrate through a pending ignition or advance to a later window implicitly.
export function nextPulse(t:Tick,c:Controls,realSeconds:number,axes:Triple,samples=false):Pulse{
 // Suppress an active automatic route immediately, even during the
 // event turn in which the UI is clearing its old Program reference.
 const override=!!c.program?.node.course&&(mag(axes)>0||c.manual)
 const plan=override?undefined:c.program
 const waiting=plan?plan.node.at-elapsed(t):0
 if(plan?.node.course&&plan.automatic){
   const request=courseCommand(t,plan.node.course,realSeconds*Math.min(1,c.rate),samples,plan.wind)
   return {request,missed:!!interrupted(t),ignition:!plan.started,window:false}
 }
 const aim=guide(t,plan)
 let torque=axes
 if(!override&&!mag(axes)&&(c.steering||plan?.automatic)&&aim)torque=align(t.pose,aim,t.hardware?.rcs_fraction??1)
 const rate=stepRate(t,c.rate,c.manual,c.steering,plan)
 let dt=realSeconds*(mag(torque)?Math.min(1,rate):rate)
 // Recompute the error before a jet can carry the nose through the
 // target. Coarse worker batches otherwise hunt past the ignition guard.
 if((c.steering||plan?.automatic)&&(mag(torque)>0||mag(t.pose.omega_rad_s)>.0001))dt=Math.min(.1,dt)
 let power=c.manual?c.throttle:0
 let missed=false,ignition=false,window=false
 if(plan){
   if(waiting>1e-7){
      window=dt>=waiting
      dt=Math.min(dt,waiting)
      power=0
   }else{
      if(plan.automatic){
        // Alignment has to be physically achieved before ignition. Never
        // snap to the burn vector or silently ignite after the window.
        missed=!!interrupted(t)||!plan.started&&(waiting<-.002||pointingError(t,aim)>.32||mag(t.pose.omega_rad_s)>.015)
        ignition=!missed&&!plan.started
        power=missed?0:plan.node.throttle
      }
      if(power>0)dt=Math.min(dt,cutoff(t,power,mag(plan.left)))
   }
 }
 const request={kind:'pilot',dt:Math.min(120,Math.max(1e-8,dt)),throttle:power,axes:torque,assist:c.assist||!!plan?.automatic,samples,...t.systems&&plan?.automatic?{instruments:{inhibit:true}}:{}} as const
 return {request,missed,ignition,window}
}

// Track the delivered inertial impulse vector. Its direction follows the
// vehicle, even when the pilot fires off-axis using the manual cue.
export function advanceProgram(p:Program,before:Tick,after:Tick){
 if(p.node.course){
   const course=p.node.course
   const status=endState(after,course)
   if(status==='complete'){
     const next=nextCircuit(course)
     if(!next)return
     // Budget each new lap conservatively using the checked first lap,
     // which included the intercept. Never loop through a depleted tank.
     const estimate=p.circuit??p.node.evaluation
     if(!estimate||after.craft.state.fuel_kg<=estimate.fuel||after.pose.rcs_kg<=estimate.rcs)return
     const at=elapsed(after),duration=next.nodes[1].time-at
     const direction=demand(after,next,p.wind).direction
     const node={...p.node,point:after.craft.state,direction,course:next,at,duration,evaluation:undefined,
       path:{anchor:next.anchor,points:next.points}}
     const circuit={fuel:estimate.fuel,rcs:estimate.rcs,lap:(p.circuit?.lap??1)+1}
     return {...p,node,circuit,left:direction,wind:trim(before,after,course,p.wind)}
   }
   if(status==='missed'||gateMiss(after,course))return {...p,missed:true}
   const wind=trim(before,after,course,p.wind)
   return {...p,wind,started:true,left:demand(after,course,wind).direction}
 }
 const impulse=delivered(before,after)
 if(impulse<=0)return p
 const nozzle=unit(add(body(before.pose).nose,body(after.pose).nose),body(after.pose).nose)
 const left=sub(p.left,scale(nozzle,impulse))
 const tolerance=Math.max(.00008,Math.min(.025,mag(p.node.dv)*.0004))
 if(mag(left)<=tolerance)return
 return {...p,started:true,left}
}
