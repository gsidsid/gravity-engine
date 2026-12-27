import { outlines } from '../../../frontage/sign'
import { metal } from '../../../port/metalwork'
import { add, cross, mul, sub, X, Y, Z, type Coating, type V } from '../../../vessel/geometry'
import { type Site } from './commons.ts'

// The same aggregate changes tone slightly between castings. The variation
// depends on course and ordinal, so repeated draws never shuffle the stone.
export function tint(stock: Coating, amount: number): Coating {
  const ch = (s: number) => Math.min(255, Math.max(0, ((stock[0] >> s) & 255) + Math.round(amount)))
  return [(ch(16) << 16) | (ch(8) << 8) | ch(0), stock[1], stock[2]]
}

const mortar = metal.grit(0x494a48)
export const wet = metal.carbon(0x282e31)
export const zinc = metal.satin(0x89857a)
export const brass = metal.turned(0x917859)
export const ivory = metal.enamel(0xb6b2a5)
export const mineral = metal.grit(0xaba798)

// The chamfer falls into the dark grout substrate. Ramped and level paving
// share the same cross section, so the lip never makes an unintended step.
export function course(
  { g }: Site,
  stock: Coating,
  [x, y, z]: V,
  width: number,
  depth: number,
  nx: number,
  nz: number,
  grade = 0,
  stagger = true,
) {
  const w = width / nx,
    d = depth / nz
  for (let j = 0; j < nz; j++) {
    const bond = stagger && j % 2 ? 0.5 : 0
    for (let i = 0; i < nx + bond; i++) {
      const left = w * Math.max(0, i - bond) - width * 0.5
      const right = w * Math.min(nx, i + 1 - bond) - width * 0.5
      const back = d * j - depth * 0.5
      const shade = 5 * Math.sin((i * 27 + j * 83 + 57) * 0.918) + 4 * Math.cos(i + j * 5.4)
      const mat = (i * 7 + j * 5) % 3 === 0 ? stock : tint(stock, shade),
        lip = tint(stock, shade - 11)
      const ring = (b: number, h: number) =>
        [
          [left + b, back + b],
          [right - b, back + b],
          [right - b, back + d - b],
          [left + b, back + d - b],
        ].map(([a, q]): V => [x + a, y + h + grade * q, z + q])
      const top = ring(0.009, 0.005),
        foot = ring(0.003, -0.001)
      g.face(top, mat, Y)
      for (let k = 0; k < 4; k++) {
        const a = (k + 1) % 4
        g.face([foot[k], foot[a], top[a], top[k]], lip, Y)
      }
      if (i + j === 0 || (j * 17 + i * 19) % 7 !== 1) continue
      // A few chipped edges and worn grains in high-traffic paving.
      for (let k = 0; k < 3; k++) {
        const u = left + 0.043 + k * 0.035,
          p = back + d - 0.009,
          span = 0.01 + 0.014 * (1 + Math.sin(k * 23 + j * 0.83))
        const mark = (dx: number, dz: number): V => [
          x + u + dx,
          y + 0.0057 + grade * (p + dz),
          z + p + dz,
        ]
        g.face(
          [mark(0, 0), mark(0.028, 0), mark(0.014, -span), mark(0.004, -span * 0.6)],
          k === 1 ? lip : mortar,
          Y,
        )
      }
    }
  }
}

// A pierced municipal stencil. Geometry follows the port's letter profiles
// and keeps the exposed return down to its mounting plane.
export function label(
  { g }: Site,
  name: string,
  at: V,
  h: number,
  stock: Coating,
  right: V = X,
  above: V = Y,
  rise = 0.004,
) {
  const normal = cross(right, above)
  for (const stroke of outlines(name).paths) {
    const p = stroke.map(([u, v]) => add(at, add(mul(right, h * u), mul(above, -h * v))))
    const face = p.map((a) => add(a, mul(normal, rise)))
    g.face(face, stock, normal)
    // The full stencil is stamped from one stock, including the inner return.
    const orientation = cross(sub(p[1], p[0]), sub(p[2], p[0]))
    for (let j = 0; j < p.length; j++) {
      const k = (j + 1) % p.length
      g.face([p[j], p[k], face[k], face[j]], stock, cross(sub(p[k], p[j]), orientation))
    }
  }
}

export function screw({ g }: Site, [x, y, z]: V, r = 0.018) {
  g.turn(
    wet,
    [x, y, z],
    [
      [-r * 0.24, 0],
      [-r * 0.24, r * 1.14],
      [r * 0.19, r * 1.11],
      [r * 0.19, r * 0.77],
    ],
    8,
    [Z, X, Y],
  )
  g.turn(
    zinc,
    [x, y, z],
    [
      [r * 0.11, r * 0.877],
      [r * 0.53, r * 0.756],
      [r * 0.53, 0],
    ],
    6,
    [Z, X, Y],
    0,
    Math.PI * 2,
    true,
  )
  g.box(wet, [x, y, z + r * 0.536], [r * 0.919, r * 0.145, r * 0.063])
}
