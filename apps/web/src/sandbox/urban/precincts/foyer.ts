import { frieze } from './frieze'
import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { street } from './porch'
import { marquee } from './marquees'
import { arrivals, panel } from './vestibules'
import { type V, Y, Z } from '../../vessel/geometry'
import { inscription } from '../estates/front'
import { down, light, zinc, sides, type Drawing, lift, mix } from './drawing'
import { elevation } from './elevation'

const soft = metal.optic(0xaaa992)
const bronze = metal.turned(0xad7847)

// A folded copper valance, a ribbed winter vault, the projecting upper
// landing of an exchange and a split canopy draining to two rain chains.
type Eave = [x: number, height: number, projection: number]
const portals: Eave[][] = [
  [
    [-1, 9.7, 3.76],
    [-0.36, 12.8, 4.9],
    [0.31, 12, 4.7],
    [1, 15.9, 3.1],
  ],
  [
    [-1, 10.1, 2.3],
    [-0.61, 13.9, 3.71],
    [-0.18, 16.3, 4.9],
    [0.39, 15.2, 4.44],
    [1, 9.91, 2.59],
  ],
  [
    [-1, 12.1, 4.26],
    [-0.21, 17.5, 5.12],
    [0.76, 13.14, 4.12],
    [1, 11.29, 2.63],
  ],
  [
    [-1, 14.3, 3.28],
    [-0.59, 10.23, 4.23],
    [0.19, 13.92, 5.21],
    [0.58, 11.11, 4.69],
    [1, 12.57, 3.25],
  ],
]

function gallery(d: Drawing, w: number, rear: number, form: number) {
  const { g, p, t, mid, fine, quad, ice, dry } = d
  const z = d.v - 5.6,
    rows = portals[form]
  const last = rows.length - 1
  const depth = ice ? 1.68 : dry ? 1.09 : 1.36
  for (let i = 0; i < last; i++) {
    const [r, y, f] = rows[i],
      [s, h, v] = rows[i + 1]
    const a: V = [r * w, y, z + f],
      b: V = [s * w, h, z + v]
    const l: V = [r * w, y, rear],
      j: V = [s * w, h, rear]
    const at = (q: number, u: number, m = 0) => lift(mix(mix(a, l, u), mix(b, j, u), q), m)
    const A: V = [r * w, y, z],
      B: V = [s * w, h, z]
    const start = mid ? 6.05 : 0
    const face: V[] = [A, B, [s * w, start, z], [r * w, start, z]]
    g.sheet(form === 2 ? tile.offices : tile.glazing, ice ? 0xffdeae : 0xdde7e1, face, Z)
    g.sheet(tile.cladding, 0xaaa498, [j, l, [l[0], 0, rear], [j[0], 0, rear]], [0, 0, -1])
    quad(d.accent, a, b, lift(b, depth), lift(a, depth), Z)
    quad(p.frame, l, j, lift(j, depth), lift(l, depth), [0, 0, -1])
    quad(d.shade, a, b, B, A, down)
    if (!mid) {
      quad(d.edge, lift(a, depth), lift(b, depth), lift(j, depth), lift(l, depth), Y)
      continue
    }
    const out = (q: number, u: number, h: number) => at(q, u, depth + h)
    const bands = [0, 0.29, 0.67, 1]
    for (let k = 1; k < bands.length; k++) {
      const q = bands[k - 1],
        u = bands[k]
      quad(k === 2 ? p.glass : d.edge, out(0, q, 0), out(1, q, 0), out(1, u, 0), out(0, u, 0), Y)
    }
    const bays = Math.ceil(((s - r) * w) / (fine ? 3.15 : 8.1))
    for (let k = 0; k < bays; k++) {
      const q = (k + 0.5) / bays
      const x = (r + q * (s - r)) * w,
        T = y + q * (h - y)
      t.beam(ice ? p.shell : d.rib, out(q, 0.042, 0), out(q, 0.953, 0), 0.181, ice ? 0.43 : 0.217)
      t.beam(p.rib, [x, 6.011, z + 0.142], [x, T + 0.041, z + 0.142], 0.174, 0.246)
      if (!fine) continue
      t.beam(p.frame, [x, T, z + 0.272], at(q, 0.011, -0.073), 0.162, 0.236)
      if (k % 3 !== 1) t.beam(d.signal, [x, T - 0.036, z + 0.32], at(q, 0.039, -0.163), 0.048, 0.088)
      t.beam(dry ? bronze : zinc, at(q, 0.004, 0.082), at(q, 0.004, depth - 0.13), 0.176, 0.231)
    }
    t.beam(d.shell, lift(a, depth * 0.905), lift(b, depth * 0.905), 0.21, 0.231)
    if (fine) {
      const shift = (u: V): V => [u[0], u[1] + depth * 0.33, u[2] + 0.033]
      quad(d.signal, shift(a), shift(b), lift(shift(b), 0.063), lift(shift(a), 0.063), Z)
    }
  }
  for (const i of [0, last]) {
    const [r, y, f] = rows[i],
      x = r * w
    const a: V = [x, 0, z],
      b: V = [x, 0, rear]
    elevation(d, 'span', a, b, lift(b, y), lift(a, y), [0, 0, z], i, true)
    const n: V = [r, 0, 0],
      e: V = [x, y, z + f]
    quad(d.rib, e, lift(e, depth), lift(b, y + depth), lift(b, y), n)
  }
  if (!mid) return
  // The transfer girder routes the exposed facade posts into piers
  // either side of the main doors.
  d.box(p.frame, 0, 6.24, z + 0.33, 2 * w - 0.032, 0.781, 0.86)
  for (const s of sides) {
    const x = s * (w - 0.891)
    const y = rows[s < 0 ? 0 : last][1]
    t.beam(ice ? d.shell : d.edge, [x, 0.214, z + 0.56], [x, y + 0.11, z + 1.682], 0.74, 0.71)
    t.beam(d.rib, [x, 4.222, z + 0.994], [x - s * 2.281, y + 0.511, z + 2.31], 0.311, 0.347)
    d.box(d.shade, x, 0.314, z + 0.564, 1.256, 0.621, 1.343)
  }
}

function counter(
  d: Drawing,
  name: string,
  lo: number,
  hi: number,
  z: number,
  side: number,
  form: number,
) {
  const { g, t, p, box, dry, fine, ice } = d
  const x = (lo + hi) / 2,
    w = hi - lo
  const ID = side === 1 && d.id === 7 ? tile.service : form === 3 ? tile.transit : tile.glazing
  g.sheet(ID, ice ? 0xffedc9 : 0xd8dcda, panel(x, 3.025, z, w, 6.05), Z)
  box(d.deck, x, 0.36, z + 0.189, w - 0.072, 0.678, 0.571)
  const reach = ice ? 2.036 : dry ? 3.586 : 2.947
  const y = 4.215
  box(form === 1 ? d.accent : p.rib, x, y, z + reach / 2, w - 0.622, 0.32, reach)
  const small = Math.max(4.274, name.length * 0.417 + 1.731)
  const title = side * (12.264 + small * 0.5)
  box(d.accent, title, y - 0.181, z + reach - 0.079, small, 0.879, 0.351)
  box(p.dark, title, y - 0.164, z + reach + 0.098, small - 0.137, 0.691, 0.044)
  if (fine) {
    inscription(
      g,
      name,
      [title + side * 0.348, y - 0.157, z + reach + 0.129],
      small - 1.173,
      0.438,
      soft,
    )
    const j = title - side * (small * 0.5 - 0.596)
    for (const q of sides) {
      const arrow = (a: number, b: number): V => [j + side * a, y - 0.162 + q * b, z + reach + 0.128]
      t.face(
        [arrow(-0.181, 0.152), arrow(-0.052, 0.152), arrow(0.116, 0.009), arrow(0.011, 0.009)],
        light,
        Z,
      )
    }
  }
  const bays = Math.max(2, Math.floor(w / (fine ? 3.225 : 6.6)))
  for (let k = 0; k <= bays; k++) {
    const l = lo + 0.237 + ((w - 0.474) * k) / bays
    box(k % 3 ? d.rib : d.shell, l, 2.982, z + 0.146, 0.213, 5.938, 0.443)
    if (!fine) continue
    t.beam(p.dark, [l, 3.526, z + 0.245], [l, 4.153, z + reach - 0.236], 0.144, 0.139)
    if (k < bays && k % 2 === 0)
      box(light, l + w / (bays * 2), 4.044, z + reach - 0.376, w / bays - 0.637, 0.046, 0.097)
  }
  if (!fine) return
  box(p.frame, x, 1.084, z + 0.353, w - 0.223, 0.134, 0.148)
  box(zinc, x, 2.837, z + 0.372, w - 0.224, 0.092, 0.121)
  const display = x + side * w * 0.291
  // Coloured cut-metal fins on the wall of the reading and waiting alcove.
  const width = Math.min(6.134, w * 0.31)
  box(p.dark, display, 1.674, z + 0.488, width, 2.073, 0.732)
  for (let k = 0; k < 9; k++) {
    const u = display + (width * (k - 4)) / 10
    const h = 0.783 + 0.741 * Math.cos(k * 0.647 + form)
    const m = k === 3 || k === 6 ? d.signal : k % 2 ? d.accent : d.edge
    t.beam(m, [u - 0.065, 0.881, z + 0.847], [u + 0.092, 1.064 + h, z + 0.977], width * 0.066, 0.125)
  }
  g.lamp([title, 3.82, z + reach - 0.31], light[0], 2.42, -1)
}

export function foyer(
  d: Drawing,
  name: string,
  left: string,
  right: string,
  w: number,
  rear: number,
  form: number,
) {
  gallery(d, w, rear, form)
  if (!d.mid) return
  const z = d.v - 5.6,
    m = 9.952
  marquee(d, name, z)
  arrivals(d, z, m)
  frieze(d, z)
  street(d, z, left, right)
  counter(d, left, -w, -m, z, -1, form)
  counter(d, right, m, w, z, 1, form)
}
