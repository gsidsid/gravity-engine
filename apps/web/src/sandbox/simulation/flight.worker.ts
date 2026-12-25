/// <reference lib="webworker" />
import init,{sandbox,steer,descent,hardware} from '../../pkg/gravity.js'
import {MISSIONS,PODS,RADIUS,validSave,validHull,type Aim,type Flight,type Reply,type Request,type Setup,type State,type Tick,type Pose,type Air,type Triple,type NodeSpec,type Hardware} from './schema.ts'
import {approachFor,worldFor,validWorld} from './worlds.ts'
import {add,cross,spin,angle,body,direction,dot,exhaust,initialPose,mag,mu,scale,sub,surfaceVelocity,unit,zero} from './frames.ts'

import {burnTrial,type Step} from './burn.ts'
import { flyPreview } from '../maneuver/forecast.ts'
import {neighborhood} from './neighborhood.ts'

const ready=init()
let now:Tick|undefined
function solve(setup:Setup,state?:State,step_s=0,throttle=0,aim:Aim|{inertial:Triple}='prograde',samples=160,coating=setup.shield??0){
 const m=MISSIONS[setup.mission]
 return JSON.parse(sandbox(JSON.stringify({state,step_s,throttle,aim,samples,altitude_m:m.alt,
  eccentricity:m.e,dry_kg:PODS[setup.pod].dry+coating,fuel_kg:setup.fuel}))) as Flight
}
function atmosphere(setup:Setup,craft:State,nose:Triple,dt:number,power:number,prior?:Air){
 return JSON.parse(descent(JSON.stringify({state:craft,step_s:dt,throttle:power,nose,dry_kg:PODS[setup.pod].dry,
  shield_kg:setup.shield??0,thermal:prior?.thermal,world:worldFor(setup),pad:setup.mission==='landing'?[1,0,0]:undefined}))) as Air
}
// Use the mass actually expended by the accepted physical interval. A collision,
// exhausted tank or earlier failure may shorten it. Neither a preview nor a
// checkpoint refresh is allowed to spend the same propellant a second time.
function condition(setup:Setup,prior:Hardware|undefined,start:State,end:State,nose:Triple,first?:Air,last?:Air):Hardware{
 const step_s=Math.min(120,Math.max(0,end.time_s-start.time_s))
 const coating_kg=last?.thermal.coating_kg??setup.shield??0
 const velocity_m_s=last?.environment?.relative_air_m_s??surfaceVelocity(end)
 const mean=(key:'heat_w'|'dynamic_pressure_pa')=>((first?.[key]??0)+(last?.[key]??0))*.5
 return JSON.parse(hardware(JSON.stringify({prior,step_s,nose,velocity_m_s,up:unit(end.position_m),
   heat_w:mean('heat_w'),dynamic_pressure_pa:mean('dynamic_pressure_pa'),coating_kg,
   ablated_kg:step_s?Math.max(0,(first?.thermal.coating_kg??setup.shield??0)-coating_kg):0,
   fuel_kg:end.fuel_kg,burned_kg:step_s?Math.max(0,start.fuel_kg-end.fuel_kg):0,
   impact_m_s:step_s&&last?.crashed&&!first?.crashed?last.environment?.speed_m_s??mag(velocity_m_s):0}))) as Hardware
}
// A save names its world by kind and seed, so a new version of the generator
// can raise or lower the land under it. Such a save shows another height for
// the ground than the world has now. Stand a landed ship on the closest ground
// that holds it, and lift a flying one clear of the hills. All other saves,
// and everything but position and velocity, stay as they are.
function settle(setup:Setup,craft:State,pose:Pose,air?:Air):State{
 if(!worldFor(setup)||!air?.environment||air.ground_m===undefined||mag(craft.position_m)-RADIUS>boundary)return craft
 const nose=body(pose).nose,start=unit(craft.position_m)
 const ground=(up:Triple)=>atmosphere(setup,{...craft,position_m:scale(up,RADIUS+4900)},nose,0,0).ground_m??0
 const height=ground(start)
 if(Math.abs(height-air.ground_m)<.01)return craft
 const place=(up:Triple,altitude:number):State=>({...craft,position_m:scale(up,RADIUS+altitude),
   velocity_m_s:cross([0,0,spin],scale(up,RADIUS+altitude))})
 if(!air.landed&&!air.crashed){
   const before=mag(craft.position_m)-RADIUS
   const altitude=Math.max(before,height+Math.min(300,before-air.ground_m))
   if(altitude===before)return craft
   return {...craft,position_m:scale(start,RADIUS+altitude)}
 }
 if(air.landed){
   const east=unit(cross([0,0,1],start)),north=cross(start,east)
   for(let ring=0;ring<=60;ring++)for(let k=0;k<(ring?8:1);k++){
     const angle=(k+ring%2/2)*Math.PI/4,r=ring*16
     const up=unit(add(scale(start,RADIUS),add(scale(east,r*Math.cos(angle)),scale(north,r*Math.sin(angle)))))
     const stand=place(up,ground(up))
     const reading=atmosphere(setup,stand,nose,0,0)
     if(reading.landed&&!!reading.environment?.water===air.environment.water)return stand
   }
 }
 return place(start,height)
}
function make(setup:Setup):Tick {
 if(!validWorld(setup)||!validHull(setup.hull)||!Object.hasOwn(PODS,setup.pod)||!Object.hasOwn(MISSIONS,setup.mission)||!Number.isFinite(setup.fuel)||
 setup.fuel<1||setup.fuel>PODS[setup.pod].fuel||!(setup.shield===undefined||setup.shield>=0&&setup.shield<=500))throw Error('Invalid vehicle')
 let craft=solve(setup)
 const fixed=solve({mission:'station',pod:'freight',fuel:1})
 const r=fixed.state.position_m[0],v=fixed.state.velocity_m_s[1]
 const station=solve(setup,{time_s:0,position_m:[r-175,1040,845],velocity_m_s:[-1040*v/r,v+.16,-.36],fuel_kg:0})
 const land=setup.mission==='landing',entry=setup.mission==='entry'
 if(setup.mission==='rescue')craft=solve(setup,{...craft.state,velocity_m_s:[-85,v-152,0]})
 if(land||entry)craft=solve(setup,{...craft.state,velocity_m_s:land?[-18,7.292115e-5*craft.state.position_m[0],0]:[-700,7600,0]})
 const world=worldFor(setup)
 if(world){
   const {east,south,height,velocity:[vx,vy,vz]}=approachFor(setup.mission)
   const up=unit([RADIUS,east,-south])
   const survey={...craft.state,position_m:scale(up,RADIUS+3400)}
   const datum=atmosphere(setup,survey,up,0,0).ground_m??0
   const position_m=scale(up,RADIUS+datum+height)
   const velocity_m_s=add(cross([0,0,spin],position_m),[vy,vx,-vz])
   craft=solve(setup,{...craft.state,position_m,velocity_m_s})
 }
 const pose=initialPose(craft.state,MISSIONS[setup.mission].aim==='radial-out',entry||!!world)
 const air=land||entry||world?atmosphere(setup,craft.state,body(pose).nose,0,0):undefined
 return assemble(setup,craft,station,false,pose,air)
}
function assemble(setup:Setup,craft:Flight,station:Flight,previous:boolean,pose:Pose,air?:Air,parts?:Hardware):Tick{
 const a=craft.state,b=station.state
 const range=mag(sub(a.position_m,b.position_m)),relativeSpeed=mag(sub(a.velocity_m_s,b.velocity_m_s))
 const objectives:Partial<Record<Setup['mission'],boolean>>={
  station:range<300&&relativeSpeed<2,raise:craft.apoapsis_m!==null&&craft.apoapsis_m>=1500000&&craft.periapsis_m>=300000,
  rescue:craft.periapsis_m>=180000,escape:craft.apoapsis_m===null&&craft.state.fuel_kg>=500,
  entry:craft.altitude_m<30000&&!air?.failed,landing:!!air?.landed
 }
 const met=objectives[setup.mission]??!!air?.landed
 const hardware=parts??condition(setup,undefined,a,a,body(pose).nose,air,air)
 return {setup,craft,station,pose,air,hardware,range,relativeSpeed,complete:previous||(!craft.impact&&!air?.failed&&!hardware.failed&&met)}
}
const boundary=120000
const radial=(s:State)=>dot(s.velocity_m_s,unit(s.position_m))

// In a 300 s free-flight arc outside Earth, a negative-to-positive radial
// velocity crossing locates the intervening periapsis. Check it as well as
// both endpoints so a node after a grazing pass cannot masquerade as vacuum.
function coast(setup:Setup,start:Flight,dt:number) {
 let flight=start,entered=start.altitude_m<=boundary
 while(dt>1e-8&&!flight.impact){
   const h=Math.min(300,dt),before=flight
   flight=solve(setup,before.state,h,0,'prograde',0)
   if(flight.altitude_m<=boundary || (before.periapsis_m<=boundary &&
     radial(before.state)<0 && radial(flight.state)>=0))entered=true
   dt-=h
 }
 return {flight,entered}
}

// A powered grazing pass can turn upward again inside the burn. The
// osculating periapsis is no longer constant, so bracket the low point
// by radial velocity and evaluate the same finite burn from ignition.
function entersDuringBurn(setup:Setup,start:Flight,end:Flight,throttle:number,heading:Triple,coating:number){
 if(end.altitude_m<=boundary)return true
 let lo=0,hi=end.state.time_s-start.state.time_s
 if(vacuumTime(setup,start,throttle)>hi||radial(start.state)>=0||radial(end.state)<=0)return false
 while(hi-lo>1e-5){
   const mid=(lo+hi)*.5
   const at=solve(setup,start.state,mid,throttle,{inertial:heading},0,coating)
   if(at.altitude_m<=boundary)return true
   if(radial(at.state)<0)lo=mid
   else hi=mid
 }
 return false
}
// A node is an independent trial. No pending or failed forecast can debit
// propellant or alter either live trajectory.
function predict(t:Tick,spec:NodeSpec,revision:number):Reply {
 const {dv,throttle}=spec
 const now=t.craft.state.time_s
 const at=spec.at??now+spec.delay
 const delay=Math.max(0,at-now)
 if(!Number.isFinite(at)||!Number.isFinite(delay)||!Number.isFinite(spec.delay)||spec.delay<0||delay>43200||!(throttle>=.01&&throttle<=1)||!(mag(dv)<=12000))throw Error('Outside maneuver limits')
 const advance:Step=(from,dt,power,nose)=>pilot(from,{kind:'pilot',dt,axes:zero,assist:spec.assist??true,throttle:power,samples:false},nose)
 if(spec.path)return flyPreview(t,spec,revision,pilot)
 if(spec.scope==='local')return neighborhood(t,spec,revision,advance)
 const {setup,craft}=t
 const {flight:f,entered}=coast(setup,craft,delay)
 const point=f.state,heading=direction(point,dv)
 const coating=t.air?.thermal.coating_kg??setup.shield??0
 const mass=PODS[setup.pod].dry+coating+point.fuel_kg
 const spent=-mass*Math.expm1(-mag(dv)/exhaust)
 const power=throttle*(t.hardware?.thrust_fraction??1)
 let duration=power>0?spent*exhaust/(200000*power):0
 let future=solve(setup,point,Math.min(300,duration),power,{inertial:heading},200,coating)
 let reason:import('./schema.ts').Maneuver['reason']=at<now-1e-6?'late':power===0?'drive':f.impact||future.impact?'impact':
   entered||entersDuringBurn(setup,f,future,power,heading,coating)?'atmosphere':
   spent>point.fuel_kg+.00001?'fuel':duration>300?'duration':undefined
 // Derating during sustained burns can invalidate an otherwise legal node.
 // Preserve the fast analytic preview for cool, short changes of velocity.
 if(!reason&&duration>0&&(duration>50||(t.hardware?.drive.heat??0)>.5)){
    let start=t
    const nose=body(t.pose).nose
    while(point.time_s-start.craft.state.time_s>1e-8){
      const next=advance(start,Math.min(120,point.time_s-start.craft.state.time_s),0,nose)
      if(next.craft.state.time_s<=start.craft.state.time_s)break
      start=next
    }
    const result=burnTrial(start,advance,throttle,heading,mag(dv),300)
    duration=result.duration
    reason=result.reason??(result.t.craft.altitude_m<=boundary?'atmosphere':undefined)
    future=solve(setup,result.t.craft.state,0,0,'prograde',200,result.t.air?.thermal.coating_kg)
 }
 const port=coast(setup,t.station,future.state.time_s-craft.state.time_s).flight
 return {kind:'forecast',revision,craft:future,range:mag(sub(future.state.position_m,port.state.position_m)),
 maneuver:{...spec,duration,at,point,direction:heading,enough:!reason,...reason?{reason}:{}}}
}

type Pilot=Extract<Request,{kind:'pilot'}>

// Outside the column, r'' is bounded below by minus the largest possible
// inward acceleration. The positive root gives a guaranteed vacuum interval,
// including tangential and outward motion. Close calls use the Rust column,
// which is exactly vacuum above its top. No tiny speed-based marching steps.
function vacuumTime(setup:Setup,f:Flight,power:number){
 const room=f.altitude_m-boundary
 if(room<=0)return 0
 if(!power && f.periapsis_m>boundary)return Infinity
 const g=mu/(RADIUS+boundary)**2+200000*power/PODS[setup.pod].dry
 const v=radial(f.state),root=Math.sqrt(v*v+2*g*room)
 return v<0?2*room/(root-v):(v+root)/g
}
function rotate(pose:Pose,q:Pilot,dt:number,authority=1){
 if(!dt)return pose
 const {attitude_xyzw,omega_rad_s,rcs_kg}=pose
 return JSON.parse(steer(JSON.stringify({attitude_xyzw,omega_rad_s,rcs_kg,step_s:dt,axes:q.axes,assist:q.assist,authority}))) as Pose
}

// Keep the remaining shield mass across a skip out of the atmosphere. The
// cached observation follows the live state even outside the column, without
// retaining aerodynamic loads or making the original coating reappear.
function vacuumReading(air:Air,f:Flight,pose:Pose):Air{
 const state=f.state,v=surfaceVelocity(state),up=unit(state.position_m)
 const vertical_m_s=dot(v,up)
 const reading={...air,environment:undefined,state,vertical_m_s,horizontal_m_s:mag(sub(v,scale(up,vertical_m_s))),
   airspeed_m_s:mag(v),heat_w:0,dynamic_pressure_pa:0,thrust_n:f.thrust_n,
   tilt_deg:angle(body(pose).nose,up),ground_m:0,...'on_pad' in air?{on_pad:false}:{}}
 return reading
}

function pilot(t:Tick,command:Pilot,trialNose?:Triple):Tick {
 const q={...command}
 const {setup,craft,pose,station}=t
 if(t.hardware?.failed||t.air?.landed||t.air?.crashed||t.air?.failed||craft.impact)return t
 if(!Number.isFinite(q.dt)||q.dt<0||q.dt>120||q.dt>0&&q.dt<1e-9||
   !Number.isFinite(q.throttle)||q.throttle<0||q.throttle>1||
   !Array.isArray(q.axes)||q.axes.length!==3||!q.axes.every(v=>Number.isFinite(v)&&Math.abs(v)<=1)||
   typeof q.assist!=='boolean')throw Error('Invalid pilot interval, throttle or axes')
 let next=craft,turn=pose,air=t.air,parts=t.hardware
 let left=q.dt
 const samples=q.samples?192:0
 do{
  const previous=turn,initial=next.state,reading=air
  const authority=parts?.rcs_fraction??1
  q.throttle=command.throttle*(parts?.thrust_fraction??1)
  const turning=!trialNose&&(mag(q.axes)>0||mag(previous.omega_rad_s)>1e-9)
  const safe=vacuumTime(setup,next,q.throttle)
  const column=safe===0 || (safe<left && safe<=.25)
  const limit=turning?(q.throttle>0||column?.025:.125):column?.25:q.throttle>0&&(parts?.drive.heat??0)>.7?1:q.throttle>0?15:120
  // Choose one physical interval before issuing ANY actuator command.
  const dt=Math.min(left,limit,column?Infinity:safe)
  const last=left-dt<1e-9
  if(turning)turn=rotate(previous,q,dt,authority)
  else if(dt>0&&mag(turn.jets)>0)turn={...turn,jets:zero}
  // Sample the continuously rotating nose at mid-interval for thrust and
  // heating. End-of-step sensors and contact classification use the final pose.
  const nose=trialNose??body(turning&&(column||q.throttle>0)?rotate(previous,q,dt/2,authority):turn).nose
  if(column){
   const before=next.state
   let measured=atmosphere(setup,before,nose,dt,q.throttle,air)
   const terminal=measured.failed||measured.landed||measured.crashed
   if(turning){
    if(terminal)turn=rotate(previous,q,Math.min(dt,Math.max(0,measured.state.time_s-before.time_s)),authority)
    measured=atmosphere(setup,measured.state,body(turn).nose,0,q.throttle,measured)
   }
   next=solve(setup,measured.state,0,0,'prograde',last||terminal?samples:0,measured.thermal.coating_kg)
   next.thrust_n=measured.thrust_n
   next.impact=measured.crashed
   if(air||next.altitude_m<=boundary||terminal)air=measured
  }else{
   next=solve(setup,next.state,dt,q.throttle,{inertial:nose},last?samples:0,air?.thermal.coating_kg)
   if(air)air=vacuumReading(air,next,turn)
  }
  parts=condition(setup,parts,initial,next.state,nose,reading,air)
  if(parts.failed||next.impact||air?.failed||air?.landed||air?.crashed)break
  left=last?0:left-dt
 }while(left>0)
 const port=coast(setup,station,next.state.time_s-craft.state.time_s).flight
 const synced={...port,state:{...port.state,time_s:next.state.time_s}}
 return assemble(setup,next,synced,t.complete,turn,air,parts)
}
function apply(q:Request):Reply {
 if(q.kind==='plan'&&q.snapshot)return predict(q.snapshot,q.spec,q.revision)
 if(q.kind==='setup'){
   const {craft,range}=make(q.setup)
   return {kind:'forecast',craft,range}
 }
 if(q.kind==='reset')now=make(q.setup)
 else if(q.kind==='restore'){
   if(!validSave(q.save))throw Error('Invalid flight checkpoint')
   const {pod,fuel,mission,shield,station,complete,air}=q.save
   const setup={pod,fuel,mission,...q.save.hull?{hull:q.save.hull}:{},...q.save.seed!==undefined?{seed:q.save.seed}:{},...shield!==undefined?{shield}:{}}
   const pose=q.save.pose??initialPose(q.save.craft,MISSIONS[mission].aim==='radial-out',mission==='entry'||!!worldFor(setup))
   const craft=settle(setup,q.save.craft,pose,air)
   const restored=solve(setup,craft,0,0,'prograde',192,air?.thermal.coating_kg)
   // A checkpoint can include a stale reading from before a skip to space.
   // Re-evaluate the sensors without advancing either clock or debiting fuel.
   const reading=!air?undefined:restored.altitude_m<=boundary?
     atmosphere(setup,craft,body(pose).nose,0,0,air):vacuumReading(air,restored,pose)
   if(reading)restored.impact=reading.crashed
   const parts=condition(setup,q.save.hardware,craft,craft,body(pose).nose,reading,reading)
   now=assemble(setup,restored,solve(setup,station),complete,pose,reading,parts)
 }else{
   if(!now)throw Error('Start a flight first')
   if(q.kind==='plan')return predict(now,q.spec,q.revision)
   if(q.kind==='pilot')now=pilot(now,q)
   else{
     // Legacy reference-frame commands drive the independent comparison suite.
     const {setup,craft,station,complete,pose}=now
     const next=solve(setup,craft.state,q.dt,q.throttle,q.aim,q.kind==='preview'?240:q.samples?160:0)
     const dt=Math.min(q.dt,Math.max(0,next.state.time_s-craft.state.time_s))
     const port=solve(setup,station.state,dt,0,'prograde',0)
     port.state.time_s=next.state.time_s
     const future=assemble(setup,next,port,complete,pose)
     if(q.kind==='preview')return {kind:'forecast',craft:next,range:future.range}
     now=future
   }
 }
 return {kind:'tick',tick:now}
}
self.onmessage=async({data:q}:MessageEvent<Request>)=>{
 try{await ready;self.postMessage(apply(q))}
 catch(e){self.postMessage({kind:'error',message:String(e)} satisfies Reply)}
}
