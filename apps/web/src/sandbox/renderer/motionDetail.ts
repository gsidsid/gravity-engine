/** A ceiling on optional detail. View-dependent culling still applies inside
 * each band. Physical speed is measured on the rotating ground chart, never
 * from camera motion, field of view, frame intervals or engine time scale. */
export type DetailTier = 0 | 1 | 2
export type FlightDetail = {
  tier: DetailTier
  /** May request this finer representation during braking, without drawing it. */
  preparing: DetailTier
  speed: number
  acceleration: number
}

type Sample = FlightDetail & { time: number }
const samples = new WeakMap<object, Sample>()
const resting: Readonly<FlightDetail> = Object.freeze({ tier: 0, preparing: 0, speed: 0, acceleration: 0 })

export function flightDetail(scene: object): Readonly<FlightDetail> {
  return samples.get(scene) ?? resting
}

function tierFor(speed: number, prior: DetailTier): DetailTier {
  if (speed >= 220 || (prior === 2 && speed > 170)) return 2
  if (speed >= 90 || (prior >= 1 && speed > 62)) return 1
  return 0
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
    s = { ...resting, time: -Infinity }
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
  // Approximately one second to warm a new model. Keep an in-flight
  // preparation through small changes in the braking slope.
  const lead = s.preparing < s.tier ? 1.4 : 1
  const forecast = speed + lead * Math.min(0, s.acceleration)
  s.preparing = tierFor(forecast, s.tier)
  return s
}
