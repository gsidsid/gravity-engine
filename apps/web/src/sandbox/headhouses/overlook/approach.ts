import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { formedTube, metal } from '../../port/metalwork'
import { type V, type Coating, Y } from '../../vessel/geometry'
import { skin, limbs, zinc, loom, warm, cool, web, core } from '../section'

const gravel = metal.grit(0x6a6c66),
  tread = metal.grit(0x85857a)
const end = 25.14,
  width = 2.63
const back: V = [0, 0, 1]

// All the way to the edge of the pavement, never on top of it. Diagonals
// triangulate the warped strip. Intermediate rows distribute its changing
// crossfall without cracking the joint at either end.
export function landing(g: Works, theme: PortTheme, sign: number) {
  const t = g.g,
    { dark, accent } = skin[theme]
  const at = (x: number, f: number): V => [
    x * (width + f * 1.12),
    sign * 0.072 * x * (width + f * 1.12) * f,
    end + (27 - end) * f,
  ]
  const bands: [number, Coating][] = [
    [-1, dark],
    [-0.925, accent],
    [-0.884, gravel],
    [-0.742, zinc],
    [-0.716, tread],
    [0.716, zinc],
    [0.742, gravel],
    [0.884, accent],
    [0.925, dark],
    [1, dark],
  ]
  for (let j = 0; j < 3; j++) {
    const v = j / 3,
      w = (j + 1) / 3
    for (let i = 1; i < bands.length; i++) {
      const [a, m] = bands[i - 1],
        b = bands[i][0]
      const p = at(a, v),
        q = at(a, w),
        r = at(b, w),
        s = at(b, v)
      t.face([p, q, r], m, Y)
      t.face([p, r, s], m, Y)
    }
    for (const side of limbs) {
      const a = at(side, v),
        b = at(side, w)
      // Side return penetrates the shoulder and hides any minor difference
      // between the built-up road base and natural ground beneath the ramp.
      t.face([a, b, [b[0], -1.8, b[2]], [a[0], -1.8, a[2]]], dark, [side, 0, 0])
    }
  }
}

export function staircase(g: Works, theme: PortTheme, rise: number, close: boolean) {
  const t = g.g,
    { white, dark, accent } = skin[theme]
  const start = 22.066,
    n = Math.max(5, Math.ceil(rise / 0.18)),
    step = (end - start) / (n - 1)
  const lamp = theme === 'ice' ? warm : cool
  const edge = (y: number, z: number): [V, V] => [
    [-width + 0.2, y, z],
    [width - 0.2, y, z],
  ]
  let a = edge(0, 22)
  function strip(m: Coating, y: number, z: number, n: V) {
    const b = edge(y, z)
    t.face([a[0], a[1], b[1], b[0]], m, n)
    a = b
  }
  // Fold a tread over the lip first. A vertical riser flush at z=22
  // would draw directly on the veranda's vertical fascia.
  strip(zinc, 0, start, Y)
  for (let i = 1; i <= n; i++) {
    const z = start + (i - 1) * step,
      y = (-rise * i) / n
    strip(dark, y, z, back)
    if (i === n) break
    strip(tread, y, z + step - (close ? 0.066 : 0.031), Y)
    if (close) strip(zinc, y, z + step - 0.031, Y)
    strip(accent, y, z + step, Y)
    if (close) {
      const h = Math.min(0.039, (rise / n) * 0.39)
      strip(loom, y - h * 0.63, z + step, back)
      strip(lamp, y - h, z + step, back)
    }
  }
  for (const side of limbs) {
    const x = side * (width - 0.164)
    web(g, dark, side * (width - 0.09), 0.22, [
      [0, start],
      [0.031 - rise, end],
      [-rise - 0.83, end],
      [-rise - 0.83, start],
    ])
    // A massive cheek finishes on each tread. The grab rail follows the
    // exact pitch of the stair and turns down into the bottom newel.
    t.beam(white, [x, 0.124, 22], [x, 0.124 - rise, end], 0.237, 0.228)
    t.beam(lamp, [x - side * 0.124, 0.126, 22], [x - side * 0.124, 0.126 - rise, end], 0.046, 0.038)
    const rail: V[] = [
      [x, -0.013, 21.76],
      [x, 1.118, 21.76],
      [x, 1.118, 22.08],
      [x, 1.118 - rise, end - 0.08],
      [x, 1.118 - rise, end + 0.137],
      [x, -0.043 - rise, end + 0.137],
    ]
    if (close) {
      formedTube(t, zinc, rail, 0.046, 0.093, 12)
      t.pipe(zinc, rail[0], [x, 0.079, 21.76], 0.107, 12)
      t.pipe(zinc, rail[5], [x, 0.076 - rise, end + 0.137], 0.106, 12)
    } else {
      // Project the circular tube to a square mitred section. No caps
      // or overlap at the bends, and both feet end inside their sockets.
      const normal = (i: number) => {
        const dy = rail[i + 1][1] - rail[i][1],
          dz = rail[i + 1][2] - rail[i][2]
        const k = 1 / Math.hypot(dy, dz)
        return [-dz * k, dy * k]
      }
      let prev: V[] = []
      for (const [i, [, y, z]] of rail.entries()) {
        const a = normal(Math.max(i - 1, 0)),
          b = normal(Math.min(i, 4))
        const k = 0.046 / (1 + a[0] * b[0] + a[1] * b[1])
        const dy = k * (a[0] + b[0]),
          dz = k * (a[1] + b[1])
        const ring: V[] = [
          [x - 0.046, y + dy, z + dz],
          [x + 0.046, y + dy, z + dz],
          [x + 0.046, y - dy, z - dz],
          [x - 0.046, y - dy, z - dz],
        ]
        if (i) {
          const n: V[] = [
            [0, a[0], a[1]],
            [1, 0, 0],
            [0, -a[0], -a[1]],
            [-1, 0, 0],
          ]
          for (let j = 0; j < 4; j++) {
            const l = (j + 1) % 4
            t.face([prev[j], prev[l], ring[l], ring[j]], zinc, n[j])
          }
        }
        prev = ring
      }
      t.box(zinc, [x, 0.03, 21.76], [0.19, 0.09, 0.19])
      t.box(zinc, [x, 0.016 - rise, end + 0.137], [0.19, 0.12, 0.19])
    }
    for (const f of [0.31, 0.68]) {
      const z = 22 + (end - 22) * f
      if (close) t.pipe(loom, [x, -rise * f, z], [x, 1.116 - rise * f, z], 0.05, 10)
      else t.beam(loom, [x, -rise * f, z], [x, 1.116 - rise * f, z], 0.093)
    }
    const u = side * 2.96
    core(
      g,
      u,
      21.5,
      close
        ? [
            [0, 0.336, 0.439, 0.108, dark],
            [0.184, 0.336, 0.439, 0.108, white],
            [0.982, 0.277, 0.337, 0.088, dark],
            [1.07, 0.277, 0.337, 0.088, lamp],
            [1.163, 0.254, 0.316, 0.072, accent],
          ]
        : [
            [0, 0.336, 0.439, 0.108, dark],
            [0.982, 0.277, 0.337, 0.088, dark],
            [1.07, 0.277, 0.337, 0.088, lamp],
            [1.163, 0.254, 0.316, 0.072, accent],
          ],
    )
    g.lamp([u, 1.026, 21.85], lamp[0], 1.4, -1)
  }
  // Close off the underside of the landing over steep terrain.
  t.face([...edge(-rise - 0.83, start), ...edge(-rise - 0.83, end).reverse()], loom, [0, -1, 0])
  t.face([...edge(-rise, end), ...edge(-rise - 0.83, end).reverse()], dark, back)
  t.face([...edge(-rise / n, start), ...edge(-rise - 0.83, start).reverse()], dark, [0, 0, -1])
}
