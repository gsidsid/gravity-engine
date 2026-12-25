import { type V, tau, along } from '../vessel/geometry'
import {
  type Works,
  coat,
  up,
  tile,
  night,
  steel,
  cream,
  aluminium,
  safety,
  oxide,
  carbon,
  blue,
} from './kit'
import {
  aerial,
  arc,
  armour,
  course,
  dawn,
  facade,
  fan,
  handrail,
  marker,
  running,
  shale,
  slab,
  strip,
  truss,
  zinc,
} from './fabrication'

// Independent profiles for the dispatch blocks. Both the 229 m utility
// towers and 67 m workshops fit the same nominal 98 m square. Their sites
// and physical dimensions come from the survey, including the roof plant.
const centre: V = [0, 0, 0]
const radial = (n: number, r: number, y: number): V => [r * Math.cos(n), y, r * Math.sin(n)]

/** Stack a circular observation deck from tangent window panels.
 * Recessed mullions carry the overhanging roof. */
function gallery(g: Works, lo: number, hi: number, r: number, beams: number, lit: boolean) {
  const dr = tau / beams
  const out = r * Math.cos(0.5 * dr)
  g.g.turn(
    coat(night),
    centre,
    [
      [lo - 1, 0],
      [lo - 1, r - 0.7],
      [hi, r - 0.7],
      [hi, 0],
    ],
    beams,
    up,
  )
  for (let j = 0; j < beams; j++) {
    const a = j * dr,
      b = (j + 1) * dr,
      c = (a + b) / 2
    const y = (lo + hi) * 0.5
    strip(
      g,
      j % 9 === 3 ? tile.grid : tile.offices,
      radial(a, r, y),
      radial(b, r, y),
      hi - lo,
      radial(c, 1, 0),
    )
    g.beam(
      j % 4 ? steel : armour,
      radial(a, r + 0.32, lo - 0.11),
      radial(a, r + 0.32, hi + 0.49),
      0.873,
      0.916,
    )
    if (j % 4 === 0) {
      strip(
        g,
        lit ? tile.orange : tile.ice,
        radial(a, r + 1.02, hi),
        radial(b, r + 1.02, hi),
        0.523,
        radial(c, 1, 0),
      )
      g.lamp(radial(c, out + 1.312, hi - 0.2), lit ? dawn : arc, 3.073)
    }
  }
  g.g.turn(
    coat(armour),
    centre,
    [
      [hi - 0.27, r],
      [hi - 0.16, r + 1.382],
      [hi + 1.34, r + 1.382],
      [hi + 1.34, r - 1],
    ],
    beams,
    up,
  )
}

/** West apron purge-gas separator. The heat exchanger, service hoist
 * and paired insulated lines are outside the pressure column. */
export function separator(g: Works) {
  course(g, shale, centre, [0, 47, 46, 10], [9, 46, 46, 10], [28, 41, 38, 11], [33, 40, 37, 11])
  slab(g, zinc, [0, 33.081, 0], [87, 4.223, 81], 10)
  g.g.turn(
    coat(0x857c67),
    centre,
    [
      [32, 34.527],
      [54, 30.167],
      [69, 25.237],
      [147, 25.237],
      [161, 24.024],
      [171, 15.257],
      [173, 7.113],
      [173, 0],
    ],
    32,
    up,
  )
  for (const y of [57, 74, 102, 128, 142, 161]) {
    const r = y === 57 ? 30 : 25.623
    g.g.turn(
      coat(y === 128 ? oxide : steel),
      centre,
      [
        [y - 1.33, r - 0.973],
        [y - 1.11, r + 1.44],
        [y + 1.92, r + 1.44],
        [y + 2.45, r - 0.62],
      ],
      32,
      up,
    )
  }
  for (let j = 0; j < 16; j++) {
    const t = (j * tau) / 16
    g.beam(zinc, radial(t, 25.8, 67), radial(t, 25.8, 149), 0.771, 1.208)
    g.beam(shale, radial(t, 37.1, 35), radial(t, 27.23, 74), 1.842, 2.94)
    if (j % 4 === 2) {
      g.beam(steel, radial(t, 37.247, 36), radial(t, 37.247, 165), 3.137, 5.109)
      g.beam(aluminium, radial(t, 37.21, 165), radial(t, 23.527, 166), 3.41)
      g.lamp(radial(t, 38.6, 151), dawn, 4.233)
    }
  }
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      g.face(tile.equipment, s * 43.781, 14.739, t * 14.21, 26.114, 18.223, s)
      g.box(blue, [s * 43.214, 14.187, t * 14.21], [0.92, 20.17, 27.012])
      const x = s * 13 + 4
      g.pipe(t === 1 ? aluminium : blue, [x, 24, t * 36], [x, 172, t * 36], 2.631, 12)
      g.pipe(zinc, [x, 169, t * 36], [x, 169, 0], 2.591, 10)
      for (const h of [61, 89, 125, 148]) g.beam(steel, [x, h, 20 * t], [x, h, 36 * t], 2.68, 4.115)
    }
    g.box(blue, [34 * s, 99, 0], [6.317, 127, 21.922])
    for (let i = 0; i < 5; i++) {
      const h = 49 + i * 24.8
      g.face(tile.vent, s * 37.317, h, 0, 20.139, 22.37, s)
      g.box(armour, [34 * s, h + 11.731, 0], [10.217, 1.543, 23.313])
    }
    g.face(tile.ice, 37.34 * s, 148, 8.192, 1.128, 19.08, s)
    g.lamp([42 * s, 35, -22], running, 5.161)
  }
  slab(g, blue, [0, 171, 0], [79, 8.471, 75], 18)
  gallery(g, 175, 186, 34, 20, true)
  g.g.turn(
    coat(steel),
    centre,
    [
      [186, 34.7],
      [191, 30.1],
      [195, 29.42],
      [195, 0],
    ],
    24,
    up,
  )
  g.pipe(zinc, [0, 195, 0], [0, 197, 0], 25.46, 24)
  g.roof(tile.turbine, 0, 197.14, 0, 35.33, 35.33)
  aerial(g, [-19.364, 195, 13.57], 30.191)
  aerial(g, [-23.176, 195, 6.32], 12.248)
}

/** Offset lift cores joined by an inhabited bridge with an open truss
 * below. A visible slot through the centre breaks up the skyline. */
export function skybridge(g: Works) {
  course(g, steel, centre, [0, 47, 47, 7], [11, 47, 46, 7], [19, 44, 44, 6])
  slab(g, armour, [0, 20, 0], [96, 3.417, 95], 8)
  for (const s of [-1, 1]) {
    const x = 25 * s,
      z = 7 * s,
      top = s > 0 ? 209 : 164
    course(
      g,
      blue,
      [x, 0, z],
      [19, 20, 36, 6],
      [58, 17, 31, 4],
      [top - 22, 16, 29, 7],
      [top, 14, 23, 8, 0, 6 * s],
    )
    for (let j = 0; j < 5; j++) {
      const height = (top - 51) / 5
      const y = 32 + height * (j + 0.5)
      g.box(carbon, [x + s * 16, y, z], [5.72, height - 0.711, 47.714])
      g.face(tile.offices, s * 43.935, y, z, 46.67, height - 1.63, s)
      for (const t of [-1, 1]) {
        g.beam(
          steel,
          [x + t * 13.17, y - 0.53 * height, z + 30.03],
          [x + t * 13.247, y + 0.53 * height, z + 30.04],
          3.117,
          3.191,
        )
        facade(g, tile.offices, [x, y, z + t * 31.2], 24.161, height - 2.36, 'z', t)
      }
      slab(g, j === 2 ? zinc : steel, [x, y + height * 0.5, z], [41.721, 2.35, 65.673], 6.497)
      g.face(
        j === 4 ? tile.ribbon : tile.ice,
        46.05 * s,
        y + height * 0.5,
        z,
        43.719,
        j === 4 ? 1.411 : 0.384,
        s,
      )
    }
    g.beam(armour, [44 * s, 22, z - 23], [44 * s, top - 18, z + 10], 4.228, 3.712)
    g.beam(zinc, [45.218 * s, top - 19, z + 10], [35 * s, top - 0.4, z + 21], 3.517)
    g.lamp([43 * s, top - 19, z + 12], arc, 4.346)
    g.box(carbon, [x, top - 2, z - 9 * s], [22.716, 9.743, 32.256])
    fan(g, x, top + 2.908, z - 13 * s, 8.106)
    aerial(g, [x - 7, top + 2.6, z + 4 * s], s === 1 ? 15.33 : 34.017)
    g.face(tile.hangar, 47.071 * s, 10, 0, 64.775, 17.241, s)
  }
  for (const y of [66, 137]) {
    slab(g, blue, [0, y, 0], [51, 14.73, 58.129], 6)
    for (const s of [-1, 1]) {
      truss(g, [-21, y - 11, s * 28.61], [21, y - 11, s * 28.61], [0, 6.417, 0], 6, 0.749, armour)
      facade(g, tile.windows, [0, y + 0.73, 29.219 * s], 43.117, 10.673, 'z', s)
      g.lamp([0, y - 5.4, 29.712 * s], running, 4.28)
    }
  }
}

/** A road along local X, in the building's own units. */
export type Passage = { from: number; to: number; clear: number }

/** Ground-floor piers on both sides of a road, up to its headroom. A
 * side with too little depth left for a pier stays open to the street. */
export function underpass(
  g: Works,
  color: number,
  x: number,
  halfX: number,
  halfZ: number,
  { from, to, clear }: Passage,
) {
  for (const [a, b, wall, s] of [
    [-halfZ, from, from, 1],
    [to, halfZ, to, -1],
  ]) {
    if (b - a < 4) continue
    slab(g, color, [x, clear * 0.5, (a + b) * 0.5], [halfX * 2, clear, b - a], 2.4)
    facade(g, tile.ice, [x, clear * 0.82, wall + s * 0.12], halfX * 2 - 6, 0.42, 'z', s)
  }
  // Without a far pier the storey above ends just past the near one.
  const middle = halfZ - to < 4 ? from + 1 : (from + to) * 0.5
  for (const s of [-1, 1]) g.lamp([x + s * (halfX - 1.2), clear - 0.35, middle], running, 2.31)
}

/** A long barrel-vaulted assembly bay and asymmetrical traversing crane.
 * These buildings occupy deeper plots than the services workshops. */
export function dryHall(g: Works, road?: Passage) {
  if (road) {
    underpass(g, shale, 0, 48, 46.5, road)
    slab(g, shale, [0, (16 + road.clear) * 0.5, 0], [96, 16 - road.clear, 93], 6.47)
  } else slab(g, shale, [0, 8, 0], [96, 16, 93], 6.47)
  const axis = along([0, 0, 0], [0, 0, 1])
  g.g.turn(
    coat(0x85847e),
    [0, 12, 0],
    [
      [-40, 0],
      [-40, 37],
      [40, 37],
      [40, 0],
    ],
    24,
    axis,
    -Math.PI * 0.5,
    Math.PI * 0.5,
  )
  for (const z of [-40, -27, -14, -1, 12, 25, 40]) {
    g.g.turn(
      coat(z === -40 ? oxide : steel),
      [0, 12, z],
      [
        [-0.78, 36.73],
        [-0.78, 38.312],
        [0.78, 38.312],
        [0.78, 36.71],
      ],
      16,
      axis,
      -Math.PI * 0.5,
      Math.PI * 0.5,
    )
    if (z !== 40) {
      for (const s of [-1, 1]) {
        g.box(blue, [s * 40, 17, z + 6.5], [10.937, 9.276, 12.33])
        g.face(tile.windows, s * 45.514, 17, z + 6.5, 11.421, 7.917, s)
        // The buttress above a road springs from the deck over it.
        const over = road && z + 1.77 > road.from && z - 1.77 < road.to
        g.beam(armour, [s * 46, over ? road.clear + 2 : 5, z], [s * 36, 28, z], 1.86, 3.532)
      }
    }
  }
  for (const s of [-1, 1]) {
    g.box(blue, [0, 18, 42 * s], [44.69, 35.972, 7.34])
    facade(g, tile.hangar, [0, 17.7, s * 45.812], 42.938, 35.042, 'z', s)
    facade(g, tile.orange, [0, 35.291, s * 45.874], 37.218, 0.742, 'z', s)
    g.lamp([s * 13, 35.451, 46.25 * s], dawn, 3.319)
    g.beam(oxide, [s * 45, 10, -12], [s * 42, 58, -12], 3.417, 4.37)
    g.beam(armour, [s * 44, 16, -37], [s * 42, 57, -12], 2.725)
    g.beam(steel, [s * 44, 11, 7], [s * 42, 52, -12], 2.337)
    g.lamp([s * 42, 62, -13], marker, 3.453, 1)
  }
  truss(g, [-45, 55, -12], [45, 55, -12], [0, 6.14, 0], 12, 1.122, oxide)
  g.box(blue, [-24, 59, -12], [14.363, 9.273, 9.817], 0.731)
  facade(g, tile.glazing, [-24, 58.33, -17.112], 13.17, 5.617, 'z', -1)
}

/** Condenser pair with outdoor heat-rejection banks, louvers, fins and
 * a narrow inspection catwalk. Fitted around the launch zones. */
export function cascade(g: Works) {
  course(g, steel, centre, [0, 48, 47, 7], [8, 47, 46, 8], [13, 42, 41, 9])
  slab(g, armour, [0, 14, 0], [92, 2.733, 91], 6)
  for (const s of [-1, 1]) {
    const p: V = [20 * s, 0, 13 * s]
    const h = s < 0 ? 61 : 46
    g.g.turn(
      coat(s < 0 ? aluminium : shale),
      p,
      [
        [15, 19.62],
        [21, 19.1],
        [31, 15.271],
        [h - 6, 14.614],
        [h, 16.23],
        [h, 12.512],
        [h - 9, 11.12],
        [h - 9, 0],
      ],
      20,
      up,
    )
    for (const v of [19, 23, h - 8, h - 1]) {
      const r = v < 27 ? 19.61 : 16.33
      g.g.turn(
        coat(v === h - 8 ? oxide : steel),
        p,
        [
          [v, r - 1.42],
          [v, r],
          [v + 1.312, r],
          [v + 1.312, r - 1.51],
        ],
        20,
        up,
      )
    }
    g.roof(tile.turbine, p[0], h - 8.88, p[2], 16.2, 16.2)
    g.lamp([20 * s, h + 0.44, 28 * s], marker, 3.174, 1)
    const z = -25 * s
    g.box(carbon, [26 * s, 24, z], [37, 17.23, 25])
    for (let j = 0; j < 5; j++) {
      const x = s * (12.03 + j * 6.881)
      g.box(zinc, [x, 34, z], [5.051, 3.637, 26.301])
      g.roof(tile.vent, x, 35.972, z, 4.837, 25.943)
    }
    g.face(tile.equipment, 44.6 * s, 24, z, 23.643, 15.917, s)
    g.face(tile.ice, 44.699 * s, 31, z, 21.161, 0.642, s)
    g.pipe(blue, [39.911 * s, 31, z], [39.911 * s, 31, 13 * s], 1.692, 9)
    g.lamp([45 * s, 31, z], arc, 3.419)
    facade(g, tile.equipment, [0, 5, 46.317 * s], 63.719, 8.521, 'z', s)
  }
  g.box(steel, [0, 26, 0], [6.743, 4.362, 81.141])
  g.roof(tile.grating, 0, 28.246, 0, 6.33, 80.214)
  handrail(g, [-3.1, 28.3, -40], [-3.1, 28.3, 40], 21)
}

/** Side-loading, cylindrical tow-train exchange. The two dwell tracks
 * pass between raised ticket galleries and an exposed gantry beam. */
export function crossing(g: Works) {
  for (const s of [-1, 1]) {
    const x = s * 34
    course(g, steel, [x, 0, 0], [0, 14, 46, 5], [16, 14, 43, 4], [48, 9, 37, 4], [77, 11, 36, 6])
    g.box(blue, [x, 52, 0], [22, 27.437, 58.628])
    g.face(tile.offices, 45.132 * s, 52, 0, 56.182, 25.923, s)
    g.box(armour, [x, 66, 0], [26, 4, 69])
    g.face(tile.ice, 47.167 * s, 66, 0, 63.117, 0.737, s)
    g.beam(zinc, [45.774 * s, 3, 36], [43 * s, 66, 28], 2.511, 5.429)
    g.beam(oxide, [45.774 * s, 3, -36], [43 * s, 66, -28], 2.511, 5.429)
    g.lamp([46 * s, 66, 21], arc, 4.916)
    truss(g, [-43, 64, s * 28], [43, 64, s * 28], [0, 9, 0], 10, 1.271, steel)
    g.box(carbon, [0, 77, s * 29], [71, 11, 7])
    facade(g, tile.transit, [0, 77, 32.631 * s], 68, 8.486, 'z', s)
  }
  const axis = along([0, 0, 0], [0, 0, 1])
  for (const s of [-1, 1]) {
    const p: V = [18 * s, 80, 0]
    g.g.turn(
      coat(cream),
      p,
      [
        [-37, 0],
        [-37, 13],
        [37, 13],
        [37, 0],
      ],
      14,
      axis,
      -Math.PI * 0.5,
      Math.PI * 0.5,
    )
    for (const b of [-35, -18, 0, 18, 35])
      g.g.turn(
        coat(shale),
        [p[0], 80, b],
        [
          [-0.82, 12.7],
          [-0.82, 14.17],
          [0.82, 14.17],
          [0.82, 12.7],
        ],
        14,
        axis,
        -Math.PI * 0.5,
        Math.PI * 0.5,
      )
    for (const t of [-1, 1]) g.beam(safety, [31 * s, 81, 37 * t], [5 * s, 81, 37 * t], 0.773)
  }
}
