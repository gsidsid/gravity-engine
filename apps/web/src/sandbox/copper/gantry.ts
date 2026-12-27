import { type Works, tile, steel, night, oxide, carbon, aluminium, safety } from '../port/kit'
import { arc, armour, course, handrail, marker, running, shale, slab } from '../port/fabrication'
import { formedTube, gland, metal } from '../port/metalwork'
import { X, Z, add, along, cross, mul, sub, unit, type Axes, type V } from '../vessel/geometry'
import { brass, porcelain, ember } from './metal'

const sides = [-1, 1]
const iron = metal.carbon(steel)
const rust = metal.enamel(oxide)
const graphite = metal.carbon(carbon)
const cast = metal.ceramic(porcelain)
const steelRod = metal.turned(aluminium)
const bronze = metal.satin(brass)
const reveal = metal.elastic(night)
const section: Axes = [[0, 1, 0], X, [0, 0, -1]]
const mix = (p: V, q: V, t: number) => add(p, mul(sub(q, p), t))

// Both long rails are supported by the same portal at each end. The hook
// plates on the freighter also use these stations in the crane's local frame.
export const pickup = [-42, 36] as const
export const trolley = 20
export const hook = 42
const span = 86
const hip = (s: number, z: number): V => [54 * s, 178, z]
const crown = (s: number, z: number): V => [trolley * s, 216, z]

// A transverse hinge pin with bearing shoulder, keeper, dust cap and oil
// return. Local +Z always faces out on the corresponding end of the hall.
function pin(g: Works, at: V, t: number, r: number, d: number, fine: boolean) {
  const basis: Axes = [[0, 0, t], X, [0, t, 0]]
  const n = fine ? 28 : 14
  g.g.turn(
    graphite,
    at,
    [
      [-d, 0],
      [-d, r * 0.84],
      [-d + 1, r],
      [d - 1, r],
      [d, r * 0.87],
      [d, 0],
    ],
    n,
    basis,
  )
  g.g.turn(
    bronze,
    at,
    [
      [d - 0.4, r * 0.73],
      [d + 0.67, r * 0.73],
      [d + 1.05, r * 0.63],
      [d + 1.05, r * 0.32],
      [d - 0.35, r * 0.32],
    ],
    n,
    basis,
  )
  if (!fine) return
  g.g.turn(
    steelRod,
    at,
    [
      [d - 0.22, 0],
      [d - 0.22, r * 0.27],
      [d + 1.54, r * 0.27],
      [d + 1.94, r * 0.19],
      [d + 1.94, 0],
    ],
    n,
    basis,
  )
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4
    const p = add(at, [Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, t * (d + 0.99)])
    g.g.pipe(iron, p, add(p, [0, 0, t * 0.45]), r * 0.065, 6)
  }
}

function jack(g: Works, a: V, b: V, fine: boolean) {
  const axis = along(a, b),
    l = Math.hypot(...sub(b, a))
  const neck = l * 0.71
  const n = fine ? 24 : 12
  g.g.turn(
    bronze,
    a,
    [
      [0, 3.2],
      [9, 5.45],
      [neck - 2.2, 5.45],
      [neck, 4.9],
      [neck, 3.05],
    ],
    n,
    axis,
  )
  g.g.turn(
    steelRod,
    a,
    [
      [neck - 1, 3.35],
      [l, 3.35],
    ],
    n,
    axis,
  )
  for (const k of [11, neck - 3])
    g.g.turn(
      graphite,
      a,
      [
        [k - 1.7, 5.1],
        [k - 1.3, 6.28],
        [k + 1.3, 6.28],
        [k + 1.7, 5.1],
      ],
      n,
      axis,
    )
  if (fine) {
    // Feed/return terminate in the barrel, with a real bend at both ends.
    for (const s of sides) {
      const p = (r: number, h: number): V =>
        add(a, add(mul(axis[0], h), add(mul(axis[1], 1.41 * s), mul(axis[2], r))))
      formedTube(
        g.g,
        steelRod,
        [p(4.8, 17), p(8.3, 17), p(8.3, neck - 9), p(4.8, neck - 9)],
        0.53,
        1.7,
        10,
      )
      gland(g.g, p(8.3, neck - 15), axis[0], 0.53, 12)
    }
    for (const k of [0.34, 0.52]) {
      const p = mix(a, b, k)
      g.g.beam(graphite, p, add(p, mul(axis[2], 9)), 1.32, 5.6, 0.24)
    }
  }
}

function portal(g: Works, s: number, t: number, fine: boolean) {
  const toe: V = [86 * s, 31, 102 * t],
    heel: V = [85 * s, 31, 66 * t]
  const knee: V = [70 * s, 102, 94 * t],
    shoulder = hip(s, t * span),
    head = crown(s, t * span)
  const ankle = (p: V) => {
    const anchor: V = [p[0], 0, p[2]]
    g.g.loft(
      metal.grit(shale),
      [
        [8, 20, 18, 5],
        [23, 20, 18, 5],
        [31, 14, 14, 4],
      ],
      anchor,
      section,
    )
    g.g.loft(
      iron,
      [
        [29, 14, 14.3, 4],
        [36, 14, 14.3, 4],
        [40, 11, 12, 3],
      ],
      anchor,
      section,
    )
    g.g.loft(
      rust,
      [
        [33, 14.6, 14.8, 4],
        [35, 14.6, 14.8, 4],
      ],
      anchor,
      section,
    )
    g.face(tile.equipment, p[0] + 14.12 * s, 31.2, p[2], 13, 3.1, s, 0xced1ce)
  }
  ankle(toe)
  ankle(heel)

  // The toe, knee and shoulder planes continue through the same tapered
  // casting. The insert and shadow reveal run down its outside face.
  const run = [toe, knee, shoulder]
  g.g.loft(
    cast,
    run.map(([x, y, z], j) => [y, [10, 6.6, 8.8][j], [10, 7.6, 9][j], 2.55, x, -z]),
    [0, 0, 0],
    section,
  )
  g.g.loft(
    graphite,
    run.map(([x, y, z], j) => [y, 2.44, 3.91, 0.83, x + [9, 5.6, 7.8][j] * s, -z]),
    [0, 0, 0],
    section,
  )
  g.g.loft(
    rust,
    run.map(([x, y, z], j) => [y, 1.21, 1.07, 0.27, x + [10.98, 7.58, 9.78][j] * s, -z]),
    [0, 0, 0],
    section,
  )
  g.g.beam(iron, heel, knee, 8.71, 8, 0.85)
  g.g.beam(graphite, knee, mix(heel, shoulder, 0.71), 4.8, 4.9, 0.57)
  jack(g, heel, shoulder, fine)
  pin(g, knee, t, 9.6, 10.6, fine)
  pin(g, shoulder, t, 13.4, 12.6, fine)
  pin(g, head, t, 8.5, 12.6, fine)

  // End rake and lateral stabiliser are socketed into the transverse pins.
  g.g.beam(iron, shoulder, head, 13.2, 13, 1.94)
  const lift = add(head, [0, -31, 0])
  g.g.beam(rust, shoulder, lift, 7.4, 7, 1.04)
  g.g.beam(graphite, lift, head, 6.9, 8.5, 1.45)
  g.g.beam(steelRod, lift, mix(shoulder, head, 0.42), 3.2, 3.2, 0.34)
  g.lamp(add(shoulder, [0, 0, 14.82 * t]), arc, 5.4)
  g.lamp(add(head, [0, 0, 14.82 * t]), marker, 5, 1)
  if (fine) {
    for (const j of [0.26, 0.68]) {
      const p = mix(toe, knee, j)
      g.g.loft(
        iron,
        [
          [-1.24, 12 - j * 3.4, 11.5 - j * 2.4, 3],
          [1.24, 12 - j * 3.4, 11.5 - j * 2.4, 3],
        ],
        p,
        section,
      )
    }
    const drain = [toe, knee, shoulder].map(([x, y, z], j): V => [
      x - 2 * s,
      y,
      z + t * [10.8, 8.32, 9.71][j],
    ])
    formedTube(g.g, bronze, drain, 0.83, 8, 12)
    for (let j = 1; j < 6; j++) gland(g.g, mix(drain[0], drain[1], j / 6), sub(knee, toe), 0.83, 10)
  }
}

function roof(g: Works, s: number, fine: boolean) {
  // Hoist rail. The underside is below the hook plate's top edge at 210 m.
  const rail = crown(s, 0)
  g.g.loft(
    graphite,
    [
      [-98, 5.5, 6.5, 1],
      [-95, 7.2, 8.1, 1.3],
      [95, 7.2, 8.1, 1.3],
      [98, 5.5, 6.5, 1],
    ],
    rail,
    [Z, X, [0, 1, 0]],
  )
  g.g.beam(rust, [rail[0], 227, -95], [rail[0], 227, 95], 3.4, 4.2, 0.56)
  const p = (z: number, f: number, offset = 0): V =>
    add(mix(hip(s, z), crown(s, z), f), mul(normal, offset))
  const normal = unit([s * 38, 34, 0])
  const axes: Axes = [Z, normal, cross(Z, normal)]
  const h = Math.hypot(34, 38)
  for (let j = 0; j < 16; j++) {
    const z = -95 + (j * 190) / 16
    const a: V = [rail[0], j % 2 ? 227 : 222, z],
      b: V = [rail[0], j % 2 ? 222 : 227, z + 190 / 16]
    g.g.beam(rust, a, b, 2.15, 2.68, fine ? 0.26 : 0)
  }
  for (const z of [-95, 95]) g.g.beam(rust, [rail[0], 220, z], [rail[0], 227, z], 3.38, 4.2, 0.45)
  // The clerestory and the opaque cladding sit between rafters. No unmounted
  // roof boxes or floating hanger brackets above the suspended vehicle.
  for (let j = 0; j < 8; j++) {
    const z = -span + ((j + 0.5) * span) / 4
    const panel = (a: number, b: number, glazed: boolean) => {
      g.g.box(
        glazed ? metal.glass(0x304650) : bronze,
        p(z, (a + b) / 2),
        [span / 4 + 0.07, 3.7, h * (b - a)],
        0.46,
        axes,
      )
      if (glazed)
        g.sheet(
          tile.glazing,
          0xa1a7a8,
          [p(z - 10, b, 1.91), p(z + 10, b, 1.91), p(z + 10, a, 1.91), p(z - 10, a, 1.91)],
          normal,
        )
    }
    panel(0.08, 0.33, true)
    panel(0.322, 0.95, false)
    if (j > 0)
      g.g.beam(j % 4 ? cast : rust, hip(s, z - span / 8), crown(s, z - span / 8), 6.74, 4.8, 0.63)
    g.g.box(reveal, p(z, 0.66, -2.17), [10, 1.5, 2], 0.23, axes)
    g.g.box(metal.optic(), p(z, 0.66, -3), [9.1, 0.36, 0.65], 0, axes)
    g.lamp(p(z, 0.66, -3.5), running, 3.93)
    if (fine) {
      for (const v of [0.34, 0.39, 0.885])
        g.g.beam(iron, p(z - 10.76, v, 1.93), p(z + 10.76, v, 1.93), 0.64, 0.81, 0.14)
      for (const k of [-6.25, 0, 6.25])
        g.g.beam(iron, p(z + k, 0.099, 1.94), p(z + k, 0.34, 1.94), 1.07, 0.79, 0.12)
    }
  }
  // Operator's gallery. The windows are set inside the overhanging returns.
  const at: V = [54 * s, 178, 0]
  g.g.loft(
    iron,
    [
      [-10, 7, 82, 4],
      [-8, 9, 85, 5],
      [-6, 9, 85, 5],
      [-5, 6, 84, 3],
      [5, 6, 84, 3],
      [6, 9, 85, 5],
      [8, 9, 85, 5],
      [10, 7, 82, 4],
    ],
    at,
    section,
  )
  for (let j = -3; j <= 3; j++) {
    const z = j * 20.8
    g.face(j % 3 === 1 ? tile.vent : tile.offices, 60.12 * s, 178, z, 20.47, 9.6, s, 0xddd2b8)
    g.g.beam(rust, [61.24 * s, 171, z - 10.38], [61.24 * s, 185, z - 10.38], 2.1, 1.54, fine ? 0.24 : 0)
  }
  g.g.beam(iron, [54 * s, 159, -86], [54 * s, 159, 86], 4.6, 4.63, 0.61)
  for (let j = -7; j < 7; j++) {
    const z = (j * span) / 7
    const a: V = [54 * s, j % 2 ? 159 : 170, z],
      b: V = [54 * s, j % 2 ? 170 : 159, z + span / 7]
    g.g.beam(bronze, a, b, 1.62, 1.8, fine ? 0.23 : 0)
  }
  if (fine) {
    const x = 63 * s
    g.g.beam(iron, [x, 170, -76], [x, 170, 76], 0.7, 4.6, 0.15)
    handrail(g, [65.12 * s, 170.32, -76], [65.12 * s, 170.32, 76], 62)
    for (const z of pickup) {
      g.g.beam(iron, [s * 16, 205, z], [s * 26.5, 205, z], 13.12, 12.3, 0.64)
      g.face(tile.equipment, 26.57 * s, 205, z, 9.4, 8.3, s)
    }
  }
}

export function shipLift(g: Works, fine = false) {
  course(g, shale, [0, 0, 0], [0, 107, 138, 16], [16, 105, 137, 15], [28, 81, 124, 14])
  slab(g, night, [0, 29, 0], [151, 4, 234], 14)
  g.roof(tile.deck, 0, 31.12, 0, 112, 202, 0xaca197)
  for (const t of sides) {
    // Bridge and cross bar tie the two independent portals into one bent.
    g.g.beam(iron, crown(-1, t * span), crown(1, t * span), 9.3, 12, 1.75)
    g.g.beam(rust, [-trolley, 185, t * span], [trolley, 185, t * span], 7, 7.2, 0.89)
    g.g.beam(graphite, [-trolley, 223, t * 69], [trolley, 223, t * 69], 4.6, 5, 0.86)
  }
  for (const s of sides) {
    g.g.beam(iron, [s * 62, 33, -106], [s * 62, 33, 106], 5.32, 21, 0.8)
    g.g.beam(rust, [s * 59, 36, -105], [s * 59, 36, 105], 2, 3.5, 0.41)
    for (const z of pickup) {
      // Fixed docking shoes sit under the diagonal locks of the cradle.
      g.g.box(bronze, [s * 67.3, 37.73, z + 3], [10.6, 8.7, 14], 1.32)
      g.g.box(graphite, [s * 67.5, 41.82, z + 3], [7, 2.2, 12], 0.67)
    }
    for (let j = -7; j <= 7; j++) {
      const z = 14 * j
      g.g.box(metal.satin(armour), [s * 59, 36, z], [8.3, 2.81, 3.26], fine ? 0.54 : 0)
      g.g.box(metal.optic(safety), [s * 55.4, 37.32, z], [0.87, 0.56, 2.7], 0.09)
      g.lamp([s * 55.4, 37.96, z], ember, 2.83)
    }
    for (const t of sides) portal(g, s, t, fine)
    roof(g, s, fine)
  }
}
