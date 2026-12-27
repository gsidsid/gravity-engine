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
    const x = 1.03 * (u * m[0] + v * m[4]) - m[8] + m[12]
    const y = 1.03 * (u * m[1] + v * m[5]) - m[9] + m[13]
    const z = 1.03 * (u * m[2] + v * m[6]) - m[10] + m[14]
    const w = 1.03 * (u * m[3] + v * m[7]) - m[11] + m[15]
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
  const cell = 300,
    n = east.length
  const found = new Map<string, [number, number]>()
  for (let j = 0; j < south.length; j++)
    for (let i = 0; i < n; i++) {
      // A coarse triangle may dip a little below its corners in finer tiles.
      if (vertices[4 * (j * n + i)] > sea + 2) continue
      const [a, b] = [Math.round(east[i] / cell), Math.round(south[j] / cell)]
      found.set(`${a}:${b}`, [a * cell, b * cell])
    }
  const wet = [...found.values()]
  /** The eye in metres from the site, the way it looks, the cosine of the
   * angle from there to the corners of the picture, and how far it sees. */
  return (eye: Vector3, look: Vector3, corner: number, reach: number) => {
    const flat = Math.hypot(look.x, look.z)
    // Looking up or down shows ground on every side.
    const round = flat < 0.75
    return wet.some(([x, z]) => {
      const [dx, dz] = [x - eye.x, z - eye.z],
        d = Math.hypot(dx, dz)
      if (d < 3 * cell) return true
      if (d > reach) return false
      const slack = (1.5 * cell) / d
      return round || (dx * look.x + dz * look.z) / (d * flat) > corner - slack
    })
  }
}
