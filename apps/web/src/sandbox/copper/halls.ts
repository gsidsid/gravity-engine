import { type Works, tile, steel, aluminium, oxide, carbon, night, safety, glass } from '../port/kit'
import {
  course,
  slab,
  truss,
  facade,
  handrail,
  fan,
  aerial,
  conduit,
  marker,
  running,
  armour,
  shale,
  zinc,
  type Yard,
} from '../port/fabrication'
import { brass, porcelain, ochre, scaled, ember } from './metal'
import type { V } from '../vessel/geometry'
import { plates } from './plan'

// Side loaders approach the apron at grade. The high doors retract behind
// an overhead gallery. Use deliberately different spacings for the service
// cores, light repair bays and the full width pressure locks.
function berth(g: Works, s: number, z: number, width: number, type: number, coat: number) {
  const tip = s * 29.4,
    wide = width * 0.5
  const r = type === 0 ? 10 : type === 1 ? 6 : 8.7
  g.box(night, [s * 25, 6.25, z], [1.8, 12.3, width - 0.6])
  if (type === 2) {
    g.face(tile.equipment, tip, 6.4, z, width - 1.5, 10.1, s, 0xbcb6ab)
    for (let j = 0; j < 3; j++) {
      const u = z + wide - 2.4 - j * 1.36
      conduit(
        g,
        [
          [s * 33, 0.25, u],
          [s * 33, 8 - j * 0.8, u],
          [s * 28, 11 - j * 0.8, u],
        ],
        0.42,
        j === 1 ? brass : aluminium,
      )
    }
    g.box(steel, [s * 28, 5.9, z], [3.1, 11.6, width - 1.2])
  } else {
    g.face(
      type ? tile.shutter : tile.door,
      s * 25.96,
      6,
      z,
      width - 1.3,
      11.5,
      s,
      type ? 0xfce4bd : 0xa3aaa9,
    )
    g.roof(tile.platform, s * 31.75, 0.145, z, 11.72, width - 0.86)
    g.box(armour, [s * 29.5, r + 1.6, z], [7.1, 1.4, width - 1])
    g.face(tile.vent, s * 33.12, r + 1.6, z, width - 2.6, 0.94, s, 0xa7907e)
    g.face(tile.light, s * 33.28, r + 0.8, z - 1, width * 0.42, 0.18, s)
    g.lamp([s * 33.1, r + 0.61, z - 1], type ? ember : running, 1.3)
    if (type) {
      for (let i = 0; i < 2; i++) {
        g.box(
          i ? porcelain : brass,
          [s * (31 - i * 2.52), 1.77, z + wide - 3 - i * 2.89],
          [3.1, 3.18, 4.1],
        )
        g.face(
          tile.container,
          s * (32.59 - i * 2.52),
          1.77,
          z + wide - 3 - i * 2.89,
          4,
          3.11,
          s,
          i ? 0xc0beb3 : 0xa46645,
        )
      }
    }
  }
  for (const end of [-1, 1]) {
    const u = z + end * (wide - 0.46)
    g.beam(coat, [tip, 0.22, u], [tip, 13, u], 0.96, 1.1)
    g.beam(steel, [s * 36, 0.24, u], [s * 31, 12.6, u], 1.24, 0.86)
    g.box(carbon, [s * 36, 1.03, u], [2.4, 2.06, 1.54])
    for (const y of [0.75, 1.39]) g.box(safety, [s * 37.21, y, u], [0.16, 0.23, 1.2])
    g.box(zinc, [s * 31.1, 8.51, u], [1.3, 7, 1.4])
    g.pipe(safety, [s * 37.8, 0.3, u - end * 1.45], [s * 37.8, 1.48, u - end * 1.45], 0.15)
  }
}

function depot(g: Works, n: number) {
  const main = [0xc1b7a7, 0x94705a, 0x717776, 0x556265, 0xaa8e67][n]
  const rail = n === 2 ? porcelain : n === 1 ? zinc : ochre
  const stops = [
    [-54, -18, 14, 32, 54],
    [-54, -31, -10, 11, 54],
    [-54, -32, 9, 54],
    [-54, -13, 18, 54],
    [-54, -16, 3, 27, 54],
  ][n]
  slab(g, shale, [0, 0.06, 0], [76, 0.12, 126], 5)
  slab(g, main, [0, 6, 0], [50, 12, 118], 3)
  for (const s of [-1, 1]) {
    for (let i = 1; i < stops.length; i++) {
      const a = stops[i - 1],
        b = stops[i]
      berth(g, s, (a + b) * 0.5, b - a, b - a > 31 ? 0 : (n + i + 2 * s) % 3 === 0 ? 2 : 1, rail)
    }
    facade(g, tile.equipment, [0, 6, 59.12 * s], 42, 10.9, 'z', s)
    g.box(carbon, [s * 31, 12.8, 0], [8, 1.4, 113])
    g.face(tile.ribbon, 35.1 * s, 12.83, 0, 110, 1.05, s, 0xc8bfb2)
    for (let x = -20; x <= 20; x += 10) {
      g.beam(armour, [x, 0.2, 61 * s], [x, 13, 59.84 * s], 0.88, 1.38)
      g.box(oxide, [x, 1.81, 61.4 * s], [1.31, 3.6, 1.5])
    }
    g.lamp([s * 19, 13, 63 * s], marker, 2.3, 1)
  }
  // Lightweight rooftop control deck, overhung at the yard end.
  course(g, steel, [0, 0, 0], [11.86, 26, 59, 6], [13.13, 35, 61, 4], [13.42, 35, 61, 4])
  for (let i = 0; i < 6; i++) g.roof(tile.roof, 0, 13.44, -48 + i * 19.2, 66, 19.12)
  if (n === 0 || n === 3) {
    const z = n === 0 ? -31 : 29
    course(g, glass, [-3, 0, z], [13.4, 30, 19, 3], [18, 33, 22, 5])
    for (const s of [-1, 1]) {
      g.face(tile.offices, -3 + 33 * s, 15.8, z, 32, 3.74, s)
      facade(g, tile.glazing, [-3, 15.72, z + 22 * s], 54, 3.95, 'z', s)
      for (let i = -2; i <= 2; i++)
        g.beam(zinc, [-3 + 30 * s, 13.45, z + i * 8], [-3 + 34 * s, 18.61, z + i * 8], 0.53, 0.64)
    }
    slab(g, main, [-3, 18.52, z], [70, 1.6, 47], 6)
    g.roof(tile.deck, -3, 19.36, z, 58, 44)
    aerial(g, [-18, 19.4, z - 15], 4.5)
    handrail(g, [24, 19.39, z - 16], [24, 19.39, z + 16], 9)
    for (let i = 0; i < 4; i++) fan(g, -21 + 14 * i, 19.51, z, 4.18)
  }
  if (n === 1 || n === 3) {
    const start = n === 1 ? 46 : -6
    for (let i = 0; i < (n === 1 ? 6 : 3); i++) {
      const z = start - i * 18
      course(g, main, [0, 0, z], [13.4, 27, 8, 1], [15, 27, 8, 1], [21, 27, 1, 1, 0, 7])
      facade(g, tile.glazing, [0, 17.57, z - 8.06], 51, 5.44, 'z', -1, 0x9fbabb)
      g.box(rail, [0, 21.21, z - 7], [55, 0.57, 2.5])
      for (const x of [-25, 0, 25]) g.beam(zinc, [x, 15, z + 8], [x, 21, z - 6], 1.16)
    }
  } else {
    const cylinders = n === 0 ? 2 : n === 2 ? 4 : 3,
      start = n === 0 ? -7 : -52
    for (let j = 0; j < cylinders; j++) {
      const z = start + 12 + j * (n === 0 ? 23 : 26)
      g.pipe(night, [-29, 16, z], [29, 16, z], 5.34, 20)
      g.pipe(main, [-24, 16, z], [24, 16, z], 5.77, 20)
      for (const s of [-1, 1]) {
        for (let k = 0; k < 4; k++)
          g.pipe(
            k === 0 ? rail : steel,
            [s * (25 - k * 6.6), 16, z],
            [s * (26 - k * 6.6), 16, z],
            5.94,
            20,
          )
        g.pipe(aluminium, [29 * s, 16, z], [30 * s, 16, z], 4.9, 20, 3.24)
        g.face(tile.turbine, s * 30.09, 16.65, z, 5, 4.9, s)
      }
    }
    if (n === 4) {
      slab(g, brass, [0, 17.71, 37], [54, 8.38, 33], 4)
      for (const s of [-1, 1]) {
        fan(g, 11 * s, 21.9, 38, 3.08)
        g.face(tile.vent, 27.05 * s, 17.74, 37, 23, 6, s)
      }
    }
  }
}

export function buildings(y: Yard) {
  const order = [0, 2, 1, 4, 3, 1, 0, 4, 2]
  for (let n = 0; n < 5; n++) {
    const plots = plates.depot.flatMap((p, i) =>
      order[i] === n ? [scaled(p, 39, 65, 24, i >= 4 ? 2 : 0)] : [],
    )
    y.order('Copper • transload ' + n, (g) => depot(g, n), ...plots)
  }
}

// The west side receives used stages. Instead of duplicating the enclosed
// passenger concourse, put heavy inspection gear under a pair of roof rails,
// with the operations and viewing galleries on just one side of the void.
function arrivalsWest(g: Works) {
  course(g, shale, [-4, 0, 0], [0, 49, 97, 8], [5, 49, 97, 8], [7, 43, 93, 10])
  g.roof(tile.platform, 0, 7.1, 0, 74, 168)
  course(g, steel, [-34, 0, 0], [6, 14, 88, 4], [26, 16, 89, 4], [48, 10, 91, 5])
  for (let i = -3; i <= 3; i++) {
    const z = i * 24
    g.face(tile.equipment, -17.93, 21, z, 22, 25, 1)
    g.roof(tile.grating, -2, 7.22, z, 19, 21)
    g.face(tile.light, -17.66, 29, z, 14, 0.45, 1)
    g.lamp([-16, 29, z], running, 4)
  }
  for (const s of [-1, 1]) {
    const x = s * 39
    for (let i = -2; i <= 2; i++) {
      const z = i * 43
      g.beam(armour, [x + 9 * s, 5, z], [x, 47, z], 6.21, 6.52)
      g.beam(zinc, [x + 4 * s, 17, z], [x - 11 * s, 44, z], 3.47, 4.72)
      g.box(ochre, [x + 8 * s, 8, z], [10, 9, 9])
      for (let k = 0; k < 3; k++)
        g.box(steel, [x + 10 * s - 2 * k * s, 13 + k * 6, z], [6.92, 1.18, 8.7])
      if (s > 0) g.lamp([x + 13 * s, 10, z], ember, 1.72)
    }
    g.box(carbon, [x, 47, 0], [14, 5, 187])
    truss(g, [x + s * 4, 49, -91], [x + s * 4, 49, 91], [0, 8, 0], 27, 0.76)
    g.beam(brass, [x, 57, -94], [x, 57, 94], 10, 4)
    g.beam(zinc, [x, 59.38, -94], [x, 59.38, 94], 0.84)
    handrail(g, [x + s * 4.25, 59.12, -93], [x + s * 4.25, 59.12, 93], 34)
    g.lamp([x, 60, s * 93], marker, 3.4, 1)
  }
  course(g, carbon, [-30, 0, -53], [40, 12, 27, 3], [69, 12, 29, 4], [76, 18, 36, 6])
  course(g, glass, [-30, 0, -53], [76, 18, 36, 6], [84, 22, 40, 8])
  for (const s of [-1, 1]) {
    g.face(tile.windows, -30 + s * 22, 80, -53, 61, 6, s)
    facade(g, tile.glazing, [-30, 80, -53 + s * 40], 26, 7, 'z', s)
  }
  slab(g, porcelain, [-29, 85.15, -53], [48, 3, 84], 9)
  g.roof(tile.deck, -29, 86.7, -53, 33, 70)
  for (const z of [-75, -56, -37]) fan(g, -29, 87, z, 7.2)
  aerial(g, [-44, 87, -26], 12)
  g.lamp([-44, 99, -26], marker, 2.4, 1)
  // Returned propulsion stack, with the throat and individual vanes exposed.
  for (const z of [-38, 14, 62]) {
    slab(g, carbon, [5, 9.1, z], [36, 4, 15], 2)
    for (const s of [-1, 1]) g.beam(oxide, [5 + s * 15, 11, z], [5 + s * 10, 20, z], 3.3)
  }
  g.pipe(armour, [5, 22, -46], [5, 22, 69], 10.52, 32)
  for (const z of [-46, -36, -33, -5, 8, 11, 39, 66])
    g.pipe(z === -33 ? ochre : steel, [5, 22, z], [5, 22, z + 2.7], 11.59, 32)
  for (const s of [-1, 1])
    conduit(
      g,
      [
        [5 + 7 * s, 24, 68],
        [5 + 12 * s, 24, 61],
        [5 + 12 * s, 24, -26],
        [5 + 7 * s, 24, -37],
      ],
      1.31,
      brass,
    )
  g.pipe(carbon, [5, 22, 69], [5, 22, 78], 10.6, 28, 5)
  for (const dx of [-5, 0, 5])
    for (const dy of [-5, 0, 5]) {
      g.pipe(steel, [5 + dx, 22 + dy, -46], [5 + dx, 22 + dy, -58], 1.07, 12, 2.36)
      g.pipe(night, [5 + dx, 22 + dy, -58], [5 + dx, 22 + dy, -58.6], 2.05, 12)
    }
}

function overheadHoist(g: Works) {
  for (const s of [-1, 1]) {
    g.box(ochre, [s * 39, 61.2, 0], [9, 3.5, 22])
    for (const z of [-7, 7]) g.pipe(steel, [s * 34, 61.8, z], [s * 44, 61.8, z], 2.1, 14)
    truss(g, [-43, 63, 6 * s], [43, 63, 6 * s], [0, 7, 0], 12, 0.92, oxide)
    g.box(armour, [0, 70, 6 * s], [88, 1.33, 2.98])
    handrail(g, [-43, 70.6, 6 * s], [43, 70.6, 6 * s], 22)
    g.lamp([s * 44, 64, 6 * s], marker, 4, 1)
    for (const z of [-4, 4]) g.pipe(steel, [6 + s * 8, 69, z], [6 + s * 8, 42, z], 0.24)
  }
  slab(g, brass, [6, 72, 0], [25, 4, 18], 3)
  slab(g, carbon, [6, 41, 0], [22, 3, 12], 1.12)
  for (let j = -1; j <= 1; j++) {
    g.box(zinc, [6 + j * 7, 75.2, 0], [6, 2.4, 12])
    g.roof(tile.vent, 6 + j * 7, 76.45, 0, 5.43, 11)
    g.lamp([6 + j * 7, 39, 4], running, 2.37)
  }
}

function west(y: Yard) {
  const row = plates.dispatch[1],
    [x, z, w, d, h] = row
  y.order('Copper • recovery', arrivalsWest, scaled(row, 57, 103, 100))
  // Absolute motion ensures pause, restore and time jumps remain identical.
  y.motion('Copper • crane', overheadHoist, (t) => [
    x,
    0,
    z + (0.41 + 0.412 * Math.sin(t * 0.069)) * d,
    0,
    w / 57,
    h / 100,
    d / 103,
  ])
}
// Different production lines share a bay module and materials, but get
// distinct footprints. Leave cavities readable from both a truck and orbit.
function switchyard(g: Works) {
  for (const s of [-1, 1]) {
    course(g, steel, [0, 0, 49 * s], [0, 93, 47, 6], [11, 91, 47, 7], [23, 76, 45, 9], [29, 76, 42, 9])
    g.roof(tile.deck, 0, 29.1, 49 * s, 133, 75)
    for (let i = 0; i < 4; i++) {
      const z = (12 + 21 * i) * s
      g.face(i === 2 ? tile.shutter : tile.equipment, 82.7, 15, z, 19, 14, 1)
      g.box(shale, [81, 26, z], [14, 3, 20])
      g.face(tile.ribbon, 88.1, 26, z, 18, 1.31, 1)
      if (i === 2 || i === 0) continue
      const x = 16 + 10 * s
      g.pipe(carbon, [x, 29, z], [x, 56, z], 12, 24)
      for (let j = 0; j < 6; j++) {
        g.pipe(j === 5 ? brass : armour, [x, 31 + j * 4, z], [x, 33 + j * 4, z], 16.18, 24)
      }
      g.pipe(ochre, [x, 53, z], [x, 64, z], 5.31, 16, 2.89)
      g.pipe(steel, [x, 64, z], [x, 65, z], 6.26, 16)
      g.lamp([x, 66, z], running, 2.58)
      for (const side of [-1, 1]) {
        const u = x + side * 31
        conduit(
          g,
          [
            [u, 30, z],
            [u, 41, z],
            [u - side * 8, 48, z],
            [x, 48, z],
          ],
          2.2,
          side < 0 ? brass : zinc,
        )
      }
    }
    g.lamp([86, 28, 91 * s], marker, 3, 1)
  }
  for (const x of [-54, 57]) {
    for (const z of [-87, -42, 42, 87]) {
      const w = x === 57 ? 6 : 9
      g.beam(armour, [x, 27, z - 7], [x, 85, z], w)
      g.beam(steel, [x, 27, z + 7], [x, 85, z], w)
      g.box(brass, [x, 86, z], [11, 5, 7])
    }
    truss(g, [x, 82, -94], [x, 82, 94], [0, 8, 0], 24, 1.32)
    for (let i = 0; i < 4; i++)
      g.pipe(i === 2 ? ochre : aluminium, [x + i * 4 - 6, 92, -94], [x + i * 4 - 6, 92, 94], 1.57)
    g.lamp([x, 93, -93], marker, 3.5, 1)
  }
}

function slip(g: Works) {
  // Halves of the roof slide away from the assembly floor. A partially
  // recovered stage can be seen through the open rib cage.
  slab(g, shale, [0, 3, 0], [192, 6, 191], 7)
  g.roof(tile.deck, 0, 6.13, 0, 173, 180)
  for (const s of [-1, 1]) {
    course(g, steel, [s * 70, 0, 0], [6, 26, 92, 3], [41, 21, 89, 2], [57, 16, 89, 4, -5 * s, 0])
    for (let i = -4; i <= 4; i++) {
      const z = i * 18.65
      g.beam(armour, [s * 95, 3, z], [s * 83, 53, z], 4.15, 3.48)
      truss(g, [s * 83, 53, z], [s * 30, 79, z], [0, 6, 0], 8, 1.1, i % 3 ? armour : brass)
      g.beam(steel, [s * 74, 36, z], [s * 38, 75, z], 2.28, 3.78)
      g.face(i % 3 ? tile.rib : tile.vent, 94 * s, 23, z, 16.82, 28, s)
      if (i % 2 === 0) g.lamp([s * 93, 39, z], running, 3.54)
      if (i === 4) continue
      for (let j = 0; j < 2; j++) {
        const d = 18.53,
          j1 = 53 - j * 24.23,
          u: V = [s * (j1 + 24), 61.5 + j * 11.8, z],
          v: V = [s * j1, 73.29 + j * 11.8, z]
        const panel: V[] = [u, v, [v[0], v[1], z + d], [u[0], u[1], z + d]]
        g.sheet((j + i) % 3 ? tile.cladding : tile.glazing, (i + j) % 3 ? 0xb9ad97 : 0x7b8991, panel, [
          s * 0.48,
          1,
          0,
        ])
        g.sheet(tile.rib, 0x656563, panel, [-s * 0.48, -1, 0])
        g.beam(armour, u, v, 0.62)
        if (j === 1 && i % 3 === 0) g.lamp([v[0], v[1] - 1.62, z + d * 0.5], running, 4.2)
      }
    }
    truss(g, [s * 29, 78, -92], [s * 29, 78, 92], [0, 8, 0], 28, 1.1)
    g.beam(ochre, [s * 30, 86, -92], [s * 30, 86, 92], 3.62)
    g.lamp([s * 30, 88, 91], marker, 4, 1)
    for (const z of [-76, -42, 21, 68]) {
      g.beam(oxide, [s * 24, 7, z], [s * 10, 24, z], 4.21, 6)
      g.lamp([s * 19, 20, z], ember, 2.45)
    }
    for (const end of [-1, 1]) {
      facade(g, tile.hangar, [s * 68, 23, 92 * end], 38, 33, 'z', end, 0xbaaa91)
      facade(g, tile.ribbon, [s * 68, 39.8, 93 * end], 37, 2.4, 'z', end)
    }
  }
  g.pipe(porcelain, [0, 33, -79], [0, 33, 45], 18, 36)
  g.pipe(armour, [0, 33, 45], [0, 33, 66], 18, 36, 9)
  g.pipe(steel, [0, 33, 66], [0, 33, 85], 9, 24, 2)
  for (const z of [-78, -69, -26, 23, 42])
    g.pipe(z < 0 ? brass : carbon, [0, 33, z], [0, 33, z + 2.68], 19, 36)
  for (const dx of [-8, 8])
    for (const dy of [-8, 8]) g.pipe(carbon, [dx, 33 + dy, -78], [dx, 33 + dy, -92], 3.65, 20, 7.45)
}

function vaults(g: Works, n: number) {
  const amounts = [3, 2, 5, 4],
    num = amounts[n],
    stride = 189 / num,
    w = 0.463 * stride
  for (let i = 0; i < num; i++) {
    const x = (i - (num - 1) * 0.5) * stride,
      z = (i % 2 ? 1 : -1) * (n === 1 ? 18 : 8)
    const h = [0.97, 0.83, 0.66, 0.78, 0.91][(i * 3 + n * 2) % 5] * 86
    const d = 96 - Math.abs(z)
    const skin = [shale, armour, porcelain, zinc][(i + n) % 4]
    if (n === 0 || n === 2) {
      // Independent longitudinal vaults linked by a spine on one side.
      course(
        g,
        skin,
        [x, 0, z],
        [0, w, d, 3],
        [0.35 * h, w, d, 2],
        [h * 0.82, w * 0.72, d - 2, 3],
        [h, w * 0.35, d - 7, 3],
      )
      for (const s of [-1, 1]) {
        for (let j = 0; j < 7; j++) {
          const b = z + ((j - 3) * d) / 4
          g.beam(steel, [x + s * w, h * 0.34, b], [x + s * w * 0.72, h * 0.82, b], 1.15, 2.36)
          g.beam(
            j === 0 ? ochre : aluminium,
            [x + s * w * 0.72, h * 0.82, b],
            [x + s * w * 0.35, h, b],
            1.22,
            2.41,
          )
        }
        const end = z + s * d
        facade(g, tile.hangar, [x, h * 0.29, end + s * 0.24], w * 1.62, h * 0.53, 'z', s)
        facade(g, tile.glazing, [x, h * 0.68, end - s * 0.59], w * 1.28, h * 0.12, 'z', s)
        g.lamp([x, h * 0.54, end + s * 0.42], running, 4.23)
      }
      g.roof(tile.grating, x, h + 0.21, z, w * 0.61, d * 1.77)
      for (let k = 0; k < (n === 2 ? 3 : 5); k++)
        fan(g, x, h + 0.29, z + d * (-0.68 + 0.31 * k), 0.29 * w)
    } else {
      // Cooling masts rise out of deep heat-exchange vaults.
      course(
        g,
        steel,
        [x, 0, z],
        [0, w, d, 6],
        [h * 0.54, w * 0.89, d, 3],
        [h * 0.6, w * 0.69, d - 3, 5],
      )
      for (const s of [-1, 1]) {
        facade(g, tile.vent, [x, h * 0.28, z + s * (d + 0.06)], w * 1.46, h * 0.37, 'z', s)
        g.box(skin, [x, h * 0.5, z + s * d], [1.77 * w, 1.17, 1.94])
        g.lamp([x + w * 0.64, h * 0.54, z + s * d], running, 3.12)
      }
      for (let k = -1; k <= 1; k++) {
        const pocket = z + d * 0.53 * k,
          r = Math.min(d * 0.21, w * 0.59)
        g.pipe(skin, [x, h * 0.56, pocket], [x, h * 0.83, pocket], r, 24, r * 0.62)
        g.pipe(brass, [x, h * 0.83, pocket], [x, h, pocket], r * 0.62, 24, r * 0.86)
        g.pipe(steel, [x, h, pocket], [x, h + 2, pocket], r * 0.93, 24)
        g.roof(tile.turbine, x, h + 2.18, pocket, r * 1.31, r * 1.32)
        for (let side = -1; side <= 1; side += 2) {
          const a = x + side * w * 0.61
          conduit(
            g,
            [
              [a, h * 0.59, pocket],
              [a, h * 0.72, pocket],
              [x, h * 0.79, pocket],
            ],
            1.58,
            side === 1 ? oxide : zinc,
          )
        }
        if (k === 0) g.lamp([x, h + 2.6, pocket + r * 0.74], marker, 3.71, 1)
      }
    }
  }
  const z = n % 2 ? 31 : -27
  truss(g, [-93, 87, z], [93, 87, z], [0, 6, 0], 25, 1.11, armour)
  for (const x of [-92, 0, 92]) g.beam(zinc, [x, 0, z], [x, 87, z], 3.47)
  for (let i = 0; i < 3; i++)
    g.pipe(i === 2 ? ochre : steel, [-94, 93, z - 4 + i * 4], [94, 93, z - 4 + i * 4], 1.75)
}

export function workshops(y: Yard, enclosed: (g: Works) => void) {
  west(y)
  const programs = [switchyard, enclosed, slip, ...[0, 1, 2, 3].map((n) => (g: Works) => vaults(g, n))]
  for (const [i, b] of plates.sheds.entries())
    y.order('Copper • overhaul ' + i, programs[i], scaled(b, 100, 100, 100))
}
