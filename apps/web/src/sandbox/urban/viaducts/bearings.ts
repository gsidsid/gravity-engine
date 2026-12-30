import type { Works } from '../../port/kit'
import { captive, formedTube, gland, milled } from '../../port/metalwork'
import { footway } from '../../citykit/mobility/passage'
import { guardEnds, crossplate } from '../../citykit/mobility/promenade/crossplate'
import type { Coating, V } from '../../vessel/geometry'
import { type Section, web, edge, rubber } from './sections'

// A split steel rocker seats the edge girder on the abutment. Its thick
// back faces the district and the toe dies into the underside of the span.
function shoe(g: Works, s: Section, side: number, detail: boolean) {
  const { w, kind, skin, frame, trim, glow } = s
  const road = kind === 0,
    rack = kind === 2
  const x = side * (w - (road ? 1.89 : 1.16))
  const half = road ? 0.73 : 0.52
  const y = rack ? -0.61 : road ? -1.16 : -0.83
  const drop = rack ? 0.285 : road ? 1.46 : 1.03
  const toe = rack ? 1.05 : 1.82
  const t = g.g
  const section = (i: number): V[] => [
    [x + i * half, y, -0.038],
    [x + i * half, y - drop, -0.038],
    [x + i * half, y - drop, 0.36],
    [x + i * half, y - drop * 0.31, toe],
    [x + i * half, y, toe],
  ]
  const left = section(-1),
    right = section(1)
  t.face(left, frame, [-1, 0, 0])
  t.face(right, frame, [1, 0, 0])
  const finish: Coating[] = [web, trim, skin, frame]
  const normal: V[] = [
    [0, 0, -1],
    [0, -1, 0],
    [0, -1, 1],
    [0, 0, 1],
  ]
  for (let j = 0; j < 4; j++) {
    t.face([left[j], left[j + 1], right[j + 1], right[j]], finish[j], normal[j])
  }

  // Deck edge telltale: visible even if the whole arrival is unlit.
  const lamp = side * (w - (road ? 0.35 : 0.47)),
    lit = road ? 0.86 : 0.49
  const lens: V[] = [
    [lamp - 0.108, lit - 0.08, -0.062],
    [lamp + 0.108, lit - 0.08, -0.062],
    [lamp + 0.108, lit + 0.08, -0.062],
    [lamp - 0.108, lit + 0.08, -0.062],
  ]
  if (!rack) {
    t.face(lens, glow, [0, 0, -1])
    g.lamp([lamp, lit, -0.095], glow[0], 1.28)
  }
  if (!detail) return
  if (!rack) {
    milled(t, web, [lamp, lit, -0.007], 0.314, 0.266, 0.094, 0.035, 0.01, 3)
    milled(t, rubber, [lamp, lit, -0.05], 0.257, 0.193, 0.019, 0.021, 0.006, 2)
  }
  const at: V = [x, y - 0.55 * drop, 0]
  const radius = drop * 0.19
  // Trunnion head and compression seals. The pin axis pierces both cheeks.
  for (const i of [-1, 1]) {
    const p = (d: number): V => [at[0] + i * (half + d), at[1], 0.22]
    t.pipe(web, p(-0.013), p(0.035), radius * 1.27, 12)
    t.pipe(edge, p(0.035), p(0.062), radius, 12, radius * 0.85)
    t.pipe(frame, p(0.062), p(0.09), radius * 0.72, 8)
  }
  if (rack) return

  // Heating return enters from the pier, runs past the pin and turns back
  // into the box girder. Clamps seat on the vertical cheek, not on the bend.
  const u = x - side * (half + 0.125)
  const height = y - 0.23
  formedTube(
    t,
    s.theme === 'ice' ? trim : edge,
    [
      [x, height, 0.142],
      [u, height, 0.142],
      [u, height, 1.24],
      [u, y + 0.27, 1.24],
    ],
    0.054,
    0.128,
    10,
  )
  gland(t, [u, height, 0.94], [0, 0, 1], 0.054, 10)
  for (const z of [0.44, 0.76]) {
    t.beam(frame, [x - side * half, height, z], [u, height, z], 0.074, 0.081, 0.012)
    t.pipe(web, [u, height, z - 0.042], [u, height, z + 0.042], 0.078, 12)
  }

  const z = toe + 0.006
  const v = y - drop * 0.15
  milled(t, rubber, [x, v, z], half * 1.69, 0.192, 0.032, 0.035, 0.008, 3)
  milled(t, trim, [x, v, z + 0.015], half * 1.58, 0.149, 0.026, 0.024, 0.007, 3)
  for (const i of [-1, 1]) captive(t, [x + i * half * 0.64, v, z + 0.028], 0.068, false)
}

// The stainless threshold is a folded strip. The interrupted top leaves
// the black compression seal visible, with a slight change in tread height.
function joint(g: Works, s: Section, detail: boolean) {
  const { kind, w } = s
  const width = w - (kind === 0 ? 0.868 : 0.763)
  const edgeOf = (y: number, z: number): [V, V] => [
    [-width, y, z],
    [width, y, z],
  ]
  // End diaphragm follows the chamfer on the matching section exactly.
  // Separate the outer steel return from the main plate at the re-entrant
  // corner of the edge beam, keeping the caps convex.
  for (const side of [-1, 1]) {
    const cap = (...points: [number, number][]) =>
      g.g.face(
        points.map(([x, y]) => [x * side, y, 0]),
        web,
        [0, 0, -1],
      )
    if (kind === 0) {
      cap([0, 0], [w - 0.14, 0], [w - 0.14, -0.53], [w - 2.89, -0.77], [0, -0.77])
      cap([w - 0.14, -0.04], [w, -0.12], [w, -0.53], [w - 0.14, -0.53])
      cap([w, -0.53], [w - 1.26, -1.31], [w - 2.52, -1.31], [w - 2.89, -0.77], [w - 0.14, -0.53])
    } else {
      const h = kind === 2 ? -0.78 : -0.96
      cap([0, 0], [w, 0], [w, -0.39], [w - 1, h], [w - 1.56, h], [0, -0.48])
    }
  }
  // A buried flashing closes the millimetre-scale rounding tolerance of
  // two separately instanced mouths at the far edge of the country. Its
  // pitch stays steeper than even the descent into a polar funicular.
  let last = edgeOf(-0.145, -0.12)
  const finish = (m: Coating, y: number, z: number) => {
    const p = edgeOf(y, z)
    g.g.face([last[0], last[1], p[1], p[0]], m, [0, 1, -1])
    last = p
  }
  finish(rubber, 0, 0)
  if (footway(kind, w)) return crossplate(g, s, detail)
  if (detail) {
    finish(edge, 0.029, 0.042)
    finish(s.frame, 0.029, 0.101)
    finish(rubber, 0.018, 0.117)
    finish(rubber, 0.018, 0.155)
    finish(edge, 0.029, 0.171)
    finish(s.frame, 0.029, 0.23)
    finish(edge, 0, 0.278)
  } else {
    finish(s.frame, 0.036, 0.103)
    finish(rubber, 0.036, 0.166)
    finish(s.frame, 0, 0.278)
  }
}

export function bearing(g: Works, s: Section, detail: boolean) {
  // The narrow expansion seal is part of the cleared path. Bearings,
  // pin collars and return fluid lines are outside the heated surface.
  if (s.theme === 'ice') g.heatedFloor(() => joint(g, s, detail))
  else joint(g, s, detail)
  if (footway(s.kind, s.w)) guardEnds(g, s, detail)
  for (const side of [-1, 1]) shoe(g, s, side, detail)
}
