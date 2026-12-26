import { receiving } from './courtyard.ts'
import { elevation, portSite, random, type LandData } from '../land/field.ts'
import { entrances, loadingOffset, type Entrance } from './entrances.ts'
import { routes } from './routes.ts'
import { aprons } from '../berths/reserve.ts'
import type { Pose } from '../port/fabrication'

type Point = [x: number, z: number]
type Knot = {
  x: number
  y: number
  z: number
  angle: number
  along: number
  across: number
  s: number
  t: number
  v: number
}
const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
const halfTurn = Math.PI / 2
const clamp = (a: number, b: number, t: number) => Math.max(a, Math.min(b, t))
const blend = (a: number, b: number, t: number) => a + (b - a) * t
const positive = (d: number, L: number) => d - Math.floor(d / L) * L

// Build a centreline from the same directed links as the paint shader.
// For each open portal use the first reachable receiving platform.
// An isolated plateau gets no phantom convoy across a mountain.
function spines(data: LandData) {
  const net = routes(data)
  const onward = new Map(net.sections.map((p) => [p.a.join(), p.b]))
  const gates = new Map(entrances(data.theme).map((p) => [[p[0], p[1]].join(), p]))
  const result = new Map<Entrance, { points: Point[]; length: number }>()
  const stands = aprons(data.theme, data.districts)
  for (const lot of [...(data.districts ?? []), ...stands]) {
    let next: Point | undefined = 'gate' in lot ? [lot.x, lot.z] : receiving(lot)
    const seen = new Set<Point>()
    const points: Point[] = []
    let length = 0
    while (next && !seen.has(next)) {
      seen.add(next)
      if (points.length) length += gap(points[points.length - 1], next)
      points.push(next)
      next = onward.get(next.join())
    }
    const gate = gates.get(points[points.length - 1].join())
    if (
      !gate ||
      ('gate' in lot && lot.gate !== gate) ||
      length < 100 ||
      length > 12000 ||
      (result.get(gate)?.length ?? Infinity) < length
    )
      continue
    result.set(gate, { points: points.reverse(), length })
  }
  return { result }
}

function lane(data: LandData, gate: Entrance, points: Point[], hand: number) {
  const [x, z, east, south] = gate
  const frost = data.theme === 'ice',
    dry = data.theme === 'badlands'
  const first = loadingOffset(data.theme, gate)
  const datum = elevation(data, 0, 0)
  const { apron } = portSite(data.theme)
  const table = routes(data)
  const height = (u: number, v: number) => {
    const border = Math.max(Math.abs(u - apron[0]) - apron[2], Math.abs(v - apron[1]) - apron[3])
    const local = (u - x) * east + (v - z) * south
    const level = dry ? 0.032 : frost ? 0.077 : local < 14 ? 0.169 : 0.083
    return (table.deck(u, v) ?? elevation(data, u, v)) - datum + level * clamp(0, 1, (3 - border) / 9)
  }
  const cumulative = [0]
  for (let i = 1; i < points.length; i++)
    cumulative.push(cumulative[i - 1] + gap(points[i - 1], points[i]))
  const spine = (d: number): Point => {
    if (d <= 0) return [x + east * d, z + south * d]
    let lo = 0,
      hi = cumulative.length - 1
    while (hi - lo > 1) {
      const k = (lo + hi) >>> 1
      if (cumulative[k] > d) hi = k
      else lo = k
    }
    const t = clamp(0, 1, (d - cumulative[lo]) / (cumulative[hi] - cumulative[lo]))
    return [blend(points[lo][0], points[hi][0], t), blend(points[lo][1], points[hi][1], t)]
  }
  // Rounding the body trace takes the short chord kinks out of the axle
  // steering without moving the final straight section of the entrance.
  const point = (d: number): Point => {
    let u = 0,
      v = 0
    const stride = 3.1 + clamp(0, 1, (d - 56) / 144) * 2.4
    for (let k = -4; k <= 4; k++) {
      const [x, z] = spine(d + k * stride)
      const w = (5 - Math.abs(k)) * 0.04
      u += x * w
      v += z * w
    }
    return [u, v]
  }
  const path: Point[] = []
  const lots = data.districts ?? []
  const end = cumulative.at(-1)!
  const nearLots = lots.filter((d) =>
    points.some(([x, z]) => Math.abs(x - d.x) < d.halfX + 256 && Math.abs(z - d.z) < d.halfZ + 256),
  )
  const placements = nearLots.flatMap((d) => d.blocks)
  for (let d = first; d <= end; d += 3.7) {
    const [u, v] = point(d),
      a = point(d - 2),
      b = point(d + 2),
      len = gap(a, b)
    if (len < 0.001) break
    const right: Point = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len]
    // In the dock, short of the road's end, the bays are as far apart as at the gate.
    const [mx, mz] = d > 0 ? [u, v] : [x, z]
    // The smooth line cuts the corners of the road. Depths under the pavement on
    // both sides tell by how much, and how wide the road is.
    const depth = (w: number) => -table.roadClearance(mx + w * right[0], mz + w * right[1]) - 4.2
    const sides = [depth(-1.5), depth(1.5)]
    const half = 1.5 + (sides[0] + sides[1]) / 2,
      off = (sides[0] - sides[1]) / 2
    // Trucks keep to the middle of their half, closer in on a narrow road. Both
    // directions move over together where one would leave the pavement.
    const lateral = Math.min(5.7, 0.58 * half)
    const over = Math.sign(off) * Math.max(0, Math.abs(off) - Math.max(0, half - 1.7 - lateral))
    const aside = hand * lateral - over
    const p = u + aside * right[0],
      q = v + aside * right[1]
    const prev = path.at(-1)
    if (prev && gap(prev, [p, q]) < 0.44) break
    if (table.roadClearance(p, q) > -5.844) break
    if (placements.some(([x, z, rx, rz]) => Math.abs(p - x) < rx + 11.5 && Math.abs(q - z) < rz + 11.5))
      break
    if (path.length > 2) {
      const start = path.at(-2)!
      const cos =
        ((prev![0] - start[0]) * (p - prev![0]) + (prev![1] - start[1]) * (q - prev![1])) /
        (gap(prev!, start) * gap(prev!, [p, q]))
      if (cos < 0.894) break
    }
    path.push([p, q])
  }
  if (path.length < 25) return
  const stations: Knot[] = []
  let distance = 0,
    angle = 0
  // The loaded line hauler is rated below a courier, particularly on
  // the downhill side. Use this speed profile for crossing checks too.
  const limit = (frost ? 12.69 : dry ? 15.91 : 14.86) * (hand > 0 ? 0.82 : 1)
  for (const [i, [x, z]] of path.entries()) {
    const a = path[Math.max(0, i - 1)],
      b = path[Math.min(i + 1, path.length - 1)]
    const yaw = Math.atan2(b[0] - a[0], b[1] - a[1])
    angle = yaw + 2 * Math.PI * Math.round((angle - yaw) / (2 * Math.PI))
    const ca = Math.cos(angle),
      sa = Math.sin(angle)
    const h = (right: number, forward: number) =>
      height(x + right * ca + forward * sa, z - right * sa + forward * ca)
    const x0 = h(-1.23, 0),
      x1 = h(1.23, 0),
      z0 = h(0, -3.46),
      z1 = h(0, 3.46)
    const across = (x1 - x0) / 2.46,
      along = (z1 - z0) / 6.92
    const y = 0.25 * (x0 + x1 + z0 + z1)
    // Steeper shoulders can occur at a diagonal terrain seam. Reduce
    // approach speed before reaching the bank, retaining a firm limit. The
    // middle of a road climbs 0.13, and the inside of a bend is steeper.
    if (!Number.isFinite(y + across + along) || Math.abs(along) > 0.25 || Math.abs(across) > 0.231)
      break
    const bank = clamp(0, 1, (Math.abs(across) - 0.113) / 0.118)
    const climb = clamp(0, 1, (Math.abs(along) - 0.17) / 0.08)
    const trackCap = limit * (1 - 0.51 * Math.max(bank, climb))
    const last = stations.at(-1)
    if (last) distance += Math.hypot(x - last.x, y - last.y, z - last.z)
    const v = last
      ? Math.min(
          trackCap,
          Math.sqrt((1.67 * (distance - last.s)) / Math.max(0.001, Math.abs(angle - last.angle))),
        )
      : 0
    stations.push({ x, y, z, angle, along, across, s: distance, t: 0, v })
  }
  if (distance < 96) return
  // Closing early at a switchback leaves a vehicle waiting in an empty
  // field. Only dispatch lines which reach a real transfer forecourt.
  const finish = stations.at(-1)!
  if (
    !nearLots.some(
      (d) =>
        !d.outpost &&
        Math.abs(finish.x - d.x) <= d.halfX + 18 &&
        Math.abs(finish.z - d.z) <= d.halfZ + 18,
    ) &&
    !aprons(data.theme, data.districts).some(
      (stop) => stop.gate === gate && Math.hypot(finish.x - stop.x, finish.z - stop.z) <= 20,
    )
  )
    return
  const acceleration = hand > 0 ? 1.32 : 1.79
  const cap = (a: Knot, b: Knot) => Math.sqrt(a.v * a.v + 2 * acceleration * Math.abs(b.s - a.s))
  stations.at(-1)!.v = 0
  for (let i = stations.length - 2; i >= 0; i--)
    stations[i].v = Math.min(stations[i].v, cap(stations[i + 1], stations[i]))
  for (let i = 1; i < stations.length; i++) {
    const p = stations[i],
      prev = stations[i - 1]
    p.v = Math.min(p.v, cap(prev, p))
    p.t = prev.t + (2 * (p.s - prev.s)) / (p.v + prev.v)
  }
  const duration = stations.at(-1)!.t
  const sample = (time: number) => {
    let lo = 0,
      hi = stations.length - 1
    while (hi - lo > 1) {
      const k = (lo + hi) >>> 1
      if (stations[k].t > time) hi = k
      else lo = k
    }
    const a = stations[lo],
      b = stations[hi]
    const dt = clamp(0, b.t - a.t, time - a.t)
    const s = a.s + dt * (a.v + (0.5 * dt * (b.v - a.v)) / (b.t - a.t))
    const w = (s - a.s) / (b.s - a.s)
    const yaw = blend(a.angle, b.angle, w)
    // Cubic endpoint tangents align wheel travel with the chassis through
    // a bend. Both the position and the derivative agree at each knot.
    const chord = Math.hypot(b.x - a.x, b.z - a.z)
    const va = chord * w * (1 - w) * (1 - w),
      vb = -chord * w * w * (1 - w)
    const smooth = w * w * (3 - 2 * w)
    const x = blend(a.x, b.x, smooth) + va * Math.sin(a.angle) + vb * Math.sin(b.angle)
    const z = blend(a.z, b.z, smooth) + va * Math.cos(a.angle) + vb * Math.cos(b.angle)
    const pose: Pose = [
      x,
      blend(a.y, b.y, w),
      z,
      yaw / halfTurn,
      1,
      1,
      1,
      blend(a.across, b.across, w),
      blend(a.along, b.along, w),
    ]
    return { s, yaw, pose }
  }
  return { sample, duration, distance, gate, hand, stations }
}
export type Lane = NonNullable<ReturnType<typeof lane>>

export function* serviceLanes(data: LandData) {
  const { result } = spines(data)
  const lanes: Lane[] = []
  for (const [gate, { points }] of result) {
    for (const sign of [-1, 1]) {
      yield
      const active = lane(data, gate, points, sign)
      if (active) lanes.push(active)
    }
  }
  return lanes
}

type Window = { start: number; end: number }
export type Crossing = {
  period: number
  distance: (x: number, z: number) => number
  clear: (time: number, x: number, z: number, radius: number) => boolean
}

// Assign a departure against both traffic streams. Distances are signed
// to the actual loop rather than a rectangular approximation. Sample the
// crossing in 120 ms slices. At 34 m/s combined speed the largest unseen
// displacement between a pair of probes is just over 2 m.
function intersection(lane: Lane, ring: Crossing) {
  const near = lane.stations.filter((p) => Math.abs(ring.distance(p.x, p.z)) < 25)
  if (!near.length) return []
  const probes = []
  const first = Math.max(0, near[0].t - 0.12),
    last = Math.min(lane.duration, near[near.length - 1].t + 0.12)
  for (let t = first; t < last + 0.06; t += 0.12) {
    const [x, , z] = lane.sample(t).pose
    const distance = Math.abs(ring.distance(x, z))
    if (distance <= 22.5) probes.push({ x, z, t, distance })
  }
  // Most rejected windows fail right at the centre of the crossing.
  return probes.sort((a, b) => a.distance - b.distance)
}
export function dispatch(lane: Lane, serial: number, ring?: Crossing) {
  const { duration, sample } = lane
  // Anchor the duty to the physical transfer gate. Changing the number
  // of nearby districts does not resynchronise the entire road network.
  const [x, z] = lane.gate
  const loading = random(Math.round(761 * x + 179 * z) + lane.hand * 8653)
  const service = lane.hand > 0 ? 12.4 : 7.1
  const reserve = ring ? 12 : 0
  const terminal = service + loading() * 6 + 2 * reserve
  const offload = service + loading() * 8 + 2 * reserve
  const window = 2 * duration + terminal + offload
  const cycles = ring ? Math.max(1, Math.floor(ring.period / window)) : 1
  const period = ring ? Math.max(1, Math.ceil(window / ring.period)) * ring.period : window
  const slots: Window[] = []
  const shift = (((loading() + serial * 0.133) % 1) * period) / cycles
  // Only the Copper induction loop crosses public lanes. Select gaps
  // from the real timetable and repeat on an exact integer lap.
  const probes = ring ? intersection(lane, ring) : []
  function departure(time: number, dir: number) {
    if (!ring || !probes.length) return time
    // Departure flex is reserved at BOTH ends. Even a fully delayed
    // dispatch and an early return leave time for the actual handoff.
    for (let j = 0; j <= (2 * reserve) / 0.16; j++) {
      const delta = (j % 2 === 0 ? -1 : 1) * 0.16 * Math.ceil(j / 2)
      const clear = probes.every((p) => ring.clear(time + delta + dir * p.t, p.x, p.z, 20.1))
      if (clear) return time + delta
    }
  }
  for (let i = 0; i < cycles; i++) {
    const start = departure(shift + (i * period) / cycles, 1)
    const recovery = (period / cycles - window) * (0.28 + loading() * 0.51)
    const end = departure(shift + ((i + 1) * period) / cycles - terminal - recovery, -1)
    if (start !== undefined && end !== undefined) slots.push({ start, end })
  }
  if (!slots.length) return
  function at(seconds: number) {
    const q = positive(seconds - slots[0].start, period) + slots[0].start
    const active = slots.find((v) => q >= v.start && q <= v.end)
    const t = active ? Math.min(q - active.start, active.end - q, duration) : 0
    return sample(t)
  }
  return { lane, at, period, slots }
}
