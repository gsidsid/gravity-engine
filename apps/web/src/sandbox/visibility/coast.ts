type TileExtent = {
  boundingBox: {
    minimumWorld: { x: number; z: number }
    maximumWorld: { x: number; y: number; z: number }
  }
}

/** The identity is valid for one camera measurement and one ceiling.
 * A successful bottom() also returns that tile's upper bound. */
export type Sounding = { readonly ceiling: number; peak: number }

/** The rectangle is in chart coordinates and includes the interpolation
 * apron. A missing or shallow sample anywhere in it keeps the tile. */
export type Offshore = (
  west: number, north: number, east: number, south: number, ceiling: number, surveyed: number, pass?: Sounding,
) => boolean

export type HighCoast = {
  x: number
  z: number
  surface: number
  near: number
  ceiling: number
  surveyed: number
  /** Lower flights can meet FFT waves. Keep the contact grid and every
   * laterally displaced vertex outside the tested crossing. */
  band?: Sounding & { from: number; trough: number }
}
type Eye = { x: number; y: number; z: number }

/** A view from above the coast. At this height a dry island between the
 * camera and the tile is quite normal. Only the short interval in which a
 * ray can actually meet the sea needs deep soundings. */
export function belowCoast(
  bounds: TileExtent, eye: Eye, coast: HighCoast, bottom: number, offshore: Offshore,
) {
  const { x, z, surface, near, ceiling, surveyed, band } = coast
  const { minimumWorld: a, maximumWorld: b } = bounds.boundingBox
  const up = eye.y - surface
  // bottom() measured the whole live grid below -10, even when a stitch
  // inherited a mountain's much higher bound from an adjacent mesh.
  if (!(bottom >= 10 && up < 12500 && (band ? up > 48 : b.y < surface - 10 && up > 1200))) return false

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
  const depth = band ? 9.9 + (ceiling - band.peak) : surface - b.y
  const close = Math.hypot(dx, dz, band ? up + depth : eye.y - b.y)

  // Deep SHORE vertices move directly away along each ray by the factor
  // 1 + 6e-6 * (range - 1500). This leaves their screen coordinates alone.
  // For each vertex, range bounds positive eye depth from above. Hence
  // the reciprocal-depth gain is at least this much, including inside
  // the triangle. Require eight D32F steps for rounding and rasterization.
  const offset = 6e-6
  let reserve = near * offset * Math.max(0, 1 - 1500 / close) / (1 + far * offset)
  if (band) {
    // Before the push a ray at fraction t from bed to eye is at most
    // t*(up+3) - (1-t)*depth above curved water (eye radius <2400 m).
    // To reach even a trough it gains at least this much reciprocal
    // depth, near/far * t/(1-t). Include the datum tolerance.
    reserve += near / far * (depth - band.trough) / (up + 3 + band.trough)
  }
  if (!(reserve > 8 * 2 ** -24)) return false

  // At fraction t back from a ground point to the eye, height over the
  // curved sea is at least -bottom - 42 + t*(up - fall(horizontal)).
  // The bend of a 512 m ground cell costs <.1 m. Include the 40 m
  // aperture and round up. Allow 32 m for every crest including FFT.
  const bend = (sx * sx + sz * sz) / 2e6
  const bed = bottom + 42
  let travel = (bed + 32) / (up - bend)
  if (band) {
    // At low altitude the bed can be much deeper than the eye is high.
    // Retain the exact (1-t) factor in the lower bound and solve
    // t*up - (1-t)*(bed + t*bend) = 32 for its positive root.
    const b = up + bed - bend
    travel = 2 * (bed + 32) / (b + Math.sqrt(b * b + 4 * bend * (bed + 32)))
  }
  if (!(travel > 0 && travel < 1)) return false
  const west = a.x - Math.max(0, a.x - eye.x) * travel - 2
  const east = b.x + Math.max(0, eye.x - b.x) * travel + 2
  const north = a.z - Math.max(0, a.z - eye.z) * travel - 2
  const south = b.z + Math.max(0, eye.z - b.z) * travel + 2
  if (!(Math.max(west, -east, north, -south) >= (band?.from ?? 1200))) return false
  return offshore(west + x, north + z, east + x, south + z, ceiling, surveyed, band)
}
