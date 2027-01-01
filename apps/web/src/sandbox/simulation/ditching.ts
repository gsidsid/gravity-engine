import type { Propulsion } from '../flightdeck/regulation.ts'
import { body, clamp, dot, unit } from './frames.ts'
import { contactPose } from './rollout.ts'
import type { Air, Pose, Setup, State } from './schema.ts'

// As on wheels, honour a positive lift command. Neither stationkeeping
// nor automatic air braking should fight the surface or spend RCS fuel.
export { wheelControls as ditchControls } from './rollout.ts'

/** Measured relative to the water under the hull. Entry sink and impact
 * are impulses, reported on the accepting simulation piece only. */
export type Ditching = {
  speed_m_s: number
  side_m_s: number
  sink_m_s: number
  impact_m_s: number
  load: number
  draft_m: number
  pitch_rad: number
  bank_rad: number
  settled: boolean
  capsized: boolean
  /** A rigid stop on the bed after entering shallow water. */
  bed?: { wheels: boolean, impact_m_s: number }
}

export function validDitching(d: Ditching) {
  const within=(value: number, high: number)=>Number.isFinite(value) && value>=0 && value<=high
  const signed=(value: number, high: number)=>Number.isFinite(value) && Math.abs(value)<=high
  return !!d && typeof d==='object' && Object.keys(d).length===10+Number('bed' in d) && typeof d.settled==='boolean' &&
    (d.bed===undefined || !!d.bed && Object.keys(d.bed).length===2 && typeof d.bed.wheels==='boolean' &&
      within(d.bed.impact_m_s,64000)) &&
    typeof d.capsized==='boolean' && !(d.capsized && d.settled) &&
    signed(d.speed_m_s,32000) && signed(d.side_m_s,32000) &&
    within(d.sink_m_s,32000) && within(d.impact_m_s,64000) &&
    within(d.load,100) && within(d.draft_m,15) &&
    signed(d.pitch_rad,Math.PI/2) && signed(d.bank_rad,Math.PI)
}

export function ditchCommand(setup: Setup, kit?: Propulsion, prior?: Air) {
  if (setup.vehicle==='kestrel' && kit?.belly) return {prior:prior?.ditching}
}

/** The broad hull damps a bank as it displaces water. Follow the longer
 * swells and trim to a shallow planing angle. As speed decays the centre
 * of buoyancy returns under the body, leaving it nearly level at rest. */
export function ditchPose(pose: Pose, craft: State, d: Ditching, dt: number): Pose {
  if (!dt || d.capsized) return pose
  const {nose,right,roof}=body(pose), up=unit(craft.position_m)
  const bank=Math.atan2(dot(right,up),dot(roof,up))
  const pitch=Math.asin(clamp(dot(nose,up),-1,1))
  const planing=clamp((d.speed_m_s-6)/32)
  const settle=(angle: number, rate: number, frequency: number)=>
    clamp((rate+dt*frequency**2*angle)/(1+dt*frequency)**2,-.55,.55)
  const [roll,yaw,turn]=pose.omega_rad_s
  return contactPose(pose,[
    settle(.8*bank+.2*d.bank_rad,roll,4),
    yaw*Math.exp(-dt*4),
    settle(.095*planing-.8*pitch-.2*d.pitch_rad,turn,3),
  ],dt)
}
