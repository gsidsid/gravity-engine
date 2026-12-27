import { drip } from './drip.ts'
import { incline } from './incline.ts'
import { tandem } from './tandem.ts'
import type { PortTheme } from '../../../berths/reserve'
import type { Works } from '../../../port/kit'
import { formedTube, metal } from '../../../port/metalwork.ts'
import { X, type V } from '../../../vessel/geometry.ts'
import { drive, guide, guard } from './drive.ts'
import { shaft as axis, running as radius } from './traction.ts'
import { black, breaker, bright, plant, rubber, sides, steel, type Plant } from './stock.ts'

const rope = metal.cord(0x474b4b)

// Two independent ropes. Starting with the loaded run, wrap tangentially
// through 180° and continue down the counterweight slot. Use one ring at
// each tangent so there are no caps under the sheave and no miter gaps.
function suspension(p: Plant, x: number) {
  const { g } = p
  const count = 10,
    n = 6
  for (let j = -1; j <= count + 1; j++) {
    const at = (Math.max(0, Math.min(count, j)) * Math.PI) / count
    const h = Math.sin(at),
      z = Math.cos(at)
    const y = j < 0 || j > count ? 0 : axis[1] + radius * h
    const ring: V[] = []
    const base = g.pos.length / 3
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n,
        u = Math.sin(a),
        v = Math.cos(a)
      const normal: V = [u, v * h, v * z]
      const point: V = [
        x + 0.026 * u,
        y === 0 ? 0 : y + 0.026 * normal[1],
        radius * z + 0.026 * normal[2],
      ]
      g.vertex(point, normal, rope)
      ring.push(point)
      if (j >= 0) {
        const r = base + i,
          s = base + ((i + 1) % n)
        g.idx.push(r - n, r, s, r - n, s, s - n)
      }
    }
    // Avoid inserting a cap into the contiguous body rings until the
    // upper sweep and both straight drops have been emitted.
    if (j === count + 1) {
      g.face(ring, rope, [0, -1, 0])
      g.face(
        ring.map(([a, b, c]) => [a, b, -c]),
        rope,
        [0, -1, 0],
      )
    }
  }
}

function wheel(p: Plant) {
  const { g, trim, frame, n } = p
  const k = 20
  g.turn(
    frame,
    axis,
    [
      [-0.344, 0.915],
      [-0.344, 1.121],
      [-0.286, 1.14],
      [-0.242, 1.14],
      [-0.242, 1.075],
      [0.242, 1.075],
      [0.242, 1.14],
      [0.286, 1.14],
      [0.344, 1.121],
      [0.344, 0.915],
      [-0.344, 0.915],
    ],
    k,
  )
  g.band(steel, axis, -0.373, 0.374, 0.355, 0, 0, n * 2)
  g.band(bright, axis, -0.974, 0.931, 0.17, 0, 0, n)
  for (let i = 0; i < 7; i++) {
    const a = (i * Math.PI * 2) / 7 + 0.22
    const c = Math.cos(a),
      s = Math.sin(a)
    const radial: V = [0, c, s],
      tangent: V = [0, -s, c]
    g.loft(
      i === 3 ? p.accent : p.panel,
      [
        [0.294, 0.109, 0.186, 0.028],
        [0.924, 0.061, 0.142, 0.017, 0.152],
      ],
      axis,
      [radial, tangent, X],
    )
  }
  for (const s of sides) {
    const edge = s * 0.343
    g.band(trim, axis, edge - 0.015, edge + 0.015, 1.041, 0.973, 0, k)
    suspension(p, s * 0.143)
  }
}

function bearing(p: Plant, s: number) {
  const { g, frame, tread, panel, trim, n } = p
  const x = s * 0.678
  for (const q of sides) {
    const z = q * 1.078
    g.box(tread, [x, 0.054, z], [0.464, 0.108, 0.48])
    g.beam(frame, [x, 0.181, z], [x, 1.591, q * 0.14], 0.193, 0.246)
  }
  g.box(black, [x, 0.2, 0], [0.33, 0.232, 2.784])
  g.box(panel, [x, 1.642, 0], [0.32, 0.352, 0.663])
  g.band(frame, axis, x - 0.143, x + 0.143, 0.316, 0, 0.028, n * 2)
  g.band(trim, axis, x - 0.172, x + 0.172, 0.237, 0, 0, n)
  g.beam(frame, [x, 1.883, -0.113], [x, 3.041, 0.043], 0.111, 0.142)
}

function motor(p: Plant) {
  const { g, n, panel, trim, frame } = p
  g.box(black, [-1.698, 0.049, 0], [0.272, 0.098, 1.773])
  for (const s of sides) {
    g.beam(frame, [-0.687, 0.194, 0.678 * s], [-1.776, 0.194, 0.678 * s], 0.201, 0.185)
    g.beam(panel, [-1.473, 0.241, 0.67 * s], [-1.473, 1.648, 0.167 * s], 0.134, 0.207)
  }
  g.band(frame, axis, -1.787, -0.888, 0.428, 0, 0, n * 2)
  g.band(trim, axis, -1.025, -0.93, 0.469, 0, 0, n * 2)
  {
    g.band(black, axis, -1.916, -1.679, 0.323, 0, 0.032, n)
    for (let j = 0; j < 4; j++) {
      const u = -1.729 + j * 0.2
      g.band(steel, axis, u, u + 0.049, 0.487, 0.412, 0, n)
    }
  }
  g.box(black, [-1.394, 1.602, 0.477], [0.367, 0.276, 0.166])
  formedTube(
    g,
    rubber,
    [
      [-1.391, 1.598, 0.536],
      [-1.391, 1.598, 0.76],
      [-1.241, 1.121, 0.76],
      [-1.241, 0.194, 0.677],
    ],
    0.041,
    0.131,
    6,
  )
}

function brake(p: Plant) {
  const { g, n, frame, accent, panel, trim } = p
  g.box(p.tread, [1.573, 0.056, 0], [0.542, 0.112, 1.775])
  g.box(frame, [1.334, 0.183, 0.047], [1.097, 0.184, 1.561])
  g.box(black, [1.481, 0.714, 0], [0.613, 0.982, 0.694])
  g.box(panel, [1.525, 1.013, 0.473], [0.654, 0.954, 0.386])
  g.box(frame, [1.523, 1.036, 0.653], [0.57, 0.734, 0.077])
  breaker(p, 1.528, 1.137, 0.692)
  g.box(p.signal, [1.526, 0.874, 0.695], [0.263, 0.033, 0.02])
  // Enclosed brake disc and keeper. The moving sheave has 135 mm
  // clearance to the nearest side of the A-frame.
  g.band(steel, axis, 0.888, 1.237, 0.433, 0, 0, n * 2)
  g.band(frame, axis, 1.201, 1.739, 0.226, 0, 0, n)
  g.band(trim, axis, 1.706, 1.917, 0.154, 0, 0.019, n)
  g.box(frame, [1.06, 0.945, -0.548], [0.309, 1.423, 0.27])
  g.box(accent, [1.062, 1.654, -0.396], [0.462, 0.431, 0.264])
  g.beam(frame, [1.515, 1.075, -0.163], [1.52, 1.698, -0.068], 0.297, 0.342)
}

export function haul(w: Works, theme: PortTheme, fine: boolean) {
  const p = plant(w, theme, fine)
  if (theme === 'ice') return tandem(p)
  if (theme === 'badlands') return incline(p)
  drip(p)
  if (fine) return drive(p)
  wheel(p)
  for (const sign of sides) bearing(p, sign)
  for (const s of sides) guide(p, s)
  guard(p)
  motor(p)
  brake(p)
}
