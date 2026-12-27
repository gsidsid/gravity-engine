import type { Capital, Range } from '../../urban/chart'
import type { Road } from '../../urban/motorways/section'
import type { StationBox } from '../../simulation/sites'

export type Seat = { x: number; y: number; z: number; station: number; low: boolean }
type Schedule = Map<Road, Seat[][]>
type Chord = { road: Road; x: number; y: number; z: number; dx: number; dz: number; span: number }
const shelves = new WeakMap<Capital, Schedule>()
const cells = 96
const ceiling = 17.18
export const high = ceiling
export const low = 8.91
// A 13 m girder and its parabolic chord descend no more than 33.7 m.
// Use the underpass type near the entire upper road, including clips.
function crossing(index: Map<string, Chord[]>, road: Road, x: number, y: number, z: number) {
  const a = Math.floor(x / cells), b = Math.floor(z / cells)
  let clearance = Infinity
  for (let u = a - 1; u <= a + 1; u++) for (let v = b - 1; v <= b + 1; v++) {
    const nearby = index.get(u + ',' + v)
    if (!nearby) continue
    for (const c of nearby) {
      if (c.road === road || c.y < y - 13 || c.y > y + ceiling + 34.6) continue
      const p = x - c.x, q = z - c.z
      const t = Math.max(0, Math.min(c.span, p * c.dx + q * c.dz))
      if ((p - t * c.dx) ** 2 + (q - t * c.dz) ** 2 > 23.1 ** 2) continue
      clearance = Math.min(clearance, c.y - y - 33.7)
    }
  }
  return clearance
}

/** Keep the surveyed pole position independent of any distance-dependent
 * cut count. Index each chord by station so the renderer and flight
 * envelope choose the same support even at a sheared transverse joint. */
export function mastSchedule(city: Capital): Schedule {
  const known = shelves.get(city)
  if (known) return known
  const layout: Schedule = new Map()
  const index = new Map<string, Chord[]>()
  const paths = city.motorways ?? []
  for (const road of paths) {
    const seats: Seat[][] = Array.from({ length: road.length }, () => [])
    layout.set(road, seats)
    for (let i = 1; i < road.length; i++) {
      const [x, y, z] = road[i - 1]
      const dx = road[i][0] - x, dz = road[i][2] - z
      const span = Math.hypot(dx, dz)
      if (!(span > 0)) continue
      const c: Chord = { road, x, y, z, dx: dx / span, dz: dz / span, span }
      const n = Math.ceil(span / cells)
      let prev = ''
      for (let j = 0; j <= n; j++) {
        const key = Math.floor((x + dx * j / n) / cells) + ',' + Math.floor((z + dz * j / n) / cells)
        if (key === prev) continue
        const bin = index.get(key)
        if (bin) bin.push(c)
        else index.set(key, [c])
        prev = key
      }
    }
  }
  for (const [road, seats] of layout) {
    const station = new Float64Array(road.length)
    let start = 0
    for (let i = 1; i < road.length; i++) {
      const [x,,z] = road[i - 1]
      station[i] = station[i - 1] + Math.hypot(road[i][0] - x, road[i][2] - z)
      if (!road[i][4] && i !== road.length - 1) continue
      const a = station[start] + (start === 0 ? 47 : 16)
      const b = station[i] - (i === road.length - 1 ? 47 : 16)
      const count = Math.max(1, Math.round((b - a + 32) / 69))
      let chord = start + 1
      if (b >= a) for (let j = 0; j < count; j++) {
        const at = a + (b - a) * (j + .5) / count
        while (chord < i && station[chord] < at) chord++
        const p = road[chord - 1], q = road[chord]
        const span = station[chord] - station[chord - 1]
        if (!(span > 0)) continue
        const u = (at - station[chord - 1]) / span
        const x = p[0] + (q[0] - p[0]) * u, z = p[2] + (q[2] - p[2]) * u
        const y = road[0][1]
        const room = crossing(index, road, x, y, z)
        if (room < low + .27) continue
        seats[chord].push({ x, y, z, station: at, low: room < high + .82 })
      }
      start = i
    }
  }
  shelves.set(city, layout)
  return layout
}

/** Two tight boxes preserve the open traffic lanes under each high
 * arm. The outboard flood housings live inside the existing pylons. */
export function* mastBoxes(city: Capital, range?: Range): Generator<{ box: StationBox }> {
  for (const [road, segments] of mastSchedule(city)) {
    if (!road.length) continue
    const w = city.wards[road[0][3] - 1]
    for (const segment of segments) for (const seat of segment) {
      const { x, y, z } = seat
      if (range && Math.max(Math.abs(range.x - x), Math.abs(range.z - z)) > range.radius + 9) continue
      const top = seat.low ? low : high
      yield { box: [x, z, .54, .22, y + 1.02, top - 1.02, w[6], w[7]] }
      yield { box: [x, z, 1.98, 7.95, y + top - 2.74, 2.74, w[6], w[7]] }
    }
  }
}
