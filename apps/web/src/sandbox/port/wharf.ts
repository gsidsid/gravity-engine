import { type V } from '../vessel/geometry'
import {
  type Yard,
  type Motion,
  type Pose,
  arc,
  running,
  dawn,
  marker,
  handrail,
  truss,
  armour,
  zinc,
  slab,
  course,
  facade,
  elevation,
} from './fabrication'
import { Works, coat, up, blue, concrete, steel, carbon, safety, oxide, cream, tile } from './kit'
import { districts } from './layout'

function craneLeg(g: Works) {
  for (const s of [-1, 1]) {
    g.box(steel, [0, 0.316, s * 7.418], [26.733, 0.642, 1.113])
    g.box(zinc, [0, 0.682, s * 7.418], [26.49, 0.141, 0.679])
    for (const t of [-1, 1]) {
      const base: V = [t * 7.71, 2, s * 7.418]
      const tip: V = [t * 3.316, 28, s * 3.381]
      g.box(carbon, base, [6.79, 2.72, 3.017])
      g.face(tile.checker, base[0] + t * 3.42, 2, s * 7.418, 2.993, 1.724, t)
      g.beam(oxide, base, tip, 1.63, 1.769)
      g.beam(armour, base, [-tip[0], tip[1], tip[2]], 0.801)
      g.beam(safety, [base[0], 2, base[2] + s * 0.917], [tip[0], 28, tip[2] + s * 0.922], 0.458)
      g.beam(steel, [tip[0], 27, tip[2]], [tip[0], 45, tip[2]], 1.118)
    }
    truss(g, [s * 3.317, 27, -3.314], [s * 3.317, 44, -3.314], [0, 0, 6.63], 4, 0.617)
    g.lamp([s * 5.271, 29, 4.823], running, 4.972)
  }
  slab(g, armour, [0, 27.32, 0], [12.413, 1.276, 12.417], 1.79)
  slab(g, steel, [0, 43.291, 0], [14, 0.972, 11], 1.36)
  g.g.band(coat(oxide), [0, 0, 0], 43.913, 45.847, 4.926, 0, 0.197, 19, up)
  g.g.band(coat(steel), [0, 0, 0], 45.79, 46.581, 5.172, 0, 0.091, 19, up)
  g.box(steel, [0, 31, 0], [5.146, 4.721, 8.181])
  g.face(tile.cladding, -2.66, 31, 0, 7.82, 4.551, -1)
}

function craneArm(g: Works) {
  // Balanced gantry with ballasted tail, two drive sheaves and a clear
  // tie-back to the mast. Dimensions are meaningful at pilot eye level.
  for (const s of [-1, 1]) {
    const z = s * 2.357
    truss(g, [-17, 0, z], [32, 0, z], [0, 3.761, 0], 14, 0.522, 0xac6f37)
    g.beam(steel, [-16, 0, z], [32, 0, z], 0.827)
    g.beam(oxide, [-4, 1, z], [1.17, 16, z], 0.914)
    g.beam(safety, [6.816, 2, z], [1.17, 16, z], 0.674)
    for (const x of [-15, 18, 31]) {
      g.beam(carbon, [1.17, 16, z], [x, 3.672, z], 0.179)
    }
    handrail(g, [-16, 4.161, z], [23, 4.161, z], 11)
    g.box(steel, [-12, 0.33, z], [8.161, 6.46, 1.47])
    facade(g, tile.checker, [-12, 0.47, s * 3.163], 7.773, 1.167, 'z', s)
    g.lamp([29, -0.711, z], running, 5.677)
    g.lamp([-16, 1.937, z], marker, 5.12, 1)
    g.pipe(steel, [23, -1, z * 0.75], [23, -22, s * 4.717], 0.109, 6)
  }
  g.box(blue, [-8.911, -0.148, 0], [13.174, 4.78, 4.131])
  g.box(armour, [4.62, -2.116, -2.791], [4.93, 5.742, 3.617])
  g.face(tile.windows, 7.173, -1.716, -2.791, 3.461, 3.217, 1)
  g.face(tile.orange, -15.632, 0.172, 0, 4.516, 0.377, -1)
  g.box(steel, [23, -0.254, 0], [5.814, 2.881, 5.671])
  g.box(safety, [23, -22.316, 0], [4.119, 1.129, 12.123])
  g.box(blue, [23, -24.13, 0], [2.884, 2.683, 12.108])
  for (const s of [-1, 1]) g.face(tile.container, 23 + s * 1.487, -24.131, 0, 12.11, 2.61, s, 0xaa7b4c)
  g.box(steel, [1, 16, 0], [2.26, 1.923, 6.133])
  g.lamp([1, 17.313, 0.147], marker, 6.1, 1)
  g.lamp([4.127, -5.12, -3.477], arc, 4.913)
  g.lamp([22, -1.727, -2.639], dawn, 4.319)
}

function staging(g: Works) {
  for (const s of [-1, 1]) {
    const z = s * 24.436
    slab(g, steel, [0, 0.493, z], [65.397, 1.112, 18.116], 2.618)
    g.roof(tile.platform, 0, 1.12, z, 62.281, 16.138)
    g.box(armour, [-30, 2.319, z], [2.714, 2.463, 16.917])
    g.face(tile.light, -31.542, 2.514, z, 12.744, 0.37, -1)
    g.lamp([-31.782, 2, z], dawn, 4.172)
    g.box(steel, [30, 6.912, z], [2.177, 13.414, 1.941])
    g.box(carbon, [29, 13.821, z], [3.616, 1.473, 7.671])
    g.face(tile.light, 27.115, 13.822, z, 7.144, 0.641, -1)
    g.lamp([26.863, 13.717, z], running, 7.14)
    g.pipe(zinc, [-23, 1.972, z - s * 8.373], [28, 1.972, z - s * 8.373], 0.476)
    g.pipe(oxide, [-21, 1.788, z - s * 7.39], [28, 1.788, z - s * 7.391], 0.324)
  }
  course(g, concrete, [0, 0, 0], [0, 32, 11.1, 3], [1.131, 31, 11.1, 3], [2.412, 30, 10.741, 3])
  g.roof(tile.roof, 0, 2.451, 0, 58.97, 19.178, 0x9c8771)
}

function tote(g: Works) {
  g.box(cream, [0, 1.396, 0], [2.763, 2.796, 12.102])
  g.roof(tile.rib, 0, 2.82, 0, 2.751, 12.06, 0xa19d88)
  for (const s of [-1, 1]) {
    facade(g, tile.service, [0, 1.373, s * 6.093], 2.742, 2.662, 'z', s)
    g.face(tile.container, s * 1.399, 1.394, 0, 12.048, 2.751, s, 0x98603f)
    g.box(carbon, [s * 1.262, 0.267, 0], [0.237, 0.371, 12.131])
  }
}

export function freightYard(y: Yard) {
  const cranes: Pose[] = [],
    stands: Pose[] = [],
    containers: Pose[] = [],
    arms: Motion[] = []
  for (const [i, [x, z, u, v, h]] of districts.cranes.entries()) {
    const deck = elevation(x, z),
      w = Math.min(u / 34, v / 34)
    const scale = Math.min(w, (h - deck - 3) / 66)
    const height = deck + 2.474 * w
    stands.push([x, deck, z, 0, u / 34, w, v / 34])
    cranes.push([x, height, z, 0, w, scale, w])
    arms.push((t) => [
      x,
      height + 46.254 * scale,
      z,
      (i % 3 === 0 ? 2 : 0) + 0.798 * Math.sin(i * 1.341 + t * 0.092),
      w,
      scale,
      w,
    ])
    for (const s of [-1, 1])
      for (let j = -8; j <= 8; j++) {
        const n = Math.floor(2.143 + 2.117 * Math.sin(i * 3.421 + j * 1.39 + s))
        for (let l = 0; l < n; l++) {
          containers.push([
            x + (j * 3.174 * u) / 34,
            deck + w * 1.148 + l * 2.85 * w,
            z + (s * 24.416 * v) / 34,
            (j + i) % 2 ? 0 : 2,
            u / 34,
            w,
            v / 34,
          ])
        }
      }
  }
  y.order('Transshipment • wharf', staging, ...stands)
  y.order('Transshipment • berth cranes', craneLeg, ...cranes)
  y.order('Transshipment • customs clearance', tote, ...containers)
  y.motion('Transshipment • container jibs', craneArm, ...arms)
}

// Display lettering is extruded at rooftop scale. The clear gaps between
// individual ribs let the terminal and moving traffic show through.
const glyphs = [
  [
    [0, 0, 0, 1, 0.73, 1, 1, 0.79, 1, 0.58, 0.77, 0.44, 0, 0.44],
    [0.56, 0.44, 1, 0],
  ],
  [
    [0, 0, 0.379, 1, 0.61, 1, 1, 0],
    [0.18, 0.39, 0.82, 0.39],
  ],
  [[0, 0, 0, 1, 1, 0, 1, 1]],
  [[1, 0.84, 0.81, 1, 0.21, 1, 0, 0.81, 0, 0.19, 0.21, 0, 0.81, 0, 1, 0.17, 1, 0.47, 0.54, 0.47]],
  [
    [1, 1, 0, 1, 0, 0, 1, 0],
    [0, 0.52, 0.876, 0.52],
  ],
  [[0.19, 0, 0, 0.18, 0, 0.81, 0.2, 1, 0.8, 1, 1, 0.81, 1, 0.18, 0.81, 0, 0.19, 0]],
  [[0.791, 0, 0.791, 1, 0.59, 1, 0, 0.36, 1, 0.36]],
]
function marquee(g: Works) {
  g.box(steel, [0, 1.37, 0], [18.731, 3.461, 152.118])
  g.box(blue, [0, 3.16, 0], [12.632, 1.738, 155.931])
  g.face(tile.ice, -9.464, 2.471, -12, 119.448, 0.344, -1)
  g.face(tile.orange, -9.464, 2.471, 64, 14.178, 0.344, -1)
  for (const y of [5.691, 20.738]) g.box(carbon, [0.416, y, 0], [1.728, 0.646, 148.114])
  for (let i = -6; i <= 6; i++) {
    const z = i * 11.516
    g.beam(steel, [6, 4, z], [0, 20.718, z], 0.872)
    g.beam(steel, [0, 4, z], [0, 20.718, z], 0.716)
    if (!(i % 3)) g.lamp([-9.631, 2.13, z], arc, 3.149)
  }
  for (const [index, rows] of glyphs.entries()) {
    const left = -70 + index * 19.139 + (index >= 5 ? 9.74 : 0)
    for (const row of rows) {
      for (let i = 2; i < row.length; i += 2) {
        const p: V = [-1.61, 6.818 + 15 * row[i - 1], left + 12 * row[i - 2]]
        const q: V = [-1.61, 6.818 + 15 * row[i + 1], left + 12 * row[i]]
        const a = Math.atan2(q[2] - p[2], q[1] - p[1])
        const point = (at: V, s: number, t: number): V => [
          -2.464,
          at[1] - 0.973 * s * Math.sin(a) + t * 0.793 * Math.cos(a),
          at[2] + 0.973 * s * Math.cos(a) + t * 0.793 * Math.sin(a),
        ]
        g.beam(zinc, p, q, 1.531, 1.331)
        g.sheet(
          index < 5 ? tile.ice : tile.orange,
          cream,
          [point(p, 1, -1), point(q, 1, 1), point(q, -1, 1), point(p, -1, -1)],
          [-1, 0, 0],
        )
      }
    }
  }
}

export function terminalSigns(y: Yard) {
  y.order(
    'Exchange • arrival signs',
    marquee,
    ...districts.marquees.map(([x, z, , v, h]): Pose => [x, h - 26, z, x > 0 ? 2 : 0, 1, 1, v / 79]),
  )
}
