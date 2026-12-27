import type { District, Envelope } from '../simulation/sites.ts'
import { courts } from './guides.ts'

type Point = [x: number, z: number]
// The road surface shares the vehicle survey, but a frontage is a destination
// for pedestrians or a loading apron, never a new line-haul traffic route.
type Walk = { a: Point; b: Point; half: number; endHalf: number; offset: number; service: number }
const { street, path, loading, porch, converter } = courts
export type Arrival = {
  block: Envelope
  kind: 'porch' | 'loading' | 'converter'
  court: Point
  sill: Point
  half: number
}

// A line between the snapshots must not shave the corner of a structure.
// Axis clipping also handles the steeper diagonals on the arterial routes.
function cuts(a: Point, b: Point, block: Envelope, r: number) {
  let lo = 0,
    hi = 1
  for (let k = 0; k < 2; k++) {
    const diff = b[k] - a[k],
      d = block[k] - a[k],
      span = block[2 + k] + r
    if (Math.abs(diff) < 0.00001) {
      if (Math.abs(d) > span) return false
    } else {
      const u = (d - span) / diff,
        v = (d + span) / diff
      lo = Math.max(lo, Math.min(u, v))
      hi = Math.min(hi, Math.max(u, v))
      if (lo > hi) return false
    }
  }
  return true
}

// A coarse local index keeps the regional search independent of the total
// building count. The truck formation itself is 16m wide.
function landing(d: District): Envelope[] {
  return d.pad && d.hub ? [[...d.hub, d.pad, d.pad, 1]] : []
}
// The public lane stops outside the landing safety circle. Lead a
// marked footway from this stop to its edge, clear of every building.
export function standApproach(d: District) {
  if (!d.hub || !d.pad || !d.stop) return
  const dx = d.stop[0] - d.hub[0],
    dz = d.stop[1] - d.hub[1]
  const length = Math.hypot(dx, dz)
  if (length < d.pad + 3 || length > d.pad + 72) return
  const ratio = d.pad / length
  const edge: Point = [d.hub[0] + dx * ratio, d.hub[1] + dz * ratio]
  if (d.blocks.some((block) => cuts(edge, d.stop!, block, 2.81))) return
  return d.stop
}
export function receiving(d: District): Point {
  return d.stop ?? d.hub ?? [d.x, d.z]
}
export function occupied(districts?: readonly District[]) {
  const cells = new Map<number, Envelope[]>()
  const bin = (v: number) => Math.floor(v / 192)
  for (const d of districts ?? []) {
    if (!d.openGround || d.outpost) continue
    for (const b of [...d.blocks, ...landing(d)]) {
      const [x, z, u, v] = b
      if (!(u > 0 && u <= 1024 && v > 0 && v <= 1024)) continue
      for (let j = bin(z - v - 16); j <= bin(z + v + 16); j++)
        for (let i = bin(x - u - 16); i <= bin(x + u + 16); i++) {
          const key = i + 256 * j,
            blocks = cells.get(key)
          if (blocks) blocks.push(b)
          else cells.set(key, [b])
        }
    }
  }
  return (x: number, z: number) => {
    const blocks = cells.get(bin(x) + 256 * bin(z))
    if (!blocks) return false
    for (const b of blocks)
      if (Math.abs(x - b[0]) < b[2] + 10 && Math.abs(z - b[1]) < b[3] + 10) return true
    return false
  }
}

function projection(q: Point, line: Walk): Point {
  const { a, b } = line,
    dx = b[0] - a[0],
    dz = b[1] - a[1]
  const u = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / (dx * dx + dz * dz)))
  return [a[0] + dx * u, a[1] + dz * u]
}

// An otherwise hidden service entrance can be reached around the ends
// of a wing. Only unresolved approaches pay for this small visibility
// graph. Reserve full truck width first, then a pedestrian connection.
function detour(
  d: District,
  hub: Point,
  paths: Walk[],
  occupied: Envelope[],
  ends: Point[],
  half: number,
) {
  const inside = ([x, z]: Point) =>
    Math.abs(x - d.x) + half <= d.halfX && Math.abs(z - d.z) + half <= d.halfZ
  const clear = (a: Point, b: Point) => !occupied.some((lot) => cuts(a, b, lot, half))
  const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1])
  const nodes = [...ends]
  for (const [x, z, u, v] of occupied)
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        const corner: Point = [x + s * (u + half + 0.44), z + t * (v + half + 0.44)]
        if (inside(corner) && clear(corner, corner)) nodes.push(corner)
      }
  const open = new Uint8Array(nodes.length).fill(1)
  const cost = new Float64Array(nodes.length).fill(Infinity)
  const branch: Point[][] = nodes.map(() => [])
  for (const [i, q] of nodes.entries()) {
    if (!inside(q)) continue
    const anchors = [hub, ...paths.map((path) => projection(q, path))]
    for (const a of anchors) {
      const length = distance(a, q)
      if (length >= cost[i] || !clear(a, q)) continue
      cost[i] = length
      branch[i] = [a, q]
    }
  }
  while (true) {
    let id = -1,
      best = Infinity
    for (let i = 0; i < nodes.length; i++)
      if (open[i] && cost[i] < best) {
        id = i
        best = cost[i]
      }
    if (id < 0) return
    if (id < ends.length) return { id, points: branch[id] }
    open[id] = 0
    const a = nodes[id]
    for (let k = 0; k < nodes.length; k++) {
      const b = nodes[k]
      if (!open[k] || !inside(b)) continue
      const length = best + distance(a, b) + 7
      if (length >= cost[k] || !clear(a, b)) continue
      cost[k] = length
      branch[k] = [...branch[id], b]
    }
  }
}

// Branch from the loading court to real frontages. Try a perpendicular
// connection to an existing street before building another branch. In
// close quarters a pedestrian lane can turn a corner a truck cannot.
type Frontage = { paths: Walk[]; door: Map<Envelope, number>; arrivals: Arrival[] }
const planned = new WeakMap<District, Frontage>()
export function courtyard(d: District): Frontage {
  const found = planned.get(d)
  if (found) return found
  const paths: Walk[] = [],
    door = new Map<Envelope, number>()
  const court: Frontage = { paths, door, arrivals: [] }
  planned.set(d, court)
  if (!d.openGround || !d.hub || d.outpost) return court
  const hub = receiving(d)
  const radius = d.kind === 'habitat' ? 3.87 : 4.97
  const distance = ([x, z]: Envelope) => Math.hypot(x - hub[0], z - hub[1])
  const blocks = [...d.blocks].sort((a, b) => distance(a) - distance(b) || a[0] - b[0] || a[1] - b[1])
  const occupied = [...blocks, ...landing(d)]
  const len = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
  const clear = (a: Point, b: Point) => !occupied.some((lot) => cuts(a, b, lot, radius))
  const attach = (a: Point, b: Point, offset: number, half: number, service: number) => {
    if (len(a, b) < 0.1) return
    paths.push({ a, b, half, endHalf: half, offset, service })
  }
  function route(block: Envelope, retry = false) {
    const [x, z, u, v] = block
    // Access to an array terminates at its inverter, not under a panel.
    const index = d.blocks.indexOf(block)
    const role = d.uses?.[index] ?? d.kind
    const power = role === 'array'
    const turn = [Math.PI * 0.5, -Math.PI * 0.5, 0, Math.PI]
    let half = radius,
      stand = radius + 0.65
    const ends: Point[] = [
      [x - u - stand, z],
      [x + u + stand, z],
      [x, z - v - stand],
      [x, z + v + stand],
    ]
    if (power) ends.splice(1, 3, [x - u + 8.1, z - v - stand], [x - u + 8.1, z + v + stand])
    let choice: Point[] = []
    let best = Infinity,
      head = 0
    for (const [id, q] of ends.entries()) {
      // The truck formation, including the outer wheel at a corner,
      // must stay on the engineered bench. A centreline on its own can
      // leave a verge hanging over a steep edge.
      if (Math.abs(q[0] - d.x) + half > d.halfX || Math.abs(q[1] - d.z) + half > d.halfZ) continue
      const anchors: Point[] = [hub]
      for (const line of paths) anchors.push(projection(q, line))
      for (const p of anchors) {
        if (len(p, q) > best) continue
        const kinks: Point[] = [
          [q[0], p[1]],
          [p[0], q[1]],
        ]
        for (const mid of kinks) {
          const score = len(p, mid) + len(mid, q) + (len(p, mid) > 5 && len(mid, q) > 5 ? 8 : 0)
          if (score >= best || !clear(p, mid) || !clear(mid, q)) continue
          choice = [p, mid, q]
          best = score
          head = power && id ? turn[id + 1] : turn[id]
        }
      }
    }
    if (retry && !choice.length) {
      for (const width of [radius, 1.69]) {
        half = width
        stand = half + 0.65
        const points: Point[] = [
          [x - u - stand, z],
          [x + u + stand, z],
          [x, z - v - stand],
          [x, z + v + stand],
        ]
        if (power) points.splice(1, 3, [x - u + 8.1, z - v - stand], [x - u + 8.1, z + v + stand])
        const path = detour(d, hub, paths, occupied, points, half)
        if (!path) continue
        choice = path.points
        head = power && path.id ? turn[path.id + 1] : turn[path.id]
        break
      }
    }
    if (!choice.length) return false
    const end = choice.at(-1)!
    // A public connection finishes at the bottom of the entrance ramp.
    // Industrial traffic stops on the apron with a perpendicular run to
    // the shutter. A converter sits inside the array lot in a dedicated
    // service alley. Its cast base is 14.68 × 12.10 m, 8.1 m from the edge.
    const axial = Math.abs(Math.sin(head)) > 0.5
    const recess = power ? (axial ? 8.1 - 7.34 : Math.max(0, v - 6.05)) : 0
    const sill: Point = [
      end[0] + Math.sin(head) * (stand + recess),
      end[1] + Math.cos(head) * (stand + recess),
    ]
    // Do not point a double lane at a lobby. Preserve the surveyed width
    // for verge, drainage and a passenger walk beside the vehicle drive.
    const pedestrian = half < 2 || role === 'habitat' || (axial ? v : u) < 7.48 ||
      (axial ? u : v) < 9 || block[4] < 5
    const kind = power ? 'converter' : pedestrian ? 'porch' : 'loading'
    const throat = power ? converter : pedestrian ? porch : loading
    court.arrivals.push({block, kind, court:end, sill, half})
    choice.push(sill)
    let offset = 0
    for (let j = 1; j < choice.length; j++) {
      const a = choice[j - 1],
        b = choice[j]
      attach(a, b, offset, half, j===choice.length-1 ? throat : pedestrian ? path : street)
      offset += len(a, b)
    }
    door.set(block, head)
    return true
  }
  const deferred = blocks.filter((b) => !route(b))
  // A new forecourt can open a branch that was previously out of reach.
  for (const b of deferred) route(b, true)
  return court
}
