import type { GroundBounds } from '../land/bounds.ts'

/** The rectangle is in chart coordinates and includes the interpolation
 * apron. A missing or shallow sample anywhere in it keeps the tile. */
export type Offshore = (
  west: number, north: number, east: number, south: number, ceiling: number, surveyed: number,
) => boolean

export type HighCoast = {
  x: number
  z: number
  surface: number
  near: number
  ceiling: number
  surveyed: number
}
type Eye = { x: number; y: number; z: number }

/** A view from above the coast. At this height a dry island between the
 * camera and the tile is quite normal. Only the short interval in which a
 * ray can actually meet the sea needs deep soundings. */
export function belowCoast(
  bounds: GroundBounds, eye: Eye, coast: HighCoast, bottom: number, offshore: Offshore,
) {
  const { x, z, surface, near, ceiling, surveyed } = coast
  const { minimumWorld: a, maximumWorld: b } = bounds.boundingBox
  const up = eye.y - surface
  if (!(bottom >= 10 && b.y < surface - 10 && up > 1200 && up < 12500)) return false

  const farX = Math.max(Math.abs(a.x), Math.abs(b.x))
  const farZ = Math.max(Math.abs(a.z), Math.abs(b.z))
  // The sheet reaches 56 km. Neighbouring vertices of a triangle lie
  // within .063 * (r + 8) of one another. With radius >= 1,000 km the
  // chord lies below the paraboloid by less than 3 m out to 48 km
  // (sum of the three products of barycentric weights <= 1/3).
  if (!(farX * farX + farZ * farZ < 48000 ** 2)) return false
  const dx = Math.max(a.x - eye.x, eye.x - b.x, 0)
  const dz = Math.max(a.z - eye.z, eye.z - b.z, 0)
  const sx = Math.max(eye.x - a.x, b.x - eye.x)
  const sz = Math.max(eye.z - a.z, b.z - eye.z)
  const floor = surface - bottom - 42 - (farX * farX + farZ * farZ) / 2e6
  const far = Math.hypot(sx, sz, eye.y - floor)
  const close = Math.hypot(dx, dz, eye.y - b.y)

  // Deep SHORE vertices move directly away along each ray by the factor
  // 1 + 6e-6 * (range - 1500). This leaves their screen coordinates alone.
  // For each vertex, range bounds positive eye depth from above. Hence
  // the reciprocal-depth gain is at least this much, including inside
  // the triangle. Require eight D32F steps for rounding and rasterization.
  const offset = 6e-6
  const reserve = near * offset * (1 - 1500 / close) / (1 + far * offset)
  if (!(reserve > 8 * 2 ** -24)) return false

  // At fraction t back from a ground point to the eye, height over the
  // curved sea is at least -bottom - 42 + t*(up - fall(horizontal)).
  // The bend of a 512 m ground cell costs <.1 m. Include the 40 m
  // aperture and round up. Allow 32 m for every crest including FFT.
  // Require the whole intersection past 1.2 km, beyond chop and FFT.
  // A 3.2 m swell and 3 m chord still cover the full 10 m bed.
  const travel = (bottom + 42 + 32) / (up - (sx * sx + sz * sz) / 2e6)
  if (!(travel > 0 && travel < 1)) return false
  const west = a.x - Math.max(0, a.x - eye.x) * travel - 2
  const east = b.x + Math.max(0, eye.x - b.x) * travel + 2
  const north = a.z - Math.max(0, a.z - eye.z) * travel - 2
  const south = b.z + Math.max(0, eye.z - b.z) * travel + 2
  if (Math.max(west, -east, north, -south) < 1200) return false
  return offshore(west + x, north + z, east + x, south + z, ceiling, surveyed)
}
