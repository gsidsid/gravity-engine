import { debris as simulate, debris_nearby } from '../../pkg/gravity.js'
import { fallen, type Bump, type Fall, type Survey } from './solid.ts'
import { inertia } from './airframe.ts'
import { RADIUS, PODS, type Hit, type Level, type Pose, type Setup, type State } from './schema.ts'
import { mu } from './frames.ts'
import { worldFor } from './worlds.ts'
import type { Debris, Outlet } from './debris.ts'
import type { Geometry } from './installation.ts'

type Contact=Bump & {debris:Debris[]}
type Release={prior?:Level[],hits?:Hit[],outlets:Outlet[],
  /** Parent has already metered this much fuel over the accepted step.
   * If omitted, outlet stores refer to the instant of separation. */
  paid_burn_kg?:number
}
type Carrier={balance?:Geometry,grounded?:boolean,orphaned?:boolean,survey?:Survey}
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
    omega_rad_s:turned.omega_rad_s,wear,debris,release:!!release,...release,
    balance:carrier?.balance,grounded:carrier?.grounded,orphaned:carrier?.orphaned,site:carrier?.survey?.site,
  })
  const input=request.slice(0,-1)+',"parts":'+parts+'}'
  const survey=carrier?.survey
  const response=survey?.packed?debris_nearby(input,survey.packed):simulate(input)
  const out=JSON.parse(response) as Omit<Contact,'felled'> & {felled?:Fall[]}
  return {...out,felled:survey&&out.felled?fallen(survey,out.felled):[]}
}
