import { apron, duct, glazing } from './basins'
import { tile } from '../../port/kit'
import { type V, Y, X, Z, add } from '../../vessel/geometry'
import {
  type District,
  type Pane,
  type Use,
  length,
  point,
  left,
  link,
  rear,
  stainless,
} from './station'

// Drainage and clerestories are cut into the surveyed crown. The flashings
// sit below the ridge where adjacent sections change rake.
export function cover(b: District, q: Pane, exposed: boolean, use: Use) {
  const { t, p, g, dry, ice, mid, fine } = b
  const w = length(q[0], q[1]),
    d = Math.min(length(q[0], q[3]), length(q[1], q[2]))
  if (!exposed || w < 7.071 || d < 6.634) {
    duct(b, q, use, w, d)
    return
  }
  const factory = use === 'mill' || use === 'lock' || use === 'works'
  const shallow = use === 'bank'
  if (!mid) {
    t.face(q, factory ? p.frame : shallow ? b.bearing : p.rib, Y)
    return
  }
  const a = 0.061,
    c = 0.939,
    l = factory ? 0.194 : 0.292,
    h = dry ? 0.661 : 0.788
  const at = (x: number, z: number, y = 0) => add(point(q, x, 1 - z), [0, y, 0])
  const face: Pane = [at(a, l), at(c, l), at(c, h), at(a, h)]
  const k = ice ? 0.814 : dry ? 1.384 : 1.153
  const inset: Pane = [at(a, l, -k), at(c, l, -k), at(c, h, -k), at(a, h, -k)]
  link(b, q, face, [p.flank, b.walk, p.rib, b.walk], [Y, Y, Y, Y])
  link(b, face, inset, [p.frame, b.bearing, b.iron, p.flank], [Z, left, rear, X])
  if (factory) g.sheet(tile.vent, 0xb1b1a2, inset, Y)
  else if (shallow) t.face(inset, b.iron, Y)
  else glazing(b, at, use, k, w * (c - a), d * (h - l), a, c, l, h)
  const bays = Math.max(1, Math.min(fine ? 17 : 6, Math.ceil(w / (fine ? 5.976 : 12.731))))
  for (let i = 1; i < bays; i++) {
    const u = a + ((c - a) * i) / bays
    const thick = factory ? 0.307 : 0.453
    t.beam(
      factory ? p.frame : p.shell,
      at(u, l - 0.017, -0.524 * k),
      at(u, h + 0.017, -0.524 * k),
      k * 1.013,
      thick,
    )
  }
  if (!fine) return
  for (const z of [l + 0.017, h - 0.017]) {
    t.pipe(stainless, at(a - 0.013, z, -0.193), at(c + 0.013, z, -0.193), 0.102, 7)
  }
  const runs = Math.max(1, Math.round((d * (h - l)) / (factory ? 2.268 : 4.314)))
  for (let j = 1; j < runs; j++) {
    const z = l + ((h - l) * j) / runs
    t.beam(
      factory ? p.rib : b.band,
      at(a - 0.004, z, -k + 0.036),
      at(c + 0.004, z, -k + 0.036),
      0.254,
      0.142,
    )
  }
}

// Independent heat recovery sheds, deliberately fitted only where a
// section reserves a horizontal working apron.
export function plant(
  b: District,
  x: number,
  y: number,
  z: number,
  width: number,
  d: number,
  h: number,
) {
  const { t, g, p, ice, dry, mid, fine } = b
  const u = width * 0.5
  const ribs = mid ? Math.min(4, Math.ceil(width / (dry ? 11.27 : 17.24))) : 1
  const bay = width / ribs
  for (let i = 0; i < ribs; i++) {
    const a = x - u + (i + 0.026) * bay,
      c = a + bay * 0.933
    const rise = h * (i % 2 ? 0.827 : 1)
    const back = z - d * 0.48,
      front = z + d * (ice ? 0.43 : 0.284)
    const edge = (u: number): V[] => [
      [u, y - 0.067, back],
      [u, y + rise * 0.737, back],
      [u, y + rise, z - d * 0.271],
      [u, y + rise, z + d * 0.041],
      [u, y + rise * (ice ? 0.37 : 0.673), front],
      [u, y - 0.067, front],
    ]
    const A = edge(a),
      C = edge(c)
    if (!mid) {
      t.face([A[0], A[2], A[5]], b.iron, left)
      t.face([C[0], C[2], C[5]], p.flank, X)
      t.face([A[0], A[2], C[2], C[0]], p.frame, rear)
      t.face([A[2], A[5], C[5], C[2]], p.flank, Z)
      continue
    }
    t.face(A, b.iron, left)
    t.face(C, p.flank, X)
    const trims = [p.frame, p.flank, b.bearing, ice ? b.screen : p.trim, p.frame]
    for (let k = 0; k < 5; k++) {
      const field = [A[k], C[k], C[k + 1], A[k + 1]]
      if (mid && k === 4) g.sheet(tile.vent, 0xcfb694, field, Z)
      else if (k === 3) apron(b, A, C, trims[k])
      else t.face(field, trims[k], k < 2 ? rear : k === 2 ? Y : Z)
    }
    if (!fine) continue
    const count = Math.max(1, Math.ceil((c - a) / 7))
    for (let j = 0; j < count; j++) {
      const q = a + ((c - a) * (j + 0.5)) / count
      const p0: V = [q, y + rise - 0.054, z - d * 0.113]
      const r = Math.min(1.183, 0.145 * d, (0.381 * (c - a)) / count)
      t.pipe(p.frame, add(p0, [0, -0.14, 0]), add(p0, [0, 0.158, 0]), r, 10)
      t.pipe(b.iron, add(p0, [0, 0.131, 0]), add(p0, [0, 0.204, 0]), r * 0.831, 10)
      for (let w = -2; w <= 2; w++) {
        const s = w * 0.319
        const v = Math.sqrt(0.734 - s * s) * r
        t.beam(p.rib, add(p0, [-v, 0.219, r * s]), add(p0, [v, 0.219, r * s]), 0.069, 0.084)
      }
    }
    t.beam(p.flank, [a + 0.171, y + 0.264 * h, front], [c - 0.129, y + 0.264 * h, front], 0.183, 0.163)
  }
}
