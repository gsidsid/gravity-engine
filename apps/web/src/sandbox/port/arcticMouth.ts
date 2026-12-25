import { locks, viaductApron } from './receiving'
import { pockets } from './arcticLinks'
import { frostGates, westBend } from '../districts/entrances'
import { type Yard, type Pose, slab, truss, handrail, course, fan, facade } from './fabrication'
import { type Works, tile } from './kit'
import { alloy as c, sides, skin, pane, phase, type Section } from './arcticSkin'
import type { V } from '../vessel/geometry'

// All ports in this file face +X. The roadway is registered to the gate
// survey so an arrival never ends in the field beside the station.
function portal(g: Works, variant: number, near = false) {
  const shell = [c.slate, c.blue, c.armour, c.zinc][variant]
  const light = variant === 1 ? c.remote : c.lamp
  // A dark shutter under the pressure seal. Depth here is precious. A
  // freight dock fits inside the splayed toe of the 27 m transfer shelf.
  g.box(c.shadow, [13.03, 8.5, 0], [2.5, 17, 42])
  locks(g, 14.373, 15.17, 8.46, variant, near, true)
  for (const s of sides) {
    g.face(
      variant === 0 && s > 0 ? tile.hangar : variant === 2 && s < 0 ? tile.door : tile.shutter,
      14.36,
      7.82,
      s * 8.51,
      16.67,
      15.41,
      1,
    )
    g.face(tile.checker, 14.49, 1.86, s * 8.51, 14.38, 0.37, 1)
    g.face(tile.light, 14.59, 15.44, s * 8.51, 11.17, 0.42, 1)
    const z = s * 18.73
    course(
      g,
      shell,
      [10, 0, z],
      [0, 7.77, 3.82, 1.13],
      [2.88, 7.62, 3.67, 0.97],
      [12.47, 5.77, 2.94, 0.73],
      [19, 7.77, 3.33, 1.27],
    )
    g.beam(c.zinc, [17.61, 0.3, z], [15.46, 13.19, z], 0.54, 1.21)
    g.face(tile.vent, 16.99, 11.17, z, 3.13, 3.36, 1)
    g.face(tile.orange, 17.83, 1.91, z, 4.71, 0.64, 1)
    g.face(tile.grid, 14.66, 9.51, s * 27, 8.891, 12.11, 1)
    g.lamp([16.61, 15.63, s * 14.91], light, 3.76)
    g.lamp([17.95, 1.83, z], c.lamp, 2.377)
  }
  slab(g, shell, [10, 17.493, 0], [14.73, 3.43, 43.61], 2.27)
  g.face(tile.transit, 17.52, 17.61, 0, 36.19, 2.372, 1)
  g.face(variant % 2 ? tile.ice : tile.orange, 17.53, 16.243, 0, 39.12, 0.21, 1)
  for (let i = -3; i <= 3; i++)
    g.beam(c.shale, [16.231, 15.77, 5.17 * i], [17.64, 19.3, 5.17 * i], 0.412, 0.76)
  if (variant !== 2) {
    handrail(g, [17.19, 19.23, -16.7], [17.19, 19.23, 16.7], 13)
    for (const z of [-9.71, 8.21]) {
      slab(g, c.shale, [10, 20.41, z], [8.41, 2.336, 10.32], 1.42)
      g.roof(tile.turbine, 10, 21.71, z, 7.213, 7.213)
    }
  } else {
    truss(g, [15, 19.27, -18.1], [15, 19.27, 18.1], [0, 3.84, 0], 9, 0.431, c.copper)
  }
}

// Offset from the real rail curve, radial distance u and chainage z. By
// following the curve rather than placing tangent blocks, the deflector,
// underpass and expansion joints never drift off the supported deck.
const bend = (v: number, u: number, y: number): V => {
  const angle = v / 322
  return [(322 + u) * Math.cos(angle) - 322, y, (322 + u) * Math.sin(angle)]
}
function customs(g: Works, near = false) {
  viaductApron(g, near)
  // Bonded freight enters under a raised, inhabited gallery. The heavy
  // concrete disappears into a snow berm on one side and exposes a
  // braced maintenance street underneath the inside of the arc.
  const arc: Section = (t, u, y) => bend(478 * t - 241, u, y)
  skin(
    g,
    arc,
    [
      [-13.1, 35.3, c.shadow],
      [12.6, 35.3, c.shale],
      [19.7, 38.5, c.blue],
      [21, 40.1, c.slate],
      [18.39, 43.1, c.armour],
      [18.73, 45, c.zinc],
      [14, 47.3, c.blue],
      [14, 51.99, c.armour],
      [9.44, 52.14, c.shadow],
      [-11, 52.14, c.slate],
      [-18, 46.31, c.zinc],
      [-21, 42.71, c.blue],
      [-21, 38.12, c.armour],
    ],
    38,
  )
  // Solid flanks flanking the tunnel. Deliberately unequal spans. One
  // contains the exchange hall, the other is a heat-rejection plant.
  for (const [first, last, kind] of [
    [-238, -83, 0],
    [-83, -23, 1],
    [23, 101, 2],
    [101, 176, 3],
  ]) {
    const n = Math.ceil((last - first) / 15)
    const step: Section = (t, u, y) => bend(first + (last - first) * t, u, y)
    const h = kind === 1 || kind === 2 ? 35.74 : kind === 0 ? 21 : 30.88
    skin(
      g,
      step,
      [
        [-17, -0.19, c.shadow],
        [22.91, -0.19, c.slate],
        [21.4, 6.27, c.shale],
        [15.1, h - 5.31, c.armour],
        [19.31, h - 0.72, c.slate],
        [17.6, h, c.blue],
        [-15, h, c.shadow],
        [-14, h - 4, c.blue],
        [-20, 6.11, c.armour],
      ],
      n,
    )
    for (let i = 0; i < n; i++) {
      const t = i / n
      const local = (f: number, u: number, y: number) => step(t + f / n, u, y)
      const facing = local(0.5, 2, 0),
        origin = local(0.5, 0, 0)
      const normal: V = [facing[0] - origin[0], 0, facing[2] - origin[2]]
      const narrow = kind === 1 || kind === 2
      g.beam(c.blue, local(0.04, 22.61, 0.89), local(0.04, 17, 31.76), 2.711, 3.43)
      g.beam(c.zinc, local(0.041, 23.72, 1.63), local(0.041, 18.37, 31.76), 0.81, 1.52)
      g.beam(c.slate, local(0.05, 16.07, 26.21), local(0.17, 20.21, 37.12), 3.13, 2.74)
      g.beam(c.shale, local(0.04, -18, 4), local(0.04, -15, 39.11), 4.31, 6.19)
      if (narrow) {
        pane(
          g,
          local(0.12, 20.21, 19.59),
          local(0.93, 20.21, 19.59),
          14.1,
          normal,
          kind === 1 ? tile.vent : tile.grid,
        )
        pane(g, local(0.14, 21.87, 10.31), local(0.92, 21.87, 10.31), 1.113, normal, tile.checker)
      } else {
        pane(
          g,
          local(0.11, 21.16, 13.2),
          local(0.97, 21.16, 13.2),
          10.3,
          normal,
          kind === 0 && i % 3 === 0 ? tile.shutter : tile.equipment,
        )
        g.beam(c.copper, local(0.21, 19, 22.7), local(0.81, 19, 32.94), 1.259, 1.818)
        g.beam(c.shale, local(0.11, 18.1, 31.131), local(0.96, 18.1, 31.131), 2.69, 4.217)
      }
      if (i % 2 === 0) g.lamp(local(0.92, 23.84, 8.9), i % 4 === 0 ? c.lamp : c.remote, 3.32)
    }
  }
  // The open section has a span of 46 m with offset anti-avalanche fins.
  for (let i = 0; i < 31; i++) {
    const at = (t: number, r: number, y: number) => arc((i + t) / 31, r, y)
    const p = at(0.5, 2, 0),
      q = at(0.5, 0, 0),
      n: V = [p[0] - q[0], 0, p[2] - q[2]]
    pane(
      g,
      at(0.05, 21.33, 40.612),
      at(0.937, 21.33, 40.612),
      3.467,
      n,
      (i + 1) % 7 ? tile.windows : tile.grid,
    )
    pane(
      g,
      at(0.02, 20.447, 43.833),
      at(0.98, 20.447, 43.833),
      0.314,
      n,
      i > 21 ? tile.ice : tile.orange,
    )
    pane(
      g,
      at(0.08, 14.451, 49.217),
      at(0.931, 14.451, 49.217),
      4.139,
      n,
      i % 5 ? tile.vent : tile.equipment,
    )
    g.beam(c.zinc, at(0.07, 16.33, 48.1), at(0.071, 21.779, 37.11), 1.183, 1.267)
    g.beam(c.blue, at(0.09, -21.312, 38), at(0.091, -12, 52.72), 2.692, 2.167)
    g.beam(c.shale, at(0, 20.721, 36.67), at(1, 20.721, 36.67), 2.12, 1.27)
    g.beam(c.slate, at(0, 21.823, 36.91), at(1, 21.823, 36.91), 0.49, 0.331)
    g.lamp(at(0.822, 21.711, 36.7), i % 5 ? c.lamp : c.remote, i % 5 ? 3.91 : 4.69)
  }
  for (const s of sides) {
    // Ventilation risers and side entrance, overhang ribs and handrails.
    const z = s * 24.671
    slab(g, c.blue, [1, 18.131, z], [32.138, 36.33, 6.12], 1.521)
    for (const u of [-11, 0, 11]) {
      g.beam(c.shale, [u, 1, z], [u, 34, z], 6.13, 8.24)
      g.beam(c.slate, [u, 23, z], [u, 35, z - 10 * s], 2.13, 4.91)
      g.lamp([u, 20.8, 18.37 * s], c.remote, 4.13)
      g.box(c.copper, [u, 3.412, s * 18.821], [6.32, 1.62, 0.32])
    }
    const front = s * 13
    truss(g, [front, 25.7, -28], [front, 25.7, 28], [0, 9.62, 0], 12, 0.837, c.blue)
    g.beam(c.shale, [front, 24.31, -21], [front, 24.31, 21], 2.158, 6.411)
    g.beam(c.zinc, [front, 23.4, -21], [front, 23.4, 21], 0.517, 1.23)
    g.lamp([front, 23.04, -9.43], c.lamp, 4.31)
    g.lamp([front, 23.04, 9.43], c.lamp, 4.31)
    g.pipe(c.red, [17.218, 4, s * 27], [17.218, 26, s * 27], 1.72, 21)
    g.pipe(c.armour, [17.23, 19, s * 27], [17.23, 21, s * 27], 2.124, 15)
    g.beam(c.slate, [16.9, 14.92, s * 27], [17.31, 29.3, s * 19.41], 1.71, 2.13)
  }
  // Rear bulkhead visible through the fins, warm side light picks out
  // low temperature seal. All mouth surfaces remain inside the survey.
  g.box(c.shadow, [-13, 11.32, 0], [1.54, 22.66, 37.34])
  for (const s of sides) {
    g.face(s < 0 ? tile.door : tile.shutter, -12.17, 8.56, s * 8.418, 16.17, 16.67, 1)
    g.face(tile.ice, -12.12, 17.16, s * 8.37, 11.226, 0.277, 1)
    g.face(tile.windows, -12.14, 20.819, s * 8.31, 15.139, 2.618, 1)
  }
  // Deep slots at the ends of the control gallery remain visually open.
  for (const z of [178, 219, 235]) {
    const p = bend(z, 0, 0)
    course(
      g,
      c.shale,
      p,
      [0, 11.4, 12.9, 3.72],
      [8, 9.6, 10.93, 2.62],
      [33, 6.81, 7.92, 1.74],
      [37, 13.11, 13.47, 2.97],
    )
    for (const u of sides) g.beam(c.slate, bend(z, u * 9, 7), bend(z, u * 16, 37), 3.56, 4.94)
  }
}

export function gates(yard: Yard) {
  for (const [i, [x, z, u, v]] of frostGates.entries()) {
    if (i === pockets.length) break
    const k = pockets[i][7]
    yard.order('Frost • transfer shutter ' + k, (g) => portal(g, k), [
      x - u * 0.73,
      0,
      z - v * 0.73,
      phase(Math.atan2(-v, u)),
    ])
    yard.detail('Frost • transfer shutter ' + k, (g) => portal(g, k, true), 172)
  }
  const [x, z, u, v] = westBend
  const pose: Pose = [x, 0, z, phase(Math.atan2(-v, u))]
  yard.order('Frost • avalanche gallery', customs, pose)
  yard.detail('Frost • avalanche gallery', (g) => customs(g, true), 228)
}

// The launch bed is a swept section. Its ends carry different braking and
// intake plant, concealing the end cap behind deep ribs and frost shutters.
export function headstock(g: Works, end: number) {
  const front = end < 0
  const w = front ? 144 : 156
  const trim = front ? c.blue : c.copper
  const modules = front ? 11 : 13,
    pitch = (2 * w - 23) / modules
  const elevation = front ? 37 : 52
  slab(g, c.shale, [0, 36, -1], [1.841 * w, 72.497, 8.14], 3)
  slab(g, c.shadow, [0, 66.3, -3.39], [1.942 * w, 12.51, 8.41], 3.1)
  slab(g, c.slate, [0, 77.87, -3.76], [w * 2.013, 8.41, 12.63], 3.3)
  slab(g, c.zinc, [0, 80.37, -3.84], [w * 2.035, 1.81, 13.51], 4.11)
  for (let i = 0; i < modules; i++) {
    const x = (i - 0.5 * (modules - 1)) * pitch
    const large = i === (modules - 1) >> 1 || i === 2 || i === modules - 3
    const shutter = front && i === (modules - 1) >> 1 ? tile.hangar : i === 2 ? tile.door : tile.shutter
    const access = large ? shutter : i % 3 ? tile.grid : tile.equipment
    const base = 5.72 + (i % 3) * 0.31
    facade(g, access, [x, 14.7, -5.13], pitch * 0.937, 28.91, 'z', -1)
    facade(
      g,
      i % 5 === 2 ? tile.windows : tile.vent,
      [x, 42.316, -5.24],
      pitch * 0.953,
      22.377,
      'z',
      -1,
    )
    facade(
      g,
      i % 5 === 4 ? tile.equipment : tile.windows,
      [x, 65.41, -7.73],
      pitch * 0.971,
      6.614,
      'z',
      -1,
    )
    facade(g, i % 3 === 2 ? tile.rib : tile.armour, [x, 76.82, -10.21], pitch * 0.968, 5.31, 'z', -1)
    if (large) facade(g, tile.checker, [x, 2.533, -5.43], pitch * 0.766, 0.791, 'z', -1)
    for (const y of [28.21, 55.12, 61.442]) {
      g.box(
        y === 28.21 ? trim : c.armour,
        [x, y, -7.19],
        [pitch + 0.13, y === 55.12 ? 4.261 : 1.816, y === 55.12 ? 8.17 : 5.96],
      )
      if (y === 55.12) facade(g, tile.transit, [x, y, -11.34], pitch - 0.62, 3.17, 'z', -1)
      if (y === 28.21) {
        facade(g, large ? tile.ice : tile.orange, [x, y, -10.31], pitch * 0.516, 0.393, 'z', -1)
        g.lamp([x + 2.71, y - 0.43, -10.81], large ? c.remote : c.lamp, large ? 5.42 : 3.291)
      }
    }
    const u = x - 0.48 * pitch
    // Laminated pressure abutments, each toe anchored below the grade.
    course(
      g,
      c.armour,
      [u, 0, -7],
      [0, base, 8.91, 2.31],
      [5, base, 8.71, 1.49],
      [11, 3.42, 6.11, 0.94],
      [44, 1.73, 4.11, 0.69],
      [52, 4.67, 6.42, 1.19],
      [58, 3.24, 5.72, 1.26],
    )
    g.beam(c.slate, [u, 4.16, -15.51], [u, 45, -10.31], 2.121, 2.692)
    g.beam(c.zinc, [u, 6.14, -16.21], [u, 42, -11.87], 0.391, 1.353)
    g.beam(c.blue, [u, 48, -11.21], [u, 68, -12.14], 2.619, 4.132)
    g.beam(c.shale, [u, 63.19, -12.81], [u, 77, -9.73], 4.613, 3.761)
    g.face(tile.door, u + 2.241, 19.5, -10.71, 1.749, 3.3, 1)
    facade(g, tile.orange, [u, 4.47, -16.41], base * 1.13, 0.72, 'z', -1)
    if ((i + 1) % 3 === 0) {
      g.pipe(trim, [u + 3.34, 6, -12.13], [u + 3.34, 48, -8.411], 1.246, 16)
      g.pipe(c.zinc, [u + 4.23, 6, -10.71], [u + 4.23, 49, -6.441], 0.813, 12)
      g.lamp([u, 71.63, -13.63], c.lamp, 4.79)
    }
    g.roof(i % 3 === 1 ? tile.vent : tile.grating, x, 82.23, -5.38, pitch * 0.927, 7.81)
    g.beam(c.zinc, [u, 80.22, -10.84], [u, 74.61, -13.171], 1.47, 1.817)
  }
  truss(
    g,
    [-w * 0.927, 31.43, -10.73],
    [w * 0.924, 31.43, -10.73],
    [0, 7.41, 0],
    modules * 3,
    0.861,
    c.blue,
  )
  truss(
    g,
    [-w * 0.92, 69.71, -11.31],
    [w * 0.93, 69.71, -11.31],
    [0, 4.19, 0],
    modules * 4,
    0.629,
    c.shale,
  )
  handrail(g, [-w * 0.927, 57.66, -10.91], [w * 0.927, 57.66, -10.91], modules * 7)
  for (const s of sides) {
    const x = (w - 12.1) * s
    slab(g, c.blue, [x, elevation * 0.5, -1], [w * 0.181, elevation, 24.133], 4.71)
    slab(g, c.slate, [x, elevation + 0.371, -1], [w * 0.192, 3.731, 27.737], 3.871)
    g.pipe(c.copper, [x, 1.91, -13.31], [x, elevation + 4, -12.84], 2.231, 21)
    for (let i = 0; i < 5; i++) {
      const y = (elevation * (i + 0.5)) / 5
      facade(
        g,
        i % 2 === 0 ? tile.vent : tile.windows,
        [x, y, -13.121],
        w * 0.152,
        elevation * 0.166,
        'z',
        -1,
      )
      g.pipe(c.armour, [x, y, -13.17], [x, y + 0.821, -13.13], 2.659, 24)
    }
    for (const v of sides) {
      g.beam(c.zinc, [x + v * 8.77, 4, -14.23], [x + v * 8.47, elevation, -14.19], 2.712, 2.114)
      g.lamp([x + v * 8.77, elevation + 2.189, -14.21], c.lamp, 4.31)
    }
    fan(g, x, elevation + 2.588, -1, 7.317)
  }
}
