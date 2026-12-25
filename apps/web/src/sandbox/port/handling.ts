import { type V, along, tau } from '../vessel/geometry'
import {
  type Yard,
  type Motion,
  type Pose,
  armour,
  zinc,
  slab,
  facade,
  handrail,
  truss,
  dawn,
  running,
  arc,
  marker,
  elevation,
} from './fabrication'
import { Works, coat, oxide, cream, steel, carbon, concrete, blue, safety, tile } from './kit'
import { districts } from './layout'

function suspension(g: Works) {
  for (const x of [-27.24, 27.24])
    for (const z of [-23.1, 23.1]) {
      for (const t of [-1, 1]) g.pipe(steel, [x + t * 2, 0, z], [x + t * 2, 1, z], 0.323, 7)
    }
}

function pressureCell(g: Works) {
  // Suspended upper stage, held under the spreader with its aft bulkhead
  // facing the incoming pilot. Feed lines and bearings follow the barrel.
  const axis = along([0, 0, 0], [1, 0, 0])
  const center: V = [0, -35, 0]
  const turn = (rgb: number, ...rows: [number, number][]) => g.g.turn(coat(rgb), center, rows, 52, axis)
  const band = (rgb: number, x: number, r: number, width: number, inside = r - 1.6) =>
    g.g.band(coat(rgb), center, x, x + width, r, inside, 0.14, 52, axis)
  turn(
    0xa5a297,
    [-47, 0],
    [-46.61, 11.717],
    [-42.551, 17.815],
    [-37.714, 20.117],
    [28.116, 20.117],
    [35.371, 18.146],
    [41.113, 14.421],
    [46.47, 6.418],
    [46.83, 0],
  )
  turn(blue, [-45.613, 0], [-46.32, 16.833], [-38.8, 20.32], [-28, 20.32])
  band(armour, -48.331, 18.162, 4.956, 11.72)
  band(carbon, -48.473, 15.491, 1.328, 0)
  band(steel, -37.826, 20.624, 3.214)
  band(oxide, -18.717, 20.318, 2.532)
  band(armour, 31.614, 19.681, 2.317)
  band(steel, 41.138, 13.161, 2.113)
  for (let k = -2; k <= 2; k++) band(zinc, k * 11.014, 20.447, 0.532)
  for (let j = 0; j < 28; j++) {
    const a = (tau / 28) * j
    const at = (x: number, r: number): V => [x, -35 + Math.cos(a) * r, Math.sin(a) * r]
    const thick = j % 4 === 1
    g.beam(thick ? oxide : steel, at(-49.31, 16.316), at(-39.717, 20.132), thick ? 1.041 : 0.474)
    g.beam(thick ? cream : zinc, at(31.871, 19.448), at(42.317, 12.981), 0.431)
    if (j % 7 === 1) {
      g.pipe(steel, at(-34.01, 20.479), at(32, 20.479), 0.793)
      g.pipe(blue, at(-36.01, 21.127), at(29.43, 21.127), 0.521)
    }
    if (j % 4 === 0) {
      const p = at(-46.8, 9.375)
      g.g.turn(
        coat(carbon),
        p,
        [
          [-10.83, 3.217],
          [-10.641, 3.837],
          [-9.317, 3.77],
          [-3.521, 2.497],
          [0, 2.173],
        ],
        21,
        axis,
      )
      g.g.turn(
        coat(0x100e0e),
        p,
        [
          [-10.86, 3.244],
          [-6, 2.379],
          [-5.971, 0],
        ],
        21,
        axis,
      )
      g.g.band(coat(zinc), p, -10.982, -10.321, 3.923, 3.314, 0.088, 21, axis)
      g.g.band(coat(steel), p, -6, -5.331, 3.441, 2.915, 0, 21, axis)
      g.lamp(at(-49.12, 16.626), j % 8 ? dawn : arc, 3.73)
    }
  }
  slab(g, blue, [0, 0, 0], [68, 5.16, 67], 9.712)
  slab(g, safety, [0, -2.895, 0], [65.431, 0.849, 62.19], 8.281)
  for (let i = -2; i <= 2; i++) g.box(steel, [0, -5.509, i * 10.82], [65.262, 3.78, 5.82])
  for (const s of [-1, 1]) {
    truss(g, [s * 27, -4, -28], [s * 27, -4, 28], [0, -7.81, 0], 9, 1.072)
    handrail(g, [s * 32.417, 2.63, -23], [s * 32.417, 2.63, 23], 11)
    g.g.band(coat(blue), center, s * 26.88 - 2.131, s * 26.88 + 2.131, 22.643, 20.1, 0.163, 52, axis)
    g.g.band(coat(safety), center, s * 26.88 - 0.613, s * 26.88 + 0.613, 22.817, 22.211, 0, 52, axis)
    g.face(tile.checker, s * 34.131, 0, 0, 39, 1.514, s)
    for (const k of [-1, 1]) {
      g.beam(armour, [s * 27, -7, k * 24], [s * 27, -37, k * 21], 2.851, 3.617)
      g.beam(safety, [s * 27, -7, k * 24], [s * 27, -14, k * 15], 1.414, 2.27)
      g.box(steel, [s * 27, -34, k * 22], [5.912, 7.441, 3.16])
      g.lamp([s * 31.71, -7, k * 21], running, 6.271)
      g.lamp([s * 34.307, 1, k * 22], marker, 4.559, 1)
    }
    facade(g, tile.number, [1, -35, s * 20.711], 8.747, 7.314, 'z', s)
  }
}

function railFrame(g: Works) {
  for (const s of [-1, 1]) {
    const x = s * 46.417
    slab(g, steel, [x, 1.041, 0], [34.711, 2.111, 166.714], 5)
    for (const t of [-1, 1]) {
      g.box(carbon, [x, 8.416, t * 57], [21.913, 15.711, 38.617])
      g.face(tile.equipment, x + s * 11.177, 9.819, t * 57, 32.26, 10.817, s)
      g.box(armour, [x, 17.072, t * 57], [23.711, 2.846, 40.116])
      g.face(tile.orange, x + s * 11.921, 17.117, t * 57, 25.431, 0.537, s)
      g.lamp([x + s * 12.211, 16.113, t * 57], dawn, 6.24)
      g.beam(steel, [x + 4 * s, 17.127, t * 41], [x + 10 * s, 36.172, t * 27], 3.711)
      g.beam(concrete, [x + 4 * s, 16.114, t * 52], [x + 10 * s, 36.172, t * 27], 3.217)
      truss(g, [x + 10 * s, 15.713, t * 66], [x + 10 * s, 32, t * 27], [0, 4, 0], 7, 0.819, oxide)
      g.lamp([x + 12 * s, 36, t * 27], arc, 6.327)
    }
    g.roof(tile.grating, x, 2.147, 0, 29.211, 141.147)
    g.roof(tile.checker, x + s * 16.271, 2.217, 0, 0.912, 79.421)
  }
  for (let i = -3; i <= 3; i++) g.roof(tile.deck, 0, 0.173, i * 22.693, 68.364, 22.635, 0x938879)
  for (const s of [-1, 1]) {
    const z = s * 47
    truss(g, [-105, 5.472, z], [72, 5.472, z], [0, 2.271, 0], 23, 0.479)
    g.box(zinc, [-16, 4.117, z], [175, 1.817, 7.916])
    for (let j = -5; j <= 3; j++) {
      g.box(steel, [j * 18, 2.277, z], [4.188, 4.629, 5.231])
      g.lamp([j * 18, 6, z + s * 3.79], running, 3.772)
    }
  }
}

function freightLift(g: Works) {
  slab(g, blue, [0, 0, 0], [14, 12, 7.859], 1.281)
  g.box(safety, [0, 5.844, 0], [15.24, 0.871, 8.416])
  for (const s of [-1, 1]) {
    facade(g, tile.ribbon, [0, 1.716, s * 3.99], 11.714, 6.181, 'z', s)
    g.face(tile.ice, s * 7.126, 1.118, 0, 5.162, 0.912, s)
    g.lamp([s * 7.316, 1, 1.416], dawn, 5.863)
  }
  g.roof(tile.grating, 0, 6.321, 0, 12.21, 6.513)
}

export function handling(y: Yard) {
  const [[x, z]] = districts.gate
  const h = elevation(x, z)
  const hoist = (t: number) => 118 + 26 * Math.sin(t * 0.119)
  y.order('Bay • feed carriage', railFrame, [x, h, z])
  y.motion('Bay • tension members', suspension, (t) => [x, h + hoist(t), z, 0, 1, 195 - hoist(t), 1])
  y.motion('Bay • upper stage', pressureCell, (t) => [x, h + hoist(t), z])
  const elevators: Motion[] = [],
    tracks: Pose[] = []
  for (const [i, [a, b]] of districts.launch.entries()) {
    const sign = i ? -1 : 1,
      k = i ? 1.081 : 0.93,
      u = a + sign * k * 83,
      v = elevation(a, b) + 14.367 * k
    for (const s of [-1, 1]) {
      tracks.push([u, v, b + s * k * 29.943, i ? 2 : 0, k, k, k])
      elevators.push((t) => [
        u,
        v + k * (131 + 114 * Math.sin(0.061 * t + i * 3 + s)),
        b + s * k * 29.943,
        i ? 2 : 0,
        k,
        k,
        k,
      ])
    }
  }
  y.order(
    'Launch • lift cables',
    (g) => {
      for (const s of [-1, 1]) {
        g.pipe(steel, [s * 4, 0, 0], [s * 4, 258, 0], 0.184)
        g.pipe(zinc, [s * 6, 0, 0], [s * 6, 258, 0], 0.217)
      }
    },
    ...tracks,
  )
  y.motion('Launch • lifts', freightLift, ...elevators)
}
