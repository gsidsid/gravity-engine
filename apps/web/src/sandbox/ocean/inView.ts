import type { Vector3 } from '@babylonjs/core/Maths/math.vector'

type Survey = { east: Float64Array; south: Float64Array; vertices: Float32Array }

/** Largest possible distance from the eye's vertical to the water.
 * Use actual corner rays to retain off-axis or rolled views. The 56 km
 * sheet bends at most .03 m per metre on the smallest home planet.
 * Allow 64 m for troughs and 160 m for displaced vertices and filtering. */
export function seaReach(m: ArrayLike<number>, height: number) {
  if (!(height > 150 && height < 1800 && m[11])) return Infinity
  let slope = 0
  for (let v = -1; v <= 1; v += 2) for (let u = -1; u <= 1; u += 2) {
    const x = 1.03 * (u * m[0] + v * m[4]) + m[12]
    const y = 1.03 * (u * m[1] + v * m[5]) + m[13]
    const z = 1.03 * (u * m[2] + v * m[6]) + m[14]
    const w = 1.03 * (u * m[3] + v * m[7]) + m[15]
    if (!(y < 0 && w > 0)) return Infinity
    slope = Math.max(slope, Math.hypot(x, z) / -y)
  }
  return slope < 2 ? 160 + ((height + 64) * slope) / (1 - 0.04 * slope) : Infinity
}

/** The shader can use both the coarse seabed and the current height
 * tiles. Verify the former including the bracketing irregular cells. */
export function dryShelf({ east, south, vertices }: Survey, x: number, z: number, reach: number, floor: number) {
  const n = east.length
  if (!n || !south.length || !Number.isFinite(x + z + reach) || reach < 0 ||
      x - reach <= east[0] || x + reach >= east[n - 1] ||
      z - reach <= south[0] || z + reach >= south[south.length - 1]) return false
  let i = 0, j = 0
  while (east[i + 1] < x - reach) i++
  while (south[j + 1] < z - reach) j++
  for (; j < south.length && (j === 0 || south[j - 1] <= z + reach); j++)
    for (let k = i; k < n && (k === 0 || east[k - 1] <= x + reach); k++)
      if (!(vertices[4 * (j * n + k)] > floor)) return false
  return true
}

/** Says whether the eye may see the sea. A sheet of water under dry land costs
 * as much to draw as one in the open, so the caller hides it for a no.
 * It knows where the survey lies below sea level, in squares of about 300 m,
 * and doesn't ask whether a hill stands in the way. */
export function shoreline({ east, south, vertices }: Survey, sea: number) {
  const cell = 300, n = east.length
  const bucket = (v: number) => Math.round(v / cell) * cell
  // Survey axes are ordered. Fold adjacent columns and rows into their
  // rounded cells before testing wetness. Dense coasts no longer allocate
  // a string key and a pair of coordinates for every submerged vertex.
  const columns = new Uint32Array(n), centers = new Float64Array(n)
  let width = 0
  for (let i = 0; i < n; i++) {
    const x = bucket(east[i])
    if (!width || x !== centers[width-1]) centers[width++] = x
    columns[i] = width-1
  }
  const wet: { z: number; xs: Float64Array }[] = []
  const row = new Uint8Array(width), scratch = new Float64Array(width)
  for (let j = 0; j < south.length;) {
    const z = bucket(south[j])
    do {
      // A coarse triangle can dip below its corners in finer tiles.
      for (let i = 0, at = 4*j*n; i < n; i++, at += 4)
        if (!(vertices[at] > sea + 2)) row[columns[i]] = 1
      j++
    } while (j < south.length && bucket(south[j]) === z)
    let count = 0
    for (let i = 0; i < width; i++) if (row[i]) scratch[count++] = centers[i]
    if (count) wet.push({ z, xs: scratch.slice(0,count) })
    row.fill(0)
  }
  /** The eye in site metres, its heading, cosine to a picture corner,
   * and visibility in metres. The near band ignores both haze and angle. */
  return (eye: Vector3, look: Vector3, corner: number, reach: number) => {
    const flat = Math.hypot(look.x, look.z)
    const round = flat < .75
    const limit = Math.max(3*cell, reach)
    for (const { z, xs } of wet) {
      const dz = z-eye.z
      if (Math.abs(dz) > limit) continue
      for (let i = 0; i < xs.length; i++) {
        const dx = xs[i]-eye.x
        if (Math.abs(dx) > limit) continue
        const d = Math.hypot(dx,dz)
        if (d < 3*cell) return true
        if (d > reach) continue
        if (round || (dx*look.x+dz*look.z)/(d*flat) > corner-(1.5*cell)/d) return true
      }
    }
    return false
  }
}
