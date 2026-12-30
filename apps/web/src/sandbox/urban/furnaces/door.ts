import { tile } from '../../port/kit'
import { label } from '../../port/legends'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { captive, press } from '../../port/metalwork'
import { both, type Site, hall } from '../valley/frame'
import { lettering, lock, plate } from '../valley/rigging'

// The cargo well is open to the street at +Z. Its roof bears on a
// separate pair of splayed shins so the air lock can slide behind it.
// The badge door in the control recess serves workers on foot.
export function receiving(
  b: Site,
  name: string,
  x: number,
  base: number,
  edge: number,
  w: number,
  h: number,
  side = 1,
) {
  const { t, p, mid, fine, dry, ice } = b
  const first = t.idx.length
  const over = w * 0.5 + 4.8
  const z = edge - 1.13
  const canopy = ice ? b.zinc : dry ? b.brick : p.rib
  hall(
    b,
    [canopy, p.frame, ice ? p.trim : canopy],
    [
      [x - over - 1.91, h + 1.1, h + 3.1, base - 0.79, z - 2.5],
      [x - over + 2, h + 0.57, h + 4.76, base - 1.52, z],
      [x + over - 2, h + 0.57, h + 4.76, base - 1.52, z],
      [x + over + 1.91, h + 1.1, h + 3.1, base - 0.79, z - 2.5],
    ],
    false,
    0.69,
  )
  for (const s of both) {
    const a = x + s * (over - 1.43)
    if (mid)
      t.loft(
        b.retaining,
        [
          [0, 1.83, 2.13, 0.49, s * 0.85],
          [h * 0.32, 1.31, 1.74, 0.31, s * 0.25],
          [h + 1.34, 1.04, 1.59, 0.25],
        ],
        [a, 0, edge - 2.13],
        [Y, X, Z],
      )
    else t.beam(b.retaining, [a, 0, edge - 2.13], [a, h + 1.34, edge - 2.13], 4.26, 2.64)
    if (!mid) continue
    t.beam(p.frame, [a, h * 0.36, z - 1], [a, h + 0.97, base + 0.21], 0.81, 0.73)
    t.box(p.trim, [a, h + 0.32, z - 1.53], [2.33, 0.59, 3.88])
    t.box(b.lamp, [a, h + 0.21, z + 0.36], [1.63, 0.18, 0.22])
    if (fine) {
      t.box(p.dark, [a + s * 0.66, 3.18, z + 0.384], [0.61, 4.71, 1.07], 0.12)
      t.box(p.trim, [a + s * 0.66, 3.72, z + 0.91], [0.41, 1.33, 0.13])
      t.box(b.signal, [a + s * 0.66, 3.86, z + 1], [0.25, 0.28, 0.072])
    }
  }
  if (!mid) return
  lock(b, x, base, w, h, Math.min(3.86, (edge - base) * 0.46))
  t.box(p.frame, [x, h + 2.58, z + 0.046], [w + 2.95, 3.09, 0.61], fine ? 0.31 : 0)
  t.box(b.signal, [x, h + 1.08, z + 0.34], [w - 2.75, 0.21, 0.14])
  t.box(ice ? b.fire : b.lamp, [x, h + 0.53, z - 1.36], [w - 0.52, 0.23, 0.84])
  const staff = x + side * (over + 4.1)
  t.loft(
    b.retaining,
    [
      [-0.24, 3.93, 2.83, 0.51],
      [1.91, 3.83, 2.75, 0.46],
      [2.41, 3.65, 2.71, 0.42],
    ],
    [staff, 2.83, base],
    [Z, X, Y],
  )
  // Recess the latch side of the door against a steel receiver. The
  // pressed surround is removable. It does not support the door skin.
  const at: V = [staff, 1.92, base + 2.46]
  for (const side of both)
    t.box(p.frame, [staff + side * 1.179, 1.912, base + 2.411], [0.093, 3.403, 0.164])
  b.g.sheet(
    tile.door,
    0xcfd2cc,
    [
      [staff - 1.18, 3.57, at[2]],
      [staff + 1.18, 3.57, at[2]],
      [staff + 1.18, 0.26, at[2]],
      [staff - 1.18, 0.26, at[2]],
    ],
    Z,
  )
  t.box(p.dark, [staff, 4.51, base + 2.44], [5.93, 1.26, 1.63])
  t.box(b.lamp, [staff, 4.21, base + 3.29], [3.92, 0.21, 0.19])
  plate(b, ice ? label.door : label.stairs, [staff, 4.69, base + 3.272], 3.28, 0.72, 0.47)
  if (!fine) plate(b, ice ? label.pressure : label.cargo, [x, h + 2.68, z + 0.38], 8.4, 2.11, 0.69)
  if (!fine) return
  lettering(b, name, x, h + 2.68, z + 0.36, w + 0.96, 1.88)
  press(
    t,
    p.frame,
    at,
    [
      [-0.18, 3.03, 3.78, 0.34],
      [0.42, 2.88, 3.76, 0.29],
      [0.53, 2.51, 3.43, 0.21, p.trim],
      [-0.16, 2.49, 3.4, 0.19],
    ],
    4,
  )
  t.box(b.rail, [staff, 0.117, base + 2.66], [4.91, 0.234, 2.28], 0.076)
  for (const s of both) {
    const u = staff + s * 1.9
    t.box(p.dark, [u, 1.42, base + 2.39], [0.39, 0.72, 0.46], 0.06)
    t.box(b.signal, [u, 1.58, base + 2.64], [0.28, 0.19, 0.084])
    for (const dy of [0.68, 3.42]) captive(t, [staff + s * 1.379, dy, base + 2.89], 0.19, false)
    const q = x + s * (w * 0.5 + 0.68)
    const a = base + 3.24,
      bend = edge - 2.38
    t.pipe(b.rail, [q, 1.18, a], [q, 1.18, bend], 0.081, 8)
    for (const u of [a, bend]) {
      t.pipe(p.frame, [q, 0.041, u], [q, 1.19, u], 0.125, 8)
      t.pipe(p.trim, [q, 0.32, u], [q, 0.76, u], 0.153, 8)
      t.pipe(b.zinc, [q, 0, u], [q, 0.09, u], 0.285, 9)
    }
  }
  // The paved sill replaces the buried caps of the door jambs, plates
  // and guardrail shoes. Leave the contact vertices at finished grade.
  let next = first
  for (let k = first; k < t.idx.length; k += 3) {
    const a = t.idx[k],
      c = t.idx[k + 1],
      d = t.idx[k + 2]
    if (t.pos[a * 3 + 1] < 1e-6 && t.pos[c * 3 + 1] < 1e-6 && t.pos[d * 3 + 1] < 1e-6) continue
    t.idx[next++] = a
    t.idx[next++] = c
    t.idx[next++] = d
  }
  t.idx.length = next
}
