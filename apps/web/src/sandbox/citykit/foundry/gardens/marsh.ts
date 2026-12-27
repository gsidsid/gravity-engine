// Shared thermal-circuit fittings. The two ports and the stilling jet
// retain their world positions when the basin around them is replaced.
import { add, mul, type V, type Axes, type Coating, Y, Z } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Bed, shade, out, up, sides, polar } from './botany.ts'
import { skin, socketHead, tau } from '../form.ts'
import { reeds, stone } from './wetland.ts'

export const facingBack: Axes = [[0, 0, -1], [-1, 0, 0], Y]
export const left: Axes = [[-1, 0, 0], Z, Y]
export const right: Axes = [[1, 0, 0], [0, 0, -1], Y]
export const gasket = metal.elastic(0x232426)
export const iron = metal.satin(0x4b4b47)
export const dull = metal.turned(0x89857b)
export const zinc = metal.satin(0x797b72)
export const clay = metal.grit(0x755845)
export const sediment = metal.grit(0x443735)
export const amber = metal.enamel(0x925234)
export const brass = metal.turned(0x9b8163)
export const insulator = metal.ceramic(0x8a8d87)
export const cloth = metal.cord(0x363534)
export const lip = metal.enamel(0x353d3e)
export const pipe = metal.satin(0x575752)

export function inlets(b: Bed, entry: number) {
  const { g, fine } = b,
    n = fine ? 26 : 9
  for (const s of sides) {
    const p: V = [0.498 * s, 0.307, -2.172]
    g.pipe(b.m.frame, p, add(p, [0, 0, entry + 2.172]), 0.104, n)
    g.band(zinc, p, 0.042, 0.122, 0.158, 0.097, 0.011, n, out)
    g.band(gasket, p, 0.019, 0.057, 0.141, 0.094, 0.005, n, out)
    g.band(s < 0 ? amber : iron, p, 0.115, 0.198, 0.124, 0.099, 0.006, n, out)
    if (fine)
      for (let i = 0; i < 6; i++) {
        const a = (tau * i) / 6
        const x = add(p, [0.131 * Math.cos(a), 0.131 * Math.sin(a), 0.019])
        socketHead(g, x, facingBack[0], 0.013, dull)
      }
  }
}

// The falling column narrows as it accelerates. Surface rings emanate
// from one position on the upper receiver for all three districts.
export function jet(b: Bed, y: number) {
  const { g, fine } = b,
    n = fine ? 26 : 9
  const p: V = [0.787, 0, -0.974]
  const fluid: Coating = [b.ice ? 0x708888 : 0x778073, 0.143, 72]
  const m = fine ? 27 : 6
  const rows = Array.from({ length: m + 1 }, (_, j) => {
    const u = j / m
    const h = 0.486 + (y - 0.486) * u,
      r = 0.022 + 0.034 * u * u * u + 0.02 * Math.max(0, 1 - 6 * u)
    return Array.from({ length: n }, (_, i): V => {
      const a = (i * tau) / n
      const ripple = r * (1 + 0.1 * Math.sin(a * 4 + u * 6) + 0.03 * Math.cos(u * 16 - a * 5))
      return add(p, polar(a, ripple, h))
    })
  })
  skin(
    g,
    rows,
    (i, j) =>
      shade(fluid, 0.79 + 0.19 * Math.cos(j * 1.87 + (4 * i) / m) + 0.17 * Math.sin(0.37 * i * j)),
    true,
    true,
  )
  for (const r of fine ? [0.094, 0.168, 0.241] : [0.132]) {
    g.turn(
      fluid,
      p,
      [
        [0.479, r - 0.014],
        [0.521, r],
        [0.49, r + 0.019],
      ],
      n,
      up,
    )
  }
  if (!fine) return
  for (let i = 0; i < 14; i++) {
    const at = add(p, polar(i * 2.399, 0.075 + 0.025 * Math.sin(i * 7.11), 0.491))
    g.pipe(fluid, at, add(at, polar(i * 2.399, 0.018, 0.056 + 0.021 * Math.cos(i))), 0.007, 6, 0.002)
  }
}

export function mirror(b: Bed, p: V, w: number, d: number, splash: [number, number]) {
  const { g, fine, ice } = b,
    n = fine ? 32 : 8,
    m = fine ? 24 : 6
  const fluid: Coating = [ice ? 0x3f5658 : 0x435853, 0.113, 72]
  const rows = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j): V => {
      const x = p[0] + w * (j / n - 0.5),
        z = p[2] - d * (i / m - 0.5)
      const a = Math.hypot(x - splash[0], z - splash[1])
      const y =
        0.011 * Math.sin(28 * a + 0.314 * Math.cos(x * 11 + z)) * Math.exp(-a * 1.91) +
        0.003 * Math.sin(x * 14 - 31 * z)
      return [x, p[1] + y, z]
    }),
  )
  skin(g, rows, (i, j, pt) =>
    shade(
      fluid,
      0.934 +
        13 * (pt[1] - p[1]) +
        0.076 * Math.sin(j * 2.431 - i * 0.57) -
        0.128 * Math.pow(Math.max(Math.abs(j / n - 0.5) * 2, Math.abs(i / m - 0.5) * 2), 6),
    ),
  )
}

// Root mats and armouring stone. Drowned stems are protected from
// scouring by the raised crown and the rock apron at each end.
export function tussock(b: Bed, p: V, h: number, k: number) {
  const { g, fine } = b
  g.turn(
    shade(sediment, 0.877 + 0.16 * Math.cos(k * 1.79)),
    p,
    [
      [-0.112, 0],
      [-0.112, 0.286],
      [-0.026, 0.282],
      [0.017, 0.224],
      [0.044, 0.121],
      [0.044, 0],
    ],
    fine ? 19 : 9,
    up,
  )
  reeds(b, add(p, [0, 0.014, 0]), h, k)
  for (let i = 0; i < (fine ? 7 : 4); i++) {
    const a = 2.3999 * i + 3.324 * k
    stone(
      b,
      add(p, polar(a, 0.209 + 0.045 * Math.sin(i * 2.23), 0.012)),
      0.115 + 0.053 * Math.cos(i * 4.21 + k),
      k * 8 + i,
    )
  }
}

export function boltGrid(b: Bed, p: V, axes: Axes, w: number, h: number, r = 0.013) {
  if (!b.fine) return
  for (const s of sides)
    for (const t of sides) {
      const point = add(add(p, mul(axes[1], s * w * 0.5)), mul(axes[2], t * h * 0.5))
      socketHead(b.g, point, axes[0], r)
    }
}
