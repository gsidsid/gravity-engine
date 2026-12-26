import type { Optic } from './guides'
import type { Pose, Yard } from '../port/fabrication'
import { field } from '../berths/reserve.ts'
import { glint, threshold } from './fixtures'
import { dock } from './gate'
import { elevator, manifold } from './transfer'
import { markings } from './landing'
import { rim, support, type Envelope } from './rim'
import { intake } from './intake'
import { bed, gallery, grate } from './section'
import { pier } from './service'

const cove = 'Range • flightline cove'
const label = 'Range • flightline '

export function survey(): Envelope[] {
  return field('alpine').terraces.map(([x, z, u, v, bevel, rise, radius], i) => ({
    id: i + 1,
    x,
    z,
    u,
    v,
    bevel,
    rise,
    radius,
  }))
}

/** These are the exact chamfered decks resolved by contact and the pilot
 * chart. The protective rim falls entirely inside the four metre exclusion
 * band. All other fittings are flush. No open bay can interrupt the deck. */
export function flightTerrace(yard: Yard, seed: number): void {
  const lenses: Record<Optic, Pose[]> = { edge: [], caution: [], clear: [] }
  for (const plan of survey()) {
    const { id, x, z, v, rise } = plan
    const key = 'R' + id
    const { edges, piers, spans, intakes, drains } = support(plan)
    yard.order(label + 'rim ' + key, (g) => rim(g, plan, edges), [x, 0, z])
    yard.order(
      cove,
      (g) => {
        gallery(g, false)
        glint(g, 'edge', 0, [0, 0.013, -bed.lamp])
      },
      ...spans,
    )
    yard.detail(cove, (g) => gallery(g, true), 68)
    yard.order(label + 'drain', (g) => grate(g, -4, 4, 0, false), ...drains)
    yard.detail(label + 'drain', (g) => grate(g, -4, 4, 0, true), 41)
    yard.order('Range • filters', (g) => intake(g, false), ...intakes)
    yard.detail('Range • filters', (g) => intake(g, true), 52)

    // Each retaining wall is cast to a different height. Neither the
    // door openings nor the dimensions of the control boxes are scaled.
    const bearing = 'Range • bearing ' + key
    const gate = 'Range • gate ' + key
    yard.order(bearing, (g) => pier(g, rise, false), ...piers)
    yard.detail(bearing, (g) => pier(g, rise, true), 66)
    yard.order(gate, (g) => dock(g, id, rise, false), [x, 0, z + v])
    yard.detail(gate, (g) => dock(g, id, rise, true), 117)

    const { deck, sockets, lifts, outlets } = markings(plan, seed)
    const transfer = label + 'tug lifts'
    const hookup = label + 'ground power'
    for (const [a, b] of lifts) yard.order(transfer, (g) => elevator(g, false), [x + a, rise, z + b])
    for (const [a, b] of outlets) yard.order(hookup, (g) => manifold(g, false), [x + a, rise, z + b])
    yard.detail(transfer, (g) => elevator(g, true), 59)
    yard.detail(hookup, (g) => manifold(g, true), 44)
    yard.order(label + 'deck ' + key, (g) => deck.render(g, id), [x, rise, z])
    for (const socket of sockets) {
      const a = x + socket.x,
        b = z + socket.z
      lenses[socket.optic].push([a, rise, b])
      glint(yard.lights, socket.optic, socket.mode, [a, rise + 0.018, b])
    }
  }
  for (const optic of Object.keys(lenses) as Optic[]) {
    const name = label + 'inset ' + optic
    yard.order(name, (g) => threshold(g, optic, false, 1.52, 0.9), ...lenses[optic])
    yard.detail(name, (g) => threshold(g, optic, true, 1.52, 0.9), 44)
  }
}
