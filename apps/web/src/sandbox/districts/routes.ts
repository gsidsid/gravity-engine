import { smooth, type LandData } from '../land/field.ts'
import type { Road } from '../simulation/sites'

// One set of lines feeds the clearance query and both resolutions of the
// ground shader. The simulation plans them and cuts them into the ground, so
// paint, trucks and contact agree. See apps/worker/src/planet/roads.rs.
export const bins = 256
const metres = 80
const halfSpan = bins * metres * 0.5

type Network = ReturnType<typeof build>
const none: readonly Road[] = []
const roads = new WeakMap<readonly Road[], Network>()
function bin(v: number) {
  return Math.floor((v + halfSpan) / metres)
}
function build(sections: readonly Road[]) {
  const cells = new Map<number, Road[]>()
  let entries = 0
  for (const line of sections) {
    const { a, b } = line
    const left = Math.max(0, bin(Math.min(a[0], b[0]) - 46)),
      right = Math.min(bins - 1, bin(Math.max(a[0], b[0]) + 46))
    const top = Math.max(0, bin(Math.min(a[1], b[1]) - 46)),
      bottom = Math.min(bins - 1, bin(Math.max(a[1], b[1]) + 46))
    for (let j = top; j <= bottom; j++)
      for (let i = left; i <= right; i++) {
        const key = i + j * bins
        let bucket = cells.get(key)
        if (!bucket) cells.set(key, (bucket = []))
        bucket.push(line)
        entries++
      }
  }
  function clearance(x: number, z: number) {
    const i = bin(x),
      j = bin(z)
    if (i < 0 || j < 0 || i >= bins || j >= bins) return Infinity
    const lines = cells.get(i + j * bins)
    if (!lines) return Infinity
    let near = Infinity
    for (const { a, b, half, endHalf } of lines) {
      const dx = b[0] - a[0],
        dz = b[1] - a[1]
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)))
      const u = x - a[0] - t * dx,
        v = z - a[1] - t * dz
      near = Math.min(near, Math.sqrt(u * u + v * v) - (half + t * (endHalf - half)) - 4.2)
    }
    return near
  }
  /** Height of the road at a place on it. Where roads meet, the closest one
   * decides, as it does in the contact ground. */
  function deck(x: number, z: number) {
    const lines = cells.get(bin(x) + bin(z) * bins)
    if (!lines) return
    let close = Infinity,
      sum = 0,
      total = 0
    const near: [away: number, deck: number][] = []
    for (const { a, b, half, endHalf, deck } of lines) {
      const dx = b[0] - a[0],
        dz = b[1] - a[1]
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)))
      const away = Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz)
      if (away > half + t * (endHalf - half)) continue
      near.push([away, deck[0] + t * (deck[1] - deck[0])])
      close = Math.min(close, away)
    }
    for (const [away, height] of near) {
      const weight = 1 - smooth((away - close) / (2 + Math.max(0, close - 6)))
      sum += weight * height
      total += weight
    }
    return total ? sum / total : undefined
  }
  function packing() {
    // Sparse variable length lookup per 80 m cell. Endpoint data stays in
    // metres so new contact patches can resolve sub-pixel lane paint.
    const rows = bins + Math.ceil((2 * entries) / bins)
    const pixels = new Float32Array(bins * rows * 4)
    let at = bins * bins
    for (const [key, lines] of cells) {
      pixels[key * 4] = at
      pixels[key * 4 + 1] = lines.length
      for (const { a, b, half, offset, endHalf } of lines) {
        pixels.set([a[0], a[1], b[0], b[1], half, offset, endHalf, 0], at * 4)
        at += 2
      }
    }
    return { pixels, rows }
  }
  return { clearance, deck, packing, sections }
}

export function routes(data: LandData) {
  const lines = data.roads ?? none
  let map = roads.get(lines)
  if (!map) {
    map = build(lines)
    roads.set(lines, map)
  }
  return map
}
