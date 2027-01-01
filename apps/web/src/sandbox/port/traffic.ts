import { position, type Circuit } from './schedule'
import { rangeShift } from '../dispatch/duties'
import { type Yard, type Motion, type Pose, dawn, slab, elevation } from './fabrication'
import { Works, cream, blue, carbon, concrete, safety, tile } from './kit'
import { motor, type MotorRole, type Terminal } from '../motorpool/index'
import { motorDetail } from './apronModel'
import { traction, type Travel, type Odometer } from '../motorpool/traction'
import { districts } from './layout'

// Projectors follow the physical nose and tail of the vehicle assigned to
// each track. The keys die with the port even after a flight scene swap.
export const assigned = new WeakMap<Motion, { role: MotorRole; site: Terminal; reversible: boolean }>()
export function assignedRole(track: Motion): MotorRole | undefined {
  return assigned.get(track)?.role
}
export function assignedSite(track: Motion): Terminal | undefined {
  return assigned.get(track)?.site
}
export function assignVehicle(
  track: Motion,
  role: MotorRole,
  travel?: Travel,
  lap?: number,
  site: Terminal = 'range',
  reversible = false,
) {
  assigned.set(track, { role, site, reversible })
  if (travel) traction(track, role, travel, lap, site)
}

export { timetable, type Circuit, type Checkpoint } from './schedule'
const bend = Math.PI * 0.5
const lanes = 'Surface • service lanes'
const module = 6.47
// The road is a slab laid on the apron. Its sides slope down to the ground,
// a little below it, so that nothing shows under the edge.
const half = 4.4085,
  foot = 0.52,
  sink = 0.2
type Place = (across: number, up: number, along: number) => [number, number, number]
function carriageway(g: Works, at: Place, long: number, spill: number) {
  const strip = (id: number, u: number, up: number, w: number, share: number, color: number) => {
    const v = 0.5 * (long * share + (share === 1 ? spill : 0))
    g.sheet(
      id,
      color,
      [at(u - w / 2, up, -v), at(u + w / 2, up, -v), at(u + w / 2, up, v), at(u - w / 2, up, v)],
      [0, 1, 0],
    )
  }
  strip(tile.deck, 0, 0, 2 * half, 1, 0x776f63)
  strip(0, -2.981, 0.021, 0.164, 1, safety)
  strip(0, 3.226, 0.021, 0.132, 1, cream)
  strip(0, 2.807, 0.031, 0.109, 0.48, cream)
  for (const u of [-0.817, 0.917]) strip(0, u, 0.019, 0.387, 1, 0x4f4f48)
  const v = 0.5 * (long + spill)
  for (const s of [-1, 1])
    g.sheet(
      0,
      0x5f5b52,
      [
        at(s * half, 0, -v),
        at(s * (half + foot), -sink, -v),
        at(s * (half + foot), -sink, v),
        at(s * half, 0, v),
      ],
      [s * 0.36, 0.93, 0],
    )
}
function straight(g: Works) {
  carriageway(g, (u, y, v) => [u, y, v], module, 0.364)
}
/** One piece of a bend. Its ends point at the centre of the turn, so that
 * neighbours meet along their whole width. */
function curve(radius: number, angle: number) {
  const cuts = 3
  return (g: Works) => {
    for (let i = 0; i < cuts; i++) {
      const mid = (angle * (i + 0.5)) / cuts - angle / 2
      const at: Place = (u, y, v) => {
        const a = mid + v / radius
        return [(radius + u) * Math.cos(a) - radius, y, (radius + u) * Math.sin(a)]
      }
      carriageway(g, at, (radius * angle) / cuts, 0)
    }
  }
}
function pave(y: Yard, c: Circuit) {
  const { width: a, depth: b, radius: r } = c
  let from = 0
  for (let i = 0; i < 4; i++) {
    for (const turning of [false, true]) {
      const long = turning ? bend * r : 2 * ((i % 2 ? a : b) - r)
      const n = Math.ceil(long / module - 1e-6)
      const poses: Pose[] = []
      for (let k = 0; k < n; k++) {
        const p = position(c, from + ((k + 0.5) * long) / n)
        if (r < 9 && Math.abs(p[2] - c.z) > b - 12) continue
        poses.push(p)
      }
      if (turning) y.order(`${lanes} • bend ${r}`, curve(r, bend / n), ...poses)
      else y.order(lanes, straight, ...poses)
      from += long
    }
  }
}

export function serviceCircuits() {
  const street: Circuit[] = []
  for (const [i, [x, z]] of districts.launch.entries()) {
    street.push({
      x,
      z,
      width: i ? 211 : 191,
      depth: i ? 257 : 239,
      radius: 38,
      y: elevation(x, z) + 0.184,
    })
  }
  const [[x, z]] = districts.gate
  street.push({ x, z, width: 132, depth: 269, radius: 23, y: elevation(x, z) + 0.186 })
  for (const [x, z, u, v] of districts.taxi) {
    street.push({ x, z, width: u - 4, depth: v - 14, radius: u - 4, y: 0.192 })
  }
  return street
}

/** Exact footprint test for an axis-aligned delivery area and the
 * rounded road. In each quadrant the signed distance is monotone in
 * each absolute coordinate. Its extrema over the rectangle therefore
 * occur at the nearest point to the centre and the farthest corner. */
export function streetOccupied(
  streets: readonly Circuit[],
  x: number,
  y: number,
  z: number,
  rx: number,
  rz: number,
  h: number,
) {
  for (const road of streets) {
    if (y > road.y + 4.5 || y + h < road.y) continue
    const dx = Math.abs(x - road.x),
      dz = Math.abs(z - road.z)
    const r = road.radius
    const radius = (u: number, v: number) => {
      const a = u - road.width + r,
        b = v - road.depth + r
      return Math.hypot(Math.max(0, a), Math.max(0, b)) + Math.min(Math.max(a, b), 0) - r
    }
    const near = radius(Math.max(0, dx - rx), Math.max(0, dz - rz))
    const far = radius(dx + rx, dz + rz)
    // Collector strips are 8.817 m wide. The widest road master is
    // 3.9 m across. This includes the end swing on the curved corners.
    if (near < 4.41 && far > -4.41) return true
  }
  return false
}

export function traffic(y: Yard) {
  const refuel: Motion[] = [],
    trucks: Motion[] = [],
    cargo: Motion[] = [],
    tenders: Motion[] = []
  const odometers = new WeakMap<Motion, Odometer>()
  const street = serviceCircuits()
  for (const [i, c] of street.entries()) {
    pave(y, c)
    for (const [j, { at, odometer }] of rangeShift(c, i).entries()) {
      const fleet = i < 3 && j % 5 < 4 ? cargo : j % 3 === 2 ? tenders : j % 2 ? refuel : trucks
      fleet.push(at)
      odometers.set(at, odometer)
    }
  }
  const termini: Pose[] = []
  for (const [x, z, , v] of districts.taxi)
    for (const end of [-1, 1]) {
      termini.push([x, 0, z + end * (v - 19), end > 0 ? 0 : 2])
    }
  y.order(
    'Surface • turning bays',
    (g) => {
      g.roof(tile.platform, 0, 0.141, 0, 17.443, 29.146)
      slab(g, concrete, [0, 0.271, -3.1], [2.021, 0.631, 7.442], 0.511)
      for (const z of [-5, -1]) {
        g.pipe(blue, [0, 0.47, z], [0, 3.617, z], 0.161, 7)
        g.box(carbon, [0, 3.61, z], [1.619, 0.417, 0.641])
        g.lamp([0, 3.876, z], dawn, 2.899)
      }
    },
    ...termini,
  )
  // A timetable is shared by a family of vehicles. Partition tracks into
  // a few instanced prototypes so alternate loads keep their identity when
  // the pilot scrubs time or returns to the same approach.
  type Order = [MotorRole, number, number]
  function route(motions: Motion[], ...models: Order[]) {
    for (const [i, [role, paint, variant]] of models.entries()) {
      const group = motions.filter((_, j) => j % models.length === i)
      if (!group.length) continue
      const name = 'Surface • ' + role + ' ' + variant
      for (const track of group) assignVehicle(track, role, odometers.get(track))
      y.motion(name, (g) => motor(g, role, { paint, variant, detail: 'road' }), ...group)
      y.detail(name, motorDetail(role, { paint, variant }), 55)
    }
  }
  route(cargo, ['carrier', blue, 0], ['carrier', safety, 1], ['carrier', 0x944329, 2])
  route(refuel, ['tanker', cream, 0], ['tanker', 0x6c8b96, 2])
  route(trucks, ['cargo', safety, 0], ['tug', 0x9ab0a1, 1], ['cargo', 0x775332, 2])
  route(tenders, ['service', 0xad4226, 2], ['crane', 0xd5953d, 0])
  return [...cargo, ...refuel, ...trucks, ...tenders]
}
