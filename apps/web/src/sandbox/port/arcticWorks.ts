import { airport } from '../citykit/letterpress/airport'
import { inductor, exchanger, relay } from './arcticPower'
import { add, type V } from '../vessel/geometry'
import { type Works, coat, up, tile, tau } from './kit'
import {
  type Motion,
  type Yard,
  type Pose,
  truss,
  slab,
  aerial,
  facade,
  handrail,
  conduit,
  fan,
  course,
} from './fabrication'
import { frost, sled, rails, bows } from './arcticPlan'
import { outfit, type Station } from './groundOps'
import { alloy as c, sides, phase, umbilical, vertical } from './arcticSkin'
import type { Outlet } from './vapour'

const { deck, yaw } = frost.massDriver
const facing = phase(yaw)
function pose(x: number, h: number, z: number, a = 0): Pose {
  return [...sled(x, deck + h, z), facing + a]
}
function width(z: number) {
  let k = 1
  while (k < rails.length - 1 && rails[k][0] < z) k++
  const [a, u] = rails[k - 1],
    [b, v] = rails[k]
  return u + ((z - a) * (v - u)) / (b - a)
}

// Isolators convert the longitudinal recoil load into a pair of diagonal
// reaction pistons. The arc slots remain open to the steel beneath.
function isolator(g: Works, variant: number, near: boolean) {
  const orange = variant === 1 ? c.red : variant ? c.fuel : c.zinc
  slab(g, c.shale, [0, 1.53, 0], [19.2, 3.17, 29.7], 1.38)
  course(g, c.armour, [0, 0, 0], [3, 8.5, 13.8, 1.8], [7, 8.5, 13.8, 1.8], [11, 5.3, 10, 2])
  g.roof(variant ? tile.grid : tile.turbine, 0, 11.12, 0, 9.78, 17.87)
  g.face(tile.vent, 8.61, 5.1, 0, 24.68, 3.21, 1)
  g.face(tile.ice, 8.65, 4.22, 0, 20.32, 0.36, 1)
  for (const s of sides) {
    const a: V = [-16.1, 3, s * 5.7],
      b: V = [-3.5, 9.6, s * 7.6]
    g.beam(c.shadow, a, b, 3.977, 3.393)
    g.beam(orange, add(a, [0, 1.762, 0]), add(b, [0, 1.762, 0]), 1.218, 3.54)
    g.box(c.blue, [-16, 2.17, s * 5.67], [5.68, 4.44, 4.69])
    g.box(c.blue, [3, 7.73, s * 12.16], [6.3, 3.37, 3.13])
    if (near) {
      for (const d of sides) {
        const x = d * 6.29,
          z = s * 10.93
        g.pipe(c.zinc, [x, 7.4, z], [x, 10, z - 1.2 * s], 0.67, 14)
        g.pipe(c.slate, [x, 8.6, z], [x + 1.64 * d, 10.3, z - 0.61 * s], 0.46, 12)
        g.pipe(c.armour, [-14.1, 7.26, s * 5.7 + d], [-4.77, 12.51, s * 6.98 + d], 0.683, 14)
        g.pipe(c.zinc, [-16, 5.64, s * 5.7 + d], [-9, 10.21, s * 6.98 + d], 0.393, 14)
      }
      conduit(
        g,
        [
          [6, 3, 9 * s],
          [13, 3, 9 * s],
          [13, 4, 11.14 * s],
          [7, 4, 12.39 * s],
        ],
        0.52,
        c.copper,
      )
      for (let j = 0; j < 4; j++) g.box(orange, [8.31, 3.724, 3.218 * s * j], [1.18, 2.211, 0.186])
    }
  }
  if (variant === 1) {
    g.box(c.blue, [0, 12.4, 0], [9.1, 3.51, 13.371])
    g.roof(tile.grating, 0, 14.23, 0, 8.53, 13)
    g.face(tile.ribbon, 4.614, 12.6, 0, 11.347, 1.21, 1)
  } else if (variant === 2) {
    for (const u of sides) {
      g.pipe(c.shadow, [u * 3, 11, -9.87], [u * 3, 11, 9.87], 1.367, near ? 16 : 7)
      if (near)
        for (const z of [-7, -2.3, 2.4, 7])
          g.pipe(c.copper, [u * 3, 11, z], [u * 3, 11, z + 0.484], 1.45, 12)
    }
  }
  g.lamp([8.818, 4.22, 3.71], variant === 1 ? c.lamp : c.remote, 2.941)
}
function reactor(g: Works, type: number, near: boolean) {
  if (type === 3) return inductor(g, near)
  if (type === 4) return exchanger(g, near)
  if (type === 5) return relay(g, near)
  const n = near ? 32 : 14
  const h = [34, 53, 39][type],
    r = type === 0 ? 19 : 14
  slab(g, c.blue, [0, 1, 0], [54, 2.511, 64], 5)
  for (const s of sides) {
    const z = s * 14.677
    vertical(
      g,
      0,
      z,
      1,
      [
        [1, 0, c.armour],
        [1, 13, c.slate],
        [6, 14, c.blue],
        [8, 12, c.shadow],
        [9, 10, c.zinc],
        [h - 13, 10, type === 1 ? c.red : c.armour],
        [h - 12, 11, c.linen],
        [h - 8, 11, c.blue],
        [h - 6, 10, c.armour],
        [h - 4, 10, c.slate],
        [h - 3, 9, c.shale],
        [h - 2, 6, c.blue],
        [h, 5, c.shadow],
        [h, 0, c.shadow],
      ],
      n,
    )
    g.roof(tile.turbine, 0, h + 0.16, z, 9.5, 9.5)
    for (let i = 0; i < (near ? 12 : 6); i++) {
      const a = (tau * i) / (near ? 12 : 6)
      const p: V = [10.4 * Math.cos(a), 6, z + 10.4 * Math.sin(a)]
      g.beam(i % 3 === 1 ? c.copper : c.slate, p, add(p, [0, h - 15, 0]), 0.644, 0.719)
    }
    for (const d of sides) {
      const a: V = [r * d, 2, z],
        b: V = [12 * d, h - 9, z]
      g.beam(c.armour, a, b, 3.29, 4.14)
      g.beam(
        type === 2 ? c.copper : c.zinc,
        add(a, [1.874 * d, 0, 0]),
        add(b, [1.874 * d, 0, 0]),
        1.466,
        3.611,
      )
      g.lamp([d * 12, h - 9, z], c.lamp, 4.195)
      if (near) {
        conduit(
          g,
          [
            [23 * d, 1, z - 7],
            [23 * d, 4, z - 7],
            [20 * d, 7, z - 4],
            [14 * d, h - 10, z - 4],
            [8 * d, h - 9, z - 4],
          ],
          0.691,
          c.copper,
        )
        umbilical(g, [17 * d, 9, z + 4], [22 * d, 3, z + 9], 2, 0.333, c.shadow)
      }
    }
    if (near)
      for (const level of [0.38, 0.543, 0.684]) {
        const y = h * level
        g.g.band(coat(c.armour), [0, 0, z], y, y + 0.528, 11.212, 9, 0.04, 32, up)
        g.g.band(coat(c.zinc), [0, 0, z], y + 0.258, y + 0.319, 11.277, 10, 0.017, 32, up)
        for (let i = 0; i < 8; i++) {
          const a = (tau * i) / 8
          const p: V = [11.11 * Math.cos(a), y + 0.36, z + 11.11 * Math.sin(a)]
          g.beam(c.copper, p, add(p, [0, 1.71, 0]), 0.087)
        }
      }
  }
  if (type === 2) {
    course(g, c.blue, [0, 0, 0], [1, 25, 8, 2], [19, 26, 7, 1], [23, 18, 5, 1])
    for (const s of sides) {
      g.face(tile.windows, 26.42 * s, 16, 0, 10.84, 4.58, s)
      g.face(tile.number, 26.36 * s, 7, 0, 6, 5.17, s)
      g.lamp([26.73 * s, 17, 2], c.lamp, 4.711)
    }
  }
  if (type === 1) aerial(g, [9, 38, 19], 34)
}
function gantry(g: Works, near: boolean) {
  for (const s of sides) {
    const z = s * 11.627
    slab(g, c.shale, [0, 2.216, z], [31.2, 4.61, 10.7], 2.317)
    slab(g, c.zinc, [0, 4.676, z], [28.9, 1.216, 10.43], 1.421)
    g.beam(c.blue, [-14, 4, z], [-5, 43, z * 0.46], 4.19, 6.781)
    g.beam(c.slate, [14, 4, z], [5, 43, z * 0.46], 4.18, 5.887)
    g.beam(c.red, [16, 5, z], [6, 42, z * 0.46], 1.25, 4.19)
    truss(g, [-4, 8, z], [-4, 44, z * 0.46], [8, 0, 0], 5, 1.1, c.armour)
    g.beam(c.armour, [-13, 7, z], [13, 39, z * 0.47], 2.48, 1.44)
    g.lamp([11, 8, z], c.lamp, 3.611)
    if (near) {
      conduit(
        g,
        [
          [11, 3, z + 4],
          [14, 8, z + 4],
          [7, 42, z * 0.47 + 3],
          [0, 44, z * 0.47 + 3],
        ],
        0.38,
        c.copper,
      )
      for (let j = 1; j <= 8; j++) {
        const u = j / 9
        g.beam(
          c.zinc,
          [-15 + u * 10, 4 + u * 39, z * (1 - 0.53 * u)],
          [-12 + u * 10, 4 + u * 39, z * (1 - 0.53 * u)],
          0.61,
        )
      }
      handrail(g, [-12, 5.33, z + 4], [12, 5.33, z + 4], 14)
    }
  }
  slab(g, c.armour, [0, 43.2, 0], [20, 5, 23], 3)
  g.g.band(coat(c.copper), [0, 0, 0], 45.33, 47.22, 8.45, 0, 0.434, 22, up)
}
function boom(g: Works, near: boolean) {
  slab(g, c.blue, [0, 1.1, 0], [15.57, 2.91, 15.4], 2.61)
  g.box(c.zinc, [-14, 3, 0], [14.461, 8.54, 8.218], 0.391)
  g.face(tile.vent, -21.311, 4.881, 0, 6.824, 4.219, -1)
  for (const s of sides) {
    const z = s * 3.17
    truss(g, [-19, 3, z], [54, 3, z], [0, 5.216, 0], near ? 24 : 12, 0.832, c.red)
    g.beam(c.linen, [-18.7, 8.21, z], [53, 8.21, z], 0.717)
    g.beam(c.armour, [-17, 3, z], [0, 24, z], 1.12)
    g.beam(c.copper, [-8, 4, z], [0, 24, z], 2.18)
    for (const x of [14, 32, 53]) g.pipe(c.shadow, [0, 24, z], [x, 8, z], 0.23, 6)
    g.lamp([53, 5, z], c.remote, 4.124)
    g.pipe(c.shadow, [37, 3, z], [37, -18, z], 0.184, 6)
    if (near) {
      handrail(g, [-17, 8.42, z], [53, 8.42, z], 36)
      g.pipe(c.zinc, [-15, 3, z], [53, 3, z], 0.321, 9)
    }
  }
  g.box(c.slate, [4, 0.232, 5.157], [7.842, 6.133, 5.171], 0.438)
  facade(g, tile.windows, [4, 1.131, 7.803], 6.11, 3.231, 'z', 1)
  g.face(tile.windows, 7.982, 1.212, 5.217, 4.823, 3.178, 1)
  g.box(c.shale, [0.21, 24, 0], [3.87, 2.571, 7.46])
  g.lamp([0, 25.43, 1.67], 0xff481b, 5.12, 1)
  slab(g, c.blue, [37, -17, 0], [6.81, 2.83, 12.56], 0.721)
  g.face(tile.checker, 40.49, -16.991, 0, 11.31, 1.917, 1)
  if (near) {
    g.roof(tile.grating, 37, -15.53, 0, 6.113, 11.857)
    for (const s of sides) g.pipe(c.zinc, [37, -15.4, s * 5], [37, -19.8, s * 5], 0.593, 12)
  }
}
function ignition(g: Works, id: number) {
  // Asymmetric reinforced control centres flank the north bow.
  const p: V = [0, 0, 0],
    h = id === 0 ? 57 : 39
  course(g, c.shale, p, [0, 43, 62, 12], [11, 42, 59, 11], [27, 26, 51, 11], [h, 21, 43, 9, 5, 0])
  slab(g, c.blue, [2, h - 7, 0], [62.53, 7, 97.43], 13)
  slab(g, c.zinc, [3, h - 4, 0], [67.17, 1.771, 99.71], 15)
  slab(g, c.slate, [6, h + 0.91, 0], [48.442, 2.726, 88.177], 10)
  for (const s of sides) {
    for (let k = -2; k <= 2; k++) {
      const z = k * 13.41
      g.face(k === 1 ? tile.windows : tile.transit, 2 + 31.45 * s, h - 6.81, z, 13.1, 5.13, s)
      g.face(k % 2 ? tile.shutter : tile.equipment, s * 41.21, 6.21, z, 12.117, 9.83, s)
      g.beam(c.armour, [s * 43, 4, z - 6], [2 + s * 26, h - 9, z - 6], 3.21, 3.461)
      g.lamp([2 + s * 32, h - 8, z], c.lamp, 4.989)
    }
    // The original top edge ran directly behind the snow lip.
    airport(g, 'ignition', [2, h - 6.66, s * 48.87], 'z', s, 29.3, 3.09)
    g.face(tile.orange, 3 + s * 33.73, h - 4, 0, 62.183, 0.831, s)
    handrail(g, [3 + s * 31.21, h - 3.117, -32], [3 + s * 31.21, h - 3.117, 32], 20)
    truss(g, [s * 14, h + 3, -32], [s * 14, h + 3, 33], [0, 4.17, 0], 11, 0.644)
    for (let j = -1; j <= 1; j++) fan(g, s * 6 + 4, h + 2.37, 22 * j, 5.73)
    aerial(g, [s * 11, h + 2, 19 * s], s === 1 ? 22 : 11)
  }
}
function stator(g: Works, near: boolean) {
  slab(g, c.shale, [0, 1, 0], [16.31, 1.92, 25.1], 1.541)
  g.box(c.blue, [0, 4.31, 0], [14, 6, 23.768])
  g.box(c.slate, [0, 8.73, 0], [13.23, 3.01, 21.14])
  for (const s of sides) {
    g.face(tile.equipment, s * 7.11, 4.211, 0.361, 22.61, 4.911, s)
    if (near) {
      g.face(tile.ribbon, s * 6.67, 9.287, 0, 20, 1.2, s)
      for (const z of [-7.844, 7.844])
        g.pipe(c.copper, [s * 8.17, 1.171, z], [s * 6.434, 10.272, z], 0.477, 11)
      handrail(g, [s * 7.521, 2, -11.42], [s * 7.521, 2, 11.42], 11)
    }
  }
  g.roof(tile.turbine, 0, 10.33, 0, 11.367, 11.366)
  g.lamp([6, 10.537, 8], c.lamp, 2.177)
}
export function buildWorks(y: Yard) {
  const bays: Station[] = [],
    vents: Outlet[] = [],
    arms: Motion[] = []
  const add = (role: Station[0], x: number, z: number, a: number, k: number) =>
    bays.push([role, ...sled(x, deck + 0.035, z), a + facing, k])
  for (const s of sides) {
    for (let j = -25; j <= 25; j++) {
      const v = 51 * j,
        r = width(v),
        u = s * 89
      const k = (Math.abs(j * 3 + s * 5) + Math.floor(4 + 3 * Math.sin(j * 3.241))) % 3
      y.order('Frost • recoil ' + k, (g) => isolator(g, k, false), pose(u, 0, v, s < 0 ? 2 : 0))
      if (
        Math.cos(j * 2.139 + s * 0.533) > -0.4 &&
        r >= 260 &&
        bows.every(([a, , , d]) => Math.abs(v - a) > d * 0.73 + 18)
      ) {
        y.order('Frost • condenser', (g) => stator(g, false), pose(s * (r - 38), 0, v + 0.097 * j))
      }
      if (Math.sin(j * 4.13 + 0.77 * s) > -0.258 && r > 244) {
        add('cargo', s * 141, v + 4, s, k)
        if (j % 2 === 0) add('lift', s * 147, v - 8, -s, (k + 1) % 4)
        if (j % 3 === 0) add('crew', s * 138, v + 11, -s, k)
      }
    }
    // Independent power districts. Peak discharge cells sit on deep
    // shelves, cooler wings and refit shops on the narrower ends.
    const placements =
      s === 1
        ? [
            [-1068, 3],
            [-934, 1],
            [-797, 4],
            [-673, 5],
            [-129, 4],
            [77, 0],
            [267, 5],
            [376, 1],
            [552, 3],
            [652, 1],
            [958, 4],
            [1053, 2],
            [1140, 3],
          ]
        : [
            [-991, 2],
            [-834, 3],
            [-734, 4],
            [-471, 1],
            [-118, 5],
            [39, 3],
            [131, 4],
            [357, 2],
            [476, 4],
            [633, 1],
            [896, 3],
            [1019, 5],
            [1159, 0],
          ]
    for (const [v, k] of placements) {
      const r = width(v)
      const u = (r > 386 ? 277 : r > 282 ? 212 : Math.min(184, r - 37)) * s
      const z = v
      y.order('Frost • capacitor ' + k, (g) => reactor(g, k, false), pose(u, 0, z, s > 0 ? 2 : 0))
      if (k === 1 || k === 2) vents.push([...sled(u, deck + [34, 53, 39][k], z + 14.67), 1.37])
      if (k === 4) vents.push([...sled(u, deck + 34, z - 24 * s), 1.43])
      for (const d of sides) {
        add(d === 1 ? 'pump' : 'work', u - s * 19, z + d * 39.927, -s, k)
        add('crew', u - s * 25, z + d * 39.917, -s, k)
      }
    }
  }
  for (const [i, [u, v]] of [
    [-162, -919],
    [229, -574],
    [-173, -368],
    [175, -38],
    [-172, 206],
    [157, 449],
    [-152, 746],
    [198, 849],
  ].entries()) {
    // Stay clear of the arch's landing knees through the full slew.
    if (Math.abs(u) + 57 > width(v)) continue
    y.order('Frost • travelling crane', (g) => gantry(g, false), pose(u, 0, v))
    arms.push((t) => pose(u, 47, v, (u > 0 ? 2 : 0) + 0.683 * Math.sin(i * 2.44 + t * 0.053)))
  }
  for (const [id, [u, v]] of [
    [-315, -579],
    [301, -253],
    [-238, -272],
  ].entries()) {
    y.order(
      'Frost • ignition centre ' + (id % 2),
      (g) => ignition(g, id % 2),
      pose(u, 0, v, u < 0 ? 0 : 2),
    )
    add('gate', u - Math.sign(u) * 54, v + 33, 0, id)
  }
  y.motion('Frost • loading head', (g) => boom(g, false), ...arms)
  y.detail('Frost • loading head', (g) => boom(g, true), 234)
  y.detail('Frost • travelling crane', (g) => gantry(g, true), 219)
  for (let i = 0; i < 3; i++) {
    y.detail('Frost • recoil ' + i, (g) => isolator(g, i, true), 192)
  }
  for (let i = 0; i < 6; i++) y.detail('Frost • capacitor ' + i, (g) => reactor(g, i, true), 246)
  y.detail('Frost • condenser', (g) => stator(g, true), 154)
  outfit(y, 'frost', bays)
  return vents
}
