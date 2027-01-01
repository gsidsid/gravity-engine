import type { Road } from '../../simulation/sites'
import type { V } from '../../vessel/geometry'
import type { Hall } from '../chart'

function approach(hall: Hall) {
  const [x, z, , , c, s, , , , curb] = hall
  return { x: x + s * curb, z: z + c * curb }
}

function margin(road: Road) {
  return Math.max(road.half, road.endHalf) + 17
}

// Only the arcade driveways need road sections in the footway worker.
// Keep every section that can reach a surveyed shoulder. Visit roads in
// plan order so overlapping decks keep the same tie-break in both builds.
export function arcadeRoads(halls: readonly Hall[], roads: readonly Road[] = []) {
  const selected: Road[] = []
  if (!halls.length) return selected
  const approaches = halls.map(approach).sort((a, b) => a.x - b.x)
  for (const road of roads) {
    const { a, b } = road, reach = margin(road)
    const west = Math.min(a[0], b[0]) - reach, east = Math.max(a[0], b[0]) + reach
    let first = 0, end = approaches.length
    while (first < end) {
      const i = (first + end) >>> 1
      if (approaches[i].x < west) first = i + 1
      else end = i
    }
    const low = Math.min(a[1], b[1]) - reach, high = Math.max(a[1], b[1]) + reach
    for (let i = first; i < approaches.length && approaches[i].x <= east; i++) {
      if (approaches[i].z < low || approaches[i].z > high) continue
      selected.push(road)
      break
    }
  }
  return selected
}

// As an offset curve follows the hillside, the shoulders on either side
// of an address can fall on different pieces of road. Clip the final
// paving to the envelope of the actual surveyed ribbons. All returned
// points are in the frame of the hall.
export function shoulder(hall: Hall, roads: readonly Road[]) {
  const [, , y, , c, s, , street, grade, curb] = hall
  const { x: cx, z: cz } = approach(hall)
  const spans: {
    x: number
    z: number
    dx: number
    dz: number
    inv: number
    half: number
    dw: number
    deck: [number, number]
  }[] = []
  for (const road of roads) {
    const { a, b, half, endHalf, deck } = road
    const reach = margin(road)
    if (
      cx < Math.min(a[0], b[0]) - reach ||
      cx > Math.max(a[0], b[0]) + reach ||
      cz < Math.min(a[1], b[1]) - reach ||
      cz > Math.max(a[1], b[1]) + reach
    )
      continue
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      size = dx * dx + dz * dz
    if (size < 1e-8 || Math.min(half, endHalf) < 1.5) continue
    spans.push({ x: a[0] - cx, z: a[1] - cz, dx, dz, inv: 1 / size, half, dw: endHalf - half, deck })
  }
  return (u: number): V => {
    let h = street - y + grade * u
    if (!spans.length) return [u, h, curb]
    const sample = (v: number) => {
      const p = c * u + s * v,
        q = c * v - s * u
      let distance = Infinity
      for (const edge of spans) {
        const x = p - edge.x,
          z = q - edge.z
        const f = Math.min(1, Math.max(0, (x * edge.dx + z * edge.dz) * edge.inv))
        const w = edge.half + edge.dw * f
        const r = (x - f * edge.dx) ** 2 + (z - f * edge.dz) ** 2 - w * w
        if (r < distance) {
          distance = r
          h = edge.deck[0] - y + (edge.deck[1] - edge.deck[0]) * f
        }
      }
      return distance <= 0
    }
    let a = -1.55,
      b = 4
    if (sample(a) || !sample(b)) return [u, street - y + grade * u, curb]
    for (let j = 0; j < 17; j++) {
      const t = (a + b) / 2
      if (sample(t)) b = t
      else a = t
    }
    sample(b)
    return [u, h, curb + b]
  }
}

export type Plot = (u: number, h: number, v: number) => V
export function local(hall: Hall, origin: V): Plot {
  const [x, z, y, , c, s] = hall
  return (u, h, v) => [x - origin[0] + u * c + v * s, y - origin[1] + h, z - origin[2] - u * s + v * c]
}

export const kerb = 37,
  lane = 5
export const cross = kerb + lane,
  threshold = 2.85

// The centre of each arriving lane turns outwards, then folds back
// round a raised garden to the level drop-off. A 9 m rise is distributed
// over the length of the road instead of the narrow depth of the parcel.
export function circulation(curb: number) {
  const at = kerb + lane / 2,
    bend = 4.9,
    start = 6.5
  const radius = Math.min(13, (curb - threshold - bend - at) / 2)
  const tangent = 53.21 - radius
  const low = at + radius * 2
  const first = curb - threshold - (low + bend)
  const bottom = start + bend
  const straight = tangent - bottom
  const a = (Math.PI * bend) / 2,
    b = radius * Math.PI
  const total = first + a + straight + b
  const rows: { u: number; v: number; x: number; z: number; f: number }[] = []
  const row = (u: number, v: number, x: number, z: number, length: number) => {
    const f = length / total
    // Ease the two tangencies while keeping a uniform climb in the middle.
    const r = 0.098
    const q = f < r ? (f * f) / (2 * r) : f > 1 - r ? 1 - r - (1 - f) ** 2 / (2 * r) : f - r * 0.5
    rows.push({ u, v, x, z, f: q / (1 - r) })
  }
  row(start, curb - threshold, 1, 0, 0)
  if (first > 0.01) row(start, low + bend, 1, 0, first)
  for (let i = 1; i <= 5; i++) {
    const angle = (i * Math.PI) / 10,
      c = Math.cos(angle),
      s = Math.sin(angle)
    row(bottom - bend * c, low + bend - bend * s, c, s, first + (i * a) / 5)
  }
  for (let i = 1; i <= 4; i++)
    row(bottom + (straight * i) / 4, low, 0, 1, first + a + (straight * i) / 4)
  for (let i = 1; i <= 12; i++) {
    const q = (i * Math.PI) / 12,
      c = Math.cos(q),
      s = Math.sin(q)
    row(tangent + radius * s, at + radius + radius * c, s, c, first + a + straight + (b * i) / 12)
  }
  return { rows, tangent, radius, low, bottom, first }
}
