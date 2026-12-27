import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, Y, along, sub } from '../../vessel/geometry'
import { formedChannel } from '../../citykit/stackskin/pressing'
import { type Wall, down } from './frame'

const zinc = metal.satin(0x7e8a88)
const oldCopper = metal.enamel(0x804732)
const sooty = metal.carbon(0x242d31)

// The bevel opposite the escape stair carries services. Cut its reveal out
// of the panel itself. Even the hardware on a leaning transfer floor stays
// behind the outer survey and below the roof above it.
export function serviceChase(f: Wall) {
  const { b, site, lo, head, l, r, span, point, normal, right } = f
  const { g, p, ice, copper, fine, style, cheek, eaves } = site
  const t = g.g
  const getX = (u: number, y: number) =>
    u * span + (l + (r - l - span) * u) * (y - lo) / (head - lo)
  const at = (u: number, y: number, d = 0) => point(getX(u, y), y, d)
  const panel = (a: number, c: number, low: number, high: number, d = 0) =>
    [at(a, high, d), at(c, high, d), at(c, low, d), at(a, low, d)]
  const exposed = b.shaft || normal[2] * b.hand < 0
  const length = Math.min(span, r - l)
  if (!exposed || length < 3 || head - lo < 11.8) {
    g.sheet(b.shaft || b.work ? tile.rib : tile.cladding, cheek[0], f.skin, normal)
    return
  }
  const width = Math.min(length * 0.63, ice ? 3.32 : copper ? 4.64 : 2.718)
  const mid = normal[2] > 0 ? 0.412 : 0.586
  const a = mid - width / length * 0.5,
    c = mid + width / length * 0.5
  const sill = lo + Math.min(2.14, 0.051 * (head - lo)),
    high = head - Math.min(2.86, 0.084 * (head - lo))
  const inset = Math.min(0.628, width * 0.235)
  const d = ice ? 0.696 : copper ? 1.022 : 0.917
  const A = a + inset / length,
    B = c - inset / length
  const foot = sill + 0.284,
    crown = high - 0.193
  const mouth = panel(a, c, sill, high),
    seat = panel(A, B, foot, crown, d)
  const back: V = [-right[0], 0, -right[2]]
  t.face(panel(0, a, lo, head), b.shaft ? style.rail : cheek, normal)
  t.face(panel(c, 1, lo, head), b.work ? site.rock : style.pier, normal)
  t.face(panel(a, c, lo, sill), style.lintel, normal)
  t.face(panel(a, c, high, head), style.lintel, normal)
  const sides = [down, back, Y, right]
  const lining = [sooty, eaves, p.flank, p.frame]
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    t.face([mouth[i], mouth[j], seat[j], seat[i]], lining[i], sides[i])
  }
  const run = crown - foot
  const bays = Math.min(7, Math.max(1, Math.round(run / (b.shaft ? 27.323 : 16.82))))
  const spread = (B - A) * length

  if (copper) {
    // A ceramic screen breaks the wind in front of each separate bank of
    // intakes. The projecting sill and its folded nose shed settled grit.
    for (let j = 0; j < bays; j++) {
      const y = foot + (j * run) / bays,
        y1 = foot + ((j + 1) * run) / bays
      const top = y + (y1 - y) * (j % 3 === 1 ? 0.56 : 0.73)
      g.sheet(tile.vent, 0x917868, panel(A, B, y, top, d), normal)
      g.sheet(tile.rib, 0x684532, panel(A, B, top, y1, d), normal)
      const a0 = at(A, top, d),
        b0 = at(B, top, d)
      const a1 = at(A, top - 0.292, 0.088),
        b1 = at(B, top - 0.292, 0.088)
      const a2 = at(A, top - 0.476, 0.127),
        b2 = at(B, top - 0.476, 0.127)
      t.face([a0, b0, b1, a1], p.flank, Y)
      t.face([a1, b1, b2, a2], j === 0 ? p.trim : oldCopper, normal)
      t.face([a2, b2, b0, a0], eaves, down)
      if (fine) {
        t.face([a0, a1, a2], oldCopper, back)
        t.face([b0, b1, b2], cheek, right)
        const u = A + 0.083 * (B - A)
        const end = B - 0.083 * (B - A)
        for (let i = 1; i < 4; i++) {
          const y0 = top - 0.6 - 0.512 * i
          t.beam(site.rock, at(u, y0, d - 0.091), at(end, y0, d - 0.091), 0.148, 0.253)
        }
      }
    }
  } else if (ice) {
    // An insulated cover rides in a stepped pocket. Slipping saddles take
    // expansion along the riser, with a short tracer at the access floor.
    t.face(seat, sooty, normal)
    const w = 0.778 * spread
    const x = getX(mid, foot)
    formedChannel(t, f, x, foot, crown, w, 0.091, d + 0.062, getX(mid, crown) - x,
      b.work ? p.flank : site.chalk, p.frame, true)
    const n = Math.min(bays + 1, 5)
    for (let i = 0; i < n; i++) {
      const y = foot + (i + 0.331) * run / n
      const lo = at(A, y, 0.114),
        hi = at(B, y, 0.114)
      t.beam(i === 0 ? p.trim : p.frame, lo, hi, 0.421, 0.218)
      if (fine && i === 0)
        t.beam(site.paper, at(mid, y, 0.013), at(mid + (B - A) * 0.351, y, 0.013), 0.117, 0.052)
    }
  } else {
    // Roof water runs in a zinc leader. The head and toe enter covered
    // boots. The continuous bore, couplings and straps follow the rake.
    t.face(seat, sooty, normal)
    const a0 = at(mid, foot - 0.462, 0.538),
      b0 = at(mid, crown + 0.389, 0.538)
    const axis = along(a0, b0),
      radius = Math.min(0.39, spread * 0.297)
    const n = fine ? 18 : 8
    const h = Math.hypot(...sub(b0, a0))
    t.turn(zinc, a0, [[0, radius], [h, radius]], n, axis)
    if (fine) {
      for (const q of [0.056, 0.929]) {
        const y = foot + q * run
        t.beam(style.rail, at(A, y, 0.549), at(B, y, 0.549), 0.243, 0.821)
      }
      for (let k = 1; k <= bays; k++) {
        const y = h * (k - 0.511) / bays
        const bore = radius * 0.91,
          outer = radius + 0.053
        t.turn(eaves, a0, [
          [y - 0.124, bore],
          [y - 0.124, outer],
          [y + 0.124, outer],
          [y + 0.124, bore],
        ], n, axis)
      }
    }
  }
}
