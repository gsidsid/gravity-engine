import type { Shell } from '../vessel/geometry'

/** What each vertex of a building must know about the wall it stands in.
 * span: half the width (a ring's radius if negative, 0 for a floor or roof),
 * then the wall's foot and head. at: place along the wall, or a ring's centre.
 * scale turns the drawing units of centres and radii into the mesh's own. */
export function wallsOf(shell: Shell, scale: number) {
  // Span and centre share a WebGPU binding. Write their final layout here
  // to avoid another 20 bytes per vertex and a conversion as districts load.
  const walls = new Float32Array((shell.pos.length / 3) * 5)
  const height = (i: number) => shell.pos[i * 3 + 1]
  for (const [first, size] of shell.flats) {
    const nx = shell.norm[first * 3],
      nz = shell.norm[first * 3 + 2],
      flat = Math.hypot(nx, nz)
    let low = Infinity,
      high = -Infinity
    const box = [Infinity, -Infinity, Infinity, -Infinity]
    for (let i = first; i < first + size; i++) {
      const x = shell.pos[i * 3],
        z = shell.pos[i * 3 + 2]
      const u = flat > 0.3 ? (x * nz - z * nx) / flat : x,
        v = flat > 0.3 ? 0 : z
      walls[i * 5 + 3] = u
      low = Math.min(low, height(i))
      high = Math.max(high, height(i))
      box[0] = Math.min(box[0], u)
      box[1] = Math.max(box[1], u)
      box[2] = Math.min(box[2], v)
      box[3] = Math.max(box[3], v)
    }
    for (let i = first; i < first + size; i++) {
      walls[i * 5 + 1] = low
      walls[i * 5 + 2] = high
      if (flat > 0.3) {
        walls[i * 5] = (box[1] - box[0]) / 2
        walls[i * 5 + 3] -= (box[0] + box[1]) / 2
      } else walls[i * 5 + 3] = Math.min(box[1] - box[0], box[3] - box[2])
    }
  }
  for (const { first, end, at: centre, radius } of shell.rounds) {
    let low = Infinity,
      high = -Infinity
    for (let i = first; i < end; i++) {
      low = Math.min(low, height(i))
      high = Math.max(high, height(i))
    }
    for (let i = first; i < end; i++) {
      walls[i * 5] = -radius * scale
      walls[i * 5 + 1] = low
      walls[i * 5 + 2] = high
      walls[i * 5 + 3] = centre[0] * scale
      walls[i * 5 + 4] = centre[2] * scale
    }
  }
  return walls
}
