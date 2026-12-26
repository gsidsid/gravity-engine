import type { Tick, Triple } from '../simulation/schema.ts'
import { body, clamp, dot, local, mag, scale, unit, zero } from '../simulation/frames.ts'
import { liftN, mainN, trimN } from '../flightdeck/regulation.ts'
import { drives, exitPoint, layout } from '../thrusters/layout.ts'
import { landingGeometry } from '../undercarriage/layout.ts'

/** A footprint on the tangent plane beneath the craft, in site metres.
 * (u,w) are the horizontal components of the unit exhaust direction.
 * force is a dimensionless visual weight, never fed back into the solver. */
export type Impact = {
  east: number
  south: number
  force: number
  radius: number
  kind: 'drive' | 'lift' | 'jet'
  u: number
  w: number
}

const valves = layout().map(port => ({ ...port, exit: exitPoint(port) }))
const area = drives.reduce((a, [, r]) => a + r * r, 0)
const aft: Triple = [-1, 0, 0]

/** Project each firing nozzle separately, including the height change
 * across a banked hull. clearanceM is altitude above the receiving plane
 * measured from the simulation position, not the lowest landing pad. */
export function impingement(t: Tick, clearanceM: number, power: number): Impact[] {
  const hits: Impact[] = []
  const { air, craft, pose, actuators, hardware } = t
  if (!air || air.landed || air.crashed || air.failed || craft.impact || hardware?.failed ||
      !Number.isFinite(clearanceM) || clearanceM>98) return hits
  const main = actuators?.main ?? (Number.isFinite(air.thrust_n)
    ? air.thrust_n / mainN : power * (hardware?.thrust_fraction ?? 1))
  const lift = actuators?.ventral ?? (air.ventral_n ?? 0) / liftN
  const trim = actuators?.trim ?? zero
  const gas = pose.rcs_kg>0 && (hardware?.rcs_fraction ?? 1)>0 && t.systems?.switches.rcs!==false
  if (!(main>0 || lift>0 || gas && (mag(pose.jets)>0 || mag(trim)>0))) return hits

  const basis = body(pose)
  const frame = local(craft.state.position_m)
  const nose = frame.project(basis.nose)
  const roof = frame.project(basis.roof)
  const right = frame.project(basis.right)
  // Legacy recordings use a contact point. Match the centre offset in
  // view/scene, including a tail-down craft reaching the ground at zero.
  const height = clearanceM + (t.systems ? 0 :
    t.setup.mission==='landing' ? 13 : Math.min(13,2.25+Math.abs(nose[1])*10.75+Math.abs(right[1])*6.5))
  const project = (p: readonly number[], i: number) => nose[i]*p[0]+roof[i]*p[1]+right[i]*p[2]

  function emit(kind: Impact['kind'], origin: readonly number[], dir: Triple, share: number,
                radius: number, reach: number) {
    if (!(share>0)) return
    const down = -project(dir,1)
    if (!(down>.015)) return
    const travel = (height+project(origin,1))/down
    if (!(travel>=-.12 && travel<reach)) return
    const distance = Math.max(0,travel)
    const a = distance/reach
    // The plume spreads with travel. The component delivering momentum
    // normal to the surface, and its concentration, both fall at grazing.
    const force=share*down*(1-a*a)**2/(1+10*a*a)
    if (!(force>0.00006)) return
    const u=project(dir,0),w=project(dir,2)
    hits.push({ east:project(origin,0)+u*distance, south:project(origin,2)+w*distance,
      force, radius:(radius+distance*.139)/Math.sqrt(Math.max(.23,down)),kind,u,w })
  }

  if (main>0 && craft.state.fuel_kg>0)
    for (const [origin,r] of drives) emit('drive',origin,aft,clamp(main)*r*r/area,r,84)
  if (lift>0 && craft.state.fuel_kg>0) {
    const [a,b]=actuators?.vanes ?? [0,0]
    const direction=unit([-a,-1,-b])
    for (const origin of landingGeometry.motors)
      emit('lift',origin,direction,clamp(lift)/landingGeometry.motors.length,.61,52)
  }
  if (gas) {
    // Same signed torque mask as the visible jet shader. Opposite members
    // of a couple can point away from the surface or reach it at different
    // distances, even when their total force on the ship is zero.
    for (const valve of valves) {
      const level=clamp(dot(valve.command,pose.jets))
      if(level>=.0001)emit('jet',valve.exit,valve.direction,.032*level,.169,17)
    }
    // The translation controller reports a resultant through the centre
    // of mass, in body coordinates, separately from the torque valves.
    const strength=mag(trim)
    if(strength>0)emit('jet',zero,scale(trim,-1/strength),clamp(strength)*trimN/mainN,.38,25)
  }
  return hits
}
