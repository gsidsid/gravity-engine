import type { PortTheme } from '../../berths/reserve'
import type { Eye } from '../../metropolis/intercity'
import type { Streets } from '../batches'
import type { Capital, Ward } from '../chart'
import { furnish, inventory } from '../fittings'
import { sills } from '../terraces'
import { corridors, carriageway, lane, type Corridor, type Halt } from './plan'
import { drive, timetable, type Driver, type State } from './timetable'

type Street = { line: Corridor; distance: number; seen: number; drivers?: Driver[] }
export type Passing = { p: State; id: number; number: number; range: number; local?: true; deflection?: number; contactBed?: number }

// The full compact-car receiver spans 6.26 × 3.30 m. A straight
// through lane in the middle of the ward has flush inlaid crossings,
// raised centre studs at |z| < .15 and outer drainage beyond 5.7 m.
// Test both heading and lane. A bus can run straight in its pull-in.
// Taper out before either end pocket (up to 32 m) or a bay transition.
export function streetBed(wards: readonly Ward[], line: Corridor, p: State) {
  if (p.grade || Math.abs(p.bend) >= .008) return 0
  for (const { ward } of line.blocks) {
    const [x, z, u, , y, , c, s] = wards[ward]
    if (Math.abs(p.y + .0115 - y) > .00015) continue
    const dx = p.x - x, dz = p.z - z
    const run = u - Math.abs(dx * c - dz * s)
    if (run <= 36) continue
    const offset = Math.abs(Math.abs(dx * s + dz * c) - lane)
    const slew = Math.abs(p.dx * s + p.dz * c)
    const f = Math.min(1, (run - 36) / 8, (0.125 - offset) / .09,
      (.022 - slew) / .017, (.008 - Math.abs(p.bend)) / .006)
    if (f > 0) return f * f * (3 - 2 * f)
  }
  return 0
}

// A parked camera still sees traffic. Cache the local timetables, not
// the positions, and always reconstruct a car from the simulation clock.
export function* dispatch(
  city: Capital,
  theme: PortTheme,
  streets: Pick<Streets, 'visible'>,
  masks: readonly number[] = sills(city),
) {
  const { wards } = city
  const kit = inventory(theme)
  const rows = yield* corridors(city, masks)
  // Index each ward independently. A long cross-town highway appears
  // in several cells but its timetable and occupancy are shared.
  const grid = new Map<number, Street[]>()
  const cell = (i: number, j: number) => i * 2048 + j
  const zone = 1024
  let padding = 0,
    tick = 0
  for (const [i, line] of rows.entries()) {
    const street: Street = { line, distance: 0, seen: 0 }
    for (const { ward } of line.blocks) {
      const [x, z, u] = wards[ward]
      padding = Math.max(padding, u)
      const key = cell(Math.floor(x / zone), Math.floor(z / zone))
      const bin = grid.get(key)
      if (!bin) grid.set(key, [street])
      else if (bin[bin.length - 1] !== street) bin.push(street)
    }
    if ((i & 1023) === 1023) yield
  }
  const local: Street[] = [],
    near: Passing[] = []
  const resident = new Set<Street>()
  const range = 1840
  const catchment = range + 145 + padding

  function* issue(line: Corridor) {
    const stops = new Map<number, Halt[]>()
    // Only an installed canopy gets a stop. Match the drawing after
    // entrance, street furniture and maintenance clearances are applied.
    for (const { ward } of line.blocks) {
      const w = wards[ward]
      if (!(w[11] & 2)) continue
      const furniture = furnish(w, city, kit, true)
      stops.set(
        ward,
        furniture
          .filter((s) => s.piece.id.startsWith('shelter '))
          .map((s) => ({ at: s.x, side: Math.sign(s.z) })),
      )
      yield
    }
    const roads = []
    for (const back of [false, true]) {
      roads.push(carriageway(wards, line, stops, back))
      yield
    }
    return yield* timetable(wards, line, roads)
  }

  function consider(street: Street, eye: Eye) {
    if (street.seen === tick) return
    street.seen = tick
    const { center, radius, blocks } = street.line
    const [x, y, z] = center
    const distance = (eye.x - x) ** 2 + (eye.y - y) ** 2 + (eye.z - z) ** 2
    if (distance > (range + radius) ** 2) return
    if (distance > (92 + radius) ** 2 && !streets.visible(x, y, z, radius)) return
    let min = Infinity
    for (const { ward } of blocks) {
      const [u, v, w, , h, , c, s] = wards[ward]
      const dx = eye.x - u,
        dz = eye.z - v
      min = Math.min(
        min,
        Math.max(0, Math.abs(dx * c - dz * s) - w) ** 2 + (dx * s + dz * c) ** 2 + (eye.y - h) ** 2,
      )
    }
    if (min > (range + 145) ** 2) return
    street.distance = min
    local.push(street)
  }

  // Construct at most one timetable at a time and yield between
  // directions and drivers. Unfinished routes are never half populated.
  let pending: { street: Street; stream: ReturnType<typeof issue> } | undefined
  function traffic(time: number, eye: Eye, visit?: (w: Ward, d2: number) => void) {
    local.length = 0
    near.length = 0
    if (!Number.isFinite(time + eye.x + eye.y + eye.z)) return near
    tick++
    const x0 = Math.floor((eye.x - catchment) / zone),
      x1 = Math.floor((eye.x + catchment) / zone)
    const z0 = Math.floor((eye.z - catchment) / zone),
      z1 = Math.floor((eye.z + catchment) / zone)
    for (let i = x0; i <= x1; i++)
      for (let j = z0; j <= z1; j++) {
        const bin = grid.get(cell(i, j))
        if (bin) for (const street of bin) consider(street, eye)
      }
    local.sort((a, b) => a.distance - b.distance)
    if (local.length > 52) local.length = 52
    if (pending && !local.includes(pending.street)) pending = undefined
    const deadline = performance.now() + 0.89
    let i = 0
    while (performance.now() < deadline) {
      if (!pending) {
        while (i < local.length && local[i].drivers) i++
        if (i === local.length) break
        const street = local[i++]
        pending = { street, stream: issue(street.line) }
      }
      const step = pending.stream.next()
      if (step.done) {
        pending.street.drivers = step.value
        pending = undefined
      }
    }
    for (const street of local) {
      if (visit && street.distance < 460 ** 2) {
        for (const { ward } of street.line.blocks) {
          const w = wards[ward]
          const d2 = (w[0] - eye.x) ** 2 + (w[4] - eye.y) ** 2 + (w[1] - eye.z) ** 2
          if (d2 < 460 ** 2 && (d2 < 54 ** 2 || streets.visible(w[0], w[4] + 3, w[1], 14))) visit(w, d2)
        }
      }
      if (!street.drivers) continue
      resident.delete(street)
      resident.add(street)
      for (const driver of street.drivers) {
        const p = drive(driver, time)
        const d = (p.x - eye.x) ** 2 + (p.y - eye.y) ** 2 + (p.z - eye.z) ** 2
        if (d > range ** 2 || (d > 92 ** 2 && !streets.visible(p.x, p.y + 1, p.z, 4.8))) continue
        const contactBed = d < 36 ** 2 && p.deflection === .0119 ? streetBed(wards, street.line, p) : 0
        near.push({ p, id: driver.trip.id, number: driver.trip.number, range: d, local: true, deflection: p.deflection, contactBed })
      }
    }
    while (resident.size > 72) {
      const stale = resident.values().next().value!
      stale.drivers = undefined
      resident.delete(stale)
    }
    near.sort((a, b) => a.range - b.range)
    return near
  }
  return traffic
}
