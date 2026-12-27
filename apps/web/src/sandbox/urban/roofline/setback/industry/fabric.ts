import { metal, press } from '../../../../port/metalwork'
import type { Coating, V } from '../../../../vessel/geometry'
import { down, left, level, seal, signs, X, Y, Z, zinc, type District } from '../../../commons/district'

// The common envelope runs from -u to u and from -1 to front.
export type Station = { d: District; u: number; front: number }
export const graphite = metal.grate(0x384247)
export const lacquer = metal.amber(0xdd852e)
export const wire = metal.cord(0x28292a)
const glass = metal.glass(0x193337)

// Straight section of rolled or folded stock. Profiles are convex, in Z/Y.
export function section(
  d: District,
  m: Coating,
  x: number,
  width: number,
  profile: [number, number][],
) {
  const rim = (a: number): V[] => profile.map(([z, y]) => [a, y, z])
  const a = rim(x - width * 0.5),
    b = rim(x + width * 0.5)
  d.t.face(a, m, left)
  d.t.face(b, m, X)
  const n = a.length
  let y = 0,
    z = 0
  for (const p of a) {
    y += p[1] / n
    z += p[2] / n
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    d.t.face([a[i], a[j], b[j], b[i]], m, [0, a[i][1] + a[j][1] - 2 * y, a[i][2] + a[j][2] - 2 * z])
  }
}

// A task light sits below the flange at y. The lens is recessed behind
// both folded edges so the light source isn't visible from a rooftop.
export function lamp(d: District, x: number, y: number, z: number, width: number) {
  section(d, d.iron, x, width, [
    [z - 0.068, y + 0.006],
    [z + 0.068, y + 0.006],
    [z + 0.103, y - 0.09],
    [z - 0.103, y - 0.09],
  ])
  const h = width * 0.5 - 0.055
  d.t.face(level(x - h, x + h, y - 0.096, z - 0.065, z + 0.065), d.signal, down)
  if (!d.fine) return
  for (const s of signs) {
    d.box(zinc, x, y - 0.101, z + s * 0.089, width, 0.034, 0.033, 0.006)
    d.box(d.accent, x + s * (h + 0.029), y - 0.08, z, 0.055, 0.067, 0.204, 0.008)
  }
}

// Equipment panel, 490 x 330 mm, sat on the front of an existing casting.
export function controls(d: District, x: number, y: number, z: number) {
  if (!d.fine) {
    d.flat(seal, x, y, z + 0.009, 0.49, 0.33)
    return
  }
  press(
    d.t,
    d.iron,
    [x, y, z],
    [
      [-0.012, 0.49, 0.33, 0.036],
      [0.047, 0.49, 0.33, 0.036],
      [0.06, 0.464, 0.304, 0.025, zinc],
      [0.06, 0.416, 0.256, 0.02, seal],
      [0.044, 0.397, 0.237, 0.016, glass],
    ],
    3,
    true,
  )
  for (let i = 0; i < 4; i++) {
    const w = [0.119, 0.086, 0.117, 0.037][i]
    d.flat(i === 2 ? d.signal : zinc, x - 0.166 + w * 0.5, y + 0.067 - 0.044 * i, z + 0.047, w, 0.009)
  }
  for (const s of signs) {
    const h = y + s * 0.056
    d.t.turn(
      s > 0 ? zinc : lacquer,
      [x + 0.121, h, z],
      [
        [0.041, 0.045],
        [0.059, 0.045],
        [0.064, 0.036],
        [0.064, 0.023],
        [0.054, 0.023],
      ],
      9,
      [Z, X, Y],
    )
    d.t.pipe(s > 0 ? seal : d.signal, [x + 0.121, h, z + 0.042], [x + 0.121, h, z + 0.058], 0.024, 8)
  }
}
