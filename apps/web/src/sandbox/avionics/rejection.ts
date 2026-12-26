import { equipment } from './vehicle.ts'
import type { Tick } from '../simulation/schema.ts'

export type Rejection = {
  cause: 'wall' | 'gear' | 'speed' | 'tilt' | 'early' | 'ground' | 'off-site' | 'jets' | 'station' | 'arc'
  measured?: number
}

// Keep the physics verdict intact. Translate the actual final observation
// into an actionable reason instead of inferring it from the departure.
export function contactReason(t: Tick, landing: boolean, secondsLeft: number): Rejection {
  const a = t.air
  const fit = equipment(t.setup.vehicle)
  if (a?.environment?.obstruction) return { cause: 'wall' }
  if (a?.landed)
    return { cause: landing && secondsLeft <= 1.36 ? 'off-site' : 'early' }
  if (fit.gear && t.systems && t.systems.gear < 1 && landing)
    return { cause: 'gear', measured: t.systems.gear }
  if (a) {
    const speed = a.environment?.speed_m_s ?? Math.hypot(a.vertical_m_s, a.horizontal_m_s)
    if (speed > fit.contact.maxSpeedMps) return { cause: 'speed', measured: speed }
    if (a.tilt_deg !== undefined && a.tilt_deg > fit.contact.maxTiltDeg) return { cause: 'tilt', measured: a.tilt_deg }
  }
  return { cause: 'ground' }
}

export function rejectionText({cause, measured}: Rejection) {
  switch (cause) {
    case 'wall': return 'Obstruction'
    case 'gear': return 'Gear unlocked'
    case 'speed': return 'Impact · ' + measured!.toFixed(1) + ' m/s'
    case 'tilt': return 'Ground tilt · ' + measured!.toFixed(1) + '°'
    case 'early': return 'Early touchdown'
    case 'off-site': return 'Missed landing'
    case 'ground': return 'Terrain contact'
    case 'jets': return 'Jets depleted'
    case 'station': return 'Station clearance'
    case 'arc': return 'Off circle · ' + measured!.toFixed(1) + ' m'
  }
}
