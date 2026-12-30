import { inscription } from '../../estates/front'
import { tile } from '../../../port/kit'
import { metal } from '../../../port/metalwork'
import { type V, type Coating, Y, Z } from '../../../vessel/geometry'
import {
  type Hall,
  street,
  walk,
  paper,
  dark,
  back,
  signs,
  zinc,
  copper,
  warm,
  vertical,
  mix,
  lift,
} from './setting'

const plum = metal.enamel(0x7e3341)
const orange = metal.enamel(0xc77a30)
const moss = metal.enamel(0x357066)
const menu = metal.optic(0xa6c3bd)
type Booth = [x: number, width: number, front: number, height: number, words: string, colour: Coating]
const outlets: Booth[][] = [
  [
    [-18.112, 13.114, 2.747, 3.771, 'TICKETS', moss],
    [10.337, 9.226, 3.533, 3.378, 'INFORMATION', plum],
  ],
  [[-19.503, 7.46, 3.951, 3.326, 'TEA', moss]],
  [
    [-23.613, 10.274, 2.114, 3.386, 'SPICE', orange],
    [-10.185, 12.282, 1.499, 3.558, 'GROCER', moss],
    [5.416, 9.027, 2.049, 3.341, 'NOODLES', plum],
    [20.893, 13.227, 1.719, 3.769, 'BAKERY', orange],
  ],
]

// Three seven-segment digits sit under the lip of the weighing tray. The
// scale faces down the market street, so the units run toward negative X.
const segments = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f]
function readout(d: Hall, x: number, y: number, z: number, bay: number) {
  const { t } = d
  t.face(vertical(x, y, z, 0.902, 0.318), dark, back)
  const led = (u: number, v: number, w: number, h: number) =>
    t.face(vertical(x + u, y + v, z - 0.009, w, h), menu, back)
  const weight = [136, 85, 207, 162, 74, 128][bay % 6]
  for (const [i, divisor] of [100, 10, 1].entries()) {
    const mask = segments[Math.floor(weight / divisor) % 10]
    const a = i === 0 ? 0.328 : i === 1 ? 0.109 : -0.057
    if (mask & 1) led(a, 0.102, 0.102, 0.017)
    if (mask & 2) led(a - 0.053, 0.051, 0.017, 0.074)
    if (mask & 4) led(a - 0.053, -0.051, 0.017, 0.074)
    if (mask & 8) led(a, -0.102, 0.102, 0.017)
    if (mask & 16) led(a + 0.053, -0.051, 0.017, 0.074)
    if (mask & 32) led(a + 0.053, 0.051, 0.017, 0.074)
    if (mask & 64) led(a, 0, 0.102, 0.017)
  }
  led(0.222, -0.098, 0.022, 0.022)
  d.name('KG', x - 0.293, y - 0.051, z - 0.009, 0.211, 0.128, paper)
  t.face(vertical(x - 0.292, y + 0.079, z - 0.009, 0.193, 0.024), warm, back)
}

// Cabinets, drawers and a weighing counter seen between the columns.
function counter(d: Hall, x: number, z: number, w: number, color: Coating, bay: number) {
  const { g, p, box, t, kind } = d
  const y = street + 1.066
  box(p.frame, x, street + 0.508, z, w, 1.016, 1.037)
  box(d.trim, x, y, z, w + 0.223, 0.131, 1.215)
  g.sheet(tile.rib, 0xbcbab3, vertical(x, street + 0.471, z - 0.529, w - 0.166, 0.657), back)
  box(color, x, y - 0.208, z - 0.534, w - 0.035, 0.211, 0.053)
  if (kind !== 2) {
    // Contactless reader and the small tilted monitor behind it.
    box(zinc, x, street + 1.231, z + 0.129, 0.131, 0.222, 0.164)
    t.beam(
      p.dark,
      [x - 0.43, street + 1.538, z + 0.061],
      [x + 0.43, street + 1.538, z + 0.061],
      0.566,
      0.087,
    )
    t.face(vertical(x, street + 1.533, z + 0.009, 0.763, 0.455), d.glass, back)
    box(p.rib, x + 0.618, y + 0.134, z - 0.364, 0.237, 0.17, 0.251)
    t.face(vertical(x + 0.618, y + 0.138, z - 0.497, 0.154, 0.081), d.light, back)
    return
  }
  const a = x - w * 0.267
  box(copper, a, y + 0.146, z - 0.176, w * 0.38, 0.162, 0.632)
  const fruit = [plum, orange, d.leaf, paper]
  for (let k = -1; k <= 1; k++) {
    const q = a + k * 0.318
    t.pipe(
      fruit[(bay + k + 4) % 4],
      [q, y + 0.217, z - 0.243],
      [q, y + 0.398, z - 0.243],
      0.137,
      10,
      0.109,
    )
  }
  const u = x + w * 0.235
  box(p.dark, u, y + 0.339, z + 0.331, w * 0.337, 0.537, 0.109)
  readout(d, u, y + 0.339, z + 0.268, bay)
  box(d.stone, u, y + 0.622, z + 0.134, w * 0.356, 0.077, 0.552)
  box(zinc, u, y + 0.671, z - 0.122, w * 0.356 - 0.023, 0.052, 0.031)
}

function stall(d: Hall, [x, w, z, h, words, color]: Booth, index: number) {
  const { g, t, p, fine, mid, kind, quad, box } = d
  const top = street + h,
    market = kind === 2
  const l = x - w * 0.5,
    v = z + (market ? 2.73 : 2.081)
  const y = top + (market ? 0.639 : 0.294)
  const roof = (a: number): V => [l + w * a, top, z]
  const eave = (a: number): V => [l + w * a, y, v]
  const face = (a: number, q: number): V => mix(roof(a), eave(a), q)
  if (!mid) {
    quad(color, roof(0), roof(1), eave(1), eave(0), Y)
    t.face(vertical(x, street + h * 0.5, z, w, h), d.trim, back)
    return
  }
  const strips = fine && market ? 9 : 1
  for (let k = 0; k < strips; k++) {
    const a = k / strips,
      b = (k + 1) / strips
    const m = market ? (k % 2 ? paper : color) : d.roof
    quad(m, roof(a), roof(b), eave(b), eave(a), Y)
    quad(k % 2 ? d.trim : color, roof(a), roof(b), lift(roof(b), -0.24), lift(roof(a), -0.24), back)
  }
  // Canvas backed by a pale lining with a closed return at both ends.
  quad(
    paper,
    lift(roof(0), -0.151),
    lift(eave(0), -0.151),
    lift(eave(1), -0.151),
    lift(roof(1), -0.151),
    [0, -1, 0],
  )
  for (const k of [0, 1])
    quad(p.frame, roof(k), eave(k), lift(eave(k), -0.151), lift(roof(k), -0.151), [
      k === 0 ? -1 : 1,
      0,
      0,
    ])
  t.beam(p.frame, eave(0.0016), eave(0.9984), 0.16, 0.115)
  const n = Math.max(2, Math.round(w / 4.92))
  for (let k = 0; k <= n; k++) {
    const a = 0.017 + (0.966 * k) / n,
      u = l + w * a
    box(p.rib, u, street + h * 0.5, z + 0.144, 0.151, h + 0.041, 0.174)
    if (!fine) continue
    t.beam(zinc, roof(a), eave(a), 0.103, 0.127)
    t.beam(p.frame, face(a, 0.021), [u, top - 0.972, z + 0.141], 0.091, 0.084)
    box(p.dark, u, street + 0.263, z + 0.141, 0.249, 0.523, 0.292)
    box(p.frame, u, street + (h + y - top) * 0.5, v - 0.082, 0.161, h + y - top, 0.202)
    box(d.light, u, top - 0.258, z + 0.062, 0.096, 0.227, 0.152)
  }
  g.sheet(
    market ? tile.shutter : tile.transit,
    0xdfddd3,
    vertical(x, street + (y - street) * 0.5, v - 0.122, w - 0.092, y - street),
    back,
  )
  if (!fine) return
  const width = Math.min(w * 0.784, Math.max(3.47, words.length * 0.531))
  box(color, x, top - 0.316, z - 0.138, width, 0.698, 0.38, 0.065)
  box(p.dark, x, top - 0.333, z - 0.354, width - 0.183, 0.546, 0.082)
  d.name(words, x, top - 0.324, z - 0.405, width - 0.501, 0.407, menu)
  box(d.light, x, top - 0.688, z - 0.198, width - 0.221, 0.062, 0.121)
  for (let j = 0; j < n; j++) {
    const q = (j + 0.5) / n,
      u = l + w * q
    counter(d, u, z + 0.654, w / n - 0.51, color, index + j)
    if (market) {
      for (let s = 0; s < 2; s++) {
        const high = street + 1.421 + s * 0.544
        box(d.trim, u, high, v - 0.341, w / n - 0.382, 0.107, 0.491)
        for (let k = -1; k <= 1; k++) {
          const m = k === 0 ? paper : s === 0 ? plum : d.leaf
          box(m, u + k * 0.637, high + 0.247, v - 0.334, 0.579, 0.389, 0.381)
        }
      }
    }
    const c = face(q, 0.482)
    t.pipe(dark, c, lift(c, -0.437), 0.017, 8)
    t.pipe(copper, lift(c, -0.316), lift(c, -0.511), 0.078, 12, 0.293)
    t.pipe(warm, lift(c, -0.503), lift(c, -0.551), 0.222, 12, 0.191)
    if (j === 0) g.lamp(lift(c, -0.61), warm[0], 1.19, -1)
  }
}

// Mezzanine landing, wayfinding plates and illuminated return wall.
export function shops(d: Hall) {
  const { t, g, p, mid, fine, kind, box } = d
  for (const [i, row] of outlets[kind].entries()) stall(d, row, i)
  if (!mid) return
  const z = 7.791,
    lo = street + 0.23,
    h = 4.281
  const n = kind === 0 ? 7 : kind === 1 ? 5 : 8,
    w = 64 / n
  for (let k = 0; k < n; k++) {
    const q = -32 + (k + 0.5) * w
    g.sheet(
      kind === 2 && k % 3 === 0 ? tile.service : tile.glazing,
      d.ice ? 0xffe1b9 : 0xd0dbdf,
      vertical(q, lo + h * 0.5, z, w, h),
      back,
    )
    if (!fine) continue
    box(p.frame, q, street + 0.16, z - 0.043, w - 0.052, 0.307, 0.221)
    for (const side of signs)
      box(p.rib, q + side * (w * 0.5 - 0.069), street + 2.37, z - 0.063, 0.121, 4.69, 0.238)
    box(p.frame, q, street + 3.416, z - 0.098, w - 0.131, 0.168, 0.214)
    if (k % 3 === 0) {
      box(d.accent, q, street + 1.415, z - 0.228, 3.034, 2.831, 0.327)
      g.sheet(tile.glazing, 0xc7d4d4, vertical(q, street + 1.597, z - 0.398, 2.718, 2.143), back)
      box(zinc, q, street + 1.289, z - 0.456, 0.073, 2.471, 0.125)
      for (const s of signs) box(d.trim, q + s * 0.22, street + 1.214, z - 0.491, 0.081, 0.772, 0.199)
      t.face(vertical(q, street + 2.717, z - 0.413, 1.238, 0.077), d.light, back)
    }
  }
  if (!fine) return
  // The stair recess is also the break between the two routes. Keep
  // equipment flush with the retaining wall in the walking strip.
  const title = kind === 1 ? 'GARDEN' : kind === 0 ? 'CONCOURSE' : 'MARKET'
  for (const q of [d.x - 6.784]) {
    box(p.frame, q, walk + 1.811, -7.954, 4.937, 0.783, 0.088)
    box(d.accent, q, walk + 1.803, -7.897, 4.721, 0.644, 0.042)
    // Opposite wall faces positive Z.
    inscription(g, title, [q, walk + 1.81, -7.867], 4.01, 0.405, d.light, false, true)
  }
  // Suspended name plate over the stair, legible from either approach.
  const zz = -6.431,
    yy = -1.713
  box(d.accent, d.x, yy, zz, 0.19, 0.429, 2.38)
  for (const s of signs) {
    box(p.rib, d.x, -1.206, zz + s * 0.881, 0.091, 0.632, 0.088)
    box(p.dark, d.x + s * 0.102, yy, zz, 0.037, 0.352, 2.244)
    const first = t.pos.length
    inscription(g, title, [0, yy, 0], 1.736, 0.239, d.light)
    for (let i = first; i < t.pos.length; i += 3) {
      const q = t.pos[i],
        n = t.norm[i]
      t.pos[i] = d.x + s * (0.126 + t.pos[i + 2])
      t.pos[i + 2] = zz - s * q
      t.norm[i] = s * t.norm[i + 2]
      t.norm[i + 2] = -s * n
    }
  }
  for (let i = 0; i < 7; i++) {
    const q = -27 + i * 9
    box(p.flank, q, walk + 1.482, -7.958, 0.334, 2.955, 0.082)
    t.face(vertical(q, walk + 2.506, -7.904, 0.117, 0.798), d.light, Z)
  }
}
