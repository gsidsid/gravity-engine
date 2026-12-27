import {
  type Works,
  up,
  tile,
  tau,
  steel,
  aluminium,
  oxide,
  carbon,
  safety,
  cream,
  glass,
} from '../port/kit'
import {
  course,
  slab,
  truss,
  facade,
  aerial,
  marker,
  running,
  arc,
  armour,
  shale,
  zinc,
} from '../port/fabrication'
import { type V, add } from '../vessel/geometry'
import { formedTube, metal } from '../port/metalwork'
import { brass, porcelain, ochre, ember, collar } from './metal'

// West field. A segmented cylindrical absorber faces the mirror beds.
// Stacked galleries and a separate return lift brace its blind flat side.
export function cascade(g: Works) {
  course(g, shale, [0, 0, 0], [0, 114, 120, 21], [18, 114, 120, 21], [66, 79, 90, 14], [87, 69, 81, 13])
  course(g, steel, [0, 0, 0], [81, 63, 75, 7], [181, 54, 54, 11], [418, 35, 34, 6], [509, 49, 38, 8])
  for (const s of [-1, 1]) {
    const foot: V = [s * 94, 15, 93],
      tip: V = [s * 36, 438, 33]
    g.g.beam(metal.enamel(ochre), foot, tip, 16.1, 23, 1.84)
    slab(g, brass, [s * 42, 420, 33], [20, 11, 42], 4)
    g.g.beam(metal.carbon(steel), [s * 42, 420, 33], [s * 37, 448, 27], 13, 15, 2.3)
    truss(g, [s * 97, 37, 32], [s * 46, 419, 19], [0, 0, 29], 23, 2.18, steel)
    g.pipe(brass, [s * 96, 23, -56], [s * 51, 472, -23], 9.32, 19, 4.4)
    g.pipe(armour, [s * 80, 12, -69], [s * 35, 431, -32], 4.42, 16)
    for (let j = 0; j < 15; j++) {
      const y = 109 + 22 * j,
        x = s * (86 - j * 3),
        z = 76 - 2.7 * j
      slab(g, j % 3 === 1 ? brass : zinc, [x * 0.5, y, 6], [Math.abs(x) + 13, 4.7, z * 2], 7)
      if (j % 3 === 0) {
        slab(g, glass, [x * 0.66, y + 5, 4], [Math.abs(x) * 0.81, 8, z * 2.2], 5)
        g.face(tile.glazing, x * 1.065 + s * 0.28, y + 5, 4, z * 2.01, 7.5, s)
        g.lamp([x * 1.08, y + 8, 18], arc, 4.3)
      }
      g.beam(armour, [x, y - 1, 15], [x * 0.93, j === 14 ? 446 : y + 21, -21], 2, 2)
    }
    g.pipe(steel, [s * 24, 54, 92], [s * 24, 519, 42], 3.4, 13)
    // The maintenance doors live on level return walls cut into the
    // sloping abutment. A vertical decal on the batter would hang in air.
    const x = s * 46
    course(g, armour, [x, 0, -98], [5, 37, 19, 3], [59, 37, 19, 3], [65, 33, 16, 4])
    slab(g, brass, [x, 60, -110], [77, 3, 25], 2)
    facade(g, tile.hangar, [x, 36.5, -117.13], 64, 42, 'z', -1)
    for (const d of [-1, 1]) {
      g.g.beam(metal.carbon(steel), [x + d * 33, 13, -117], [x + d * 33, 60, -117], 4, 3.26, 0.42)
      g.lamp([x + d * 29, 58, -119], arc, 2.8)
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = 40 - i * 17
    formedTube(
      g.g,
      i % 2 ? metal.enamel(oxide) : metal.satin(brass),
      [
        [x, 6, 113],
        [x, 77, 91],
        [x, 442, 42],
        [x, 490, 29],
      ],
      2.38,
      9,
      10,
    )
  }
  course(
    g,
    carbon,
    [0, 0, 0],
    [441, 48, 47, 12],
    [470, 80, 66, 8],
    [494, 81, 67, 8],
    [516, 108, 75, 9],
    [531, 108, 75, 9],
  )
  for (const s of [-1, 1]) {
    facade(g, tile.grating, [0, 525, s * 75.4], 179, 9.76, 'z', s)
    g.face(tile.offices, s * 81.21, 484, 1, 117, 15, s)
    g.beam(oxide, [s * 69, 479, 43], [s * 105, 536, 52], 11, 18)
    g.beam(oxide, [s * 57, 476, -47], [s * 105, 536, -59], 11, 18)
    g.lamp([s * 102, 531, -68], marker, 6, 1)
  }
  for (let j = 0; j < 18; j++) {
    const a = -1.026 + j * 0.114,
      b = a + 0.109
    const p = (q: number, y: number, r = 110): V => [Math.sin(q) * r, y, 41 - Math.cos(q) * r]
    const bottom = p(a, 531),
      top = p(a, 605, 119)
    g.sheet(
      j === 3 || j === 15 ? tile.grating : tile.orange,
      0xffb582,
      [top, p(b, 605, 119), p(b, 531), bottom],
      [Math.sin(a), -0.1, -Math.cos(a)],
    )
    g.sheet(
      tile.rib,
      0x544d45,
      [p(a, 605, 115), p(b, 605, 115), p(b, 531, 106), p(a, 531, 106)],
      [-Math.sin(a), 0.1, Math.cos(a)],
    )
    g.beam(armour, top, bottom, 2.24, 2.31)
    g.beam(porcelain, top, p(b + 0.008, 605, 119), 3.55, 4.2)
    g.pipe(brass, p(a, 593, 111), [41 * Math.sin(a), 516, 51], 1.19, 9)
    if (j % 3 === 1) g.lamp(p(a, 558, 115), ember, 6)
  }
  for (let j = -2; j <= 2; j++) {
    const x = j * 42
    const head: V = [x * 0.62, 588, 13]
    slab(g, brass, [x + 3, 531, 56], [16, 6, 15], 3)
    truss(g, [x, 532, 56], head, [6, 0, 0], 6, 1.1, oxide)
    slab(g, steel, [x * 0.62 + 3, 588, 13], [11, 5, 9], 1.8)
    const back: V = [head[0], 588, 41 - Math.sqrt(114 ** 2 - head[0] ** 2)]
    g.g.beam(metal.satin(steel), head, back, 3.2, 4.6, 0.46)
    g.g.beam(metal.enamel(ochre), head, [head[0], 526, -19], 3.6, 3.9, 0.51)
    if (j % 2 === 0) aerial(g, [x * 0.62, 588, 13], j === 0 ? 46 : 21)
  }
}

// The south distributor stores heat. Compression legs, pressure drums and
// twin quench stacks temper the return line when the launch stand draws gas.
export function thermocline(g: Works) {
  g.pipe(carbon, [0, 0, 0], [0, 30, 0], 119, 38, 106)
  collar(g, 17, 116, 13, shale, tile.grating)
  g.pipe(armour, [0, 28, 0], [0, 165, 0], 101, 38, 67)
  collar(g, 81, 96, 12, steel, tile.windows)
  collar(g, 139, 81, 10, oxide, tile.vent)
  for (const s of [-1, 1]) {
    const x = s * 47,
      h = s > 0 ? 568 : 489
    g.pipe(shale, [x, 118, 0], [x, 261, 0], 51, 32, 34)
    g.pipe(s === 1 ? porcelain : brass, [x, 261, 0], [x, h - 51, 0], 33.5, 32, 26)
    for (const k of [204, 286, 351, h - 51, h - 29]) {
      g.pipe(k === 286 ? oxide : steel, [x, k, 0], [x, k + 4, 0], k === 204 ? 48 : 36, 32)
    }
    for (let j = 0; j < 16; j++) {
      const a = (tau * j) / 16
      const p = (r: number, y: number): V => [x + r * Math.cos(a), y, r * Math.sin(a)]
      g.pipe(j % 4 ? steel : brass, p(40, 213), p(30, h - 42), 2.32, 9)
      g.pipe(ochre, p(29, h - 43), p(46, h - 5), 2.44, 9)
      const q = a + (tau * 0.94) / 16
      g.sheet(
        j % 5 ? tile.rib : tile.orange,
        j % 4 ? 0xcdc0a5 : 0x9e7651,
        [
          p(46, h - 5),
          [x + 46 * Math.cos(q), h - 5, 46 * Math.sin(q)],
          [x + 31 * Math.cos(q), h - 45, 31 * Math.sin(q)],
          p(31, h - 45),
        ],
        [Math.cos(a), -0.22, Math.sin(a)],
      )
      if (j % 4 === 0) g.lamp(p(42, h - 8), marker, 4.9, 1)
    }
    g.g.turn(
      metal.carbon(steel),
      [x, h, 0],
      [
        [-53, 24],
        [-42, 29],
        [-10, 43],
        [-8, 47],
        [-4, 47],
        [-3, 45],
        [-3, 36],
        [-5, 34],
        [-24, 31],
        [-24, 0],
      ],
      36,
      up,
    )
    g.roof(tile.turbine, x, h - 23.83, 0, 43, 43)
    for (let j = 0; j < 4; j++) {
      const z = (j - 1.5) * 43
      g.g.beam(metal.carbon(steel), [s * 95, 6, z], [s * 62, 181, z * 0.48], 9.5, 13, 1.58)
      formedTube(
        g.g,
        metal.satin(aluminium),
        [
          [s * 96, 9, z],
          [s * 82, 115, z * 0.9],
          [s * 62, 287, z * 0.35],
        ],
        3.21,
        13,
        12,
      )
      g.g.beam(metal.enamel(oxide), [s * 82, 115, z * 0.9], [s * 68, 115, z * 0.58], 5.8, 7.74, 1.05)
    }
    for (let j = 0; j < 5; j++) {
      const u = -62 + 31 * j
      g.pipe(j % 2 ? armour : cream, [u, 43, s * 72], [u, 211 + j * 26, s * 75], 12, 16, 11)
      g.pipe(steel, [u, 198 + j * 26, s * 75], [u, 205 + j * 26, s * 75], 12.67, 16)
      g.g.turn(
        metal.carbon(steel),
        [u, 211 + j * 26, s * 75],
        [
          [-2, 10],
          [-1, 11.74],
          [2, 11.74],
          [5, 8.25],
          [6.5, 4.4],
          [6.5, 0],
        ],
        16,
        up,
      )
      formedTube(
        g.g,
        metal.satin(brass),
        [
          [u, 212 + j * 26, s * 75],
          [u, 232 + j * 26, s * 75],
          [x, 264 + j * 26, s * 17],
        ],
        3.37,
        8.2,
        10,
      )
    }
  }
  // Three distinct chords make a triangular mast. Both bridge chords
  // land on the inward post. Above the short stack all bridges cross to
  // the taller drum and end below its quench rim.
  const legs: V[] = [
    [0, 49, 92],
    [18, 49, 92],
    [9, 49, 76],
  ]
  for (const [i, a] of legs.entries()) {
    const b = legs[(i + 1) % legs.length]
    g.g.beam(metal.carbon(steel), a, add(a, [0, 576, 0]), 2.6, 2.6, 0.36)
    for (let j = 0; j < 36; j++) {
      const k = j % 2
      g.beam(
        i === 0 ? ochre : steel,
        add(a, [0, (j + k) * 16, 0]),
        add(b, [0, (j + 1 - k) * 16, 0]),
        1.47,
      )
      if (j % 4 === 0) g.beam(armour, add(a, [0, 16 * j, 0]), add(b, [0, 16 * j, 0]), 1.64)
    }
  }
  slab(g, steel, [9, 624, 85], [24, 3, 23], 3.1)
  for (let j = 0; j < 9; j++) {
    const y = j === 8 ? 541 : 187 + j * 47
    const x = j % 2 || j > 5 ? 47 : -47
    const a: V = [9, y, 76],
      b: V = [x, y, 23]
    truss(g, a, b, [0, 9, 0], 7, 1.38, safety)
    g.g.beam(metal.carbon(steel), a, b, 1.14, 5.2, 0.19)
    slab(g, armour, [9, y, 84], [24, 2.9, 22], 3)
    g.lamp([9, y + 2, 95], running, 3.71)
  }
  aerial(g, [0, 624, 91], 13)
}
