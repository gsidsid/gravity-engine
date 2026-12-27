import { metal, formedTube } from '../../../port/metalwork'
import {
  Y,
  add,
  mul,
  sub,
  cross,
  unit,
  along,
  type V,
  type Axes,
  type Coating,
} from '../../../vessel/geometry'
import type { Bench } from '../../market/craft.ts'
import { sides, tau, shade, forge, skin, coordinate } from '../form.ts'
import { scuff } from '../wear.ts'
import { ink, iron, bronze, oil, oxide, gun, tin, bone, copper, screw, hash } from './hardware.ts'

export const cradle: V = [0.208, 0.048, 0.178]

/** Standard station for a 41 × 22 mm personal isolator. The front
 * return stops below the barrel to give access to the key. */
export function station(b: Bench) {
  const { g, fine, m } = b
  g.box(oil, [0.208, 0.038, 0.178], [0.077, 0.02, 0.079], 0.005)
  g.box(gun, [0.208, 0.025, 0.178], [0.079, 0.016, 0.081], 0.003)
  for (const s of sides) {
    g.box(m.trim, [0.208 + 0.027 * s, 0.054, 0.178], [0.007, 0.019, 0.049], 0.0017)
    g.box(ink, [0.208 + 0.031 * s, 0.05, 0.178], [0.006, 0.013, 0.056], 0.0014)
  }
  g.box(ink, [0.208, 0.061, 0.161], [0.046, 0.03, 0.006], 0.0019)
  g.box(iron, [0.208, 0.052, 0.195], [0.044, 0.012, 0.006], 0.0014)
  for (const s of sides) screw(b, [0.208 + 0.019 * s, 0.048, 0.209], Y, 0.0036)
  if (fine) {
    for (const s of sides)
      scuff(g, [0.208 + 0.022 * s, 0.048, 0.168], [0.208 + 0.0222 * s, 0.048, 0.186], Y, 0.0019, 81 + s)
  }
}

/** Rounded lock shackle with two different seats and a key cylinder.
 * C is the centre of the back face of a lock laid down on the work. */
export function padlock(b: Bench, c: V, a: Axes, id: number) {
  const { g, theme, fine } = b
  const steel = theme === 'ice' ? tin : iron
  const frame = theme === 'badlands' ? copper : theme === 'alpine' ? bronze : gun
  const dye =
    theme === 'badlands' ? metal.enamel(0x8a5033) : theme === 'ice' ? metal.elastic(0x445966) : oxide
  const [n, x, y] = a
  const point = (u: number, v: number, d: number) => coordinate(c, a, d, u, v)
  const ax: Axes = [y, n, x]
  const base = add(c, mul(n, 0.011))
  const nylon = theme === 'ice'
  if (nylon)
    forge(
      g,
      dye,
      base,
      ax,
      [
        [-0.018, 0.009, 0.017],
        [-0.016, 0.011, 0.02],
        [-0.009, 0.011, 0.02],
        [-0.005, 0.01, 0.018],
        [0.007, 0.01, 0.018],
        [0.012, 0.011, 0.02],
        [0.018, 0.01, 0.018],
      ],
      fine ? 22 : 10,
    )
  else g.box(frame, base, [0.022, 0.041, 0.036], 0.004, a)
  for (const s of sides) {
    g.band(steel, point(s * 0.011, 0.015, 0.011), -0.002, 0.006, 0.006, 0, 0.0007, fine ? 12 : 6, ax)
    if (fine) {
      g.band(oil, point(s * 0.011, 0.021, 0.011), -0.0018, 0.0008, 0.005, 0.003, 0.0004, 10, ax)
      g.box(steel, point(s * 0.013, 0, 0.022), [0.0014, 0.004, 0.009], 0.0004, a)
    }
  }
  formedTube(
    g,
    steel,
    [
      point(-0.011, 0.018, 0.011),
      point(-0.011, 0.047, 0.011),
      point(0.011, 0.047, 0.011),
      point(0.011, 0.017, 0.011),
    ],
    0.0034,
    0.009,
    fine ? 12 : 6,
  )
  const ring = point(0, -0.017, 0.011)
  g.band(gun, ring, -0.002, 0.004, 0.008, 0, 0.0006, 12, ax)
  g.band(bronze, ring, -0.003, 0.001, 0.0061, 0, 0.0006, 10, ax)
  g.box(oil, point(0, -0.02, 0.011), [0.001, 0.002, 0.008], 0.0003, ax)
  g.box(frame, point(0, 0, 0.022), [0.002, 0.027, 0.022], 0.0012, a)
  g.box(nylon ? bone : dye, point(0, 0, 0.023), [0.0012, 0.023, 0.018], 0.0005, a)
  if (fine) {
    for (let k = 0; k < 4; k++) {
      const d = hash(id, k) > 0.52
      g.box(
        nylon ? oil : bone,
        point(-0.006 + k * 0.004, 0.001, 0.0236),
        [0.0007, d ? 0.002 : 0.001, d ? 0.011 : 0.007],
        0,
        a,
      )
    }
    const p = point(-0.015, -0.012, 0.0219),
      q = point(-0.011, -0.006, 0.0219)
    if (!nylon) scuff(g, p, q, n, 0.001, 82)
  }
}

/** Machined scissor hasp, open to receive multiple trade locks. The
 * pierced leaves and lugs have real through bores. */
export function hasp(b: Bench, c: V, axis: Axes, stock: Coating) {
  const { g, fine } = b
  const [n, rise, width] = axis
  const p = (x: number, y: number, z: number) => coordinate(c, axis, z, x, y)
  for (const s of sides) {
    const d = 0.006 + 0.0035 * s
    const hinge = p(0.018, 0, d)
    const lever = p(-0.041, 0.015 * s, d)
    const ax: Axes = [n, rise, width]
    g.box(gun, p(-0.012, 0.0065 * s, d), [0.003, 0.067, 0.011], 0.0012, ax)
    g.beam(stock, hinge, lever, 0.0038, 0.009, 0.001)
    g.band(tin, hinge, -0.0017, 0.0017, 0.011, 0.003, 0.0004, fine ? 20 : 10, ax)
    // A pair of curved jaws return to the opposing leaf.
    const center = p(0.042, 0, d)
    const start = s < 0 ? Math.PI : 0
    const steps = fine ? 20 : 9
    const rows = [
      [-0.00175, 0.014],
      [-0.00175, 0.022],
      [0.00175, 0.022],
      [0.00175, 0.014],
      [-0.00175, 0.014],
    ].map(([h, v]) =>
      Array.from({ length: steps + 1 }, (_, i) => {
        const t = start + (Math.PI * i) / steps
        return coordinate(center, ax, h, v * Math.cos(t), v * Math.sin(t))
      }),
    )
    for (let j = 1; j < rows.length; j++) skin(g, [rows[j - 1], rows[j]], stock)
    for (const k of [0, steps]) {
      const tip = rows.slice(0, 4).map((row) => row[k])
      g.face(tip, stock, mul(width, -s))
    }
    const lug = p(-0.049, 0.016 * s, d)
    g.band(stock, lug, -0.002, 0.002, 0.013, 0.005, 0.0006, fine ? 18 : 9, ax)
    if (fine) g.band(tin, lug, 0.0015, 0.0024, 0.008, 0.005, 0.0002, 14, ax)
  }
  g.band(bronze, p(0.018, 0, 0.006), -0.006, 0.006, 0.006, 0, 0.0008, 10, axis)
}

/** Sewn cable loop. The wire follows the inclination of the winding
 * instead of stacking coincident circles. */
export function coil(b: Bench, c: V, a: Axes, r: number, turns: number, m: Coating, d = 0.004) {
  const { g, fine } = b
  const step = fine ? 37 : 17,
    count = step * turns
  const path = Array.from({ length: count + 1 }, (_, j) => {
    const t = (tau * j) / step,
      z = 2.025 * d * (j / step)
    const diameter = r * (1 + 0.012 * Math.sin(3 * t + (0.5 * j) / step))
    return coordinate(c, a, z, diameter * Math.cos(t), diameter * Math.sin(t))
  })
  const n = fine ? 9 : 6
  const rows = path.map((p, i) => {
    const axis = unit(sub(path[Math.min(count, i + 1)], path[Math.max(0, i - 1)]))
    const up = unit(cross(axis, a[0]))
    const frame: Axes = [axis, up, cross(axis, up)]
    return Array.from({ length: n }, (_, k) =>
      coordinate(p, frame, 0, d * Math.cos((tau * k) / n), d * Math.sin((tau * k) / n)),
    )
  })
  skin(g, rows, (i, j) => shade(m, 0.932 + 0.12 * hash(Math.floor(i / step), j)), true)
  for (const j of [0, count]) {
    const t = unit(sub(path[j], path[j ? j - 1 : 1]))
    g.face(rows[j], m, t)
    const p = path[j]
    const frame = along(p, add(p, t))
    g.band(oil, p, -0.011, 0.008, d * 1.3, 0, 0.001, fine ? 12 : 6, frame)
    g.band(iron, p, 0.006, 0.014, d * 0.91, 0, 0.0007, 10, frame)
    g.band(copper, p, 0.012, 0.019, d * 0.56, 0, 0.0004, 10, frame)
  }
  for (const angle of [0.75, 3.84]) {
    const u = add(mul(a[1], Math.cos(angle)), mul(a[2], Math.sin(angle)))
    const v = unit(cross(a[0], u))
    const frame: Axes = [a[0], u, v]
    const p = add(c, add(mul(u, r), mul(a[0], d * turns)))
    g.box(gun, p, [d * (2 * turns + 4), d * 2.7, d * 2.8], 0.001, frame)
    g.box(ink, add(p, mul(u, d * 1.4)), [0.013, d, 0.01], 0.001, frame)
  }
}
