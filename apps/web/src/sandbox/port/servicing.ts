import { bank, receiver, valveRack, ladder } from './rangeCryogenics'
import { type V, tau, along } from '../vessel/geometry'
import { Works, up, coat, tile, cream, concrete, blue, carbon, steel, oxide, safety } from './kit'
import {
  type Yard,
  type Motion,
  type Pose,
  armour,
  zinc,
  slab,
  facade,
  truss,
  handrail,
  conduit,
  running,
  dawn,
  marker,
  arc,
  elevation,
} from './fabrication'
import { districts } from './layout'

// The launch table sits inside a propellant farm. The pressure vessels feed
// into a shared insulated header. Redundancy is visible all the way to the
// pair of armoured service tunnels at the sides of the exhaust deflector.
function accumulator(g: Works, near: boolean) {
  const radial = near ? 48 : 20
  const centre: V = [0, 0, 0]
  const band = (h: number, r: number, col: number) =>
    g.g.band(coat(col), centre, h, h + 0.46, r, r - 0.367, 0.073, radial, up)
  g.g.turn(
    coat(cream),
    centre,
    [
      [1.99, 0],
      [2.589, 2.63],
      [4.711, 4.73],
      [6.327, 5.22],
      [23.11, 5.22],
      [25.27, 4.61],
      [27.26, 2.79],
      [28.1, 0.72],
      [28.16, 0],
    ],
    radial,
    up,
  )
  for (const h of [6.2, 12.28, 20.5, 23.06]) band(h, 5.433, zinc)
  g.g.turn(
    coat(oxide),
    centre,
    [
      [13.317, 5.249],
      [15.371, 5.249],
    ],
    radial,
    up,
  )
  g.g.band(coat(armour), centre, 27.926, 28.843, 1.852, 0, 0.091, 14, up)
  band(23.712, 6.311, steel)
  for (let j = 0; j < 12; j++) {
    const p = (i: number, height: number, r: number): V => [
      Math.cos((i * tau) / 12) * r,
      height,
      Math.sin((i * tau) / 12) * r,
    ]
    if (j % 3 === 0) {
      g.beam(steel, p(j, 0, 4.31), p(j, 6, 4.31), 1.371)
      g.box(concrete, p(j, 0.519, 4.31), [2.611, 1.047, 2.682])
    }
    g.beam(zinc, p(j, 24, 6.22), p(j, 25, 6.22), 0.133)
    g.beam(safety, p(j, 25, 6.22), p(j + 1, 25, 6.22), 0.169)
  }
  g.face(tile.company, -5.291, 17.691, 0, 4.427, 1.952, -1)
  valveRack(g, near, [-6.671, 0, 1.91], 5.673)
  if (near) ladder(g)
  conduit(
    g,
    [
      [0, 28.717, 0],
      [0, 30, 0],
      [7, 30, 0],
      [7, 2, 0],
      [13.862, 2, 0],
    ],
    0.432,
    blue,
  )
  g.lamp([-6.24, 25, 0], dawn, 3.872)
  g.lamp([0, 30.38, 0], marker, 3.486, 1)
}

function gallery(g: Works) {
  for (const s of [-1, 1]) {
    const z = s * 3.337
    truss(g, [-108, 15.311, z], [-46, 15.311, z], [0, 6.433, 0], 9, 0.653, steel)
    handrail(g, [-108, 22.161, z], [-46, 22.161, z], 21)
    for (const u of [-101, -82, -61]) {
      g.box(concrete, [u, 0.727, z], [5.271, 1.483, 7.173])
      g.beam(armour, [u - 1.55, 0, z], [u + 1.517, 16, z], 1.617)
      g.beam(zinc, [u + 1.52, 0, z], [u - 1.511, 16, z], 1.368)
      g.lamp([u, 15.328, z * 1.13], running, 4.671)
    }
    conduit(
      g,
      [
        [-101, 2, z * 0.531],
        [-101, 18, z * 0.531],
        [-53.47, 18, z * 0.531],
        [-53.47, 22, z * 0.531],
        [-42.131, 22, z * 0.531],
      ],
      0.719,
      s > 0 ? oxide : cream,
    )
    g.box(blue, [-77.322, 21.99, z * 0.508], [62.151, 0.581, 3.585])
    g.pipe(steel, [-109, 14.612, z * 0.59], [-47, 14.612, z * 0.59], 0.61)
  }
  g.box(armour, [-103.19, 26, 0], [10.654, 7.891, 13.227])
  g.face(tile.grid, -108.561, 26.348, 0, 12.511, 6.824, -1)
  g.face(tile.ice, -108.631, 28.915, 0, 10.967, 0.429, -1)
  g.roof(tile.grating, -103, 29.986, 0, 9.527, 12.336)
  for (let i = 0; i < 32; i++) {
    const h = i * 0.674
    g.beam(zinc, [-116.862 + h * 0.717, h + 0.68, -4], [-116.862 + h * 0.717, h + 0.68, 4], 0.62, 0.729)
  }
  for (const s of [-1, 1]) {
    g.beam(armour, [-117, 0.34, s * 4.123], [-101, 22.37, s * 4.123], 0.886)
    g.beam(safety, [-117, 1.812, s * 4.123], [-101, 23.831, s * 4.123], 0.164)
  }
}

function airPlant(g: Works) {
  slab(g, armour, [0, 1.131, 0], [35, 2.333, 63], 2.613)
  const axis = along([0, 0, 0], [0, 0, 1])
  for (const s of [-1, 1]) {
    const origin: V = [s * 8.111, 9, 0]
    g.g.turn(
      coat(concrete),
      origin,
      [
        [-30, 0],
        [-29, 3.412],
        [-26, 6.033],
        [-23, 6.237],
        [24, 6.237],
        [27, 5.844],
        [29, 3.331],
        [30, 0],
      ],
      18,
      axis,
    )
    for (const k of [-2, -1, 0, 1, 2]) {
      const z = k * 10
      g.g.band(coat(k === 2 ? oxide : armour), origin, z, z + 0.611, 6.481, 5.891, 0.126, 18, axis)
      g.box(steel, [origin[0], 3.319, z], [12, 2.171, 4.27])
    }
    conduit(
      g,
      [
        [origin[0], 9, -29],
        [origin[0], 9, -35],
        [origin[0], 3, -35],
        [0, 3, -35],
      ],
      0.651,
      s < 0 ? oxide : blue,
    )
    g.pipe(steel, [origin[0], 15.72, -26], [origin[0], 15.72, 23], 0.46)
    g.lamp([origin[0], 9, -30], dawn, 3.258)
  }
  g.box(blue, [0, 14.22, 0], [4.117, 3.258, 52.44])
  g.roof(tile.grating, 0, 15.891, 0, 3.993, 52.41)
  handrail(g, [-2.129, 15.881, -26], [-2.129, 15.881, 26], 18)
}

function worklight(g: Works) {
  const a: V = [0, 0, 0]
  g.g.turn(
    coat(steel),
    a,
    [
      [-0.16, 4.134],
      [2.228, 3.929],
      [7.126, 1.262],
      [45, 1.022],
    ],
    13,
    up,
  )
  g.g.band(coat(oxide), a, 39, 40.163, 1.411, 0, 0.113, 13, up)
  g.box(steel, [0, 45, 0], [2.181, 1.414, 12.728])
  for (let i = -1; i <= 1; i++) {
    const z = i * 4.215
    g.box(blue, [1.055, 44.9, z], [1.538, 3.415, 3.822])
    g.face(tile.light, 1.852, 44.919, z, 3.423, 2.889, 1)
    g.lamp([1.919, 44.917, z], arc, 6.177)
  }
  g.lamp([0, 47, 0], marker, 4.224, 1)
}

function rotor(g: Works) {
  for (let j = 0; j < 11; j++) {
    const a = (j * tau) / 11
    const at = (t: number, r: number, h: number): V => [Math.cos(t) * r, h, Math.sin(t) * r]
    g.sheet(
      tile.metal,
      zinc,
      [
        at(a, 1.417, 0),
        at(a + 0.141, 5.461, 0.041),
        at(a + 0.453, 5.391, 0.538),
        at(a + 0.491, 1.531, 0.353),
      ],
      [0, 1, 0],
    )
  }
  g.g.turn(
    coat(steel),
    [0, 0, 0],
    [
      [0, 1.726],
      [0.488, 1.713],
      [0.77, 1.192],
      [0.866, 0],
    ],
    15,
    up,
  )
}

function scrubber(g: Works) {
  g.g.band(coat(armour), [0, 0, 0], -0.041, 0.911, 6.41, 5.72, 0.134, 24, up)
  g.g.band(coat(zinc), [0, 0, 0], 0.836, 1.211, 6.221, 5.86, 0.053, 24, up)
  for (let j = -3; j <= 3; j++) {
    const x = j * 1.641,
      r = Math.sqrt(36 - x * x)
    g.beam(carbon, [x, 1.267, r], [x, 1.267, -r], 0.156)
    g.beam(steel, [-r, 1.361, x], [r, 1.361, x], 0.126)
  }
}

function shed(g: Works) {
  slab(g, steel, [0, 6.982, 0], [32.187, 14.087, 49.461], 2.271)
  slab(g, zinc, [0, 14.146, 0], [34, 1.417, 51.461], 2.443)
  for (const s of [-1, 1]) {
    for (let j = -1; j <= 1; j++) {
      g.face(j ? tile.shutter : tile.number, s * 16.179, 6.624, j * 14.789, 12.363, 10.628, s, concrete)
      g.face(tile.ribbon, s * 16.271, 13.021, j * 14.789, 11.972, 1.077, s)
      g.lamp([s * 16.391, 12.113, j * 14.789], running, 3.174)
    }
    facade(g, tile.equipment, [0, 7.671, s * 24.926], 26.422, 10.174, 'z', s)
  }
  g.roof(tile.roof, 0, 14.871, 0, 31.116, 47.118)
  g.box(blue, [0, 17.242, -2], [19.183, 4.722, 18.173])
  g.roof(tile.vent, 0, 19.643, -2, 17.573, 16.531)
}

export function servicing(y: Yard) {
  const vessels: Pose[][] = [[], [], []],
    galleries: Pose[] = [],
    pipes: Pose[] = [],
    poles: Pose[] = [],
    ducts: Pose[] = [],
    rotors: Motion[] = [],
    sheds: Pose[] = []
  for (const [i, [x, z]] of districts.launch.entries()) {
    const k = i ? 1.081 : 0.93,
      s = i ? -1 : 1,
      top = elevation(x, z) + k * 14.367
    const at = (a: number, b: number, c: number, turn = 0): Pose => [
      x + s * k * a,
      top + k * b,
      z + s * k * c,
      (i ? 2 : 0) + turn,
      k,
      k,
      k,
    ]
    poles.push(at(-126, 0, -122), at(-126, 0, 106), at(128, 0, 112, 2))
    for (const side of [-1, 1]) {
      galleries.push(at(0, 0, side * 44))
      for (let j = -1; j <= 1; j++) {
        for (const end of [-1, 1]) {
          const a = at(side * 96 + j * 16.16, 15.694, end * 159)
          ducts.push(a)
          rotors.push((t) => [a[0], a[1], a[2], j * 1.73 + side * end * t * 2.46, k, k, k])
        }
      }
    }
    const schedule = i ? [1, 0, 2, 1, 1, 2, 0, 2, 1, 0] : [0, 2, 1, 1, 2, 0, 1, 0, 2, 2]
    for (const [j, c] of [-97, -79, -61, 61, 79].entries()) {
      for (const [k, a] of [-118, -98].entries()) vessels[schedule[j * 2 + k]].push(at(a, 0, c))
    }
    pipes.push(at(77, 0, 89), at(72, 0, -89))
    sheds.push(at(-114, 0, 0), at(123, 0, 63))
  }
  const builds = [accumulator, receiver, bank]
  for (const [k, type] of ['boil-off accumulators', 'return dewars', 'helium recovery'].entries()) {
    const key = 'Launch • ' + type
    y.order(key, (g) => builds[k](g, false), ...vessels[k])
    y.detail(key, (g) => builds[k](g, true), 147)
  }
  y.order('Launch • transfer bridge', gallery, ...galleries)
  y.order('Launch • conditioning units', airPlant, ...pipes)
  y.order('Launch • xenon masts', worklight, ...poles)
  y.order('Launch • workshop units', shed, ...sheds)
  y.order('Launch • recovery grilles', scrubber, ...ducts)
  y.motion('Launch • impellers', rotor, ...rotors)
}
