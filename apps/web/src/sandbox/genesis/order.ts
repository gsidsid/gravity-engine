/** Which trees to draw and in which order: nearest first, so that a hidden
 * crown is rejected before its shader runs, and only those near the picture. */
export type Eye = { x: number; y: number; z: number; gaze: { x: number; y: number; z: number }; /** Half angle around the gaze, radians. */ cone: number }
const steps = 256
/** `trees` holds x, y, z and height of each. Beyond `far` metres none is drawn. */
export function order(trees: Float32Array, eye: Eye, far: number) {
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
    if (d > far || x * gaze.x + y * gaze.y + z * gaze.z < open * d - wide * h - h) {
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

/** A quick list for the first picture from a new place, before `order` has
 * answered: whole stands of trees that reach into the picture, nearest first.
 * `first` is the number of a stand's first tree. Returns how many are in `out`. */
export function glance(stands: readonly { x: number; z: number; yMin: number; yMax: number; trees: ArrayLike<number> }[], first: readonly number[], eye: Eye, far: number, out: Float32Array) {
  const { gaze } = eye
  const near: { i: number; d: number }[] = []
  stands.forEach((s, i) => {
    const x = s.x - eye.x,
      y = (s.yMin + s.yMax) / 2 - eye.y,
      z = s.z - eye.z
    const d = Math.hypot(x, y, z),
      // Half the diagonal of a square of 384 m, and the height of its trees.
      reach = Math.hypot(272, (s.yMax - s.yMin) / 2 + 60)
    if (d - reach > far) return
    if (d > reach && Math.acos(Math.max(-1, Math.min(1, (x * gaze.x + y * gaze.y + z * gaze.z) / d))) > eye.cone + Math.asin(reach / d)) return
    near.push({ i, d })
  })
  near.sort((a, b) => a.d - b.d)
  let n = 0
  for (const { i } of near) for (let k = 0; k < stands[i].trees.length / 8; k++) out[n++] = first[i] + k
  return n
}
