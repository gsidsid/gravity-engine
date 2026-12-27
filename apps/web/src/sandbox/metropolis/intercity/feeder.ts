// A single reversible electric shuttle holds the token for each station
// driveway. It never enters mixed traffic. The exchange at the bottom of
// the approach and the one on the platform share the rail service clock.
import { random } from '../../land/field'
import type { Pose } from '../../port/fabrication'
import {
  type Court,
  cornerX,
  cornerZ,
  radius,
  roadCenter,
  laneHalf,
  local,
  driveHeight,
  boarding,
  parking,
  shuttleBay,
  transferStop,
} from '../concourse/access'
import type { service } from './service'
import { doorsClear } from './service'

type Run = ReturnType<typeof service>
const clamp = (a: number) => Math.max(0, Math.min(1, a))
const ease = (a: number) => {
  const x = clamp(a)
  return x * x * (3 - 2 * x)
}
const tau = 2 * Math.PI
const quarter = (radius * Math.PI) / 2
const straight = 2 * cornerX,
  short = 2 * cornerZ
const length = 2 * (straight + short) + 4 * quarter
const east = straight + quarter + cornerZ
const south = length * 0.5 + cornerX
const west = east + length * 0.5
const lane = 1.34
export const axle = 1.53
const smoothing = 1.18
const parkDepth = cornerZ + radius - parking
const W = cornerX + radius
const Z = cornerZ + radius

// Follow the same four 9 m curb radii as the plaza. Increasing distance
// follows the painted arrows, past the canopy from A1 to B2.
function rim(distance: number) {
  const d = distance - Math.floor(distance / length) * length
  const side = d < length / 2 ? 1 : -1
  const a = d % (length / 2)
  let x: number, z: number
  let limit = 4.6
  if (a < straight) {
    x = a - cornerX
    z = -Z
  } else if (a < straight + quarter) {
    const t = (a - straight) / radius
    x = cornerX + radius * Math.sin(t)
    z = -cornerZ - radius * Math.cos(t)
    limit = 3.32
  } else if (a < straight + quarter + short) {
    x = W
    z = a - east
  } else {
    const t = (a - straight - quarter - short) / radius
    x = cornerX + radius * Math.cos(t)
    z = cornerZ + radius * Math.sin(t)
    limit = 3.32
  }
  return { x: x * side, z: roadCenter + side * z, limit }
}

type Node = {
  x: number
  y: number
  z: number
  limit: number
  d: number
  yaw: number
  time: number
  hold: number
}
function route(court: Court, berth: number, pace: number, wait: number) {
  const { frame, branch, path } = court
  const connected = path.length > 1
  const nodes: Node[] = []
  function add(x: number, y: number, z: number, limit: number) {
    const prev = nodes.at(-1)
    const d = prev ? Math.hypot(x - prev.x, y - prev.y, z - prev.z) : 0
    if (prev && d < 1e-4) return
    nodes.push({ x, y, z, limit: limit * pace, d: (prev?.d ?? 0) + d, yaw: 0, time: 0, hold: 0 })
  }
  function put(x: number, z: number, limit: number) {
    const [a, b] = local(frame, x, z)
    add(a, frame.base, b, limit)
  }
  const gate = connected ? (branch === 0 ? south : branch === 1 ? east : west) : south - shuttleBay
  const curb = rim(gate)
  const nx = connected ? branch : 0,
    nz = nx ? 0 : 1
  const sign = connected ? 1 : -1
  const bend = connected ? laneHalf : 4.8
  const tangency = bend - (connected ? lane : 0)
  // All four wheels steer. Both low-speed turns finish on a tangent
  // before the first corner. The turns can overlap each other because
  // only this vehicle uses the connection.
  function throat(n: number, k: number) {
    put(curb.x + nx * n - nz * k, curb.z + nz * n + nx * k, 1.89)
  }
  function turn(inbound: boolean) {
    for (let j = 0; j <= 12; j++) {
      const a = ((inbound ? j : 12 - j) * Math.PI) / 24
      throat(sign * bend * (1 - Math.sin(a)), (inbound ? 1 : -1) * (tangency - bend * Math.cos(a)))
    }
  }
  function drive(inbound: boolean) {
    if (!connected) {
      throat(-parkDepth, 0)
      return
    }
    const stop = path.at(-1)!.d - transferStop
    const merge = Math.min(31, stop * 0.87)
    const point = (i: number, d: number) => {
      // The dedicated curb is on the left of the outbound carriageway.
      // Merge only in the last 30 m, where no opposing vehicle can enter.
      const k = inbound ? -lane : lane * (1 - 2 * ease((d - stop + merge) / (merge * 0.84)))
      const a = path[i],
        b = path[i + 1],
        t = clamp((d - a.d) / (b.d - a.d))
      const c = a.c + (b.c - a.c) * t,
        s = a.s + (b.s - a.s) * t
      const flat = Math.min(1, d / 10)
      const height = driveHeight(a, k) * (1 - t) + driveHeight(b, k) * t
      add(
        a.x + (b.x - a.x) * t - s * k,
        height + (frame.base - path[0].y) * (1 - flat),
        a.z + (b.z - a.z) * t + c * k,
        Math.min(14, 3.9 + 0.24 * (stop - d)),
      )
    }
    // Sample the surfaced chords to a stop clear of the banked junction.
    let last = path.length - 2
    while (last > 0 && path[last].d > stop) last--
    for (let j = 0; j <= last; j++) {
      const i = inbound ? last - j : j
      const from = path[i].d,
        to = Math.min(path[i + 1].d, stop)
      const intervals = Math.ceil((to - from) / 2.2)
      if (intervals === 0) continue
      for (let k = 0; k <= intervals; k++)
        point(i, from + ((to - from) * (inbound ? intervals - k : k)) / intervals)
    }
  }
  drive(true)
  turn(true)
  // Exact stops sit inside the straight boarding frontage, never on a
  // crosswalk. A short give-way pause precedes the zebra on busy calls.
  const start = gate + tangency,
    end = gate + length - tangency
  const landing = length + cornerX + berth
  let dock = 0
  function run(a: number, b: number) {
    const count = Math.ceil((b - a) / 0.85)
    for (let i = 1; i <= count; i++) {
      const d = a + ((b - a) * i) / count
      const p = rim(d)
      // Draw up parallel to the canopy, with enough straight kerb to
      // withdraw the leaves before easing back into the running lane.
      const pull = ease((16 - Math.abs(d - landing)) / 12)
      put(p.x, p.z + (boarding - p.z) * pull, p.limit)
    }
  }
  const yieldAt = length + cornerX - 5.84
  const marks = [landing, end]
  if (wait > 0) marks.push(yieldAt)
  let prev = start
  for (const d of marks.sort((a, b) => a - b)) {
    run(prev, d)
    if (d === landing) dock = nodes.length - 1
    if (d === yieldAt) nodes.at(-1)!.hold = wait
    prev = d
  }
  turn(false)
  drive(false)
  const last = nodes.length - 1
  // Unwrap heading once. Signed wheel metres and heading are continuous
  // at the terminus even though the duty uses the opposite cab next time.
  for (let i = 0; i <= last; i++) {
    const a = nodes[Math.max(0, i - 1)],
      b = nodes[Math.min(last, i + 1)]
    const p = nodes[i]
    const heading = Math.atan2(b.x - a.x, b.z - a.z)
    p.yaw = heading + tau * Math.round(((nodes[i - 1]?.yaw ?? heading) - heading) / tau)
    if (i === 0 || i === last || i === dock || p.hold) p.limit = 0
  }
  const angular = nodes[last].yaw - nodes[0].yaw
  const sweep = Math.PI * Math.round(angular / Math.PI)
  // Keep the street transfer tangent identical on the two directions.
  nodes[last].yaw = nodes[0].yaw + sweep
  for (let i = 1; i < last; i++) {
    const a = nodes[i - 1],
      p = nodes[i],
      b = nodes[i + 1]
    const k = Math.abs(b.yaw - a.yaw) / (b.d - a.d)
    p.limit = Math.min(p.limit, Math.sqrt(1.36 / Math.max(k, 1e-5)))
    // A short crest can be more restrictive than a bend. Account for
    // both wheelbases crossing the same change of grade, in either order.
    const change = (v: 'x' | 'z' | 'y') => (b[v] - p[v]) / (b.d - p.d) - (p[v] - a[v]) / (p.d - a.d)
    const angle = Math.hypot(change('x'), change('z'), change('y'))
    if (angle < 0.014) continue
    const speed = Math.sqrt((2 * smoothing * 1.27) / angle)
    const radius = smoothing + axle + 1
    for (let j = i; j >= 0 && p.d - nodes[j].d < radius; j--) nodes[j].limit = Math.min(nodes[j].limit, speed)
    for (let j = i + 1; j <= last && nodes[j].d - p.d < radius; j++)
      nodes[j].limit = Math.min(nodes[j].limit, speed)
  }
  function limit(i: number, j: number, acceleration: number) {
    const a = nodes[i],
      b = nodes[j]
    b.limit = Math.min(b.limit, Math.sqrt(a.limit ** 2 + 2 * acceleration * Math.abs(a.d - b.d)))
  }
  for (let i = 1; i <= last; i++) limit(i - 1, i, 1.26)
  for (let i = last; i > 0; i--) limit(i, i - 1, 1.6)
  for (let i = 1; i <= last; i++) {
    const a = nodes[i - 1],
      b = nodes[i]
    b.time = a.time + a.hold + (2 * (b.d - a.d)) / (a.limit + b.limit)
  }
  return { nodes, dock: nodes[dock], end: nodes[last], sweep }
}

function interval(nodes: Node[], key: 'time' | 'd', sample: number) {
  let i = 0,
    j = nodes.length - 1
  while (i + 1 < j) {
    const k = (i + j) >> 1
    if (nodes[k][key] <= sample) i = k
    else j = k
  }
  return i
}
// Integrate the piecewise straight survey over a fixed suspension travel
// window. The tangent of the averaged path is the chord between its two
// limits. This keeps the steering continuous at every 6 m road section.
function suspension(nodes: Node[], d: number) {
  const start = d - smoothing,
    end = d + smoothing
  let j = interval(nodes, 'd', start)
  let x = 0,
    y = 0,
    z = 0,
    dx = 0,
    dz = 0
  for (let from = start; from < end; j++) {
    const a = nodes[j],
      b = nodes[j + 1]
    const to = j === nodes.length - 2 ? end : Math.min(end, b.d)
    const weight = (to - from) / (2 * smoothing)
    const centre = ((from + to) / 2 - a.d) / (b.d - a.d)
    x += (a.x + (b.x - a.x) * centre) * weight
    y += (a.y + (b.y - a.y) * centre) * weight
    z += (a.z + (b.z - a.z) * centre) * weight
    dx += ((b.x - a.x) * weight) / (b.d - a.d)
    dz += ((b.z - a.z) * weight) / (b.d - a.d)
    from = to
  }
  return { x, y, z, yaw: Math.atan2(dx, dz) }
}

/** Deterministic door-to-door duty, including all stationary time. Each
 * brake/acceleration interval has a closed form, so replay and jumping the
 * clock cannot strand a vehicle on the road or separate it from its doors. */
export function shuttleDuty(court: Court, run: Run, stop: number) {
  const rng = random(court.site.seed ^ 0x643ae8c)
  const visits = run.calls.filter((c) => c.stop === stop)
  const call = visits[Math.floor(rng() * visits.length)]
  const berth = rng() > 0.5 ? 10.63 : -10.63
  const course = route(court, berth, 0.87 + 0.13 * rng(), rng() < 0.6 ? 0 : 1.61 + 2.8 * rng())
  const { nodes, dock, end, sweep } = course
  const doorTime = Math.max(...visits.map((c) => c.dwell)) / 2 - doorsClear
  const arrival = call.centre - doorTime - 5 - 7 * rng()
  const departure = call.centre + doorTime + 25 + 10 * rng()
  const dwell = departure - arrival
  const start = arrival - dock.time
  const span = end.time + dwell
  // A long drive may take more than one train cycle. Only claim the next
  // call for which the shuttle has time to return and unload at the street.
  const minimum = span + 17
  const period = Math.ceil(minimum / run.period) * run.period
  // Intermediate stations can serve the returning train too, provided
  // both gaps allow the complete drive and roadside transfer.
  const offsets = [0]
  for (const other of visits) {
    if (other === call) continue
    const offset = (other.centre - call.centre + run.period) % run.period
    if (offset >= minimum && period - offset >= minimum) offsets.push(offset)
  }
  const remote = court.path.length < 2
  function sample(time: number) {
    const cycle = Math.floor((time - start) / period)
    const phase = time - start - cycle * period
    const trip = offsets.length > 1 && phase >= offsets[1] ? 1 : 0
    const lap = cycle * offsets.length + trip
    const clock = phase - offsets[trip]
    const localTime = clock - dock.time
    const elapsed = Math.min(clock - clamp(localTime / dwell) * dwell, end.time)
    const j = interval(nodes, 'time', elapsed)
    const a = nodes[j],
      b = nodes[j + 1]
    const dt = Math.max(0, elapsed - a.time - a.hold)
    const acceleration = (b.limit - a.limit) / (b.time - a.time - a.hold)
    const t = clamp((dt * (a.limit + 0.5 * dt * acceleration)) / (b.d - a.d))
    const d = a.d + (b.d - a.d) * t
    const centre = suspension(nodes, d)
    const yaw = centre.yaw + tau * Math.round((a.yaw - centre.yaw) / tau)
    // Use both axle heights for pitch instead of hinging on each 6 m grade change.
    const ahead = suspension(nodes, d + axle).y,
      behind = suspension(nodes, d - axle).y
    const reverse = (lap & 1) !== 0
    const rise = (ahead - behind) / (2 * axle)
    const body: Pose = [
      centre.x,
      0.014 + (ahead + behind) * 0.5,
      centre.z,
      (yaw * 2) / Math.PI + (reverse ? 2 : 0),
      1,
      1,
      1,
      0,
      reverse ? -rise : rise,
    ]
    const transfer = clock > span && !remote
    const gate = transfer ? Math.min(clock - span, span + 13 - clock) : Math.min(localTime, dwell - localTime)
    const plug = 0.117 * ease((gate - 0.55) / 0.422)
    const slide = 0.777 * ease((gate - 0.98) / 1.36)
    const meters = reverse ? end.d - d : d
    const turn = yaw + lap * sweep
    // The same end leads throughout a trip. The red and white marker
    // heads exchange ends at rest, after the roadside doors are shut.
    const lights: Pose = [...body]
    lights[3] = (yaw * 2) / Math.PI + (clock > span + 14 ? 2 : 0)
    lights[8] = clock > span + 14 ? -rise : rise
    return { body, lights, meters, turn, plug, slide, reverse }
  }
  // The wheel solver reads the current instant, two braking samples
  // and a lookahead. The lamps and doors use these same four poses.
  const recent = new Float64Array(4).fill(NaN)
  const poses: ReturnType<typeof sample>[] = []
  let slot = 0
  function at(t: number) {
    const hit = recent.indexOf(t)
    if (hit >= 0) return poses[hit]
    const value = sample(t)
    recent[slot] = t
    poses[slot] = value
    slot = (slot + 1) % recent.length
    return value
  }
  // A leaf is built on +X; rotate it onto the opposite flank as a rigid
  // piece. The curb-facing pair opens. The pair facing traffic stays shut.
  function leaf(side: number, hand: number) {
    return (time: number): Pose => {
      const { body, reverse, plug, slide } = at(time)
      const active = side === (reverse ? -1 : 1)
      const turn = body[3]! + (side < 0 ? 2 : 0)
      const yaw = turn * Math.PI * 0.5
      const c = Math.cos(yaw),
        s = Math.sin(yaw)
      const grade = side * body[8]!
      const x = active ? plug : 0,
        z = active ? (hand * slide) / Math.hypot(1, grade) : 0
      return [body[0] + x * c + z * s, body[1] + grade * z, body[2] - x * s + z * c, turn, 1, 1, 1, 0, grade]
    }
  }
  return { at, leaf, start, arrival, departure, period, span, berth, call, offsets }
}
