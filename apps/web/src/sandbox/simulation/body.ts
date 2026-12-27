import rings from '../../../../../worlds/rings.json' with { type: 'json' }
import { ports } from './home.ts'
import type { Place } from './worlds.ts'

/** Size, gravity and day of a planet. The numbers of the globe repeat those of
 * globe.rs, and scripts/planet-checks.mjs compares the two. */
export type Body = Readonly<{ radius_m: number; mu: number; spin_rad_s: number }>
/** Every older world, and so every older save, stays on a planet like the Earth. */
export const older: Body = { radius_m: 6_371_000, mu: 3.986004418e14, spin_rad_s: 7.292115e-5 }
const globeRadius = 1_000_000
export const globe: Body & Readonly<{ tilt_deg: number; year_s: number; eccentricity: number; near_phase: number }> = {
  radius_m: globeRadius,
  mu: 9.81 * globeRadius * globeRadius,
  spin_rad_s: (2 * Math.PI) / 28_800,
  tilt_deg: 23.44,
  year_s: 4_500_000,
  eccentricity: 0.0167,
  near_phase: 0.53,
}
/** The planet in the middle of a flight through rings. It has no ground to turn. */
export const ringed: Body = { radius_m: rings.radius_m, mu: rings.mu_m3_s2, spin_rad_s: 0 }
type Of = { globe?: true; mission?: string }
export const bodyOf = (world?: Of): Body =>
  world?.globe ? globe : world?.mission === 'rings' ? ringed : older

/** The planet of the flight that this thread works on now, in metres and seconds.
 * A thread has one flight at a time. These follow it by themselves, because an
 * import is always the present value. Never copy one into a constant of a module. */
export let RADIUS = older.radius_m
export let mu = older.mu
export let spin = older.spin_rad_s
/** Where the spaceports of this planet stand. Each has a chart of its own, and the
 * land around it is laid out from there. The older worlds have one site, at 0, 0. */
export let anchors: readonly (Place | undefined)[] = [undefined]
const olderSite = [undefined]
const portPlaces = ports.map((p) => p.place)
/** Work on the planet of this flight or world from now on. Every thread calls it
 * before the first use of what it was sent. */
export function goTo(world?: Of) {
  const body = bodyOf(world)
  RADIUS = body.radius_m
  mu = body.mu
  spin = body.spin_rad_s
  anchors = body === globe ? portPlaces : olderSite
}
