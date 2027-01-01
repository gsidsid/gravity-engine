import type { Tick, Triple } from '../simulation/schema.ts'
import { body, clamp, local, mag, scale, zero } from '../simulation/frames.ts'
import { mainN, trimN } from '../flightdeck/regulation.ts'
import { burning, delivered } from './nozzles.ts'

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

/** Project each firing nozzle separately, including the height change
 * across a banked hull. clearanceM is altitude above the receiving plane
 * measured from the simulation position, not the lowest landing pad. */
export function impingement(t: Tick, clearanceM: number, power: number): Impact[] {
  const hits: Impact[] = []
  if (!t.air || !Number.isFinite(clearanceM) || clearanceM>98) return hits
  const {craft,pose} = t
  const state = delivered(t,power)
  const {main,lift,jets,trim}=state
  if(!(main || lift || jets[0] || jets[1] || jets[2] || state.outlets?.jets.some(Boolean) || mag(trim))) return hits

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

  burning(state, (kind,origin,dir,level,radius,share)=>{
    emit(kind,origin,dir,level*share,radius,kind==='drive'?84:kind==='lift'?52:17)
  })
  // The controller also supplies translation as a resultant through the
  // centre of mass. It disturbs loose material without a fictional nozzle.
  const strength=mag(trim)
  if(strength>0)emit('jet',zero,scale(trim,-1/strength),clamp(strength)*trimN/mainN,.38,25)
  return hits
}
