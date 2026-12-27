import { roofPlan } from '../roofs'
import { executive } from '../../citykit/transfers/executive'
import { plant } from '../../citykit/stackskin/plant'
import { auxiliary } from '../../citykit/stackskin/works'
import { type V, Y } from '../../vessel/geometry'
import { type Block, bounds } from './frame'
import { terrace } from './deckhouses'
import { framing, reservation, zinc } from './rooftop'

type Lot = [left: number, right: number, rear: number, front: number]
function room([x, X, z, Z]: Lot) {
  const w = X - x,
    d = Z - z
  return w > 3.78 && d > 3.78 ? w * d : 0
}

// Cut the room for this deck from the finished plan. The same surveyed
// maintenance rectangle must stay open through all three detail levels.
function available(b: Block, rise: number) {
  const { head, cut, m } = b
  const [a, c, d, e] = bounds(m, head)
  const inset = 1.133 + 0.508 * cut
  let lot: Lot = [a + inset, c - inset, d + inset, e - inset]
  function clear(left: number, right: number, back: number, front: number) {
    const [x, X, z, Z] = lot
    if (left >= X || x >= right || back >= Z || z >= front) return
    const space: Lot[] = [
      [x, left, z, Z],
      [right, X, z, Z],
      [x, X, z, back],
      [x, X, front, Z],
    ]
    lot = space.reduce((a, c) => (room(a) > room(c) ? a : c))
  }
  for (const other of b.site.masses) {
    if (m === other || other[2] <= head || other[1] >= head + rise + 0.838) continue
    const [l, r, k, f] = bounds(other, head)
    clear(l - 1.227, r + 1.227, k - 1.227, f + 1.227)
  }
  for (const [x, z, y, u, v, turn] of roofPlan(52 + b.site.index)) {
    if (y > head + rise + 0.838) continue
    const w = (turn % 2 ? v : u) + 0.582
    const h = (turn % 2 ? u : v) + 0.582
    clear(x - w, x + w, z - h, z + h)
  }
  return lot
}

export function roof(b: Block) {
  const { site, head, crown } = b
  const { g, p, lod, deck, rock, eaves, height } = site
  const t = g.g
  const rimPlan = b.ring(head)
  const drawing = crown ? undefined : reservation(b)
  const outer = rimPlan.map(([x, z]): V => [x, head, z])
  if (!lod) {
    t.face(outer, deck, Y)
    if (!crown && !drawing) return
  } else {
    const rim = Math.min(0.892, height - head - 0.083)
    const inner = b.at(head, 0.63)
    const lift = ([x, y, z]: V): V => [x, y + rim, z]
    const lip = outer.map(lift),
      top = inner.map(lift)
    const fold = (f: number, rise: number) =>
      lip.map(([x, y, z], i): V => [x + (top[i][0] - x) * f, y + rise, z + (top[i][2] - z) * f])
    const flashing = drawing && site.fine ? [fold(0.125, 0.053), fold(0.893, 0.031)] : undefined
    for (let i = 0; i < outer.length; i++) {
      const j = (i + 1) % outer.length
      const a = rimPlan[i].radial,
        c = rimPlan[j].radial
      const dx = outer[j][0] - outer[i][0],
        dz = outer[j][2] - outer[i][2]
      t.face(
        [outer[i], outer[j], lip[j], lip[i]],
        b.publicHall ? site.style.lintel : b.garden ? site.style.rail : rock,
        [-dz, 0, dx],
        a && c ? [a, c, c, a] : undefined,
      )
      if (flashing) {
        const [outer, inner] = flashing
        t.face([lip[i], lip[j], outer[j], outer[i]], zinc, Y)
        t.face([outer[i], outer[j], inner[j], inner[i]], site.copper ? p.flank : p.rib, Y)
        t.face([inner[i], inner[j], top[j], top[i]], p.frame, Y)
      } else t.face([lip[i], lip[j], top[j], top[i]], p.rib, Y)
      const into: V[] | undefined = a && c ? [a, a, c, c].map(([x, , z]): V => [-x, 0, -z]) : undefined
      t.face([inner[i], top[i], top[j], inner[j]], eaves, [dz, 0, -dx], into)
    }
    t.face(inner, deck, Y)
  }
  if (crown && executive(g, site.theme, lod, 52 + site.index, head)) return
  if (drawing) {
    terrace(framing(b, drawing))
    auxiliary(b)
    return
  }
  const rise = crown ? b.free : Math.min(3.217, height - head - 0.563)
  const lot = available(b, rise)
  if (crown || (rise > 2.31 && room(lot) > 127)) plant(b, lot, rise)
}
