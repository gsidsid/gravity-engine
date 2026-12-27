import { roofPlan } from '../roofs'
import { headlight, leeward } from './intakes'
import { type V, Y } from '../../vessel/geometry'
import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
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

function utility(b: Block, lot: Lot, h: number) {
  const { head, site, crown } = b
  const { p, g, lod, copper, ice, eaves, accent, chalk, cheek, fine } = site
  const t = g.g
  const [x, X, z, Z] = lot
  const turn = Z - z > X - x
  const depth = turn ? X - x : Z - z
  const width = turn ? Z - z : X - x
  const n = Math.min(copper ? 3 : 2, Math.max(1, Math.floor(width / (ice ? 23.173 : 16.223))))
  const run = width / n
  const coldStore = ice || b.garden
  const l = coldStore ? 0.134 : copper ? 0.089 : 0.221,
    r = coldStore ? 0.49 : copper ? 0.709 : 0.587
  const sill = ice ? 0.351 : copper ? 0.79 : 0.593
  const pitch = Math.min(depth * (crown ? 0.677 : 0.57), ice ? 13.736 : 9.521)
  const lane = depth - pitch
  const axis: V = turn ? [0, 0, 1] : [1, 0, 0]
  const facing: V = turn ? [1, 0, 0] : [0, 0, 1]
  const reverse: V = [-facing[0], 0, -facing[2]]
  const at = (u: number, y: number, d: number): V =>
    turn ? [x + d, head + y, z + u] : [x + u, head + y, z + d]
  const ward = site.hand === 1 ? 0.081 : 0.751
  const start = lane * ward
  const profile = (u: number, end: boolean) => {
    const edge = end ? -1 : 1
    return [
      at(u, -0.176, start),
      at(u, h * sill, start),
      at(u + edge * 1.177, h, start + l * pitch),
      at(u + edge * 1.177, h, start + r * pitch),
      at(u, h * 0.429, start + pitch),
      at(u, -0.176, start + pitch),
    ]
  }
  // Each plant room discharges across its own leeward screen. Its roof
  // rake is also the actual outline used by the long-range drawing.
  for (let i = 0; i < (lod ? n : 1); i++) {
    const low = lod ? run * (i + 0.063) : 0.063 * run
    const high = lod ? run * (i + 0.947) : width - 0.053 * run
    const a = profile(low, false),
      c = profile(high, true)
    if (!lod) {
      t.face([a[0], a[2], a[3], a[5]], cheek, [-axis[0], 0, -axis[2]])
      t.face([c[0], c[2], c[3], c[5]], ice ? p.rib : accent, axis)
      t.face([a[0], a[2], c[2], c[0]], p.frame, reverse)
      t.face([a[2], a[3], c[3], c[2]], b.work ? p.frame : site.rock, Y)
      t.face([a[3], a[5], c[5], c[3]], b.garden || ice ? p.glass : accent, facing)
      continue
    }
    for (let k = 2; k < a.length; k++) {
      t.face([a[0], a[k - 1], a[k]], cheek, [-axis[0], 0, -axis[2]])
      t.face([c[0], c[k - 1], c[k]], ice ? p.rib : accent, axis)
    }
    t.face([a[0], a[1], c[1], c[0]], p.frame, reverse)
    t.face([a[1], a[2], c[2], c[1]], ice ? chalk : p.flank, reverse)
    headlight(b, a, c, i)
    leeward(b, a, c, facing)
    g.sheet(tile.vent, 0xb8b7ae, [a[4], c[4], c[5], a[5]], facing)
    t.beam(
      p.trim,
      at(low + 0.284, h * 0.433, start + pitch),
      at(high - 0.284, h * 0.433, start + pitch),
      0.188,
      0.169,
    )
    if (!fine) continue
    const bays = Math.ceil((high - low - 2.354) / 3.497)
    for (let k = 0; k <= bays; k++) {
      const q = low + 1.177 + ((high - low - 2.354) * k) / bays
      t.beam(
        coldStore ? chalk : p.rib,
        at(q, h - 0.139, start + pitch * r + 0.103),
        at(q, h * 0.401, start + pitch),
        0.23,
        0.181,
      )
    }
  }
  if (!lod || lane < 4.124) return
  const rack = lane * (ward < 0.5 ? 0.56 : 0.36) + (ward < 0.5 ? pitch : 0)
  const a0 = width * 0.087,
    a1 = width * 0.911
  t.beam(cheek, at(a0, 0.573, rack), at(a1, 0.573, rack), 1.257, 2.933)
  const vents = Math.min(site.height > 305 ? 4 : 6, Math.max(1, Math.floor((a1 - a0) / 4.38)))
  for (let j = 0; j < vents; j++) {
    const u = a0 + ((a1 - a0) * (j + 0.5)) / vents
    const y = Math.min(2.185, h * 0.761)
    if (fine && (crown || head < (site.masses.length >= 12 ? 72 : 147))) {
      t.pipe(p.flank, at(u, 1.164, rack), at(u, y, rack), 1.376, 10, 1.226)
      t.pipe(eaves, at(u, y - 0.045, rack), at(u, y + 0.063, rack), 1.107, 10)
      for (let k = -3; k <= 3; k++) {
        const d = 0.281 * k,
          w = Math.sqrt(1.21 - d * d)
        t.beam(p.rib, at(u - w, y + 0.073, rack + d), at(u + w, y + 0.073, rack + d), 0.089, 0.103)
      }
      t.pipe(metal.satin(), at(u, 0.644, rack), at(u, 0.644, start + pitch * 0.5), 0.247, 6)
    } else {
      const v = 1.108
      g.sheet(
        tile.turbine,
        0xccccbc,
        [
          at(u - v, 1.215, rack - v),
          at(u + v, 1.215, rack - v),
          at(u + v, 1.215, rack + v),
          at(u - v, 1.215, rack + v),
        ],
        Y,
      )
    }
  }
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
  if (drawing) {
    terrace(framing(b, drawing))
    return
  }
  const rise = crown ? b.free : Math.min(3.217, height - head - 0.563)
  const lot = available(b, rise)
  if (crown || (rise > 2.31 && room(lot) > 127)) utility(b, lot, rise)
}
