import {
  type Works,
  tile,
  tau,
  steel,
  night,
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
  conduit,
  marker,
  running,
  arc,
  armour,
  shale,
  zinc,
} from '../port/fabrication'
import type { V } from '../vessel/geometry'
import { brass, porcelain, ochre, ember, collar } from './metal'

// West field. A segmented cylindrical absorber faces the mirror beds.
// Stacked galleries and a separate return lift brace its blind flat side.
export function cascade(g: Works) {
  course(g, shale, [0, 0, 0], [0, 114, 120, 21], [18, 114, 120, 21], [66, 79, 90, 14], [87, 69, 81, 13])
  course(g, steel, [0, 0, 0], [81, 63, 75, 7], [181, 54, 54, 11], [418, 35, 34, 6], [509, 49, 38, 8])
  for (const s of [-1, 1]) {
    const foot: V = [s * 94, 15, 93],
      tip: V = [s * 36, 438, 33]
    g.beam(ochre, foot, tip, 16.1, 23)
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
      g.beam(armour, [x, y - 3, 15], [x * 0.93, y + 15, -21], 2, 2)
    }
    g.pipe(steel, [s * 24, 105, 88], [s * 24, 519, 42], 3.4, 13)
    facade(g, tile.hangar, [s * 46, 38, -111], 64, 39, 'z', -1)
  }
  for (let i = 0; i < 5; i++) {
    const x = 40 - i * 17
    conduit(
      g,
      [
        [x, 6, 113],
        [x, 77, 91],
        [x, 442, 42],
        [x, 540, 35],
      ],
      2.38,
      i % 2 ? oxide : brass,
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
    truss(g, [x, 541, 56], [x * 0.62, 588, 13], [6, 0, 0], 6, 1.1, oxide)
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
      g.pipe(ochre, p(30, h - 42), p(46, h - 5), 2.44, 9)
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
    g.pipe(night, [x, h - 8, 0], [x, h - 3, 0], 46, 36)
    g.roof(tile.turbine, x, h - 2.76, 0, 62, 62)
    for (let j = 0; j < 4; j++) {
      const z = (j - 1.5) * 43
      g.beam(steel, [s * 95, 6, z], [s * 62, 181, z * 0.66], 9.5, 13)
      g.pipe(oxide, [s * 93, 15, z], [s * 74, 140, z * 0.92], 3.1, 13)
      g.pipe(aluminium, [s * 82, 115, z], [s * 62, 287, z * 0.52], 3.3, 12)
    }
    for (let j = 0; j < 5; j++) {
      const u = -62 + 31 * j
      g.pipe(j % 2 ? armour : cream, [u, 43, s * 72], [u, 211 + j * 26, s * 75], 12, 16, 11)
      g.pipe(steel, [u, 198 + j * 26, s * 75], [u, 205 + j * 26, s * 75], 12.67, 16)
      conduit(
        g,
        [
          [u, 203 + j * 26, s * 75],
          [u, 222 + j * 26, s * 66],
          [x, 264 + j * 26, s * 17],
        ],
        3.37,
        brass,
      )
    }
  }
  truss(g, [0, 49, 92], [0, 625, 91], [18, 0, 0], 38, 2.3, steel)
  truss(g, [0, 49, 92], [0, 625, 91], [0, 0, -17], 38, 2.33, ochre)
  for (let j = 0; j < 9; j++) {
    const y = 187 + j * 47
    const x = j % 2 ? 47 : -47
    truss(g, [8, y, 84], [x, y, 29], [0, 9, 0], 7, 1.38, safety)
    g.lamp([9, y, 93], running, 3.71)
  }
  aerial(g, [0, 624, 91], 13)
}
