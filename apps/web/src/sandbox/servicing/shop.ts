// Line equipment is drawn on the XY bench, with the service side facing +Z.
// Tyre contact / skid soles define zero. No dimensions depend on stand size.
import { outlines } from '../frontage/sign'
import { metal, press } from '../port/metalwork'
import { type V, type Axes, type Coating, type Shell, X, Y, Z, tau } from '../vessel/geometry'
import type { PortTheme } from '../berths/reserve'

export const front: Axes = [Z, X, Y],
  vertical: Axes = [Y, Z, X]
export const both = [-1, 1]
export const joint = metal.elastic(0x11181b)
export const tread = metal.elastic(0x212429)
export const duct = metal.cord(0x192326)
export const frame = metal.carbon(0x354148)
export const dark = metal.carbon(0x18242a)
export const trim = metal.satin(0x69787b)
export const zinc = metal.satin(0xa3aaa8)
export const steel = metal.turned(0xbfc0bc)
export const white = metal.ceramic(0xe4e1d1)
export const red = metal.enamel(0xc8452b)
export const gold = metal.amber(0xf5a137)
export const lamp = metal.optic(0xffe7b7)
export const amber = metal.optic(0xff8a21)
export const blue = metal.optic(0x81edf3)

export function livery(theme: PortTheme) {
  const [body, housing, band, freight] = {
    alpine: [0xd97432, 0xc7c6b4, 0x25686a, 0x59777f],
    ice: [0xd95222, 0xb5cbd2, 0x37567b, 0x4b607e],
    badlands: [0xd99236, 0xdecbb2, 0x227878, 0x994934],
  }[theme]
  return {
    body: metal.enamel(body),
    housing: metal.ceramic(housing),
    band: metal.enamel(band),
    freight: metal.enamel(freight),
  }
}
export type Paint = ReturnType<typeof livery>

/** Turn an assembly from its working face onto any of the four sides.
 * The same operation transforms the normal field, including the returns. */
export function face(g: Shell, turn: number, build: () => void) {
  const start = g.pos.length
  build()
  if (!turn) return
  const c = Math.cos(turn * Math.PI * 0.5),
    s = Math.sin(turn * Math.PI * 0.5)
  for (const v of [g.pos, g.norm])
    for (let j = start; j < v.length; j += 3) {
      const x = v[j],
        z = v[j + 2]
      v[j] = c * x + s * z
      v[j + 2] = -s * x + c * z
    }
}

// Shallow pressed covers have a single radiused break on the exposed rim.
// The back flange can be hidden inside a gasket.
export function cover(
  g: Shell,
  m: Coating,
  p: V,
  width: number,
  height: number,
  depth: number,
  r: number,
  steps = 2,
) {
  const b = Math.min(depth * 0.32, r * 0.42)
  press(
    g,
    m,
    p,
    [
      [-depth * 0.5, width, height, r],
      [depth * 0.5 - b, width, height, r],
      [depth * 0.5, width - 2 * b, height - 2 * b, r - b],
    ],
    steps,
    true,
  )
}

export function stud(g: Shell, c: V, r = 0.018) {
  g.turn(
    dark,
    c,
    [
      [-0.1 * r, r],
      [0.21 * r, r],
      [0.22 * r, 0],
    ],
    10,
    front,
  )
  g.turn(
    steel,
    c,
    [
      [0.19 * r, 0.75 * r],
      [0.59 * r, 0.75 * r],
      [0.71 * r, 0.623 * r],
      [0.71 * r, 0],
    ],
    6,
    front,
    0,
    tau,
    true,
  )
}

export function ink(
  g: Shell,
  m: Coating,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  slant = 0,
) {
  const a = w * 0.5,
    b = h * 0.5
  g.face(
    [
      [x - a - slant, y - b, z],
      [x + a - slant, y - b, z],
      [x + a + slant, y + b, z],
      [x - a + slant, y + b, z],
    ],
    m,
    Z,
  )
}

export function serial(g: Shell, m: Coating, id: string, [x, y, z]: V, h: number) {
  for (const path of outlines(id).paths)
    g.face(
      path.map(([u, v]): V => [x + u * h, y - v * h, z]),
      m,
      Z,
    )
}

/** Same eight-stud hubs in two load classes. The rolling shoulder wraps the
 * tyre, the dish returns inside the bead, the axle nose clears the nuts. */
export function wheel(g: Shell, x: number, z: number, r: number, fine: boolean) {
  const at: V = [x, r, z]
  if (!fine) {
    g.turn(
      tread,
      at,
      [
        [-0.394 * r, 0],
        [-0.394 * r, r],
        [0.394 * r, r],
        [0.394 * r, 0],
      ],
      12,
      front,
    )
    g.turn(
      zinc,
      at,
      [
        [0.394 * r, 0.599 * r],
        [0.407 * r, 0.466 * r],
        [0.311 * r, 0.281 * r],
        [0.313 * r, 0],
      ],
      10,
      front,
    )
    return
  }
  const N = r > 0.4 ? 32 : 24
  function ring(m: Coating, profile: [number, number][]) {
    g.turn(
      m,
      at,
      profile.map(([d, w]) => [d * r, w * r]),
      N,
      front,
    )
  }
  ring(tread, [
    [-0.348, 0.51],
    [-0.389, 0.66],
    [-0.395, 0.78],
    [-0.373, 0.91],
    [-0.307, 0.981],
    [-0.239, 1],
    [-0.101, 1],
    [-0.086, 0.976],
    [-0.057, 0.976],
    [-0.047, 1],
    [0.061, 1],
    [0.073, 0.972],
    [0.099, 0.972],
    [0.109, 1],
    [0.261, 1],
    [0.324, 0.968],
    [0.368, 0.914],
    [0.399, 0.795],
    [0.408, 0.714],
    [0.373, 0.574],
    [0.339, 0.521],
  ])
  ring(joint, [
    [0.394, 0.812],
    [0.406, 0.79],
    [0.406, 0.764],
    [0.398, 0.749],
  ])
  ring(zinc, [
    [-0.37, 0],
    [-0.37, 0.549],
    [0.361, 0.549],
    [0.392, 0.568],
    [0.419, 0.557],
    [0.414, 0.503],
    [0.35, 0.484],
    [0.233, 0.428],
    [0.206, 0.334],
    [0.218, 0.292],
  ])
  ring(trim, [
    [0.205, 0.362],
    [0.269, 0.293],
    [0.274, 0.177],
    [0.218, 0],
  ])
  ring(steel, [
    [0.272, 0.175],
    [0.348, 0.158],
    [0.397, 0.111],
    [0.402, 0],
  ])
  for (let j = 0; j < 8; j++) {
    const a = (tau * j) / 8
    const p = (d: number, f: number, b = a): V => [
      x + r * f * Math.cos(b),
      r * (1 + f * Math.sin(b)),
      z + d * r,
    ]
    g.turn(
      dark,
      p(0.275, 0.381, a + 0.39),
      [
        [0, 0.056 * r],
        [0.013 * r, 0],
      ],
      10,
      front,
    )
    g.turn(
      steel,
      p(0.265, 0.231),
      [
        [0, 0.052 * r],
        [0.059 * r, 0.049 * r],
        [0.059 * r, 0],
      ],
      6,
      front,
      0,
      tau,
      true,
    )
  }
  // Short diagonal sipes on the outer shoulder. Terminate above the
  // contact flat so tread never passes through the road.
  for (let j = 0; j < N; j++) {
    const a = ((j + 0.5) * tau) / N
    const p = (t: number, d: number, rad: number): V => [
      x + r * rad * Math.cos(t),
      r * (1 + rad * Math.sin(t)),
      z + r * d,
    ]
    g.face(
      [p(a, 0.148, 1), p(a + 0.04, 0.148, 1), p(a + 0.111, 0.261, 1), p(a + 0.071, 0.261, 1)],
      joint,
      [Math.cos(a), Math.sin(a), 0],
    )
    g.face(
      [
        p(a + 0.071, 0.261, 1),
        p(a + 0.111, 0.261, 1),
        p(a + 0.123, 0.36, 0.94),
        p(a + 0.083, 0.36, 0.94),
      ],
      joint,
      Z,
    )
  }
}
