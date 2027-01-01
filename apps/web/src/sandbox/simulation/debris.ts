import type { Hardware, Level, Quat, Triple } from './schema.ts'

/** Force and attachment in the original design axes. Propellant here
 * belongs exclusively to the separated group. */
export type Outlet = {part:number,at_m:Triple,force_n:Triple,exhaust_m_s:number,fuel_kg:number}
/** Position and velocity of the detached centre of mass in the same
 * inertial frame as the ship. Spin and centre offset are in body axes. */
export type Debris = {
  id:number,parts:number[],at_m:Triple,center_m:Triple,turn:Quat,velocity_m_s:Triple,spin_rad_s:Triple,
  resting?:boolean,armed?:boolean,outlets?:Outlet[]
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
      o&&d.parts.includes(o.part)&&vector(o.at_m,3,200)&&vector(o.force_n)&&
      Number.isFinite(o.exhaust_m_s)&&o.exhaust_m_s>0&&Number.isFinite(o.fuel_kg)&&o.fuel_kg>=0)))return false
  }
  return true
}

/** Legacy builds kept both side engines on the same damage bay as
 * the centre bell. Keep that bay's condition on each new assembly. */
export function upgradeHardware(h?:Hardware):Hardware|undefined{
  if(h?.parts?.length!==17)return h
  const levels=h.parts
  return {...h,parts:[...levels,{...levels[0]},{...levels[0]}]}
}
