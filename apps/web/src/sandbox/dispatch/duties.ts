import { random } from '../land/field'
import { entrances } from '../districts/entrances'
import type { Motion, Pose } from '../port/fabrication'
import { timetable, type Checkpoint, type Circuit } from '../port/schedule'

// Store service calls against the actual pose function used by the draw
// batch. Readers, transfer lanes and replay can share its exact clock.
export type Call = { pose: Pose; centre: number; dwell: number }
type Duty = { period: number; calls: Call[]; lane: number }
const duties = new WeakMap<Motion, Duty>()
export function dutyOf(at: Motion) {
  return duties.get(at)
}

/** Positive toward departure. The signed difference wraps into the
 * nearest service interval so sweep and dwell checks survive a seek. */
export function relativeTime(t: number, centre: number, period: number) {
  return t - centre - Math.round((t - centre) / period) * period
}

/** Spacing is measured in time, through the slowest part of the route.
 * Give each driver the required braking gap first. Distribute surplus
 * time in bunches, with longer gaps between the shifts that leave a dock. */
export function releases(period: number, count: number, minimum: number, seed: number) {
  const excess = period - minimum * count
  if (excess < 0) throw new RangeError('Too many vehicles to clear a service stop')
  const rng = random(seed)
  const weights = Array.from({ length: count }, () => 0.03 + rng() ** 3.8)
  const total = weights.reduce((a, b) => a + b, 0)
  let offset = rng() * minimum
  return weights.map((w) => {
    const arrival = offset
    offset += minimum + (excess * w) / total
    return arrival
  })
}

// A pose and its mobile light/projector share one evaluation. The
// odometer also follows the same acceleration, braking and dwell pieces.
export function vehicle(
  clock: ReturnType<typeof timetable>,
  direction: number,
  offset: number,
  lane: number,
) {
  let last = NaN
  let p: Pose
  const at: Motion = (seconds) => {
    if (last !== seconds) {
      last = seconds
      p = clock.at(direction * seconds + offset)
      if (direction < 0) p[3] = (p[3] ?? 0) + 2
    }
    return p
  }
  const calls = clock.visits
    .filter((v) => v.checkpoint.dwell)
    .map(({ arrival, departure }) => {
      const centre = direction * ((arrival + departure) / 2 - offset)
      return { pose: at(centre), centre, dwell: departure - arrival }
    })
  duties.set(at, { period: clock.period, lane, calls })
  return { at, offset, odometer: clock.wheels(direction, offset) }
}

type Leg = Checkpoint['leg']
// Name a stop by a survey coordinate (x on cross lanes, z on long
// lanes). The stop plate and the schedule use the same centre mark.
function along(c: Circuit, leg: Leg, coordinate: number) {
  const h = leg % 2 ? c.width : c.depth
  const delta = coordinate - (leg % 2 ? c.x : c.z)
  return h - c.radius + (leg === 0 || leg === 3 ? delta : -delta)
}

function weighIn(
  c: Circuit,
  speed: number,
  count: number,
  direction: number,
  lane: number,
  receive: [Leg, number],
  release: [Leg, number],
  seed: number,
) {
  // Operators spend a different fraction of their shift at intake
  // and release. Match round-trip times so nobody catches a leader,
  // even after a seek by thousands of laps. The longest possible
  // shared stop is 1.54 + 2 * 0.36 seconds, including arrival skew.
  // With a = 2.26 m/s², a*(headway - stop)^2/4 leaves >19 m.
  const profiles = [-0.36, -0.13, 0.16, 0.36].map((bias) =>
    timetable(c, speed, [
      { leg: receive[0], at: along(c, ...receive), speed: 0, dwell: 1.54 + bias },
      { leg: release[0], at: along(c, ...release), speed: 0, dwell: 1.54 - bias },
    ]),
  )
  const pick = random(seed + 493)
  return releases(profiles[0].period, count, 8.16, seed).map((offset) =>
    vehicle(profiles[Math.floor(pick() * profiles.length)], direction, offset, lane),
  )
}

export function rangeShift(c: Circuit, lane: number) {
  // West and east lift transfer, bonded sheds and two runway collectors.
  // The long lanes stop beside the actual deployment quays.
  const orders: [number, number, [Leg, number], [Leg, number]][] = [
    [12.38, 12, [0, 399], [2, 441]],
    [17.41, 11, [1, 934], [3, 1040]],
    [9.64, 14, [0, -320], [2, -272]],
    [12.283, 29, [0, -526], [2, 541]],
    [14.338, 25, [0, 531], [2, -493]],
  ]
  const [speed, count, a, b] = orders[lane]
  return weighIn(c, speed, count, 1, lane, a, b, 70831 + 1071 * lane)
}

export function copperShift(c: Circuit, speed: number, count: number, direction: number, lane: number) {
  if (lane === 2) {
    // The main haul road has priority. Slow through all sixteen surveyed
    // junctions. Connecting shuttles are released only into measured gaps.
    const crossings = entrances('badlands').map(([x, z, u, v]): Checkpoint => {
      const leg = u > 0 ? 0 : v > 0 ? 1 : u < 0 ? 2 : 3
      return { leg, at: along(c, leg, u ? z : x), speed: 11.7 }
    })
    const clock = timetable(c, speed, crossings)
    return releases(clock.period, count, 5.61, 23951).map((offset) =>
      vehicle(clock, direction, offset, lane),
    )
  }
  const a: [Leg, number] = lane === 3 ? [0, -162] : [0, lane ? -824 : 249]
  const b: [Leg, number] = lane === 3 ? [3, 1017] : [2, lane ? -186 : 133]
  return weighIn(c, speed, count, direction, lane, a, b, 7182 + 419 * lane)
}
