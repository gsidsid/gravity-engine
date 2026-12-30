import { random } from '../../land/field'
import { type Corridor, type Waypoint, lane } from './plan'
import { spec, axles, family } from '../fleet/schedule'
import type { Ward } from '../chart'
import { cycle, green, amber, phase, walkTime } from '../signals/cycle'

const tau = 2 * Math.PI
const crossing = 1,
  shelter = 2,
  lift = 3,
  turn = 4,
  shift = 5,
  exit = 6,
  pullingIn = 7,
  merging = 8
type Course = ReturnType<typeof course>
type Schedule = ReturnType<typeof schedule>
export type Driver = { time: number; trip: Schedule; period: number }
export type State = {
  x: number
  y: number
  z: number
  dx: number
  dz: number
  grade: number
  wheel: number
  /** Speed at this instant in metres per second, including the route clock. */
  airSpeed?: number
  yaw: number
  bend: number
  signal: number
  brake: number
}

// A roll-on lift is too narrow for a continuous U-turn. Two forward arcs
// with a backing arc between them finish parallel to the far lane. At each
// gear change the body heading remains fixed while the axles change lock.
function returnTrip(a: Waypoint, id: number, add: (p: Waypoint, gear: number, mark: number) => void) {
  const radius = spec[id][3] + 0.041
  const angle = Math.acos(0.5 * (1 - lane / radius))
  let theta = 0,
    along = 0,
    across = 0
  for (const [gear, end] of [
    [1, angle],
    [-1, Math.PI - angle],
    [1, Math.PI],
  ]) {
    const n = Math.ceil(((end - theta) * radius) / 0.63)
    const start = theta
    for (let i = 1; i <= n; i++) {
      const t = start + ((end - start) * i) / n
      along += gear * radius * (Math.sin(t) - Math.sin(theta))
      across += gear * radius * (Math.cos(t) - Math.cos(theta))
      const c = Math.cos(t),
        s = Math.sin(t)
      add(
        {
          x: a.x + a.dx * along - a.dz * across,
          z: a.z + a.dz * along + a.dx * across,
          y: a.y,
          dx: c * a.dx + s * a.dz,
          dz: c * a.dz - s * a.dx,
          limit: gear < 0 ? 1.55 : 2.51,
        },
        gear,
        i === n ? (end === Math.PI ? exit : shift) : turn,
      )
      theta = t
    }
  }
}

// Geometry, turn pockets and reservation ranges are identical for all
// drivers of one vehicle class. Keep them once per route and class.
// Use local coordinates even when the nearest city is 100 km from port.
function course(roads: Waypoint[][], id: number, calling: boolean) {
  const points: Waypoint[] = [],
    modes: number[] = [],
    gears: number[] = []
  const push = (p: Waypoint, gear: number, mode: number) => {
    points.push(p)
    gears.push(gear)
    modes.push(mode)
  }
  const legs: [number, number][] = []
  for (const road of roads) {
    if (!points.length) push(road[0], 1, exit)
    const start = points.length - 1
    let served = false
    for (let i = 1; i < road.length; i++) {
      const p = calling ? road[i] : (road[i].through ?? road[i])
      const stop = p.halt === 'shelter'
      const blink = p.through ? (served ? merging : pullingIn) : 0
      push(
        p,
        1,
        i === road.length - 1 ? lift : p.halt === 'crossing' ? crossing : stop ? shelter : blink,
      )
      if (stop) served = true
      else if (!p.through) served = false
    }
    legs.push([start, points.length - 1])
    returnTrip(road.at(-1)!, id, push)
  }
  const n = points.length,
    channel = () => new Float32Array(n)
  const x = channel(),
    y = channel(),
    z = channel(),
    dx = channel(),
    dz = channel(),
    yaw = channel(),
    limit = channel()
  // This class shares its course across the compact register. Distances
  // beyond sixteen metres carry full support. Round down so interpolation
  // can never extend the flat portion over a break in the grade.
  const bearing = family[id] === 0 ? new Uint8Array(n) : undefined
  const origin = points[0],
    gear = Int8Array.from(gears),
    mode = Uint8Array.from(modes)
  const distance = new Float64Array(n),
    wheel = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const p = points[i]
    x[i] = p.x - origin.x
    y[i] = p.y - origin.y
    z[i] = p.z - origin.z
    dx[i] = p.dx
    dz[i] = p.dz
    limit[i] = p.limit
    if (bearing) bearing[i] = Math.min(255, 16 * (p.flatRun ?? 0))
    const angle = Math.atan2(p.dx, p.dz)
    yaw[i] = angle + (i ? tau * Math.round((yaw[i - 1] - angle) / tau) : 0)
    if (!i) continue
    const a = points[i - 1],
      dist = Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z)
    distance[i] = distance[i - 1] + dist
    wheel[i] = wheel[i - 1] + gear[i] * dist
  }
  // Reserve overlapping cells along each lane. Cell centres are at most
  // 4.8 m apart, leaving >9 m even at the narrowest seam. Additional
  // reservations own each turn pocket and its approaches until clear.
  const claims = new Uint32Array(2 * (roads[0].length + roads[1].length + 2))
  let j = 0
  for (const [k, [from, to]] of legs.entries()) {
    let left = from,
      right = from
    for (let i = from; i <= to; i++) {
      while (left < i && distance[i] - distance[left + 1] >= 7) left++
      while (right < to && distance[right] - distance[i] < 7) right++
      claims[j++] = left
      claims[j++] = right
    }
    const [a, b] = legs[1 - k]
    left = to
    right = a
    while (left > from && distance[to] - distance[left] < 14) left--
    while (right < b && distance[right] - distance[a] < 14) right++
    claims[j++] = left
    claims[j++] = right
  }
  return { x, y, z, dx, dz, yaw, gear, distance, wheel, limit, mode, origin, claims, bearing }
}

// Envelope speeds vary by duty and driver. Keep a reusable dry run, then
// apply the actual crossing calls and release times for each proposed slot.
function profile(track: Course, id: number, seed: number, number: number) {
  const rnd = random(seed)
  const { distance, mode, limit } = track
  const n = distance.length
  const free = new Float32Array(n),
    stand = new Float32Array(n)
  const pace = [0.904, 0.786, 0.817, 0.874, 0.881, 0.829][id] + 0.136 * rnd()
  const pull = [1.82, 1.31, 1.29, 1.44, 1.71, 1.26][id] + 0.42 * rnd()
  const brake = [2.19, 1.96, 1.89, 2.07, 2.13, 1.91][id] + 0.53 * rnd()
  const busy = family[id] === 2 || id === 3
  let stretch = 0.93 + 0.11 * rnd()
  for (let i = 0; i < n; i++) {
    if (mode[i] === lift) stand[i] = (busy ? 6.25 : 3.46) + rnd() * (busy ? 7 : 4)
    else if (mode[i] === shelter) stand[i] = id === 3 ? 4.17 + rnd() * 6.81 : 2.27 + rnd() * 3.85
    else if (mode[i] === shift) stand[i] = 0.66 + rnd() * 0.84
    else if (mode[i] === exit) stand[i] = 0.31 + rnd() * 0.27
    else if (mode[i] === crossing) stretch = 0.91 + 0.14 * rnd()
    if (!stand[i] && i)
      free[i] = Math.min(
        limit[i] * Math.min(1, pace * stretch),
        Math.sqrt(free[i - 1] ** 2 + 2 * pull * (distance[i] - distance[i - 1])),
      )
  }
  for (let i = n - 2; i >= 0; i--)
    free[i] = Math.min(
      free[i],
      Math.sqrt(free[i + 1] ** 2 + 2 * brake * (distance[i + 1] - distance[i])),
    )
  return {
    track,
    id,
    number,
    free,
    stand,
    pull,
    brake,
    reaction: 0.43 + 0.89 * rnd(),
    split: 0.47 + 0.06 * rnd(),
  }
}

/** Propagate one stop back to braking distance, then accelerate back onto
 * the free-running profile. Nothing ahead of that braking zone moves. */
function schedule(
  plan: ReturnType<typeof profile>,
  clocks: number[],
  start: number,
  period = 0,
  share = plan.split,
  cruise = 1,
) {
  const { track, id, number, pull, brake, reaction } = plan
  const { mode, distance } = track
  const n = distance.length
  const speed = plan.free.slice(),
    dwell = plan.stand.slice(),
    arrival = new Float64Array(n)
  if (cruise < 1)
    for (let i = 1; i < n; i++) if (speed[i] > 5.4) speed[i] = 5.4 + (speed[i] - 5.4) * cruise
  const travel = (j: number) =>
    arrival[j - 1] + dwell[j - 1] + (2 * (distance[j] - distance[j - 1])) / (speed[j - 1] + speed[j])
  let post = 0,
    lastCall = 0,
    terminal = 0,
    recovery = 0,
    longest = 0
  for (let i = 1; i < n; i++) {
    arrival[i] = travel(i)
    if (mode[i] === lift) terminal = i
    if (mode[i] === exit && period) {
      // A driver's layover is on a marked transfer pad. Distribute any
      // recovery time between termini instead of stretching the motion.
      const target = i === n - 1 ? period : period * share
      const slack = target - arrival[i]
      if (slack > 0) {
        recovery += slack
        longest = Math.max(longest, slack)
        dwell[terminal] += slack
        for (let j = terminal + 1; j <= i; j++) arrival[j] += slack
        arrival[i] = target
      }
    }
    if (mode[i] !== crossing) continue
    const offset = clocks[post++]
    const pass = phase(start + arrival[i] + offset)
    if (pass >= green && pass < amber - 0.54) {
      lastCall = i
      continue
    }
    speed[i] = 0
    let k = i
    while (k > lastCall) {
      const v = Math.sqrt(speed[k] ** 2 + 2 * brake * (distance[k] - distance[k - 1]))
      if (speed[k - 1] <= v) break
      speed[--k] = v
    }
    for (let j = k; j <= i; j++) arrival[j] = travel(j)
    const at = phase(start + arrival[i] + offset)
    const wait = at < green ? green - at : at + reaction < amber - 0.54 ? 0 : cycle + green - at
    dwell[i] = reaction + wait
    for (let j = i + 1; j < n; j++) {
      const v = Math.sqrt(speed[j - 1] ** 2 + 2 * pull * (distance[j] - distance[j - 1]))
      if (speed[j] <= v) break
      speed[j] = v
    }
    lastCall = i
  }
  return { track, duration: arrival[n - 1], arrival, dwell, speed, id, number, recovery, longest }
}

/** Claim the overlapping lane cells, including the turn pocket across the
 * clock boundary. Gaps are absolute seconds. Recalculate after each change
 * of dispatch time because the same car can now encounter a different red. */
function separation(a: Schedule, b: Schedule) {
  let gap = 0
  const left = b.track.claims,
    right = a.track.claims
  for (let j = 0; j < left.length; j += 2) {
    const k = right[j + 1]
    const leave = a.arrival[k] + a.dwell[k] + (k < right[j] ? a.duration : 0)
    gap = Math.max(gap, leave - b.arrival[left[j]])
  }
  return gap + 0.91 + (b.number % 19) * 0.032
}


// The cell reservations protect the vehicles. Keep a useful space in the
// controller's green as well. Only check after both physical claims pass.
// Crossings have a stable ordinal but different waypoint indices for the
// compact and truck steering circles on the second half of the lap.
function releaseRoom(drivers: Driver[], offer: Driver, clocks: number[]) {
  const { period, time, trip } = offer
  const occupied = new Uint8Array(clocks.length)
  const calls = new Float64Array(clocks.length)
  let k = 0
  const path = trip.track.mode
  for (let i = path.indexOf(crossing); i >= 0; i = path.indexOf(crossing, i + 1)) {
    calls[k] = clocks[k] + time + trip.arrival[i] + trip.dwell[i]
    k++
  }
  for (const other of drivers) {
    const t = other.trip, road = t.track.mode
    let j = 0
    for (let i = road.indexOf(crossing); i >= 0; i = road.indexOf(crossing, i + 1)) {
      const at = clocks[j] + other.time + t.arrival[i] + t.dwell[i]
      const delta = at - calls[j]
      if (Math.abs(delta - period * Math.round(delta / period)) < 12) return false
      const wave = Math.floor(at / cycle) - Math.floor(calls[j] / cycle)
      if (wave % (period / cycle) === 0 && ++occupied[j] > 1) return false
      j++
    }
  }
  return true
}

// A fast lead vehicle sets a corridor's clock. Slower duties can miss it
// by one red phase, leaving several empty cycles on an otherwise busy
// deck. Offer those holes to through cars. Do not retime a booked duty,
// change the number stream, shorten a claim, or lengthen the lap.
type TurnSlot = { early: number; late: number }
type Opening = { a: Driver; b: Driver; next: number; home: TurnSlot; far: TurnSlot }

// The pad reservation extends over both approach and departure. At the
// home end its left boundary is on the previous lap. A compact needs at
// least 17 s of approach, stop, gear changes and turning, then about 4 s
// to clear the outbound 14 m. These bounds only reject implausible slots.
// The complete time/space reservation below is always authoritative.
function turnSlot(a: Driver, b: Driver, next: number, j: number): TurnSlot {
  const first = a.trip, last = b.trip
  const k = first.track.claims[j + 1]
  const wrap = k < first.track.claims[j] ? a.period : 0
  const out = a.time + first.arrival[k] + first.dwell[k]
  const back = next + last.arrival[last.track.claims[j]] - wrap
  return { early: out + 18, late: back - 4.5 }
}

function* relief(
  drivers: Driver[], count: number, roads: Waypoint[][], courses: Course[],
  clocks: number[], seed: number,
) {
  if (!drivers.length || drivers.length >= count) return
  const period = drivers[0].period
  if (drivers.length * cycle >= period) return
  const farClaim = roads[0].length * 2
  const homeClaim = drivers[0].trip.track.claims.length - 2
  const rnd = random(seed ^ Math.imul(drivers[0].trip.number, 0x719ce47))
  const free: Opening[] = []
  const offer = (a: Driver, b: Driver, next: number) => {
    if (next - a.time < cycle * 1.21) return
    const home = turnSlot(a, b, next, homeClaim)
    if (home.late < home.early) return
    const far = turnSlot(a, b, next, farClaim)
    if (far.late >= far.early) free.push({ a, b, next, home, far })
  }
  for (let i = 0; i < drivers.length; i++) {
    const b = drivers[i + 1]
    offer(drivers[i], b ?? drivers[0], b ? b.time : drivers[0].time + period)
  }
  if (!free.length) return
  const size = ({home,far}: Opening) => Math.min(home.late - home.early, far.late - far.early)
  const slot = ({early,late}: TurnSlot, part: number) => early + (late - early) * part
  yield
  const track = (courses[0] ??= course(roads, 0, false))
  // A fixed work cap makes this independent of frame length. Yield on
  // every proposed run, including rechecks for long terminal recovery.
  let budget = Math.min(10, 2 + Math.ceil(count * .5))
  while (free.length && drivers.length < count && drivers.length * cycle < period && budget > 0) {
    let best = 0
    for (let i = 1; i < free.length; i++) if (size(free[i]) > size(free[best])) best = i
    const {a, b, next, home, far} = free.splice(best, 1)[0]
    let number = 1 + Math.floor(rnd() * 230)
    while (drivers.some(d => d.trip.number === number)) number = 1 + (number % 230)
    const id = rnd() < .54 ? 0 : 4
    yield
    const plan = profile(track, id, Math.floor(rnd() * 0xfffffff), number)
    const off = (rnd() - .5) * .12
    // Centre the first try in *both* terminal openings. A small move at
    // either end can find a different crossing wave if this one overruns.
    for (let attempt = 0; attempt < 3 && budget > 0; attempt++) {
      const part = attempt === 0 ? .5 + off : attempt === 1 ? .17 : .81
      const time = slot(home, part)
      const farTime = slot(far, part)
      const share = Math.min(.65, Math.max(.35, (farTime - time) / period))
      yield
      budget--
      let run = schedule(plan, clocks, time, period, share)
      if (run.duration > period && run.recovery > .01 && budget > 0) {
        // Let the car turn on arrival when holding for the preferred
        // return wave would miss the next departure.
        yield
        budget--
        run = schedule(plan, clocks, time, period, 0)
      }
      if (run.duration > period) continue
      if (run.longest > 17 && budget > 0) {
        yield
        budget--
        const pace = Math.max(.28, 1 - (1.76 * (run.recovery - 7)) / period)
        const easy = schedule(plan, clocks, time, period, share, pace)
        if (easy.duration <= period && easy.longest < run.longest) run = easy
      }
      if (run.longest > 50 || time < a.time + separation(a.trip, run) ||
          time + separation(run, b.trip) > next) continue
      const driver = { time, trip: run, period }
      if (!releaseRoom(drivers, driver, clocks)) continue
      drivers.splice(drivers.indexOf(a) + 1, 0, driver)
      offer(a, driver, time)
      offer(driver, b, next)
      break
    }
  }
}

// Crossing clocks repeat every 67 s. A second run of the same duty can
// therefore serve a missed signal cycle without resampling the road or
// changing the phase of any crossing. Give each vehicle its own registration
// and prove both neighbouring reservations, including the last turn.
function* extraDuty(drivers: Driver[], count: number, clocks: number[], seed: number) {
  if (!drivers.length || drivers.length >= count) return
  const period = drivers[0].period
  if (drivers.length * cycle >= period) return
  const rnd = random(seed ^ Math.imul(drivers[0].trip.number, 0x4a6f35))
  const used = new Set<Float32Array>()
  for (let i = drivers.length - 1; i >= 0 && drivers.length < count && drivers.length * cycle < period; i--) {
    const a = drivers[i], b = drivers[i + 1] ?? drivers[0]
    const end = b.time + (i + 1 === drivers.length ? period : 0)
    const gap = end - a.time
    if (gap < cycle + 24) continue
    const lag = cycle * Math.round(gap / (2 * cycle))
    const first = a.trip.longest < b.trip.longest ? 0 : 1
    for (const edge of [first, 1 - first]) {
      const duty = edge ? b.trip : a.trip
      if (duty.longest > 50 || used.has(duty.speed)) continue
      const time = edge ? end - lag : a.time + lag
      let number = 1 + Math.floor(rnd() * 230)
      while (drivers.some(d => d.trip.number === number)) number = 1 + (number % 230)
      const trip = { ...duty, number }
      yield
      if (time < a.time + separation(a.trip, trip) || time + separation(trip, b.trip) > end) continue
      const driver = { time, trip, period }
      if (!releaseRoom(drivers, driver, clocks)) continue
      drivers.splice(i + 1, 0, driver)
      used.add(trip.speed)
      break
    }
  }
}

const mixes = [
  [0, 4, 0, 1, 4, 3, 4],
  [3, 5, 0, 4, 0, 3, 5],
  [3, 0, 4, 0, 3, 0, 3],
  [2, 1, 5, 4, 2, 1, 2],
]
export function* timetable(wards: Ward[], line: Corridor, roads: Waypoint[][]) {
  const clocks = line.blocks.map(({ ward }) => walkTime(wards[ward], 0))
  clocks.push(...clocks.slice().reverse())
  const lead = wards[line.blocks[0].ward]
  const rnd = random(
    line.seed ^ Math.imul(Math.round(lead[0]), 534799) ^ Math.imul(Math.round(lead[1]), 912787),
  )
  const drivers: Driver[] = [],
    courses: Course[] = []
  const mix = mixes[lead[10] - 4]
  const count = Math.min(24, Math.ceil(line.length / (line.trunk ? 73 : 109) + 0.57 + rnd() * 1.83))
  const epoch = rnd() * cycle
  let period = 0
  for (let i = 0; i < count + 1 && drivers.length < count; i++) {
    const prev = drivers.at(-1)
    let id = mix[Math.floor(rnd() * mix.length)]
    if (prev && id === prev.trip.id && rnd() < 0.83) id = (id + 1 + Math.floor(rnd() * 5)) % 6
    const calling = id === 3 || (id === 0 && rnd() < 0.48)
    const path = (courses[family[id] + 4 * Number(calling)] ??= course(roads, id, calling))
    const plan = profile(path, id, Math.floor(rnd() * 0xfffffff), 1 + Math.floor(230 * rnd()))
    if (!prev) {
      const first = schedule(plan, clocks, epoch)
      period = cycle * Math.ceil((first.duration + 2) / cycle)
      yield
    }
    let time = prev ? prev.time + Math.max(13, (period / count) * (0.21 + rnd() ** 2 * 0.75)) : epoch
    for (let attempt = 0; attempt < 4 && time < epoch + period; attempt++) {
      yield
      let trip = schedule(plan, clocks, time, period)
      if (trip.duration > period) {
        yield
        trip = schedule(plan, clocks, time, period, 0)
      }
      if (trip.duration > period) break
      // Save a long terminal hold by coasting on the open portions of the
      // route. Re-check every light and reservation after that speed change.
      if (trip.longest > 17) {
        yield
        const speed = Math.max(0.23, 1 - (2.55 * (trip.recovery - 10)) / period)
        const easy = schedule(plan, clocks, time, period, plan.split, speed)
        if (easy.duration <= period && easy.longest < trip.longest) trip = easy
      }
      // Never park in the through lane for several minutes just to fit
      // the next slot. On a long route try one final slower duty, or leave
      // the path for a busier vehicle with an actual passenger call.
      if (prev && trip.longest > 50) {
        yield
        const speed = Math.max(0.09, 1 - (4.2 * trip.recovery) / period)
        const local = schedule(plan, clocks, time, period, plan.split, speed)
        if (local.duration <= period && local.longest < trip.longest) trip = local
        if (trip.longest > 50) break
      }
      if (prev) {
        const open = prev.time + separation(prev.trip, trip)
        if (open > time) {
          time = open + 0.11 + 0.73 * rnd()
          continue
        }
        if (time + separation(trip, drivers[0].trip) > epoch + period) break
      }
      drivers.push({ time, trip, period })
      break
    }
  }
  yield* relief(drivers, count, roads, courses, clocks, line.seed)
  yield* extraDuty(drivers, count, clocks, line.seed)
  return drivers
}

// Both tyre contacts sample the surveyed profile independently. Straddling
// the sill pitches the chassis over its wheelbase at the crest and toe.
function pavement({ distance, y }: Course, i: number, d: number) {
  while (i > 0 && distance[i] > d) i--
  while (i + 2 < distance.length && distance[i + 1] < d) i++
  return y[i] === y[i + 1]
    ? y[i]
    : y[i] + ((y[i + 1] - y[i]) * (d - distance[i])) / (distance[i + 1] - distance[i])
}

// Motion is an absolute-time function. Rewind and time warp do not lose
// wheel phase or reset the vehicle on a different side of an intersection.
export function drive({ time, trip, period }: Driver, seconds: number): State & { deflection: number } {
  const { track, duration, speed, arrival, dwell } = trip
  const { x, yaw, z, gear, distance, mode, origin, wheel } = track
  const cycle = (seconds - time) / period
  const lap = Math.floor(cycle)
  const now = (cycle - lap) * duration
  const last = arrival.length - 1
  let i = 0,
    j = last
  while (i + 1 < j) {
    const m = (i + j) >> 1
    if (arrival[m] <= now) i = m
    else j = m
  }
  const dt = now - arrival[i] - dwell[i]
  const span = arrival[j] - arrival[i] - dwell[i]
  const accel = (speed[j] - speed[i]) / span
  const dist = distance[j] - distance[i]
  // Use the same rounded segment time at both ends so that motion is
  // continuous even on the last half-metre of a multi-kilometre run.
  const u = Math.max(0, dt / span)
  const t = (u * (2 * speed[i] + u * (speed[j] - speed[i]))) / (speed[i] + speed[j])
  const blend = t * t * (3 - 2 * t)
  const h = t * (1 - t) * dist * gear[j]
  const along = (pos: Float32Array, delta: Float32Array) =>
    pos[i] + (pos[j] - pos[i]) * blend + h * ((1 - t) * delta[i] - t * delta[j])
  const angle = yaw[i] + (yaw[j] - yaw[i]) * t
  let bend = ((yaw[j] - yaw[i]) * gear[j]) / dist
  if (dt < 0) {
    // Slew the rack at the end of the dwell, never snap between locks
    // while a passenger is boarding or reverse gear is selected.
    const k = i || last
    const hold = ((yaw[k] - yaw[k - 1]) * gear[k]) / (distance[k] - distance[k - 1])
    const s = Math.max(0, 1 + dt / Math.min(0.71, dwell[i]))
    bend = hold + (bend - hold) * s * s * (3 - 2 * s)
  }
  const wheels = axles[trip.id],
    back = wheels[0],
    front = wheels[wheels.length - 1]
  const length = front - back,
    d = distance[i] + dist * t
  const rearY = pavement(track, i, d + back),
    rise = pavement(track, i, d + front) - rearY
  // Same rolling datum as the expressway. Interpolate in metres so a
  // stop on the crossing, or time played backwards, has the same seat.
  // The complete 6.26 m receiver and both wheels leave the knuckle
  // before compression starts. Calling and through paths own this same
  // flat surface. Retain the independent two-axle solution on grades.
  let supported = 0
  const bed = track.bearing
  if (bed && rise === 0) {
    const clear = (bed[i] + t * (bed[j] - bed[i])) / 16
    const f = Math.max(0, Math.min(1, (clear - 4.25) / 7.5))
    supported = f * f * (3 - 2 * f)
  }
  const deflection = .0119 * supported
  const indicator = (k: number) =>
    mode[k] === pullingIn ? -1 : mode[k] >= lift && mode[k] !== exit ? 1 : 0
  const blink = indicator(i) || indicator(j)
  const signal = blink * Math.min(1, Math.max(0, 0.5 + 2.1 * Math.sin(8.2 * seconds + trip.number)))
  return {
    x: origin.x + along(x, track.dx),
    z: origin.z + along(z, track.dz),
    y: origin.y + rearY - (rise * back) / length + .014 - .0136 * supported - deflection,
    deflection,
    grade: rise / Math.sqrt(length * length - rise * rise),
    dx: Math.sin(angle),
    dz: Math.cos(angle),
    yaw: angle + lap * (yaw[last] - yaw[0]),
    bend,
    signal,
    wheel: wheel[i] + dist * gear[j] * t + lap * wheel[last],
    // Differentiate the rounded interpolation above. Dwelling at a light
    // exerts no ram pressure, even on a trip with a long timetable recovery.
    airSpeed: dt < 0 ? 0 : 2 * dist * (speed[i] + u * (speed[j] - speed[i])) /
      (span * (speed[i] + speed[j])) * (duration / period),
    brake: dt < 0 || (!dt && !speed[i]) ? 1 : Math.max(0, Math.min(1, -accel * 0.48)),
  }
}
