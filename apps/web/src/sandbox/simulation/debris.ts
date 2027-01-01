import type { Hardware, Level, Quat, Tick, Triple } from './schema.ts'
import { bodyOf } from './body.ts'
import { cross, mag, rotate, sub, zero } from './frames.ts'

/** Force and attachment in the original design axes. Propellant here
 * belongs exclusively to the separated group. An uncalibrated assembly
 * keeps each tank's mass on its host as those stores empty. */
export type Outlet = {
  part:number,at_m:Triple,force_n:Triple,exhaust_m_s:number,fuel_kg:number,
  tanks?:[part:number,fraction:number][],
}
/** Position and velocity of the detached centre of mass in the same
 * inertial frame as the ship. Spin and centre offset are in body axes. */
export type Debris = {
  id:number,parts:number[],at_m:Triple,center_m:Triple,turn:Quat,velocity_m_s:Triple,spin_rad_s:Triple,
  resting?:boolean,armed?:boolean,outlets?:Outlet[]
}
/** The result screen keeps the moment of impact. The physical remains
 * continue on their own clock, in axes referred back to that epoch.
 * A surviving parked ship has no separate wreck body. */
export type Aftermath = {elapsed_s:number,wreck?:Debris}

export const lostHull=(t:Tick)=>!!(t.craft.impact||t.hardware?.failed||t.air?.failed||t.air?.crashed)
const awake=(d:Debris)=>!d.resting||!!d.outlets?.some(o=>o.fuel_kg>0&&o.force_n.some(Boolean))

/** Zero when every body is asleep. Do not spend a frame on a parked
 * checkpoint with no moving parts. Remote tumbling panels still get
 * swept against a possible return path in the same physics solver. */
export function debrisInterval(t:Tick){
  if(!t.debris?.length||!t.hardware?.parts)return 0
  const wreck=t.after?.wreck
  if(lostHull(t)){
    if(!wreck||awake(wreck))return 1/90
  }else if(!t.air?.landed)return 0
  let step=0
  for(const d of t.debris)if(awake(d)){
    if(mag(sub(d.at_m,wreck?.at_m??t.craft.state.position_m))<500)return 1/90
    step=1/8
  }
  return step
}

/** Only the renderer follows the free wreck. Flight results, checkpoint
 * coordinates, fuel and impact speed remain the pilot's last reading. */
export function wreckView(t:Tick):Tick{
  const d=t.after?.wreck
  if(!d)return t
  const position_m=sub(d.at_m,rotate(d.turn,d.center_m))
  const velocity_m_s=sub(d.velocity_m_s,rotate(d.turn,cross(d.spin_rad_s,d.center_m)))
  const state={...t.craft.state,position_m,velocity_m_s}
  return {...t,pose:{...t.pose,attitude_xyzw:d.turn,omega_rad_s:d.spin_rad_s,jets:zero},
    craft:{...t.craft,state,altitude_m:mag(position_m)-bodyOf(t.setup).radius_m,thrust_n:0}}
}

function validStores(tanks:Outlet['tanks'],parts:number[]){
  if(tanks===undefined)return true
  if(!Array.isArray(tanks)||!tanks.length||tanks.length>parts.length)return false
  let sum=0
  const assigned=new Set<number>()
  for(const t of tanks){
    if(!Array.isArray(t)||t.length!==2||!parts.includes(t[0])||assigned.has(t[0])||
       !Number.isFinite(t[1])||t[1]<=0)return false
    assigned.add(t[0]);sum+=t[1]
  }
  return Math.abs(sum-1)<1e-9
}

export function validDebris(rows:Debris[],parts?:Level[]){
  if(!parts||!Array.isArray(rows)||rows.length>parts.length)return false
  const vector=(v:unknown,n=3,limit=1e14)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite)&&Math.hypot(...v)<=limit
  const assigned=new Set<number>()
  for(const d of rows){
    if(!d||!Array.isArray(d.parts)||!d.parts.length||d.parts.length>parts.length||
      d.id!==1+Math.min(...d.parts)||!vector(d.at_m)||!vector(d.center_m,3,200)||
      !vector(d.velocity_m_s,3,1e6)||!vector(d.spin_rad_s)||!vector(d.turn,4)||Math.abs(Math.hypot(...d.turn)-1)>1e-6||
      d.resting!==undefined&&typeof d.resting!=='boolean'||d.armed!==undefined&&typeof d.armed!=='boolean')return false
    for(const i of d.parts){
      if(!Number.isInteger(i)||!parts[i]?.away||assigned.has(i)||parts[i].away!==parts[d.parts[0]].away)return false
      assigned.add(i)
    }
    if(d.outlets!==undefined&&(!Array.isArray(d.outlets)||d.outlets.length>128||!d.outlets.every(o=>
      o&&d.parts.includes(o.part)&&validStores(o.tanks,d.parts)&&vector(o.at_m,3,200)&&vector(o.force_n)&&
      Number.isFinite(o.exhaust_m_s)&&o.exhaust_m_s>0&&Number.isFinite(o.fuel_kg)&&o.fuel_kg>=0)))return false
  }
  return true
}

export function validAftermath(after:Aftermath,levels?:Level[]){
  if(!after||!levels||!Number.isFinite(after.elapsed_s)||after.elapsed_s<0||after.elapsed_s>1e11)return false
  const row=after.wreck
  if(row===undefined)return true
  const pieces=levels.map(p=>p.away?p:{...p,away:255})
  return validDebris([row],pieces)&&!row.outlets&&row.parts.length===levels.filter(p=>!p.away).length&&
    row.parts.every(i=>!levels[i].away)
}

/** Legacy builds kept both side engines on the same damage bay as
 * the centre bell. Keep that bay's condition on each new assembly. */
export function upgradeHardware(h?:Hardware):Hardware|undefined{
  if(h?.parts?.length!==17)return h
  const levels=h.parts
  return {...h,parts:[...levels,{...levels[0]},{...levels[0]}]}
}
