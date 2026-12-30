import { arcadeLinks } from './frostArches'
import type { Streets } from '../../urban/batches'
import type { Capital } from '../../urban/chart'
import type { Seat } from '../../urban/fittings'
import { setback } from '../../urban/pavement/survey'
import { way } from '../../urban/pavement/surface'
import { branchPlan } from '../branches/survey'
import { garageAxis, garagePlot } from '../garages/plan'
import { postAccess } from '../merchants/postAccess'
import type { GroundLot, Rect } from './routes'
import type { WinterLot } from './frostWalks'
import { crewLinks } from './frostCrews'

// A new court can be requested before the first furniture draw. Share
// the live catalogue, including the final plaza and placement decisions.
// Only metre rectangles cross the worker boundary. No meshes or leases
// are retained by a second catalogue.
type Inventory = (ward: number) => readonly Seat[]
const installations = new WeakMap<Streets, Inventory>()
export function registerWinterSeats(streets: Streets, seats: Inventory) {
  installations.set(streets, seats)
}

const cos = [1, 0, -1, 0], sin = [0, 1, 0, -1]

function landings(city: Capital, i: number, lots: readonly GroundLot[], seats: readonly Seat[]) {
  const w = city.wards[i], pads: Rect[] = [...crewLinks(city, i)]
  const { street, cross } = setback(lots)
  pads.push(...arcadeLinks(city, w, street, lots))
  const bank = branchPlan(city).get(w)
  if (bank) {
    // The lease stops at the soffit. The walking surface continues all
    // the way to the back of the 2.85 m recess below both tellers.
    const [x, , z] = bank.point
    const a = (x - w[0]) * w[6] - (z - w[1]) * w[7]
    const b = (z - w[1]) * w[6] + (x - w[0]) * w[7]
    pads.push({ x: a, z: b + Math.sign(b) * 1.05, u: bank.room.w * .5, v: 1.8 })
  }
  const garage = garagePlot(city, w)
  if (garage) {
    // The reader is on the pedestrian side of the vehicle mouth,
    // outside its paint and its dropped kerb.
    const { x, edge, side, ev } = garage
    const at = x - side * (ev.interaction[0] - garageAxis)
    const start = way + .76
    pads.push({ x: at, z: side * (start + edge) * .5, u: .915, v: (edge - start) * .5 })
  }
  for (const { piece: p, x, z, y, turn } of seats) {
    if (y !== 0) continue
    const postal = postAccess('ice', p.id)
    const lift = p.id === 'metro street lift'
    if (!postal && !lift && !p.id.startsWith('street-furniture-service-')) continue
    const c = cos[turn], s = sin[turn], axis = z * c + x * s
    // Keep the operating space at the public face, including the last
    // half-step from the drawer or reader to the clear through-walk.
    const low = p.depth * .5 - .08
    let high = p.depth * .5 + p.clear[2] + .22
    const curb = c ? street : cross
    if (axis > 0 && axis + high < curb) high = Math.max(high, curb - axis - .89)
    const width = lift ? 1.56 : p.width * .5 + .08
    const d = .5 * (high + low), r = .5 * (high - low)
    pads.push({ x: x + d * s, z: z + d * c, u: c ? width : r, v: c ? r : width })
    if (postal?.kind === 'drop') {
      // The collection key is on the back of the pneumatic receiver.
      const end = -p.depth * .5 - p.clear[1], start = -p.depth * .5 + .051
      const reach = (start + end) * .5, length = (start - end) * .5
      pads.push({ x: x + reach * s, z: z + reach * c, u: c ? width : length, v: c ? length : width })
    }
  }
  return pads
}

// A paving order already carries its leases. Put the ward's extra
// landings on one private copy, without changing the access or collision
// plan. Resolve lazily on worker dispatch (or the synchronous pour), so
// a visibility sweep does not populate every street in the queue.
export function winterLots(
  streets: Streets, city: Capital, i: number, lots: readonly GroundLot[],
): readonly GroundLot[] {
  if (!lots.length) return lots
  let pads: Rect[] | undefined
  const first: WinterLot = {
    ...lots[0],
    get landings() {
      return pads ??= landings(city, i, lots, installations.get(streets)?.(i) ?? [])
    },
  }
  return [first, ...lots.slice(1)]
}
