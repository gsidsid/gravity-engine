import { tile } from '../../port/kit'
import { type Coating, type V, cross, dot, mul, sub, unit, Y } from '../../vessel/geometry'
import { type Basis, type Vault, alloy, down, signs } from '../vaults/station'

// All courses, from the one under the parapet to the one embedded in
// rock, have a shared shoulder. The edge of the lift shaft meets it.
export const seat = 3.46

// Cast-in tint on the raked wall itself. The base is stained by run-off,
// the inner half of the soffit is occluded and the outer arris sees sky.
export function slope(
  b: Vault,
  ring: V[],
  outward: V,
  material: Coating,
  lower: number,
  upper: number,
) {
  const n = unit(cross(sub(ring[1], ring[0]), sub(ring[2], ring[0])))
  const reverse = dot(n, outward) > 0
  const normal = reverse ? n : mul(n, -1)
  const first = b.t.pos.length / 3
  for (let i = 0; i < 4; i++) {
    const shade = i < 2 ? lower : upper
    const channel = (k: number) => Math.min(255, Math.round(((material[0] >> k) & 255) * shade))
    b.t.vertex(ring[i], normal, [
      channel(16) * 65536 + channel(8) * 256 + channel(0),
      material[1],
      material[2],
    ])
  }
  for (let i = 1; i < 3; i++) {
    const at = first + i
    b.t.idx.push(first, reverse ? at + 1 : at, reverse ? at : at + 1)
  }
}

// The intermediate drawing follows the actual outline of each step at
// a kilometre. Each chamber returns into masonry. Only the independent
// walkway needs an underside with an exposed back.
export function projection(
  b: Vault,
  f: Basis,
  [l, r]: [number, number],
  low: number,
  high: number,
  front: number,
  back: number,
  role: number,
) {
  const { t, p } = b
  const { at, normal, opposite, right } = f
  const shape = [at(l, high, front), at(r, high, front), at(r, low, front), at(l, low, front)]
  const rear = [at(l, high, back), at(r, high, back), at(r, low, back), at(l, low, back)]
  if (role >= 0) {
    const id = [tile.windows, tile.ribbon, tile.offices, tile.shutter, tile.vent][role]
    b.g.sheet(id, 0xc7d0cd, shape, normal)
  } else {
    t.face(shape, role === -2 ? p.frame : b.style === 3 ? b.red : b.ash, normal)
    if (role === -1) t.face(rear, b.iron, f.reverse)
  }
  const faces = [Y, right, down, opposite]
  for (let j = 0; j < 4; j++) {
    // The shaft runs straight through both decks.
    if (role === -2 && !(j % 2)) continue
    const k = (j + 1) % 4
    t.face([shape[j], shape[k], rear[k], rear[j]], j === 0 ? b.deck : b.iron, faces[j])
  }
}

type Fold = [y: number, setback: number, bevel: number]

// A freight relay or a heated pedestrian landing occupies the leading
// edge. The door is drawn at the back of a cut-out in the shaded wall.
// The splayed jambs and the threshold are part of the same aperture.
function concourse(b: Vault, f: Basis, l: number, r: number, z: number, gateAtLeft: boolean) {
  const { t, p, ice, dry, style, fine } = b
  const { box, normal, right, opposite, at, plate } = f
  const goods = style === 3
  const a = -95.5,
    h = -87.52
  const door = goods ? 7.32 : 4.48
  const head = goods ? -90.32 : -92.04
  const x = gateAtLeft ? l + 8.73 : r - 8.73
  const u = x - door * 0.5,
    v = x + door * 0.5
  const split = gateAtLeft ? x + 7.38 : x - 7.38
  const begin = gateAtLeft ? l : split,
    end = gateAtLeft ? split : r
  const m = goods ? b.red : style === 0 ? b.blue : p.trim
  const jamb = goods ? b.ash : p.frame
  const setback = ice ? 0.81 : dry ? 1.42 : 1.14
  const back = z - setback
  const field = (left: number, right: number, lo: number, hi: number, coat: Coating) => {
    t.face(plate((left + right) * 0.5, (lo + hi) * 0.5, z, right - left, hi - lo), coat, normal)
  }
  field(begin, u, a, h, jamb)
  field(v, end, a, h, jamb)
  field(u, v, head, h, jamb)
  const opening = plate(x, (a + head) * 0.5, z, door, head - a)
  const inside = plate(x, (a + head) * 0.5, back, door - 0.44, head - a)
  b.g.sheet(goods ? tile.shutter : tile.door, 0xc4cdce, inside, normal)
  const reveals = [down, opposite, Y, right]
  for (let j = 0; j < 4; j++) {
    const k = (j + 1) % 4
    t.face([opening[j], opening[k], inside[k], inside[j]], j === 2 ? b.deck : p.dark, reveals[j])
  }
  box(m, x, head + 0.74, z + 0.34, door + 2.71, 1.47, 1.26)
  box(goods ? b.warm : b.cool, x, head + 0.29, z + 1.014, door + 0.73, 0.187, 0.236)
  if (fine) {
    for (const s of signs) {
      const q = x + s * (door * 0.5 + 0.46)
      box(p.frame, q, (head + a) * 0.5, z + 0.36, 0.71, head - a + 0.13, 1.15)
      box(alloy, q, (head + a) * 0.5, z + 0.924, 0.183, head - a - 0.5, 0.17)
      box(m, q, a + 0.33, z + 1.67, 0.492, 0.66, 0.68)
      box(alloy, q, a + 0.58, z + 1.67, 0.37, 0.24, 0.54)
    }
    box(alloy, x, a + 0.042, z - 0.13, door + 0.56, 0.09, 2.76)
  }

  // Daylight in the alpine underpasses, louvred dust intakes and
  // heat-exchanger cassettes elsewhere. A narrow reveal shades the head.
  const left = gateAtLeft ? split : l,
    rightEnd = gateAtLeft ? r : split
  const span = rightEnd - left
  const kind = goods || ice ? tile.vent : dry ? tile.shutter : style === 2 ? tile.ribbon : tile.glazing
  const mid = (left + rightEnd) * 0.5
  const pitch = goods ? 12.7 : ice ? 9.75 : dry ? 14.4 : 17.61
  const count = Math.max(1, Math.round(span / pitch))
  const step = span / count
  const low = a + 1.49,
    high = h - 0.92
  const reach = dry ? 1.22 : 0.63
  field(left, rightEnd, a, low, b.iron)
  field(left, rightEnd, high, h, p.frame)
  for (const [u, n] of [
    [left, right],
    [rightEnd, opposite],
  ] as const)
    t.face([at(u, low, z), at(u, high, z), at(u, high, z - reach), at(u, low, z - reach)], b.iron, n)
  for (const [y, n] of [
    [low, Y],
    [high, down],
  ] as const)
    t.face(
      [at(left, y, z), at(rightEnd, y, z), at(rightEnd, y, z - reach), at(left, y, z - reach)],
      y === low ? b.ash : b.iron,
      n,
    )
  for (let j = 0; j < count; j++) {
    const q = left + step * (j + 0.5)
    b.g.sheet(kind, 0xb2bdbb, plate(q, (low + high) * 0.5, z - reach, step, high - low), normal)
    if (j > 0 && (fine || !(j % 2))) {
      // Folded channel, closed by the sill and soffit. Keep the grille
      // behind both returns without a coplanar strip across the window.
      const u = q - step * 0.5
      const front = z - 0.124
      t.face(plate(u, (low + high) * 0.5, front, 0.67, high - low), j % 3 === 0 ? m : p.frame, normal)
      for (const s of signs) {
        const edge = u + s * 0.335
        t.face(
          [
            at(edge, low, front),
            at(edge, high, front),
            at(edge, high, z - reach),
            at(edge, low, z - reach),
          ],
          p.dark,
          s > 0 ? right : opposite,
        )
      }
    }
  }
  if (fine) {
    box(alloy, mid, low + 0.07, z + 0.08, span + 0.35, 0.24, 0.49)
    box(b.iron, mid, high - 0.18, z + 0.56, span + 0.27, 0.41, 1.57)
    const stripe = Math.min(15, span * 0.69)
    box(b.cool, mid, high - 0.34, z + 1.32, stripe, 0.124, 0.19)
  }
}

// The survey places its datum well below the lowest corner of each lot.
// A separate footing only on the bottom course would normally be buried.
// Repeat the battered step on each occupied exchange. Grades can cut it
// anywhere along the side without exposing an open rear or a thin edge.
export function bank(
  b: Vault,
  f: Basis,
  radius: number,
  [l, r]: [number, number],
  gateAtLeft: boolean,
  approach: boolean,
) {
  const { at, opposite, right } = f
  const { p, t } = b
  const shadow = b.style === 3 ? b.red : p.frame
  const apron = b.dry ? b.ash : b.deck
  const reach = b.ice ? 2.84 : b.dry ? 1.17 : 1.93
  const folds: Fold[] = [
    [-99.73, 4.51, 2.91],
    [-96.28, 0.81, 1.17],
    [-95.5, 0.81, 0.32],
    [-95.5, 5.17, 0.32],
    [-87.52, 5.17, 0.32],
    [-87.31, reach, 1.94],
    [-85.68, reach, 1.94],
    [-84.73, 19.41, 3.31],
    [-84.73, 31.64, 3.31],
  ]
  const finishes = [b.ash, p.frame, apron, b.iron, p.dark, shadow, apron, b.deck]
  const edge = ([y, d, bevel]: Fold) => {
    const z = radius - d
    return [at(l + bevel, y, z), at(r - bevel, y, z)]
  }
  if (approach) {
    const a = edge(folds[0]),
      k = edge(folds[1]),
      q = edge(folds[6]),
      end = edge(folds[8])
    t.face([a[0], a[1], k[1], k[0]], b.ash, f.normal)
    t.face([k[0], k[1], q[1], q[0]], shadow, f.normal)
    t.face([q[0], q[1], end[1], end[0]], apron, Y)
    for (let i = 0; i < 2; i++) {
      const n = i === 0 ? opposite : right
      // The chord from the shoe to the back of the roof lies inside
      // the retaining wall at every change of grade.
      t.face([a[i], k[i], q[i], end[i]], b.iron, n)
    }
    return
  }

  // An unbroken edge protects the elevated service apron when it
  // emerges high above the cut. It carries a rolled metal handrail.
  const middle = (l + r) * 0.5
  f.box(p.frame, middle, -94.97, radius - 1.17, r - l - 1.04, 1.19, 0.446)
  if (b.fine) f.box(alloy, middle, -94.35, radius - 1.17, r - l - 1.02, 0.115, 0.518)

  let previous = edge(folds[0])
  const back = (i: number, row: Fold) => at(i === 0 ? l + row[2] : r - row[2], row[0], radius - 31.64)
  for (let j = 1; j < folds.length; j++) {
    const row = folds[j],
      prior = folds[j - 1]
    const next = edge(row)
    if (j === 4) concourse(b, f, l + 0.32, r - 0.32, radius - 5.17, gateAtLeft)
    else
      slope(
        b,
        [previous[0], previous[1], next[1], next[0]],
        row[0] === prior[0] ? Y : f.normal,
        finishes[j - 1],
        j === 1 ? 0.32 : 1,
        j === 3 || j > 6 ? 0.46 : 1,
      )
    if (row[0] !== prior[0]) {
      for (let i = 0; i < 2; i++)
        t.face(
          [previous[i], next[i], back(i, row), back(i, prior)],
          p.frame,
          i === 0 ? opposite : right,
        )
    }
    previous = next
  }
}
