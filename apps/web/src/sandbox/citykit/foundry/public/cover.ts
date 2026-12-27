import { formedTube, metal } from '../../../port/metalwork'
import { add, mul, Y, type V } from '../../../vessel/geometry'
import { ash, pewter, pitch, rubber, sides, up, type Site } from './commons.ts'
import { ivory, label, tint, zinc } from './fabric.ts'
import { blue, iron } from './orbit.ts'

const weathered = metal.satin(0x59554d)
const graphite = metal.satin(0x393d3f)
const primer = metal.enamel(0x674737)
const pad = metal.elastic(0x292726)
const calcite = metal.grit(0x90918a)

// The rail remains accessible from the inside of a gallery pitched to match
// the ramp. The outer pressure wall stops short of each landing so snow and
// condensed water can be cleared without closing the walk.
export function gallery(s: Site) {
  const { g, m, fine, w } = s
  const pitchLine = (z: number) => 0.54 - (0.53 * (z + 2.4)) / 7.25
  const p = (x: number, y: number, z: number): V => [x, pitchLine(z) + y, z]
  const rib = (i: number) => -2.219 + i * 1.348
  for (let i = 0; i <= 5; i++) {
    const z = rib(i)
    g.loft(
      blue,
      [
        [0, 0.132, 0.11, 0.041],
        [0.392, 0.125, 0.106, 0.029],
        [2.221, 0.091, 0.085, 0.026],
        [2.554, 0.144, 0.119, 0.031],
      ],
      p(-5.058, 0.002, z),
      up,
    )
    g.beam(iron, p(-5.024, 2.41, z), p(-4.38, 3.087, z), 0.158, 0.178)
    g.beam(m.inlay, p(-4.461, 3.016, z), p(-2.525, 2.501, z), 0.163, 0.184)
    g.beam(pewter, p(-4.938, 1.866, z), p(-4.22, 2.96, z), 0.067, 0.116)
    g.beam(graphite, p(-4.927, 2.193, z), p(-3.117, 2.663, z), 0.096, 0.138)
    if (i % 2 === 1) {
      g.beam(iron, p(-2.892, 0.051, z), p(-2.891, 2.635, z), 0.109, 0.147)
      g.box(m.trim, p(-2.871, 2.46, z), [0.146, 0.203, 0.167], fine ? 0.029 : 0)
      g.pipe(zinc, p(-2.879, 2.468, z - 0.107), p(-2.879, 2.468, z + 0.11), 0.048, fine ? 10 : 6)
    }
    if (fine) {
      g.box(weathered, p(-5.067, 1.909, z), [0.226, 0.296, 0.222], 0.024)
      g.box(iron, p(-4.936, 1.968, z), [0.097, 0.193, 0.129], 0.018)
      for (const t of sides) {
        g.pipe(zinc, p(-5.004, 1.882, z + 0.1 * t), p(-5.004, 1.882, z + 0.124 * t), 0.029, 7)
        g.pipe(pewter, p(-4.455, 3.017, z + 0.071 * t), p(-4.455, 3.017, z + 0.117 * t), 0.038, 6)
      }
      g.box(m.trim, p(-2.562, 2.551, z), [0.127, 0.184, 0.222], 0.016)
    }
    if (!i) continue
    const a = rib(i - 1),
      v = (a + z) * 0.5
    // Two sloping faces and a standing seam over the common ridge beam.
    const cladding = (
      x: number,
      y: number,
      u: number,
      h: number,
      q: number,
      t: number,
      glass = false,
    ) => {
      const a0 = p(x, y, q),
        a1 = p(x, y, t),
        b0 = p(u, h, q),
        b1 = p(u, h, t)
      const lift = (v: V) => add(v, [0, 0.079, 0])
      const mid = lift(a0),
        nxt = lift(a1),
        last = lift(b0),
        end = lift(b1)
      g.face([a0, b0, b1, a1], glass ? m.glass : graphite, [0, -1, 0])
      g.face([mid, last, end, nxt], glass ? m.glass : i % 2 ? calcite : tint(m.panel, -36), Y)
      g.face([mid, a0, a1, nxt], iron, [-1, 0, 0])
      g.face([b0, b1, end, last], iron, [1, 0, 0])
      g.face([mid, a0, b0, last], zinc, [0, 0, -1])
      g.face([a1, nxt, end, b1], zinc, [0, 0, 1])
    }
    cladding(-5.171, 2.417, -4.423, 3.119, a + 0.01, z - 0.01)
    cladding(-4.417, 3.124, -2.486, 2.609, a + 0.012, z - 0.012, i === 2 || i === 4)
    g.beam(iron, p(-4.413, 3.164, a + 0.002), p(-4.413, 3.164, z - 0.002), 0.131, 0.152)
    g.beam(blue, p(-2.512, 2.619, a + 0.007), p(-2.512, 2.619, z - 0.007), 0.238, 0.161)
    g.beam(m.glass, p(-5.072, 1.477, a + 0.023), p(-5.072, 1.477, z - 0.023), 1.271, 0.041)
    g.beam(blue, p(-5.073, 2.258, a + 0.035), p(-5.073, 2.258, z - 0.035), 0.372, 0.098)
    g.beam(m.glow, p(-3.394, 2.712, a + 0.137), p(-3.394, 2.712, z - 0.137), 0.062, 0.162)
    if (i % 2) w.lamp(p(-3.403, 2.657, v), m.glow[0], 0.823, -1.28)
    g.beam(iron, p(-3.397, 2.811, a + 0.086), p(-3.397, 2.811, z - 0.086), 0.146, 0.233)
    if (!fine) continue
    for (let j = 0; j < 5; j++) {
      const h = 1.071 + j * 0.219
      g.beam(pewter, p(-5.072, h, a + 0.019), p(-5.072, h, z - 0.019), 0.022, 0.074)
    }
    for (const t of sides) {
      const d = v + 0.386 * t
      g.beam(weathered, p(-4.421, 3.211, d), p(-2.547, 2.703, d), 0.053, 0.034)
      g.beam(iron, p(-5.111, 2.578, d), p(-4.432, 3.198, d), 0.056, 0.043)
    }
    for (let j = 0; j < 6; j++) {
      const t = a + 0.131 + j * 0.218
      g.box(iron, p(-2.462, 2.591, t), [0.097, 0.109, 0.113])
      g.box(m.trim, p(-2.412, 2.593, t), [0.026, 0.051, 0.087])
    }
  }
  if (fine) {
    for (const h of [2.216, 2.32]) g.pipe(iron, p(-4.937, h, rib(0)), p(-4.937, h, rib(5)), 0.046, 10)
    for (const y of [2.227, 2.326])
      formedTube(
        g,
        y < 2.3 ? primer : rubber,
        [p(-4.98, y, -2.21), p(-4.853, y, -2.41), p(-4.93, y, -2.566), p(-5.068, 1.076, -2.693)],
        0.029,
        0.093,
        8,
      )
    const z = rib(5)
    g.box(iron, p(-3.606, 2.536, z + 0.039), [1.234, 0.258, 0.172], 0.027)
    label(s, 'R3', add(p(-3.606, 2.534, z + 0.039), [0, 0, 0.086]), 0.169, m.signal)
  }
}

// Retrofitted arid-bank sun screen. A utility gantry supports the gutter,
// the shadow slats, the original reader light and the side extraction fan.
export function brise(s: Site) {
  const { g, m, fine } = s
  const left = 1.937,
    right = 5.014
  const strut = (z: number) => [right, 3.439, z] as V
  for (const d of sides) {
    const z = d < 0 ? 0.093 : 3.635
    const u = d < 0 ? 0.024 : 4.197
    g.loft(
      ash,
      [
        [0.008, 0.194, 0.173, 0.047],
        [0.246, 0.174, 0.153, 0.036],
        [0.331, 0.119, 0.114, 0.029],
      ],
      [right, 0, z],
      up,
    )
    g.beam(graphite, [right, 0.281, z], strut(z), 0.154, 0.17)
    g.box(weathered, [right, 0.523, z], [0.216, 0.38, 0.218], fine ? 0.038 : 0)
    g.beam(iron, [left, 0.075, u], [left, 2.596, u], 0.128, 0.127)
    g.box(iron, [left, 0.223, u], [0.223, 0.289, 0.197], fine ? 0.029 : 0)
    g.beam(iron, [left - 0.327, 2.511, u], strut(z), 0.167, 0.158)
    g.beam(primer, [right, 2.591, z], [3.924, 3.128, z + (u - z) * 0.268], 0.093, 0.127)
    g.beam(weathered, [left, 2.082, u], [2.858, 2.868, u + (z - u) * 0.328], 0.073, 0.081)
    if (!fine) continue
    g.beam(zinc, [left - 0.116, 2.609, u], [right - 0.071, 3.519, z], 0.047, 0.089)
    g.pipe(iron, [left, 2.622, u - 0.163], [left, 2.622, u + 0.173], 0.084, 12)
    for (const t of sides)
      g.pipe(zinc, [left, 2.622, u + 0.151 * t], [left, 2.622, u + 0.183 * t], 0.038, 6)
    for (let i = 0; i < 4; i++) g.box(pewter, [right, 0.678 + 0.762 * i, z], [0.214, 0.048, 0.247])
    g.pipe(primer, [right - 0.071, 0.364, z + 0.091], [right - 0.071, 3.422, z + 0.091], 0.036, 9)
  }
  g.beam(graphite, [right, 3.411, -0.324], [right, 3.411, 4.327], 0.201, 0.211)
  g.beam(primer, [left, 2.595, -0.421], [left, 2.595, 4.565], 0.207, 0.228)
  const count = 14
  for (let j = 0; j < count; j++) {
    const z = -0.19 + 0.349 * j
    const lo = 2.576 + 0.017 * Math.cos(j * 22.1),
      hi = 3.511
    const a: V = [1.686, lo, z - 0.028],
      b: V = [5.142, hi, z]
    g.beam(
      j === 2 || j === 11 ? primer : j % 4 === 0 ? iron : tint(weathered, -9 * Math.cos(j * 5.78)),
      a,
      b,
      0.083,
      0.303,
    )
    if (!fine) continue
    g.beam(graphite, add(a, [0, -0.039, 0.133]), add(b, [0, -0.039, 0.133]), 0.091, 0.037)
    g.beam(zinc, add(a, [0, 0.039, -0.138]), add(b, [0, 0.039, -0.138]), 0.034, 0.043)
    for (let k = 0; k < 4; k++) {
      const t = 0.117 + k * 0.263
      const q = add(mul(a, 1 - t), mul(b, t))
      g.pipe(j % 3 ? iron : pewter, add(q, [0, 0.031, 0]), add(q, [0, 0.068, 0]), 0.023, 6)
      if (k === 0 || k === 3) g.box(pad, q, [0.134, 0.113, 0.169], 0.009)
    }
  }
  for (const d of sides) {
    const z = 1.884 + d * 1.171
    g.box(iron, [3.083, 2.86, z], [0.299, 0.118, 1.373], fine ? 0.036 : 0)
    g.box(m.glow, [3.083, 2.792, z], [0.21, 0.047, 1.186])
    if (fine)
      for (let j = 0; j < 6; j++)
        g.box(graphite, [3.083, 2.793, z + (j - 2.5) * 0.188], [0.253, 0.073, 0.021])
  }
  if (fine) {
    for (let j = 0; j < 11; j++) g.box(iron, [1.833, 2.586, -0.246 + j * 0.451], [0.089, 0.231, 0.111])
    g.box(primer, [right, 1.132, 3.632], [0.323, 0.774, 0.346], 0.031)
    g.box(pitch, [right, 1.153, 3.801], [0.288, 0.45, 0.031])
    label(s, 'B2', [right, 1.253, 3.8165], 0.079, ivory)
    for (let j = 0; j < 5; j++) g.box(iron, [right, 1.017 + j * 0.031, 3.818], [0.182, 0.016, 0.012])
    g.pipe(zinc, [right, 1.231, 3.577], [right, 1.336, 3.84], 0.014, 7)
  }
}
