import type { Motion } from '../port/fabrication'
import type { Triple } from '../simulation/schema'

export type TrackedCourse = { velocity: Triple; share: number }

/** The timetable is a function of world time. Sample a short stretch of
 * it even when paused. Mouse drag, time warp and the boom swinging around
 * a corner should never change the vehicle's own detail level. */
export function trackCourse(track: Motion, time: number, [x, y, z]: Triple, share: number): TrackedCourse {
  const dt = .05
  const [u, v, w] = track(time + dt)
  return { velocity: [(u - x) / dt, (v - y) / dt, (w - z) / dt], share }
}

export function viewCourse(ship: Triple, tracked?: TrackedCourse): Triple {
  if (!tracked || !tracked.share) return ship
  const { velocity, share } = tracked
  if (share === 1) return velocity
  return [
    ship[0] + (velocity[0] - ship[0]) * share,
    ship[1] + (velocity[1] - ship[1]) * share,
    ship[2] + (velocity[2] - ship[2]) * share,
  ]
}

/** A ceiling on optional detail. View-dependent culling still applies inside
 * each band. Physical speed is measured on the rotating ground chart, never
 * from camera motion, field of view, frame intervals or engine time scale. */
export type DetailTier = 0 | 1 | 2
export type FlightDetail = {
  tier: DetailTier
  /** A short ramp for resident groups which should not all change on one draw. */
  handover: number
  /** May request this finer representation during braking, without drawing it. */
  preparing: DetailTier
  speed: number
  acceleration: number
}

type Sample = FlightDetail & { time: number; progress: number }
const samples = new WeakMap<object, Sample>()
const resting: Readonly<FlightDetail> = Object.freeze({ tier: 0, handover: 0, preparing: 0, speed: 0, acceleration: 0 })

export function flightDetail(scene: object): Readonly<FlightDetail> {
  return samples.get(scene) ?? resting
}

function tierFor(speed: number, prior: DetailTier): DetailTier {
  if (speed >= 220 || (prior === 2 && speed > 170)) return 2
  if (speed >= 90 || (prior >= 1 && speed > 62)) return 1
  return 0
}

/** Keep complete blocks together. A stable address assigns one point in
 * the transition to each group, independent of view order or frame rate. */
export function groupTier(handover: number, address: number): DetailTier {
  if (Number.isInteger(handover)) return handover as DetailTier
  const offset = (Math.imul(address, 0x9e3779b1) >>> 0) / 4294967296
  return Math.floor(handover + offset) as DetailTier
}

/** Update once before the land, streets and vehicles share the flight frame.
 * A rewind, a save restore or a first frame can start directly in any band.
 * Prediction only advances queued work. Never promote the visible tier early. */
export function trackFlight(scene: object, time: number, velocity: readonly [number, number, number]) {
  const speed = Math.hypot(velocity[0], velocity[1], velocity[2])
  if (!Number.isFinite(time) || !Number.isFinite(speed)) {
    samples.delete(scene)
    return resting
  }
  let s = samples.get(scene)
  if (!s) {
    s = { ...resting, time: -Infinity, progress: 0 }
    samples.set(scene, s)
  }
  const dt = time - s.time
  if (dt === 0 && speed === s.speed) return s
  if (dt > 0 && dt < 1.5) {
    const rate = (speed - s.speed) / dt
    s.acceleration += (rate - s.acceleration) * -Math.expm1(-dt / .22)
  } else {
    // A missed frame must not defeat hysteresis. Only a different
    // simulation state at the same or an earlier timestamp resets it.
    if (dt <= 0) s.tier = 0
    s.acceleration = 0
  }
  s.time = time
  s.speed = speed
  s.tier = tierFor(speed, s.tier)
  // Limit the time resident drawings overlap a new speed band. Advance
  // by simulation time, so a slow display skips straight to the newest
  // group. Reversing direction continues from the current coverage.
  const delta = s.tier - s.progress
  s.progress = dt > 0 && dt < 1
    ? s.progress + Math.max(-dt / .75, Math.min(dt / .4, delta))
    : s.tier
  // At most ten rounds of work per band even at a very high refresh rate.
  s.handover = Math.round(s.progress * 10) / 10
  // Approximately one second to warm a new model. Keep an in-flight
  // preparation through small changes in the braking slope.
  const lead = s.preparing < s.tier ? 1.4 : 1
  const forecast = speed + lead * Math.min(0, s.acceleration)
  s.preparing = tierFor(forecast, s.tier)
  return s
}
