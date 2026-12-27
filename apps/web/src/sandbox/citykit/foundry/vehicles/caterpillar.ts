import { metal } from '../../../port/metalwork'
import { type Axes, type Shell, type V, X } from '../../../vessel/geometry'
import { coordinate, shade, sides, skin, tau } from '../form.ts'
import { black, broadside, chrome, fasten, iron, lead, panel, type Fleet } from './coachwork.ts'
import { strut } from './running.ts'

/** One independent crawler bogie. The two end radii have separate
 * centres. Both flat runs meet the pulleys on a common tangent. */
export function caterpillar(g: Shell, p: Fleet, s: number, z: number) {
  const x = 0.753 * s,
    y = 0.197,
    f = broadside(s)
  const n = p.fine ? 11 : 5,
    q = p.fine ? 10 : 5
  const path: { d: number; a: number }[] = []
  for (const d of sides) {
    const k = d < 0 ? 0 : Math.PI
    for (let i = 0; i < q; i++) path.push({ d: d * 0.261 * (1 - (i * 2) / q), a: k })
    for (let i = 0; i < n; i++) path.push({ d: -d * 0.261, a: k + (Math.PI * i) / n })
  }
  const at = (i: number, u: number, r: number): V => {
    const { d, a } = path[i]
    return [x + u, y + r * Math.cos(a), z + d + r * Math.sin(a)]
  }
  const contour = [
    [-0.111, 0.144],
    [-0.122, 0.151],
    [-0.123, 0.167],
    [-0.111, 0.178],
    [0.111, 0.178],
    [0.123, 0.167],
    [0.122, 0.151],
    [0.111, 0.144],
  ]
  const rows = (
    p.fine ? contour : contour.filter((_, i) => i === 0 || i === 3 || i === 4 || i === 7)
  ).map(([u, r]) => path.map((_, i) => at(i, u, r)))
  skin(g, rows, (i, j) => shade(p.tyre, 0.891 + i * 0.043 + 0.037 * Math.sin(j * 4.18)), true)
  skin(g, [rows[rows.length - 1], rows[0]], black, true)
  const shoe = metal.grit(0x50575a)
  for (let i = 0; i < path.length; i++) {
    const { a } = path[i],
      c = Math.cos(a),
      h = Math.sin(a)
    const frame: Axes = [X, [0, c, h], [0, -h, c]]
    g.box(
      i % 3 === 0 ? p.film : shoe,
      at(i, 0, 0.186),
      [0.246, 0.022, p.fine ? 0.039 : 0.062],
      p.fine ? 0.003 : 0,
      frame,
    )
    if (p.fine)
      for (const e of sides) {
        g.box(iron, at(i, 0.098 * e, 0.187), [0.018, 0.019, 0.042], 0, frame)
        g.band(lead, at(i, 0.117 * e, 0.169), -0.015, 0.012, 0.013, 0, 0, 8, broadside(e))
      }
  }
  const rollers: [[number, number, number], [number, number, number], [number, number, number]] = [
    [-0.261, y, 0.15],
    [0.261, y, 0.15],
    [0, 0.152, 0.108],
  ]
  for (const [d, v, r] of rollers) {
    const boss: V = [x, v, z + d]
    g.band(black, boss, -0.101, 0.099, r, 0, 0.007, p.round, f)
    g.band(iron, boss, 0.083, 0.119, r * 0.897, 0, 0.007, p.round, f)
    if (p.fine) g.band(p.cast, boss, 0.111, 0.124, r * 0.798, r * 0.68, 0.004, p.round, f)
    if (p.fine) g.band(lead, boss, 0.113, 0.126, r * 0.643, 0, 0.003, p.round, f)
    g.band(p.crown, boss, 0.116, 0.134, r * 0.497, 0, 0.004, p.round, f)
    g.band(chrome, boss, 0.128, 0.146, r * 0.223, 0, 0.006, p.nut, f)
    if (p.fine)
      for (let j = 0; j < 6; j++) {
        const angle = (j * tau) / 6
        fasten(
          g,
          p,
          coordinate(boss, f, 0.134, r * 0.373 * Math.sin(angle), r * 0.373 * Math.cos(angle)),
          f,
          0.006,
        )
      }
    g.band(iron, boss, -0.218, -0.078, r * 0.38, 0, 0.007, p.nut, f)
  }
  g.beam(lead, [x - s * 0.145, 0.151, z], [x - s * 0.17, 0.47, z + 0.115], 0.053, 0.046, 0.008)
  panel(g, lead, [x + s * 0.153, 0.327, z], f, 0.691, 0.067, 0.031, 0.023, p.detail)
  for (const t of sides) {
    const hub: V = [x + s * 0.142, 0.197, z + t * 0.261]
    g.beam(iron, hub, [x + s * 0.141, 0.317, z + t * 0.136], 0.044, 0.023, 0.004)
    g.beam(
      lead,
      [x - s * 0.151, 0.168, z + t * 0.251],
      [x - s * 0.16, 0.553, z + t * 0.183],
      0.057,
      0.059,
      0.008,
    )
    if (p.fine)
      strut(
        g,
        p,
        [x - s * 0.155, 0.204, z + t * 0.179],
        [x - s * 0.144, 0.506, z + t * 0.018],
        0.029,
        6,
      )
    else
      g.beam(
        iron,
        [x - s * 0.155, 0.204, z + t * 0.179],
        [x - s * 0.144, 0.506, z + t * 0.018],
        0.062,
        0.062,
      )
    fasten(g, p, hub, f, 0.016, lead)
  }
  panel(g, p.flank, [x + s * 0.168, 0.473, z], f, 0.918, 0.131, 0.228, 0.058, p.detail, 0.012)
  panel(g, p.cast, [x + s * 0.178, 0.474, z], f, 0.849, 0.092, 0.033, 0.036, p.detail)
  panel(g, lead, [x + s * 0.184, 0.474, z], f, 0.709, 0.063, 0.016, 0.024, p.detail)
  const vents = p.fine ? 12 : 6
  for (let j = 0; j < vents; j++) {
    panel(
      g,
      j % 4 === 0 ? p.blade : black,
      [x + s * 0.186, 0.474, z + ((j + 0.5 - vents * 0.5) * 0.624) / vents],
      f,
      p.fine ? 0.022 : 0.041,
      0.04,
      0.008,
      0.007,
      p.fine ? 3 : 1,
    )
  }
  for (const d of sides) fasten(g, p, [x + s * 0.178, 0.475, z + d * 0.385], f, 0.012)
}
