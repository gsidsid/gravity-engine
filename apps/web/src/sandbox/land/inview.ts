// Clumps of the undergrowth stand by the hundred thousand around the camera,
// and most of them lie behind it or too far off to have any height. They grow
// square by square, a few in each frame, and only squares in view are drawn.

/** Numbers of one record, see `scatter.ts`. */
const stride = 8
/** The drawn ground may lie this far from the heights in the records, and a
 * clump rises above its foot. */
const slack = 12
/** A clump may stand and lean this far outside its square. */
const over = 5
/** The eye may move and turn this much before the squares are chosen again. */
const moved = 4
const turned = 0.1
/** Squares are grown this far before they are needed, and kept twice as far. */
const lead = 32
/** While squares arrive, the list is made again after this many milliseconds. */
const pause = 150

type Square = {
  column: number
  row: number
  x: number
  y: number
  z: number
  radius: number
  records: Float32Array
}
type Way = { x: number; y: number; z: number }

/** `grow`: the records of a square, by its column and row. `side`: metres
 * along a square. `reach`: metres from the eye where a clump has no height. */
export function inView(
  grow: (column: number, row: number) => ArrayLike<number>,
  side: number,
  reach: number,
) {
  const squares = new Map<string, Square>()
  // The ring only translates as the eye moves. Sort its lattice once, in
  // the same row-major order for equal distances, nearest at the end.
  const far = reach + lead + side, n = Math.ceil(far / side)
  const ring: { i: number; j: number; d: number }[] = []
  for (let j = -n; j <= n; j++)
    for (let i = -n; i <= n; i++) {
      const d = Math.hypot(i, j) * side
      if (d <= far) ring.push({ i, j, d })
    }
  ring.sort((a, b) => b.d - a.d)
  let wanted: [column: number, row: number][] = [],
    here = '',
    fresh = false,
    made = -Infinity
  // The last list, and the room it lies in.
  let drawn: Float32Array[] = [],
    room = new Float32Array(0)
  const seen = { x: Infinity, y: 0, z: 0, gaze: { x: 0, y: 0, z: 0 }, cone: 0 }
  function plan(x: number, z: number) {
    const i0 = Math.floor(x / side),
      j0 = Math.floor(z / side)
    if (here === i0 + ' ' + j0) return
    here = i0 + ' ' + j0
    for (const [key, s] of squares)
      if (Math.hypot(s.column - i0, s.row - j0) * side > far + lead) squares.delete(key)
    wanted = []
    for (const point of ring) {
      const i = i0 + point.i, j = j0 + point.j
      if (!squares.has(i + ' ' + j)) wanted.push([i, j])
    }
  }
  function add(column: number, row: number) {
    const records = Float32Array.from(grow(column, row))
    let low = records.length ? Infinity : 0,
      high = -low
    for (let k = 1; k < records.length; k += stride) {
      low = Math.min(low, records[k])
      high = Math.max(high, records[k])
    }
    const radius = Math.hypot(side * Math.SQRT1_2 + over, (high - low) / 2 + slack)
    const square = {
      column,
      row,
      x: (column + 0.5) * side,
      y: (low + high) / 2,
      z: (row + 0.5) * side,
      radius,
      records,
    }
    squares.set(column + ' ' + row, square)
    if (records.length) fresh = true
  }
  return {
    /** Squares that are still to grow. */
    get waiting() {
      return wanted.length
    },
    /** Grow what is missing around the eye, for `spare` milliseconds. */
    advance(x: number, z: number, spare: number) {
      plan(x, z)
      const end = performance.now() + spare
      while (wanted.length && performance.now() < end) add(...wanted.pop()!)
    },
    /** Start over with the next list, after nothing was drawn. */
    forget() {
      seen.x = Infinity
      drawn = []
    },
    /** The records in view, or nothing if the last list still serves. They are
     * overwritten by the next list. `cone`:
     * half the angle between opposite corners of the picture. */
    show(x: number, y: number, z: number, gaze: Way, cone: number) {
      const turn = Math.acos(
        Math.min(1, gaze.x * seen.gaze.x + gaze.y * seen.gaze.y + gaze.z * seen.gaze.z),
      )
      const near =
        Math.hypot(x - seen.x, y - seen.y, z - seen.z) < moved &&
        turn + Math.max(0, cone - seen.cone) < turned
      const now = performance.now()
      if (near && !(fresh && (!wanted.length || now - made > pause))) return
      Object.assign(seen, { x, y, z, gaze: { x: gaze.x, y: gaze.y, z: gaze.z }, cone })
      fresh = false
      made = now
      const shown: Float32Array[] = []
      let size = 0
      for (const s of squares.values()) {
        if (!s.records.length) continue
        const a = s.x - x,
          b = s.y - y,
          c = s.z - z,
          far = Math.hypot(a, b, c),
          radius = s.radius + moved
        if (far - radius > reach) continue
        if (far > radius) {
          const cos = (a * gaze.x + b * gaze.y + c * gaze.z) / far
          if (Math.acos(Math.max(-1, Math.min(1, cos))) > cone + turned + Math.asin(radius / far))
            continue
        }
        shown.push(s.records)
        size += s.records.length
      }
      if (size && shown.length === drawn.length && shown.every((s, i) => s === drawn[i])) return
      drawn = shown
      if (room.length < size) room = new Float32Array(Math.ceil(size * 1.3))
      let end = 0
      for (const records of shown) {
        room.set(records, end)
        end += records.length
      }
      return room.subarray(0, size)
    },
  }
}
