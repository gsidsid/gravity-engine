/** Which trees to draw and in which order: nearest first, so that a hidden
 * crown is rejected before its shader runs, and only those near the picture. */
export type Eye = {
  x: number; y: number; z: number
  gaze: { x: number; y: number; z: number }
  /** Half angle around the gaze, radians. */
  cone: number
  /** Smallest effective pixel angle while this list may be used. */
  pixel?: number
  /** Upper bound on individual branches in the preparation band. */
  branchLimit?: number
  /** Inward unit normals of the four edges of a perspective view. */
  edges?: Float64Array
  /** Motion allowed around the centre of an ordered view. */
  travel?: number
  /** Only card coverage gets the extra frame, never the age of a growth request. */
  branchTravel?: number
  swing?: number
}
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
// shrub widths in eighths of a metre, then closed crowns and 64 reed ranges.
export const firstReed = 192
export const closedCrown = firstReed - 1

/** Upper bound on plantSpan in kinds.ts. Unusually large shrubs stay. */
export function shrubSpan(height: number, spread: number) {
  // The shader rounds species dimensions to four decimal places.
  const code = Math.ceil(8 * height * Math.max(1, 2 * spread + 0.0002))
  return code > 0 && code < closedCrown ? code : 0
}

/** Layer zero in foliage.ts clips every vertex at tag * 16 m. Round
 * up to the next 64 m so that the entire fade stays in the list. */
export function reedSpan(tag: number) {
  return tag > 0 && tag <= 255 ? firstReed + ((tag - 1) >> 2) : 0
}

// The final 40 m are a guard around the card's 3860 m fade. Individual
// roots can also move vertically as the rendered terrain is resolved.
export const crownFar = 3900
export const pageSize = 256
export type Bank = { x: number; z: number; yMin: number; yMax: number; start: number; end: number }

/** The camera supplies stand order only. Visibility inside every stand stays
 * on the GPU, including during turns, cuts and zooms. Each contiguous page
 * names a start and exclusive end in the permanent pair of record texels. */
export function canopyPages(stands: readonly Bank[], eye: Eye, out: Uint32Array) {
  const near: { i: number; d: number }[] = []
  for (let i = 0; i < stands.length; i++) {
    const s = stands[i]
    const x = s.x - eye.x, y = (s.yMin + s.yMax) * .5 - eye.y, z = s.z - eye.z
    const d = Math.hypot(x, y, z)
    const radius = Math.hypot(272, (s.yMax - s.yMin) * .5 + 60) + ahead
    if (d - radius > crownFar) continue
    if (eye.edges && misses(eye.edges, x, y, z, radius + turn * (d + radius) + 2.5 * (s.yMax - s.yMin) + 48)) continue
    near.push({ i, d })
  }
  near.sort((a, b) => a.d - b.d)
  let words = 0, candidates = 0
  for (const { i } of near) {
    const { start, end } = stands[i]
    candidates += end - start
    for (let first = start; first < end; first += pageSize) {
      out[words++] = first
      out[words++] = Math.min(first + pageSize, end)
    }
  }
  return { pages: words / 2, candidates }
}
