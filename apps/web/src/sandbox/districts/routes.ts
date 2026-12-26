import { serviceLanes } from '../berths/connections.ts'
import { occupied, courtyard, receiving, standApproach } from './courtyard.ts'
import { entrances, type Entrance } from './entrances.ts'
import type { District } from '../simulation/sites'
import type { LandData } from '../land/field.ts'
import { settlementAtlas } from '../settlementLight/atlas.ts'
import { elevation, smooth } from '../land/field.ts'
import { aprons, reserve } from '../berths/reserve.ts'

// A single field feeds the clearance query and both resolutions of the
// ground shader. No separate floating road meshes, artificial heights or
// crossings through a reserved runway.
type Point = [number, number]
type Segment = { a: Point; b: Point; half: number; endHalf: number; offset: number; deck?:[number,number]; service?: number }
type Terminal = { apron: readonly [number, number, number, number] }
export const bins = 256
const metres = 80
const halfSpan = bins * metres * 0.5

// A pad fits in the same guide texture as its approaches. Outside the
// measured extent or on WebGL 1 the isolated pad mesh remains available.
export function chartedPad(d: District) {
  return !!(d.pad && d.hub && Math.max(Math.abs(d.hub[0]), Math.abs(d.hub[1])) + d.pad + 12 < halfSpan)
}

function connections(data: LandData, terminal: Terminal) {
  const apron = reserve(data.theme, data.districts, true)
  const obstruction = occupied(data.districts)
  const [cx, cz, hx, hz] = terminal.apron
  const n = 289,
    spacing = 68
  const coord = (p: number) => ((p % n) - (n >> 1)) * spacing
  const point = (k: number): Point => [coord(k), coord(Math.floor(k / n))]
  const inside = ([x, z]: Point) => Math.abs(x - cx) < hx - 13 && Math.abs(z - cz) < hz - 13
  const previous = new Int32Array(n * n).fill(-1)
  const heights = new Float32Array(n * n)
  const cost = new Float64Array(n * n).fill(Infinity)
  const heap: number[] = []
  const index = new Int32Array(n * n).fill(-1)
  function place(i: number, k: number) {
    heap[i] = k
    index[k] = i
  }
  function relax(k: number, value: number) {
    cost[k] = value
    let i = index[k]
    if (i < 0) i = heap.length
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (cost[heap[parent]] <= value) break
      place(i, heap[parent])
      i = parent
    }
    place(i, k)
  }
  // Dijkstra with low slope as a routing preference. Culverts, cuttings and
  // vehicle drivability are outside this surface treatment.
  for (let k = 0; k < n * n; k++) {
    const p = point(k)
    heights[k] = elevation(data, ...p)
  }
  // Check short chords along each candidate. A small net height change
  // cannot justify passing through a cliff between sample points.
  function passable(a: Point, b: Point) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1]
    const length = Math.hypot(dx, dz)
    // A graded extension can be perfectly level and still be occupied.
    // Keep the road formation outside the loading lanes and hangar walls.
    if (apron(...a) < 0 || obstruction(...a)) return false
    if (length < 0.05) return true
    const n = Math.ceil(length / 7)
    // An almost flat centreline can still hang its outboard track over a
    // steep cut. Probe the full 16 m formation at 21 m intervals and reject
    // a crossfall greater than one metre from the centre to either side.
    const du = (-dz / length) * 8,
      dv = (dx / length) * 8
    let prev = elevation(data, ...a)
    for (let i = 1; i <= n; i++) {
      const u = a[0] + (dx * i) / n,
        v = a[1] + (dz * i) / n
      if (apron(u, v) < 0 || obstruction(u, v)) return false
      const h = elevation(data, u, v)
      if (!Number.isFinite(h) || Math.abs(h - prev) * n > 0.14 * length) return false
      if (i % 3 === 1 || i === n) {
        const left = elevation(data, u - du, v - dv),
          right = elevation(data, u + du, v + dv)
        if (!Number.isFinite(left + right) || Math.max(Math.abs(left - h), Math.abs(right - h)) > 1)
          return false
      }
      prev = h
    }
    return true
  }
  const surveyIndex = (x: number) => Math.max(0, Math.min(n - 1, Math.round(x / spacing) + (n >> 1)))
  const mouths = new Map<number, Entrance>()
  for (const gate of entrances(data.theme)) {
    const [x, z, u, v] = gate
    // The collector can leave the apron at a bearing that has an actual
    // receiving bay. Keep the last metres square to that threshold. In
    // steep districts let the gate sit closer to the prepared ground.
    if (!inside([x, z])) continue
    for (const setback of [138, 54, 24]) {
      const a = u && v ? x + u * (321 + setback) : u ? cx + u * (hx + setback) : x
      const b = u && v ? z + v * (321 + setback) : v ? cz + v * (hz + setback) : z
      const k = surveyIndex(a) + n * surveyIndex(b)
      if (inside(point(k)) || !Number.isFinite(heights[k])) continue
      const [px, pz] = point(k)
      const toe: Point = [x + u * 32, z + v * 32]
      if (!passable([x, z], toe) || !passable(toe, [px, pz])) continue
      mouths.set(k, gate)
      relax(k, Math.hypot(x - px, z - pz))
      break
    }
  }
  // The apron is not a generic through-road. Both regional and isolated
  // surveys must go around it, even at a corner of the relief grid.
  function drain() {
    while (heap.length) {
      const k = heap[0],
        last = heap.pop()!
      index[k] = -1
      if (heap.length) {
        let i = 0
        for (;;) {
          let next = 2 * i + 1
          if (next >= heap.length) break
          if (next + 1 < heap.length && cost[heap[next + 1]] < cost[heap[next]]) next++
          if (cost[last] <= cost[heap[next]]) break
          place(i, heap[next])
          i = next
        }
        place(i, last)
      }
      const row = Math.floor(k / n),
        col = k % n
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          if (row + j < 0 || row + j >= n || col + i < 0 || col + i >= n) continue
          const to = k + i + n * j
          if (cost[to] <= cost[k] || mouths.has(to) || inside(point(to))) continue
          const distance = spacing * (i * j === 0 ? 1 : Math.SQRT2)
          const grade = Math.abs(heights[k] - heights[to]) / distance
          if (grade > 0.127) continue
          const next = cost[k] + distance * (1 + 28 * grade * grade)
          if (next < cost[to] && passable(point(k), point(to))) {
            previous[to] = k
            relax(to, next)
          }
        }
    }
  }
  drain()
  const flow = new Map<number, number>(),
    incoming = new Map<number, number>()
  const terminals: [Point, number][] = []
  for (const d of data.districts ?? []) {
    // Air-supplied sites can be kilometres outside the road survey.
    // Never clamp a remote delivery to the last row of the local grid.
    if (
      d.outpost ||
      Math.max(Math.abs(d.x), Math.abs(d.z)) > (n >> 1) * spacing ||
      !Number.isFinite(d.base) ||
      inside([d.x, d.z])
    )
      continue
    const stop = receiving(d)
    const ix = surveyIndex(stop[0]),
      iz = surveyIndex(stop[1])
    let start = ix + n * iz
    if (d.openGround) {
      // If the nearest relief vertex falls inside a hall, search the
      // surrounding cells for a visible approach. Never publish the
      // branch unless its final link actually reaches the receiving court.
      let score = Infinity
      for (let j = Math.max(0, iz - 3); j <= Math.min(n - 1, iz + 3); j++)
        for (let i = Math.max(0, ix - 3); i <= Math.min(n - 1, ix + 3); i++) {
          const id = i + n * j,
            p = point(id)
          const value =
            Math.hypot(p[0] - stop[0], p[1] - stop[1]) + (Number.isFinite(cost[id]) ? 0 : 500)
          if (value < score && !inside(p) && passable(stop, p)) {
            score = value
            start = id
          }
        }
      if (!Number.isFinite(score)) continue
    }
    // Isolated plateaux can support local traffic without a fabricated
    // climb to the terminal. Seed their own network on first encounter.
    if (!Number.isFinite(cost[start])) {
      if (!Number.isFinite(heights[start])) continue
      relax(start, 0)
      drain()
    }
    terminals.push([stop, start])
    incoming.set(start, 2)
    for (let k = start; previous[k] >= 0; k = previous[k]) {
      if (!flow.has(k)) incoming.set(previous[k], (incoming.get(previous[k]) ?? 0) + 1)
      flow.set(k, (flow.get(k) ?? 0) + 1)
    }
  }
  // Relax short staircase bends between fixed junctions. Preserve the
  // selected contour by limiting motion across steep slopes.
  const upstream = new Map<number, number>()
  const nodes = new Map<number, Point>()
  for (const k of flow.keys()) {
    upstream.set(previous[k], k)
    nodes.set(k, point(k))
    nodes.set(previous[k], point(previous[k]))
  }
  for (let round = 0; round < 3; round++) {
    for (const [k, p] of nodes) {
      const u = upstream.get(k),
        v = previous[k]
      if (u == null || v < 0 || incoming.get(k) !== 1) continue
      const a = nodes.get(u)!,
        b = nodes.get(v)!
      const grade = Math.abs(heights[u] - heights[v]) / spacing
      const relax = 0.238 / (1 + 5 * grade)
      const moved: Point = [
        p[0] + relax * (a[0] + b[0] - 2 * p[0]),
        p[1] + relax * (a[1] + b[1] - 2 * p[1]),
      ]
      if (passable(a, moved) && passable(moved, b)) nodes.set(k, moved)
    }
  }
  const segments: Segment[] = []
  const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5]
  function add(a: Point, b: Point, half: number, offset: number) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (len > 0.1) segments.push({ a, b, half, endHalf: half, offset })
    return offset + len
  }
  // Ease the loop into the gate, including the side branches of a
  // junction. Preserve a straight final 32 m for oversized deliveries.
  const ramps = new Map<number, { merge: Point; toe: Point; start: Point; end: Point }>()
  for (const [k, [x, z, u, v]] of mouths) {
    if (!nodes.has(k)) continue
    const start = point(k),
      toe: Point = [x + 32 * u, z + 32 * v]
    const merge = mid(start, toe)
    ramps.set(k, { start, merge, toe, end: [x, z] })
  }
  function sweep(a: Point, handle: Point, b: Point, half: number) {
    const points = [a]
    for (let j = 1; j <= 7; j++) {
      const t = j / 8,
        s = 1 - t
      points.push([
        a[0] * s * s + handle[0] * 2 * s * t + b[0] * t * t,
        a[1] * s * s + handle[1] * 2 * s * t + b[1] * t * t,
      ])
    }
    points.push(b)
    if (points.slice(1).some((p, i) => !passable(points[i], p))) return false
    for (let i = 1; i < points.length; i++) add(points[i - 1], points[i], half, 0)
    return true
  }
  const direct = new Set<number>()
  for (const [k, count] of flow) {
    const j = previous[k],
      l = previous[j]
    const a = nodes.get(k)!,
      b = nodes.get(j)!
    // A branch has a four-lane formation and cable service margins, a
    // shared trunk adds segregated transfer lanes for oversize freight.
    const half = 9.84 + Math.min(7.72, Math.log2(count) * 3.44)
    const entry = incoming.get(k) === 1 ? mid(a, b) : a
    const ramp = ramps.get(j)
    if (ramp) {
      if (!sweep(entry, ramp.start, ramp.merge, half)) {
        add(entry, ramp.start, half, 0)
        direct.add(j)
      }
      continue
    }
    if (l < 0 || incoming.get(j) !== 1) {
      add(entry, b, half, 0)
      continue
    }
    // Round a grade change where one feeder bends into the next. At
    // junctions all branches meet at the same fixed survey coordinate.
    const c = nodes.get(l)!,
      start = mid(a, b),
      end = mid(b, c)
    let chain = add(entry, start, half, 0)
    const p = mid(start, b),
      q = mid(b, end),
      bend = mid(p, q)
    const a0 = mid(mid(start, p), mid(p, bend)),
      b0 = mid(mid(bend, q), mid(q, end))
    const pieces = [start, a0, bend, b0, end]
    if (!pieces.slice(1).every((v, i) => passable(pieces[i], v))) pieces.splice(1, 3, b)
    for (let i = 1; i < pieces.length; i++) chain = add(pieces[i - 1], pieces[i], half, chain)
  }
  for (const [a, k] of terminals) {
    if (inside(a) || !nodes.has(k) || !passable(a, point(k))) continue
    if (ramps.has(k)) direct.add(k)
    if (previous[k] < 0 && !mouths.has(k)) add(point(k), a, 9.84, 0)
    else add(a, point(k), 9.84, 0)
  }
  for (const [k, { merge, toe, start, end }] of ramps) {
    const half = 14.61
    if (direct.has(k)) add(start, merge, half, 0)
    add(merge, toe, half, 0)
    add(toe, end, half, 0)
  }
  // A satellite forecourt can receive local deliveries when the
  // regional road cannot reach its gate. It still has to clear the
  // unobstructed formation, crossfall and grade tests over the full span.
  for (const { x, z, gate } of aprons(data.theme, data.districts)) {
    const [u, v] = gate
    if (segments.some(({ b }) => b[0] === u && b[1] === v)) continue
    if (passable([x, z], [u, v])) add([x, z], [u, v], 14.61, 0)
  }
  // Retain chainage through every bend, independent of survey-cell size.
  const forward = new Map(segments.map((segment) => [segment.a.join(), segment]))
  const finished = new Set<Segment>()
  function placeChain(line: Segment): number {
    if (finished.has(line)) return line.offset
    finished.add(line)
    const next = forward.get(line.b.join())
    const metres = Math.hypot(line.a[0] - line.b[0], line.a[1] - line.b[1])
    line.offset = (next ? placeChain(next) : 0) - metres
    // Approach markings fan out at most 1:19 laterally. Evaluation at
    // either end of a join returns exactly the same width and chainage.
    line.endHalf = next?.half ?? line.half
    const limit = metres / 19
    line.half = Math.max(line.endHalf - limit, Math.min(line.endHalf + limit, line.half))
    return line.offset
  }
  for (const line of segments) placeChain(line)
  return segments
}

type Network = ReturnType<typeof build>
const roads = new WeakMap<LandData, Network>()
function bin(v: number) {
  return Math.floor((v + halfSpan) / metres)
}
function build(data: LandData, terminal: Terminal) {
  const apron = reserve(data.theme, data.districts)
  // Version two surveys carry the exact roadbed used by terrain and wheel contact.
  // Keep the local planner for hand-authored parcels and pre-road recordings.
  const sections:readonly Segment[] = data.roads ?? connections(data, terminal)
  const cells = new Map<number, Segment[]>()
  let entries = 0
  const courts = data.districts?.flatMap((d) => courtyard(d).paths) ?? []
  // Negative end width identifies circular pavement. Never add this to
  // routes consumed by traffic: it has no drivable centreline.
  const pads: Segment[] = []
  for (const d of data.districts ?? [])
    if (chartedPad(d) && d.pad && d.hub)
      pads.push({ a: d.hub, b: standApproach(d) ?? d.hub, half: d.pad, endHalf: -d.pad, offset: 0 })
  for (const line of [...sections, ...courts, ...pads, ...serviceLanes(data)]) {
    const { a, b } = line
    const margin = line.endHalf < 0 ? line.half + 12 : 46
    const left = Math.max(0, bin(Math.min(a[0], b[0]) - margin)),
      right = Math.min(bins - 1, bin(Math.max(a[0], b[0]) + margin))
    const top = Math.max(0, bin(Math.min(a[1], b[1]) - margin)),
      bottom = Math.min(bins - 1, bin(Math.max(a[1], b[1]) + margin))
    for (let j = top; j <= bottom; j++)
      for (let i = left; i <= right; i++) {
        const key = i + j * bins
        let bucket = cells.get(key)
        if (!bucket) cells.set(key, (bucket = []))
        bucket.push(line)
        entries++
      }
  }
  function roadClearance(x: number, z: number) {
    const i = bin(x),
      j = bin(z)
    if (i < 0 || j < 0 || i >= bins || j >= bins) return Infinity
    const lines = cells.get(i + j * bins)
    let near = Infinity
    if (!lines) return near
    for (const { a, b, half, endHalf } of lines) {
      if (endHalf < 0) {
        near = Math.min(near, Math.hypot(x - a[0], z - a[1]) - half - 4.2)
        continue
      }
      const dx = b[0] - a[0],
        dz = b[1] - a[1]
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)))
      const u = x - a[0] - t * dx,
        v = z - a[1] - t * dz
      near = Math.min(near, Math.sqrt(u * u + v * v) - (half + t * (endHalf - half)) - 4.2)
    }
    return near
  }
  const clearance = (x: number, z: number) => Math.min(apron(x, z), roadClearance(x, z))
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
      if(!deck || endHalf < 0) continue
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
    const light = settlementAtlas(data.districts ?? [], 2 * entries)
    const rows = bins + Math.ceil((2 * entries + light.texels) / bins)
    const pixels = new Float32Array(bins * rows * 4)
    let at = bins * bins
    for (const [key, lines] of cells) {
      pixels[key * 4] = at
      pixels[key * 4 + 1] = lines.length
      for (const { a, b, half, offset, endHalf, service = 0 } of lines) {
        pixels.set([a[0], a[1], b[0], b[1], half, offset, endHalf, service], at * 4)
        at += 2
      }
    }
    light.write(pixels, at)
    return { pixels, rows }
  }
  return { clearance, roadClearance, packing, sections, courts, deck }
}

export function routes(data: LandData, terminal: Terminal) {
  let map = roads.get(data)
  if (!map) {
    map = build(data, terminal)
    roads.set(data, map)
  }
  return map
}
