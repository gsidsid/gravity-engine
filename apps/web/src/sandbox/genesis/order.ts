/** Which trees to draw and in which order: nearest first, so that a hidden
 * crown is rejected before its shader runs, and only those near the picture. */
export type Eye = { x: number; y: number; z: number; gaze: { x: number; y: number; z: number }; /** Half angle around the gaze, radians. */ cone: number }
const steps = 256
/** Far off the ground itself is painted with crowns (forest.ts), and full from
 * 1150 m. Until then and beyond, trees leave one by one, the low ones first:
 * tree `i` is gone at this many metres. About as many stay for each part of the
 * picture at any distance. */
export const leaving = { metres: 230, fade: 0.8 } as const
export const leaves = (i: number, height: number) =>
  leaving.metres * Math.sqrt(height / (((Math.imul(i, 0x9e3779b1) >>> 8) + 1) / 16777216))
/** `trees` holds x, y, z and height of each. Beyond `far` metres none is drawn,
 * and `ahead` is how far the eye may move before the next list. */
export function order(trees: Float32Array, eye: Eye, far: number, ahead = 20) {
  const n = trees.length >> 2,
    slot = new Uint16Array(n),
    size = new Uint32Array(steps + 1)
  const open = eye.cone < 3 ? Math.cos(eye.cone) : -2,
    wide = Math.sin(Math.min(1.5, eye.cone))
  const { gaze } = eye
  for (let i = 0; i < n; i++) {
    const h = trees[i * 4 + 3],
      x = trees[i * 4] - eye.x,
      y = trees[i * 4 + 1] + 0.5 * h - eye.y,
      z = trees[i * 4 + 2] - eye.z
    const d = Math.sqrt(x * x + y * y + z * z)
    // A tree reaches less than its height in any direction.
    if (d > far || d > leaves(i, h) + 0.5 * h + ahead || x * gaze.x + y * gaze.y + z * gaze.z < open * d - wide * h - h) {
      slot[i] = 0
      continue
    }
    // Finer steps close by, where a tree hides more.
    const s = 1 + Math.min(steps - 2, Math.floor((steps - 2) * Math.sqrt(d / far)))
    slot[i] = s
    size[s + 1]++
  }
  for (let s = 1; s <= steps; s++) size[s] += size[s - 1]
  const out = new Float32Array(size[steps])
  for (let i = 0; i < n; i++) if (slot[i]) out[size[slot[i]]++] = i
  return out
}
