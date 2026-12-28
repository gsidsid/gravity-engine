import { metal, press, captive, gland, formedTube, milled } from '../../port/metalwork'
import { label, legend } from '../../port/legends'
import { letters } from '../../frontage/sign'
import type { Works } from '../../port/kit'
import type { Coating, V } from '../../vessel/geometry'
import { type Section, rubber, edge, web } from './sections'

// Paired asynchronous lift wells for steep terraces. Two balconies leave
// the building on opposite faces at different elevations. The sill is the
// fixed datum, with a heated return under the lower machine platform.
export const halfDepth = 2.92
export const foot = -0.84,
  cap = 3.88,
  stage = 8.9
const sides = [-1, 1]
const brass = metal.satin(0xb79870),
  steel = metal.turned(0x9fa6a8),
  floor = metal.grit(0x656966)
const outer: V = [0, 0, 1],
  ceiling: V = [0, 1, 0],
  below: V = [0, -1, 0]
type Level = [u: number, v: number, y: number, cut: number, paint?: Coating]

function ring([x, z, y, b]: Level): V[] {
  return [
    [-x + b, y, -z],
    [x - b, y, -z],
    [x, y, -z + b],
    [x, y, z - b],
    [x - b, y, z],
    [-x + b, y, z],
    [-x, y, z - b],
    [-x, y, -z + b],
  ]
}
function skirts(g: Works, rows: Level[]) {
  let a = ring(rows[0])
  for (let j = 1; j < rows.length; j++) {
    const b = ring(rows[j])
    for (let i = 0; i < 8; i++) {
      const k = (i + 1) % 8
      g.g.face([a[i], a[k], b[k], b[i]], rows[j][4] ?? web, [a[i][0] + a[k][0], 0, a[i][2] + a[k][2]])
    }
    a = b
  }
}

// A frame carries two counterweight rails and an inspection catwalk.
// The hoist dimensions do not scale with the inter-storey spacing.
export function hoist(g: Works, s: Section, lod: number) {
  const { frame, skin, pane, trim, glow, theme } = s,
    t = g.g
  if (!lod) {
    t.box(pane, [0, stage * 0.5, 0], [8.4, stage, 4.92])
    for (const side of sides)
      for (const z of sides) {
        const x = side * 4.2
        t.face(
          [
            [x, 0, 2.46 * z],
            [x, stage, 2.46 * z],
            [side * 3.25, stage, 2.86 * z],
            [side * 3.25, 0, 2.86 * z],
          ],
          skin,
          [side, 0, z],
        )
      }
    return
  }
  skirts(g, [
    [4.11, 2.41, 0, 0.4],
    [4.11, 2.41, stage, 0.4, pane],
  ])
  for (const side of sides) {
    const z = side * 2.61
    t.box(frame, [0, stage * 0.5, z], [0.48, stage, 0.46])
    t.box(trim, [0, stage * 0.5, side * 2.855], [0.29, stage - 0.08, 0.052])
    t.box(skin, [0, stage * 0.5, side * 2.49], [8.84, 0.392, 0.264])
    for (const hand of sides) {
      const x = hand * 3.98
      t.box(frame, [x, stage * 0.5, side * 2.304], [0.824, stage, 0.843], 0.096)
      t.box(skin, [x, stage * 0.5, side * 2.699], [0.503, stage - 0.064, 0.208])
      t.box(glow, [x - hand * 0.42, stage * 0.5, side * 2.66], [0.085, 0.64, 0.09])
      if (theme === 'ice') t.box(trim, [x, stage * 0.72, side * 2.815], [0.42, 0.71, 0.052])
      if (lod === 2) {
        const pulley: V = [hand * 3.18, 0, side * 2.644]
        t.pipe(steel, pulley, [pulley[0], stage, pulley[2]], 0.107, 12)
        for (const y of [1.16, stage - 1.16]) {
          t.box(frame, [hand * 3.42, y, side * 2.594], [0.6, 0.12, 0.225], 0.018)
          gland(t, [pulley[0], y, pulley[2]], ceiling, 0.11, 10)
        }
        const h = hand * 1.82
        t.box(web, [h, stage * 0.5 - 0.364, side * 2.495], [2.21, 0.256, 0.209], 0.02)
        for (let j = 0; j < 6; j++)
          t.box(edge, [h + (j - 2.5) * 0.338, stage * 0.5 - 0.365, side * 2.603], [0.043, 0.205, 0.031])
        t.box(glow, [h, stage * 0.5 + 0.224, side * 2.523], [1.84, 0.054, 0.064])
        for (const wire of [0.56, 0.714, 1.1])
          t.pipe(
            wire > 0.7 ? rubber : brass,
            [hand * wire, 0, side * 2.48],
            [hand * wire, stage, side * 2.48],
            0.046,
            8,
          )
      }
    }
    // Open bracing returns behind the corner post flanges at both ends.
    const x = side * 4.274
    for (const end of sides) {
      const a: V = [x, stage * 0.5 + end * 0.102, -side * 1.707]
      const b: V = [x, stage * 0.5 + end * (stage * 0.5 - 0.124), side * 2.07]
      t.beam(theme === 'badlands' ? trim : frame, a, b, 0.201, 0.286, lod === 2 ? 0.039 : 0)
    }
    t.box(trim, [side * 4.214, stage * 0.5, 0], [0.414, 0.24, 4.21])
    if (lod === 2) {
      t.box(web, [side * 4.358, stage * 0.5 + 0.264, 0], [0.281, 0.166, 3.79])
      for (let i = -4; i <= 4; i++)
        t.box(edge, [side * 4.258, stage * 0.5 + 0.247, i * 0.37], [0.294, 0.364, 0.058])
    }
  }
}

function doors(g: Works, s: Section, top: boolean, fine: boolean) {
  const { skin, frame, pane, trim, glow } = s,
    t = g.g
  // The open recess is 64 cm deep. Three piers carry the lintel and
  // hidden top track. Separate leaves end behind the seals at each side.
  const left = 1.72
  t.box(web, [0, 1.433, 1.94], [7.02, 2.872, 0.118])
  t.box(frame, [0, 1.41, 2.363], [0.759, 2.82, 0.97], 0.035)
  for (const hand of sides) {
    const mid = hand * left
    t.box(skin, [hand * 3.715, 1.41, 2.33], [1.52, 2.82, 0.8], 0.072)
    for (const q of sides) {
      const x = mid + q * 0.61
      t.box(frame, [x, 1.389, 2.048], [1.203, 2.74, 0.087], 0.023)
      t.box(pane, [x, 1.688, 2.093], [0.939, 1.57, 0.062], 0.036)
      t.box(trim, [x, 0.792, 2.104], [1.166, 0.094, 0.029])
      if (!fine) continue
      press(
        t,
        edge,
        [x, 1.688, 2.087],
        [
          [0, 1.054, 1.736, 0.123],
          [0.056, 1.025, 1.715, 0.108],
          [0.056, 0.884, 1.546, 0.083, rubber],
          [0.028, 0.861, 1.529, 0.078],
        ],
        4,
      )
      t.box(steel, [x, 0.141, 2.095], [1.174, 0.145, 0.033], 0.009)
      t.box(rubber, [x - q * 0.595, 1.391, 2.077], [0.026, 2.742, 0.042])
      t.box(glow, [x, 1.354, 2.128], [0.86, 0.018, 0.009])
      const post = mid + q * 1.258
      t.box(edge, [post, 1.393, 2.351], [0.059, 2.75, 0.55])
      t.box(glow, [post + q * 0.011, 1.335, 2.638], [0.04, 0.47, 0.018])
    }
    t.box(web, [mid, 2.716, 2.345], [2.55, 0.158, 0.713])
    t.box(glow, [mid, 2.621, 2.559], [2.037, 0.045, 0.124])
    if (fine) {
      for (const d of [-0.28, -0.12, 0.025, 0.17]) {
        const z = 2.397 + d
        t.box(d < 0 ? edge : rubber, [mid, 0.005, z], [2.412, 0.01, 0.06])
      }
      for (const bolt of [-0.97, 0.97]) captive(t, [mid + bolt, 2.715, 2.704], 0.054, false)
      const x = hand * 3.323
      formedTube(
        t,
        steel,
        [
          [x, 0.84, 2.712],
          [x, 0.84, 2.859],
          [x, 1.323, 2.859],
          [x, 1.323, 2.712],
        ],
        0.028,
        0.067,
        12,
      )
      for (const y of [0.84, 1.323]) t.pipe(frame, [x, y, 2.683], [x, y, 2.746], 0.062, 10)
      const q = hand > 0 ? 'B' : 'A'
      letters(g, q, [x, 1.887, 2.736], [1, 0, 0], below, 0.284, 0xe1d9c3, false, s.theme)
    }
  }
  t.box(frame, [0, 3.35, 2.464], [8.74, 1.1, 0.656], 0.071)
  t.box(web, [0, 2.908, 2.807], [2.44, 0.281, 0.072])
  if (!fine) return
  letters(g, 'LIFT', [0, 2.914, 2.846], [1, 0, 0], below, 0.184, glow[0], true, s.theme)
  for (const side of sides) {
    const x = side * 0.738,
      arrow = top ? -1 : 1
    for (const hand of sides)
      t.face(
        [
          [x, 2.914 + arrow * 0.088, 2.846],
          [x + hand * 0.121, 2.914 - arrow * 0.032, 2.846],
          [x + hand * 0.121, 2.914 - arrow * 0.088, 2.846],
          [x, 2.914 + arrow * 0.032, 2.846],
        ],
        glow,
        outer,
      )
  }
  legend(t, label.warning, [0, 2.021, 2.852], 0.58, 0.145)
  milled(t, rubber, [0, 1.14, 2.849], 0.292, 0.646, 0.062, 0.053, 0.012, 5)
  for (const h of [1.011, 1.192]) {
    t.pipe(edge, [0, h, 2.868], [0, h, 2.898], 0.071, 24)
    t.pipe(h === 1.011 ? glow : pane, [0, h, 2.897], [0, h, 2.905], 0.055, 24)
  }
}

function plantRoom(g: Works, s: Section, fine: boolean) {
  const { theme, frame, skin, trim, glow } = s,
    t = g.g
  const envelope: Level[] = [
    [4.42, 2.775, 3.88, 0.42],
    [4.53, 2.877, 4.052, 0.465, frame],
    [4.53, 2.877, 4.216, 0.465, trim],
    [4.027, 2.361, 4.378, 0.414, frame],
    [3.807, 2.258, 5.512, 0.612, skin],
    [3.438, 1.88, 5.776, 0.484, frame],
  ]
  skirts(g, envelope)
  t.face(ring(envelope.at(-1)!), web, ceiling)
  for (const j of sides) {
    const x = j * 1.747
    t.box(frame, [x, 4.88, 2.365], [2.652, 0.757, 0.421], 0.098)
    t.box(rubber, [x, 4.88, 2.57], [2.361, 0.525, 0.108])
    for (let h = 0; h < (fine ? 6 : 2); h++)
      t.box(
        theme === 'badlands' ? trim : edge,
        [x, fine ? 4.657 + 0.087 * h : 4.804 + 0.159 * h, 2.628],
        [2.302, fine ? 0.026 : 0.065, 0.095],
      )
    t.box(frame, [x, 5.858, 0], [2.84, 0.237, 2.54], 0.077)
    t.box(theme === 'ice' ? skin : trim, [x, 6.006, 0], [2.538, 0.091, 2.316], 0.035)
    t.box(glow, [x + j * 1.261, 5.971, 1.036], [0.081, 0.14, 0.123])
    if (!fine) continue
    formedTube(
      t,
      metal.cord(),
      [
        [x, 4.951, -2.17],
        [x, 4.951, -2.63],
        [x * 0.49, 4.951, -2.63],
        [x * 0.49, 5.625, -2.63],
        [x * 0.49, 5.625, -1.805],
      ],
      0.08,
      0.221,
      12,
    )
    for (const z of [-0.8, 0.8])
      for (const k of sides) t.box(edge, [x + k * 0.9, 6.071, z], [0.252, 0.042, 0.113], 0.009)
  }
}

/** Both terminals are drawn looking outward, so local +Z always faces
 * the incoming gallery. The pit, roof and open shaft meet on exact bands. */
export function landing(g: Works, s: Section, top: boolean, lod: number) {
  const { frame, skin, trim, pane, glow } = s,
    t = g.g
  const bottom = top ? foot : -2.575
  if (!lod) {
    const high = top ? 5.86 : cap
    t.box(skin, [0, (high + bottom) * 0.5, 0], [9.04, high - bottom, 5.782])
    t.face(
      [
        [-4.45, 0.27, 2.91],
        [4.45, 0.27, 2.91],
        [4.45, 2.88, 2.91],
        [-4.45, 2.88, 2.91],
      ],
      pane,
      outer,
    )
    return
  }
  const fine = lod === 2
  const base: Level[] = [[top ? 4.135 : 3.275, top ? 2.425 : 1.946, bottom, 0.434]]
  if (!top)
    base.push(
      [3.795, 2.252, -2.194, 0.479, frame],
      [4.006, 2.336, -1.263, 0.456, skin],
      [4.006, 2.336, -1.11, 0.456, trim],
    )
  base.push(
    [4.468, 2.843, -0.417, 0.488, web],
    [4.468, 2.843, -0.22, 0.488, trim],
    [4.488, halfDepth, 0, 0.472, frame],
  )
  skirts(g, base)
  if (!top) t.face(ring(base[0]), web, below)
  t.face(ring(base.at(-1)!), floor, ceiling)
  // Service facade folds around both sides and stops at the two returns.
  const lower = ring([4.413, 2.716, 0, 0.343]),
    upper = ring([4.413, 2.716, cap, 0.343])
  for (let i = 0; i < 8; i++) {
    if (i === 4) continue
    const k = (i + 1) % 8
    t.face([lower[i], lower[k], upper[k], upper[i]], skin, [
      lower[i][0] + lower[k][0],
      0,
      lower[i][2] + lower[k][2],
    ])
  }
  t.box(web, [0, 1.933, -2.743], [6.03, 3.243, 0.122])
  for (const k of sides) {
    t.box(frame, [k * 4.41, 1.94, -0.7], [0.16, 3.764, 2.645])
    t.box(trim, [k * 4.503, 1.863, -1.63], [0.051, 2.427, 0.341])
    t.box(pane, [k * 4.499, 2.644, -0.298], [0.021, 0.788, 1.722])
    t.box(glow, [k * 4.52, 2.086, -0.304], [0.038, 0.037, 1.496])
    t.box(trim, [k * 2.312, 1.94, -2.83], [0.368, 3.203, 0.108])
    if (fine) {
      const x = k * 1.818
      for (let j = 0; j < 5; j++) t.box(frame, [x, 1.481 + j * 0.241, -2.809], [0.294, 0.085, 0.067])
      t.pipe(edge, [x, 1.362, -2.813], [x, 2.62, -2.813], 0.036, 12)
    }
  }
  doors(g, s, top, fine)
  if (top) plantRoom(g, s, fine)
  else t.face(upper, frame, ceiling)
}
