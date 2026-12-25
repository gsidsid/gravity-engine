import { add, type V } from '../vessel/geometry'
import { type Works, tile, tau, coat } from './kit'
import {
  type Pose,
  type Yard,
  aerial,
  facade,
  handrail,
  slab,
  truss,
  fan,
  course,
  conduit,
} from './fabrication'
import { docks } from './arcticPlan'
import { outfit, type Stock, type Station } from './groundOps'
import { alloy as c, sides, umbilical, vertical } from './arcticSkin'

type Place = (stock: Stock, x: number, z: number, k: number, turn?: number, height?: number) => void
const digits = [0x3f, 6, 91, 79, 102, 109, 125, 7, 127, 111]
// Local number boards are physical, backlit parts. Their numerals can be
// read from either taxi lane without storing a texture for every door.
function identifier(g: Works, n: number) {
  slab(g, c.armour, [0, 1.413, 0], [1.762, 2.892, 9.214], 0.314)
  g.box(c.blue, [0, 4.21, 0], [1.47, 5.43, 8.717], 0.197)
  g.face(tile.checker, -0.763, 6.31, 0, 8.44, 0.897, -1)
  g.box(c.shadow, [-0.791, 3.87, 0], [0.148, 3.718, 6.277])
  for (const j of [0, 1]) {
    const d = digits[j ? n % 10 : Math.floor(n / 10)]
    for (const [i, [z, y, w, h]] of [
      [0, 1.313, 1.34, 0.184],
      [0.766, 0.68, 0.192, 1.085],
      [0.766, -0.668, 0.192, 1.083],
      [0, -1.311, 1.335, 0.181],
      [-0.766, -0.663, 0.192, 1.095],
      [-0.766, 0.669, 0.189, 1.079],
      [0, 0, 1.342, 0.176],
    ].entries()) {
      const led = (d & (1 << i)) !== 0
      g.face(
        led ? tile.light : 0,
        -0.874,
        3.87 + y,
        z + (j ? 1.24 : -1.24),
        w,
        h,
        -1,
        led ? 0xf6dfbc : 0x42382f,
      )
    }
  }
  g.lamp([-0.991, 6.71, 3.413], c.lamp, 1.93)
  for (const s of sides) {
    g.box(c.red, [0, 0.83, s * 4.8], [3.114, 1.718, 0.817], 0.11)
    g.box(c.linen, [0, 1.357, s * 4.8], [3.127, 0.279, 0.838])
  }
}
function dockWall(g: Works, stage: number, near: boolean) {
  // Stacked service rooms sit behind a gantry with real railings, four
  // maintenance lanes and heating lines running from the access locks.
  const h = 13.07 + stage * 2.46
  course(
    g,
    c.shale,
    [0, 0, 0],
    [0.03, 7.114, 32, 2.311],
    [3, 7.123, 32, 2.21],
    [h - 2, 6.22, 30, 3.71],
    [h, 5.98, 29, 3.18],
  )
  slab(g, c.zinc, [0, h + 0.264, 0], [15.624, 0.918, 62.113], 2.73)
  slab(g, c.blue, [0, h - 4.621, 0], [20.446, 1.124, 64.14], 2.663)
  for (let i = -2; i <= 2; i++) {
    const z = i * 10.97
    g.face(
      stage === 1 && i === 0 ? tile.hangar : i % 2 ? tile.vent : tile.door,
      -7.176,
      4.346,
      z,
      10.31,
      7.34,
      -1,
    )
    g.face((i + stage) % 3 ? tile.ribbon : tile.windows, -6.562, h - 2.441, z, 10.74, 3.146, -1)
    g.box(c.armour, [-7.371, h * 0.5, z + 5.41], [1.326, h, 0.478])
    g.face(tile.orange, -8.116, h * 0.683, z + 5.41, 0.296, 1.614, -1)
    if (i % 2 === 0) g.lamp([-8.441, h - 4.82, z + 3.913], c.lamp, 3.31)
    if (near) {
      for (const s of sides) {
        g.pipe(c.zinc, [-7.341, 0, z + s * 4.79], [-7.341, h - 5, z + s * 4.79], 0.171, 9)
        g.pipe(c.fuel, [-8.443, 0.031, z + s * 3.813], [-8.443, 1.211, z + s * 3.813], 0.119, 10)
        g.box(c.zinc, [-8.338, 8.31, z + s * 3.518], [0.673, 0.237, 1.814], 0.051)
        g.face(tile.light, -8.709, 8.261, z + s * 3.518, 1.513, 0.148, -1)
      }
      g.face(tile.service, -8.009, 2.212, z + 4.217, 0.78, 0.723, -1)
      fan(g, 0.37, h + 0.749, z, 3.94)
    }
  }
  for (const s of sides) g.beam(c.red, [-7, 1.298, s * 28.661], [-10.343, h - 4.276, s * 24.16], 0.857)
  g.roof(tile.grating, -8.517, h - 3.968, 0, 2.83, 58)
  if (near) {
    handrail(g, [-10.048, h - 4.061, -28.716], [-10.048, h - 4.061, 28.716], 35)
    for (let i = 0; i < 3; i++) {
      const u = -2.727 + i * 1.897
      conduit(
        g,
        [
          [u, h + 1.19, -29.8],
          [u, h + 0.977, -8],
          [u - 0.991, h + 1.711, -4],
          [u - 0.991, h + 1.713, 19],
          [u, h + 0.511, 26],
        ],
        0.234,
        i ? c.slate : c.red,
      )
    }
  }
}

function booster(g: Works, type: number, near: boolean) {
  const n = near ? 48 : 20
  const centre: V = [0, 11.38, 0]
  const r = type ? 10 : 8.643
  const ring = (m: number, x: number, w: number, mul: number) =>
    g.g.band(coat(m), centre, x, x + w, r * mul, r * (mul - 0.16), 0.071, n)
  g.g.turn(
    coat(type ? c.slate : c.zinc),
    centre,
    [
      [-33.414, 0],
      [-33.331, 4],
      [-31.5, 6.26],
      [-26.23, r],
      [-0.39, r],
      [7.915, r * 0.819],
      [17.832, r * 0.812],
      [20.76, r * 0.69],
      [20.76, 0],
    ],
    n,
  )
  if (type === 1)
    g.g.turn(
      coat(c.linen),
      centre,
      [
        [19, 4.173],
        [25, 6.371],
        [33, 5.215],
        [38, 1.292],
        [39.8, 0],
      ],
      n,
    )
  else {
    ring(c.blue, 19, 2, 0.847)
    for (let i = 0; i < 7; i++) {
      const a = (i * tau) / 7
      const edge = add(centre, [20, 4.2 * Math.cos(a), 4.2 * Math.sin(a)])
      g.g.turn(
        coat(c.shale),
        edge,
        [
          [-0.37, 1.726],
          [2.14, 1.311],
          [7.214, 1.917],
          [7.214, 1.813],
          [2.141, 1.002],
          [1, 0.761],
        ],
        near ? 21 : 9,
      )
      if (near)
        for (const x of [3.56, 4.46, 5.412])
          g.g.band(coat(c.copper), edge, x, x + 0.143, 1.482 + x * 0.067, 1.301, 0, 20)
    }
  }
  for (let i = 0; i < 4; i++) {
    const x = -24.57 + i * 7.2
    ring(i === 0 || i === 3 ? c.red : c.armour, x, 1.411, 1.023)
    if (near) {
      ring(c.shale, x - 0.11, 0.127, 1.036)
      ring(c.copper, x + 0.98, 0.174, 1.048)
    }
  }
  for (const x of [-21, 11]) {
    slab(g, c.shale, [x, 1.136, 0], [7.14, 2.177, 24.429], 0.833)
    for (const s of sides) {
      g.beam(c.red, [x, 1.71, 10.37 * s], [x, 7.78, 7.141 * s], 2.43, 3.714)
      g.beam(c.armour, [x, 1.488, 5.24 * s], [x, 6.31, 7.394 * s], 2.014, 2.73)
      g.lamp([x, 1.779, 12.27 * s], c.lamp, 2.149)
      if (near) {
        g.pipe(c.slate, [x, 0.621, 11 * s], [x, 7.153, 9.37 * s], 0.41, 12)
        umbilical(g, [x, 0.911, 11.3 * s], [x - 3, 9.83, 9.627 * s], 5.2, 0.19, c.shadow)
      }
    }
  }
  if (near)
    for (let i = 0; i < 24; i++) {
      const y = r * Math.cos((i * tau) / 24),
        z = r * Math.sin((i * tau) / 24)
      g.pipe(
        i % 7 === 2 ? c.copper : c.blue,
        add(centre, [-26, y, z]),
        add(centre, [0.31, y, z]),
        i % 7 === 2 ? 0.171 : 0.073,
        7,
      )
    }
  g.face(tile.number, -33.561, 11.63, 0, 4.16, 4.37, -1)
}
// Interior structures are built on both sides of the hook envelope. The
// measured clear corridor accommodates loading operations and rail hoists.
function serviceDeck(g: Works, near: boolean) {
  slab(g, c.blue, [0, 2.531, 0], [68.17, 5.031, 12.417], 1.743)
  slab(g, c.zinc, [0, 5.471, 0], [68.741, 0.827, 14.158], 1.389)
  g.roof(tile.grating, 0, 5.93, 0, 67.99, 13.77)
  for (const s of sides) {
    const z = s * 6.421
    truss(g, [-29, 6.5, z], [25, 6.5, z], [0, 2.43, 0], 9, 0.274, c.red)
    g.beam(c.slate, [-32, 8.434, z], [27, 8.434, z], 0.881)
    for (let i = -2; i <= 2; i++) {
      facade(g, tile.equipment, [12.48 * i, 2.531, z], 11.43, 3.618, 'z', s)
      if (near) {
        g.pipe(c.zinc, [12 * i, 4.891, z], [12 * i, 8.67, z], 0.131, 10)
        g.face(tile.checker, -34.312, 2.183, i * 2.32, 1.795, 2.17, -1)
      }
    }
    g.lamp([-30, 8.935, z], c.lamp, 3.281)
  }
  if (near) {
    handrail(g, [-30, 5.921, 5.112], [28, 5.921, 5.112], 34)
    g.beam(c.blue, [-33, 2, -5.416], [28, 2, -5.416], 0.144)
    for (let j = 1; j < 29; j++) {
      const x = -41.519 + j * 0.287,
        y = j * 0.211
      g.box(c.zinc, [x, y, 0], [0.471, 0.076, 2.862])
      if (j % 4 === 0) g.beam(c.fuel, [x, y, 1.392], [x, y + 1.015, 1.392], 0.063)
    }
    for (const s of sides)
      g.beam(c.armour, [-41.519, 1.212, s * 1.374], [-33.313, 7.111, s * 1.374], 0.135)
  }
}

function hangarOps(
  y: Yard,
  stage: number,
  local: (u: number, v: number, a?: number, h?: number) => Pose,
  place: Place,
) {
  // An engine under inspection, an empty loading lane and a sealed
  // pressure cell create different readable work states.
  const open = stage === 2
  const mode = stage % 2
  if (!open) {
    const key = 'Frost • pressure cycle ' + mode
    y.order(key, (g) => booster(g, mode, false), local(12, 2, mode ? 2 : 0, 0.112))
    y.detail(key, (g) => booster(g, mode, true), 175)
  }
  for (const s of sides) {
    y.order('Frost • chamber staging', (g) => serviceDeck(g, false), local(8, s * 24, 0, 0.11))
    y.detail('Frost • chamber staging', (g) => serviceDeck(g, true), 151)
    const k = stage % 3
    const name = 'Frost • loading machinery ' + k
    y.order(name, (g) => dockWall(g, k, false), local(88, s * 41))
    y.detail(name, (g) => dockWall(g, k, true), 171)
    const outer = stage % 2 === 0 && s === -1
    for (let i = 0; i < 7; i++) {
      const x = -77 + 20.1 * i
      const code = (i * 2 + stage + (s === 1 ? 2 : 1)) % 4
      place(
        (outer ? ['pump', 'cargo', 'cargo', 'lift'] : ['work', 'cargo', 'lift', 'work'])[code] as Stock,
        x,
        s * 46,
        code,
        s > 0 ? 2 : 0,
        0.121,
      )
      place('crew', x + 1.171, s * 39.981, (code + 1) % 3, s > 0 ? 0 : 2, 0.119)
      if ((i + stage) % 2 === 0) place('cargo', x - 8, s * 51.721, code + 1, 1, 0.117)
    }
    place('crew', -124, s * 31, stage % 3, -1, 0.111)
    place('work', -108, s * 43, stage, s > 0 ? 2 : 0, 0.118)
    place('pump', -117, s * 44, stage + 2, -1, 0.119)
    place('gate', -112, s * 58, stage, -1, 0.116)
    place('crew', -113, s * 52, 1, -0.84, 0.122)
    place('lift', -56, s * 15, stage + 1, 1, 0.156)
    place('crew', -52, s * 15, 1, 0.7, 0.156)
    place('crew', -83, s * 18, 0, -0.811, 0.185)
    if (stage % 2 === 0) place('cargo', -93, 30 * s, stage + 2, 1, 0.146)
  }
}
function machines(
  y: Yard,
  stage: number,
  local: (u: number, v: number, a?: number, h?: number) => Pose,
  place: Place,
) {
  const n = stage % 3
  const key = 'Frost • refit wall ' + n
  y.order(key, (g) => dockWall(g, n, false), local(126, 0, 0, 0.042))
  y.detail(key, (g) => dockWall(g, n, true), 152)
  for (const s of sides) {
    const x = -115 + s * 7
    for (let j = 0; j < 10; j++) {
      const v = 27 + 12.82 * j
      const k = (j + stage) % 4
      const role = (['lift', 'pump', 'work', 'cargo'] as const)[k]
      place(role, x, v * s, k + 1, -1)
      if (j % 2 === 0) place('crew', x - 5.76, v * s + 3, k, 0.91)
    }
    place('gate', -110, s * 163, stage + 1, -1)
  }
}

function cell(g: Works, type: number, near: boolean) {
  if (type === 0) {
    for (const s of sides) {
      g.beam(c.blue, [13, 16, 8 * s], [-17, 36, 8 * s], 2.18, 3.723)
      g.beam(c.zinc, [11, 3, 9 * s], [-17, 35, 8 * s], 1.376, 1.774)
      g.lamp([-18, 34, 8 * s], c.lamp, 3.218)
    }
    slab(g, c.slate, [-14, 33, 0], [12.422, 4.131, 24.3], 2.316)
    g.face(tile.ribbon, -20.331, 33, 0, 19.3, 2.711, -1)
    aerial(g, [-16, 35, 4.376], 17)
    if (near) handrail(g, [-20, 35.2, -9], [-20, 35.2, 9], 12)
  } else if (type === 1) {
    vertical(
      g,
      0,
      0,
      1,
      [
        [0, 0, c.armour],
        [0, 14, c.shale],
        [2, 16, c.armour],
        [18, 13, c.blue],
        [20, 17, c.copper],
        [24, 16, c.slate],
        [24, 0, c.slate],
      ],
      near ? 36 : 17,
    )
    fan(g, 0, 24, 0.32, 9.61)
    for (const s of sides) {
      g.pipe(c.zinc, [0, 26, 11 * s], [16, 29, 11 * s], 0.931)
      g.lamp([-12.5, 23.1, 8.71 * s], c.remote, 3.74)
    }
  } else {
    for (const s of sides) {
      course(g, c.red, [4, 0, 11 * s], [0, 10, 7, 1], [14, 6, 4, 1], [36, 3, 4, 1])
      g.lamp([2, 36.47, 11 * s], 0xff5a2a, 3.137, 1)
      if (near) g.face(tile.vent, -4.707, 12, 11 * s, 4.211, 5.122, -1)
    }
    truss(g, [5, 34, -14], [5, 34, 14], [0, 3.364, 0], 7, 0.711)
  }
}
export function dockyard(y: Yard) {
  const bays: Station[] = []
  let dock = 0,
    refit = 0
  for (const [i, [s, z, kind]] of docks.entries()) {
    const x = s * 319,
      turn = s > 0 ? 0 : 2
    const local = (u: number, v: number, a = 0, h = 0.036): Pose => [x + s * u, h, z + s * v, a + turn]
    const place: Place = (role, u, v, k, a = -1, h = 0.044) =>
      bays.push([role, x + s * u, h, z + s * v, a + turn, k])
    y.order('Frost • dock ' + (i + 1), (g) => identifier(g, i + 1), local(-154, -64))
    if (kind === 0) hangarOps(y, dock++, local, place)
    if (kind === 1) {
      for (const d of sides) {
        const type = (i + (d === 1 ? 1 : 0)) % 3
        const key = 'Frost • polar spillway ' + type
        y.order(key, (g) => cell(g, type, false), local(-91, d * 131))
        y.detail(key, (g) => cell(g, type, true), 141)
      }
    }
    if (kind === 2) machines(y, refit++, local, place)
    // A clear crossing is kept on the inward-facing taxi centreline.
    const k = Math.floor(Math.abs(z * 0.714)) % 4
    const programme = [1, 2, 3, 2, 3, 1, 0, 1, 2, 3, 0, 0, 1, 2][i]
    for (const d of sides) {
      const a = (i * 3 + d + 3) % 4
      const v = d * (kind === 0 ? 124 + 2 * a : 87 + 7 * a)
      const load: Stock[] = ['cargo', 'pump', 'lift', 'work']
      place(load[a], -154, v, k + d, -1)
      if (a !== 0) place('crew', -157.331, v - 4.57 * d, k, 1.17)
      if (a !== 2) place(load[(a + 2) % 4], -155, v + 11 * d, k + 2, -1)
      place('gate', -153 + (a - 2) * 3.1, v + 21 * d, k + 3, d + 1)
      for (let j = 0; j < ((i + 3 + d) % 4) + 2; j++) {
        const u = -133 + j * 11
        const b = 174.331 + 0.72 * j * a
        place(j === 1 ? 'work' : j === 2 && a % 2 ? 'lift' : 'cargo', u, d * b, k + j, d === 1 ? 2 : 0)
        if ((j + a) % 2 === 0) place('crew', u - 1.277, d * (b - 7.561), j + i, d === 1 ? 0 : 2)
      }
    }
    // Different states of the apron cycle, from a full crew hand-off
    // through hose recovery to an empty approach awaiting a delivery.
    if (programme === 0) {
      place('crew', -159, 20, 0, -1)
      place('crew', -158, 24, 2, -0.621)
      place('work', -154, -36, i, -1)
      place('crew', -158.137, -36, 1, 1)
      place('gate', -155, -48, k, -1)
      place('lift', -144, 41, k + 1, -1)
      place('pump', -147, 51, k, -1)
      place('crew', -152, 52, 2, 0.871)
      place('cargo', -148, -14, i + 2, -1)
    } else if (programme === 1) {
      place('pump', -155, 30, i, -1)
      place('pump', -155, 41, i + 2, -1)
      place('crew', -160.3, 36, 1, 0.31)
      place('gate', -152, 54, k, -1)
      place('work', -157, -28, k + 3, -0.93)
      place('crew', -159, -33.211, 1, 0.02)
      place('crew', -152, -35, 2, -0.35)
    } else if (programme === 2) {
      for (const [j, v] of [18, 27, 36, 45].entries()) place('cargo', -155, v, j + k, -1)
      place('lift', -156, 54, k + 1, -1)
      place('crew', -160, 13, 2, 0.37)
      place('gate', -158, -24, i, -1)
      place('gate', -153, -45, i + 1, -1)
    } else {
      place('gate', -152, 41, i, -1)
      place('gate', -152, -30, i + 1, -1)
      place('crew', -154, -17, 0, -0.809)
      place('crew', -151, 21, 1, -1.3)
    }
  }
  outfit(y, 'frost', bays)
}
