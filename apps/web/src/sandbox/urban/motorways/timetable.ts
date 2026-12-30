import { expressPlates } from '../../citykit/mobility/workshop/identity.ts'
import { bank, stroke, pocket } from '../../citykit/lifts/survey.ts'
import { cycle, stop, handover, type Carry, type Cycle } from '../../citykit/lifts/ride.ts'
import type { Interchange } from '../../citykit/orbits/interchange'
import type { Eye } from '../../metropolis/intercity'
import type { Capital } from '../chart'
import type { Streets } from '../batches'
import type { Passing } from '../carriageways/dispatch'
import { trusses, type Road } from './section.ts'

export const pitch = 3.76
export const first = 2.42
export const door = 11.6

const sill = stroke + pocket
function ease(u:number) {
  const t = Math.min(1, Math.max(0, u))
  return t*t*(3-2*t)
}

// Support under an axle in the local +X frame of the nearest portal.
// Seat both shoulders at the high-detail steel datum even when the narrow
// returns are culled. The run-in leaves >=95 mm beyond either plate for
// a tyre's contact patch and its remaining arc at a grade discontinuity.
function tread(x:number,lift:boolean,lower:boolean) {
  if (lower) return .0035 * ease((sill + .42 - x) / .46)
  const detector = .0036 * ease((.94 - Math.abs(x-door-1.338)) / .5)
  if (!lift) return detector
  if (x < sill) return .0035 + .0025 * ease((x - sill + .47) / .41)
  return Math.max(detector, .006 * ease((sill + .75 - x) / .48))
}

// The body origin is 10 mm forward of the wheelbase midpoint. Support
// both axles on their own measurements to avoid a whole-car hop when
// only one tyre pair is on the detector. Shared by forward/reverse lifts
// and ordinary through journeys. Reserved orbital exchanges own their
// own pitch and datum continuously from lift to ring.
export function axleSeat(p:{y:number;grade:number},id:number,x:number,sign:number,lift:boolean,lower=false){
  if(id!==0 && id!==4){
    p.y += .014
    return 0
  }
  // A 343 mm radius, 146 mm tread and 11.9 mm deflection give a
  // 179 mm chord. Even the coarsest 12-pitch wheel keeps a land in
  // contact across its 11.69 mm sagitta. The extra 0.4 mm protects
  // the floor from fp32 error on the high decks.
  const deflection = .0119
  p.y += .0004 - deflection
  if (x >= 16) return deflection
  const rear=tread(x - 1.51*sign,lift,lower)
  const front=tread(x + 1.49*sign,lift,lower)
  p.grade=(front-rear)/3
  p.y += rear + 1.51*p.grade
  return deflection
}

// A journey is addressed by its dispatch slot, not a looping model.
// Random access lets every visit, including time skips, see the same
// doors open on the same vehicles without replaying the city clock.
function mix(k: number) {
  k = Math.imul(k ^ (k >>> 15), 0x2c1b3c6d)
  k = Math.imul(k ^ (k >>> 12), 0x297a2d39)
  return ((k ^ (k >>> 15)) >>> 0) / 4294967296
}

function duty(length: number, hand: number, lane: number, seed: number, clock?: Cycle) {
  const berth = clock ? stroke : 4.56
  const creep = clock ? 0 : 4.5
  const run = length - berth * 2
  const accel = 1.22 + 0.45 * mix(seed + 6)
  const speed = Math.min(26.4 + mix(seed) * 5 - lane * 4.02, Math.sqrt(accel * run + creep * creep))
  const easing = (speed - creep) / accel
  const duration = run / speed + easing * (1 - creep / speed)
  // ±1.25 s dispatch jitter, at least 5.46 seconds between occupied
  // elevators. The narrowest headway is at the two loading gates.
  const period = clock?.period ?? 7.96 + 1.79 * mix(seed + 7)
  const phase = mix(seed + 3) * period
  return { hand, lane, speed, accel, easing, duration, run, seed, period, phase, clock, berth, creep }
}

export function route(city: Capital, road: Road) {
  const [x, y, z, id] = road[0]
  const w = city.wards[id - 1]
  const c = w[6],
    s = w[7]
  const { intervals, panels } = trusses(road)
  const length = intervals[intervals.length - 1]
  const end = road[road.length - 1]
  const dx = end[0] - x,
    dz = end[2] - z
  const half = (dx * c - dz * s) * 0.5,
    width = Math.abs(dx * s + dz * c) * 0.5 + 29
  const lifts = bank(city, road)
  const clock = lifts ? cycle(lifts) : undefined
  const lanes = []
  for (const hand of [-1, 1])
    for (let lane = 0; lane < 3; lane++) {
      const seed = Math.imul((id ^ w[11]) + lane * 1024 + hand, 0x689fcb6d)
      lanes.push(duty(length, hand, lane, seed, lane === 2 ? clock : undefined))
    }
  return { road, lifts, intervals, panels, length, lanes, c, s, x: x + dx / 2, y, z: z + dz / 2, half, width }
}
export type Route = ReturnType<typeof route>
export type Doors = (a: number, b: number, c: number, s: number, y: number, lift: number) => void

function activity(t: number, hold: number) {
  if (t <= 0 || t >= hold) return 0
  const f = Math.min(1, t / 0.575, (hold - t) / 0.86)
  return f * f * (3 - 2 * f)
}

function position(path: Route, d: number, hand: number, offset: number, y: number, wheel: number) {
  const { intervals, road, c, s } = path
  let lo = 0,
    hi = intervals.length - 1
  while (lo + 1 < hi) {
    const k = (lo + hi) >>> 1
    if (intervals[k] < d) lo = k
    else hi = k
  }
  const a = road[lo],
    b = road[hi],
    len = intervals[hi] - intervals[lo]
  const t = (d - intervals[lo]) / len
  const x = a[0] + (b[0] - a[0]) * t + s * offset,
    z = a[2] + (b[2] - a[2]) * t + c * offset
  // Ease the steering across each joint, including the entrance to the S.
  const i = lo > 0 && t < 0.5 ? lo - 1 : lo
  const j = hi < road.length - 1 && t >= 0.5 ? hi + 1 : hi
  const u = road[i],
    v = road[i + 1],
    r = road[j - 1],
    q = road[j]
  const da = intervals[i + 1] - intervals[i],
    db = intervals[j] - intervals[j - 1]
  const tx = (v[0] - u[0]) / da,
    tz = (v[2] - u[2]) / da
  const ux = (q[0] - r[0]) / db,
    uz = (q[2] - r[2]) / db
  // Use distance here, not a fraction of this chord. One straight
  // approach can be half a kilometre, a single bend cut only 30 m.
  const blend = Math.min(16, Math.min(da, db) * 0.5)
  const f =
    t < 0.5
      ? Math.min(1, 0.5 + (t * len) / (2 * blend))
      : Math.max(0, 0.5 - ((1 - t) * len) / (2 * blend))
  const a1 = tx + (ux - tx) * f,
    a2 = tz + (uz - tz) * f
  const h = hand / Math.hypot(a1, a2)
  const dx = a1 * h,
    dz = a2 * h
  // Heading relative to the avenue, unwrapped across the world's ±π seam.
  const yaw = Math.atan2(a1 * s + a2 * c, a1 * c - a2 * s) * -1
  const bend = f <= 0 || f >= 1 ? 0 : (hand * (ux * tz - uz * tx)) / (2 * blend)
  return { x, z, dx, dz, yaw, bend, y, wheel, chord: hi, grade: 0, signal: 0, brake: 0, airSpeed: 0 }
}

function model(lane: number, key: number) {
  const r = mix(key)
  if (lane === 0) return r < 0.55 ? 0 : 4
  if (lane === 1) return r < 0.39 ? 0 : r < 0.69 ? 4 : r < 0.92 ? 3 : 2
  return r < 0.3 ? 2 : r < 0.63 ? 5 : r < 0.81 ? 3 : r < 0.9 ? 4 : 0
}

/** Vehicle and plate issued by an outside-lane loading gate. */
export function registration(seed:number,slot:number) {
  const key=seed+Math.imul(slot,0x9e3779b9)
  return {id:model(2,key+3),number:1+Math.floor(mix(key+2)*expressPlates)}
}

export function departures(paths: Route[], streets: Pick<Streets, 'visible'>, shutter: Doors, carrier?: Carry, links?:Interchange) {
  const traffic: Passing[] = []
  return (time: number, eye: Eye) => {
    traffic.length = 0
    if (!Number.isFinite(time + eye.x + eye.y + eye.z)) return traffic
    for (const path of paths) {
      const { c, s, x, y, z, half, width, road } = path
      const a = eye.x - x,
        b = eye.z - z
      if (
        Math.abs(a * c - b * s) > half + 1650 ||
        Math.abs(a * s + b * c) > width + 1650 ||
        Math.abs(eye.y - y) > 1650
      )
        continue
      const drop = path.lifts ? .5 * Math.max(path.lifts[0].rise, path.lifts[1].rise) : 0
      if (!streets.visible(x, y - drop, z, Math.hypot(half + width, drop))) continue
      for (const lane of path.lanes) {
        const { hand, seed, speed, accel, easing, duration, run, phase, period, clock, berth, creep } = lane
        const offset = hand * (first + pitch * lane.lane)
        const transfer = clock ? links?.host.get(lane) : undefined
        const now = time + phase,
          lo = Math.floor((now - duration - 1.25) / period),
          hi = Math.floor((now + 1.25) / period)
        let outgoing = 0,
          incoming = 0
        for (let slot = lo; slot <= hi; slot++) {
          const key = seed + Math.imul(slot, 0x9e3779b9)
          if (!clock && mix(key) < 0.16) continue
          const raw = now - slot * period - (clock ? 0 : 2.5 * (mix(key + 17) - 0.5))
          const margin = clock ? handover : 0
          if (raw < -margin || raw > duration + margin) continue
          const t = Math.min(duration, Math.max(0, raw))
          const hold = clock ? 4.7 : 3
          if (t < hold) outgoing = activity(t, hold)
          if (duration - t < hold) incoming = activity(duration - t, hold)
          const remaining = duration - t
          const trip = transfer?.(slot,time,t)
          if (trip) {
            const {driver,distance,wheel,brake,signal} = trip
            const d = berth + (hand > 0 ? distance : run - distance)
            const p = trip.p ?? position(path,d,hand,offset,y+.014,wheel)
            if (!trip.p) { p.brake=brake; p.signal=signal; p.airSpeed=trip.airSpeed??0 }
            const range = (p.x-eye.x)**2+(p.y-eye.y)**2+(p.z-eye.z)**2
            // Identical visibility on both sides of the ownership change.
            if (range <= (trip.p ? 1625 : 1650)**2 && (range <= 75**2 || streets.visible(p.x,p.y+1,p.z,6)))
              traffic.push({ id:driver.id, number:driver.number, range, p })
            continue
          }
          const near = Math.min(t, remaining)
          let airSpeed = near < easing ? creep + accel * near : speed
          let reach =
            near < easing
              ? near * (creep + accel * 0.5 * near)
              : speed * near - (speed - creep) * easing * 0.5
          // Independent throttle variation without a pass. Only applied in
          // clear cruise, limited to 9.6 m so adjacent slots cannot converge.
          if (near > easing) {
            const k = Math.min(1, (near - easing) / 12)
            const phase = (Math.PI * (near - easing)) / (duration * 0.5 - easing)
            const wave = Math.sin(phase), scale = mix(key + 1) - 0.5, envelope = k*k*(3-2*k)
            reach += envelope * wave * scale * 19.2
            airSpeed += (envelope * Math.cos(phase)*Math.PI/(duration*.5-easing) +
              .5*k*(1-k)*wave) * scale * 19.2
          }
          const wheel = t < remaining ? reach : run - reach
          const d = berth + (hand > 0 ? wheel : run - wheel)
          const id = model(lane.lane, key + 3)
          const p = position(path,d,hand,offset,y,wheel)
          const firstEnd = d < path.length * .5
          const deflection = axleSeat(p,id,firstEnd ? d : path.length-d,firstEnd ? hand : -hand,!!clock)
          const range = (p.x - eye.x) ** 2 + (p.y - eye.y) ** 2 + (p.z - eye.z) ** 2
          if (range > 1650 ** 2 || (range > 75 ** 2 && !streets.visible(p.x, y + 1, p.z, 5))) continue
          p.airSpeed = airSpeed
          p.brake = remaining < easing ? Math.min(1, easing - remaining) : 0
          // Keep all four corners away from steel approach aprons,
          // transfer grades and the rows of studs between traffic lanes.
          // A straight chord can be skewed relative to the lane grid.
          let contactBed = 0
          if (range < 36 ** 2 && deflection === .0119 && !p.grade) {
            const i = p.chord, a = road[i - 1], b = road[i]
            const shear = (b[0] - a[0]) * s + (b[2] - a[2]) * c
            if (Math.abs(shear) <= .003) {
              const margin = Math.min(d - path.intervals[i - 1], path.intervals[i] - d)
              contactBed = ease(Math.min((Math.min(d, path.length - d) - 22) / 10,
                (margin - 4) / 6, (.016 - Math.abs(p.dx * s + p.dz * c)) / .012,
                (.002 - Math.abs(p.bend)) / .0015))
            }
          }
          traffic.push({
            id, deflection, contactBed,
            number: 1 + Math.floor(mix(key + 2) * expressPlates),
            range,
            p,
          })
        }
        for (const end of [-1, 1]) {
          const [u, , v] = road[end === 1 ? 0 : road.length - 1]
          if (clock && carrier) {
            // An outer lane is served by one reciprocating deck. The same
            // slot number controls the vehicle on the lift and on the road.
            // Evaluate the destination in reverse to give both gates the
            // same safe dwell after the wheels leave the sill.
            const outward = end === hand
            const age = outward ? now : duration - now
            const { drop, loaded, retreat, airSpeed } = stop(clock, end === 1, age)
            const base = y - drop
            const x0 = u + c * end * stroke + s * offset
            const z0 = v - s * end * stroke + c * offset
            if ((x0-eye.x)**2+(z0-eye.z)**2+(base-eye.y)**2 < 1650**2) {
              if (streets.visible(x0,base,z0,5)) carrier(x0,z0,c*end,s*end,base)
              if (loaded) {
                const slot = (outward ? 1 : -1) * (Math.floor(age/period) + 1)
                const key = seed + Math.imul(slot, 0x9e3779b9)
                const trip = transfer?.(slot,time,outward ? 0 : duration)
                const x = x0+c*end*retreat, z = z0-s*end*retreat
                const id = trip?.driver.id ?? model(lane.lane, key + 3)
                const p = { x, z, y:base, dx:hand*c, dz:-hand*s, yaw:0, bend:0,
                  grade:0, signal:0, brake:1, airSpeed, wheel:(trip?.wheel ?? (outward ? 0 : run)) + (outward ? retreat : -retreat) }
                const deflection = trip ? 0 : axleSeat(p,id,stroke+retreat,outward?1:-1,true,true)
                if (trip) p.y += .014
                const range = (x-eye.x)**2+(z-eye.z)**2+(p.y-eye.y)**2
                if (streets.visible(x,base+1,z,5)) traffic.push({
                  id, deflection,
                  number: trip?.driver.number ?? 1 + Math.floor(mix(key + 2) * expressPlates),
                  range,
                  p,
                })
              }
            }
          }
          const east = u + c * end * door + s * offset,
            south = v - s * end * door + c * offset
          if ((eye.x - east) ** 2 + (eye.z - south) ** 2 + (eye.y - y) ** 2 > 940 ** 2) continue
          if (streets.visible(east, y + 3, south, 6))
            shutter(east, south, c * end, s * end, y, end === hand ? outgoing : incoming)
        }
      }
    }
    return traffic
  }
}
