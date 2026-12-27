import { tile } from '../../port/kit'
import { label } from '../../port/legends'
import { plate as placard } from '../valley/rigging'
import { metal, press } from '../../port/metalwork'
import { type V, Y, Z, X } from '../../vessel/geometry'
import { inscription } from '../estates/front'
import { both, type Site, ribbon } from '../valley/frame'
import { washed } from './foot'

const rubber = metal.elastic(0x191f22)
const plate = metal.grit(0x535a58)

// Heated anti-slip landing with a poured entry ramp. Nothing extends
// through the ground surface. The ramp returns to grade at its own lip.
function apron(b: Site, l: number, r: number, z: number) {
  const { t } = b
  const p = (x: number, h: number, d: number): V => [x, h, z + d]
  const a = p(l, 0.216, -0.54),
    c = p(r, 0.216, -0.54),
    u = p(l, 0.216, 6.12),
    v = p(r, 0.216, 6.12)
  const e = p(l + 1.1, 0, 8.74),
    f = p(r - 1.1, 0, 8.74)
  b.g.heatedFloor(() => {
    washed(b, [a, c, v, u], Y, plate, 0.38, 1.21)
    washed(b, [u, v, f, e], Y, b.retaining, 0.97, 0.58)
    for (const [x, start, head, foot, normal] of [
      [l, a, u, e, [-1, 0, 0] as V],
      [r, c, v, f, X],
    ] as const) {
      t.face([p(x, 0, -0.54), start, head, p(x, 0, 6.12)], b.p.frame, normal)
      t.face([p(x, 0, 6.12), head, foot], b.p.frame, normal)
    }
  })
}

// Service counter separated from the shift entrance by a load-bearing
// fin. The recess is cast around the whole door, glazing and badges.
export function office(b: Site, word: string, l: number, r: number, z: number, freight = false) {
  const { t, g, p, fine, dry, ice } = b
  if (!b.mid) return
  const x = (l + r) * 0.5,
    half = (r - l) * 0.5,
    door = l + 4.37
  const front = z + 3.53,
    lip = z + (dry ? 7.58 : ice ? 6.97 : 6.18)
  const sign = ice ? p.trim : freight ? b.brick : p.frame
  const w = half * 2 - 10.44
  const mode = freight ? tile.shutter : tile.offices
  const enter = front + 0.09
  apron(b, l, r, z)
  // Paired service rooms. The skewed canopy follows the rain drain and
  // its leading edge has both a folded lip and a separate shielded lamp.
  t.loft(
    p.frame,
    [
      [-0.68, half - 0.37, 2.76, 0.37],
      [2.86, half - 0.41, 2.71, 0.56],
      [3.53, half - 0.95, 2.61, 0.29],
    ],
    [x, 2.91, z],
    [Z, X, Y],
  )
  t.loft(
    dry ? b.brick : ice ? b.zinc : p.flank,
    [
      [-0.62, half - 0.77, 1.12, 0.32],
      [2.31, half, 1.17, 0.51],
      [lip - z, half - 0.66, 0.54, 0.24, 0, ice ? -0.43 : 0.25],
    ],
    [x, 6.07, z],
    [Z, X, Y],
  )
  t.box(p.dark, [x, 5.09, z + 4.46], [r - l - 1.77, 0.68, 2.92])
  t.box(b.lamp, [door, 4.75, z + 5.51], [4.82, 0.133, 0.42])
  g.sheet(
    tile.door,
    0xc5cecf,
    [
      [door - 1.37, 3.34, enter],
      [door + 1.37, 3.34, enter],
      [door + 1.37, 0.216, enter],
      [door - 1.37, 0.216, enter],
    ],
    Z,
  )
  ribbon(
    b,
    mode,
    [l + 8.34, freight ? 0.32 : 1.1, front],
    [r - 2.1, freight ? 0.32 : 1.1, front],
    freight ? 4.13 : 3.09,
    0.81,
    7.26,
  )
  const counter = l + 8.34 + w * 0.5
  t.box(freight ? p.frame : b.zinc, [counter, 0.68, front + 0.35], [w + 0.46, 0.91, 1.49])
  t.box(sign, [l + 7.27, 2.32, front + 0.41], [1.31, 4.42, 1.34])
  t.box(b.signal, [l + 7.27, 2.4, front + 1.07], [0.136, 2.92, 0.09])
  const height = ice ? 5.58 : 6.27
  t.box(p.dark, [x, height, lip + 0.07], [r - l - 3.22, 1.54, 0.61])
  const title = freight ? b.lamp : b.signal
  if (fine) inscription(g, word, [x, height, lip + 0.401], r - l - 5.3, 1.21, title, true, true)
  else placard(b, freight ? label.cargo : label.lift, [x, height, lip + 0.411], 5.53, 1.31, 0.64)
  // The rollover shields sit on feet behind the approach lip. Their
  // knee braces return into the canopy and remain off the clear route.
  for (const s of both) {
    const u = x + s * (half - 1.53)
    t.beam(p.frame, [u, 0.19, z + 4.87], [u, 5.53, z + 5.61], 0.49, 0.63, fine ? 0.074 : 0)
    if (fine) {
      t.box(b.retaining, [u, 0.69, z + 4.91], [0.78, 1.07, 1.04], 0.13)
      t.box(p.trim, [u, 0.91, z + 5.411], [0.62, 0.223, 0.15])
      t.beam(b.zinc, [u, 3.64, z + 5.34], [u, 5.83, lip - 0.31], 0.24, 0.37, 0.04)
    }
  }
  if (!fine) return
  press(
    t,
    p.rib,
    [door, 1.827, front + 0.04],
    [
      [-0.17, 3.47, 3.59, 0.26],
      [0.38, 3.34, 3.54, 0.27],
      [0.55, 3.14, 3.37, 0.19, p.trim],
      [0.476, 2.86, 3.21, 0.16, rubber],
      [-0.044, 2.79, 3.12, 0.14],
    ],
    3,
  )
  t.box(b.p.dark, [door, 4.04, front + 0.37], [4.14, 0.97, 1.58], 0.16)
  placard(b, label.warning, [door, 4.03, front + 1.181], 3.17, 0.72, 0)
  t.box(b.zinc, [door, 0.32, front + 0.51], [3.49, 0.23, 1.46], 0.045)
  const q = door + 2
  t.box(rubber, [q, 1.61, front + 0.24], [0.48, 0.79, 0.56], 0.104)
  t.box(b.signal, [q, 1.68, front + 0.529], [0.31, 0.33, 0.056])
  // Clamped security grille and a light under the shelf.
  const n = Math.max(2, Math.round(w / (freight ? 3.46 : 2.41)))
  for (let k = 0; k <= n; k++) {
    const j = l + 8.34 + (w * k) / n
    t.box(k === 0 || k === n ? p.rib : b.rail, [j, 2.78, front + 0.83], [0.147, 3.45, 0.24])
  }
  t.box(rubber, [counter, 4.21, front + 0.67], [w + 0.51, 0.24, 1.68])
  t.box(b.lamp, [counter, 4.12, front + 1.472], [w * 0.71, 0.132, 0.21])
  if (!freight) t.box(b.zinc, [counter, 1.14, front + 0.91], [w + 0.76, 0.18, 1.79], 0.047)
  for (const y of [1.48, 3.71])
    t.pipe(b.rail, [counter - w * 0.5, y, front + 0.9], [counter + w * 0.5, y, front + 0.9], 0.071, 7)
}
