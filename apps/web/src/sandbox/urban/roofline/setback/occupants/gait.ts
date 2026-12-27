import type { Eye } from '../../../../metropolis/intercity'
import type { Trip } from '../../../promenade/survey'
import { locate, origin, type Pose } from '../../../promenade/motion'
import type { Point } from '../../../commons/plans'
import type { Walk } from './survey'

export type Walker = {
  trip: Trip
  p: Pose
  follow?: (time: number, eye: Eye) => void
}
export type Guest = Pick<Trip, 'scale' | 'speed' | 'width' | 'phase' | 'style' | 'pack' | 'flask'>

const bearing = (a: Point, b: Point) => Math.atan2(b[0] - a[0], b[1] - a[1])
const change = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from))

// Arms, hems, stance, head and shoes are those of a street walker. Reuse
// the planted step calculation on each straight. At a bend both shoes
// settle before the pivot, with the outside foot lifting first.
function face(p: Pose, heading: number, arc: number, t: number) {
  const u = Math.max(0, Math.min(1, t))
  p.heading = heading + arc * u * u * (3 - 2 * u)
  p.pivot = u
  p.arc = arc
}

type Crossing = {
  part: Trip
  trip: Trip
  start: number
  seconds: number
  finish: number
  first: number
  look: number
  last: number
  turnTime: number
  leave: number
}

export function stroll(
  line: Walk,
  matrix: Float32Array,
  j: number,
  profile: Guest,
  choose: () => number,
): Walker {
  const offset = j * 16,
    c = matrix[offset],
    s = matrix[offset + 8]
  const points = line.path.map(([x, z]): Point => [
    matrix[offset + 12] + c * x + s * z,
    matrix[offset + 14] - s * x + c * z,
  ])
  const n = points.length - 1
  // Visitors stop at different parts of the same exhibit or overlook.
  // Shorten only the clear straight section, never cut across a corner.
  function shorten(i: number, j: number) {
    const p = points[i],
      q = points[j]
    const fraction = 0.286 * choose()
    p[0] += fraction * (q[0] - p[0])
    p[1] += fraction * (q[1] - p[1])
  }
  shorten(0, 1)
  shorten(n, n - 1)
  const y = matrix[offset + 13] + line.level
  const { scale, speed, phase } = profile
  const stride = (0.522 + choose() * 0.052) * scale
  const cadence = 0.56 + choose() * 0.18
  const horizon = Math.atan2(line.outward[0], line.outward[1]) + Math.atan2(s, c)
  const steps: Crossing[] = []
  const room = n === 2 ? bearing(points[1], points[2]) : n === 3 ? horizon : horizon + Math.PI
  const linger = line.code === 1 || line.code === 25 || line.code === 22
  // One unbroken out-and-back itinerary. Keep the same personal clock
  // and clothes through the turns and after a time jump.
  let lap = 0
  const stop = (i: number) => points[n - Math.abs(n - i)]
  for (let i = 0; i < n * 2; i++) {
    const from = stop(i),
      to = stop(i + 1),
      then = stop((i + 2) % (n * 2))
    const dx = to[0] - from[0],
      dz = to[1] - from[1]
    const first = bearing(from, to),
      next = bearing(to, then)
    const length = Math.hypot(dx, dz)
    const step = Math.ceil(length / stride)
    const seconds = (length * (1 + 1 / step)) / speed
    const part = {
      ...profile,
      x: from[0],
      z: from[1],
      y,
      dx: dx / length,
      dz: dz / length,
      length,
      step,
      phase: 0,
      turn: 1,
      pause: 4,
    }
    const atView = i + 1 === n,
      atRoom = i + 1 === 2 * n
    // Pause looking out across the parapet at the far end, then
    // turn towards the tables or the reading gallery at the other.
    const target = atView || atRoom ? (atView ? horizon : room) + (choose() - 0.5) * 0.48 : next
    const look = change(first, target)
    const last = atView || atRoom ? change(first + look, next) : 0
    const pause = atView ? 7.4 + choose() * 19.2 : atRoom ? 4.8 + choose() * (linger ? 23 : 10.7) : 0
    const turnTime = Math.abs(look) * cadence
    const leave = turnTime + pause
    const finish = lap + seconds + leave + Math.abs(last) * cadence
    steps.push({
      part,
      trip: { ...part, phase },
      start: lap,
      seconds,
      finish,
      first,
      look,
      last,
      turnTime,
      leave,
    })
    lap = finish
  }
  const p = origin()
  const person = { trip: steps[0].trip, p, follow }
  function follow(time: number, eye: Eye) {
    const t = time / lap + phase
    const clock = (t - Math.floor(t)) * lap
    let k = 0
    while (k + 1 < steps.length && clock >= steps[k].finish) k++
    const q = steps[k]
    const dt = clock - q.start
    person.trip = q.trip
    locate(q.part, Math.min(q.seconds, dt), eye, p)
    if (dt < q.seconds) return
    const rest = dt - q.seconds
    if (k === n - 1) {
      // Start to look down only as the body settles toward the rail.
      // Regain the horizon before the first step away.
      const t = Math.max(0, Math.min(1, rest - 0.48 * q.turnTime, q.leave - rest))
      p.overlook = t * t * (3 - 2 * t)
    }
    if (rest < q.leave) face(p, q.first, q.look, rest / q.turnTime)
    else if (q.last) face(p, q.first + q.look, q.last, (rest - q.leave) / (Math.abs(q.last) * cadence))
  }
  return person
}
