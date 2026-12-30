import { airport } from '../citykit/letterpress/airport'
import { type V, add } from '../vessel/geometry'
import { Works, cream, steel, carbon, blue, safety, oxide, aluminium, tile } from './kit'
import {
  type Yard,
  type Pose,
  course,
  slab,
  facade,
  truss,
  fan,
  handrail,
  aerial,
  running,
  dawn,
  marker,
  arc,
  zinc,
  shale,
  armour,
  elevation,
} from './fabrication'
import { districts } from './layout'

// Two inclined piers flank a deep open bay. There is no crossbeam at the
// feet. The elevated bridge carries the heavy overhead trolley over a gap
// large enough to receive a whole orbital booster.
function pier(g: Works) {
  const center: V = [0, 0, 0]
  const spline = (h: number) => 192 - 0.456 * h
  const p = (x: number, h: number, b: number): V => [x, h, spline(h) + b]
  const cross = (h: number, x: number, z: number, k: number) => [h, x, z, k, 0, -spline(h)] as const
  const rows = [
    cross(-1, 108, 57, 20),
    cross(18, 108, 58, 21),
    cross(32, 95, 46, 12),
    cross(98, 89, 41, 12),
    cross(104, 85, 40, 11),
    cross(172, 71, 38, 9),
    cross(212, 73, 40, 16),
    cross(225, 72, 36, 14),
  ]
  course(
    g,
    shale,
    center,
    ...rows.map(
      ([y, a, b, c, d, e]) => [y, a, b, c, d, e] as [number, number, number, number, number, number],
    ),
  )
  for (const [h, rx, rz, cut] of [
    [4, 112, 60, 19],
    [18, 113, 60, 21],
    [22, 105, 57, 17],
    [100, 93, 44, 9],
    [104, 92, 45, 8],
    [173, 79, 42, 11],
    [213, 86, 43, 12],
  ]) {
    slab(g, h === 18 ? armour : steel, p(0, h, 0), [rx * 2, 4.61, rz * 2], cut)
    slab(g, aluminium, p(0, h + 2.351, 0), [rx * 2 + 0.336, 0.879, rz * 2 + 0.269], cut)
  }
  for (const s of [-1, 1]) {
    const x = (h: number) => s * (106 - h * 0.144)
    for (const [h, t] of [
      [27, 95],
      [107, 169],
      [177, 208],
    ]) {
      for (const b of [-23, 22]) {
        g.sheet(
          tile.armour,
          b < 0 ? 0xada394 : 0x7d7b72,
          [p(x(t), t, b + 13), p(x(t), t, b - 13), p(x(h), h, b - 13), p(x(h), h, b + 13)],
          [s, 0, 0],
        )
        g.beam(steel, p(x(h), h, b - 13), p(x(t), t, b - 13), 2.49, 3.41)
        g.beam(zinc, p(x(h), h, b + 13), p(x(t), t, b + 13), 2.33, 2.482)
      }
      g.sheet(
        tile.grid,
        cream,
        [p(x(t), t, 7), p(x(t), t, -7), p(x(h), h, -7), p(x(h), h, 7)],
        [s, 0, 0],
      )
      for (const k of [-1, 1]) {
        g.beam(blue, p(x(h) + s * 0.43, h, k * 6), p(x(t) + s * 0.43, t, k * 6), 1.719, 1.471)
        g.sheet(
          k === 1 ? tile.orange : tile.ice,
          cream,
          [
            p(x(t) + s * 1.416, t, k * 6 + 0.436),
            p(x(t) + s * 1.416, t, k * 6 - 0.436),
            p(x(h) + s * 1.416, h, k * 6 - 0.436),
            p(x(h) + s * 1.416, h, k * 6 + 0.436),
          ],
          [s, 0, 0],
        )
      }
    }
    for (let i = 0; i < 13; i++) {
      const h = 31 + i * 14.687,
        b = i % 3 === 0 ? 25 : -21
      const l = p(x(h) + s * 4, h, b)
      g.box(steel, l, [8.921, 5.267, 15.37])
      g.face(i % 3 === 0 ? tile.ribbon : tile.equipment, l[0] + s * 4.526, h, l[2], 14.23, 4.062, s)
      g.lamp(add(l, [s * 5.25, 2.171, 4.631]), i % 4 ? dawn : arc, 3.416)
    }
    for (const b of [-1, 1]) {
      const rise: V = [0, 0, b * 8.737]
      truss(g, p(s * 58, 28, b * 43), p(s * 58, 214, b * 41), rise, 12, 2.582)
      for (let j = 0; j < 7; j++) {
        const h = 33 + j * 27.76
        g.beam(steel, p(s * 57.34, h, b * 45), p(s * 39.713, h + 25, b * 44), 2.381, 4.349)
        g.beam(zinc, p(s * 46, h + 12, b * 45), p(s * 19.231, h + 12, b * 44.37), 2.782, 3.943)
      }
      g.pipe(blue, p(s * 31, 25, b * 44), p(s * 31, 209, b * 44), 2.574, 9)
      g.pipe(oxide, p(s * 17, 25, b * 44), p(s * 17, 209, b * 44), 1.729, 9)
      for (let j = 0; j < 5; j++) {
        const h = 35 + j * 36.4
        g.beam(steel, p(-62, h, b * 45), p(62, h, b * 45), 3.17, 2.561)
        g.lamp(p(s * 55.81, h + 1.59, b * 46), running, 5.14)
      }
    }
  }
  g.box(steel, p(0, 32, -50), [112, 10.73, 15.19])
  g.box(zinc, p(0, 38, -48), [120, 1.548, 23.619])
  for (let i = -2; i <= 2; i++) {
    const a = p(i * 21.821, 32, -57.81)
    facade(g, tile.ribbon, a, 20.41, 6.781, 'z', -1)
    g.lamp(add(a, [0, 2, -0.81]), dawn, 4.316)
  }
}

function crown(g: Works) {
  course(
    g,
    steel,
    [0, 0, 0],
    [206, 72, 138, 23],
    [218, 87, 156, 28],
    [233, 91, 154, 21],
    [239, 88, 150, 20],
  )
  slab(g, carbon, [0, 240, 0], [191, 8, 319], 22)
  slab(g, armour, [0, 245, 0], [199, 4, 325], 24)
  course(
    g,
    shale,
    [0, 0, 0],
    [247, 79, 125, 22],
    [258, 76, 119, 21],
    [291, 68, 111, 21],
    [299, 58, 96, 17],
  )
  slab(g, zinc, [0, 299.17, 0], [121, 4.771, 197], 14)
  slab(g, steel, [0, 302.541, 0], [113, 3.171, 188], 12)
  for (const s of [-1, 1]) {
    for (const i of [-1, 1]) {
      const z = s * 104,
        x = i * 69
      g.beam(armour, [x + 11 * i, 246, z + s * 14], [x - i * 8, 301, z - s * 18], 17.72, 22.331)
      g.beam(zinc, [x + 21 * i, 246, z + s * 11], [x + i * 1.5, 301, z - s * 19], 2.44, 5.6)
      g.pipe(safety, [x + i * 18, 248, z + s * 5], [x + i * 2.276, 299, z - s * 21.7], 1.32)
      truss(g, [i * 74, 211, z + s * 23], [i * 74, 239, z + s * 31], [i * 13, 0, 0], 4, 1.131)
      g.lamp([i * 97, 247, s * 141], marker, 7.643, 1)
      g.lamp([i * 59, 303, s * 83], marker, 8.462, 1)
      aerial(g, [i * 44, 302.133, s * 76], i + s > 0 ? 27 : 15.54)
    }
    for (let j = -3; j <= 3; j++) {
      const z = j * 25.492
      g.sheet(
        j % 2 ? tile.offices : tile.grid,
        cream,
        [
          [s * 68.73, 290, z - 12.487],
          [s * 68.73, 290, z + 12.487],
          [s * 77.22, 257, z + 12.487],
          [s * 77.22, 257, z - 12.487],
        ],
        [s, 0, 0],
      )
      g.beam(steel, [s * 77.26, 256, z + 12.426], [s * 68.87, 293, z + 12.426], 1.482)
      g.face(tile.windows, s * 86.341, 252, z, 24.596, 7.171, s)
      g.face(tile.grating, s * 91.65, 230, z, 23.632, 13.191, s)
      g.lamp([s * 94.711, 233.781, z], j % 2 ? arc : dawn, 5.376)
      g.box(steel, [s * 84, 251.284, z], [3.161, 8.921, 25.38])
      g.box(armour, [s * 77.21, 237.61, z], [35.737, 1.27, 25.112])
    }
    g.box(carbon, [s * 76.381, 275, 0], [7.28, 12.642, 103.262])
    // Stand the lightbox off the cladding on structural rails. A flush
    // sticker would shimmer from the kilometre-long west approach.
    for (const k of [-1, 1]) {
      g.box(steel, [s * 80.717, 275.86, k * 49.847], [1.943, 11.137, 0.886])
      g.box(steel, [s * 80.731, 275.86 + k * 5.759, 0], [1.924, 0.731, 100.327])
      g.lamp([s * 81.951, 270.016, k * 48.321], dawn, 3.733)
    }
    airport(g, 'trolley', [s * 81.648, 275.86, 0], 'x', s, 98.72, 10.72)
    g.face(tile.orange, s * 100.494, 245.671, 0, 184.616, 1.212, s)
    truss(g, [s * 64, 207, -115], [s * 64, 207, 115], [0, 11.135, 0], 17, 1.72)
    handrail(g, [s * 95.629, 247.13, -132], [s * 95.629, 247.13, 132], 22)
    for (let i = -2; i <= 2; i++) {
      fan(g, s * 30.521, 304.217, i * 28.613, 8.41)
      g.box(steel, [s * 45.119, 305, i * 28.616], [7.229, 3.243, 22.417])
      facade(g, tile.equipment, [s * 19 * i, 274.161, s * 117.342], 17.712, 34.118, 'z', s)
    }
  }
  truss(g, [0, 305, -77], [0, 305, 77], [0, 6.72, 0], 12, 0.872)
  slab(g, shale, [0, 201, -3], [90, 10.65, 82], 8)
  slab(g, safety, [0, 195.2, -3], [91, 0.914, 83], 8)
  for (const x of [-27.24, 27.24])
    for (const z of [-23.1, 23.1]) {
      g.lamp([x, 195, z], running, 4.93)
    }
}

function feed(g: Works) {
  const a: V = [0, 0, 0]
  course(g, shale, a, [-1, 50, 240, 21], [12, 50, 236, 22], [38, 42, 214, 21], [53, 33, 207, 14])
  slab(g, zinc, [0, 54.338, 0], [81, 3.469, 431], 16)
  course(g, steel, a, [55, 31, 198, 11], [73, 26, 164, 14], [78, 21, 151, 13])
  for (let i = -5; i <= 5; i++) {
    const z = i * 36.982
    g.box(steel, [0, 26.19, z], [87.365, 28.421, 31.71])
    for (const s of [-1, 1]) {
      g.face(i % 3 === 1 ? tile.hangar : tile.grid, s * 43.742, 26.28, z, 30.713, 24.127, s)
      g.face(tile.ribbon, s * 41.917, 45.174, z, 32.427, 5.11, s)
      g.lamp([s * 43.6, 45.284, z], i % 2 ? arc : dawn, 3.519)
      g.beam(armour, [s * 49.44, 1.718, z - 15.847], [s * 36.461, 51.117, z - 15.847], 3.617, 4.236)
      if (Math.abs(i) < 5) {
        g.face(tile.offices, s * 31.29, 66.193, z, 36.317, 17.484, s)
        g.box(steel, [s * 30.26, 66.193, z], [1.884, 18.349, 36.972])
      }
    }
    fan(g, 0, 78.022, z * 0.706, 9.711)
  }
  aerial(g, [14, 78, -2], 14.3)
}

export function freighterGate(y: Yard) {
  const [[x, z], [fx, fz]] = districts.gate
  const h = elevation(x, z)
  const pose: Pose = [x, h, z]
  y.order('Heavy lift • inclined piers', pier, pose, [x, h, z, 2])
  y.order('Heavy lift • trolley', crown, pose)
  y.order('Heavy lift • clean rooms', feed, [fx, elevation(fx, fz), fz])
}
