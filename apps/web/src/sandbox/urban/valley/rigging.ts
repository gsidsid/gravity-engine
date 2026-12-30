import { tile } from '../../port/kit'
import { label, legend } from '../../port/legends'
import { metal, formedTube, press } from '../../port/metalwork'
import { type V, Y, Z, X } from '../../vessel/geometry'
import { inscription } from '../estates/front'
import { both, type Site, hall, ribbon } from './frame'

// Letter plates have a folded edge that seats them against the housing.
// Stop the four returns inside the carrier and leave the printed side
// unobstructed, even close to a bevel.
export function plate(b: Site, id: number, point: V, width: number, height: number, glow: number) {
  const [x, y, z] = point
  const l = x - width / 2, r = x + width / 2
  const a = y - height / 2, c = y + height / 2
  const lip: V[] = [[l, c, z], [r, c, z], [r, a, z], [l, a, z]]
  const rim: V[] = lip.map(([u, v]) => [u, v, z - 0.067])
  const face: V[] = [Y, X, [0, -1, 0], [-1, 0, 0]]
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) & 3
    b.t.face([lip[i], lip[j], rim[j], rim[i]], b.zinc, face[i])
  }
  legend(b.t, id, point, width, height, glow)
}

// A captive sliding leaf at the rear of the truck well. The driver's
// threshold, air curtain and soffit are separate from the moving leaf.
export function lock(b: Site, x: number, z: number, w: number, h: number, depth = 3) {
  const { t, g, p, fine } = b
  g.sheet(
    tile.shutter,
    0xd5dadc,
    [
      [x - w / 2, h, z + 0.06],
      [x + w / 2, h, z + 0.06],
      [x + w / 2, 0.08, z + 0.06],
      [x - w / 2, 0.08, z + 0.06],
    ],
    Z,
  )
  t.box(p.frame, [x, h + 0.83, z + depth / 2], [w + 3.1, 1.84, depth + 0.5])
  t.box(b.lamp, [x, h + 0.87, z + depth + 0.25], [w - 0.7, 0.22, 0.19])
  for (const s of both) {
    const a = x + s * (w / 2 + 0.54)
    t.loft(
      b.retaining,
      [
        [0, 1.04, depth * 0.54, 0.22],
        [h * 0.36, 0.72, depth * 0.47, 0.19],
        [h + 0.21, 0.72, depth * 0.38, 0.14],
      ],
      [a, 0, z + depth * 0.35],
      [Y, X, Z],
    )
    if (!fine) continue
    t.box(p.dark, [a, 2.36, z + depth * 0.87], [0.6, 4.6, 0.64], 0.13)
    for (const y of [0.55, 1.15, 1.75, 2.35])
      t.box(p.trim, [a, y, z + depth * 0.87 + 0.24], [0.48, 0.23, 0.25])
    const l = x + s * (w / 2 - 0.13)
    t.pipe(b.rail, [l, 0.04, z + 0.22], [l, h, z + 0.22], 0.19, 10)
    t.box(p.dark, [l, h - 0.36, z + 0.17], [0.49, 0.67, 0.56])
    t.box(b.signal, [l, h - 0.28, z + 0.46], [0.34, 0.33, 0.1])
  }
  if (!fine) return
  t.box(b.zinc, [x, 0.12, z + depth * 0.4], [w - 1.14, 0.24, depth * 0.9], 0.065)
  t.box(p.dark, [x, 0.34, z + 0.19], [w - 0.45, 0.38, 0.41], 0.06)
  const panel: V = [x, h * 0.46, z + 0.108]
  press(
    t,
    p.frame,
    panel,
    [
      [-0.15, 4, 1.25, 0.12],
      [0.22, 4, 1.25, 0.12],
      [0.28, 3.86, 1.11, 0.11],
    ],
    3,
    true,
  )
  plate(b, label.cargo, [x, h * 0.46, z + 0.394], 3.71, 0.94, 0.68)
  for (let i = 1; i < h * 0.64; i++)
    t.box(p.frame, [x, h - i * 0.48, z + 0.086], [w - 0.57, 0.054, 0.08])
}

export function lettering(
  b: Site,
  name: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
) {
  if (!b.fine) return
  inscription(b.g, name, [x, y, z + 0.03], w, h, b.signal, true)
}

// Warren girder with exposed shoes. Hoist wheels run on the bottom flange.
// The brake motor sits beyond the worker's passage on the driver's side.
export function crane(
  b: Site,
  l: number,
  r: number,
  y: number,
  z: number,
  h: number,
  car: number,
  drop: number,
) {
  const { t, p, fine } = b
  t.box(p.trim, [(l + r) / 2, y + h, z], [r - l, 1.14, 3.8])
  t.box(p.frame, [(l + r) / 2, y, z], [r - l, 1.4, 4.42])
  const n = 2 * Math.ceil((r - l) / (h * 2.12))
  const at = (i: number, d: number): V => [l + 0.72 + ((r - l - 1.44) * i) / n, y + (i % 2) * h, z + d]
  for (let i = 0; i < n; i++) {
    // The tension bars nest inside the reaction struts at each node.
    // Equal-depth bars would share the two visible faces beside the pin.
    const gauge = (fine ? 0.8 : 1.42) * (i % 2 ? 0.79 : 1)
    for (const d of fine ? [-1.24, 1.24] : [0])
      t.beam(b.brick, at(i, d), at(i + 1, d), 0.87, gauge)
    if (fine && i % 2 === 0) {
      const [x] = at(i, 0)
      t.box(b.rail, [x, y + h * 0.5, z], [0.58, h + 0.42, 0.73])
      t.box(p.trim, [x, y - 0.62, z], [1.83, 1.18, 4.7], 0.16)
    }
  }
  t.box(p.trim, [car, y - 1.62, z], [8.2, 3.3, 5.6], fine ? 0.42 : 0)
  const low = y - 3.06 - drop
  for (const s of both)
    t.pipe(
      p.dark,
      [car + s * 2.7, y - 3.11, z],
      [car + s * 2.7, low, z],
      fine ? 0.13 : 0.26,
      fine ? 10 : 4,
    )
  t.box(p.frame, [car, low, z], [8.8, 1.16, 3.92], fine ? 0.32 : 0)
  if (!fine) return
  for (const s of both) {
    t.pipe(b.rail, [car + s * 2.7, y - 3.11, z + 0.8], [car + s * 2.7, low, z + 0.8], 0.08, 8)
    t.box(b.lamp, [car + s * 3.3, y - 1.96, z + 2.81], [0.73, 0.45, 0.14])
    t.box(p.trim, [car + s * 3, low - 0.65, z], [1.4, 1.23, 3.3], 0.17)
    t.pipe(b.zinc, [car + s * 2.7, low, z - 0.54], [car + s * 2.7, low, z + 1.94], 0.85, 12)
  }
  plate(b, label.lift, [car, y - 1.72, z + 2.83], 3.82, 0.97, 0.82)
}

// Guarded access for inspection crews. Main brackets take loads back
// into the cladding sill, never into glass.
export function stage(b: Site, l: number, r: number, y: number, z: number) {
  if (!b.fine) return
  const { t, p } = b,
    n = Math.ceil((r - l) / 4.8),
    lip = z + 2.13
  t.box(p.frame, [(l + r) / 2, y, z + 0.91], [r - l, 0.34, 2.72])
  t.box(b.zinc, [(l + r) / 2, y + 0.16, lip], [r - l - 0.152, 0.28, 0.24])
  for (let i = 0; i <= n; i++) {
    const x = l + 0.085 + ((r - l - 0.17) * i) / n
    t.box(b.rail, [x, y + 0.66, lip], [0.118, 1.29, 0.154])
    if (i % 3 === 0) {
      t.beam(p.frame, [x, y - 1.95, z - 0.26], [x, y - 0.08, lip - 0.28], 0.33, 0.31)
      t.box(b.lamp, [x, y - 0.17, lip], [1.18, 0.14, 0.15])
    }
  }
  for (const h of [0.72, 1.27])
    t.pipe(h > 1 ? p.trim : b.zinc, [l, y + h, lip], [r, y + h, lip], 0.072, 7)
}

// High pressure supply bent to the pad in one run, with an isolation
// collar and two over-centre clamps on the straight leg.
export function riser(b: Site, x: number, z: number, y: number, h: number, r: number, reach: number) {
  const { t, p, fine } = b
  const c = z + reach
  if (!fine) {
    t.pipe(b.zinc, [x, y, c], [x, h, c], r, 7)
    for (const level of [y, h]) t.pipe(b.zinc, [x, level, z - 0.3], [x, level, c + r * 0.4], r, 7)
    return
  }
  const bend = Math.min(reach * 0.76, (h - y) * 0.31)
  formedTube(
    t,
    b.zinc,
    [
      [x, y, z - 0.42],
      [x, y, c],
      [x, h, c],
      [x, h, z - 0.42],
    ],
    r,
    bend,
    12,
  )
  for (const s of both) {
    const l = (h + y) / 2 + ((h - y) * 0.5 - bend) * 0.57 * s
    t.pipe(p.frame, [x, l - 0.47, c], [x, l + 0.47, c], r * 1.21, 12)
    t.pipe(p.trim, [x, l - 0.21, c], [x, l + 0.21, c], r * 1.24, 12)
    t.box(p.frame, [x, l, z + reach * 0.42], [r, 0.67, reach * 0.96])
  }
  t.pipe(metal.elastic(), [x, h, z - 0.04], [x, h, z + 0.49], r * 1.42, 14)
}

export function bridge(b: Site, l: number, r: number, y: number, z: number, w: number, h: number) {
  const { p, t } = b
  hall(
    b,
    [b.zinc, p.frame, p.rib],
    [
      [l, y, y + h, z - w, z + w],
      [r, y, y + h, z - w, z + w],
    ],
    false,
    1.41,
  )
  if (!b.mid) return
  ribbon(b, tile.ribbon, [l + 1, y + 1.54, z + w], [r - 1, y + 1.54, z + w], h - 3.27, 0.7)
  if (b.fine) {
    stage(b, l + 1, r - 1, y + 0.38, z + w)
    for (const s of both)
      t.box(b.lamp, [(l + r) * 0.5, y, z + s * w * 0.72], [(r - l) * 0.8, 0.28, 0.46])
  }
}
