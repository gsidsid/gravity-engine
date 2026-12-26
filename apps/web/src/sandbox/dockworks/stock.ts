import { metal, press } from '../port/metalwork'
import { type Shell, type V, type Coating, Y, Z } from '../vessel/geometry'
import type { Works } from '../port/kit'
import type { Paint } from '../berths/markings'

export const both = [-1, 1]
export const steel = metal.satin(0x7d8785),
  black = metal.carbon(0x1e282d),
  rubber = metal.elastic(0x202126)
export const brass = metal.amber(0xd99338),
  iron = metal.carbon(0x444d52),
  trim = metal.turned(0x9faaa6)
export const tread = metal.grit(0x616561)
export function foundry(p: Paint) {
  const frost = p.sides === 24
  return {
    frost,
    coat: metal.ceramic(p.shell),
    shell: metal.enamel(p.spine),
    walls: metal.enamel(frost ? 0x667880 : 0x825340),
    accent: metal.amber(p.stripe),
    safety: metal.amber(frost ? 0xe4813d : 0xedb75c),
    pipe: metal.satin(frost ? 0xb1bdbd : 0xb16e42),
    neutral: metal.ceramic(frost ? 0x8c9ea4 : 0x928770),
    wash: frost ? 0xd3eefa : 0xffdbb5,
    signal: frost ? 0xf3984b : 0x73ede4,
  }
}
export type Stock = ReturnType<typeof foundry>

// Folded edge around a cast housing. Make the reveal a continuous
// surface so it stays legible even at grazing angles along the catwalk.
export function casing(
  g: Shell,
  finish: Coating,
  c: V,
  w: number,
  h: number,
  d: number,
  r: number,
  fine: boolean,
) {
  if (!fine && r < 0.3) {
    g.box(finish, c, [w, h, d])
    return
  }
  if (!fine) {
    g.loft(
      finish,
      [
        [-d * 0.5, w / 2, h / 2, r],
        [d * 0.5, w / 2, h / 2, r],
      ],
      c,
      [Z, [1, 0, 0], Y],
    )
    return
  }
  const lip = Math.min(0.071, r * 0.38, d * 0.36)
  press(
    g,
    finish,
    c,
    [
      [-d / 2, w, h, r],
      [d / 2 - lip, w, h, r],
      [d / 2, w - 2 * lip, h - 2 * lip, r - lip],
    ],
    fine ? 4 : 1,
    true,
  )
}

// The lens sits behind the brow. A shielded emitter lights the threshold
// and handrails even in full shadow when the outer leaves have closed.
export function lamp(w: Works, c: V, l: number, color: number, radius: number, fine: boolean) {
  const g = w.g,
    [x, y, z] = c
  g.box(black, c, [l + 0.32, 0.28, 0.47])
  if (fine) g.box(steel, [x, y + 0.12, z + 0.064], [l + 0.36, 0.056, 0.46])
  g.box(metal.optic(color), [x, y - 0.092, z + 0.086], [l, 0.141, 0.329])
  w.lamp([x, y - 0.19, z + 0.27], color, radius, -1.33)
  if (fine)
    for (const s of both) {
      const a = x + s * (l / 2 + 0.048)
      g.box(iron, [a, y - 0.026, z + 0.234], [0.074, 0.22, 0.083], 0.016)
      g.pipe(trim, [a, y + 0.034, z + 0.265], [a, y + 0.034, z + 0.285], 0.023, 8)
    }
}

export function rail(g: Shell, from: V, to: V, detail: boolean, top: Coating = brass) {
  const [x, y, z] = from,
    dx = to[0] - x,
    dy = to[1] - y,
    dz = to[2] - z
  const n = Math.ceil(Math.hypot(dx, dz) / 2.45)
  const at = (i: number, h: number): V => [x + (i * dx) / n, y + h + (i * dy) / n, z + (i * dz) / n]
  if (detail) {
    g.pipe(top, at(0, 1.101), at(n, 1.101), 0.036, 8)
    g.pipe(steel, at(0, 0.547), at(n, 0.547), 0.023, 6)
    for (let j = 0; j <= n; j++) {
      g.box(iron, at(j, 0.541), [0.061, 1.114, 0.06])
      g.box(steel, at(j, 0.046), [0.106, 0.1, 0.101])
    }
  } else {
    g.face([at(0, 1.056), at(n, 1.056), at(n, 1.144), at(0, 1.144)], top, Z)
    for (let j = 0; j <= n; j += 2) g.beam(iron, at(j, 0), at(j, 1.1), 0.063)
    if (n % 2) g.beam(iron, at(n, 0), at(n, 1.1), 0.063)
  }
  if (detail) g.beam(iron, at(0, 0.086), at(n, 0.086), 0.17, 0.055)
}

// Perforated intakes carry separate canted, folded vanes. Only the
// interior is dark, the forward hem receives the gallery work lights.
export function louvers(g: Shell, c: V, w: number, h: number, fine: boolean) {
  const [x, y, z] = c
  g.box(black, c, [w, h, 0.2])
  const n = Math.ceil(h / (fine ? 0.206 : 0.735))
  const pitch = (h - 0.25) / n
  for (let i = 0; i < n; i++) {
    const v = y + 0.12 - h / 2 + i * pitch,
      left = x - w * 0.5 + 0.066,
      right = x + w * 0.5 - 0.066
    g.face(
      [
        [left, v, z + 0.237],
        [right, v, z + 0.237],
        [right, v + pitch * 0.69, z + 0.11],
        [left, v + pitch * 0.69, z + 0.11],
      ],
      iron,
      Y,
    )
    if (fine)
      g.face(
        [
          [left, v, z + 0.237],
          [right, v, z + 0.237],
          [right, v - 0.034, z + 0.237],
          [left, v - 0.034, z + 0.237],
        ],
        steel,
        Z,
      )
  }
  for (let j = 0; j <= 4; j++)
    g.box(iron, [x + (w - 0.08) * (0.25 * j - 0.5), y, z + 0.23], [0.08, h, 0.083])
  for (const k of both) g.box(steel, [x, y + k * (h / 2 - 0.042), z + 0.187], [w, 0.085, 0.225])
}
