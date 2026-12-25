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
} from '../port/kit'
import {
  course,
  slab,
  truss,
  facade,
  fan,
  conduit,
  handrail,
  marker,
  running,
  arc,
  armour,
  shale,
  zinc,
} from '../port/fabrication'
import { brass, porcelain, ochre, ember, here, collar } from './metal'

// A north-south process line. The four adjacent long footprints represent
// screening, washed ore, covered annealing drums and the outgoing billet mill.
export function line(g: Works, stage: number) {
  course(g, steel, [0, 0, 0], [0, 101, 336, 12], [8, 100, 334, 13], [14, 93, 329, 10])
  for (const s of [-1, 1]) {
    const x = 88 * s
    g.pipe(carbon, [x, 17, -321], [x, 17, 323], 2.48, 12)
    truss(g, [s * 76, 22, -315], [s * 76, 22, 315], [0, 13, 0], 30, 1.38, oxide)
    for (let j = 0; j < 14; j++) {
      const z = j * 47 - 306
      g.beam(armour, [s * 87, 7, z], [s * 69, 43, z + 8], 5)
      g.face(j % 3 ? tile.vent : tile.equipment, s * 83, 17, z, 36, 11, s)
      if (j % 2 === 0) g.lamp([x, 27, z], running, 3.1)
    }
  }
  if (stage === 0) {
    // Rock hoppers have angled walls, a clear throat and a travelling feed.
    for (let j = 0; j < 5; j++) {
      const z = -244 + j * 122
      course(g, shale, [0, 0, z], [12, 33, 30, 7], [31, 46, 33, 4], [57, 66, 54, 9])
      g.roof(tile.grating, 0, 57.1, z, 111, 87, 0x4a4241)
      for (const s of [-1, 1]) {
        g.box(ochre, [s * 62, 57, z], [7, 5, 103])
        g.box(armour, [0, 57, z + s * 50], [119, 5, 7])
        for (let i = -2; i <= 2; i++)
          g.beam(steel, [s * 36, 17, z + i * 13], [s * 65, 57, z + i * 21], 3.1, 3.31)
      }
      for (let j = 0; j < 11; j++) {
        const x = 43 * Math.sin(j * 19.7 + z),
          v = 27 * Math.cos(j * 1.756 + z)
        g.pipe(
          j % 3 ? 0x674639 : 0x835a3f,
          [x, 56, z + v],
          [x + 2.5, 58 + 5 * Math.sin(j + z) ** 2, z + v + 4],
          10.2,
          9,
          3,
        )
      }
    }
    for (const x of [-12, 12]) truss(g, [x, 71, -311], [x, 71, 311], [0, 12, 0], 27, 1.74, brass)
    g.box(night, [0, 74, 0], [19, 3, 612])
    for (const z of [-315, -100, 131, 315]) {
      for (const s of [-1, 1]) g.beam(steel, [s * 59, 14, z], [s * 11, 82, z], 5.42, 6)
      g.lamp([13, 82, z], marker, 4, 1)
    }
  } else if (stage === 1) {
    for (const s of [-1, 1]) {
      const x = s * 39
      g.pipe(s === -1 ? porcelain : armour, [x, 42, -301], [x, 42, 314], 26, 28)
      g.pipe(steel, [x, 42, -307], [x, 42, -299], 27.6, 24)
      facade(g, tile.turbine, [x, 42, -307.13], 38, 38, 'z', -1)
      g.pipe(oxide, [x, 42, 314], [x, 42, 322], 27, 24, 20)
      for (let j = 0; j < 13; j++) {
        const z = j * 46 - 274
        g.pipe(j % 2 ? brass : steel, [x, 42, z - 2], [x, 42, z + 2], 27.64, 28)
        g.beam(shale, [x, 69, z], [x + s * 31, 19, z], 4, 4.6)
        if (j % 3 === 1) g.pipe(steel, [x, 68, z], [0, 79, z], 3.21, 10)
      }
    }
    g.pipe(ochre, [0, 76, -324], [0, 76, 324], 7.4, 13)
    for (let i = 0; i < 11; i++) {
      const z = -287 + 58 * i
      g.box(steel, [0, 78, z], [27, 4, 16])
      g.roof(tile.grating, 0, 80.21, z, 26, 14)
      g.lamp([0, 81, z], arc, 2.38)
    }
  } else {
    // Still-hot stock can be seen through alternating shutters.
    for (let j = 0; j < 8; j++) {
      const z = -276 + j * 78
      slab(g, armour, [0, 27, z], [143, 28, 61], 8)
      for (const s of [-1, 1]) {
        g.face(tile.grating, s * 71.59, 27, z, 41, 22, s)
        truss(g, [s * 65, 29, z - 31], [s * 53, 74, z - 31], [0, 0, 15], 5, 2.19, steel)
      }
      if (j === 2 || j === 5) continue
      slab(g, j % 3 === 1 ? porcelain : brass, [0, 60, z], [137, 35, 51], 9)
      g.roof(j % 2 ? tile.rib : tile.equipment, 0, 78, z, 118, 47)
      for (const s of [-1, 1]) g.face(tile.vent, s * 68.68, 59, z, 32, 23, s)
    }
    for (let j = -3; j <= 3; j++) {
      const x = j * 12.2
      g.pipe(j % 2 ? oxide : brass, [x, 47, -317], [x, 47, 317], 5.17, 12)
      for (const z of [-116, 111]) g.lamp([x, 51, z], ember, 4.52)
    }
    g.pipe(steel, [-49, 57, -321], [49, 57, -321], 9, 19)
  }
}

export function thermalPlant(g: Works, k: number) {
  // Multiple cooling technologies share service plinths and duct spacing.
  const pairs = k === 2
  const cryo = k === 1
  const h = k === 0 ? 64 : k === 3 ? 81 : 69
  course(g, shale, [0, 0, 0], [0, 49, 48, 8], [6, 49, 48, 8], [17, 35, 38, 5])
  if (pairs) {
    for (const x of [-21, 21]) {
      g.pipe(steel, [x, 15, 0], [x, 69, 0], 17, 24)
      g.pipe(oxide, [x, 69, 0], [x, 85, 0], 17, 24, 13.7)
      for (const y of [19, 35, 54, 74])
        g.pipe(y === 74 ? brass : carbon, [x, y, 0], [x, y + 2, 0], 17.61, 18)
      g.roof(tile.turbine, x, 85.28, 0, 20, 20)
      g.pipe(steel, [x, 74, 0], [x, 96, 0], 0.81, 8)
      g.lamp([x, 96, 0], marker, 3, 1)
    }
    slab(g, armour, [0, 52, 0], [11, 69, 69], 4)
    for (const s of [-1, 1]) g.face(tile.grating, s * 5.62, 49, 0, 64, 57, s)
  } else if (cryo) {
    g.pipe(cream, [0, 16, 0], [0, 79, 0], 32, 32)
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 24,
        b = ((i + 1) * tau) / 24
      g.pipe(
        porcelain,
        [0, 79 + 17 * Math.sin(a), 0],
        [0, 79 + 17 * Math.sin(b), 0],
        32 * Math.cos(a),
        32,
        Math.max(0.083, 32 * Math.cos(b)),
      )
    }
    collar(g, 56, 32.6, 6, steel, tile.ribbon)
    for (let j = 0; j < 7; j++) {
      const a = (j * tau) / 7
      conduit(
        g,
        [here(a, 42, 6), here(a, 36, 42), here(a, 36, 82), here(a, 18, 92)],
        1.72,
        j % 3 ? steel : brass,
      )
    }
  } else {
    course(g, armour, [0, 0, 0], [14, 26, 37, 7], [31, 22, 25, 3], [h - 9, 37, 37, 7], [h, 37, 37, 7])
    for (const s of [-1, 1]) {
      g.beam(steel, [s * 44, 9, -26], [s * 32, h, -29], 6.7, 9)
      g.face(tile.glazing, s * 37.24, h - 4.5, 0, 57, 7, s)
      g.lamp([s * 38, h - 2, 0], arc, 3)
      for (let j = -1; j <= 1; j++)
        g.pipe(j ? zinc : brass, [s * 43, 6, 14 * j], [s * 37, h - 6, j * 14], 2.6, 9)
    }
    if (k === 3) {
      for (const s of [-1, 1]) fan(g, 0, h, s * 17, 14)
      handrail(g, [34, h, -25], [34, h, 25], 12)
    } else {
      g.pipe(steel, [0, h, 0], [0, 94, 0], 24, 26, 19)
      collar(g, 91, 19, 5, oxide, tile.orange)
      g.roof(tile.grating, 0, 96.42, 0, 26, 26)
      for (const x of [-28, 28]) g.pipe(aluminium, [x, h, 0], [x, 88, 0], 2.2, 9)
      g.lamp([0, 96, 0], ember, 6)
    }
  }
  for (const s of [-1, 1]) {
    const z = 32 * s
    g.pipe(oxide, [0, 17, z], [0, 17, 50 * s], 4, 12)
    truss(g, [-28, 12, z], [28, 12, z], [0, 8, 0], 9, 1.24, safety)
  }
}
