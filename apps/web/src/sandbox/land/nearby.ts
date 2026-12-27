import { cell, quads, spacing, surveyReach } from './tile.ts'

// A 64-cell grid covering 384 pixels warrants its next set of samples.
// The cap bounds the number of simultaneous families even with a zoom
// lens. The two levels hand over at the same projected cell width.
export function nearby(grain: number) {
  const size = cell * quads
  const four = Math.min(size, cell / (6 * grain))
  const two = four / 2
  return { four, two }
}

/** A close tile includes one sample outside its mesh to derive the normal.
 * The 8 m wilderness chart extends beyond the physical landing lattice.
 * Keep a complete coarse family at the limit of that lattice. */
export function supported(level: number, x: number, z: number, port: boolean) {
  const size = spacing(level) * quads
  const far = Math.max(-x, x + 1, -z, z + 1) * size
  return far <= surveyReach(port) - (port ? spacing(level - 1) : 0)
}
