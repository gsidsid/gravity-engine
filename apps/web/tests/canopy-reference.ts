// Delayed CPU views remain a cross-check for coverage across cuts and zooms.
// Flight dispatches its own current-lens GPU selection before each draw.
import { forms } from '../src/sandbox/view/forms.ts'
import { ahead, closedCrown, firstReed, misses, turn, type Eye } from '../src/sandbox/genesis/order.ts'
export * from '../src/sandbox/genesis/order.ts'
const steps = 256
function cardRanges(pixel: number, travel = ahead) {
  const metres = 1 / (8 * forms.shrub.forms[1].until * pixel)
  const ranges = new Float64Array(256)
  ranges[0] = Infinity
  // No shrub gives up its close shape before 47 m. Keep a metre for
  // rounding plus the whole allowance for motion between replies.
  for (let i = 1; i < closedCrown; i++) ranges[i] = (Math.max(47, i * metres) + travel + 1) ** 2
  // The coarse glance has only stand bounds. Retain every closed
  // crown there and use its height for per-plant selection below.
  ranges[closedCrown] = Infinity
  for (let i = firstReed; i < ranges.length; i++) ranges[i] = (64 * (i - firstReed + 1) + travel + 1) ** 2
  return ranges
}
// Records from a stand are already adjacent and broadly in survey order.
// Bound runs once on the worker. A turn can then skip most of the chart
// without changing record IDs, stable order or the local visibility test.
const batch = 128
export function groups(trees: Float32Array) {
  const n = trees.length >> 2
  const bounds = new Float64Array(Math.ceil(n / batch) * 5)
  for (let start = 0, at = 0; start < n; start += batch, at += 5) {
    const end = Math.min(n, start + batch)
    let left = Infinity, bottom = Infinity, back = Infinity
    let right = -Infinity, top = -Infinity, front = -Infinity, tallest = 0
    for (let i = start; i < end; i++) {
      const h = trees[i * 4 + 3], x = trees[i * 4], y = trees[i * 4 + 1] + 0.5 * h, z = trees[i * 4 + 2]
      left = Math.min(left, x)
      right = Math.max(right, x)
      bottom = Math.min(bottom, y)
      top = Math.max(top, y)
      back = Math.min(back, z)
      front = Math.max(front, z)
      tallest = Math.max(tallest, h)
    }
    bounds[at] = (left + right) / 2
    bounds[at + 1] = (bottom + top) / 2
    bounds[at + 2] = (back + front) / 2
    bounds[at + 3] = Math.hypot(right - left, top - bottom, front - back) / 2
    bounds[at + 4] = tallest
  }
  return bounds
}
/** `trees` holds x, y, z and height of each. Beyond `far` metres none is drawn. */
export function order(trees: Float32Array, eye: Eye, far: number, spans?: Uint8Array, bounds?: Float64Array) {
  const n = trees.length >> 2,
    slot = new Uint8Array(n),
    size = new Uint32Array(steps + 1)
  const open = eye.cone < 3 ? Math.cos(eye.cone) : -2,
    wide = Math.sin(Math.min(1.5, eye.cone))
  const { gaze, edges, travel = ahead, swing = turn } = eye
  const ranges = spans && eye.pixel ? cardRanges(eye.pixel, travel) : undefined
  const endOfView = far + travel - ahead
  for (let start = 0, at = 0; start < n; start += batch, at += 5) {
    if (bounds) {
      const x = bounds[at] - eye.x, y = bounds[at + 1] - eye.y, z = bounds[at + 2] - eye.z
      const d = Math.sqrt(x * x + y * y + z * z), r = bounds[at + 3], h = bounds[at + 4]
      if (d > endOfView + r || (!edges && x * gaze.x + y * gaze.y + z * gaze.z < open * d - 2 * r - wide * h - h)) continue
      if (edges && misses(edges, x, y, z, r + swing * (d + r) + travel + 2.5 * h + 48)) continue
    }
    const end = Math.min(n, start + batch)
    for (let i = start; i < end; i++) {
      const h = trees[i * 4 + 3],
        x = trees[i * 4] - eye.x,
        y = trees[i * 4 + 1] + 0.5 * h - eye.y,
        z = trees[i * 4 + 2] - eye.z
      // The shader may snap the foot to different terrain. Only horizontal
      // distance is a safe lower bound on the distance it will measure.
      if (ranges && x * x + z * z > ranges[spans![i]]) continue
      if (ranges && spans![i] === closedCrown &&
          x*x + z*z > (Math.max(1350, Math.min(3860, h * 1.01 / (3.5 * eye.pixel!))) + travel + 1) ** 2) continue
      const d = Math.sqrt(x * x + y * y + z * z)
      if (d > endOfView || (!edges && x * gaze.x + y * gaze.y + z * gaze.z < open * d - wide * h - h)) continue
      // The dot product with an edge normal can change by at most
      // swing*d plus translation. Leave room for a broad swaying crown
      // and three survey cells of height correction at its foot.
      if (edges && misses(edges, x, y, z, swing * d + travel + 2.5 * h + 48)) continue
      // Finer steps close by, where a tree hides more.
      const s = 1 + Math.min(steps - 2, Math.floor((steps - 2) * Math.sqrt(d / far)))
      slot[i] = s
      size[s + 1]++
    }
  }
  for (let s = 1; s <= steps; s++) size[s] += size[s - 1]
  const out = new Float32Array(size[steps])
  for (let i = 0; i < n; i++) if (slot[i]) out[size[slot[i]]++] = i
  return out
}

/** A quick list for the first picture from a new place, before `order` has
 * answered: whole stands of trees that reach into the picture, nearest first.
 * `first` is the number of a stand's first tree. Returns how many are in `out`. */
export function glance(stands: readonly { x: number; z: number; yMin: number; yMax: number; trees: ArrayLike<number> }[], first: readonly number[], eye: Eye, far: number, out: Float32Array, spans?: Uint8Array) {
  const { gaze } = eye
  const near: { i: number; d: number }[] = []
  stands.forEach((s, i) => {
    const x = s.x - eye.x,
      y = (s.yMin + s.yMax) / 2 - eye.y,
      z = s.z - eye.z
    const d = Math.hypot(x, y, z),
      // Half the diagonal of a square of 384 m, and the height of its trees.
      reach = Math.hypot(272, (s.yMax - s.yMin) / 2 + 60) + ahead
    if (d - reach > far) return
    if (!eye.edges && d > reach && Math.acos(Math.max(-1, Math.min(1, (x * gaze.x + y * gaze.y + z * gaze.z) / d))) > eye.cone + Math.asin(reach / d)) return
    if (eye.edges && misses(eye.edges, x, y, z, reach + turn * (d + reach) + 2.5 * (s.yMax - s.yMin) + 48)) return
    near.push({ i, d })
  })
  near.sort((a, b) => a.d - b.d)
  let n = 0
  const ranges = spans && eye.pixel ? cardRanges(eye.pixel, eye.travel) : undefined
  for (const { i } of near) {
    const s = stands[i], end = first[i] + s.trees.length / 8
    // A cut must be cheap. One bound on the nearest edge per stand.
    const d2 = Math.max(0, Math.abs(s.x - eye.x) - 192) ** 2 + Math.max(0, Math.abs(s.z - eye.z) - 192) ** 2
    if (!ranges || !spans || d2 <= ranges[1]) {
      for (let id = first[i]; id < end; id++) out[n++] = id
    } else {
      // Advance only on a visible entry. The next ID overwrites rejects.
      for (let id = first[i]; id < end; id++) {
        out[n] = id
        n += Number(d2 <= ranges[spans[id]])
      }
    }
  }
  return n
}
