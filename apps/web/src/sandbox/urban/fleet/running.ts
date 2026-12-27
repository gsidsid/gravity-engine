import { type V, type Axes, Y } from '../../vessel/geometry'
import { type Car, down, sides, iron, tyre, seal, alloy, steel } from './schedule'
import { surface } from '../terminal/profiles'
import { serviceDoors } from './bodyworkBays'

// The steering pivot and contact patch both use the motion schedule.
// Only the tyre, rim and drive drum spin. Backplates belong to the axle.
function wheel(b: Car, s: number, z: number) {
  const { t, g, track, r, halfTyre: d, fine } = b
  const x = s * track
  const at: V = [x, r, z],
    axis: Axes = [[s, 0, 0], Y, [0, 0, s]]
  const n = fine ? 36 : b.mid ? 16 : 12
  t.pipe(
    iron,
    [x - s * (d + 0.53 * r + 0.04), r, z],
    [x - s * (d - 0.026), r, z],
    r * 0.372,
    fine ? 16 : 8,
  )
  if (!b.mid) {
    // Keep a true tread, metal wheel face and authored steering centre
    // on flyovers. The former side decals sat inside the rocker panel.
    g.articulated(
      -32 - z,
      () => {
        t.turn(tyre, at, [[-d, 0], [-d, r], [0.74 * d, r], [d, r * 0.61]], n, axis)
        t.turn(steel, at, [[d, r * 0.61], [d, 0]], n, axis)
      },
      r * 0.25,
    )
    return
  }
  g.articulated(
    -32 - z,
    () => {
      if (!fine) {
        t.turn(
          tyre,
          at,
          [
            [-d, 0],
            [-d, 0.88 * r],
            [-0.68 * d, r],
            [0.69 * d, r],
            [d, 0.82 * r],
            [d, 0.59 * r],
          ],
          n,
          axis,
        )
        t.turn(
          steel,
          at,
          [
            [d, 0.59 * r],
            [d * 0.71, 0.48 * r],
            [d * 0.71, 0.25 * r],
            [d, 0.19 * r],
          ],
          n,
          axis,
        )
        t.turn(
          b.accent,
          at,
          [[d, 0.19 * r], [d, 0]],
          n,
          axis,
        )
        return
      }
      t.turn(
        tyre,
        at,
        [
          [-d, 0],
          [-d, 0.8 * r],
          [-0.91 * d, r * 0.922],
          [-d * 0.74, r * 0.976],
          [-0.62 * d, r],
          [0.57 * d, r],
          [0.74 * d, r * 0.975],
          [0.91 * d, r * 0.923],
          [d, r * 0.84],
          [d, 0.64 * r],
          [0.81 * d, 0.59 * r],
        ],
        n,
        axis,
      )
      t.turn(
        steel,
        at,
        [
          [0.81 * d, r * 0.59],
          [d * 0.99, r * 0.628],
          [d * 1.06, r * 0.621],
          [d * 1.06, r * 0.555],
          [d * 0.67, r * 0.492],
        ],
        n,
        axis,
      )
      t.turn(
        seal,
        at,
        [
          [0.67 * d, r * 0.492],
          [d * 0.67, 0],
        ],
        n,
        axis,
      )
      t.turn(
        alloy,
        at,
        [
          [0.66 * d, r * 0.271],
          [d * 1.03, r * 0.26],
          [d * 1.07, r * 0.191],
        ],
        12,
        axis,
      )
      t.turn(
        b.accent,
        at,
        [
          [d * 1.07, r * 0.191],
          [d * 1.08, r * 0.158],
          [d * 1.08, 0],
        ],
        12,
        axis,
      )
      t.turn(
        seal,
        at,
        [
          [d * 0.987, r * 0.773],
          [d * 1.021, r * 0.784],
          [d * 1.021, r * 0.796],
          [d * 0.98, r * 0.81],
        ],
        n,
        axis,
      )
      const spokes = [7, 5, 8, 6][b.id]
      for (let j = 0; j < spokes; j++) {
        const a = (j * 2 * Math.PI) / spokes
        const pt = (q: number, u: number, h: number): V => [
          x + s * q * d,
          r + r * u * Math.cos(a + h),
          z + r * u * Math.sin(a + h),
        ]
        t.beam(steel, pt(0.87, 0.214, 0), pt(0.812, 0.559, 0.19), 0.042, 0.046)
        t.pipe(alloy, pt(0.79, 0.322, 0.105), pt(1.102, 0.322, 0.105), 0.013, 6)
      }
      // Chevron cuts around the shoulders leave the running band circular.
      for (let j = 0; j < n; j++) {
        const a = ((j + 0.19) * 2 * Math.PI) / n
        const at = (q: number, u: number, h: number): V => [
          x + s * q * d,
          r + r * u * Math.cos(a + h),
          z + r * u * Math.sin(a + h),
        ]
        // Each tread return bites into the sidewall at both ends.
        // The raised centre stays inside the rolling radius.
        const m = at(0.79, 0.97, 0.051)
        const l = at(0.79, 0.97, 0.095)
        t.face([at(0.61, 0.988, 0), m, l, at(0.61, 0.988, 0.044)], seal, [s, 0, 0])
        t.face([m, at(0.905, 0.912, 0.096), at(0.905, 0.912, 0.14), l], seal, [s, 0, 0])
      }
    },
    r * 0.25,
  )
}

// The flange and the opening are taken from a single wheel arch. A small
// lower vertical run gives the steered tyre room below the spring line.
function opening(b: Car, s: number) {
  const { axles, fine, r, sill, belt, half, nose, t, ink, track, halfTyre } = b
  const end = nose - 0.036
  const wall = track - 0.53 * r - halfTyre
  const depth = (z: number) =>
    half - 0.017 - 0.098 * Math.max(0, (Math.abs(z) - end + 0.32) / 0.32) ** 2
  const arch = r + [0.045, 0.053, 0.069, 0.061][b.id]
  const n = fine ? 20 : b.mid ? 8 : 4
  const rows: [number, number][] = [[-end, sill]]
  const returnSteps = fine ? 6 : b.mid ? 2 : 1
  for (let j = 1; j <= returnSteps; j++) rows.push([-end + (0.32 * j) / returnSteps, sill])
  for (const z of axles) {
    rows.push([z - arch, sill])
    for (let i = 0; i <= n; i++) {
      const a = (i * Math.PI) / n
      rows.push([z - arch * Math.cos(a), r + arch * Math.sin(a)])
    }
    rows.push([z + arch, sill])
  }
  for (let j = returnSteps; j >= 0; j--) rows.push([end - (0.32 * j) / returnSteps, sill])
  const at = (z: number, h: number, x: number): V => [s * x, h, z]
  const side: V = [s, 0, 0]
  for (let i = 1; i < rows.length; i++) {
    const [z, y] = rows[i - 1],
      [w, k] = rows[i]
    const a = at(z, y, depth(z)),
      c = at(w, k, depth(w))
    const u = at(z, belt - 0.036, depth(z)),
      v = at(w, belt - 0.036, depth(w))
    const a1 = at(z, belt, depth(z) - 0.047),
      c1 = at(w, belt, depth(w) - 0.047)
    if (w > z + 0.00001) {
      t.face([a, c, v, u], ink, side)
      t.face([u, v, c1, a1], b.livery, side)
      t.face([a1, c1, at(w, belt, 0), at(z, belt, 0)], ink, Y)
    }
    if (Math.abs(w - z) < 0.00001 || k !== sill || y !== sill) {
      const into: V = [0, z - w, k - y]
      // The rolled steel lip owns the outer 14 mm of the return. Start
      // the rubber liner at that joint to avoid two coincident surfaces.
      const seat = fine ? 0.014 : 0
      surface(
        b.g,
        seal,
        at(z, y, depth(z) - seat),
        at(w, k, depth(w) - seat),
        at(w, k, wall),
        at(z, y, wall),
        into,
      )
      if (fine) {
        // The rolled lip is outboard of the tyre well.
        const z0 = axles.find((q) => Math.abs(z - q) < arch + 0.001)!
        const lip = (z: number, y: number, x: number, h: number): V => {
          const d = Math.max(r, y) - r
          return at(z + ((z - z0) * h) / arch, y + (d * h) / arch, depth(z) + x)
        }
        const section = (z: number, y: number): V[] => [
          lip(z, y, -0.014, 0),
          lip(z, y, 0.014, 0),
          lip(z, y, 0.014, 0.038),
          lip(z, y, -0.012, 0.043),
        ]
        const p = section(z, y),
          q = section(w, k)
        const hints = [into, side, [0, w - z, y - k] as V]
        for (let j = 0; j < 3; j++)
          surface(b.g, j === 1 ? iron : steel, p[j], q[j], q[j + 1], p[j + 1], hints[j])
      }
    } else {
      t.face([a, c, at(w, k, wall), at(z, y, wall)], iron, down)
    }
  }
}

export function chassis(b: Car) {
  const { t, r, track, nose, sill, belt, axles, half, halfTyre, ink, fine } = b
  const end = nose - 0.036
  const w = track - 0.53 * r - halfTyre
  t.box(iron, [0, (sill + belt - 0.06) * 0.5, 0], [2 * w, belt - sill - 0.06, 2 * end - 0.04])
  for (const s of sides) {
    opening(b, s)
    const z = s * end,
      a = half - 0.115
    t.face(
      [
        [-a, sill, z],
        [a, sill, z],
        [a, belt - 0.036, z],
        [a - 0.047, belt, z],
        [-a + 0.047, belt, z],
        [-a, belt - 0.036, z],
      ],
      ink,
      [0, 0, s],
    )
    for (const q of axles) wheel(b, s, q)
    if (fine) {
      const mid = (axles.at(-1)! + axles.at(-2)!) / 2
      const h = (axles.at(-1)! - axles.at(-2)!) / 2 - r - 0.126
      t.box(b.accent, [s * (half - 0.06), sill + 0.029, mid], [0.112, 0.116, h * 2], 0.022)
      t.box(alloy, [s * (half - 0.009), sill + 0.053, mid], [0.017, 0.022, h * 1.82], 0.005)
    }
  }
  serviceDoors(b)
}
