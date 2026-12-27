import { metal } from '../../../port/metalwork'
import { add, mul, X, Y, Z, type V, type Axes, type Coating } from '../../../vessel/geometry'
import { ash, type Site } from './commons.ts'
import { tint } from './fabric.ts'
import { stain } from './stain.ts'

export const shutter = metal.grit(0x716f65)
const slurry = metal.grit(0x554f48)
const core = metal.grit(0x32322f)
const bore = metal.grit(0x494a48)

// Cast panel with a poured backing and a shutter face. The tie cone is a
// real recess. The exposed plug sits 13 mm back from the exterior plane.
// Positive Z is towards the service walk. Dimensions specify the full
// envelope and the datum is the centre of the OUTSIDE face.
export function pour(
  s: Site,
  face: V,
  w: number,
  h: number,
  d: number,
  seed: number,
  axes: Axes = [X, Y, Z],
  finish: Coating = shutter,
) {
  const { g, fine } = s
  const [right, above, out] = axes
  const p = (x: number, y: number, z = 0) =>
    add(face, add(mul(right, x), add(mul(above, y), mul(out, z))))
  const coreColor = tint(finish, -9)
  if (!fine) {
    g.box(finish, p(0, 0, -0.5 * d), [w, h, d], 0, axes)
    return
  }
  g.box(coreColor, p(0, 0, -0.5 * d - 0.009), [w, h, d - 0.018], 0, axes)
  const rim = Math.min(0.022, 0.083 * w, 0.092 * h)
  const ww = w * 0.5 - rim,
    hh = h * 0.5 - rim
  const height = 0.012
  const outline = (u: number, v: number, z: number) => [
    p(-u, -v, z),
    p(u, -v, z),
    p(u, v, z),
    p(-u, v, z),
  ]
  const outer = outline(w * 0.5 - 0.002, h * 0.5 - 0.002, -0.019)
  const inner = outline(ww, hh, 0)
  for (let j = 0; j < 4; j++) {
    const k = (j + 1) % 4
    g.face([outer[j], outer[k], inner[k], inner[j]], j === 2 ? tint(finish, 7) : coreColor, out)
  }
  const n = w > 1.62 ? 3 : w > 0.48 ? 2 : 1,
    m = h > 1.94 ? 3 : h > 0.47 ? 2 : 1
  const sx = (ww * 2) / n,
    sy = (hh * 2) / m
  const radius = Math.min(0.027, sx * 0.138, sy * 0.133)
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      const x = -ww + sx * (i + 0.5),
        y = -hh + sy * (j + 0.5)
      const k = seed * 31 + j * 5 + i
      const paint = j === 1 || i === 1 ? tint(finish, 4 * Math.sin(k * 21.842)) : finish
      const at = p(x, y, -0.0004)
      g.turn(
        bore,
        at,
        [
          [0.0004, radius],
          [-0.014, radius * 0.61],
        ],
        8,
        [out, right, above],
      )
      g.turn(
        core,
        at,
        [
          [-0.013, radius * 0.66],
          [-0.013, 0],
        ],
        8,
        [out, right, above],
      )
      const coords = [
        [1, 0],
        [1, 1],
        [0, 1],
        [-1, 1],
        [-1, 0],
        [-1, -1],
        [0, -1],
        [1, -1],
      ]
      const edge = (q: number) => p(x + coords[q][0] * sx * 0.5, y + coords[q][1] * sy * 0.5)
      const hole = (q: number) =>
        p(x + radius * Math.cos(q * Math.PI * 0.25), y + radius * Math.sin(q * Math.PI * 0.25))
      for (let q = 0; q < 8; q++) {
        const u = (q + 1) % 8
        g.face([edge(q), edge(u), hole(u), hole(q)], paint, out)
      }
      if (k % 3 === 1 && sy > 0.25)
        stain(s, p(x, y - radius * 0.89), mul(above, -0.349 * sy), out, 0.063, k, 'runoff')
      const z = y + sy * 0.328
      const run = sx * 0.447
      g.face(
        [
          p(x - run, z - 0.003),
          p(x + run, z - 0.003),
          p(x + run, z + 0.001),
          p(x - run, z + 0.001),
        ].map((v, q) => add(v, mul(out, 0.00065 - (q > 1 ? 0.001 : 0)))),
        k % 5 === 2 ? ash : coreColor,
        out,
      )
    }
  if (w > 0.6)
    stain(
      s,
      p(ww * 0.543, hh - 0.014),
      mul(right, -w * 0.233),
      out,
      height * 1.56,
      seed,
      'chips',
      slurry,
    )
}
