import { skiff } from './arcticSkiff'
import { add, type V } from '../vessel/geometry'
import {
  type Motion,
  type Pose,
  type Yard,
  truss,
  slab,
  course,
  aerial,
  fan,
  handrail,
  conduit,
} from './fabrication'
import { tile, tau, coat, up, type Works } from './kit'
import { alloy as c, sides, point, pane, skin, umbilical, vertical, type Section } from './arcticSkin'
import { docks } from './arcticPlan'
import type { Outlet } from './vapour'

function vestibule(g: Works) {
  // The vestibule is hollow from the concrete lip to the last blast
  // door. Recessed lighting, hangar rails and fabric glides live on the
  // inner face, with a separate weather layer over the load-bearing ribs.
  const crown = (t: number, depth: number, r: number): V => [
    depth,
    17 + (72 + r) * Math.sin(t * Math.PI),
    (107 + r) * Math.cos(t * Math.PI),
  ]
  const pitch = 23
  for (let i = 0; i < 10; i++) {
    const x = -111 + pitch * i
    const map: Section = (t, d, r) => crown(t, x + d, r)
    skin(
      g,
      map,
      [
        [-11.5, -5, c.shadow, tile.rib],
        [11.5, -5, c.blue],
        [11.5, 1.7, c.slate],
        [10.4, 2.9, c.zinc, i % 3 === 1 ? tile.glazing : tile.cladding],
        [-10.4, 2.9, c.blue],
        [-11.5, 1.7, c.armour],
      ],
      24,
    )
    skin(
      g,
      map,
      [
        [-12.5, -8, c.shale],
        [-10.3, -8, c.blue],
        [-10.3, 5.1, c.slate],
        [-12.5, 5.1, c.armour],
      ],
      32,
    )
    if (i % 2 === 0)
      for (const t of [0.18, 0.32, 0.68, 0.82]) {
        g.box(c.armour, crown(t, x, -8), [19, 1.11, 2.61])
        g.roof(tile.light, x, crown(t, x, -8)[1] + 0.594, crown(t, x, -8)[2], 17.7, 1.76)
        g.lamp(crown(t, x, -9.61), c.lamp, 5.338)
      }
  }
  for (const s of sides) {
    const z = 104 * s
    slab(g, c.shale, [0, 9, z], [245, 18, 32], 9.3)
    for (let j = 0; j < 7; j++) {
      const x = -105 + 35 * j
      g.beam(c.blue, [x, 1, 138 * s], [x, 43, 98 * s], 8.131, 11.73)
      g.beam(c.zinc, [x, 1, 143 * s], [x, 44, 102 * s], 1.78, 7.67)
      g.beam(c.red, [x, 1, 144 * s], [x, 11, 134 * s], 1.998, 8.3)
      g.lamp([x + 2.67, 11, 137 * s], c.lamp, 3.787)
      g.face(tile.equipment, x + 4.167, 19, 119 * s, 11.43, 8.772, 1)
      if (j % 3 === 1) fan(g, x, 0, 160 * s, 7.88)
    }
    // There are insulated supply pipes on both sides of the hall.
    for (const r of [8, 14, 22])
      conduit(
        g,
        [
          [-111, 2, (136 + r) * s],
          [-100, r, (123 + r) * s],
          [90, r, (123 + r) * s],
          [96, 3, (133 + r) * s],
        ],
        1.82,
        r === 14 ? c.copper : c.zinc,
      )
    truss(g, [-116, 24, 83 * s], [105, 24, 83 * s], [0, 5.67, 0], 16, 0.674, c.blue)
    for (let k = -3; k <= 3; k++) {
      const x = k * 30
      const lane = (k + 4 + s) % 4
      const face = [tile.shutter, tile.equipment, tile.vent, tile.door][lane]
      g.box(c.shale, [x, 8.697, s * 88.11], [26.734, 17.393, 5.341])
      pane(
        g,
        [x - 12.63 * s, 7.968, 85.34 * s],
        [x + 12.63 * s, 7.968, 85.34 * s],
        15.197,
        [0, 0, -s],
        face,
      )
      g.beam(c.armour, [x - 14, 0, 83 * s], [x - 14, 25, 83 * s], 2.88)
      g.box(c.slate, [x, 16.237, s * 85], [26.771, 1.718, 4.74])
      pane(
        g,
        [x - 9, 16.23, s * 82.511],
        [x + 9, 16.23, s * 82.511],
        0.291,
        [0, 0, -s],
        k % 3 === 0 ? tile.orange : tile.ice,
      )
      if (k % 2 === 0) {
        const w = 6.16 * s,
          z = 84.366 * s
        g.box(c.blue, [x, 19.733, s * 86.41], [13.678, 3.411, 3.873])
        g.sheet(
          tile.workshop,
          0xffffff,
          [
            [x + w, 21.181, z],
            [x - w, 21.181, z],
            [x - w, 18.311, z],
            [x + w, 18.311, z],
          ],
          [0, 0, -s],
          (k * 0.5 + 1 + (s === 1 ? 1 : 0)) % 4,
        )
        g.lamp([x, 16.124, s * 82.111], k === 0 ? c.lamp : c.remote, 3.721)
      }
    }
  }
  // The end wall is as flat an arch as the vault and stays under its shell.
  const section: [V, V, V] = [
    [1, 0, 0],
    [0, 0, 1],
    [0, 69 / 102, 0],
  ]
  g.g.turn(
    coat(c.shadow),
    [108, 17, 0],
    [
      [0, 0],
      [0, 102],
      [7, 102],
      [7, 0],
    ],
    36,
    section,
    0,
    Math.PI,
  )
  g.box(c.shadow, [108, 10, 0], [7, 22, 202])
  g.face(tile.hangar, 103.97, 24.22, 0, 115.91, 47.23, -1)
  for (let i = -3; i <= 3; i++) {
    const z = i * 23.1
    const h = Math.sqrt(1 - (z / 108) ** 2) * 55 + 12
    g.beam(c.slate, [103, 0.01, z], [103, h, z], 1.772, 1.149)
    g.face(tile.ribbon, 102.74, h - 9, z, 22, 5.92, -1)
    g.lamp([102.57, h - 11, z], c.remote, 3.16)
    g.beam(c.slate, [116, 0.01, z], [116, h, z], 1.772, 3.149)
    g.face(tile.ribbon, 115.14, h - 9, z, 20, 5.92, 1)
  }
  g.face(tile.cladding, 115.08, 30, 0, 156, 26, 1)
  g.box(c.zinc, [116, 44, 0], [2.4, 1.6, 150])
  // Split pressure seal at the aperture.
  const face: Section = (t, d, r) => crown(t, -127 + d, r)
  skin(
    g,
    face,
    [
      [-9, -9, c.blue],
      [8, -9, c.shadow],
      [8, 6, c.slate],
      [5, 11, c.armour],
      [-4, 11, c.zinc],
      [-9, 6, c.armour],
    ],
    44,
  )
  skin(
    g,
    face,
    [
      [-9.1, -4, c.red],
      [-9, -4, c.red],
      [-9, 0.3, c.red],
      [-9.1, 0.3, c.red],
    ],
    44,
  )
  for (let j = 0; j < 24; j++) {
    const t = (j + 0.5) / 24
    const p = crown(t, -136.3, -6)
    g.lamp(p, j % 3 === 0 ? c.lamp : c.remote, j % 3 === 0 ? 4.92 : 2.612)
    g.beam(c.zinc, crown(t, -137, -8), crown(t, -137, 3), 1.37, 1.974)
  }
  g.box(c.blue, [-129, 88, 0], [19.54, 18.74, 89.17], 2.84)
  g.face(tile.workshop, -138.89, 88, 0, 50.117, 11.31, -1, 0xffffff, 1)
  for (const s of sides) g.face(tile.vent, -138.887, 88, 34.07 * s, 15.133, 11.212, -1)
  g.box(c.red, [-137, 78, 0], [6.23, 1.48, 86.71])
  for (const s of sides) {
    course(g, c.blue, [-127, 0, 103 * s], [0, 19, 23, 5], [9, 19, 23, 5], [46, 13, 16, 5])
    g.face(tile.door, -146.13, 3.132, 103 * s, 5.17, 5.877, -1)
    g.face(tile.windows, -143.86, 23.844, 103 * s, 24.23, 11.34, -1)
    g.face(tile.number, -141.61, 38, 103 * s, 15.71, 11.31, -1)
    g.box(c.zinc, [-146.2, 7.31, 103 * s], [8.743, 1.32, 13.72], 0.26)
    g.face(tile.light, -150.76, 7.32, 103 * s, 11.23, 0.371, -1)
    g.lamp([-150.88, 6.8, 103 * s], c.lamp, 3.842)
    handrail(g, [-152, 1, 89 * s], [-113, 1, 89 * s], 19)
    for (let j = 0; j < 15; j++) {
      const x = -151.4 + 3.7 * j
      g.pipe(c.red, [x, 0.01, 80 * s], [x, 1.27, 80 * s], 0.214)
      g.pipe(c.zinc, [x, 0.94, 80 * s], [x, 1.08, 80 * s], 0.223)
    }
    for (let j = 0; j < 7; j++) {
      const x = -82 + 22 * j
      const mode = (j + 1 + s) % 4
      const y = [8.187, 5.631, 3.224, 6.112][mode]
      const shade = [c.armour, c.slate, c.blue, c.copper][mode]
      if (mode === 2) {
        for (const u of [-5.714, 0, 5.714]) {
          slab(g, c.shale, [x + u, 0.51, 67 * s], [4.777, 1.123, 14.031], 0.171)
          g.pipe(c.zinc, [x + u, 2.798, 61.44 * s], [x + u, 2.798, 72.78 * s], 2.218, 13)
          g.pipe(c.red, [x + u, 2.798, 69.716 * s], [x + u, 2.798, 70.391 * s], 2.261, 13)
        }
        continue
      }
      slab(g, shade, [x, y * 0.5, 67 * s], [18, y, 15.6], 0.687)
      g.face(mode === 3 ? tile.grid : tile.container, x - 9.02, y * 0.5, 67 * s, 14.88, y - 0.374, -1)
      pane(
        g,
        [x - 8.1, y * 0.5, 59.1 * s],
        [x + 8.1, y * 0.5, 59.1 * s],
        y - 0.446,
        [0, 0, -s],
        mode === 0 ? tile.equipment : mode === 3 ? tile.vent : tile.service,
      )
      if (mode === 3) fan(g, x, y, 67 * s, 4.016)
      if (mode === 0) g.roof(tile.grating, x, y + 0.071, 67 * s, 16.419, 13.818)
    }
  }
  // Overhead crane and a vacuum pallet below it.
  truss(g, [-41, 31, -78], [-41, 31, 78], [0, 8.72, 0], 21, 0.927, c.copper)
  for (const s of sides) {
    g.pipe(c.shadow, [-41 + s * 4, 12, -24], [-41 + s * 4, 33, -24], 0.343)
  }
  slab(g, c.zinc, [-41, 12, -24], [16, 3.321, 12], 1.4)
  g.lamp([-48.21, 11, -24], c.lamp, 3.9)
  g.roof(tile.deck, -15, 0.093, 0, 246, 144)
  for (const s of sides) g.roof(0, -15, 0.147, 14 * s, 246, 0.69, c.fuel)
}
function pressure(g: Works) {
  // Sealed tank with a segmented, doubly curved white containment hood.
  const origin = point(0, 0, 0)
  vertical(
    g,
    0,
    0,
    1,
    [
      [0, 0, c.blue],
      [0, 127, c.armour],
      [6, 137, c.slate],
      [11, 137, c.zinc],
      [13, 122, c.armour],
      [22, 116, c.shadow],
      [24, 119, c.blue],
      [31, 119, c.linen],
      [31, 0, c.linen],
    ],
    52,
  )
  const hood = (θ: number, φ: number, offset = 0): V => {
    const r = (106 + offset) * Math.cos(φ)
    return [Math.cos(θ) * r, 31 + (94 + offset) * Math.sin(φ), Math.sin(θ) * r]
  }
  const petals = 28
  for (let j = 0; j < petals; j++) {
    const t = (tau * j) / petals,
      u = t + tau / petals
    for (let k = 0; k < 10; k++) {
      const a = k * 0.141,
        b = (k + 1) * 0.141
      const p = hood(t, a),
        q = hood(t, b),
        r = hood(u, b),
        s = hood(u, a)
      const out = hood((t + u) * 0.5, (a + b) * 0.5)
      const glass = (j % 7 === 1 || j % 7 === 2) && k > 1 && k < 8
      g.sheet(
        glass ? tile.glazing : tile.cladding,
        glass ? 0xc9cdcb : k % 4 ? 0xb9c5c6 : 0xe2daca,
        [q, r, s, p],
        out,
      )
      g.beam(j % 7 === 3 ? c.red : c.slate, p, q, 0.96, 2.1)
      if (k === 2 || k === 6) g.beam(c.blue, hood(t, a, 1.781), hood(u, a, 1.781), 2.071, 2.16)
    }
    const dir = hood(t, 0),
      p = hood(t, 0, 12)
    g.beam(c.armour, p, add(p, [0, -24, 0]), 4.12, 5.31)
    const a = hood(t, 0, 13.8),
      b = hood(u, 0, 13.8)
    pane(g, add(a, [0, -6, 0]), add(b, [0, -6, 0]), 6.873, dir, tile.windows)
    if (j % 2 === 0) g.lamp(add(a, [0, -9, 0]), c.lamp, 4.58)
  }
  g.g.band(coat(c.armour), origin, 122, 127, 24, 0, 2, 40, up)
  g.g.band(coat(c.copper), origin, 126.7, 131, 18, 0, 0.586, 40, up)
  g.roof(tile.turbine, 0, 131.11, 0, 23.94, 23.94)
  aerial(g, [11, 129.2, -8], 21)
  for (const s of sides) {
    const z = 129 * s
    course(g, c.armour, [32, 0, z], [0, 93, 31, 13], [7, 91, 31, 12], [31, 71, 22, 7])
    g.face(tile.door, -59, 5, z, 5.69, 8.41, -1)
    for (let j = 0; j < 4; j++) {
      const x = 68 - 28 * j
      fan(g, x, 31, z, 9.73)
      pane(g, [x - 12, 19, z + 27 * s], [x + 12, 19, z + 27 * s], 9.4, [0, 0, s], tile.vent)
      g.lamp([x, 32, z + 24 * s], c.remote, 3.184)
    }
  }
  slab(g, c.blue, [-121, 10, 0], [42, 21, 65], 7.26)
  g.face(tile.shutter, -142.14, 7.812, 0, 28.17, 15.111, -1)
  g.face(tile.workshop, -142.23, 18.568, 0, 14.211, 3.237, -1, 0xffffff, 0)
  g.box(c.zinc, [-139, 16.2, 0], [24.3, 1.417, 55.6], 0.357)
  for (const s of sides) g.lamp([-151.37, 15.84, 22 * s], c.lamp, 4.836)
}
function refit(g: Works) {
  const p = point(0, 0, 0)
  g.g.band(coat(c.blue), p, 0, 2.37, 112, 0, 0.71, 64, up)
  g.g.band(coat(c.slate), p, 2.31, 3.44, 109, 0, 0.413, 64, up)
  for (const r of [71, 92, 104])
    g.g.band(coat(r === 92 ? c.red : c.linen), p, 3.42, 3.52, r, r - 1.27, 0, 64, up)
  for (let i = 0; i < 24; i++) {
    const a = (i * tau) / 24
    g.lamp([107 * Math.cos(a), 3.71, 107 * Math.sin(a)], i % 3 ? c.remote : c.lamp, 3.177)
    g.beam(
      c.blue,
      [108 * Math.cos(a), 3.71, 108 * Math.sin(a)],
      [97 * Math.cos(a), 3.71, 97 * Math.sin(a)],
      1.73,
      4.36,
    )
  }
  // Curved races and clamp pockets on the free edge of the bearing.
  for (const radius of [78, 82, 96])
    g.g.band(
      coat(radius === 82 ? c.zinc : c.shadow),
      p,
      3.434,
      3.553,
      radius,
      radius - 0.577,
      0,
      96,
      up,
    )
  for (let i = 0; i < 18; i++) {
    const a = (i * tau) / 18
    const at = (r: number, y: number, t: number): V => [
      r * Math.cos(a) - t * Math.sin(a),
      y,
      r * Math.sin(a) + t * Math.cos(a),
    ]
    g.beam(c.shale, at(82, 3.716, 0), at(92, 3.716, 0), 0.491, 4.971)
    for (const q of sides)
      g.beam(c.armour, at(81, 3.978, 1.871 * q), at(93, 3.978, 1.871 * q), 0.724, 0.416)
    g.pipe(c.slate, at(86, 3.693, 0), at(86, 4.033, 0), 1.733, 10)
    g.pipe(i % 3 ? c.copper : c.blue, at(86, 4.033, 0), at(86, 4.373, 0), 1.124, 8)
    g.pipe(c.zinc, at(86, 4.374, 0), at(86, 4.437, 0), 0.493, 6)
  }
  // Two opposed teardrop cranes shield the refuelling turntable.
  for (const s of sides) {
    const z = 132 * s
    course(
      g,
      c.blue,
      [0, 0, z],
      [0, 68, 23, 7],
      [6, 71, 26, 8],
      [15, 53, 21, 8],
      [23, 26, 15, 5],
      [69, 15, 12, 4],
    )
    course(g, c.armour, [0, 0, z], [68, 19, 15, 7], [75, 23, 21, 6], [79, 21, 21, 6])
    g.face(tile.windows, -22.17, 74, z, 28.63, 6, -1)
    g.face(tile.number, -21.26, 59.34, z, 13.1, 14.41, -1)
    truss(g, [0, 69, z + 25 * s], [0, 69, 39 * s], [0, 7.61, 0], 18, 1.217, c.red)
    truss(g, [5, 69, z + 25 * s], [5, 69, 39 * s], [0, 7.61, 0], 18, 1.217, c.copper)
    for (const d of sides) g.pipe(c.shadow, [d * 2.67, 69, 44 * s], [d * 2.67, 47, 44 * s], 0.271, 6)
    g.box(c.zinc, [0, 46.8, 44 * s], [12.73, 3.45, 9.32], 0.82)
    // Each winch holds an open quick disconnect above the entire
    // rotation envelope. Its two jaws fold back against the lifting shoe.
    const head = 44 * s
    for (const d of sides) {
      g.box(c.armour, [4.718 * d, 46.74, head], [2.487, 4.101, 10.132], 0.328)
      g.pipe(c.shale, [4.72 * d, 46.4, head - 5.43], [4.72 * d, 46.4, head + 5.43], 1.23, 14)
      for (const t of sides) {
        const v = head + t * 5.483
        g.pipe(c.red, [4.72 * d, 46.4, v], [4.72 * d, 46.4, v + 0.19 * t], 0.897, 14)
        g.pipe(c.linen, [4.72 * d, 46.4, v + 0.19 * t], [4.72 * d, 46.4, v + 0.255 * t], 0.451, 12)
        g.pipe(c.shadow, [2.67 * d, 48.319, head], [2.67 * d, 52.93, v - 0.712 * t], 0.143, 8)
        g.pipe(c.shadow, [2.67 * d, 52.93, v - 0.712 * t], [2.67 * d, 69, v - 0.712 * t], 0.148, 8)
      }
      g.face(tile.checker, d * 6.407, 46.33, head, 7.99, 0.726, d)
      g.beam(c.shale, [4.72 * d, 46.4, head], [5.872 * d, 42.146, head], 0.974, 2.19)
      g.beam(c.copper, [5.872 * d, 42.146, head], [4.631 * d, 41.388, head], 0.872, 2.03)
      g.box(c.fuel, [4.65 * d, 41.617, head], [0.522, 0.934, 1.974], 0.104)
      g.pipe(c.zinc, [2.173 * d, 45.721, head], [5.391 * d, 42.624, head], 0.227, 9)
      g.pipe(c.red, [2.173 * d, 45.721, head], [3.81 * d, 44.13, head], 0.334, 9)
      g.beam(c.blue, [0, 68.419, head + 5 * d], [5, 68.419, head + 5 * d], 1.321, 2.861)
    }
    g.box(c.blue, [0, 48.273, head], [7.283, 2.813, 7.483], 0.864)
    g.box(c.armour, [0, 44.731, head], [6.23, 1.874, 7.91], 0.644)
    g.roof(tile.grating, 0, 49.714, head, 5.774, 5.82)
    g.face(tile.number, -6.401, 47.624, head, 2.19, 1.418, -1)
    g.lamp([-5.89, 46.12, 44 * s], c.lamp, 4.669)
    aerial(g, [7, 79, z + 8 * s], 13.32)
    for (let i = 0; i < 4; i++) {
      const x = 58 - i * 39
      g.face(tile.vent, x - 11.17, 8, z, 17.27, 7.97, -1)
      g.lamp([x, 6, z - 26 * s], c.lamp, 3.823)
    }
    slab(g, c.armour, [113, 12, z], [63, 24, 47], 6.5)
    fan(g, 117, 24, z, 12)
    g.face(tile.windows, 81.37, 17, z, 39, 9.14, -1)
    for (let j = 0; j < 3; j++)
      umbilical(g, [16 + j * 2, 22, z], [99 + j * 2, 24, z - 8 * s], 13 - j * 2, 1.02, c.shadow)
  }
}

export function buildBerths(y: Yard): Outlet[] {
  const vents: Outlet[] = [],
    turntables: Motion[] = []
  for (const [side, z, type] of docks) {
    const x = 319 * side,
      turn = side > 0 ? 0 : 2
    const p: Pose = [x, 0, z, turn]
    if (!type) y.order('Frost • warm drydocks', vestibule, p)
    else if (type === 1) {
      y.order('Frost • atmosphere cells', pressure, p)
      vents.push([x, 131, z, 1.83], [x + 58 * side, 31.45, z + 129, 1.1])
    } else {
      y.order('Frost • recovery turntable', refit, p)
      if (z !== 1220) turntables.push((t) => [x, 0, z, turn + 0.81 * Math.sin(t * 0.018 + z * 0.203)])
      vents.push([x + 117 * side, 25, z + 132, 1.83])
    }
  }
  y.motion('Frost • coolant shuttle', skiff, ...turntables)
  y.detail('Frost • coolant shuttle', (g) => skiff(g, true), 416)
  return vents
}
