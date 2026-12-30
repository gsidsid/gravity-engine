import { airport } from '../citykit/letterpress/airport'
import { passengerStack } from './rangeFerry'
import { type V, add, mul, sub, tau } from '../vessel/geometry'
import {
  Works,
  coat,
  up,
  steel,
  aluminium,
  carbon,
  blue,
  cream,
  safety,
  oxide,
  concrete,
  tile,
} from './kit'
import {
  type Yard,
  type Pose,
  course,
  slab,
  facade,
  handrail,
  strip,
  conduit,
  fan,
  aerial,
  truss,
  armour,
  zinc,
  shale,
  dawn,
  arc,
  marker,
  running,
  elevation,
} from './fabrication'
import { districts } from './layout'

function stack(g: Works) {
  // Reusable two-stage cargo booster on a three-point service cradle.
  // Profile heights are measured from the underside of the engine bells.
  const a: V = [0, 0, 0],
    pearl = 0xbbb8ad
  const band = (h: number, r: number, t: number, m: number) => {
    g.g.band(coat(m), a, h, h + t, r, r - 0.639, 0.112, 40, up)
  }
  g.g.turn(
    coat(steel),
    a,
    [
      [5.61, 0],
      [5.61, 20.17],
      [8.2, 20.69],
      [16.717, 19.82],
      [30.03, 18.941],
    ],
    40,
    up,
  )
  g.g.turn(
    coat(pearl),
    a,
    [
      [27.61, 18.84],
      [104.638, 18.842],
      [109, 18.403],
      [133.61, 18.402],
      [140.691, 16.77],
      [160.263, 16.77],
    ],
    40,
    up,
  )
  g.g.turn(
    coat(blue),
    a,
    [
      [157.12, 16.843],
      [174.781, 16.843],
      [182.362, 20.521],
    ],
    40,
    up,
  )
  g.g.turn(
    coat(cream),
    a,
    [
      [182.361, 20.522],
      [207.326, 20.521],
      [213.624, 19.938],
      [221.969, 17.814],
      [230.781, 13.625],
      [237.914, 8.427],
      [243.327, 2.541],
      [244.33, 0.731],
      [244.46, 0],
    ],
    40,
    up,
  )
  for (const [h, r, t, m] of [
    [10, 20.211, 2, carbon],
    [22.23, 20.066, 1.58, steel],
    [29.51, 19.153, 0.741, zinc],
    [74.41, 19.036, 0.482, concrete],
    [96.18, 19.236, 0.612, steel],
    [103.737, 19.162, 2.629, oxide],
    [125.197, 18.624, 0.486, aluminium],
    [133.61, 18.676, 0.775, steel],
    [157.63, 17.114, 1.238, steel],
    [169.384, 17.19, 2.29, carbon],
    [182.211, 20.753, 0.792, steel],
    [207.217, 20.621, 0.611, aluminium],
  ])
    band(h, r, t, m)
  for (const [lo, hi, r] of [
    [32.7, 73.8, 18.994],
    [75.4, 95.8, 19.022],
    [110.1, 125.6, 18.582],
    [141.31, 156.281, 16.882],
    [184.69, 206.61, 20.625],
  ]) {
    for (let i = 0; i < 24; i++) {
      const t = (i * tau) / 24
      if (i % 3 !== 2) continue
      const m = i % 7 ? 0xa8a399 : zinc
      const at = (h: number, q: number): V => [Math.cos(q) * r, h, Math.sin(q) * r]
      g.beam(m, at(lo, t), at(hi, t), 0.349, 0.554)
      g.beam(zinc, at(lo + 0.17, t), at(lo + 0.17, t + tau / 24), 0.191, 0.232)
    }
  }
  for (const [h, r] of [
    [55.418, 18.992],
    [68.621, 19.058],
    [92.331, 19.041],
    [123.271, 18.629],
    [187.161, 20.718],
    [201.42, 20.821],
    [213.61, 20.123],
    [221.967, 17.981],
  ]) {
    band(h, r + 0.047, 0.357, zinc)
  }
  for (let i = 0; i < 10; i++) {
    const t = (i * tau) / 10
    const r: V = [Math.cos(t), 0, Math.sin(t)]
    const p = mul(r, 13.263)
    g.g.turn(
      coat(steel),
      p,
      [
        [0, 3.49],
        [2.43, 3.118],
        [5.391, 1.689],
        [7.314, 1.61],
      ],
      17,
      up,
    )
    g.g.turn(
      coat(carbon),
      p,
      [
        [6.811, 0],
        [6.201, 1.463],
        [0, 3.21],
      ],
      17,
      up,
    )
    g.g.band(coat(aluminium), p, 0.07, 0.566, 3.619, 3.201, 0, 17, up)
    g.beam(steel, add(mul(r, 20.412), [0, 11.318, 0]), add(mul(r, 18.962), [0, 29.711, 0]), 1.73, 0.991)
    g.beam(zinc, add(mul(r, 19.096), [0, 30.132, 0]), add(mul(r, 19.096), [0, 98.512, 0]), 0.452, 0.33)
    if (i % 2 === 0)
      g.beam(armour, add(mul(r, 17.33), [0, 158, 0]), add(mul(r, 17.33), [0, 172.614, 0]), 1.14, 1.432)
  }
  for (const s of [-1, 1]) {
    // Short lateral flyback boosters, conical skirts and service braces.
    const p: V = [0, 0, 30.583 * s]
    g.g.turn(
      coat(aluminium),
      p,
      [
        [0.23, 6.53],
        [4.7, 4.86],
        [9, 4.86],
        [10.59, 10.775],
        [19.97, 10.71],
        [26.7, 9.691],
      ],
      24,
      up,
    )
    g.g.turn(
      coat(cream),
      p,
      [
        [26.61, 9.697],
        [115, 9.698],
        [119, 9.048],
        [124, 7.81],
        [137.51, 0.861],
        [137.91, 0],
      ],
      24,
      up,
    )
    for (const y of [16.607, 29.154, 78.143, 106.419, 113.35]) {
      const r = y < 20 ? 10.79 : 9.986
      g.g.band(coat(y === 106.419 ? oxide : steel), p, y, y + 1.33, r, r - 0.54, 0, 24, up)
    }
    for (const h of [37, 55, 61.74, 83.684, 97.664, 109.334]) {
      g.g.band(coat(armour), p, h, h + 0.313, 9.818, 9.691, 0, 24, up)
      g.box(steel, add(p, [-9.536, h, 0.612]), [1.451, 0.796, 2.619])
    }
    g.pipe(steel, add(p, [-9.867, 16, 0]), add(p, [-9.867, 115, 0]), 0.599)
    g.pipe(oxide, add(p, [-9.567, 20, 1.51]), add(p, [-9.567, 112, 1.51]), 0.289)
    g.box(armour, add(p, [0, 104.14, s * 10.423]), [2.483, 18.717, 3.523])
    g.box(blue, add(p, [0, 14, 0]), [5.14, 13.447, 23.447])
    for (const h of [31, 101]) g.box(steel, [0, h, s * 19.81], [8.487, 5.171, 7.617])
    for (let j = 0; j < 6; j++) {
      const h = 30.018 + j * 12.248
      g.box(steel, [s * 17.763, h, 7.97], [0.961, 10.614, 1.731])
      g.face(tile.equipment, s * 18.352, h, 7.919, 1.573, 10.491, s)
      g.box(zinc, [s * 17.319, h, -8.472], [0.806, 12.115, 1.161])
      g.box(blue, [s * 19.211, h, -3.671], [0.752, 0.888, 2.318])
      if (j % 2 === 0) {
        g.box(aluminium, [s * 18.711, h + 3.082, 1.681], [0.856, 3.641, 3.427])
        g.face(tile.vent, s * 19.186, h + 3.311, 1.681, 2.591, 2.457, s)
      }
    }
    for (let j = 0; j < 5; j++) {
      const b = (j - 2) * 5.638
      g.box(carbon, [s * 14.467, 163.817, b], [3.624, 10.548, 5.731])
      g.face(tile.grid, s * 16.347, 163.944, b, 5.416, 9.733, s)
    }
    g.face(tile.number, s * 19.86, 86.317, 0, 8.573, 8.773, s)
    // The upper umbilical occupies the east plate's station. Index the
    // pair around the same barrel to the unencumbered fore/aft faces.
    airport(g, 'booster', [0, 194.193, s * 20.753], 'z', s, 12.616, 6.742)
    g.box(cream, [0, 194.193, 20.212 * s], [13.22, 7.224, 0.997])
    const t = add(p, [0, 11.818, s * 8.151])
    g.g.loft(
      coat(steel),
      [
        [0, 9, 1.71, 1],
        [4.23, 8.717, 1.41, 0.733],
        [19.612, 1.671, 0.616, 0.426, -7.174],
      ],
      t,
      [
        [0, 0, s],
        [0, 1, 0],
        [-s, 0, 0],
      ],
    )
    g.pipe(carbon, [s * 19.368, 35, -2.719], [s * 19.366, 122, -2.719], 0.376)
  }
}

function holdDown(g: Works) {
  // Four refractory piers with a blast trench between them. The vehicle
  // load is taken by the carbon collar on the upper launch table.
  const a: V = [0, 0, 0]
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const p: V = [s * 41.376, 0, t * 39.661]
      course(
        g,
        concrete,
        p,
        [0, 20, 25, 5],
        [6, 19, 24, 6],
        [23, 11, 18, 4, -5 * s, 4 * t],
        [29, 12, 18, 5, -5 * s, 4 * t],
      )
      g.beam(steel, [s * 56, 8, t * 42], [s * 44, 27, t * 42], 4.173, 10.724)
      g.face(tile.vent, s * 53.081, 13.917, t * 47.228, 12.718, 8.76, s)
      g.lamp([s * 55, 24, t * 55], dawn, 4.871)
    }
    g.box(shale, [s * 38, 27, 0], [24, 7.213, 136])
    g.box(zinc, [s * 38, 30.871, 0], [25, 1.215, 137])
    g.box(carbon, [0, 28.31, s * 58], [80.213, 5.543, 12.182])
    g.roof(tile.grating, s * 39, 31.523, 0, 20.384, 125)
    g.face(tile.orange, s * 50.571, 30.613, 0, 85.217, 0.439, s)
    handrail(g, [s * 49.18, 31.53, -66], [s * 49.18, 31.53, 66], 28)
    g.box(steel, [0, 1.114, s * 111.364], [61.129, 2.268, 86.701])
    g.roof(tile.grating, 0, 2.283, s * 111.364, 44.842, 86.212)
    for (const t of [-1, 1]) {
      g.beam(concrete, [s * 26, 2, t * 151], [s * 26, 13, t * 61], 8.128, 7.188)
      g.beam(zinc, [s * 24, 6, t * 151], [s * 24, 17, t * 61], 0.697, 3.21)
    }
  }
  g.box(steel, [0, 26.391, 0], [68, 5.44, 92.161])
  for (const t of [-1, 1]) {
    for (let j = -3; j <= 3; j++) {
      const z = j * 17.5
      g.face(tile.equipment, t * 50.247, 27.812, z, 16.291, 5.133, t)
      g.lamp([t * 50.728, 29.266, z + 3.31], j % 2 ? dawn : arc, 3.577)
    }
    g.pipe(oxide, [t * 50, 22.21, -57], [t * 50, 22.21, 57], 0.819)
    g.pipe(steel, [t * 50, 20.161, -57], [t * 50, 20.161, 57], 0.911)
  }
  g.g.band(coat(carbon), a, 28.33, 34.78, 30.161, 18.941, 0.842, 36, up)
  g.g.band(coat(steel), a, 34.57, 36.727, 29.117, 19.243, 0.418, 36, up)
  for (let j = 0; j < 8; j++) {
    const t = (j * tau) / 8
    const ray: V = [Math.cos(t), 0, Math.sin(t)]
    g.beam(
      shale,
      add(mul(ray, 28.143), [0, 35.14, 0]),
      add(mul(ray, 20.514), [0, 44.19, 0]),
      2.991,
      3.318,
    )
  }
}

// One 15 m structural module shared by every lift stage.
function serviceFloor(g: Works) {
  g.box(steel, [0, 7.4, 0], [17.266, 14.882, 17.38])
  g.box(blue, [0, 14.49, 0], [36.531, 1.12, 37.69])
  g.box(armour, [0, 13.55, 0], [33.717, 0.871, 38.114])
  g.box(safety, [-15.817, 14.314, 0], [5.166, 0.49, 39.17])
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) g.box(armour, [s * 14.31, 7.19, t * 14.31], [2.511, 15.62, 2.584])
    g.beam(zinc, [s * 14.31, 0.12, -14.317], [s * 14.31, 13.84, 14.317], 1.427, 1.017)
    g.beam(steel, [s * 14.33, 0.12, 14.317], [s * 14.33, 13.84, -14.317], 1.334, 1.019)
    g.beam(armour, [-14.33, 0.12, s * 14.317], [14.31, 13.84, s * 14.317], 1.418, 0.973)
    g.face(tile.grid, s * 8.69, 7.41, 0, 16.981, 13.821, s)
    facade(g, tile.equipment, [0, 7.27, s * 8.733], 16.981, 13.721, 'z', s)
    g.face(tile.orange, s * 18.337, 14.359, 0, 21.115, 0.412, s)
    g.lamp([18.414 * s, 14.36, 12.723], dawn, 3.151)
  }
}

function umbilical(g: Works) {
  for (const s of [-1, 1]) {
    truss(g, [-12, 0, s * 7.217], [-59, 0, s * 7.217], [0, 6.631, 0], 6, 0.937)
    g.beam(steel, [-17, -9.57, s * 6.774], [-43, 0, s * 6.774], 1.766)
    g.pipe(oxide, [-12, 5.663, s * 6.228], [-62, 5.663, s * 6.228], 0.816)
    strip(g, tile.ribbon, [-21.54, 2.16, s * 7.787], [-52.394, 2.16, s * 7.787], 1.447, [0, 0, s])
    handrail(g, [-13, 7.662, s * 7.462], [-56, 7.662, s * 7.462], 10)
  }
  g.box(steel, [-36, 7, 0], [50, 1.19, 16.481])
  g.box(safety, [-58, 4.256, 0], [9.414, 10.34, 19.191])
  g.box(carbon, [-62, 4.256, 0], [5.413, 8.852, 17.184])
  g.lamp([-60, 9.664, 7.961], marker, 4.292, 1)
}

function vehicleTower(g: Works) {
  for (const t of [-1, 1]) {
    g.box(steel, [83, 130, t * 20.283], [14.626, 259.6, 8.587])
    g.box(armour, [83, 134, t * 23.283], [17.391, 256.162, 4.487])
    g.box(blue, [83, 266, t * 15], [37.61, 18.382, 13.314])
    g.face(tile.cladding, 74.221, 140, t * 22.943, 5.914, 229.717, -1)
    g.lamp([68, 276, t * 17], marker, 6.837, 1)
    for (let i = 0; i < 8; i++) {
      const h = 22 + 29.41 * i
      facade(g, i % 2 ? tile.grid : tile.equipment, [83, h, t * 25.66], 15.361, 28.212, 'z', t)
      facade(g, t === 1 ? tile.orange : tile.ice, [76.724, h, t * 25.729], 0.772, 26.18, 'z', t)
    }
  }
  for (let j = 0; j < 4; j++) {
    const x = 103 + j * 4.753
    conduit(
      g,
      [
        [x + 34, 8, -155],
        [x, 8, -155],
        [x, 8, j * 3.619 - 8],
        [x, 244, j * 3.619 - 8],
        [88, 244, j * 3.619 - 8],
      ],
      1.54,
      j === 0 ? oxide : j === 2 ? blue : aluminium,
    )
  }
  slab(g, blue, [83, 272, 0], [44.728, 14.36, 53.841], 6.106)
  slab(g, zinc, [83, 280.166, 0], [49.11, 2.39, 56.262], 5.971)
  slab(g, armour, [83, 283.78, 0], [31.772, 5.281, 33.884], 4.776)
  airport(g, 'tower', [60.309, 272, 0], 'x', -1, 37.913, 8.336)
  // Crane, power pack and suspension stays.
  for (const s of [-1, 1]) {
    truss(g, [2, 288, s * 5], [137, 288, s * 5], [0, 7.356, 0], 17, 1.073, oxide)
    g.beam(steel, [83, 311, s * 4], [3, 295.174, s * 5], 0.732)
    g.beam(steel, [83, 311, s * 4], [134, 295.174, s * 5], 0.771)
    g.beam(steel, [80, 292, s * 6], [83, 312, s * 4], 1.258)
  }
  g.box(steel, [127, 290, 0], [21.313, 9.671, 12.311])
  g.box(armour, [9, 288, 0], [12.615, 4.472, 12.29])
  g.lamp([2, 296.713, 0], marker, 5.77, 1)
  aerial(g, [83, 311, 0], 8.16)
}

function rods(g: Works) {
  const p: V = [0, 0, 0]
  course(g, steel, p, [0, 12, 12, 4], [41, 8, 8, 2], [65, 4, 4, 1])
  for (const s of [-1, 1]) {
    g.beam(armour, [s * 6, 45, 0], [s * 2, 287, 0], 2.154)
    g.beam(steel, [0, 53, s * 6], [0, 287, s * 2], 1.936)
  }
  g.pipe(zinc, [0, 48, 0], [0, 290, 0], 2.941, 9, 1.517)
  for (let i = 0; i < 11; i++) {
    const h = i * 20 + 65,
      r = 7 - i * 0.44
    g.box(steel, [0, h, 0], [2 * r, 1.12, 2 * r])
    for (const t of [-1, 1]) {
      g.beam(zinc, [t * r, h, 0], [0, h + 20, (r - 0.44) * t], 0.827)
      g.beam(armour, [0, h, t * r], [-(r - 0.44) * t, h + 20, 0], 0.694)
    }
  }
  aerial(g, [0, 288, 0], 32)
  g.lamp([0, 290, 0], arc, 3.59)
}

function catenary(g: Works, a: V, b: V) {
  const sag = Math.hypot(...sub(a, b)) * 0.064
  let previous = a
  for (let j = 1; j <= 16; j++) {
    const t = j / 16,
      p = add(add(a, mul(sub(b, a), t)), [0, -4 * t * (1 - t) * sag, 0])
    g.beam(armour, previous, p, 0.791)
    previous = p
  }
}

function yard(g: Works) {
  const p: V = [0, 0, 0]
  course(g, shale, p, [0, 153, 192, 29], [5, 151, 190, 28], [13, 143, 182, 26])
  slab(g, armour, [0, 13.313, 0], [290, 2.041, 367], 24)
  for (const s of [-1, 1]) {
    g.roof(tile.deck, 73 * s, 14.371, 0, 136, 311, 0x938f7f)
    g.roof(tile.deck, 0, 14.372, 167.531 * s, 223, 22.881, 0x8e8d84)
    g.roof(tile.grating, 61 * s, 14.467, 0, 2.164, 271.1)
    for (const t of [-1, 1]) {
      const b = t * 159
      g.lamp([s * 96, 14.717, b], dawn, 4.72)
      g.box(steel, [s * 96, 19.813, b], [56.483, 11.167, 21.362])
      g.box(armour, [s * 96, 25.534, b], [59.143, 1.192, 23.411])
      for (let i = -1; i <= 1; i++) fan(g, s * 96 + i * 16.16, 26.184, b, 6.037)
      facade(g, tile.grid, [s * 96, 19.112, b - t * 10.721], 54.632, 8.643, 'z', -t)
    }
  }
  for (let i = 0; i < 4; i++) {
    const y = 14.551
    g.box(carbon, [-104 + i * 14.8, y + 5.117, 110], [13.433, 10.117, 24.234])
    g.roof(tile.vent, -104 + i * 14.8, y + 10.291, 110, 13.197, 23.727)
    g.lamp([-104 + i * 14.8, y + 10.382, 118], running, 3.173)
  }
}

export function liftComplex(y: Yard) {
  const floors: Pose[] = [],
    arms: Pose[] = [],
    tables: Pose[] = [],
    vehicles: Pose[] = [],
    buildings: Pose[] = [],
    lightning: Pose[] = [],
    extensions: Pose[] = []
  for (const [i, [x, z]] of districts.launch.entries()) {
    const deck = elevation(x, z),
      scale = i ? 1.081 : 0.93,
      turn = i ? 2 : 0,
      side = i ? -1 : 1
    const foundation = deck + 14.367 * scale
    const site = (u: number, h: number, v: number): Pose => [
      x + side * scale * u,
      foundation + h * scale,
      z + side * scale * v,
      turn,
      scale,
      scale,
      scale,
    ]
    tables.push(site(0, 0, 0))
    vehicles.push(site(0, 33.48, 0))
    buildings.push(site(0, 0, 0))
    extensions.push([x, deck, z, turn, scale, scale, scale])
    for (let j = 0; j < 18; j++) floors.push(site(83, 15 * j, 0))
    for (const h of i ? [52, 102, 155, 191, 226] : [52, 98, 142, 187, 221, 253]) {
      const p = site(83, h, 0)
      if (i && h > 170) p[4] = scale * 1.077
      arms.push(p)
    }
    for (const s of [-1, 1]) for (const t of [-1, 1]) lightning.push(site(143 * s, 0, 187 * t))
  }
  y.order('Launch • pile cap', yard, ...extensions)
  y.order('Launch • cargo lifter', stack, vehicles[0])
  y.order('Launch • winged crew stack', passengerStack, vehicles[1])
  y.order('Launch • hold-down', holdDown, ...tables)
  y.order('Launch • utilities', vehicleTower, ...buildings)
  y.order('Launch • stairs', serviceFloor, ...floors)
  y.order('Launch • crew arms', umbilical, ...arms)
  y.order('Launch • terminals', rods, ...lightning)
  y.order(
    'Launch • lightning shield',
    (g) => {
      for (const s of [-1, 1]) catenary(g, [143 * s, 308, -187], [143 * s, 308, 187])
    },
    ...tables,
  )
}
