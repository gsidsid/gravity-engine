import { forms } from '../view/forms.ts'

/** Which trees to draw and in which order: nearest first, so that a hidden
 * crown is rejected before its shader runs, and only those near the picture. */
export type Eye = {
  x: number; y: number; z: number
  gaze: { x: number; y: number; z: number }
  /** Half angle around the gaze, radians. */
  cone: number
  /** Smallest effective pixel angle while this list may be used. */
  pixel?: number
  /** Inward unit normals of the four edges of a perspective view. */
  edges?: Float64Array
  /** Motion allowed around the centre of an ordered view. */
  travel?: number
  /** Only card coverage gets the extra frame, never the age of a growth request. */
  branchTravel?: number
  swing?: number
}
const steps = 256
/** Metres a view can move while using an earlier order. */
export const ahead = 24
/** Maximum change in an edge normal between pictures sharing a list. */
export const turn = 0.11
/** Sort halfway into a continuing flight. The list is still valid at the
 * requesting pose and is checked against the actual lens at every draw.
 * A late reply, an abrupt turn or an unprojected view still uses glance. */
export function passage(eye: Eye, last?: Eye): Eye {
  if (!last?.edges || !eye.edges || !inFrame(last, eye)) return eye
  const x = eye.x - last.x, y = eye.y - last.y, z = eye.z - last.z
  const step = Math.sqrt(x * x + y * y + z * z)
  // A jump says nothing about the following frame. Never widen a list
  // indefinitely or turn a rebase into a long-range prediction.
  if (step > 176) return eye
  const straight = inFrame(last, eye, 0.018)
  // With a reply one frame late the next draw can be 1.5 steps away
  // from this centre. Give the sorter that much room on a steady course.
  // Otherwise an ordinary crossing keeps resubmitting whole stands.
  const second = straight ? Math.min(136, 1.5 * step + 4) : 0
  const branchTravel = Math.max(ahead, step * 0.65 + 12)
  return {
    ...eye,
    x: eye.x + x / 2, y: eye.y + y / 2, z: eye.z + z / 2,
    travel: Math.max(branchTravel, second), branchTravel,
    swing: straight ? 0.045 : turn,
  }
}
/** Actual clip edges. Roll, off-centre projections and lens changes
 * matter here. A degenerate projection falls back to the wider cone. */
export function frameEdges(m: ArrayLike<number>, out = new Float64Array(12)) {
  for (let i = 0; i < 4; i++) {
    const axis = i >> 1, sign = i & 1 ? -1 : 1
    const x = m[3] + sign * m[axis], y = m[7] + sign * m[axis + 4], z = m[11] + sign * m[axis + 8]
    const length = Math.hypot(x, y, z)
    if (!(length > 0) || !Number.isFinite(length)) return undefined
    out[i * 3] = x / length
    out[i * 3 + 1] = y / length
    out[i * 3 + 2] = z / length
  }
  return out
}
export function inFrame(first: Pick<Eye, 'edges'>, next: Pick<Eye, 'edges'>, allowance = turn) {
  const a = first.edges, b = next.edges
  if (!a || !b) return a === b
  for (let i = 0; i < 12; i += 3)
    if ((a[i] - b[i]) ** 2 + (a[i + 1] - b[i + 1]) ** 2 + (a[i + 2] - b[i + 2]) ** 2 > allowance ** 2) return false
  return true
}
export function misses(edges: Float64Array, x: number, y: number, z: number, pad: number) {
  return edges[0] * x + edges[1] * y + edges[2] * z < -pad ||
    edges[3] * x + edges[4] * y + edges[5] * z < -pad ||
    edges[6] * x + edges[7] * y + edges[8] * z < -pad ||
    edges[9] * x + edges[10] * y + edges[11] * z < -pad
}
// Share the existing byte per plant. Zero always draws, small codes give
// shrub widths in eighths of a metre, the last 64 hold reed distances.
const firstReed = 192

/** Upper bound on plantSpan in kinds.ts. Unusually large shrubs stay. */
export function shrubSpan(height: number, spread: number) {
  // The shader rounds species dimensions to four decimal places.
  const code = Math.ceil(8 * height * Math.max(1, 2 * spread + 0.0002))
  return code > 0 && code < firstReed ? code : 0
}

/** Layer zero in foliage.ts clips every vertex at tag * 16 m. Round
 * up to the next 64 m so that the entire fade stays in the list. */
export function reedSpan(tag: number) {
  return tag > 0 && tag <= 255 ? firstReed + ((tag - 1) >> 2) : 0
}
function cardRanges(pixel: number, travel = ahead) {
  const metres = 1 / (8 * forms.shrub.forms[1].until * pixel)
  const ranges = new Float64Array(256)
  ranges[0] = Infinity
  // No shrub gives up its close shape before 47 m. Keep a metre for
  // rounding plus the whole allowance for motion between replies.
  for (let i = 1; i < firstReed; i++) ranges[i] = (Math.max(47, i * metres) + travel + 1) ** 2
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
