import { address, type Capital, type Ward } from '../chart'
import { frontage } from './access'
import type { Seat } from '../fittings'
import { setback, type Footprint } from '../pavement/survey'
import { way } from '../pavement/surface'
import { walkTime, walk } from '../signals/cycle'
import { stops } from '../../citykit/population/stops'

export type Seats = readonly Seat[]
export type Trip = {
  x: number
  z: number
  y: number
  dx: number
  dz: number
  length: number
  phase: number
  speed: number
  scale: number
  width: number
  style: number
  pack: boolean
  step: number
  pause: number
  turn: number
  signal?: number
  purpose?: 'shop' | 'talk' | 'bench' | 'commute' | 'queue'
  tote?: boolean
  flask?: boolean
}

// The service courts are assembled by CityKit. Take the real position
// of an outward-facing kiosk from that drawing, not the middle of its hall.
const counters = new Map<string, number>()
for (const stop of stops) {
  const counter = stop.members.find(
    (m) => !m.yaw && /kiosk-night-post|kiosk-freight-tare|street-furniture-fare-wings/.test(m.id),
  )
  if (counter) counters.set('service court ' + stop.id, counter.at[0])
}

const hands = [-1, 1]
const body = 0.762
const apart = (a: Footprint, b: Footprint) =>
  Math.abs(a.x - b.x) > a.u + b.u || Math.abs(a.z - b.z) > a.v + b.v
function bounds(p: Seats[number]) {
  const { turn, x, z, piece } = p
  const w = piece.width * 0.5,
    d = piece.depth * 0.5
  return { x, z, u: turn % 2 ? d : w, v: turn % 2 ? w : d }
}

// Set aside whole swept paths, including the arms, pack and forward reach
// of a boot. Disjoint envelopes let the individual clocks run independently,
// including on a time warp, without a broadphase over the city's residents.
export function survey(city: Capital, w: Ward, seats: Seats) {
  const [east, south, u, v, y, , c, s, , , use, packed] = w
  const trips: Trip[] = []
  const plaza = use === 12
  if (use < 4 || (use > 7 && !plaza) || !w[9]) return trips
  const homes: Footprint[] = [],
    doors: Footprint[] = []
  for (let j = w[8]; j < w[8] + w[9]; j++) frontage(homes, doors, address(city, j))
  const kerb = setback(homes)
  const street = seats.filter((q) => q.y === 0)
  const clear = homes.concat(street.map(bounds))
  const waiting: Footprint[] = []
  let seed = Math.floor(packed / 4) ^ 0x6ac917ef
  const choose = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296
  const range = (a: number, b: number) => a + (b - a) * choose()
  const main = !!(packed & 2)
  const busy = use === 5 || use === 6 || plaza
  function add(
    x: number,
    z: number,
    dx: number,
    dz: number,
    length: number,
    stop: number,
    turn: number,
    purpose?: Trip['purpose'],
  ) {
    const scale = range(0.897, 1.068)
    const speed = range(1.01, 1.546)
    const step = Math.max(4, Math.round(length / (scale * range(0.562, 0.672))))
    const style = use === 7 && choose() < 0.46 ? 2 : Math.floor(5 * choose())
    const phase = choose(),
      width = range(0.879, 1.143)
    // Leave the itinerary random stream intact. Cases and shopping bags
    // are alternatives. Don't issue the same bag to the whole crossing.
    const pack =
      purpose === 'talk' ? false : choose() < (purpose === 'bench' ? 0.48 : length ? 0.214 : 0.27)
    const chance = purpose === 'shop' || length ? choose() : 1
    const tote =
      !pack &&
      chance < (purpose === 'shop' ? 0.319 : purpose === 'commute' ? 0.134 : busy ? 0.081 : 0.046) &&
      !(purpose === 'commute' && trips.some((t) => t.purpose === 'commute' && t.tote))
    const flask =
      !pack &&
      !tote &&
      purpose !== 'bench' &&
      purpose !== 'commute' &&
      (purpose === 'talk' ? phase < 0.19 : chance > 0.82 && chance < 0.899)
    trips.push({
      x: east + c * x + s * z,
      z: south - s * x + c * z,
      y,
      dx: c * dx + s * dz,
      dz: c * dz - s * dx,
      length,
      phase,
      scale,
      speed,
      width,
      style,
      pack,
      tote,
      flask,
      purpose,
      step,
      pause: stop,
      turn,
    })
    return trips[trips.length - 1]
  }

  // Only the middle 10 m have the protected crossing. Each traveller
  // owns one stripe in both directions. The offset is from the very
  // same controller as the two stop lines, including after a time jump.
  if (!plaza) {
    const n = busy ? 4 : main ? 3 : 2
    const first = choose() < 0.5 ? 1 : -1
    for (let i = 0; i < n; i++) {
      const dir = i % 2 ? first : -first
      const x = (i - (n - 1) * 0.5) * (busy ? 2.01 : 2.65) + range(-0.115, 0.115)
      const reach = range(8.027, 8.409)
      const area = { x, z: 0, u: body, v: reach + body }
      if (!clear.every((q) => apart(q, area))) continue
      waiting.push(area)
      const t = add(x, -dir * reach, 0, dir, 2 * reach, 0, Math.sign(x), 'commute')
      const delay = range(0.196, 1.293)
      t.signal = walkTime(w, 0) - delay
      t.speed = (t.length * (1 + 1 / t.step)) / (walk - delay - range(0.312, 1.784))
    }
  }

  // The minor street is wholly pedestrian. Stop at the crossing rather
  // than sending people into the carriageway or onto a sloping bridge.
  function run(alongX: boolean, at: number, direction: number, start: number, end: number) {
    const blocks = clear.concat(waiting)
    const intervals: [number, number][] = []
    for (const e of blocks) {
      const across = alongX ? e.z : e.x,
        offset = alongX ? e.x : e.z
      if (Math.abs(across - at) > (alongX ? e.v : e.u) + body) continue
      const reach = (alongX ? e.u : e.v) + body + 0.023
      intervals.push([offset * direction - reach, offset * direction + reach])
    }
    intervals.sort((a, b) => a[0] - b[0])
    const open = (from: number, to: number) => {
      if (to - from < 14) return
      const rows = Math.max(1, Math.round((to - from) / range(busy ? 27 : 37, busy ? 48 : 61)))
      const block = (to - from) / rows
      for (let i = 0; i < rows; i++) {
        const gap = range(0.91, 1.58)
        const a = from + i * block + gap,
          b = from + (i + 1) * block - gap
        if (b - a < 11) continue
        const mid = (a + b) * 0.5 * direction,
          half = (b - a) * 0.5
        const line = {
          x: alongX ? mid : at,
          z: alongX ? at : mid,
          u: body + (alongX ? half : 0),
          v: body + (alongX ? 0 : half),
        }
        waiting.push(line)
        add(
          alongX ? a * direction : at,
          alongX ? at : a * direction,
          alongX ? direction : 0,
          alongX ? 0 : direction,
          b - a,
          range(3.3, busy ? 9.9 : 16.2),
          direction * Math.sign(at) * (alongX ? -1 : 1),
        )
      }
    }
    let low = start
    for (const [a, b] of intervals) {
      if (a >= end) break
      if (b <= low) continue
      open(low, a)
      low = Math.max(low, b)
      if (low >= end) return
    }
    open(low, end)
  }
  for (const half of hands) {
    for (const side of hands) {
      if (plaza) {
        const h = homes[0]
        run(true, side * (h.v + 1.42), half, 7, u - 11)
        run(false, side * (h.u + 1.42), half, 7, v - 10)
        continue
      }
      run(false, side * range(1.011, 1.536), half, way + 2.39, v - 10.1)
      if (busy || main) run(false, side * range(3.616, 4.043), half, way + 2.236, v - 11.8)
      // A run on the shop side of the lighting and shelter strip. The
      // terminal queue and turnabout occupy the last part of the block.
      const line = kerb.street - (main ? range(0.876, 1.069) : 0.849)
      if (line > way + 1.91) run(true, side * line, half, 11.94, u - 34.6)
    }
  }
  // Someone using the map or the ticket desk stands on its operating
  // side. Keep the full central entry and the walk-through passages clear.
  function seat(
    x: number,
    z: number,
    angle: number,
    purpose: Trip['purpose'] = 'talk',
    host?: Seats[number],
  ) {
    const area = { x, z, u: body, v: body }
    if (
      (!plaza && Math.abs(z) < way + 1.45) ||
      Math.abs(z) > v - 9 ||
      Math.abs(x) > u - 9 ||
      !clear.every((q, j) => (host && street[j - homes.length] === host) || apart(q, area)) ||
      !waiting.every((q) => apart(q, area)) ||
      !doors.every((q) => apart(q, area))
    )
      return false
    waiting.push(area)
    add(x, z, Math.sin(angle), Math.cos(angle), 0, 0, 0, purpose)
    return true
  }
  for (const p of street) {
    const name = p.piece.id
    const customer = p.piece.visitor
    if (customer) {
      if (choose() > (busy ? 0.72 : 0.43)) continue
      const angle = (p.turn * Math.PI) / 2,
        dx = Math.sin(angle),
        dz = Math.cos(angle)
      const [u, v] = customer
      seat(p.x + u * dz + v * dx, p.z - u * dx + v * dz, angle + Math.PI, 'queue', p)
      continue
    }
    const desk = /kiosk|schedule|district-map|letters-box|index-drum|notice-drum|archive-reader/.test(
      name,
    )
    const stop = name.startsWith('shelter')
    const shop =
      p.piece.shop || /night-canteen|^cafe |^counter |cycle-service|foldbike|truing-stand/.test(name)
    const rest = name.startsWith('shade bench')
    if (!stop && !desk && !shop && !rest) continue
    if (!stop && choose() > (busy ? 0.767 : 0.532)) continue
    const angle = (p.turn * Math.PI) / 2,
      dx = Math.sin(angle),
      dz = Math.cos(angle)
    if (rest) {
      seat(p.x + 1.311 * dz + 0.211 * dx, p.z - 1.311 * dx + 0.211 * dz, angle, 'bench', p)
      continue
    }
    const r = p.piece.depth * 0.5 + range(0.794, 0.961)
    const along = stop ? range(-4.75, 4.75) : range(-0.27, 0.27)
    const x = p.x + r * dx + along * dz,
      z = p.z + r * dz - along * dx
    const facing = angle + Math.PI + range(-0.32, 0.32)
    if (
      seat(x, z, facing, shop ? 'shop' : 'queue') &&
      (stop || (shop && p.piece.width > 3.8)) &&
      choose() < 0.68
    )
      seat(x + dx * 0.075 + dz * 1.776, z + dz * 0.075 - dx * 1.776, facing - 0.443, 'queue')
  }
  // Pairs standing just off the mall talk to each other without occupying
  // the walking strip. Their clocks and clothing are independent.
  for (const half of hands)
    for (const side of hands) {
      if (choose() > (busy || main ? 0.94 : 0.49)) continue
      const x = side * Math.min(kerb.cross - 1.17, range(8.67, 9.62))
      for (let i = 0; i < 4; i++) {
        const z = half * range(23, v - 16)
        const a = half > 0 ? 0 : Math.PI
        if (!seat(x, z, a + range(-0.44, 0.44))) continue
        if (seat(x - side * 0.23, z + 1.994 * half, a + Math.PI + range(-0.39, 0.39))) {
          const first = trips[trips.length - 2],
            second = trips[trips.length - 1]
          if (second.style === first.style) second.style = (second.style + (side > 0 ? 1 : 4)) % 5
          second.pack = false
          break
        }
        waiting.pop()
        trips.pop()
      }
    }
  // A fare check or parcel pickup uses the operating side. Recheck the
  // full static reservation after all moving and seated paths are placed.
  for (const p of street) {
    const u = counters.get(p.piece.id)
    if (u === undefined || choose() > 0.81) continue
    const a = p.turn * Math.PI * 0.5,
      dx = Math.sin(a),
      dz = Math.cos(a)
    const z = p.piece.depth * 0.5 + 0.811
    if (seat(p.x + u * dz + z * dx, p.z - u * dx + z * dz, a + Math.PI, 'queue')) {
      const visitor = trips[trips.length - 1]
      visitor.pack = p.piece.id === 'service court sounder'
      visitor.tote = p.piece.id === 'service court post'
    }
  }
  return trips
}
