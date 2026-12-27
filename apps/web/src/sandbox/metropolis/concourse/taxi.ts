import type { Works } from '../../port/kit'
import { metal, milled, formedTube } from '../../port/metalwork'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { type Coating } from '../../vessel/geometry'
import { signs, finish as m, cast, panel } from './section'
import { text } from './booth'
const silver = metal.satin(0xaabbc1),
  glass = metal.glass(0x1d3342)
const rubber = metal.elastic(0x1b1f21)
const rear = metal.enamel(0x8e2920)

function wheel(w: Works, side: number, z: number, detail: boolean) {
  const g = w.g,
    x = side * 1.097
  const at: V = [x, 0.429, z]
  const axes = [X, Y, Z] as [V, V, V]
  g.turn(
    rubber,
    at,
    [
      [-0.171, 0],
      [-0.171, 0.352],
      [-0.133, 0.412],
      [-0.073, 0.429],
      [0.073, 0.429],
      [0.133, 0.412],
      [0.171, 0.352],
      [0.171, 0],
    ],
    detail ? 28 : 12,
    axes,
  )
  const a = x + side * 0.17
  g.pipe(m.iron, [a, 0.429, z], [a + side * 0.012, 0.429, z], 0.307, detail ? 24 : 10)
  if (!detail) return
  g.pipe(silver, [a, 0.429, z], [a + side * 0.041, 0.429, z], 0.124, 24)
  g.pipe(m.graphite, [a + side * 0.039, 0.429, z], [a + side * 0.052, 0.429, z], 0.094, 18)
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5
    const p = (r: number, t = angle): V => [
      a + side * 0.028,
      0.429 + r * Math.sin(t),
      z + r * Math.cos(t),
    ]
    g.beam(silver, p(0.107), p(0.283, angle + 0.137), 0.034, 0.049, 0.009)
  }
  for (const q of signs)
    g.turn(
      m.jet,
      at,
      [
        [q * 0.057, 0.427],
        [q * 0.048, 0.432],
        [q * 0.031, 0.432],
        [q * 0.029, 0.425],
      ],
      28,
      axes,
    )
}

// All wheels and underbody fittings are full sized. The short rubber
// bumpers, flush sliding door and battery sill describe a station shuttle,
// distinct from a truck or full-sized interurban coach.
export function taxi(w: Works, variant: number, fine: boolean) {
  const g = w.g
  const paint = variant ? metal.enamel(0x3b716c) : metal.ceramic(0xddd5c6)
  const detail = variant ? silver : m.copper
  const body = (stock: Coating, sections: [number, number, number, number, number][]) =>
    g.loft(
      stock,
      sections.map(([z, rx, ry, k, h]) => [z, rx, ry, k, 0, h]),
      [0, 0, 0],
      [Z, X, Y],
    )
  body(m.iron, [
    [-2.863, 0.949, 0.171, 0.137, 0.519],
    [-2.507, 1.095, 0.194, 0.129, 0.492],
    [2.419, 1.098, 0.181, 0.121, 0.483],
    [2.889, 0.911, 0.129, 0.104, 0.539],
  ])
  body(paint, [
    [-2.902, 0.938, 0.258, 0.218, 0.934],
    [-2.684, 1.184, 0.327, 0.213, 0.925],
    [-2.321, 1.21, 0.389, 0.226, 0.895],
    [1.772, 1.208, 0.395, 0.208, 0.885],
    [2.753, 1.052, 0.281, 0.171, 0.878],
    [2.939, 0.884, 0.209, 0.113, 0.836],
  ])
  body(glass, [
    [-2.653, 0.972, 0.057, 0.039, 1.265],
    [-2.422, 1.097, 0.353, 0.147, 1.531],
    [-2.13, 1.132, 0.448, 0.152, 1.574],
    [1.383, 1.13, 0.449, 0.153, 1.564],
    [1.824, 1.124, 0.342, 0.181, 1.471],
    [2.564, 0.975, 0.042, 0.032, 1.183],
  ])
  body(paint, [
    [-2.432, 0.967, 0.061, 0.043, 1.879],
    [-2.123, 1.039, 0.104, 0.078, 1.998],
    [1.38, 1.014, 0.099, 0.076, 1.997],
    [1.918, 0.933, 0.044, 0.031, 1.816],
  ])
  cast(w, m.iron, [0, 2.103, -0.597], 0.773, 0.049, 1.319, 0.188)
  cast(w, detail, [0, 2.148, -0.947], 0.813, 0.082, 0.273, 0.128)
  for (const s of signs) {
    for (const z of [-1.935, 1.923]) wheel(w, s, z, fine)
    g.box(m.jet, [s * 1.185, 0.476, 0], [0.078, 0.169, 2.967])
    g.box(detail, [s * 1.205, 0.744, 0], [0.061, 0.099, 2.831])
    for (const z of [-1.446, 0.68]) g.box(paint, [1.121 * s, 1.583, z], [0.066, 0.749, 0.102])
    g.beam(paint, [1.04 * s, 1.914, 1.5], [1.119 * s, 1.268, 2.419], 0.102, 0.112)
    g.beam(m.jet, [0.886 * s, 1.023, 2.876], [1.005 * s, 1.062, 2.693], 0.142, 0.097)
    g.beam(silver, [0.523 * s, 1.041, 2.932], [0.931 * s, 1.041, 2.872], 0.063, 0.078)
    g.box(rear, [0.822 * s, 1.034, -2.856], [0.211, 0.19, 0.147], fine ? 0.046 : 0)
    if (!fine) continue
    // Plugging door seams terminate at measured posts and the sill.
    for (const z of [-1.446, 0.68]) {
      g.box(rubber, [1.21 * s, 0.995, z], [0.022, 0.559, 0.023])
      g.box(m.zinc, [1.148 * s, 1.565, z], [0.029, 0.501, 0.025])
    }
    g.box(m.iron, [1.217 * s, 1.116, 0.462], [0.038, 0.061, 0.239], 0.017)
    g.box(m.zinc, [1.238 * s, 1.116, 0.462], [0.019, 0.023, 0.183])
    formedTube(
      g,
      m.iron,
      [
        [1.118 * s, 1.3, 1.734],
        [1.346 * s, 1.486, 1.777],
        [1.415 * s, 1.473, 1.619],
      ],
      0.029,
      0.071,
      8,
    )
    milled(g, paint, [s * 1.417, 1.465, 1.564], 0.246, 0.181, 0.159, 0.062, 0.031)
    panel(w, glass, 1.417 * s, 1.462, 1.479, 0.179, 0.119, -1)
    for (const z of [-1.935, 1.923])
      for (let j = 0; j < 10; j++) {
        const p = (i: number): V => [
          1.227 * s,
          0.428 + 0.506 * Math.sin((Math.PI * i) / 10),
          z + 0.502 * Math.cos((Math.PI * i) / 10),
        ]
        g.beam(m.jet, p(j), p(j + 1), 0.056, 0.102)
      }
  }
  if (!fine) return
  milled(g, m.graphite, [0, 0.886, 2.934], 1.498, 0.287, 0.091, 0.107, 0.021)
  panel(w, detail, 0, 0.887, 2.987, 1.26, 0.031)
  milled(g, m.iron, [0, 0.615, 2.927], 0.536, 0.184, 0.043, 0.043, 0.011)
  text(w, variant ? 'C31' : 'A22', [0, 0.619, 2.956], 0.111, m.ivory)
  for (let i = -3; i <= 3; i++) g.box(m.jet, [0, 2.133, -0.148 + i * 0.131], [1.341, 0.024, 0.076])
}
