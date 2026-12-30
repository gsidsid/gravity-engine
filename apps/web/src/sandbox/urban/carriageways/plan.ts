import type { Capital, Ward } from '../chart'
import { deckHeight } from '../viaducts/gussets'

// A gate is a point on the end face of a ward. The side is the direction
// of local X, which can be the opposite of the adjacent ward's frame.
type Gate = { ward: number; side: number }
type Span = { x: number; y: number; z: number; dx: number; dz: number; run: number; grade: number }
export type Block = Gate & { west: number; east: number }
export type Corridor = {
  blocks: Block[]
  seed: number
  trunk: boolean
  length: number
  center: [number, number, number]
  radius: number
}
export type Halt = { at: number; side: number }
export type Waypoint = {
  x: number
  y: number
  z: number
  dx: number
  dz: number
  // Wheel path and posted speed are in metres and seconds.
  limit: number
  // Distance left on the flat road surface before the nearest knuckle.
  // Omitted on a grade, a bridge, or a reversing pocket.
  flatRun?: number
  halt?: 'crossing' | 'shelter'
  through?: Waypoint
}
// 5 cm sill resolution. The high word must accommodate both signs on
// either side of a 131 km catchment, including its outermost decks.
const spot = (x: number, z: number) => Math.round(x * 20) * 8_000_000 + Math.round(z * 20)
const end = (i: number, side: number) => 2 * i + Number(side > 0)
const level = (mask: number, side: number) => (side === 1 ? mask & 3 : (mask >> 2) & 3)
const deck = (w: Ward) => w[10] >= 4 && w[10] <= 7
export const lane = 2.35
const turnPocket = 12.6

/** Only match the two marked mouths of a surveyed road. Lower podiums,
 * perpendicular promenades and transfer tubes do not carry road vehicles. */
export function* corridors({ wards, walks }: Capital, masks: readonly number[]) {
  const mouths = new Map<number, Gate>()
  const links = new Map<number, Gate>()
  const served = new Uint8Array(wards.length)
  for (const [i, w] of wards.entries()) {
    if ((i & 1023) === 1023) yield
    if (!deck(w)) continue
    const [x, z, u, , , , c, s] = w
    for (const side of [-1, 1])
      if (level(masks[i], side) === 2) mouths.set(spot(x + side * u * c, z - side * u * s), { ward: i, side })
  }
  for (const [i, [x, y, z, a, b, d, , mode]] of walks.entries()) {
    if ((i & 1023) === 1023) yield
    if (mode !== 0) continue
    const h = mouths.get(spot(x, z)),
      t = mouths.get(spot(a, d))
    if (!h || !t || h.ward === t.ward) continue
    const run = Math.hypot(a - x, d - z)
    if (run < 7.5 || Math.abs(b - y) > 0.141 * run) continue
    // At a very oblique joint the patch of pavement shared by bridge
    // and sill can be narrower than a truck. Never make a blind turn.
    const fits = ({ ward, side }: Gate, direction: number, height: number) => {
      const w = wards[ward]
      const cosine = (direction * side * ((a - x) * w[6] - (d - z) * w[7])) / run
      return (
        Math.abs(height - w[4]) < 0.01 &&
        cosine > 0.863 &&
        Math.sqrt(Math.max(0, 1 - cosine * cosine)) * Math.abs(b - y) < 0.044 * run
      )
    }
    if (!fits(h, 1, y) || !fits(t, -1, b)) continue
    links.set(end(h.ward, h.side), t)
    links.set(end(t.ward, t.side), h)
  }
  const rows: Corridor[] = []
  for (let i = 0; i < wards.length; i++) {
    if ((i & 511) === 511) yield
    if (served[i] || !deck(wards[i])) continue
    const left = level(masks[i], -1),
      right = level(masks[i], 1)
    if (left === 2 && right === 2) continue
    let side = left === 2 ? -1 : 1,
      ward = i
    let west = Infinity,
      east = -Infinity,
      north = Infinity,
      south = -Infinity,
      low = Infinity,
      high = -Infinity
    let lastX = 0,
      lastZ = 0,
      length = 0,
      trunk = false
    const blocks: Block[] = []
    while (!served[ward]) {
      served[ward] = 1
      const w = wards[ward],
        [x, z, u, , y, , c, s] = w
      const a = level(masks[ward], -side),
        b = level(masks[ward], side)
      const insetA = a === 2 ? 0 : a === 1 ? 26 : turnPocket
      const insetB = b === 2 ? 0 : b === 1 ? 26 : turnPocket
      blocks.push({ ward, side, west: insetA, east: insetB })
      west = Math.min(west, x - Math.abs(c) * u)
      east = Math.max(east, x + Math.abs(c) * u)
      north = Math.min(north, z - Math.abs(s) * u)
      south = Math.max(south, z + Math.abs(s) * u)
      low = Math.min(low, y)
      high = Math.max(high, y)
      trunk ||= !!(w[11] & 2)
      if (ward !== i) length += Math.hypot(x - side * u * c - lastX, z + side * u * s - lastZ)
      length += 2 * u - insetA - insetB
      lastX = x + side * u * c
      lastZ = z - side * u * s
      const next = links.get(end(ward, side))
      if (!next) break
      ward = next.ward
      side = -next.side
    }
    // Do not turn around in front of an open, unserved highway.
    if (!blocks[0].west || !blocks.at(-1)!.east) continue
    const center: [number, number, number] = [(west + east) / 2, (low + high) / 2, (north + south) / 2]
    rows.push({
      blocks,
      seed: Math.floor(wards[i][11] / 4) >>> 0,
      trunk,
      length,
      center,
      radius: Math.hypot(east - west, high - low, south - north) * 0.5 + 8,
    })
  }
  return rows
}

function spans(wards: Ward[], blocks: Block[], back: boolean) {
  const result: Span[] = []
  const order = back ? [...blocks].reverse() : blocks
  for (const block of order) {
    const [x, z, u, , y, , c, s] = wards[block.ward]
    const side = back ? -block.side : block.side
    const dx = side * c,
      dz = -side * s
    const start = u - (back ? block.east : block.west)
    const a = x - dx * start,
      b = z - dz * start
    const prev = result.at(-1)
    if (prev) {
      const p = prev.x + prev.dx * prev.run,
        q = prev.z + prev.dz * prev.run
      const run = Math.hypot(a - p, b - q)
      result.push({
        x: p,
        z: q,
        y: prev.y,
        dx: (a - p) / run,
        dz: (b - q) / run,
        run,
        grade: (y - prev.y) / run,
      })
    }
    result.push({ x: a, z: b, y, dx, dz, run: 2 * u - block.east - block.west, grade: 0 })
  }
  return { result, order }
}

// Trim the axial station lines to a tangent arc. The signed lane offset
// makes the two arcs concentric, so opposite traffic cannot cut across it.
function corner(a: Span, b: Span) {
  const turn = Math.atan2(a.dx * b.dz - a.dz * b.dx, a.dx * b.dx + a.dz * b.dz)
  const trim = Math.min(6.5, 0.39 * a.run, 0.39 * b.run)
  return { turn, trim }
}

export function carriageway(wards: Ward[], line: Corridor, stops: Map<number, Halt[]>, back: boolean) {
  const { order, result: spansAlong } = spans(wards, line.blocks, back)
  const points: Waypoint[] = []
  for (const [i, p] of spansAlong.entries()) {
    const bridge = i % 2 === 1
    const before = i ? corner(spansAlong[i - 1], p).trim : 0
    const next = spansAlong[i + 1]
    const deck = i % 2 ? i : i + 1
    const ramp = spansAlong[deck]
    const surface = ramp?.grade ? deckHeight(spansAlong[deck - 1], ramp, spansAlong[deck + 1]) : undefined
    const out = next ? corner(p, next) : undefined
    const finish = p.run - (out?.trim ?? 0)
    const block = order[i >> 1]
    const home = wards[block.ward]
    const speed = bridge ? 14.2 : home[11] & 2 ? 12.8 : 8.75
    const mid = home[2] - (back ? block.east : block.west)
    const side = back ? -block.side : block.side
    let bay: number | undefined
    const marks = new Map<number, Waypoint['halt']>()
    if (!bridge) {
      marks.set(mid - 16.12, 'crossing')
      const stop = stops.get(block.ward)?.find((s) => s.side === side)
      if (stop) {
        const d = mid + side * stop.at
        if (d > before + 21 && d < finish - 21 && Math.abs(d - mid) > 33) {
          bay = d
          marks.set(d, 'shelter')
        }
      }
    }
    marks.set(finish, undefined)
    let start = before
    for (const [end, halt] of [...marks].sort((a, b) => a[0] - b[0])) {
      const n = Math.ceil((end - start) / 4.8)
      for (let j = i || start ? 1 : 0; j <= n; j++) {
        const d = start + ((end - start) * j) / n
        const flatRun = bridge ? 0 : Math.max(0, Math.min(d - before, finish - d))
        const offset = bay === undefined ? 99 : d - bay
        const angle = Math.min(1, Math.max(0, (Math.abs(offset) - 4) / 16)) * Math.PI
        const k = lane + 0.784 * (1 + Math.cos(angle))
        const slope = ((-0.784 * Math.sign(offset) * Math.PI) / 16) * Math.sin(angle)
        const c = 1 / Math.hypot(1, slope)
        const x = p.x + d * p.dx - k * p.dz,
          z = p.z + d * p.dz + k * p.dx
        // Keep the same reservation boundaries in both paths. Through
        // traffic holds its lane while a vehicle on duty pulls in.
        const through: Waypoint | undefined =
          Math.abs(offset) < 22
            ? {
                x: p.x + d * p.dx - lane * p.dz,
                z: p.z + d * p.dz + lane * p.dx,
                y: p.y,
                dx: p.dx,
                dz: p.dz,
                limit: speed,
                flatRun,
                halt: j === n && halt === 'crossing' ? halt : undefined,
              }
            : undefined
        points.push({
          x,
          z,
          y: bridge && surface ? surface(x, z) : p.y,
          dx: (p.dx - slope * p.dz) * c,
          dz: (p.dz + slope * p.dx) * c,
          limit: through ? 5.31 : speed,
          flatRun,
          halt: j === n ? halt : undefined,
          through,
        })
      }
      start = end
    }
    if (out) {
      const { turn, trim } = out
      const n = Math.ceil((2 * trim) / 0.85)
      const radius = Math.abs(turn) > 0.00001 ? trim / Math.tan(turn * 0.5) - lane : 0
      const a = points.at(-1)!
      const speed = Math.min(
        Math.sqrt(1.63 * (Math.abs(radius) || 200)),
        6.8 / Math.sqrt(1 + Math.abs(p.grade - next.grade) * 28),
      )
      a.limit = Math.min(a.limit, speed)
      if (a.through) a.through.limit = Math.min(a.through.limit, speed)
      for (let j = 1; j <= n; j++) {
        const d = j / n
        const u = d * turn,
          s = Math.sin(u),
          c = Math.cos(u)
        const along = radius ? radius * s : 2 * trim * d
        const shift = radius * (1 - c)
        const dx = c * p.dx - s * p.dz,
          dz = c * p.dz + s * p.dx
        const x = a.x + along * p.dx - shift * p.dz,
          z = a.z + along * p.dz + shift * p.dx
        points.push({ x, z, y: surface ? surface(x, z) : next.y, dx, dz, limit: speed })
      }
    }
  }
  return points
}
