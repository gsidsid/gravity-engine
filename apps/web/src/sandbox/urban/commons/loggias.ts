import { tile } from '../../port/kit'
import { type Coating, type V } from '../../vessel/geometry'
import { type Wall, plane, level, left, down, signs, Z, X, Y, zinc, oak } from './district'
import { frame } from '../roofline/setback/access/frame'
import { gates } from '../roofline/setback/access/survey'
import { portal, transom } from '../roofline/setback/access/portal'

// One section through the panelled shoulder and one through the loggia.
// The inside wall is continuous behind the individual private terraces.
function opening(e: Wall) {
  const { b, d, w } = e
  const { g, t, p } = d
  const { top, lo, belt, main, streetHead } = b
  const layout = frame(e)
  const { a, c, z, low, high, pitch, count } = layout
  const sill = lo ? lo : streetHead
  t.face(plane(-w, w, high, top, 0), main, Z)
  t.face(plane(-w, a, low, high, 0), main, Z)
  t.face(plane(c, w, low, high, 0), b.bridge ? p.flank : main, Z)
  t.face(level(a, c, high, z, 0), d.iron, down)
  const cheek = (x: number, h: number, k: number): V[] => [
    [x, h, z],
    [x, k, z],
    [x, k, 0],
    [x, h, 0],
  ]
  t.face(cheek(a, low, high), main, X)
  t.face(cheek(c, low, high), belt, left)
  // The gallery cuts out a complete bay on the first floor only. Adjacent
  // occupied bays keep their window pitch and the projecting slab above.
  const doors = lo ? gates(e) : []
  const split = doors.length && count > 1 ? low + pitch : high
  const ordinary = (start: number, end: number) => {
    t.face(plane(start, end, sill, low, 0), belt, Z)
    const l = Math.max(a, start),
      r = Math.min(c, end)
    t.face(level(l, r, low, z, 0), d.deck, Y)
    if (doors.length && r - l < 1.14) t.face(plane(l, r, low, split, z), p.frame, Z)
    else g.sheet(b.id, 0xe2e5dc, plane(l, r, low, split, z), Z)
  }
  let start = -w
  for (const gate of doors) {
    const l = gate.x - gate.half,
      r = gate.x + gate.half
    ordinary(start, l)
    portal(e, gate, z)
    transom(e, gate, z, split)
    start = r
  }
  ordinary(start, w)
  if (split < high) g.sheet(b.id, 0xe2e5dc, plane(a, c, split, high, z), Z)
  return { e, ...layout }
}
type Opening = ReturnType<typeof opening>

function blade(o: Opening, x: number, w: number, m: Coating) {
  const { e, a, c, z, low, high } = o
  const { t } = e.d
  const l = Math.max(a, x - w * 0.5),
    r = Math.min(c, x + w * 0.5)
  if (r - l < 0.089) return
  const f = -0.074
  t.face(plane(l, r, low, high, f), m, Z)
  for (const u of [l, r]) {
    if (u === a || u === c) continue
    t.face(
      [
        [u, low, z],
        [u, low, f],
        [u, high, f],
        [u, high, z],
      ],
      e.d.shadow,
      u === l ? left : X,
    )
  }
}

// The same strip of floor supports solid weather guards on the windy
// exposure, full-height winter glazing on the sunny side in an ice city,
// and folded slatted sunbreaks over a narrow planter in the dry belt.
function balcony(o: Opening, y: number, i: number, step: number) {
  const { e, a, c, z } = o
  const { d, b, hand } = e
  const { t, p, ice, dry, fine } = d
  const wide = c - a
  const s = (i % 3 === 2 ? -1 : 1) * hand
  const trim = wide * (b.long ? 0.076 : b.sun ? 0.184 : b.civic ? 0.138 : 0.109)
  const l = a + (s < 0 ? 0.033 : trim),
    r = c - (s > 0 ? 0.048 : trim * 0.779)
  const v = -(i % 2 ? 0.19 : 0.347)
  const tall = ice && (b.sun || b.bridge)
  const height = tall ? step - 0.499 : Math.min(step * 0.324, 1.037)
  const h = y + height
  const lip = y - 0.263
  t.face(level(l, r, lip, z, v), d.iron, down)
  t.face(plane(l, r, lip, y, v), b.belt, Z)
  t.face(level(l, r, y, z, v), d.deck, Y)
  const x = (l + r) * 0.5,
    w = r - l
  if (tall) d.g.sheet(tile.glazing, 0xe1ded5, plane(l, r, y, h, v - 0.104), Z)
  else
    t.face(plane(l, r, y, h, v - 0.104), b.shop ? p.rib : b.sun ? p.glass : i % 3 ? b.main : p.flank, Z)
  if (!fine || y > 43.65) return
  for (const s of signs) {
    const u = s > 0 ? r : l
    t.face(
      [
        [u, lip, z],
        [u, lip, v],
        [u, y, v],
        [u, y, z],
      ],
      p.frame,
      [s, 0, 0],
    )
    t.face(
      [
        [u, y, z],
        [u, y, v - 0.104],
        [u, h, v - 0.104],
        [u, h, z],
      ],
      b.belt,
      [s, 0, 0],
    )
  }
  const n = Math.min(14, Math.max(2, Math.round(w / (b.bridge ? 3.126 : 4.334))))
  const frame = dry ? oak : zinc
  d.box(frame, x, h - 0.011, v - 0.076, w - 0.043, 0.126, 0.137)
  for (let j = 0; j <= n; j++) {
    const q = l + 0.094 + ((w - 0.188) * j) / n
    d.flat(p.frame, q, (h + y) * 0.5, v - 0.096, 0.117, h - y)
    if (!(dry || b.long) || i % 3 !== 0 || j === 0 || j === n || j % 2) continue
    const high = y + step - 0.373
    t.beam(d.trellis, [q, y - 0.067, v - 0.174], [q + s * 0.713, high, v - 0.613], 0.291, 0.363)
  }
  if (dry && !b.civic) {
    const q = s > 0 ? r - w * 0.315 : l + w * 0.315
    d.box(p.trim, q, h - 0.194, v - 0.058, w * 0.392, 0.116, 0.142)
  } else if (!ice && b.sun && i % 2 === 1) {
    d.box(d.accent, x, y + 0.233, v - 0.066, w * 0.484, 0.321, 0.184)
  }
}

function occupation(o: Opening) {
  const { e, a, c, z, low, high, count, pitch, bays: spans, riser } = o
  const { b, d, major } = e
  const { fine, t, p } = d
  const wide = c - a,
    height = high - low
  if (wide < 4.071) return
  // Service risers line up over one another. One split flight opens in a
  // wide facade, carrying the same weather louvre through every landing.
  if (riser) {
    const { x, belt } = riser
    blade(o, x, belt, b.civic ? d.accent : b.main)
    d.g.sheet(
      b.shop ? tile.vent : tile.ribbon,
      0xd3c9bc,
      plane(x - 0.316 * belt, x + 0.316 * belt, low + 0.472, high - 0.334, -0.066),
      Z,
    )
    if (fine) {
      for (let j = 1; j < count; j++) {
        const y = low + j * pitch
        d.flat(d.accent, x, y, -0.058, belt * 0.793, 0.348)
      }
    }
  }
  if (!major || b.civic || wide < 9.81) {
    const stride = fine ? 1 : 3
    for (let j = stride; j < count; j += stride) {
      const y = low + j * pitch
      t.face(plane(a, c, y - 0.143, y + 0.161, z + 0.008), b.belt, Z)
    }
  } else {
    const stride = fine ? 1 : count > 18 ? 4 : count > 8 ? 3 : 2
    for (let j = 1; j < count; j++) {
      if (!fine && j % stride !== 1) continue
      if (fine && low + j * pitch > 51.4 && j % 2 === 0) continue
      if (j % 5 === 0 && !b.sun && !b.long) {
        t.face(plane(a, c, low + j * pitch - 0.363, low + j * pitch + 0.331, z + 0.008), b.main, Z)
        continue
      }
      balcony(o, low + j * pitch, j, pitch)
    }
  }
  if (!fine) return
  for (let j = 1; j < spans; j++) {
    const x = a + (wide * j) / spans
    if (riser && Math.abs(x - riser.x) < 2.339) continue
    if (!major || j % 4 !== 2 || height < 4.11) {
      // A rolled seam bears on the glass. The horizontal trim is deeper
      // than this strip where the two pass across one another.
      t.face(plane(x - 0.072, x + 0.072, low, high, z + 0.0047), p.frame, Z)
    } else blade(o, x, b.sun ? 0.293 : 0.396, j % 3 === 0 ? d.accent : b.belt)
  }
}

export function elevation(e: Wall) {
  const { b, d, w, main, major } = e
  if (!d.mid) {
    const y = b.lo + Math.min(b.lo ? 1.676 : 4.786, (b.top - b.lo) * 0.243)
    if (major) d.t.face(plane(-w, w, b.lo, y, 0), main ? b.belt : b.main, Z)
    const start = major ? y : b.lo
    const end = main ? b.top - Math.min(2.223, (b.top - start) * 0.14) : b.top
    d.g.sheet(b.id, 0xdbdfd5, plane(-w, w, start, end, 0), Z)
    if (main) d.t.face(plane(-w, w, end, b.top, 0), b.main, Z)
    return
  }
  occupation(opening(e))
}
