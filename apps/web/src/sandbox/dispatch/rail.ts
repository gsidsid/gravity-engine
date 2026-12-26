import { random } from '../land/field'
import { type Pose, type Motion, type Yard } from '../port/fabrication'
import { lines } from './bores'
import { platforms, pitch } from './platforms'

export { lines } from './bores'
import { frost, railStops } from '../port/arcticPlan'
import { length, position } from '../port/schedule'
import { releases, relativeTime } from './duties'
import { carriage, doors } from './rollingStock'

/** One complete operational cycle. Range has terminal reversals and
 * Frost has through platforms. Both clocks are evaluated in metres along
 * a physical rail, with a smooth acceleration ramp and a true dwell.
 * Smoothstep velocity has peak acceleration 1.5 * speed / ramp. */
function workingDay(stations: number[], speed: number, seed: number) {
  const pick = random(seed)
  const calls: { position: number; centre: number; dwell: number }[] = []
  const legs: {
    until: number
    start: number
    from: number
    to: number
    ramp: number
    speed: number
  }[] = []
  let period = 0
  for (let i = 1; i < stations.length; i++) {
    const from = stations[i - 1],
      to = stations[i]
    const d = Math.abs(to - from)
    const dwell = 11.5 + pick() * 10.8
    const peak = Math.min(speed, Math.sqrt((d * 1.23) / 1.5))
    const ramp = (peak * 1.5) / 1.23
    calls.push({ position: from, centre: period + 0.5 * dwell, dwell })
    const start = period + dwell
    period = start + d / peak + ramp
    legs.push({ until: period, start, from, to, ramp, speed: Math.sign(to - from) * peak })
  }
  const rampDistance = (t: number, r: number) => {
    const u = t / r
    return t * u * u * (1 - 0.5 * u)
  }
  const sample = (seconds: number) => {
    const t = seconds - Math.floor(seconds / period) * period
    for (const { until, start, from, to, ramp, speed } of legs) {
      if (t > until) continue
      const dt = t - start
      if (dt <= 0) return from
      if (dt < ramp) return from + speed * rampDistance(dt, ramp)
      if (t > until - ramp) return to - speed * rampDistance(until - t, ramp)
      return from + speed * (dt - 0.5 * ramp)
    }
    return stations[0]
  }
  return { period, calls, sample }
}

type Clock = ReturnType<typeof workingDay>
type Arrival = { centre: number; dwell: number }
export type Train = {
  line: number
  hand: number
  period: number
  calls: Arrival[]
  cars: Motion[]
  exit: [Motion[], Motion[]]
}
function consist(
  line: number,
  hand: number,
  clock: Clock,
  phase: number,
  dir: number,
  count: number,
  locate: (d: number) => Pose,
): Train {
  const { period, calls } = clock
  // One schedule evaluation per train, independent rigid cars over the
  // curves. Each outer cab faces away from the gangway behind it.
  let last = NaN,
    s = 0
  const arrivals = calls.map(({ centre, dwell }) => ({ centre: dir * (centre - phase), dwell }))
  const cars: Motion[] = []
  const exit: [Motion[], Motion[]] = [[], []]
  let stroke = 0,
    slide = 0
  const ease = (t: number) => {
    const v = Math.min(1, Math.max(0, t))
    return v * v * (3 - 2 * v)
  }
  for (let i = 0; i < count; i++) {
    let time = NaN,
      p: Pose
    const tail = i === count - 1
    const car: Motion = (t) => {
      if (time === t) return p
      time = t
      if (last !== t) {
        last = t
        s = clock.sample(t * dir + phase)
        stroke = slide = 0
        for (const call of arrivals) {
          const opening = call.dwell * 0.5 - Math.abs(relativeTime(t, call.centre, period))
          if (opening <= 0.813) continue
          // Unseat the plug fully before traversing the outside skin.
          // The close is the exact reverse. Remain locked after braking
          // and again before the induction motors are allowed to start.
          stroke = 0.176 * ease((opening - 0.813) / 0.48)
          slide = 1.128 * ease((opening - 1.307) / 1.72)
          break
        }
      }
      p = locate(s + dir * pitch * ((count - 1) * 0.5 - i))
      if (dir < 0 !== tail) p[3] = (p[3] ?? 0) + 2
      return p
    }
    cars.push(car)
    for (const j of [0, 1]) {
      exit[j].push((t) => {
        const p = car(t),
          turn = (p[3] ?? 0) + (tail ? 2 : 0)
        if (stroke === 0) return [p[0], p[1], p[2], turn]
        const c = Math.cos(turn * Math.PI * 0.5),
          sn = Math.sin(turn * Math.PI * 0.5),
          dz = j ? slide : -slide
        return [p[0] + stroke * c + sn * dz, p[1], p[2] - stroke * sn + c * dz, turn]
      })
    }
  }
  return { line, hand, period, calls: arrivals, cars, exit }
}

export function rangeTrains() {
  const runs: Train[] = []
  for (const { index, stops, x, z, east, bed } of lines) {
    // Each track has a single double-ended service. The two trains use
    // independent driver changes and full-length terminal to terminal runs.
    const outAndBack = [...stops, ...stops.slice(0, -1).reverse()]
    for (const hand of [-1, 1]) {
      const clock = workingDay(
        outAndBack,
        22.6 + index * 0.4 + hand * 1.3,
        8121 + index * 801 + hand * 367,
      )
      const phase = ((index * 0.413 + 0.17 + (hand > 0 ? 0.51 : 0)) % 1) * clock.period
      const side = hand * 3.79
      const at = (d: number): Pose => [east ? d : x + side, bed, east ? z - side : d, east ? 1 : 0]
      runs.push(consist(index, hand, clock, phase, hand, 3, at))
    }
  }
  return runs
}

export function frostTrains() {
  const { x, z, r, h } = frost.railway
  const runs: Train[] = []
  for (const side of [-1, 1]) {
    const delta = side * 5.82
    const path = { x: 0, z: 0, width: x + delta, depth: z + delta, radius: r + delta, y: h + 0.531 }
    const a = x - r,
      b = z - r,
      arc = (path.radius * Math.PI) / 2
    const stops = railStops
      .map(([u, v]) => {
        if (u === x) return b + v
        if (v === z) return 2 * b + arc + a - u
        if (u === -x) return 2 * (a + b + arc) + b - v
        return 2 * (a + b + arc) + 2 * b + arc + a + u
      })
      .sort((a, b) => a - b)
    const clock = workingDay([...stops, stops[0] + length(path)], 23 + side * 0.86, 1973 + side * 61)
    // Even if the leader is boarding, leave the length of all seven
    // cars, the maximum boarding dwell and both braking ramps clear.
    const phases = releases(clock.period, 8, 73, 16277 + side * 5019)
    for (const phase of phases)
      runs.push(consist(0, side, clock, phase, side, 7, (d) => position(path, d)))
  }
  return runs
}

export function runRail(y: Yard, polar: boolean) {
  platforms(y, polar)
  const roles: Motion[][] = [[], [], []]
  const runs = polar ? frostTrains() : rangeTrains()
  for (const { cars } of runs)
    for (const [i, car] of cars.entries()) roles[i === 0 ? 0 : i === cars.length - 1 ? 2 : 1].push(car)
  for (const [k, tracks] of roles.entries()) {
    const key = (polar ? 'Frost • express ' : 'Express shuttles • ') + k
    const type = k === 1 ? 'saloon' : k === 0 ? 'cab' : polar ? 'tail' : 'reverse'
    y.motion(key, (g) => carriage(g, polar, type, false), ...tracks)
    y.detail(key, (g) => carriage(g, polar, type, true), 112)
  }
  for (const j of [0, 1]) {
    const key = 'Express • platform leaf ' + j
    const hand = j ? 1 : -1
    y.motion(key, (g) => doors(g, polar, hand, false), ...runs.flatMap((run) => run.exit[j]))
    y.detail(key, (g) => doors(g, polar, hand, true), 112)
  }
}
