// Clumps of the undergrowth stand by the hundred thousand around the camera,
// and most of them lie behind it or too far off to have any height. They are
// sorted once into squares, and only the squares in view are drawn.

/** Numbers of one record, see `scatter.ts`. */
const stride = 8
/** Side of a square in metres. */
export const side = 24
/** The drawn ground may lie this far from the heights in the records, and a
 * clump rises above its foot. */
const slack = 12

/** The eye may move and turn this much before the squares are chosen again. */
const moved = 4
const turned = 0.1

type Square = { x: number; y: number; z: number; radius: number; from: number; to: number }
type Way = { x: number; y: number; z: number }

/** `reach`: metres from the eye where a clump has no height left. */
export function inView(records: ArrayLike<number>, reach: number) {
  const bins = new Map<string, number[]>()
  for (let k = 0; k < records.length; k += stride) {
    const key = Math.floor(records[k] / side) + ' ' + Math.floor(records[k + 2] / side)
    const bin = bins.get(key)
    if (bin) bin.push(k)
    else bins.set(key, [k])
  }
  const sorted = new Float32Array(records.length),
    squares: Square[] = []
  let at = 0
  for (const bin of bins.values()) {
    const from = at,
      x = (Math.floor(records[bin[0]] / side) + 0.5) * side,
      z = (Math.floor(records[bin[0] + 2] / side) + 0.5) * side
    let low = Infinity,
      high = -Infinity
    for (const k of bin) {
      low = Math.min(low, records[k + 1])
      high = Math.max(high, records[k + 1])
      for (let c = 0; c < stride; c++) sorted[at++] = records[k + c]
    }
    const radius = Math.hypot(side * Math.SQRT1_2, (high - low) / 2 + slack)
    squares.push({ x, y: (low + high) / 2, z, radius, from, to: at })
  }
  let last: string | undefined
  const seen = { x: Infinity, y: 0, z: 0, gaze: { x: 0, y: 0, z: 0 }, cone: 0 }
  /** The records in view, or nothing if they are the same as before. `cone`:
   * half the angle between opposite corners of the picture. */
  return (x: number, y: number, z: number, gaze: Way, cone: number) => {
    const turn = Math.acos(
      Math.min(1, gaze.x * seen.gaze.x + gaze.y * seen.gaze.y + gaze.z * seen.gaze.z),
    )
    if (
      Math.hypot(x - seen.x, y - seen.y, z - seen.z) < moved &&
      turn + Math.max(0, cone - seen.cone) < turned
    )
      return
    Object.assign(seen, { x, y, z, gaze: { x: gaze.x, y: gaze.y, z: gaze.z }, cone })
    const shown: Square[] = []
    let key = '',
      size = 0
    squares.forEach((s, i) => {
      const a = s.x - x,
        b = s.y - y,
        c = s.z - z,
        far = Math.hypot(a, b, c)
      if (far - s.radius - moved > reach) return
      const radius = s.radius + moved
      if (far > radius) {
        const off = Math.acos(Math.max(-1, Math.min(1, (a * gaze.x + b * gaze.y + c * gaze.z) / far)))
        if (off > cone + turned + Math.asin(radius / far)) return
      }
      shown.push(s)
      key += i + ' '
      size += s.to - s.from
    })
    if (key === last) return
    last = key
    const out = new Float32Array(size)
    let end = 0
    for (const s of shown) {
      out.set(sorted.subarray(s.from, s.to), end)
      end += s.to - s.from
    }
    return out
  }
}
