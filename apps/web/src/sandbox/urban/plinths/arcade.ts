import { tile } from '../../port/kit'
import { label, legend } from '../../port/legends'
import { type V, Y } from '../../vessel/geometry'
import { type Vault, type Basis, basis, down, signs, alloy } from '../vaults/station'
import { stack, gallery, tie } from './frame'

// The lintel, soffit and lit fascia all share one semicircular spring
// line. This is an open arcade. The occupied frontage is 7 m behind it.
function arch(b: Vault, f: Basis, x: number, y: number, r: number) {
  const { t, p, fine } = b,
    { at, normal } = f
  const back = 14.4,
    front = 22.27,
    top = -54
  const n = fine ? 20 : 6
  const point = (i: number, d: number, offset = 0): V => {
    const a = (Math.PI * i) / n
    return at(x - (r + offset) * Math.cos(a), y + (r + offset) * Math.sin(a), d)
  }
  const head = (i: number, d: number) => at(x - r * Math.cos((Math.PI * i) / n), top, d)
  for (let i = 0; i < n; i++) {
    const j = i + 1
    const a = point(i, front),
      c = point(j, front)
    t.face([a, c, head(j, front), head(i, front)], b.stone, normal)
    t.face([a, c, point(j, back), point(i, back)], p.frame, down)
    if (!fine) continue
    // A bronze slip joint follows the return, clear of the stone face.
    t.face(
      [
        point(i, front, 1.04),
        point(j, front, 1.04),
        point(j, front + 0.54, 1.04),
        point(i, front + 0.54, 1.04),
      ],
      alloy,
      Y,
    )
    t.face(
      [
        point(i, front + 0.54, 1.04),
        point(j, front + 0.54, 1.04),
        point(j, front + 0.54),
        point(i, front + 0.54),
      ],
      b.red,
      normal,
    )
    t.face([point(i, front + 0.54), point(j, front + 0.54), c, a], b.iron, down)
    if (i > 1 && i < n - 2) {
      t.face(
        [
          point(i, 19.68, -0.09),
          point(j, 19.68, -0.09),
          point(j, 20.12, -0.09),
          point(i, 20.12, -0.09),
        ],
        b.warm,
        down,
      )
      t.face(
        [point(i, 20.12, -0.09), point(j, 20.12, -0.09), point(j, 20.12, 0.14), point(i, 20.12, 0.14)],
        b.iron,
        normal,
      )
    }
  }
  t.face([head(0, front), head(n, front), head(n, back), head(0, back)], b.deck, Y)
  gallery(b, f, x, -82.3, 15, 2 * r - 1.8, 8.7, tile.glazing)
  gallery(b, f, x, -68.7, 15, 2 * r - 1.82, 5.68, tile.offices)
  gallery(b, f, x, -94.26, 15, 2 * r - 1.44, 10.4, x < 0 ? tile.shutter : tile.vent)
  if (!fine) return
  f.box(p.frame, x, -75.21, 16.24, 2 * r - 0.34, 1.29, 3.28, 0.18)
  f.box(b.warm, x, -75.84, 17.47, 2 * r - 2.2, 0.14, 0.39)
  f.box(b.iron, x, -73.75, 17.44, 7.7, 2.16, 0.79, 0.16)
  legend(t, label.transit, at(x, -73.74, 17.88), 7.26, 1.78, 0.56, f.right, Y)
  for (const s of signs) {
    const l = x + s * (r + 0.52)
    f.box(b.red, l, (y - 99) * 0.5, 22.42, 1.04, y + 99, 0.75)
    f.box(p.frame, l, -87, 22.37, 1.15, 4.76, 0.94)
    f.box(b.cool, l, -86.74, 22.87, 0.27, 3.47, 0.17)
    t.beam(
      p.flank,
      at(x + s * (r - 0.37), -88.53, 15.91),
      at(x + s * (r - 0.37), -75.06, 20.69),
      0.69,
      0.81,
    )
  }
}

export function arcade(b: Vault) {
  const { p, mid, fine } = b
  const w = mid ? 28.5 : 31,
    z = mid ? 15 : 23
  stack(
    b,
    basis(b, 0),
    [
      [-100, -w, w, -z, z, 2.4],
      [-62, -w, w, -z, z, 2.4],
      [-45.7, -20, 20, -14, 14, 1.44],
    ],
    [b.ash, b.stone],
    mid ? undefined : [[tile.transit, tile.rib, tile.transit, tile.rib]],
  )
  for (const i of [0, 2]) {
    const f = basis(b, i)
    tie(b, f, i ? -40 : -33, 24, 10.39, 9)
    if (!mid) continue
    for (const x of [-13, 13]) arch(b, f, x, -74, 10.49)
    for (const x of [-25.38, 0, 25.38]) {
      const w = x ? 3.78 : 5.02
      f.box(b.stone, x, -77, 18.43, w, 46, 7.68)
      f.box(p.frame, x, -74, 18.74, w + 0.42, 1.71, 8.52)
      if (fine) {
        f.box(b.ash, x, -95, 18.66, w + 1.47, 9.8, 8.46, 0.27)
        f.box(b.iron, x, -80.26, 22.33, w - 0.67, 9.44, 1.08, 0.28)
        f.box(b.warm, x, -80.26, 22.87, 0.39, 8.8, 0.12)
      }
    }
    f.box(b.iron, 0, -54.13, 18.18, 55.63, 1.09, 9.24)
    f.box(p.trim, 0, -54.19, 22.85, 39, 0.36, 0.28)
    gallery(b, f, 0, -49.56, 14.4, 33.2, 5.3, tile.ribbon)
    const side = basis(b, i + 1)
    side.box(p.frame, 0, -77, 29.34, 23.54, 23.67, fine ? 2.86 : 3.32)
    // Narrow louvres down each outboard buttress.
    for (const x of [-7, 0, 7]) {
      if (fine) {
        side.box(p.rib, x, -77, 30.76, 6.07, 19.2, 0.28)
        for (let j = 0; j < 13; j++) side.box(b.iron, x, -85.55 + 1.36 * j, 30.9, 5.02, 0.83, 0.2)
      }
    }
  }
}
