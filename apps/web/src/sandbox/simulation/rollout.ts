import type { Instruments, Propulsion } from '../flightdeck/regulation.ts'
import { nacelleIds } from './airframe.ts'
import { body, clamp, dot, local, surfaceVelocity } from './frames.ts'
import type { Air, Hardware, Pose, Quat, Setup, State, Tick, Triple } from './schema.ts'
import { worldFor, type Theme } from './worlds.ts'
import fields from './runways.json' with {type:'json'}

/** Ground-relative readings. The strut and its rate continue through a save. */
export type Rollout = {
  off_strip?: boolean
  speed_m_s: number
  side_m_s: number
  sink_m_s: number
  skid_m_s?: number
  grip?: number
  braking: boolean
  remaining_m: number
  load: number
  stroke_m: number
  stroke_m_s: number
}

export function validRollout(v: Rollout) {
  const between = (n: number, lo: number, hi: number) => Number.isFinite(n) && n >= lo && n <= hi
  return !!v && typeof v==='object' &&
    Object.keys(v).length === 8+Number('skid_m_s' in v)+Number('grip' in v)+Number('off_strip' in v) &&
    typeof v.braking === 'boolean' && (v.off_strip===undefined || typeof v.off_strip==='boolean') &&
    (!v.off_strip || v.remaining_m===0 && Math.hypot(v.speed_m_s,v.side_m_s)<=11.000001) &&
    between(v.speed_m_s,v.off_strip?-11:-5,200) && between(v.side_m_s,-12,12) && between(v.sink_m_s,0,11) &&
    (v.skid_m_s===undefined || between(v.skid_m_s,0,11) && Math.hypot(v.sink_m_s,v.skid_m_s)<=11.000001) &&
    (v.grip===undefined || between(v.grip,0,1)) &&
    between(v.remaining_m,0,3000) && between(v.load,0,6) &&
    between(v.stroke_m,0,.24) && between(v.stroke_m_s,-11,11)
}

/** Both front trucks share their mounting. A severed nacelle takes its
 * rear truck with it. Part wear survives a stop and the next touchdown. */
function mounting(hardware?: Hardware) {
  const parts=hardware?.parts
  if (!parts) return
  const health=(i:number)=>parts[i]?.away ? 0 : 1-(parts[i]?.damage??0)
  const front=health(4)
  return [front,front,health(nacelleIds[1]),health(nacelleIds[0])]
}

export function wheelCommand(setup: Setup, kit?: Propulsion, prior?: Air, brake?: boolean, hardware?: Hardware) {
  if (setup.vehicle === 'kestrel' && kit?.belly && kit.extension === 1)
    return {brake: brake ?? prior?.rollout?.braking ?? false, prior: prior?.rollout, mounts:mounting(hardware)}
}

export const runway = (theme: Theme) =>
  fields[theme === 'badlands' || theme === 'ice' ? theme : 'alpine']

/** The vertical-landing speed limit does not apply to an aligned approach.
 * Use the measured site, gear, attitude and drift, never the selected start.
 * Keep terrain warnings for an undershoot or a turn off the pavement. */
export function runwayFlight(t: Tick, clearance: number) {
  const a=t.air, env=a?.environment
  if (!a || !env || env.water || env.obstruction || a.failed || a.crashed ||
      t.setup.vehicle!=='kestrel' || t.systems?.gear!==1 || !t.systems.switches.down || clearance>48) return false
  if (a.rollout?.off_strip) return t.setup.globe===true && clearance<.12
  if (Math.abs((a.ground_m??0)-180)>=.15) return false
  const world=worldFor(t.setup)
  if (!world?.port) return false
  const [x,z]=env.offset_m, {edge,threshold,shoulder,overrun}=runway(world.theme)
  if (a.rollout) return Math.abs(z)<=overrun &&
    (Math.abs(x)<=shoulder || env.speed_m_s<12 && Math.abs(x)<=120)
  if (Math.abs(x)+4.93>edge || Math.abs(z)>overrun) return false
  if (a.landed) return Math.abs(z)<=threshold
  if (a.vertical_m_s < -6.25 || a.horizontal_m_s<2 || a.horizontal_m_s>170) return false
  const {nose,right,roof}=body(t.pose), {up,north,east}=local(a.state.position_m)
  // The pitch limits for a tail strike no longer describe the aircraft
  // after rotation. A steep climb can still be aligned with the strip.
  const pitch=dot(nose,up), climbing=a.vertical_m_s>0 && a.horizontal_m_s>20
  if (pitch<-.07 || (!climbing && pitch>.25) || dot(roof,up)<(climbing ? .5 : .96) ||
      Math.abs(dot(right,up))>.135) return false
  const v=surfaceVelocity(a.state), forward=dot(nose,north), across=dot(nose,east)
  const northward=dot(v,north), drift=dot(v,east), length=Math.hypot(forward,across)
  const speed=(northward*forward+drift*across)/length
  const side=(northward*across-drift*forward)/length
  if (Math.abs(forward)<.98*length || speed<2 || Math.abs(side)>Math.min(6,2.4+.03*speed)) return false
  // Project up to two seconds of track, including the short clear
  // stopway immediately before the paint.
  const dt=Math.min(2,clearance/Math.max(.01,-a.vertical_m_s))
  return Math.abs(x+drift*dt)+4.93<=edge && Math.abs(z-northward*dt)<=threshold
}

/** A stopped, lined-up airframe can start an ordinary takeoff roll.
 * The worker checks the actual wheels, attitude and surface again. */
export function runwayStart(t: Tick, throttle: number, brake=t.systems?.switches.brake): Rollout | undefined {
  const env=t.air?.environment
  if (!t.air?.landed || !env || env.obstruction || env.water || env.speed_m_s>=.25 ||
    t.setup.vehicle!=='kestrel' || t.systems?.gear!==1 || !(throttle>0) || brake ||
    t.craft.state.fuel_kg<=0 || t.hardware?.failed || t.hardware?.thrust_fraction===0) return
  const world=worldFor(t.setup)
  if (!world?.port) return
  // Both sides and a steerable forward support are needed to begin a
  // new takeoff roll. A damaged rolling ship can still brake to rest.
  if (mounting(t.hardware)?.some(h=>h===0)) return
  const [x,z]=env.offset_m, {edge,threshold}=runway(world.theme)
  const heading=dot(body(t.pose).nose,local(t.craft.state.position_m).north)
  if (Math.abs(heading)<.98 || Math.abs(x)+4.93>edge || Math.abs(z)>threshold) return
  return {speed_m_s:0,side_m_s:0,sink_m_s:0,braking:false,load:1,
    remaining_m:threshold+z*Math.sign(heading),stroke_m:0,stroke_m_s:0}
}

// Preserve the switches through a touch-and-go. A rolling brake request
// belongs to the tyres. A deliberate lift command still feeds the motors.
export function wheelControls(c: Instruments): Instruments {
  return {settings:c.settings, inhibit:true, ventral:c.inhibit ? c.ventral : Math.max(0,c.vertical??0)}
}

/** Track the rolling chassis in body axes. A pitched-up touchdown settles
 * onto the front trucks. At speed a pull rotates it onto the rear pair.
 * Only the air/engine loads in the worker can actually unload the wheels. */
export function wheelPose(pose: Pose, craft: State, wheels: Rollout, axes: Triple, dt: number): Pose {
  if (!dt) return pose
  const {nose,right,roof} = body(pose)
  const {up} = local(craft.position_m)
  const speed = Math.max(0,wheels.speed_m_s)
  // 11.25 m wheelbase and 26 degree maximum nose-wheel lock. At speed,
  // progressively limit steering to the lateral grip left under braking.
  const lateral = (wheels.braking ? 2.5 : 4.3) * clamp(wheels.load,.1,1) * (wheels.grip??1)
  const yaw = wheels.off_strip ? 0 : axes[1]*Math.min(speed*Math.tan(.454)/11.25,.47,lateral/Math.max(1,speed))
  const pitch = Math.asin(clamp(dot(nose,up),-1,1))
  const bank = Math.atan2(dot(right,up),dot(roof,up))
  // Ease off the rotation moment as the tyres unload. Feeding full
  // rotation rate into a free airframe can land the aft wheels again.
  const target = .16*Math.max(0,axes[2])*clamp((speed-25)/50)
  const rotation = clamp((target-pitch)*Math.min(1/dt,6),-.28,.21)*clamp(wheels.load/.45)
  const rates: Triple = [clamp(bank/dt,-.4,.4),yaw,rotation]
  return contactPose(pose,rates,dt)
}

/** Advance a body under a surface reaction, without commanding jets. */
export function contactPose(pose: Pose, rates: Triple, dt: number): Pose {
  const half = Math.hypot(...rates)*dt/2
  const k = half ? Math.sin(half)*dt/(2*half) : 0
  const x=rates[0]*k, y=rates[1]*k, z=rates[2]*k, w=Math.cos(half)
  const [a,b,c,d] = pose.attitude_xyzw
  const q: Quat = [w*a+x*d+z*b-y*c,w*b+y*d+x*c-z*a,w*c+z*d+y*a-x*b,w*d-x*a-y*b-z*c]
  const norm = Math.hypot(...q)
  return {...pose,attitude_xyzw:q.map(v=>v/norm) as Quat,omega_rad_s:rates,jets:[0,0,0]}
}
