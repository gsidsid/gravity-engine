/** Which trees to draw and in which order: nearest first, so that a hidden
 * crown is rejected before its shader runs, and only those near the picture. */
export type Eye = { x: number; y: number; z: number; gaze: { x: number; y: number; z: number }; /** Half angle around the gaze, radians. */ cone: number; /** Metres of snow. */ snow?: number }
const steps = 256
/** Far off the ground itself is painted with crowns (forest.ts), and full from
 * 1150 m. None leaves before that, or the bare paint would show. From there on
 * they go one by one, the low ones first: tree `i` is gone at this many metres.
 * Far off about as many stay for each part of the picture at any distance.
 * The ground carries only real woods, so a tree that
 * stands `alone` (0 to 1) stays for longer or for good. Snow buries the painted
 * crowns with the ground, so from `buried` metres of it on every tree stays. */
export const leaving = { metres: 230, from: 1300, fade: 0.8, buried: 0.02 } as const
export const leaves = (i: number, height: number, alone = 0) =>
  Math.sqrt(leaving.from ** 2 + (leaving.metres ** 2 * height) / (((Math.imul(i, 0x9e3779b1) >>> 8) + 1) / 16777216)) / (1 - alone)
/** How little of the ground at each tree is painted as wood, in eighths up to 7.
 * `wood` has the share of wood at every corner of the survey. Shrubs
 * are too low to be missed. The list of `order` holds the eighths behind the point. */
export type Cover = { axis: ArrayLike<number>; south: ArrayLike<number>; wood: ArrayLike<number> }
export function lone(trees: Float32Array, { axis, south, wood }: Cover) {
  const below = (line: ArrayLike<number>, v: number) => {
    let a = 0,
      b = line.length - 1
    while (b - a > 1) {
      const m = (a + b) >> 1
      if (line[m] <= v) a = m
      else b = m
    }
    return { a, u: Math.max(0, Math.min(1, (v - line[a]) / (line[a + 1] - line[a]))) }
  }
  return Uint8Array.from({ length: trees.length >> 2 }, (_, i) => {
    if (trees[i * 4 + 3] < 3) return 0
    const x = below(axis, trees[i * 4]),
      z = below(south, trees[i * 4 + 2])
    let here = 0
    for (let k = 0; k < 4; k++) {
      const p = x.a + (k & 1),
        q = z.a + (k >> 1)
      here += (k & 1 ? x.u : 1 - x.u) * (k >> 1 ? z.u : 1 - z.u) * wood[q * axis.length + p]
    }
    return Math.max(0, Math.min(7, Math.round(8 * (1 - 2.5 * (here - 0.55)))))
  })
}
/** `trees` holds x, y, z and height of each. Beyond `far` metres none is drawn,
 * and `ahead` is how far the eye may move before the next list. */
export function order(trees: Float32Array, eye: Eye, far: number, alone?: Uint8Array, ahead = 20) {
  const n = trees.length >> 2,
    slot = new Uint16Array(n),
    size = new Uint32Array(steps + 1)
  const open = eye.cone < 3 ? Math.cos(eye.cone) : -2,
    wide = Math.sin(Math.min(1.5, eye.cone))
  const { gaze } = eye
  const drift = Math.min(1, (eye.snow ?? 0) / leaving.buried)
  for (let i = 0; i < n; i++) {
    const h = trees[i * 4 + 3],
      x = trees[i * 4] - eye.x,
      y = trees[i * 4 + 1] + 0.5 * h - eye.y,
      z = trees[i * 4 + 2] - eye.z
    const d = Math.sqrt(x * x + y * y + z * z)
    // A tree reaches less than its height in any direction.
    if (d > far || d > leaves(i, h, Math.max(drift, (alone?.[i] ?? 0) / 8)) + 0.5 * h + ahead || x * gaze.x + y * gaze.y + z * gaze.z < open * d - wide * h - h) {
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
  for (let i = 0; i < n; i++) if (slot[i]) out[size[slot[i]]++] = i + (alone?.[i] ?? 0) / 8
  return out
}
