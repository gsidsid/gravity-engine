import type { Vector3 } from '@babylonjs/core/Maths/math.vector'

type Survey = { east: Float64Array; south: Float64Array; vertices: Float32Array }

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
