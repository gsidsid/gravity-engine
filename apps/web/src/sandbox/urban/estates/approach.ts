import type { PortTheme } from '../../berths/reserve'
import { windows } from '../../citykit/fitout/windowPlan'
import { diningRoom } from '../../citykit/merchants/diningPlan'
import { diningSign } from '../../citykit/merchants/diningSign'
import { finishes } from '../../citykit/merchants/paint'
import { merchant } from '../../citykit/merchants/shops'
import { fascia } from '../../citykit/merchants/trades/fascia'
import { rig } from '../../citykit/merchants/trades/kit'
import { tenancy } from '../../citykit/merchants/trades/plan'
import { tile, type Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Coating, Z } from '../../vessel/geometry'
import type { Drawing } from './front'

// The clear film follows the same surveys at both street levels. Recess a
// virtual room behind each measured opening on approach. The closest level
// builds the real interior, while both levels use the tenant's actual sign.
function opening(g: Works, x: number, width: number, sill: number, head: number, z: number) {
  const a = x - width * .5, b = x + width * .5
  g.sheet(tile.windows, 0xffffff, [[a,head,z],[b,head,z],[b,sill,z],[a,sill,z]], Z)
}

export function approachWindows(b: Drawing, index: number, branch = 0) {
  b.pane(b.frame, 0, 3, 0, 2 * b.u, 6)
  for (const p of windows(index, branch))
    opening(b.g, p.x, p.width, p.bottom, p.top, b.face + p.z * .5)
}

function shop(g: Works, x: number, width: number, front: number, depth: number, paint: Coating) {
  const t = g.g
  t.box(paint, [x, 1.59, front + depth * .5 - .08], [width, 3.18, depth])
  t.box(paint, [x, 4.57, front + .075], [width, 2.86, .25])
  t.box(paint, [x, 3.215, front + depth * .5], [width, .1, depth + .1])
}

export function approachDining(g: Works, theme: PortTheme, index: number, side: number) {
  const p = diningRoom(theme, index, side)
  if (!p) return false
  const m = merchant(theme, p.word), stock = finishes(m)
  const z = p.front + p.depth
  shop(g, side * (p.start + p.end) / 2, p.width, p.front, p.depth, stock.wall)
  for (const q of p.panes) opening(g, side * q.x, q.width, q.bottom, q.top, z - .04)
  g.g.box(metal.glass(), [side * p.door, 1.16, z - .03], [p.outer - p.inner, 2.32, .06])
  diningSign(g, p, m, 0)
  return true
}

export function approachStore(g: Works, theme: PortTheme, index: number, side: number) {
  const p = tenancy(theme, index, side)
  if (!p) return false
  const b = rig(g, p, 0)
  shop(g, side * (p.start + p.w * .5), p.w, p.front, p.depth, b.wall)
  for (const q of p.bays)
    opening(g, side * (p.start + (q.l + q.r) * .5), q.r - q.l, q.sill, q.lintel, p.front + p.depth - .04)
  b.box(metal.glass(), p.door, 1.16, p.depth - .03, p.entry, 2.32, .06)
  fascia(b)
  return true
}
