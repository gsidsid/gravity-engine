import { debris as simulate } from '../../pkg/gravity.js'
import { inertia } from './airframe.ts'
import { RADIUS, PODS, type Hit, type Level, type Pose, type Setup, type State, type Triple, type Quat } from './schema.ts'
import { mu } from './frames.ts'
import { worldFor } from './worlds.ts'
import type { Debris, Outlet } from './debris.ts'
import type { Geometry } from './installation.ts'

type Contact={position_m:Triple,velocity_m_s:Triple,attitude_xyzw:Quat,omega_rad_s:Triple,hits:Hit[],debris:Debris[]}
type Release={prior?:Level[],hits?:Hit[],outlets:Outlet[],
  /** Parent has already metered this much fuel over the accepted step.
   * If omitted, outlet stores refer to the instant of separation. */
  paid_burn_kg?:number
}
type Carrier={balance?:Geometry,grounded?:boolean,orphaned?:boolean}
const end=(s:State,p:Pose)=>({position_m:s.position_m,velocity_m_s:s.velocity_m_s,attitude_xyzw:p.attitude_xyzw})

/** Reuse the accepted path and the worker's exact same convex hull cache.
 * Existing pieces advance once. A release only advances new groups from
 * their own time of separation to the end of the accepted interval. */
export function detached(setup:Setup,parts:string,from:State,to:State,pose:Pose,turned:Pose,
  mass_kg:number,wear:Level[]|undefined,debris:Debris[]|undefined,release?:Release,carrier?:Carrier):Contact{
  const request=JSON.stringify({
    world:worldFor(setup),globe:setup.globe,weather:setup.globe?setup.weather:undefined,
    centre:setup.mission==='rings'?{radius_m:RADIUS,mu_m3_s2:mu}:undefined,
    time_s:from.time_s,step_s:Math.max(0,to.time_s-from.time_s),from:end(from,pose),to:end(to,turned),
    mass_kg,inertia_kg_m2:inertia(mass_kg),dry_kg:PODS[setup.pod].dry,
    omega_rad_s:turned.omega_rad_s,wear,debris,release:!!release,...release,...carrier,
  })
  return JSON.parse(simulate(request.slice(0,-1)+',"parts":'+parts+'}')) as Contact
}
