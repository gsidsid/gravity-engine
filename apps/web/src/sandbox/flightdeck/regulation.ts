// Pilot-selected controllers. The air solver owns the forces and the
// landing decision. These controllers can only ask for rated thrust, stick
// and jet commands. All persisted state lives on the simulated timeline.
import { add, body, clamp, dot, initialPose, local, mag, mu, scale, sub, surfaceVelocity, unit, zero } from '../simulation/frames.ts'
import type { Air, Hardware, Pose, State, Triple } from '../simulation/schema.ts'
import { inertia } from '../simulation/airframe.ts'
import { liftReserve } from '../simulation/installation.ts'
import { balanceLift, trimVanes, type Balance } from './liftBalance.ts'

import { equipment, vehicles, type Vehicle } from '../avionics/vehicle.ts'
export type { Vehicle } from '../avionics/vehicle.ts'
export type Switches={
 mode:'auto'|'on'|'off',level:boolean,hold:boolean,brake:boolean,rcs:boolean,down:boolean,lights:boolean
}
export type FlightState={
 switches:Switches,active:boolean,gear:number,lift:number,datum:number|null,vertical:number,
 airLift:number,limited:boolean,drift:Triple
}
export type Instruments={
 settings?:Switches,vertical?:number,inhibit?:boolean,final?:[number,number]
 // Overrides from a running flight program, never mixed with hold/brake.
 // Ventral is a rated fraction. Trim asks for inertial acceleration (m/s²).
 ventral?:number,trim?:Triple
}
export type Nozzles={main:number,ventral:number,trim:Triple,vanes:[number,number],balance?:Balance,
  /** Actual fractions by installation, in drives, motors and layout order. */
  outlets?:{main:number[],lift:number[],jets:number[],trim?:number[]}}
export type Propulsion={
 attitude_xyzw:Pose['attitude_xyzw'],belly:boolean,extension:number,ventral:number,trim_n:Triple,vanes:[number,number]
 jet_force_n?:Triple
}

// Existing controls and tests import the standard installation's ratings.
export const {mainN,liftN,trimN,trimExhaust:translationIsp}=vehicles.kestrel.engines
export const gearTime=vehicles.kestrel.gear.travelS
export const defaults:Switches={
 mode:'auto',level:true,hold:true,brake:false,rcs:true,down:false,lights:false,
}

export function validSwitches(s:Switches){
 return s&&Object.keys(s).length===Object.keys(defaults).length&&['auto','on','off'].includes(s.mode)&&
  [s.level,s.hold,s.brake,s.rcs,s.down,s.lights].every(x=>typeof x==='boolean')
}
export function validInstrument(c:Instruments) {
 return c!=null && typeof c==='object' &&
   (c.settings===undefined || validSwitches(c.settings)) &&
   (c.vertical===undefined || Number.isFinite(c.vertical) && Math.abs(c.vertical)<=1) &&
   (c.inhibit===undefined || typeof c.inhibit==='boolean') &&
   (c.ventral===undefined || c.inhibit===true&&Number.isFinite(c.ventral)&&c.ventral>=0&&c.ventral<=1) &&
   (c.trim===undefined || c.inhibit===true&&Array.isArray(c.trim)&&c.trim.length===3&&c.trim.every(a=>Number.isFinite(a)&&Math.abs(a)<=100)) &&
   (c.final===undefined || !c.inhibit) &&
   (c.final===undefined || Array.isArray(c.final)&&c.final.length===2&&c.final.every(a=>Number.isFinite(a)&&Math.abs(a)<=20550))
}
export function validFlight(f:FlightState,vehicle?:Vehicle) {
 return f&&vehicle&&validSwitches(f.switches)&&typeof f.active==='boolean'&&typeof f.limited==='boolean'&&
  Number.isFinite(f.gear)&&f.gear>=0&&f.gear<=1&&(!!equipment(vehicle).gear||f.gear===0)&&
  Number.isFinite(f.lift)&&f.lift>=0&&f.lift<=1&&Number.isFinite(f.airLift)&&Math.abs(f.airLift)<=100&&
  Number.isFinite(f.vertical)&&Math.abs(f.vertical)<=1&&
  (f.datum===null || Number.isFinite(f.datum)&&Math.abs(f.datum)<520000)&&
  Array.isArray(f.drift)&&f.drift.length===3&&f.drift.every(v=>Number.isFinite(v)&&Math.abs(v)<=1e6)
}

export function installed(vehicle:Vehicle,approach:boolean,stand:boolean):FlightState{
 const powered=approach&&!!equipment(vehicle).airControl
 const down=stand&&powered&&!!equipment(vehicle).gear
 return {switches:{...defaults,brake:down,down,lights:down},active:powered,
   gear:down?1:0,lift:0,datum:null,vertical:0,airLift:0,limited:false,drift:zero}
}

// Preserve the launch bearing, but take pitch and roll from the horizon.
// Construct the orthonormal basis from local east/north even at zero speed.
export function horizonPose(craft:State):Pose {
 const {up,east}=local(craft.position_m),v=surfaceVelocity(craft)
 const along=sub(v,scale(up,dot(v,up)))
 const front=mag(along)<.32?east:unit(along)
 const right=unit([
   front[1]*up[2]-front[2]*up[1],front[2]*up[0]-front[0]*up[2],front[0]*up[1]-front[1]*up[0]
 ])
 // Take the largest quaternion diagonal so straight-up and half-turn
 // arrivals don't depend on a numerically tiny trace.
 const [a,d,g]=front,[b,e,h]=up,[c,f,i]=right
 const diag=[1+a-e-i,1-a+e-i,1-a-e+i,1+a+e+i]
 const m=diag.indexOf(Math.max(...diag)),k=diag[m]
 const xyzw=[[k,b+d,c+g,h-f],[b+d,k,f+h,c-g],[c+g,f+h,k,d-b],[h-f,c-g,d-b,k]][m]
 const norm=Math.hypot(...xyzw)
 return {...initialPose(craft),attitude_xyzw:xyzw.map(x=>x/norm) as Pose['attitude_xyzw']}
}

export function support(vehicle:Vehicle,pose:Pose,state:FlightState,trim:Triple=zero,vanes:[number,number]=[0,0]):Propulsion{
 const fit=equipment(vehicle)
 return {attitude_xyzw:pose.attitude_xyzw,belly:!!fit.gear,extension:state.gear,
   ventral:fit.airControl?Math.min(1,state.lift*Math.hypot(1,...vanes)):0,trim_n:trim,vanes}
}

const smooth=(from:number,to:number,value:number)=>{
 const q=clamp((value-from)/(to-from))
 return q*q*(3-2*q)
}
const mix=(a:number,b:number,k:number)=>a+(b-a)*k
const toward=(q:number,to:number,atMost:number)=>q+clamp(to-q,-atMost,atMost)
const tangent=(v:Triple,n:Triple)=>sub(v,scale(n,dot(v,n)))

// Make a short keypress a correction measured in centimetres near contact.
// The maximum sink rate is determined by stopping distance and surplus
// lift; a pilot can still outfly that envelope or run out of propellant.
export function sinkRate(height:number,spare:number,landing=false){
 const h=Math.max(0,height)
 const slow=landing?.84:.42
 const free=landing?22.5:25
 const brake=Math.min(2.39,Math.max(.09,spare*.41))
 return Math.min(free,slow+h*(landing?.57:.41),Math.sqrt(slow*slow+2*brake*h))
}

export function flightActive(mode:Switches['mode'],vehicle:Vehicle,altitude:number,airspeed:number,wasActive:boolean){
 if(altitude>120000||mode==='off')return false
 const envelope=equipment(vehicle).airControl
 return mode==='on'||!!envelope&&altitude<(wasActive?envelope.disengageAboveM:envelope.engageBelowM)&&
   airspeed<(wasActive?envelope.disengageAboveMps:envelope.engageBelowMps)
}

type Input={craft:State,altitude:number,mass:number,pose:Pose,hardware?:Hardware,air?:Air,
  liftReserve?:number,column?:boolean,
  axes:Triple,dt:number,power:number,vehicle:Vehicle,controls:Instruments,station?:State}
export function dispatch(before:FlightState,p:Input){
 const {dt,craft,pose,hardware,vehicle,altitude,air,controls,station}=p
 const {up,north,east}=local(craft.position_m),axis=body(pose)
 const s=controls.settings??before.switches
 const {gear,airControl,engines}=equipment(vehicle)
 const {mainN,liftN,trimN,trimExhaust,vaneSlope}=engines
 const aero=!!airControl
 // Lift and its metered fuel run through the atmospheric flight solver.
 // A program can straddle the boundary or be replayed in a ring system.
 // Do not dispatch a lift or final-approach command to a vacuum coast.
 const inAir=p.column!==false&&altitude<=120000
 const final=inAir?controls.final:undefined
 const active=inAir&&flightActive(s.mode,vehicle,altitude,air?.airspeed_m_s??Infinity,before.active)
 const held=!controls.inhibit && (active||!!final)
 const v=surfaceVelocity(craft)
 const vy=dot(v,up),flat=tangent(v,up)
 const h=altitude-(air?.ground_m??0)-(air?.support_m??0)
 const mass=p.mass
 const forward=craft.fuel_kg>0?hardware?.thrust_fraction??1:0
 const drive=aero&&craft.fuel_kg>0?p.liftReserve??liftReserve(hardware):forward
 const main=p.power*forward
 const out:FlightState={...before,active,switches:s,limited:false}
 const axes=[...p.axes] as Triple
 const down=!!gear&&(s.down||!!final)
 // Stay on the down-lock until safely clear. An approach can lower the
 // undercarriage but a wheel-on-ground command cannot retract it.
 if(gear&&(down||h>gear.lockHeightM||before.gear<1))out.gear=toward(before.gear,Number(down),dt/gear.travelS)
 let power=main
 const steady=held&&(s.level||!!final)
 const want=controls.vertical??0
 const assist=held&&(s.hold||!!final||!!want)
 const authority=(hardware?.rcs_fraction??1)*Number(s.rcs&&pose.rcs_kg>0)
 // The lift engines can carry the levelling loop as RCS runs out.
 // Keep Level independent from the altitude and velocity controllers,
 // and hand attitude back to the surfaces when air is carrying the ship.
 const levelling=steady&&s.level&&aero&&drive>0&&dt>0?
   (1-authority*smooth(0,5,pose.rcs_kg))*(1-smooth(200,1400,air?.dynamic_pressure_pa??0)):0
 let poweredStop=0
 if(steady){
   const rate=pose.omega_rad_s
   const correct=(error:number,omega:number)=>{
     const aim=clamp(error*2.24,-.73,.73)
     const delta=aim-omega
     return Math.abs(error)<.00028&&Math.abs(omega)<.00061?0:clamp(delta*4.03,-1,1)
   }
   if(aero){
     // Near the horizon, wind over the delta wing can carry part or all
     // of the load. Keep sufficient pitch authority to flare at the end.
     const speed=dot(air?.environment?.relative_air_m_s??v,axis.nose)
     const cruise=.09*smooth(36,98,speed)*(1-smooth(125,236,speed))+.021*smooth(144,233,speed)
     // Flare gently through the transition to hover. Aft lift then
     // helps stop the ship without burning reaction mass. Fade back
     // to level before touchdown, at speed or on any pilot input.
     const braking=s.brake&&s.hold&&!final&&!want&&main===0&&!mag(p.axes)&&drive>0
     const fore=dot(flat,axis.nose)
     // At approach speed the cruise angle puts almost all the weight on
     // the wings. Level off to give the lift vanes some flow to steer.
     // Keep wing support if the main feed is weak or nearly exhausted.
     const hoverSeconds=craft.fuel_kg*engines.liftExhaust/(mass*9.81)
     if(braking)poweredStop=smooth(10,14,drive*liftN/mass)*smooth(12,32,hoverSeconds)*
       (1-smooth(110,160,Math.abs(speed)))
     const flare=braking?.18*smooth(2,10,h)*smooth(1.5,13,Math.abs(fore))*
       (1-smooth(31,50,mag(flat)))*Math.sign(fore):0
     const pitch=Math.asin(clamp(dot(axis.nose,up),-1,1))
     const lateral=dot(axis.right,up),top=dot(axis.roof,up)
     const roll=Math.atan2(lateral,top)
     if(!axes[0]&&Math.abs(dot(axis.nose,up))<.992)axes[0]=correct(roll,rate[0])
     if(!axes[2])axes[2]=correct((final?0:cruise*(1-poweredStop)+flare)-pitch,rate[2])
   }else{
     const along=dot(axis.nose,up)
     if(!axes[1])axes[1]=correct(-Math.atan2(dot(axis.right,up),along),rate[1])
     if(!axes[2])axes[2]=correct(Math.atan2(dot(axis.roof,up),Math.max(.01,along)),rate[2])
   }
 }
 if(assist){
   const axisUp=dot(aero?axis.roof:axis.nose,up)
   const rated=(aero?liftN:mainN)*drive
   const hold=mu/(mag(craft.position_m)**2)-mag(tangent(craft.velocity_m_s,up))**2/mag(craft.position_m)
   const maximum=rated*axisUp/mass
   const spare=maximum-hold
   const pilot=want!==0||!!final
   if(pilot||before.datum==null||!before.active||before.vertical!==0){
     // Capture near where the present velocity can realistically be
     // arrested. Releasing the key must never snap the craft back up.
     const stop=vy*Math.abs(vy)/(2*Math.max(1.5,Math.min(4,spare)))
     // Establish the present barometric datum for a fresh engagement.
     // A pilot releasing a climb or sink accepts the predicted stopping
     // point, never a return to the previous cruise height.
     out.datum=altitude+(before.datum==null&&!pilot?0:clamp(stop,-Math.max(0,h-.19),246))
   }
   const sink=sinkRate(h,spare,!!final)
   const rise=1.34+clamp(h*.497,0,26)
   const speed=final?-sink:want?want*(want<0?sink:rise):
     clamp(((out.datum??altitude)-altitude)*.79,-sink,rise)
   const correction=clamp((speed-vy)*(h<10?3.351:1.551),-7.2,6.51)
   const axial=aero?mainN*main*dot(axis.nose,up)/mass:0
   const ask=hold+correction-before.airLift-axial
   const target=maximum>.25?clamp(ask/maximum):0
   const start=before.datum==null?target*drive:before.lift
   out.lift=drive?Math.min(drive,mix(start,target*drive,-Math.expm1(-dt/.131))):0
   out.limited=ask>maximum+.18
   if(!aero)power=Math.max(main,out.lift)
   out.vertical=want
 }else{
   out.lift=inAir&&aero&&controls.inhibit?drive*(controls.ventral??0):0
   out.datum=null;out.vertical=0;out.airLift=0
 }
 // In vacuum cancel only the extra velocity accumulated during a manual
 // impulse, or close relative drift at the nearby station. Orbital motion
 // and gravity remain intact. The ground controller leaves vertical motion
 // to the independent lift channel.
 let trim:Triple=zero
 const vanes:[number,number]=[0,0]
 const match=!inAir&&station&&mag(sub(station.position_m,craft.position_m))<13500
 if(!s.brake||inAir||match||controls.inhibit)out.drift=zero
 let required:Triple=zero
 // The lift vanes run on the main feed. Losing or isolating RCS should
 // not take away the brake on an otherwise healthy hovering vehicle.
 if((s.brake||final)&&(authority||aero&&out.lift>0)&&dt>0&&!controls.inhibit&&main===0&&!mag(p.axes)){
   let error=inAir?flat:match?sub(craft.velocity_m_s,station.velocity_m_s):out.drift
   if(final&&air?.environment){
     const [x,z]=air.environment.offset_m
     const lead=add(scale(east,clamp((final[0]-x)*.303,-2.9,2.9)),scale(north,clamp((z-final[1])*.303,-2.9,2.9)))
     error=sub(error,lead)
   }
   required=scale(unit(error),-Math.max(0,mag(error)-.004)*mass*(inAir?1.17:1.38))
 }else if(controls.inhibit&&controls.trim&&dt>0&&inAir){
   required=scale(controls.trim,mass)
 }
 if(mag(required)>0){
   const along=unit(flat)
   let retarding=0
   if(aero&&out.lift>0){
     // Both guided and manual braking use collective vectoring first.
     // Retain the vertical component, pay for the entire resultant in
     // support(), and respect both the gimbal stop and the rated thrust.
     const vertical=liftN*out.lift
     const budget=Math.sqrt(Math.max(0,(liftN*drive)**2-vertical**2))
     const limit=Math.min(vaneSlope*vertical,budget)
     const across=tangent(required,axis.roof)
     let allocation=scale(across,Math.min(1,limit/Math.max(.0001,mag(across))))
     vanes[0]=dot(allocation,axis.nose)/vertical
     vanes[1]=dot(allocation,axis.right)/vertical
     // Steering below the centre of mass needs a matching redistribution
     // even with Level off. Leave enough headroom at every motor.
     const scaleDown=trimVanes(vanes,vertical,liftN*drive)
     vanes[0]*=scaleDown
     vanes[1]*=scaleDown
     allocation=scale(allocation,scaleDown)
     retarding=-dot(allocation,along)-vertical*dot(axis.roof,along)
     required=sub(required,allocation)
   }
   // A spring to zero velocity used to saturate 16 kN of trim throughout
   // a high speed glide, including one already slowing under lift and
   // drag. Use trim only to make up the approach braking demand. Leave
   // final capture, explicit maneuvers and orbital station keeping alone.
   let limit=authority*trimN
   if(airControl&&inAir&&!final&&!controls.inhibit){
     const speed=mag(flat)
     const close=1-smooth(2,6,speed)
     const approach=1-smooth(airControl.hoverMps,airControl.poweredBrakeMps,speed)
     // Aim for 3.5 m/s² near hover, up to 8.9 m/s² on approach. Include
     // the horizontal components of lift thrust and measured drag. The
     // last few m/s need direct drift control in a crosswind. Protect
     // the last 5 kg for attitude control and guided manoeuvres.
     const airBrake=(air?.airframe?.drag_n??0)*dot(unit(air?.environment?.relative_air_m_s??flat),along)
     const target=mix(3.5,8+.9*poweredStop,smooth(35,85,speed))*mass
     const need=clamp(target-retarding-airBrake,0,limit)
     limit=mix(need*approach,limit,close)*smooth(5,20,pose.rcs_kg)
   }
   const rate=Math.min(limit,mag(required),pose.rcs_kg*trimExhaust/dt)
   trim=scale(unit(required),rate)
 }
 let differential
 if(out.lift>0&&(levelling||vanes[0]||vanes[1])){
   const moment=(i:0|2)=>p.axes[i]?0:
     levelling*inertia(mass)*(axes[i]*100*Math.PI/180-(air?.airframe?.air_rad_s2[i]??0))
   differential=balanceLift(out.lift*liftN,drive*liftN,vanes,moment(0),moment(2))
 }
 // A neutral trim changes the valve openings without commanding a turn.
 // Only Level may request additional attitude correction.
 return {axes,power,trim,vanes,balance:differential?.balance,differential:levelling?differential:undefined,
   state:out,assist:steady,track:!inAir&&!match&&s.brake&&!controls.inhibit}
}

// Measured air reaction includes the present flap trim, drag, lift, wind
// and variation in mass. It does not peek ahead at future weather.
export function observe(state:FlightState,start:State,end:State,vertical:number,mass:number,main:number,support:Propulsion,track:boolean,vehicle?:Vehicle){
 const {mainN,liftN}=equipment(vehicle).engines
 const dt=end.time_s-start.time_s
 if(dt<1e-8)return
 const {up}=local(start.position_m)
 const axis=body({attitude_xyzw:support.attitude_xyzw,omega_rad_s:zero,rcs_kg:0,jets:zero})
 const thrust=unit(add(axis.roof,add(scale(axis.nose,support.vanes[0]),scale(axis.right,support.vanes[1]))))
 const drive=add(scale(axis.nose,main*mainN),add(scale(thrust,support.ventral*liftN),add(support.trim_n,support.jet_force_n??zero)))
 if(track)state.drift=add(state.drift,scale(drive,dt/mass))
 if(state.datum===null)return
 const r=mag(start.position_m)
 const gravity=mu/(r*r)-mag(tangent(start.velocity_m_s,up))**2/r
 const delta=(vertical-dot(start.velocity_m_s,up))/dt+gravity-dot(drive,up)/mass
 state.airLift=mix(state.airLift,clamp(delta,-100,100),-Math.expm1(-dt/.192))
}
