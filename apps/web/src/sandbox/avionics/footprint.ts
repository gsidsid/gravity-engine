import { add, mag, scale, sub } from '../simulation/frames.ts'
import { lowFlight } from '../simulation/lowFlight.ts'
import type { Triple } from '../simulation/schema.ts'

// A small instrument seen obliquely and its expanded view can share a
// chart without drawing tiny subpixel lines in the seated projection.
export type PlateProfile = {
  logicalHeight: number
  maxPixelRatio: number
  leadSeconds: number
  rangeSeconds: number
  maxLead: number
}

export const defaultPlate: Readonly<PlateProfile> = {
  logicalHeight: 360,
  maxPixelRatio: 1.2,
  leadSeconds: 2.8,
  rangeSeconds: 6,
  maxLead: .45,
}

export function plateScale(height: number, expansion: number, profile = defaultPlate) {
  return 1 + Math.max(0, height / profile.logicalHeight - 1) * (1 - expansion)
}

// Predictor results arrive on a different clock from the flight samples.
// Aim the miniature chart from live ground velocity and clearance. A short
// or late forecast can change the plotted path without slewing the terrain.
export function flightFootprint(
  ship: Triple,
  floor: number,
  velocity: Triple,
  port: boolean,
  profile = defaultPlate,
) {
  const base = lowFlight(ship, floor, velocity, [], port)
  const speed = Math.hypot(velocity[0], velocity[2])
  const span = Math.max(base.span, speed * profile.rangeSeconds)
  const lead = Math.min(profile.leadSeconds, span * profile.maxLead / Math.max(1, speed))
  const center: Triple = [ship[0] + lead * velocity[0], floor, ship[2] + lead * velocity[2]]
  return { ...base, center, span }
}

export function fitTrack(points: Triple[], minimum: number, margin: number) {
  const bounds = (axis: number) => points.map(p => p[axis])
  const lo = [0, 1, 2].map(i => Math.min(...bounds(i))) as Triple
  const hi = [0, 1, 2].map(i => Math.max(...bounds(i))) as Triple
  const center = scale(add(lo, hi), .5)
  const span = Math.max(minimum, ...points.map(p => mag(sub(p, center)) * margin))
  return { center, span }
}
