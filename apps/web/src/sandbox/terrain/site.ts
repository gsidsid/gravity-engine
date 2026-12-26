import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import {
  Works,
  aluminium,
  blue,
  carbon,
  concrete,
  cream,
  oxide,
  steel,
  tau,
  tile,
} from '../port/kit'
import { bakeSite, type Flux, type Site } from '../port/irradiance'
import { motor, type MotorRole } from '../motorpool/index'
import type { V } from '../vessel/geometry'
import { architecture } from '../port/sheets'
import { uploadWorks } from '../port/upload'
import { noise } from './height'
import { finish, radius } from './pad'
import {
  amber,
  beacon,
  enamel,
  gantry,
  ink,
  radar,
  railing,
  searchlight,
  storage,
  wall,
  zinc,
} from './ironwork'

export type Lamp = [V, number, number]
const hangars = [
  [50, -98, 45, 15, 27],
  [-53, -96, 49, 10, 31],
  [-98, -88, 33, 8, 22],
] as const
export const trial: Site = {
  name: 'CALDERA',
  code: 'V3',
  extent: [155, 162, 69],
  obstacles: [
    [59, -52, 5, 5, 47],
    [-58, -56, 5, 5, 29],
    [80, 47, 9, 9, 25],
    [107, 46, 7, 7, 21],
    [79, 75, 7, 7, 18],
    [104, 75, 11, 16, 11],
    [-99, -31, 10, 9, 23],
    [-74, 62, 21, 10, 12],
    ...hangars.map(([x, z, w, h, d]): [number, number, number, number, number] => [
      x,
      z,
      w / 2,
      d / 2,
      h,
    ]),
  ],
  workshop: ['STATIC TEST', 'TELEMETRY', 'RECOVERY', 'LIFE SUPPORT'],
  deck: finish,
  roof: '',
}

function hangar(g: Works, id: number) {
  const [x, z, w, h, d] = hangars[id]
  const face = z + d / 2
  g.box(blue, [x, h * 0.5 - 0.41, z], [w, h + 0.82, d], 0.57)
  g.box(steel, [x, 1.45, z], [w + 0.27, 3.03, d + 0.27], 0.129)
  for (const s of [-1, 1]) {
    g.face(tile.metal, x + s * (w / 2 + 0.12), h * 0.59, z, d - 0.619, h * 0.744, s)
    g.box(cream, [x + s * (w / 2 - 0.51), h * 0.5, face + 0.25], [0.74, h + 0.06, 1.27])
  }
  // Ventilated north face seen while flying the approach. Place the air
  // intakes high enough to clear ground-level dust from static firings.
  const rear = z - d / 2
  const modules = id === 2 ? 3 : 4
  const pitch = (w - 1.7) / modules
  for (let i = 0; i < modules; i++) {
    const u = x + (i + 0.5 - 0.5 * modules) * pitch
    wall(g, tile.cladding, u, h * 0.565, rear - 0.16, pitch - 0.15, h * 0.819, -1)
    g.box(steel, [u - pitch * 0.5, h * 0.5, rear - 0.22], [0.294, h, 0.611])
    if (i === id) {
      wall(g, tile.shutter, u, h * 0.322, rear - 0.32, pitch * 0.702, h * 0.611, -1)
      g.box(enamel, [u, h * 0.654, rear - 0.68], [pitch * 0.773, 0.34, 1.449], 0.072)
      wall(g, tile.light, u, h * 0.619, rear - 0.72, 2.12, 0.19, -1)
    } else {
      g.box(carbon, [u, h * 0.645, rear - 0.422], [pitch * 0.804, h * 0.271, 0.674], 0.124)
      wall(g, i % 2 ? tile.vent : tile.windows, u, h * 0.645, rear - 0.776, pitch * 0.78, h * 0.251, -1)
    }
  }
  wall(
    g,
    tile.workshop,
    x,
    h * 0.877,
    rear - 0.64,
    Math.min(w * 0.6, h * 1.19),
    h * 0.173,
    -1,
    0xffffff,
    id,
  )
  // A shallow pitched roof with alternating northlight and service runs.
  const rise = 1.93 + 0.54 * id
  for (const side of [-1, 1]) {
    const edge = z + (side * d) / 2
    for (let k = 0; k < 5; k++) {
      const a = x - w / 2 - 0.31 + (k * (w + 0.62)) / 5,
        b = a + (w + 0.62) / 5
      g.sheet(
        k === 3 && side === -1 ? tile.grid : tile.roof,
        [cream, zinc, aluminium][id],
        [
          [a, h + 0.247, edge],
          [b, h + 0.247, edge],
          [b, h + 0.247 + rise, z],
          [a, h + 0.247 + rise, z],
        ],
        [0, 1, 0],
      )
      g.beam(zinc, [a, h + 0.29, edge], [a, h + 0.29 + rise, z], 0.227)
    }
    const a = x + w * side * 0.5
    g.g.face(
      [
        [a, h, edge],
        [a, h, z],
        [a, h + rise + 0.246, z],
      ],
      [steel, 0.81, 0],
      [side, 0, 0],
    )
    g.beam(ink, [a, h + 0.165, edge], [a, h + 0.29 + rise, z], 0.381)
  }
  g.box(steel, [x, h + rise + 0.34, z], [w + 0.87, 0.41, 1.76], 0.145)
  for (let i = 0; i < 3; i++) {
    const a = x + (i - 1) * w * 0.266
    g.box(ink, [a, h + 1 + rise, z], [w * 0.19, 1.25, 4.13], 0.21)
    g.roof(i === 1 ? tile.turbine : tile.vent, a, h + 1.64 + rise, z, w * 0.176, 3.81)
  }
  const count = id === 0 ? 1 : id === 1 ? 3 : 2
  const b = (w * 0.841) / count
  for (let i = 0; i < count; i++) {
    const a = x + (i + 0.5 - count * 0.5) * b
    wall(g, tile.door, a, h * 0.365, face + 0.246, b - 0.84, h * 0.73)
    g.box(cream, [a - b / 2, h * 0.368, face + 0.47], [0.419, h * 0.739, 1.37])
    for (const k of [-1, 1])
      g.pipe(
        amber,
        [a + k * (b * 0.5 - 0.91), 0, face + 1.55],
        [a + k * (b * 0.5 - 0.91), 1.38, face + 1.55],
        0.146,
        6,
      )
    g.box(steel, [a, h * 0.76, face + 1.19], [b, 0.45, 2.77], 0.069)
    wall(g, tile.light, a, h * 0.716, face + 1.28, 1.63, 0.162)
    g.lamp([a, h * 0.71, face + 1.57], 0xffd88d, 3.7)
  }
  wall(g, tile.workshop, x, h * 0.89, face + 0.378, Math.min(17, h * 1.32), h * 0.185, 1, 0xffffff, id)
  for (const side of [-1, 1])
    g.box(enamel, [x + side * w * 0.371, h * 0.89, face + 0.25], [w * 0.197, h * 0.118, 0.55])
}

function command(g: Works) {
  const x = -74,
    z = 62
  g.box(concrete, [x, 0.314, z], [47, 0.754, 24], 0.25)
  g.box(blue, [x, 4.92, z], [41, 9.638, 19.44], 0.55)
  for (const s of [-1, 1]) {
    const a = x + 20.61 * s
    g.face(tile.cladding, a, 4.83, z, 18.741, 8.32, s)
    wall(g, tile.hangar, x, 4.76, z + 9.86 * s, 39, 7.62, s, 0xe6e4d9)
    g.box(enamel, [a - s * 0.61, 4.74, z - 9.77], [1.261, 9.52, 1.07])
  }
  g.box(ink, [x, 9.93, z], [44, 1.33, 21.04], 0.31)
  g.roof(tile.platform, x, 10.619, z, 42.41, 20.64)
  g.box(cream, [x + 2, 12.86, z - 3], [32, 5.82, 12.32], 0.499)
  for (const s of [-1, 1]) g.face(tile.windows, x + 2 + s * 16.038, 13.55, z - 3, 11.413, 3.54, s)
  for (let j = 0; j < 4; j++) {
    const a = x + 2 + (j - 1.5) * 7.83
    wall(g, tile.windows, a, 13.55, z - 9.214, 7.744, 3.54, -1)
    wall(g, tile.glazing, a, 13.55, z + 3.227, 7.744, 3.54)
  }
  g.box(blue, [x + 2, 16, z - 3], [34.922, 0.774, 14.18], 0.274)
  g.roof(tile.roof, x + 2, 16.423, z - 3, 33.47, 13.42)
  g.box(steel, [x + 3, 16.85, z - 3], [13.1, 0.941, 3.51], 0.18)
  g.roof(tile.service, x + 3, 17.34, z - 3, 12.426, 2.87)
  railing(g, [x - 21, 10.63, z + 10.25], [x + 21, 10.63, z + 10.25])
  for (let i = 0; i < 3; i++) {
    const a = x + 17.78,
      b = z + 2.1 + i * 2.97,
      h = 16 + i * 4.131
    g.pipe(cream, [a, 10.4, b], [a, h, b], 0.211, 8, 0.061)
    for (let j = 0; j < 4; j++)
      g.box(zinc, [a, h - 1.81 + 0.327 * j, b], [1.89 - j * 0.31, 0.093, 0.093])
    beacon(g, a, h, b)
  }
  wall(g, tile.company, x - 6, 5.19, z - 10.14, 15, 4.94, -1)
}

function instruments(g: Works, signals: Lamp[]) {
  // Forward lights sit on low frangible posts outside the painted aim ring.
  for (let j = 0; j < 28; j++) {
    const a = (tau * (j + 0.5)) / 28,
      u = Math.cos(a),
      v = Math.sin(a)
    // Keep approach centreline clear. Low hold-down fittings are inside
    // the threshold and recessed into the apron.
    if (Math.abs(u) * (radius + 4.33) < 17.8) continue
    const at = (h: number): V => [u * (radius + 4.33), h, v * (radius + 4.33)]
    g.pipe(carbon, at(-0.11), at(0.21), 0.691, 10, 0.526)
    g.pipe(steel, at(0.21), at(0.391), 0.422, 10)
    g.pipe(amber, at(0.392), at(0.563), 0.302, 10, 0.24)
    signals.push([at(0.645), 0, j / 28])
    g.lamp(at(0.683), 0xff9c32, 2.47)
  }
  // Restraint shoes, swivel links and shuttered exhaust intakes between
  // the service gates. The nearest fixture remains outside touchdown.
  for (let j = 0; j < 8; j++) {
    const a = ((j + 0.5) * tau) / 8,
      r = 41.23
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r
    g.box(carbon, [x, 0.061, z], [1.222, 0.179, 1.178], 0.079)
    g.pipe(steel, [x, 0, z], [x, 0.181, z], 0.521)
    g.pipe(zinc, [x, 0.181, z], [x, 0.238, z], 0.35)
    for (const s of [-1, 1]) g.box(enamel, [x + s * 0.35, 0.282, z], [0.128, 0.19, 0.52])
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 19; j++) {
      const z = side * (83 + j * 29)
      for (const s of [-1, 1]) {
        const x = 17.63 * s
        g.box(steel, [x, 0.152, z], [0.31, 0.521, 0.37])
        g.box(cream, [x, 0.462, z], [0.47, 0.121, 0.48])
        signals.push([[x, 0.595, z], 2, j / 18])
      }
    }
  }
  // Survey area lighting covers the near side without extra gantries.
  for (const x of [-41, 40]) {
    const z = 61
    g.box(concrete, [x, 0.56, z], [3.84, 1.436, 3.84], 0.297)
    for (const u of [-1, 1])
      for (const v of [-1, 1]) {
        g.beam(steel, [x + u * 1.46, 1.16, z + v * 1.46], [x + u * 0.36, 12.43, z + v * 0.36], 0.246)
        for (let j = 0; j < 4; j++) {
          const dir = j % 2 ? 1 : -1
          const p = (t: number, s: number): V => [
            x + (u === v ? s : u) * (1.46 - t * 0.275),
            1.16 + t * 2.82,
            z + (u === v ? v : s) * (1.46 - t * 0.275),
          ]
          g.beam(aluminium, p(j, dir), p(j + 1, -dir), 0.11)
        }
      }
    g.box(ink, [x, 12.97, z], [2.56, 1.13, 2.52], 0.17)
    searchlight(g, x, 13.26, z - 1.27, -1)
    beacon(g, x, 13.53, z)
  }
  for (let j = 0; j < 5; j++) {
    const x = -115 + 9 * j,
      z = 28 + (j % 2) * 5
    g.box(steel, [x, 0.34, z], [7.44, 0.72, 3.29], 0.14)
    g.roof(tile.grid, x, 0.719, z, 7.06, 3.1)
    g.pipe(zinc, [x - 2.66, 0.37, z], [x - 2.66, 2.81, z], 0.281)
    g.pipe(oxide, [x - 2.66, 2.81, z], [x + 2.66, 2.81, z], 0.281)
    g.box(cream, [x + 1.8, 1.82, z], [2.14, 2.61, 2.941], 0.174)
    wall(g, tile.vent, x + 1.8, 1.95, z + 1.491, 1.86, 1.872)
  }
}
function umbilicals(g: Works) {
  for (const s of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const z = s < 0 ? -28 - j * 1.09 : -31 - j * 1.19
      const x = s < 0 ? -59 : 57
      const color = [oxide, steel, aluminium, cream][j]
      g.pipe(color, [x, 1.4, z], [x, 1.4, -47], 0.341, 10)
      g.pipe(color, [x, 1.4, z], [s * 36.581, 1.4, z], 0.341, 10)
      g.pipe(color, [s * 36.581, 1.4, z], [s * 36.581, -0.1, z], 0.341, 10)
      for (let q = 0; q < 4; q++) {
        const a = s * (40 + q * 5.42)
        g.pipe(carbon, [a, 1.4, z], [a + s * 0.199, 1.4, z], 0.423)
      }
    }
    for (let q = 0; q < 4; q++) {
      const x = s * (40 + q * 5.42),
        z = s < 0 ? -29.72 : -32.77
      g.box(steel, [x, 0.525, z], [0.41, 1.186, 4.47])
    }
  }
  // Pump houses sit outside the roll paths of the three hangars.
  for (const [x, z, w, h] of [
    [-117, -54, 8, 4],
    [-81, -53, 9, 2.88],
    [81, -57, 12, 4.54],
    [101, -61, 9, 3.95],
  ]) {
    g.box(carbon, [x, 0.312, z], [w + 0.6, 0.671, 8.9], 0.165)
    g.box(x > 0 ? steel : blue, [x, 0.5 * h + 0.42, z], [w, h, 7.96], 0.151)
    g.roof(tile.service, x, h + 0.47, z, w - 0.23, 7.81)
    wall(g, x > 0 ? tile.rib : tile.shutter, x, h * 0.5 + 0.42, z + 4.041, w - 0.68, h - 0.253)
    g.pipe(
      cream,
      [x + w * 0.5 - 0.77, h + 0.46, z - 0.27],
      [x + w * 0.5 - 0.77, h + 1.947, z - 0.27],
      0.39,
      12,
    )
    g.pipe(
      oxide,
      [x + w * 0.5 - 0.77, h + 1.941, z - 0.27],
      [x + w * 0.5 - 0.77, h + 2.116, z - 0.27],
      0.53,
      12,
    )
    g.box(zinc, [x, h + 0.079, z + 4.197], [w, 0.218, 0.965])
    wall(g, tile.light, x, h - 0.226, z + 4.061, 1.84, 0.19)
    g.lamp([x, h - 0.229, z + 4.28], 0xffd6a1, 2.79)
  }
  // Recirculation lines feed the east test cell and north service yard.
  for (let j = 0; j < 3; j++) {
    const z = -57.72 + 1.04 * j,
      y = 1.28 + 0.31 * j
    g.pipe([steel, cream, enamel][j], [87, y, z], [100, y, z], 0.298, 8)
    g.pipe([steel, cream, enamel][j], [100, y, z], [100, y, -58], 0.298, 8)
    for (const x of [89, 93, 96]) g.pipe(carbon, [x - 0.17, y, z], [x + 0.17, y, z], 0.334, 8)
  }
  for (const x of [89, 93, 96]) g.box(ink, [x, 0.535, -56.65], [0.34, 1.2, 3.41])
}
export const parked: [MotorRole, number, number, 1 | -1, number][] = [
  ['service', -101.8, 20, -1, 0x805033],
  ['tug', -89.2, 21, 1, 0xd4b579],
  ['tanker', 87.4, 21, -1, 0xd8d2bc],
  ['cargo', 99.95, 20, 1, 0x4c6068],
  ['crane', 37, -61, 1, 0xad7c43],
  ['service', -66.25, 87, -1, 0x657c75],
]

/** Headless batch plans use the shared terminal fabrication and vehicle
 * libraries. Keep permanent hardware, parked vehicles and optics separate. */
export function planRange() {
  const tower = new Works(),
    plant = new Works(),
    ops = new Works(),
    fleet = new Works(),
    signals: Lamp[] = []
  gantry(tower, 59, -52, 8)
  gantry(tower, -58, -56, 5)
  storage(plant)
  radar(ops, -99, -31)
  for (let i = 0; i < hangars.length; i++) hangar(ops, i)
  command(ops)
  umbilicals(plant)
  instruments(ops, signals)
  parked.forEach(([role, x, z, s, paint], variant) =>
    motor(fleet, role, { x, z, s, paint, variant: variant + 3, detail: 'road' }),
  )
  const batches = [tower, plant, ops, fleet]
  const bulbs = batches.flatMap((b) => b.lamps)
  for (const bulb of bulbs)
    if (bulb.mode === 1 && bulb.size > 2) signals.push([bulb.at, 1, noise(Math.trunc(bulb.at[0]), 6)])
  return { batches, signals, bulbs }
}

export function site(scene: Scene, root: TransformNode) {
  const { batches, signals, bulbs } = planRange()
  const texture = bakeSite(scene, bulbs, trial)
  const flux: Flux = { time: 0, climate: 0, site: trial, texture }
  const finish = architecture(scene, flux)
  const names = ['Umbilical towers', 'Cryogenic services', 'Survey station', 'Recovery crews']
  batches.forEach((g, i) => uploadWorks(g, finish.material, root, 'Caldera • ' + names[i]))
  return {
    signals,
    flux,
    dispose() {
      finish.dispose()
      texture.dispose()
    },
  }
}
