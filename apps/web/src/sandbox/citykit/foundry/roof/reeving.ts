// Double traction runs for the horizontal and inclined installations.
// Each datum pair fixes the pitch radius, the two rope centres and the
// direction of wrap. A parallel-fibre core allows the shorter bend radius.
import { metal } from '../../../port/metalwork.ts'
import { add, type V } from '../../../vessel/geometry.ts'
import { lateral, shade, sides, skin, tau } from '../form.ts'
import { circle, facing, iron } from './field.ts'
import { black, bright, rubber, steel, type Plant } from './stock.ts'
import { roll } from './sheet.ts'

const cover = metal.cord(0x484646)
// Oil transfer changes the colour of the loaded side while preserving
// a single cord material across every indexed triangle.
const lanolin = metal.cord(0x66605a)

export type Wheel = { at: V; r: number }
export function wheel(r: number, y: number, side: number): Wheel {
  return { at: [0, y, side * (1.093 - r)], r }
}
export function tangent(a: Wheel, b: Wheel) {
  const dy = b.at[1] - a.at[1],
    dz = b.at[2] - a.at[2]
  const phi = Math.atan2(dy, dz)
  const beta = Math.acos((a.r - b.r) / Math.hypot(dy, dz))
  return (phi - beta + tau) % tau
}

type Run = { y: number; z: number; t: number; distance: number }
function path(a: Wheel, b: Wheel, fine: boolean) {
  const q = tangent(a, b)
  const A = a.at[1],
    B = b.at[1]
  const reach = (c: Wheel, t: number, distance: number) => ({
    y: c.at[1] + Math.sin(t) * c.r,
    z: c.at[2] + Math.cos(t) * c.r,
    t,
    distance,
  })
  const fore = reach(a, q, 0),
    aft = reach(b, q, 0)
  const span = Math.hypot(fore.y - aft.y, fore.z - aft.z)
  const rows: Run[] = []
  const step = (d: number) => (fine ? Math.ceil(d / 0.048) : 1)
  const n = step(A)
  for (let i = 0; i < n; i++) rows.push({ y: (A * i) / n, z: 1.093, t: 0, distance: (A * i) / n })
  const curveA = Math.ceil(q * (fine ? 21 : 6))
  for (let i = 0; i < curveA; i++) {
    const theta = (q * i) / curveA
    rows.push(reach(a, theta, A + a.r * theta))
  }
  const mid = step(span)
  const d = A + q * a.r
  for (let i = 0; i < mid; i++) {
    const t = i / mid
    rows.push({
      y: fore.y + (aft.y - fore.y) * t,
      z: fore.z + (aft.z - fore.z) * t,
      t: q,
      distance: d + span * t,
    })
  }
  const curveB = Math.ceil((Math.PI - q) * (fine ? 21 : 6))
  for (let i = 0; i < curveB; i++) {
    const theta = ((Math.PI - q) * i) / curveB
    rows.push(reach(b, q + theta, d + span + theta * b.r))
  }
  const run = step(B)
  for (let i = 0; i <= run; i++)
    rows.push({
      y: B * (1 - i / run),
      z: -1.093,
      t: Math.PI,
      distance: d + span + b.r * (Math.PI - q) + (B * i) / run,
    })
  return rows
}

/** Axially continuous sheath with contrasting wear at the rolling face.
 * Front and rear caps are centred on the four shaft sockets. */
export function reeve(p: Plant, a: Wheel, b: Wheel) {
  const { g, fine } = p
  const N = fine ? 24 : 8
  const runs = path(a, b, fine)
  for (const s of sides) {
    const x = s * 0.143
    const rows = runs.map(({ y, z, t, distance }) =>
      Array.from({ length: N }, (_, j): V => {
        const phi = (j * tau) / N
        const radius = fine
          ? 0.026 - 0.0029 * (0.5 + 0.5 * Math.cos(6 * phi - distance * 92.48)) ** 2
          : 0.026
        return [
          x + radius * Math.sin(phi),
          y === 0 ? 0 : y + radius * Math.cos(phi) * Math.sin(t),
          z + radius * Math.cos(phi) * Math.cos(t),
        ]
      }),
    )
    skin(
      g,
      rows,
      (i, j) =>
        shade(
          j * 3 > N && j * 3 < 2 * N ? lanolin : cover,
          0.892 + 0.161 * Math.sin(i * 2.456 + j * 0.9276),
        ),
      true,
    )
    for (const side of sides) {
      const end = side === 1 ? rows[0] : rows[rows.length - 1]
      for (let j = 0; j < N; j++)
        g.face([[x, 0, side * 1.093], end[j], end[(j + 1) % N]], black, [0, -1, 0])
    }
  }
}

// Twin landing grooves share one casting. The root of each groove is
// 23.7 mm below its pitch circle, with relief cuts between the two ropes.
export function grooves(p: Plant, c: Wheel) {
  const { g, fine } = p
  const { r, at } = c
  const m = fine ? 64 : 20
  const inner = r * 0.773
  if (fine) {
    roll(
      p,
      iron,
      at,
      lateral,
      [
        [-0.228, inner, 0.54],
        [-0.243, inner + 0.008, 0.69],
        [-0.245, r + 0.021],
        [-0.236, r + 0.037, 1.12],
        [-0.224, r + 0.04],
        [-0.196, r + 0.033],
        [-0.181, r + 0.014, 0.86],
        [-0.173, r - 0.005, 0.72],
        [-0.161, r - 0.02, 0.81],
        [-0.143, r - 0.0237, 1.18],
        [-0.126, r - 0.018, 1.17],
        [-0.109, r + 0.003, 0.86],
        [-0.084, r + 0.013, 0.85],
        [-0.075, r + 0.023],
        [-0.032, r + 0.027, 1.06],
        [-0.017, r - 0.019, 0.79],
        [0.016, r - 0.02, 0.81],
        [0.033, r + 0.027],
        [0.077, r + 0.021],
        [0.084, r + 0.014],
        [0.109, r + 0.003, 0.84],
        [0.126, r - 0.018, 0.89],
        [0.143, r - 0.0237, 1.14],
        [0.161, r - 0.02, 1.09],
        [0.173, r - 0.005],
        [0.181, r + 0.014, 0.89],
        [0.196, r + 0.033],
        [0.224, r + 0.04],
        [0.236, r + 0.037, 0.91],
        [0.245, r + 0.021],
        [0.244, inner + 0.009],
        [0.227, inner, 0.71],
        [0, inner, 0.62],
        [-0.228, inner, 0.54],
      ],
      m,
    )
  } else {
    g.turn(
      iron,
      at,
      [
        [-0.24, inner],
        [-0.24, r + 0.039],
        [-0.189, r + 0.039],
        [-0.158, r - 0.021],
        [-0.124, r - 0.021],
        [-0.077, r + 0.017],
        [0.077, r + 0.017],
        [0.124, r - 0.021],
        [0.158, r - 0.021],
        [0.189, r + 0.039],
        [0.24, r + 0.039],
        [0.24, inner],
        [-0.24, inner],
      ],
      m,
    )
  }
  const hub = Math.min(0.214, r * 0.386)
  g.band(black, at, -0.293, 0.294, hub, 0, 0.016, fine ? 37 : 12)
  g.band(bright, at, -0.377, 0.381, 0.613 * hub, 0, 0.008, fine ? 28 : 8)
  for (const s of sides) {
    const face = facing(s)
    g.band(steel, at, 0.279, 0.316, hub * 0.94, hub * 0.54, 0.007, fine ? 28 : 8, face)
    if (!fine) continue
    g.band(rubber, at, 0.319, 0.357, hub * 0.704, 0.549 * hub, 0.006, 24, face)
    g.band(steel, at, 0.237, 0.254, r + 0.003, r * 0.974, 0.003, 46, face)
    g.band(p.frame, at, 0.232, 0.26, r * 0.912, r * 0.807, 0.006, 46, face)
    circle(p, at, face, 0.26, r * 0.865, r > 0.4 ? 12 : 6, 0.021 * r)
  }
}

export function spindle(p: Plant, c: Wheel, length: number, r: number) {
  const { g, n, fine } = p
  const { at } = c
  g.band(iron, at, -length, length, r, 0, 0.008, n)
  for (const s of sides) {
    const face = facing(s)
    const p0 = add(at, [0.443 * s, 0, 0])
    g.band(black, p0, -0.081, 0.147, r * 1.9, 0, 0.012, n, face)
    g.band(p.trim, p0, 0.126, 0.178, r * 1.53, r * 0.873, 0.011, n, face)
    if (fine) {
      g.band(steel, p0, -0.045, 0.066, r * 2.015, r * 1.804, 0.01, n, face)
      circle(p, p0, face, 0.178, r * 1.264, 6, 0.108 * r)
    }
  }
}
