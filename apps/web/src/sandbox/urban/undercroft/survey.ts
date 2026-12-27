import type { Capital, Ward } from '../chart'
import type { Road } from '../../simulation/sites'
import type { PortTheme } from '../../berths/reserve'
import rail from '../rail.json' with { type: 'json' }

type Seat = [x: number, z: number, u: number, v: number]
export type Wing = [x: number, z: number, c: number, s: number, width: number, program: number]
const lip = 2.82,
  shoulder = 2.37,
  projection = 21
const corner = lip + shoulder + projection
type Strip = [x: number, z: number, u: number, v: number, c: number, s: number, limit: number]

// The old street grade is independent of the building roof survey.
// Reserve the higher endpoint of each road section plus the same 23m
// overhead allowance as the occupied vaults. Rails have no local grade
// in the footprint chart, so preserve their entire surveyed corridor.
// Roads are immutable while a city is mounted. The lobby and transfer
// head surveys share one index, released with the planet's road chart.
type Clearance = (wing: Wing, level: number) => boolean
const byRoad = new WeakMap<readonly Road[], Partial<Record<PortTheme, Clearance>>>()

export function corridors(roads: readonly Road[], theme: PortTheme): Clearance {
  let charts = byRoad.get(roads)
  if (!charts) byRoad.set(roads, (charts = {}))
  return (charts[theme] ??= indexCorridors(roads, theme))
}

function indexCorridors(roads: readonly Road[], theme: PortTheme) {
  const cells = new Map<number, Strip[]>()
  const bin = (x: number) => Math.floor(x / 256)
  const key = (i: number, j: number) => i * 65536 + j
  function add(x: number, z: number, u: number, v: number, c: number, s: number, top: number) {
    // A 160.5m lobby at its worst heading fits a radius of 81m.
    const a = u * Math.abs(c) + v * Math.abs(s) + 81,
      b = u * Math.abs(s) + v * Math.abs(c) + 81
    const strip: Strip = [x, z, u, v, c, s, top + 23 + 32 + 18.9]
    for (let i = bin(x - a); i <= bin(x + a); i++)
      for (let j = bin(z - b); j <= bin(z + b); j++) {
        const at = key(i, j)
        const row = cells.get(at)
        if (row) row.push(strip)
        else cells.set(at, [strip])
      }
  }
  for (const { a, b, deck, half, endHalf } of roads) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      d = Math.hypot(dx, dz)
    if (d > 0)
      add(
        a[0] + dx * 0.5,
        a[1] + dz * 0.5,
        d * 0.5 + 2,
        Math.max(half, endHalf) + 3,
        dx / d,
        -dz / d,
        Math.max(deck[0], deck[1]),
      )
  }
  // Only the theme reaches this optional infill pass. Keep hanging
  // lobbies clear of either planet's line, including its terminal ends.
  const home = `globe/${theme}` as const
  for (const line of [...rail[theme], ...rail[home]]) {
    for (const [x, z] of line.path) add(x, z, 32, 32, 1, 0, Infinity)
    for (const [x, z] of line.stops) add(x, z, 160, 160, 1, 0, Infinity)
  }
  return function clear([x, z, c, s, length]: Wing, level: number) {
    const w = length * 0.5,
      d = projection * 0.5,
      e = x - d * s,
      r = z - d * c
    const row = cells.get(key(bin(e), bin(r)))
    if (!row) return true
    for (const [a, b, u, v, j, k, limit] of row) {
      if (level > limit) continue
      const dx = e - a,
        dz = r - b,
        p = Math.abs(c * j + s * k),
        q = Math.abs(c * k - s * j)
      if (
        Math.abs(dx * c - dz * s) <= w + p * u + q * v &&
        Math.abs(dx * s + dz * c) <= d + p * v + q * u &&
        Math.abs(dx * j - dz * k) <= u + p * w + q * d &&
        Math.abs(dx * k + dz * j) <= v + p * d + q * w
      )
        return false
    }
    return true
  }
}

// Horizontal leases are exact in the host ward's own coordinates. Do
// not infer free space from a visual LOD. The same gaps stay in the
// rail when a more detailed plinth or undercroft comes into range.
export function reservations(city: Capital) {
  const seats = new Map<number, Seat[]>()
  const cores = new Map<number, [number, number]>()
  for (const [id, , turn] of city.plinths ?? []) cores.set(id, turn % 2 ? [23, 31] : [31, 23])
  for (const [id, , , turn] of city.vaults ?? []) cores.set(id, turn % 2 ? [29, 42] : [42, 29])
  for (const [id, [i, x, z]] of (city.bearings ?? []).entries()) {
    const [u, v] = cores.get(id) ?? [11, 11]
    const row = seats.get(i) ?? []
    row.push([x, z, u, v])
    seats.set(i, row)
  }
  return seats
}

export function survey(w: Ward, seats: Seat[]) {
  const [x, z, u, v, , depth, c, s, , , use] = w
  const program = use === 12 ? 1 : use - 4
  const wings: Wing[] = []
  // The planner keeps 74m above older roofs, and at least 42m plus
  // a quarter of the terrain range above the high side. At depth 151m
  // this leaves over 55m of even the highest sampled hillside free.
  if (depth < 151) return wings
  for (let j = 0; j < 4; j++) {
    const a = [1, 0, -1, 0][j],
      b = [0, 1, 0, -1][j]
    const half = j % 2 ? v : u,
      d = (j % 2 ? u : v) - lip
    const left = corner - half,
      right = half - corner
    const cuts: [number, number][] = []
    for (const [e, r, w, h] of seats) {
      const centre = a * e - b * r,
        outward = b * e + a * r
      const span = (j % 2 ? h : w) + shoulder
      if (outward + (j % 2 ? w : h) + shoulder > d - projection)
        cuts.push([centre - span, centre + span])
    }
    cuts.sort((p, q) => p[0] - q[0])
    // Two adjacent wings can share a loading side. Keep the full
    // shadow gap for the hangers and leave daylight at the corners.
    const axis = c * a - s * b,
      normal = s * a + c * b
    function fill(start: number, stop: number) {
      const width = stop - start
      if (width < 66) return
      const n = Math.max(1, Math.round(width / 107))
      const gap = 5.91
      const run = (width - gap * (n - 1)) / n
      for (let k = 0; k < n; k++) {
        const delta = start + (run + gap) * k + 0.5 * run
        const role = k === 0 ? program : program === 3 ? 2 : program === 1 ? 0 : 1
        wings.push([
          x + delta * axis + d * normal,
          z - delta * normal + d * axis,
          axis,
          normal,
          run,
          role,
        ])
      }
    }
    let cursor = left
    for (const [l, r] of cuts) {
      fill(cursor, Math.min(right, l))
      cursor = Math.max(cursor, r)
    }
    fill(cursor, right)
  }
  return wings
}

export function suspended(city: Capital, theme: PortTheme, roads?: readonly Road[]) {
  const seats = reservations(city)
  const infill = new Map<number, Wing[]>()
  if (!seats.size) return infill
  const clear = roads ? corridors(roads, theme) : undefined
  for (const [i, leases] of seats) {
    const w = city.wards[i]
    // An empty lease still marks a suspended street, even when its
    // entire soffit must remain clear under the older survey format.
    infill.set(i, clear ? survey(w, leases).filter((row) => clear(row, w[4])) : [])
  }
  return infill
}
