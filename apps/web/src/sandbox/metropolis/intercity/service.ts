import type { Motion, Pose } from '../../port/fabrication'
import { gauge, type Guide } from './survey'
import { pitch } from '../../dispatch/platforms'
import { relativeTime } from '../../dispatch/duties'
import { random } from '../../land/field'

const cars = 5
const slideStart = 1.547
const slideDuration = 1.67
/** Seconds either side of a parked interval before all doorways are clear. */
export const doorsClear = slideStart + slideDuration
const bogie = 6.051
const ease = (x: number) => {
  const t = Math.max(0, Math.min(1, x))
  return t * t * (3 - 2 * t)
}

/** The two tracks have different lengths on hills and through bends.
 * Work in wheel metres on each rail, never in a shared spline parameter. */
function track(guide: Guide, side: number) {
  const { nodes } = guide
  const rail = nodes.map(({ x, y, z, c, s, d }) => ({
    x: x - side * gauge * s,
    y,
    z: z + side * gauge * c,
    d,
    m: 0,
    speed: 53,
  }))
  for (let i = 1; i < rail.length; i++) {
    const p = rail[i - 1],
      q = rail[i]
    q.m = p.m + Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)
  }
  for (let i = 1; i + 1 < rail.length; i++) {
    // Suppress lateral acceleration through bends and cresting on the
    // approach to a station. Grade and curvature constrain speed together.
    const a = nodes[i - 1],
      b = nodes[i + 1]
    const d = rail[i + 1].m - rail[i - 1].m
    const bend = Math.hypot(a.c - b.c, a.s - b.s) / d
    const rise = Math.abs(a.grade - b.grade) / d
    rail[i].speed = Math.min(
      53,
      Math.sqrt(1.12 / Math.max(0.0001, bend)),
      Math.sqrt(0.69 / Math.max(0.0001, rise)),
    )
  }
  const point = (m: number) => {
    let i = 0,
      j = rail.length - 1
    while (j - i > 1) {
      const k = (i + j) >> 1
      if (rail[k].m < m) i = k
      else j = k
    }
    const a = rail[i],
      b = rail[j],
      p = guide.at(a.d + ((m - a.m) * (b.d - a.d)) / (b.m - a.m))
    return [p.x - side * gauge * p.s, p.y, p.z + side * gauge * p.c]
  }
  const pose = (m: number, dir: number): Pose => {
    const a = point(m - dir * bogie),
      b = point(m + dir * bogie)
    const dx = b[0] - a[0],
      dz = b[2] - a[2]
    return [
      (a[0] + b[0]) * 0.5,
      (a[1] + b[1]) * 0.5,
      (a[2] + b[2]) * 0.5,
      (Math.atan2(dx, dz) * 2) / Math.PI,
      1,
      1,
      1,
      0,
      (b[1] - a[1]) / Math.hypot(dx, dz),
    ]
  }
  return { rail, pose }
}

export function service(guide: Guide, side: number, first = false) {
  const { rail, pose } = track(guide, side)
  const rng = random((guide.seed + side * 72539) >>> 0)
  const visits = new Map(guide.stations.map((s) => [s.distance, s.stop]))
  const route = rail.filter(
    (p) => p.d >= guide.stations[0].distance && p.d <= guide.stations.at(-1)!.distance,
  )
  for (const p of route) if (visits.has(p.d)) p.speed = 0
  const dir = -side
  if (dir < 0) route.reverse()
  const acceleration = 0.982
  const limit = (a: (typeof route)[number], b: typeof a) =>
    Math.sqrt(a.speed * a.speed + 2 * acceleration * Math.abs(b.m - a.m))
  for (let i = 1; i < route.length; i++)
    route[i].speed = Math.min(route[i].speed, limit(route[i - 1], route[i]))
  for (let i = route.length - 2; i >= 0; i--)
    route[i].speed = Math.min(route[i].speed, limit(route[i + 1], route[i]))

  const calls: { stop: number; centre: number; dwell: number }[] = []
  const legs: { start: number; end: number; from: number; v: number; a: number }[] = []
  let period = 0
  const cycle = [...route, ...route.slice(0, -1).reverse()]
  for (let i = 1; i < cycle.length; i++) {
    const a = cycle[i - 1],
      b = cycle[i],
      stop = visits.get(a.d)
    if (stop !== undefined) {
      const dwell = 16.31 + 6.67 * rng()
      calls.push({ stop, centre: period + dwell * 0.5, dwell })
      period += dwell
    }
    const sign = Math.sign(b.m - a.m)
    const duration = (2 * Math.abs(b.m - a.m)) / (a.speed + b.speed)
    legs.push({
      start: period,
      end: period + duration,
      from: a.m,
      v: sign * a.speed,
      a: (sign * (b.speed - a.speed)) / duration,
    })
    period += duration
  }
  // Start the first service from the central station. All other lines use
  // independent dispatch times. There are no stateful frame integrators.
  const phase = first ? calls[Math.floor(guide.stations.length * 0.5)].centre : period * rng()
  for (const call of calls) call.centre -= phase
  const metres = (time: number) => {
    const t = time + phase - Math.floor((time + phase) / period) * period
    let lo = 0,
      hi = legs.length - 1
    while (lo < hi) {
      const k = (lo + hi) >> 1
      if (legs[k].end < t) lo = k + 1
      else hi = k
    }
    const leg = legs[lo],
      dt = Math.max(0, t - leg.start)
    return leg.from + dt * (leg.v + 0.5 * leg.a * dt)
  }
  const positions: Pose[] = new Array(cars)
  let now = NaN,
    stroke = 0,
    slide = 0
  const arrive = (time: number) => {
    if (now === time) return
    now = time
    // Filter the acceleration break at the brake-to-park handoff. Doors
    // remain latched for a further half second after the ramp settles.
    const m = 0.25 * (metres(time - 0.48) + 2 * metres(time) + metres(time + 0.48))
    for (let j = 0; j < cars; j++) {
      const facing = j === cars - 1 ? -dir : dir
      positions[j] = pose(m + dir * (2 - j) * pitch, facing)
    }
    stroke = slide = 0
    for (const { centre, dwell } of calls) {
      const t = 0.5 * dwell - Math.abs(relativeTime(time, centre, period))
      if (t <= 1.041) continue
      stroke = 0.176 * ease((t - 1.041) / 0.491)
      slide = 1.128 * ease((t - slideStart) / slideDuration)
      break
    }
  }
  const body: Motion[] = Array.from({ length: cars }, (_, i) => (time: number) => {
    arrive(time)
    return positions[i]
  })
  const doors = [-1, 1].map((hand) =>
    body.map((at, j): Motion => (time) => {
      const [x, y, z, turn = 0, , , , , grade = 0] = at(time)
      const tail = j === cars - 1
      const yaw = turn + (tail ? 2 : 0),
        slope = tail ? -grade : grade
      const a = yaw * 0.5 * Math.PI,
        c = Math.cos(a),
        s = Math.sin(a)
      // The door is a separate rigid body on the car. Its suspension
      // follows the full pitch of the body, including on a downgrade.
      return [
        x + c * stroke + s * hand * slide,
        y,
        z - s * stroke + c * hand * slide,
        yaw,
        1,
        1,
        1,
        0,
        slope,
      ]
    }),
  )
  // At each terminus the driver changes cabs in the middle of the
  // dwell. Neither the coach order nor the doors turn around.
  const depart = calls[0].centre
  const returnAt = calls[guide.stations.length - 1].centre - depart
  const cab =
    (leading: boolean): Motion =>
    (time) => {
      const offset = time - depart
      const outbound = offset - Math.floor(offset / period) * period < returnAt
      return body[outbound === leading ? 0 : cars - 1](time)
    }
  return { side, calls, period, body, doors, head: cab(true), tail: cab(false) }
}
