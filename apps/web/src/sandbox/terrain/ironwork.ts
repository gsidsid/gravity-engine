import {
  Works,
  aluminium,
  blue,
  carbon,
  coat,
  concrete,
  cream,
  glass,
  night,
  oxide,
  safety,
  steel,
  tau,
  tile,
  up,
} from '../port/kit'
import { along, type V } from '../vessel/geometry'

// Everything below is measured from the surveyed zero plane. Structural
// members, services and guard rails share a batched shadow silhouette.
export const enamel = 0x9c452b
export const zinc = 0x8e9590
export const amber = 0xe09b45
export const ink = 0x27343b

export function wall(
  g: Works,
  t: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  s = 1,
  shade = 0xffffff,
  row?: number,
) {
  const a = s * w * 0.5,
    b = h * 0.5
  g.sheet(
    t,
    shade,
    [
      [x - a, y + b, z],
      [x + a, y + b, z],
      [x + a, y - b, z],
      [x - a, y - b, z],
    ],
    [0, 0, s],
    row,
  )
}
export function railing(g: Works, a: V, b: V, col = safety) {
  const dx = b[0] - a[0],
    dz = b[2] - a[2]
  const count = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 3.1))
  for (let j = 0; j <= count; j++) {
    const t = j / count
    g.box(col, [a[0] + t * dx, a[1] + 0.524 + t * (b[1] - a[1]), a[2] + t * dz], [0.078, 1.081, 0.078])
  }
  for (const h of [0.54, 1.063])
    g.beam(h < 1 ? steel : col, [a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.063)
}

function stair(g: Works, x: number, y: number, z: number, direction: number) {
  for (const side of [-1, 1]) {
    const u = x + side * 0.71
    g.beam(carbon, [u, y, z], [u, y + 4.8, z + 5.9 * direction], 0.16, 0.28)
    railing(g, [u, y, z], [u, y + 4.8, z + 5.9 * direction])
  }
  for (let j = 1; j <= 19; j++) {
    const q = j / 19
    g.box(j % 5 ? steel : zinc, [x, y + 4.8 * q, z + direction * 5.9 * q], [1.483, 0.095, 0.332])
  }
}

export function beacon(g: Works, x: number, y: number, z: number) {
  g.pipe(carbon, [x, y, z], [x, y + 0.31, z], 0.19, 8)
  g.pipe(enamel, [x, y + 0.31, z], [x, y + 0.71, z], 0.16, 10, 0.13)
  g.lamp([x, y + 0.73, z], 0xe23b1e, 3.8, 1)
}
export function searchlight(g: Works, x: number, y: number, z: number, s: number) {
  g.box(carbon, [x, y, z], [3.81, 1.68, 0.47], 0.07)
  for (const u of [-1.27, 0, 1.27]) {
    g.box(zinc, [x + u, y, z + s * 0.25], [1.14, 1.36, 0.11])
    wall(g, tile.light, x + u, y, z + s * 0.317, 0.984, 1.166, s)
  }
  g.lamp([x, y, z + s * 0.5], 0xffdfa3, 4.81)
}

// Retracted umbilical and traveller. Neither arm reaches the 40 m target.
export function gantry(g: Works, x: number, z: number, stages: number) {
  const high = stages * 4.8
  g.box(concrete, [x, 0.41, z], [12, 1.67, 13], 0.47)
  g.box(carbon, [x, 1.251, z], [11.2, 0.22, 12])
  for (const s of [-1, 1])
    for (const u of [-1, 1]) {
      const a = x + 4.32 * s,
        b = z + 4.48 * u
      g.box(steel, [a, 0.99, b], [2, 2.81, 2], 0.18)
      g.box(oxide, [a, 2.51, b], [1.26, 0.43, 1.26])
      g.box(ink, [a, high / 2 + 1, b], [0.57, high, 0.57])
      g.box(zinc, [a + 0.22 * s, high / 2 + 1, b], [0.24, high, 0.84])
      g.pipe(s * u > 0 ? cream : enamel, [a - 1.74 * s, 0.84, b], [a - 1.74 * s, high + 2, b], 0.147)
      for (let j = 0; j < stages; j++) {
        const bottom = 1 + 4.8 * j,
          k = j % 2 ? 1 : -1
        const p = (h: number, r: number): V => (s === u ? [x + r * 4.32, h, b] : [a, h, z + r * 4.48])
        g.beam(j % 3 === 0 ? enamel : aluminium, p(bottom, k), p(bottom + 4.8, -k), 0.288, 0.211)
        g.beam(carbon, p(bottom, 1), p(bottom, -1), 0.34, 0.419)
        g.box(j % 3 === 0 ? enamel : cream, [a, bottom, b], [0.78, 0.85, 0.83])
      }
    }
  for (let j = 0; j <= stages; j++) {
    const h = j * 4.8 + 1.4
    // Open stair wells. Side strips carry the structural load while
    // the end landings connect each reversing flight.
    const floor = (a: number, b: number, w: number, d: number) => {
      g.box(steel, [a, h, b], [w, 0.37, d])
      g.roof(tile.grating, a, h + 0.203, b, w - 0.084, d - 0.084)
    }
    if (j === 0) floor(x, z, 9.71, 10.22)
    else {
      floor(x - 3.488, z, 2.734, 10.22)
      floor(x + 2.312, z, 5.086, 10.22)
      floor(x - 1.176, z - 4.056, 1.89, 2.108)
      floor(x - 1.176, z + 4.056, 1.89, 2.108)
    }
    g.box(j % 2 === 0 ? enamel : cream, [x, h - 0.31, z + 4.81], [10.22, 0.51, 0.39])
    if (j % 2 === 0) railing(g, [x - 4.68, h + 0.18, z + 5], [x + 4.68, h + 0.18, z + 5])
    if (j < stages) stair(g, x - 1.18, h + 0.18, z + (j % 2 ? 2.95 : -2.95), j % 2 ? -1 : 1)
  }
  g.box(blue, [x + 1.37, high * 0.5 + 1.72, z], [2.19, high + 2, 5.78], 0.26)
  for (let j = 0; j < 3; j++) {
    const side = x > 0 ? 1 : -1
    const a = x + side * (4.96 + j * 0.596)
    g.pipe(
      [aluminium, cream, oxide][j],
      [a, 0.38, z - 2],
      [a, high + 2.16 - j * 0.61, z - 2],
      0.26 - j * 0.035,
      12,
    )
    g.pipe(aluminium, [a, high + 2.16 - j * 0.61, z - 2], [x, high + 2.16 - j * 0.61, z - 2], 0.224)
    for (let i = 0; i < stages; i += 2) g.box(carbon, [a, 4.8 * i + 2, z - 2], [0.618, 0.22, 0.75])
  }
  const side = x > 0 ? -1 : 1
  const h = high + 1.67
  g.box(enamel, [x, h + 1.41, z], [10.03, 2.61, 10.24], 0.41)
  wall(g, tile.checker, x, h + 0.861, z + 5.14, 8.47, 0.759)
  wall(g, tile.number, x, h - 1.43, z + 5.26, 4.5, 3.55)
  g.face(tile.metal, x - 5.036, h + 1.36, z, 8.34, 1.721, -1)
  g.roof(tile.roof, x, h + 2.743, z, 9.48, 9.61)
  g.box(cream, [x + side * 3, h + 3.72, z + 2], [4.75, 2.39, 5], 0.17)
  wall(g, tile.windows, x + side * 3, h + 3.89, z + 4.518, 4.31, 1.44)
  g.face(tile.glazing, x + side * 5.391, h + 3.89, z + 2, 4.82, 1.44, side)
  searchlight(g, x, h + 1.65, z + 5.36, 1)
  g.pipe(steel, [x - side * 3, h + 2, z - 2], [x - side * 3, h + 10.77, z - 2], 0.161, 8, 0.067)
  g.pipe(cream, [x - side * 3, h + 7, z - 2], [x - side * 3, h + 8.8, z - 2], 0.22)
  beacon(g, x - side * 3, h + 10.77, z - 2)
  if (stages < 6) return
  const deck = h - 8.99
  for (const dz of [-1.54, 1.54]) {
    for (const dy of [0, 2.39])
      g.beam(enamel, [x, deck + dy, z + dz], [x + side * 19.6, deck + dy, z + dz], 0.43, 0.36)
    for (let j = 0; j < 10; j++) {
      const p = (k: number): V => [x + side * k * 1.96, deck + (k % 2) * 2.39, z + dz]
      g.beam(cream, p(j), p(j + 1), 0.196)
    }
    g.pipe(carbon, [x, deck - 0.46, z + dz], [x + side * 18, deck - 0.46, z + dz], 0.278)
    g.beam(steel, [x, deck + 8, z + dz], [x + side * 14, deck + 2.39, z + dz], 0.089)
  }
  g.box(carbon, [x + side * 9.7, deck, z], [19.4, 0.317, 3.51])
  g.roof(tile.grid, x + side * 9.7, deck + 0.176, z, 19.31, 3.29)
  g.box(oxide, [x + side * 19.15, deck + 0.6, z], [2.4, 4.37, 4.44], 0.26)
  g.face(tile.shutter, x + side * 20.38, deck + 0.6, z, 3.83, 2.48, side)
  for (let i = 0; i < 4; i++)
    g.pipe(
      carbon,
      [x + side * 19.14, deck - 0.3, z - 1.27 + 0.83 * i],
      [x + side * 19.14, deck - 3.2 - i * 0.73, z - 1.27 + 0.83 * i],
      0.191,
      8,
    )
  beacon(g, x + side * 19.1, deck + 2.786, z)
}

function cylinder(g: Works, x: number, z: number, r: number, h: number, pigment: number) {
  g.pipe(concrete, [x, -0.49, z], [x, 0.53, z], r + 1.29, 32)
  g.pipe(carbon, [x, 0.53, z], [x, 1.54, z], r + 0.62, 28)
  const at: V = [x, 0, z]
  const profile: [number, number][] = [
    [0.93, 0],
    [0.93, r * 0.93],
    [1.89, r],
  ]
  for (let j = 0; j <= 15; j++) {
    const a = (j * Math.PI) / 30
    profile.push([h + r * 0.613 * Math.sin(a), j === 15 ? 0 : r * Math.cos(a)])
  }
  g.g.turn(coat(pigment), at, profile, 36, up)
  for (const k of [2, h * 0.43, h * 0.67, h - 0.273]) {
    g.g.band(
      coat(k === 2 ? steel : k === h - 0.273 ? enamel : aluminium),
      at,
      k,
      k + (k === h - 0.273 ? 0.847 : 0.21),
      r + 0.124,
      r - 0.09,
      0,
      32,
      up,
    )
  }
  for (let i = 0; i < 14; i++) {
    const angle = (tau * i) / 14,
      u = (r + 0.059) * Math.cos(angle),
      v = (r + 0.059) * Math.sin(angle)
    g.box(i % 3 === 0 ? zinc : cream, [x + u, h * 0.55, z + v], [0.094, h * 0.858, 0.108])
  }
  const y = h + r * 0.614
  g.pipe(blue, [x, y - 0.31, z], [x, y + 0.73, z], r * 0.22, 17)
  g.pipe(zinc, [x, y + 0.73, z], [x, y + 1.91, z], 0.53, 12)
  for (let j = 0; j < 2; j++) {
    const a = x + (j === 0 ? 0.68 : -0.68),
      b = z + r + 0.67
    g.pipe(j ? steel : oxide, [a, 0.81, b], [a, h + 0.72, b], 0.199, 8)
    g.pipe(steel, [a, h + 0.72, b], [a, y + 0.13, z + 0.21], 0.158, 8)
  }
  // Pressure dome access platform, sprung handrail and isolation valve.
  const rail = r * 0.467
  g.pipe(steel, [x, y - 0.33, z], [x, y + 0.13, z], rail, 24)
  for (let k = 0; k < 16; k++) {
    const point = (j: number, h: number): V => [
      x + rail * Math.cos((tau * j) / 16),
      h,
      z + rail * Math.sin((tau * j) / 16),
    ]
    if (k === 7 || k === 8) continue
    g.beam(steel, point(k, y + 0.995), point(k + 1, y + 0.995), 0.081)
    if (!(k % 2)) g.beam(amber, point(k, y + 0.052), point(k, y + 0.997), 0.074)
  }
  g.pipe(steel, [x, y + 1.346, z], [x, y + 1.346, z - rail], 0.27, 10)
  g.pipe(oxide, [x, y + 1.346, z - rail], [x, y - 0.871, z - r * 0.813], 0.169, 9)
  g.pipe(steel, [x, y - 0.871, z - r * 0.813], [x, h - 1.43, z - r - 0.472], 0.168, 9)
  g.pipe(blue, [x, h - 1.43, z - r - 0.472], [x, 0.82, z - r - 0.472], 0.168, 9)
  const sx = x - r - 0.419
  for (const side of [-1, 1]) g.box(steel, [sx, h / 2 + 1, z + side * 0.584], [0.111, h, 0.111])
  for (let i = 0; i < h / 0.68; i++) g.box(steel, [sx, 1.11 + i * 0.68, z], [0.102, 0.086, 1.15])
  g.face(tile.number, x + r + 0.0897, h * 0.586, z, r * 0.81, r * 0.63, 1)
  for (const sz of [-0.584, 0.584])
    g.beam(steel, [sx, h + 1, z + sz], [x - rail, y + 0.095, z + sz], 0.133)
  for (let k = 0; k < 7; k++) {
    const t = k / 7,
      u = sx + (x - rail - sx) * t
    g.box(zinc, [u, h + 1 + (y - h - 0.905) * t, z], [0.113, 0.119, 1.167])
  }
}

export function storage(g: Works) {
  g.box(steel, [94, 0.044, 64], [62, 0.129, 71], 0.378)
  g.roof(tile.deck, 94, 0.12, 64, 61.6, 70.64)
  for (const s of [-1, 1]) {
    g.box(concrete, [94, 0.64, 64 + s * 35], [62, 1.48, 0.847])
    g.box(concrete, [94 + s * 31, 0.64, 64], [0.874, 1.48, 70])
  }
  cylinder(g, 80, 47, 8.9, 24, cream)
  cylinder(g, 107, 46, 7.1, 18, zinc)
  cylinder(g, 79, 75, 6.73, 16, 0x87938e)
  // Two horizontal vacuum-jacketed trailers on independent saddle frames.
  for (let j = 0; j < 2; j++) {
    const x = 98 + 12 * j
    for (const z of [68, 85]) {
      g.box(blue, [x, 2.37, z], [9.411, 4.826, 2.09], 0.34)
      wall(g, tile.checker, x, 1.56, z + 1.09, 8.82, 1.621)
    }
    g.g.turn(
      coat(j ? cream : zinc),
      [x, 6.25, 75],
      [
        [-16, 0],
        [-15, 2.36],
        [-13.1, 4.16],
        [-11.9, 4.34],
        [11.9, 4.34],
        [13.1, 4.16],
        [15, 2.36],
        [16, 0],
      ],
      26,
      along([0, 0, 0], [0, 0, 1]),
    )
    for (let i = 0; i < 5; i++) {
      const z = 65 + i * 5
      g.pipe(i % 2 ? oxide : steel, [x, 6.25, z - 0.197], [x, 6.25, z + 0.197], 4.436, 24)
    }
    g.pipe(blue, [x, 6.25, 91], [x, 6.25, 94], 0.387, 12)
    g.pipe(blue, [x, 6.25, 94], [x, 0.86, 94], 0.387, 12)
  }
  for (const z of [32, 59, 94])
    for (let i = 0; i < 3; i++) {
      const y = 1.44 + i * 0.83
      g.pipe([zinc, blue, enamel][i], [65, y, z], [123, y, z], 0.327, 10)
      for (let k = 0; k < 6; k++) g.pipe(carbon, [68 + k * 9, y, z], [68.47 + k * 9, y, z], 0.386, 10)
    }
  for (const z of [32, 59, 94])
    for (let i = 0; i < 6; i++) {
      const x = 68 + 9 * i
      g.box(carbon, [x, 1.52, z], [0.21, 3.19, 1.42])
      g.box(concrete, [x, 0.224, z], [0.721, 0.418, 1.816])
    }
  for (let j = 0; j < 3; j++) {
    const x = 47 + j * 1.43
    g.pipe([silver, cream, amber][j], [x, 1.03, 23], [x, 1.03, 56], 0.418)
    g.pipe([silver, cream, amber][j], [x, 1.03, 56], [69, 1.03, 56], 0.418)
  }
  for (let i = 0; i < 5; i++) g.box(steel, [48.43, 0.47, 24.6 + i * 6.149], [4.82, 1.12, 0.323])
}
const silver = 0xabb3b0

export function radar(g: Works, x: number, z: number) {
  g.pipe(concrete, [x, -0.3, z], [x, 0.75, z], 11.88, 26)
  g.pipe(steel, [x, 0.75, z], [x, 2, z], 8.582, 24, 6.322)
  g.pipe(blue, [x, 2, z], [x, 8, z], 6.55, 24, 4.72)
  g.pipe(cream, [x, 8, z], [x, 9.53, z], 5.39, 24)
  // Elevation bearing behind the reflector. The focus follows the same
  // parabolic section as the bowl and all supporting ribs stay behind it.
  const axes = along([0, 0, 0], [0.61, 0.535, 0.61])
  const hub: V = [x + 6 * axes[0][0], 14 + 6 * axes[0][1], z + 6 * axes[0][2]]
  const focus = 8.86
  const curve = (r: number) => -2.7 + (r * r) / (4 * focus)
  const profile: [number, number][] = []
  for (let k = 0; k <= 14; k++) {
    const r = (k * 15) / 14
    profile.push([curve(r), r])
  }
  for (let k = 14; k >= 0; k--) {
    const r = (k * 15) / 14
    profile.push([curve(r) + 0.174, r])
  }
  g.g.turn(coat(cream), hub, profile, 64, axes)
  const at = (d: number, r: number, a: number): V =>
    hub.map(
      (v, i) => v + d * axes[0][i] + r * (axes[1][i] * Math.cos(a) + axes[2][i] * Math.sin(a)),
    ) as V
  for (let j = 0; j < 16; j++) {
    const a = (j * tau) / 16
    for (let k = 0; k < 4; k++) {
      const r = 3 + 3 * k
      g.beam(steel, at(curve(r) - 0.197, r, a), at(curve(r + 3) - 0.197, r + 3, a), 0.263)
      g.beam(
        zinc,
        at(curve(r + 3) - 0.197, r + 3, a),
        at(curve(r + 3) - 0.197, r + 3, a + tau / 16),
        0.186,
      )
    }
    if (j % 4 === 0) g.pipe(ink, at(curve(15) + 0.076, 14.991, a), at(focus - 2.7, 0, a), 0.094)
    if (j % 2 === 0) g.beam(blue, at(-4.346, 2.12, a), at(curve(9) - 0.196, 9, a), 0.231)
  }
  g.pipe(enamel, at(focus - 3.8, 0, 0), at(focus - 1.73, 0, 0), 0.793, 14, 0.484)
  g.pipe(night, at(-6.13, 0, 0), at(-2.35, 0, 0), 2.538, 28, 3.06)
  g.pipe(steel, at(-6, -4.95, tau / 4), at(-6, 4.95, tau / 4), 1.45, 20)
  for (const side of [-1, 1]) {
    const bearing = at(-6, side * 3.97, tau / 4)
    g.beam(blue, [bearing[0], 8.532, bearing[2]], bearing, 1.84, 2.47)
    g.pipe(oxide, at(-6, side * 4.74, tau / 4), at(-6, side * 5.11, tau / 4), 1.629, 20)
    g.pipe(cream, at(-6, side * 5.11, tau / 4), at(-6, side * 5.37, tau / 4), 0.913, 20)
  }
  g.box(glass, [x, 6.83, z + 5.715], [4.74, 1.26, 0.823])
}
