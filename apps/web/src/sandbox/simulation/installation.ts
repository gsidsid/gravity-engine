// A mount is a point, a force on the vehicle and an owner in the attachment
// graph. The direction of the visible gas is the opposite of the force.
// All coordinates below are metres in the original design frame.
import { drives, exitPoint, layout } from '../thrusters/layout.ts'
import { landingGeometry, liftFactor } from '../undercarriage/layout.ts'
import { vehicles } from '../avionics/vehicle.ts'
import type { Nozzles } from '../flightdeck/regulation.ts'
import { add, clamp, cross, dot, mag, rotate, scale, sub, unit, zero } from './frames.ts'
import { inertia, nacelleIds, type Airframe } from './airframe.ts'
import type { Outlet } from './debris.ts'
import type { Hardware, Level, Pose, State, Triple } from './schema.ts'

export type Mount = {
  part:number
  at_m:Triple
  force_n:Triple
  exhaust_m_s:number
}
export type Reservoir = {part:number,share:number}
export type Thruster = Mount & {command:Triple}
export type Installation = {
  main:Mount[]
  lift:Mount[]
  attitude:Thruster[]
  /** Parallel translation jets with vectorable outlets. */
  trim?:Mount[]
  fuel:Reservoir[]
  /** A balanced design may already have a measured wet inertia about its
   * origin and pressure regulation referenced to a specific mass. By
   * default use the actual convex parts and fixed nozzle ratings. */
  calibration?:{gyration_m2:number,referenceKg:number}
}
export type Allocation = NonNullable<Nozzles['outlets']>

const side=(z:number)=>nacelleIds[Number(z>0)]
const area=drives.reduce((v,[,r])=>v+r*r,0)
const engines=vehicles.kestrel.engines
const ports=layout()
// Stock attitude power is regulated to 100 degrees/s² at the undamaged
// vehicle's inertia. The valve layout and measured exhaust supply its
// torque, so there is no invisible counterforce if a valve disappears.
const rate=100*Math.PI/180, referenceKg=12000, datum=inertia(referenceKg)
const attitude:Thruster[]=ports.map(p=>{
  const arm=exitPoint(p)
  const direction=scale(p.direction,-1)
  const count=ports.filter(k=>dot(k.command,p.command)>0).length
  const lever=dot(cross(arm,direction),p.command)
  const rated=datum*rate/(count*lever)
  return {part:p.mount[0]<0?side(p.mount[2]):p.mount[0]>=9.3?6:5,
    at_m:arm,force_n:scale(direction,rated),exhaust_m_s:rated*count/.5,command:p.command}
})

// Opposing housings also contain the four translation manifolds. Their
// vectorable ports all point along the requested translation. The four
// moment arms sum to zero only with a complete, balanced installation.
export const trimPorts:Mount[]=ports.filter(p=>p.command[1]!==0).map(p=>({
  part:p.mount[0]<0?side(p.mount[2]):5,at_m:p.mount,
  force_n:[engines.trimN/4,0,0],exhaust_m_s:engines.trimExhaust,
}))

/** A design can put any nozzle on any part. The two feed tanks and small
 * local header tanks equalize in flight. A separation partitions the
 * existing propellant once, proportional to connected tank capacity. */
export const kestrel:Installation={
  calibration:{gyration_m2:inertia(1),referenceKg},
  main:drives.map(([at_m,r])=>({part:at_m[2]?side(at_m[2]):0,at_m,
    force_n:[engines.mainN*r*r/area,0,0],exhaust_m_s:engines.mainExhaust})),
  lift:landingGeometry.motors.map(p=>({part:p[0]>0?3:2,at_m:[...p],
    force_n:[0,engines.liftN/landingGeometry.motors.length,0],exhaust_m_s:engines.liftExhaust})),
  attitude,trim:trimPorts,
  fuel:[{part:2,share:.4925},{part:3,share:.4925},...([0,...nacelleIds].map(part=>({part,share:.005})))],
}

export function strength(parts:Level[]|undefined,i:number){
  const l=parts?.[i]
  return l?.away?0:1-(l?.damage??0)
}

export type Wrench={force:Triple,torque:Triple,flow:number}
/** Sum force, r × F and actual mass flow independently. Opposed forces
 * can cancel completely without cancelling the propellant they consume. */
export function wrench(mounts:Mount[],power:number[],center:Triple,
  vector?:Triple|((mount:Mount,fraction:number)=>Triple)):Wrench{
  let force=zero,torque=zero,flow=0
  for(let i=0;i<mounts.length;i++){
    const fraction=power[i]
    if(!fraction)continue
    const m=mounts[i]
    const f=typeof vector==='function'?vector(m,fraction):
      vector?scale(vector,mag(m.force_n)*fraction):scale(m.force_n,fraction)
    force=add(force,f)
    torque=add(torque,cross(sub(m.at_m,center),f))
    flow+=mag(f)/m.exhaust_m_s
  }
  return {force,torque,flow}
}

const squaredDistance=([x,y,z]:Triple):Triple=>[y*y+z*z,x*x+z*z,x*x+y*y]
export type Geometry={center:Triple,rotational:Triple}

/** Checkpoints, seats and collision hulls follow the original design origin.
 * Free flight advances the surviving centre of mass. A spinning aircraft
 * needs both terms, including the velocity of one point about the other. */
export type Offset={arm_m:Triple,drift_m_s:Triple}
export function massOffset(pose:Pose,center:Triple):Offset{
  return {arm_m:rotate(pose.attitude_xyzw,center),
    drift_m_s:rotate(pose.attitude_xyzw,cross(pose.omega_rad_s,center))}
}
export function shiftOrigin(s:State,offset:Offset,sign:1|-1):State{
  const move=sign===1?add:sub
  return {...s,position_m:move(s.position_m,offset.arm_m),velocity_m_s:move(s.velocity_m_s,offset.drift_m_s)}
}

const component=(levels:Level[],part:number)=>levels[part].away===255?-(part+1):levels[part].away
/** Released fuel travels with the group's centroid, just like its dry
 * mass in the loose-body solver. Feed shares equalize while connected.
 * Reconstruct that first moment from a checkpoint without a release log. */
function lostStores(frame:Airframe,levels:Level[],fuel:number,design:Installation){
  const connected=design.fuel.reduce((s,t)=>s+(levels[t.part]?.away?0:t.share),0)
  let moment=zero
  if(connected>0)for(const t of design.fuel){
    if(!levels[t.part]?.away)continue
    const id=component(levels,t.part)
    let sum=zero,total=0
    for(let i=0;i<frame.parts.length;i++)if(levels[i]?.away&&component(levels,i)===id){
      const mass=frame.parts[i].mass_share??1
      sum=add(sum,scale(frame.centers_m[i],mass))
      total+=mass
    }
    if(total)moment=add(moment,scale(sum,fuel*t.share/(connected*total)))
  }
  return moment
}

/** Uncalibrated installations need no assumptions about symmetry, part
 * order or drawing origin. The occupied tanks share the fuel load. In
 * the absence of a separate reservoir, distribute it with the dry mass.
 * Use the diagonal body moments from the same hulls as the contact solver. */
function assembled(frame:Airframe,levels:Level[],design:Installation,dry:number,wet:number,fuel?:number):Geometry{
  const weights=frame.parts.map(p=>p.mass_share??1)
  const total=weights.reduce((s,m)=>s+m,0)
  const shares=weights.map(()=>0)
  for(const t of design.fuel)if(!levels[t.part]?.away)shares[t.part]+=t.share
  const capacity=shares.reduce((s,w)=>s+w,0)
  const live=weights.reduce((s,w,i)=>levels[i]?.away?s:s+w,0)
  if(!(wet>0&&live>0))throw Error('No attached mass for a propulsion installation')
  const stores=capacity?clamp(fuel??wet-dry*live/total,0,wet):0
  let center=zero
  for(let i=0;i<weights.length;i++){
    const mass=levels[i]?.away?0:(wet-stores)*weights[i]/live+(capacity?stores*shares[i]/capacity:0)
    weights[i]=mass
    center=add(center,scale(frame.centers_m[i],mass/wet))
  }
  let rotational=zero
  for(let i=0;i<weights.length;i++)if(weights[i]){
    const r=sub(frame.centers_m[i],center)
    rotational=add(rotational,scale(add(frame.gyration_m2[i],squaredDistance(r)),weights[i]))
  }
  if(!rotational.every(v=>Number.isFinite(v)&&v>0))throw Error('Invalid assembly inertia')
  return {center,rotational}
}

/** The flight datum includes the balanced payload. Subtract the exact
 * convex dry mass and parallel-axis moments of every missing part.
 * Ratios preserve the vehicle's calibrated moments when undamaged. */
export function geometry(frame:Airframe,levels:Level[],dry:number,wet:number,design=kestrel,fuel?:number):Geometry{
  if(!design.calibration)return assembled(frame,levels,design,dry,wet,fuel)
  const gyration=design.calibration.gyration_m2
  let shift=zero,whole=zero,lost=zero
  const total=frame.parts.reduce((s,p)=>s+(p.mass_share??1),0)
  let removed=0
  for(let i=0;i<frame.parts.length;i++){
    const mass=dry*(frame.parts[i].mass_share??1)/total
    const r=frame.centers_m[i]
    const about=scale(add(frame.gyration_m2[i],squaredDistance(r)),mass)
    whole=add(whole,about)
    if(!levels[i]?.away)continue
    shift=sub(shift,scale(r,mass))
    lost=add(lost,about)
    removed+=mass
  }
  const propellant=fuel??Math.max(0,wet+removed-dry)
  if(removed&&propellant)shift=sub(shift,lostStores(frame,levels,propellant,design))
  const center=scale(shift,1/wet)
  const parallel=scale(squaredDistance(center),wet)
  const rotational=whole.map((value,i)=>{
    const intact=value/dry*(wet+removed)
    const retained=intact-lost[i]-parallel[i]
    return Math.max(.1*(gyration*wet),gyration*(wet+removed)*retained/Math.max(intact,1e-9))
  }) as Triple
  return {center,rotational}
}

export const acceleration=(rotational:Triple,torque:Triple):Triple=>torque.map((t,i)=>t/rotational[i]) as Triple
export type Couple={axis:Triple,force:Triple,flow:number}
export type Damage = Geometry & {
  design:Installation
  main:number[], lift:number[], jets:number[], trim:number[], servos:number[], couples:Couple[]
  mainN:number, liftN:number, mainReserve:number, liftReserve:number
}
const rating=(mounts:Mount[],powers:number[])=>{
  let available=0,total=0
  for(let i=0;i<mounts.length;i++){
    const n=mag(mounts[i].force_n)
    total+=n;available+=n*powers[i]
  }
  return {total,reserve:total?available/total:0}
}

// Landing guidance and radar warnings need the same available force as
// the valves, without solving mass properties for every instrument. A
// damaged axial motor need not affect the independently mounted lift jets.
const liftValves=(h:Hardware|undefined,design:Installation)=>design.lift.map(
  m=>Math.min(strength(h?.parts,m.part),h?.pod?.integrity??1))
export function liftReserve(h?:Hardware,design=kestrel){
  if(h?.failed||!design.lift.length)return 0
  const supply=h?.pod?.integrity??h?.thrust_fraction??1
  if(!h?.parts?.length||!design.lift.some(m=>strength(h.parts,m.part)<supply))return supply
  return rating(design.lift,liftValves(h,design)).reserve
}

function checkDesign(frame:Airframe,design:Installation){
  const part=(id:number)=>Number.isInteger(id)&&id>=0&&id<frame.parts.length
  const positive=(v:number)=>Number.isFinite(v)&&v>0
  const vector=(v:Triple)=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)
  const valve=(m:Mount)=>part(m.part)&&positive(m.exhaust_m_s)&&vector(m.at_m)&&vector(m.force_n)
  // Each valve belongs to one signed control bank. A compound direction
  // goes in force_n. Charging one valve to two banks could fire it twice.
  const command=(v:Triple)=>vector(v)&&v.some(x=>Math.abs(x)===1)&&v.filter(x=>x!==0).length===1
  const {main,lift,attitude,trim,fuel,calibration}=design
  if(!(main.every(valve)&&lift.every(valve)&&(!trim||trim.every(valve))&&
    attitude.every(m=>valve(m)&&command(m.command))&&fuel.every(t=>part(t.part)&&positive(t.share))&&
    (!calibration||positive(calibration.gyration_m2)&&positive(calibration.referenceKg))))
    throw Error('Invalid propulsion installation for this airframe')
}

/** Independent channels +X, -X, +Y, -Y, +Z, -Z. The controller requests
 * valve openings; the worker integrates these measured response vectors. */
export function installation(frame:Airframe,hardware:Hardware|undefined,dry:number,wet:number,design=kestrel,fuel?:number):Damage|undefined{
  // Only the stock installation has a proven balanced central-force
  // equivalent. An intact asymmetric layout can turn on the first burn.
  if(design===kestrel&&!hardware?.parts?.some(p=>p.away||p.damage>0))return
  if(design!==kestrel)checkDesign(frame,design)
  const levels=hardware?.parts??[]
  if(levels.length&&levels.length!==frame.parts.length)throw Error('Mismatched installation wear')
  const mass=geometry(frame,levels,dry,wet,design,fuel)
  const own=(m:Mount)=>strength(levels,m.part)
  const main=design.main.map(own)
  const jets=design.attitude.map(own)
  const trim=design.trim?.map(own)??[]
  const lift=liftValves(hardware,design)
  const servos=frame.parts.flatMap((p,i)=>p.hinge?[Math.min(strength(levels,i),p.on===undefined?1:strength(levels,p.on))]:[])
  const regulator=design.calibration
  const correction=regulator?(wet+dry*(hardware?.shed??0))/regulator.referenceKg:1
  const couples=Array.from({length:6},(_,k)=>{
    const group=design.attitude.map((v,i)=>Math.max(0,(k%2?-1:1)*v.command[k>>1])*jets[i])
    const load=wrench(design.attitude,group,mass.center)
    return {axis:acceleration(mass.rotational,scale(load.torque,correction)),force:scale(load.force,correction),flow:load.flow}
  })
  const drive=rating(design.main,main),vertical=rating(design.lift,lift)
  return {...mass,design,main,lift,jets,trim,servos,couples,mainN:drive.total,liftN:vertical.total,
    mainReserve:drive.reserve,liftReserve:vertical.reserve}
}

/** Translate in the requested body direction. An off-centre resultant
 * turns the ship too. A missing manifold consumes no gas. */
export function translate(profile:Damage,requested:Triple,design=profile.design){
  const ports=design.trim??[]
  const rating=ports.reduce((sum,p)=>sum+mag(p.force_n),0)
  if(!rating||!mag(requested))return
  const demand=clamp(mag(requested)/rating)
  const power=profile.trim.map(limit=>limit*demand)
  const {force,torque,flow}=wrench(ports,power,profile.center,unit(requested))
  const response:Couple={force,axis:acceleration(profile.rotational,torque),flow}
  return {power,response}
}

export function valvePowers(jets:Triple,profile?:Damage,design=profile?.design??kestrel){
  return design.attitude.map((m,i)=>clamp(dot(jets,m.command))*(profile?.jets[i]??1))
}

// Shortest rotation from body up to the vane axis. This also carries a
// canted nozzle's own boresight through the same turn after separation.
function deflect(m:Mount,normal:Triple,fraction:number){
  if(m.force_n[0]===0&&m.force_n[2]===0)return scale(normal,m.force_n[1]*fraction)
  const f=scale(m.force_n,fraction)
  const axis:Triple=[normal[2],0,-normal[0]]
  const swing=cross(axis,f)
  return add(f,add(swing,scale(cross(axis,swing),1/(1+normal[1]))))
}

/** Centre a custom lift grid on its nominal rated thrust. A differential
 * moves load between motors without changing the commanded collective
 * until a valve saturates. Keep the same lever arms after a loss so a
 * failed motor cannot silently redirect its order to a surviving one. */
function liftMix(mounts:Mount[],[pitch,roll]:readonly [number,number]){
  let total=0,x=0,z=0
  for(const {force_n,at_m} of mounts){
    const rating=mag(force_n)
    total+=rating
    x+=rating*at_m[0]
    z+=rating*at_m[2]
  }
  if(!total)return
  x/=total
  z/=total
  let fore=0,side=0
  for(const {at_m,force_n} of mounts){
    if(!mag(force_n))continue
    fore=Math.max(fore,Math.abs(at_m[0]-x))
    side=Math.max(side,Math.abs(at_m[2]-z))
  }
  // Collinear motors have no differential authority on the common axis.
  const a=fore>1e-9?pitch/fore:0,b=side>1e-9?roll/side:0
  return mounts.map(({at_m:p})=>Math.max(0,1+(p[0]-x)*a+(p[2]-z)*b))
}

/** Commanded collective and bounded differential allocation on each
 * surviving motor. Never ask a surviving outlet for more than its rating. */
export function powered(profile:Damage,main:number,lift:number,vanes:readonly [number,number],
  balance?:readonly [number,number],design=profile.design){
  const ask=main/Math.max(1e-12,profile.mainReserve)
  const axial=profile.main.map(limit=>limit*clamp(ask))
  const fore=wrench(design.main,axial,profile.center)
  const normal=unit([vanes[0],1,vanes[1]])
  const collective=lift/Math.max(1e-12,profile.liftReserve*normal[1])
  const mix=design!==kestrel&&balance?liftMix(design.lift,balance):undefined
  const belly=design.lift.map((m,i)=>profile.lift[i]*clamp(collective*(mix?.[i]??liftFactor(m.at_m,balance))))
  const under=wrench(design.lift,belly,profile.center,(m,fraction)=>deflect(m,normal,fraction))
  const torque=add(fore.torque,under.torque)
  const {mainN,liftN}=profile
  return {main:axial,lift:belly,flow:fore.flow+under.flow,
    force:add(fore.force,under.force),torque,acceleration:acceleration(profile.rotational,torque),
    upward:liftN?under.force[1]/liftN:0,throttle:mainN?fore.force[0]/mainN:0}
}

/** Partition by actual connected component, never by pilot selection.
 * A burning nozzle inherits only propellant aboard its own new assembly.
 * A ruptured tank vents its share. No more fuel can cross a broken joint. */
export function separation(design:Installation,before:Level[]|undefined,after:Level[],fuel:number,
  commanded:Pick<Allocation,'main'|'lift'>,vanes:readonly [number,number]){
  const disconnected=(i:number)=>!before?.[i]?.away&&!!after[i]?.away
  const group=(i:number)=>component(after,i)
  const connected=design.fuel.filter(t=>!before?.[t.part]?.away)
  const capacity=connected.reduce((s,t)=>s+t.share,0)
  const stores=new Map<number|undefined,number>()
  let lost=0
  for(const t of connected){
    if(!disconnected(t.part)||!capacity)continue
    const amount=fuel*t.share/capacity
    lost+=amount
    if(after[t.part].damage>=1)continue
    const id=group(t.part)
    stores.set(id,(stores.get(id)??0)+amount)
  }
  const outlets:Outlet[]=[]
  for(const [id,amount] of stores){
    if(!amount)continue
    const tanks=connected.filter(t=>disconnected(t.part)&&group(t.part)===id&&after[t.part].damage<1)
    const hosts=new Map<number,number>()
    if(!design.calibration)for(const t of tanks){
      const fraction=(fuel*t.share/capacity)/amount
      hosts.set(t.part,(hosts.get(t.part)??0)+fraction)
    }
    const locations=hosts.size?{tanks:[...hosts]}:{}
    const bank:Outlet[]=[]
    for(const kind of ['main','lift'] as const)for(const [i,m] of design[kind].entries()){
      if(!disconnected(m.part)||group(m.part)!==id||after[m.part].damage>=1)continue
      const opening=commanded[kind][i]??0
      const force_n=kind==='lift'?deflect(m,unit([vanes[0],1,vanes[1]]),opening):scale(m.force_n,opening)
      bank.push({...m,...locations,force_n,fuel_kg:0})
    }
    const rates=bank.map(o=>mag(o.force_n)/o.exhaust_m_s)
    const total=rates.reduce((s,v)=>s+v,0)
    for(const [i,o] of bank.entries()){
      o.fuel_kg=amount*(total?rates[i]/total:1/bank.length)
      if(o.fuel_kg>0)outlets.push(o)
    }
    if(!bank.length){
      outlets.push({part:tanks[0].part,at_m:zero,force_n:zero,exhaust_m_s:1,fuel_kg:amount,...locations})
    }
  }
  return {outlets,retained:Math.max(0,fuel-lost)}
}
