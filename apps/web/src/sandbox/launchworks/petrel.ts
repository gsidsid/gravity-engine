// Frost's long-haul passenger carrier. The deck is built around an upright
// lifting body. The lee side faces the ice runway (-Z), with the thermal
// blanket, crew bridges and recessed cargo doors to the south.
import { type V, add, sub, cross, unit, mul } from '../vessel/geometry'
import { type Works, coat, tile, steel, aluminium, carbon, night } from '../port/kit'
import { course, type Yard, type Pose, marker, running, arc } from '../port/fabrication'
import { alloy, sides, skin } from '../port/arcticSkin'
import { exhaust } from './hardware'

const snow = 0xd4d9d4,
  porcelain = 0xb4bfbd,
  keel = 0x253444,
  shield = 0x343f48,
  eclipse = 0x101c25
const vermilion = 0xd6542f
// [station above grade, half beam, crown depth, belly depth]
const hull = [
  [65, 26, 15, 17],
  [68, 29, 17, 17.54],
  [74, 29, 18, 18],
  [86, 28, 20, 18.4],
  [106, 28, 22.5, 19.2],
  [135, 28, 23.5, 19.3],
  [151, 27.82, 23.68, 19.32],
  [169, 27.5, 23.75, 19.12],
  [198, 26.54, 23.52, 18.77],
  [221, 25, 22.83, 18.1],
  [239, 23.6, 21.4, 17.52],
  [256, 21.3, 19.3, 16.6],
  [268, 19.1, 17.2, 15.75],
  [282, 15.23, 13.66, 13.8],
  [293, 12.21, 10.21, 11.8],
  [302, 8.87, 6.92, 9.07],
  [308, 5.36, 3.54, 5.31],
  [311, 2.04, 1.18, 1.92],
  [311.43, 0.13, 0.08, 0.106],
]
const contour = [
  [0, -1],
  [0.35, -0.979],
  [0.62, -0.887],
  [0.8, -0.72],
  [0.92, -0.47],
  [0.981, -0.194],
  [1, 0.048],
  [0.962, 0.424],
  [0.876, 0.72],
  [0.696, 0.907],
  [0.44, 0.978],
  [0, 1],
]
function point(i: number, j: number, s: number): V {
  const [y, w, d, b] = hull[i]
  const [u, v] = contour[j]
  return [u * w * s, y, v * (v < 0 ? d : b)]
}

function skinNormal(i: number, j: number, s: number): V {
  const at = (a: number, b: number) => point(a, b, s)
  const prev = j === 0 ? point(i, 1, -s) : at(i, j - 1)
  const next = j === contour.length - 1 ? point(i, j - 1, -s) : at(i, j + 1)
  const tangent = sub(next, prev)
  const axis = sub(at(Math.min(i + 1, hull.length - 1), j), at(Math.max(i - 1, 0), j))
  return mul(unit(cross(axis, tangent)), s)
}

function visor(g: Works, accent: number) {
  // Each windshield forms a face of the cabin shell. The swept sill steps
  // inboard towards the nose beneath a narrow de-icing eyebrow.
  const rows = [
    [236, 8.41, 11.3, 13.4, -21.24, -19.11, -15.1],
    [247, 9.57, 14.11, 16.97, -22.97, -20.61, -14.08],
    [251, 10.7, 14.53, 17.23, -24.08, -21.32, -14.87],
    [255.8, 10.7, 14.57, 17.05, -24.79, -21.79, -15.2],
    [258.3, 10.1, 14.47, 16.89, -24.62, -21.87, -15.27],
    [261.5, 9.85, 14.11, 16.67, -24.41, -21.64, -14.97],
    [266.47, 8.22, 12.96, 15.59, -23.19, -19.87, -13.29],
    [267.31, 8.08, 12.63, 15.32, -22.86, -19.46, -13.07],
    [269.79, 7.4, 11.43, 14.24, -21.76, -18.53, -12.42],
    [274.7, 6.26, 9.4, 11.72, -19.23, -16.73, -11.79],
    [282.04, 3.69, 5.18, 7.53, -14.71, -12.32, -9.89],
    [286.41, 0.43, 1.08, 1.79, -11.61, -10.28, -8.42],
  ]
  for (const s of sides) {
    const p = (i: number, j: number): V => {
      const [y, a, b, c, z, d, e] = rows[i]
      const xx = [0, a * 0.52, a, b, c, c * 0.89][j]
      return [
        s * xx,
        y + (j < 2 ? 0 : j === 2 ? -0.61 : j === 3 ? -2.61 : -3.16),
        [z - 0.64, z - 0.49, z, d, e, e + 5.16][j],
      ]
    }
    for (let i = 0; i < rows.length - 1; i++)
      for (let j = 0; j < 5; j++) {
        const a = p(i, j),
          b = p(i + 1, j),
          c = p(i + 1, j + 1),
          d = p(i, j + 1)
        const normal: V = [s * j * j * 0.089, 0.12, j === 4 ? 0.6 : -1]
        if ((i === 5 || i === 3) && j < 4) {
          g.sheet(tile.glazing, i === 5 ? 0xc2e6f2 : 0x819da9, [b, c, d, a], normal)
          g.beam(keel, a, b, 0.49, 0.53)
          g.beam(i === 5 ? porcelain : steel, b, c, 0.23, 0.47)
          g.beam(steel, a, d, 0.34)
          if (j === 3) g.beam(steel, c, d, 0.62)
          continue
        }
        const tint =
          i > 9
            ? keel
            : i >= 7
              ? j >= 3
                ? keel
                : porcelain
              : i <= 1
                ? j >= 3
                  ? shield
                  : snow
                : j === 4
                  ? keel
                  : eclipse
        if (i !== 1 || j !== 1) g.g.face([a, b, c, d], coat(tint), normal)
        if (i === 1 && j === 1) g.sheet(tile.vent, 0xbec5c5, [b, c, d, a], normal)
        if (i === 6 && j < 4) g.beam(keel, a, d, 0.72, 0.87)
      }
    g.beam(accent, p(2, 0), p(2, 1), 0.49, 0.52)
    if (s === 1) for (let i = 8; i < 11; i++) g.beam(porcelain, p(i, 0), p(i + 1, 0), 0.47, 0.48)
    g.beam(steel, p(8, 2), p(9, 2), 0.29)
    g.beam(steel, p(9, 2), p(10, 2), 0.32)
    g.beam(keel, p(2, 4), p(5, 4), 1.4, 0.93)
    g.lamp(p(3, 3), arc, 1.76)
  }
}

function fuselage(g: Works, accent: number) {
  const last = hull.length - 1
  for (const s of sides) {
    for (let i = 0; i < last; i++)
      for (let j = 0; j < contour.length - 1; j++) {
        const paint =
          i <= 1
            ? steel
            : i === 2
              ? keel
              : i >= 15
                ? shield
                : j >= 7
                  ? j === 7
                    ? eclipse
                    : shield
                  : j === 6
                    ? keel
                    : j === 5 && i <= 12
                      ? accent
                      : j === 4 && i >= 8 && i <= 10
                        ? porcelain
                        : j === 0 && i < 11
                          ? porcelain
                          : i === 3 || i === 9
                            ? 0xc9ceca
                            : snow
        const corners = [
          [i, j],
          [i + 1, j],
          [i + 1, j + 1],
          [i, j + 1],
        ]
        const n = corners.map(([a, b]) => skinNormal(a, b, s))
        const points = corners.map(([a, b]) => point(a, b, s))
        if (j >= 7 || j < 1 || i < 4) g.g.face(points, coat(paint), n[0], n)
        else {
          // Unpainted atlas stock removes the rectilinear building joints
          // from the shaped nose. Hold smooth normals across the tapered
          // shell, including the change of insulation on the shoulders.
          const k = g.g.pos.length / 3
          for (let h = 0; h < 4; h++) g.g.vertex(points[h], n[h], coat(paint), 0.11, 0.026)
          if (s === 1) g.g.idx.push(k, k + 2, k + 1, k, k + 3, k + 2)
          else g.g.idx.push(k, k + 1, k + 2, k, k + 2, k + 3)
        }
      }
  }
  const rim = (i: number) => [
    ...contour.map((_, j) => point(i, j, 1)),
    ...contour.slice(1, -1).map((_, j) => point(i, contour.length - j - 2, -1)),
  ]
  g.g.face(rim(0), coat(night), [0, -1, 0])
  g.g.face(rim(last), coat(carbon), [0, 1, 0])

  visor(g, accent)
  for (const s of sides) {
    // Cabin ports follow the curvature of the chine.
    for (let i = 6; i <= 10; i++) {
      const normal: V = [s * 0.71, 0.08, -0.62]
      const cut = (z: number, t: number) => {
        const side = (i: number) => add(mul(point(i, 2, s), 1 - z), mul(point(i, 3, s), z))
        return add(add(mul(side(i), 1 - t), mul(side(i + 1), t)), mul(normal, 0.23))
      }
      const count = Math.floor((hull[i + 1][0] - hull[i][0]) / 3.36)
      for (let j = 0; j < count; j++) {
        const a = (j + 0.14) / count,
          b = (j + 0.84) / count
        g.sheet(
          i === 8 && j === 2 ? tile.light : tile.glazing,
          0xa1bfce,
          [cut(0.38, b), cut(0.625, b), cut(0.625, a), cut(0.38, a)],
          normal,
        )
      }
      g.beam(keel, cut(0.29, 0.02), cut(0.29, 0.98), 0.36)
      g.beam(keel, cut(0.71, 0.02), cut(0.71, 0.98), 0.38)
      if (i < 10) g.beam(accent, cut(0.94, 0.018), cut(0.94, 0.982), 0.62)
    }
    // Windward inspection covers around the load ring on the belly.
    for (let i = 4; i <= 10; i++) {
      const q = (u: number, v: number) => {
        const at = (k: number) => add(mul(point(k, 10, s), u), mul(point(k, 11, s), 1 - u))
        return add(add(mul(at(i), 1 - v), mul(at(i + 1), v)), [0, 0, 0.137])
      }
      g.sheet(
        i === 9 ? tile.equipment : tile.armour,
        0x74848f,
        [q(0.04, 0.963), q(0.92, 0.963), q(0.92, 0.042), q(0.04, 0.042)],
        [0, 0, 1],
      )
    }
  }
}

// Stations across one wing. Each section defines the aft edge, nose,
// centre, thickness and dihedral of a closed foil. The same function
// places actuators, navigation lights and lettering on its true surface.
const wing = [
  [19, 73, 249, 0, 12.3],
  [31, 66.5, 222, 0.3, 10.8],
  [42, 65, 197, 0.7, 8.9],
  [62, 69, 164, 1.1, 6.4],
  [81, 74, 143, 1.4, 4.57],
  [98, 79, 125, 1.87, 2.92],
  [108, 83, 116, 1.65, 1.99],
  [115, 86, 107, -2.4, 1.17],
]
function foil(i: number, s: number) {
  const [x, y, start, z, h] = wing[i]
  return (u: number, v: number): V => [x * s, y + (start - y) * u, z - h * v]
}
function flaps(g: Works, s: number, accent: number, detail: boolean) {
  for (let i = 0; i < wing.length - 1; i++) {
    const a = foil(i, s),
      b = foil(i + 1, s)
    const p = (t: number, u: number, v: number) => add(mul(a(u, v), 1 - t), mul(b(u, v), t))
    if (!detail) {
      skin(
        g,
        p,
        [
          [0, -0.14, steel],
          [0.15, -0.47, shield],
          [0.23, -0.57, eclipse],
          [0.247, -0.58, shield],
          [0.62, -0.69, keel],
          [0.94, -0.27, night],
          [1, -0.02, shield],
          [0.966, 0.43, keel],
          [0.921, 0.639, i === 5 ? accent : porcelain],
          [0.804, 0.887, i === 5 ? accent : snow],
          [0.52, 1, i === 3 ? porcelain : snow],
          [0.312, 0.932, i === 3 ? porcelain : snow],
          [0.194, 0.734, keel],
          [0.182, 0.71, steel],
          [0.165, 0.673, i === 3 ? porcelain : 0xc4cbc9, tile.cladding],
          [0.028, 0.34, keel],
          [0, 0.179, steel],
        ],
        1,
        i === wing.length - 2,
      )
      if (i === 0) continue
      g.beam(keel, a(0.943, 0.55), b(0.943, 0.55), 0.55, 0.61)
      g.beam(steel, b(0.028, 0.34), b(0.194, 0.734), 0.44, 0.62)
      if (i >= 4) {
        const at = (u: number, v: number) => p(0.55, u, v)
        g.beam(carbon, at(0.182, 0.736), at(0.312, 0.964), 1.32, 1.94)
        g.pipe(aluminium, at(0.074, 0.591), at(0.197, 0.82), 0.55, 7)
      }
    } else {
      if (i === 0) continue
      for (const face of sides) {
        const normal: V = [0, 0, -face]
        for (const [y0, y1, d0, d1] of face < 0
          ? [
              [0.247, 0.62, -0.58, -0.69],
              [0.62, 0.94, -0.69, -0.27],
            ]
          : [
              [0.312, 0.52, 0.932, 1],
              [0.52, 0.804, 1, 0.887],
            ]) {
          // Register each raised skin joint to the exact triangle diagonal
          // of the foil. Tracing a straight chord across a twisted panel
          // would let the middle of the decal disappear into the wing.
          for (const t of [0.053, 0.56, 0.953]) {
            const A = p(t, y0, d0),
              B = p(t, y1, d1)
            const mid =
              face > 0
                ? add(mul(a(y0, d0), 1 - t), mul(b(y1, d1), t))
                : add(mul(a(y1, d1), 1 - t), mul(b(y0, d0), t))
            const shift = mul(normal, 0.092)
            g.beam(0x7b898d, add(A, shift), add(mid, shift), 0.135)
            g.beam(0x7b898d, add(mid, shift), add(B, shift), 0.135)
          }
        }
      }
      g.beam(aluminium, a(0.965, 0.447), b(0.965, 0.447), 0.33)
      if (i >= 4) {
        // Two recessed elevon hinges and their inspection markings. The
        // spanwise seal follows the spar on a full station of the foil.
        const seal = (t: number) => add(p(t, 0.52, 1), [0, 0, -0.076])
        g.beam(steel, seal(0.09), seal(0.91), 0.21)
        for (const t of [0.21, 0.83]) {
          const inner = p(t, 0.14, 0.714)
          const outer = p(t, 0.27, 0.932)
          g.beam(shield, inner, outer, 0.83, 1.08)
          g.beam(accent, add(inner, [0, 0.16, -0.46]), add(inner, [0, 0.71, -0.57]), 0.44, 0.34)
        }
        g.pipe(carbon, p(0.4, 0.062, 0.505), p(0.4, 0.173, 0.831), 0.17)
        g.pipe(carbon, p(0.7, 0.062, 0.505), p(0.7, 0.173, 0.831), 0.17)
      }
    }
  }
}
// Two wing-root engines double as the landing skids. A pair of curved
// stabilisers sits above the suction surface, clear of the nozzle bells.
function engine(g: Works, s: number, accent: number) {
  const x = s * 52
  course(g, shield, [x, 0, 0], [60, 12, 10, 5], [65, 13.55, 13, 6], [83, 13.15, 14.57, 6])
  course(
    g,
    snow,
    [x, 0, 0],
    [81, 13.12, 14.58, 5.9],
    [111, 12.49, 16.52, 7.2],
    [143, 10.4, 14.1, 5.5],
    [159, 9.4, 10.55, 4.4, -2 * s],
    [167, 7.71, 9.8, 4.2, -3 * s],
    [184, 3.62, 5, 2.2, -5 * s],
    [191, 0.42, 1.21, 0.32, -6 * s],
  )
  course(g, accent, [x, 0, 0], [86, 13.32, 15.3, 6], [97, 13.28, 15.98, 6.5])
  course(g, keel, [x, 0, 0], [144, 10.45, 14.31, 5.75], [150, 10.16, 13.19, 5.49, -s])
  for (const k of sides) {
    g.face(tile.vent, x + 13.61 * k, 73, 0, 12, 10, k)
    const z = 14.65 * k
    g.beam(carbon, [x, 74, z], [x, 103, z + k * 2.7], 3.53, 5.11)
    g.beam(porcelain, [x, 104, z + k * 2.7], [x, 142, z], 1.57, 3.81)
  }
  g.lamp([x, 89, -16.27], arc, 2.29)
  const loc = (t: number, u: number, v: number): V => [
    s * (72 + 13 * t + v * (2.54 - 1.91 * t)),
    66 + 88 * u + t * (12 - 56 * u),
    -2 - 48 * t,
  ]
  skin(
    g,
    loc,
    [
      [0, -0.52, shield],
      [0.37, -1, porcelain],
      [0.91, -0.47, keel],
      [1, -0.05, carbon],
      [0.89, 0.57, snow],
      [0.38, 1, snow],
      [0.282, 0.823, keel],
      [0.244, 0.789, accent],
      [0.032, 0.54, carbon],
      [0, 0.46, steel],
    ],
    2,
  )
  // The tip flash follows the changing sweep of the tail.
  for (const k of sides)
    g.sheet(
      tile.metal,
      accent,
      [
        loc(0.763, 0.768, k * 0.76),
        loc(1, 0.769, k * 0.86),
        loc(1, 0.362, k * 1.24),
        loc(0.763, 0.363, k * 1.16),
      ],
      [k * s, 0, 0],
    )
  g.lamp(loc(1, 0.72, 0), s < 0 ? marker : running, 3.7, 1)
}

function systems(g: Works, s: number, accent: number) {
  const x = 52 * s
  for (const k of sides) {
    const normal: V = [0, 0, k]
    for (const [a, b, d, e] of [
      [100, 110, 16.09, 16.57],
      [112, 140, 16.56, 14.39],
      [152, 158, 12.39, 10.96],
    ]) {
      const p = (w: number, y: number, z: number): V => [x + s * (w - (y > 150 ? 1.7 : 0)), y, k * z]
      g.sheet(
        a === 112 ? tile.armour : tile.grating,
        0xd6dad5,
        [p(-3, b, e), p(3, b, e), p(3, a, d), p(-3, a, d)],
        normal,
      )
    }
    for (const j of [-1, 1])
      g.pipe(steel, [x + j * 5, 68, k * 13.7], [x + j * 5, 81, k * 14.97], 0.39, 8)
  }
  // The carrier has two cargo lifts at the neck. A docking collar with
  // radial locks, a pressure door and an emergency strip defines each.
  const p: V = [s * 27.86, 185, 0]
  g.pipe(carbon, add(p, [-s, 0, 0]), add(p, [s * 0.81, 0, 0]), 5.4, 18)
  g.pipe(snow, add(p, [s * 0.81, 0, 0]), add(p, [s * 0.97, 0, 0]), 4.6, 18)
  g.face(tile.service, s * 28.88, 185, 0, 5.1, 6.3, s)
  for (let k = 0; k < 10; k++) {
    const a = (k * Math.PI) / 5
    g.box(
      k === 2 ? accent : steel,
      [29.12 * s, 185 + 4.87 * Math.cos(a), 4.87 * Math.sin(a)],
      [0.65, 0.8, 0.8],
    )
  }
  // Dorsal payload bay. Alternating stiffeners and a buried actuating
  // spine run continuously along the segmented clamshell.
  for (let i = 4; i <= 9; i++) {
    const a = point(i, 1, s),
      b = point(i + 1, 1, s)
    g.beam(shield, a, b, 0.74, 0.96)
    g.beam(aluminium, add(a, [0.47 * s, 0, -0.27]), add(b, [0.47 * s, 0, -0.27]), 0.34, 0.42)
    g.beam(steel, point(i, 0, s), a, 0.38, 0.5)
    g.pipe(carbon, add(a, [0, -1, -0.54]), add(a, [0, 1, -0.54]), 0.59, 7)
    g.pipe(0x8a9398, add(a, [0, -0.69, -0.53]), add(a, [0, 0.73, -0.53]), 0.65, 7)
    const edge = (j: number, t: number) =>
      add(add(mul(point(j, 0, s), 1 - t), mul(point(j, 1, s), t)), [0, 0, -0.096])
    if (i === 7 || i === 8 || i === 4) {
      const q = (t: number, u: number) => add(mul(edge(i, u), 1 - t), mul(edge(i + 1, u), t))
      const stamp = i === 8 && s === -1
      g.sheet(
        stamp ? tile.number : i === 7 ? tile.metal : tile.armour,
        0xefefed,
        [
          q(stamp ? 0.686 : 0.83, 0.18),
          q(stamp ? 0.686 : 0.83, 0.86),
          q(stamp ? 0.41 : 0.14, 0.86),
          q(stamp ? 0.41 : 0.14, 0.18),
        ],
        [0, 0, -1],
      )
    }
  }
}

export function carrier(yard: Yard, x: number, z: number, accent: number) {
  const at: Pose = [x, 0, z]
  yard.order(
    'Petrel • lifting body',
    (g) => {
      fuselage(g, accent)
      for (const s of sides) {
        flaps(g, s, accent, false)
        engine(g, s, accent)
        g.lamp([s * 115, 97, -2.5], s === 1 ? alloy.remote : marker, 4.47, 1)
      }
    },
    at,
  )
  const fittings = 'Petrel • airlocks and controls'
  yard.order(
    fittings,
    (g) => {
      g.beam(keel, [0, 106, -22.54], [0, 135, -23.63], 1, 1)
      g.beam(keel, [0, 135, -23.63], [0, 169, -23.91], 1, 1)
      g.beam(keel, [0, 169, -23.91], [0, 198, -23.71], 1, 1)
      g.beam(keel, [0, 198, -23.71], [0, 221, -22.98], 1, 1)
    },
    at,
  )
  yard.detail(
    fittings,
    (g) => {
      for (let i = 4; i <= 8; i++) g.beam(keel, point(i, 0, 1), point(i + 1, 0, 1), 0.96, 1.1)
      for (const s of sides) {
        flaps(g, s, accent, true)
        systems(g, s, accent)
      }
    },
    680,
  )
  const jets: Pose[] = []
  for (const s of sides) {
    for (const u of [-1, 1])
      for (const k of [-1, 1]) jets.push([x + 52 * s + k * 5.14, 48.11, z + 5.04 * u])
    for (let j = 0; j < 3; j++) {
      for (const k of [-1, 1]) jets.push([x + s * (4.79 + j * 9.12), 53.06, z + k * 5.89])
    }
  }
  const bells = 'Petrel • thrust bells'
  yard.order(bells, (g) => exhaust(g, false), ...jets)
  yard.detail(bells, (g) => exhaust(g, true), 458)
}

export function flightColour(seed: number) {
  return [vermilion, 0xc24425, 0xda6d35, 0xb7462d][(seed >>> 1) & 3]
}
