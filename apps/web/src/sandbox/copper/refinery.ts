import { Works, steel, oxide, safety, carbon, tile, tau } from '../port/kit'
import {
  course,
  slab,
  truss,
  conduit,
  handrail,
  running,
  marker,
  arc,
  armour,
  zinc,
  shale,
  type Yard,
} from '../port/fabrication'
import { receiver } from './receiver'
import { here, collar, brass, porcelain, scaled } from './metal'
import { line, thermalPlant } from './rolling'
import { cascade, thermocline } from './collectors'
import { exchange } from './exchange'
import { plates } from './plan'

function fractionator(g: Works) {
  // Paired tanks, insulated descent lines, catwalks and pressure heads.
  for (const s of [-1, 1]) {
    const x = s * 19
    g.pipe(carbon, [x, 0, 0], [x, 9, 0], 17, 24)
    g.pipe(s > 0 ? porcelain : armour, [x, 7, 0], [x, 70, 0], 15, 28)
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 12,
        b = ((i + 1) * Math.PI) / 12
      g.pipe(
        zinc,
        [x, 70 + Math.sin(a) * 10, 0],
        [x, 70 + Math.sin(b) * 10, 0],
        Math.cos(a) * 15,
        28,
        Math.max(0.06, Math.cos(b) * 15),
      )
    }
    for (const y of [11, 16, 43, 67, 71])
      g.pipe(y === 67 ? oxide : steel, [x, y, 0], [x, y + 0.92, 0], 15.3, 28)
    for (let i = 0; i < 4; i++) {
      const u = x - 6 + i * 4
      conduit(
        g,
        [
          [u, 0, -19],
          [u, 68, -19],
          [u, 76, -14],
          [u, 79, -7],
        ],
        0.78,
        i % 2 ? steel : brass,
      )
    }
    for (let i = 0; i < 12; i++)
      g.beam(shale, [x - 2, 5 + i * 5.57, 16], [x + 2, 5 + i * 5.57, 16], 0.32)
    g.pipe(brass, [x, 78, 0], [x, 96, 0], 1.3, 10)
    g.lamp([x, 96, 0], marker, 3.5, 1)
  }
  slab(g, shale, [0, 23, 0], [10, 46, 58], 3)
  for (const y of [12, 31, 64, 80]) {
    g.box(steel, [0, y, 0], [7, 1.3, 55])
    handrail(g, [-2.94, y + 0.5, -27], [-2.94, y + 0.5, 27], 13)
    g.lamp([1, y + 1, 27], running, 3.5)
  }
}

function condenser(g: Works) {
  g.pipe(steel, [0, 0, 0], [0, 13, 0], 49, 32, 47)
  g.pipe(oxide, [0, 13, 0], [0, 50, 0], 38, 32, 24)
  g.pipe(armour, [0, 50, 0], [0, 86, 0], 24, 32, 33)
  collar(g, 35, 32, 9, shale, tile.rib)
  collar(g, 81, 35, 8, zinc, tile.equipment)
  for (let i = 0; i < 20; i++) {
    const a = (tau * i) / 20
    g.beam(porcelain, here(a, 47, 7), here(a, 26, 51), 2.4)
    g.beam(safety, here(a, 26, 51), here(a, 35, 83), 2.2)
    if (i % 5 === 0) {
      g.pipe(brass, here(a, 37, 34), here(a, 37, 96), 2.4, 10)
      g.lamp(here(a, 37, 96), running, 3)
    }
  }
}
function furnace(g: Works) {
  g.pipe(shale, [0, 0, 0], [0, 20, 0], 34, 20, 29)
  collar(g, 16, 31, 7, steel, tile.vent)
  g.pipe(porcelain, [0, 18, 0], [0, 72, 0], 19, 20, 12)
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8
    g.pipe(i % 2 ? brass : oxide, here(a, 25, 12), here(a, 14, 74), 1.55, 10)
    g.beam(steel, here(a, 31, 11), here(a, 18, 56), 1.69)
  }
  collar(g, 67, 16, 4, oxide, tile.ribbon)
  g.pipe(steel, [0, 71, 0], [0, 97, 0], 10, 24, 13)
  collar(g, 89, 13, 5, oxide, tile.orange)
}
function oreDock(g: Works) {
  course(g, shale, [0, 0, 0], [0, 100, 335, 22], [13, 99, 333, 21], [25, 86, 321, 15])
  for (let i = 0; i < 12; i++) {
    const z = -292 + i * 53
    g.pipe(i % 2 ? steel : armour, [-64, 47, z], [64, 47, z], 26, 24)
    g.pipe(oxide, [-4, 47, z], [4, 47, z], 27, 24)
    for (const s of [-1, 1]) {
      g.pipe(shale, [s * 65, 47, z], [s * 69, 47, z], 23, 22, 19)
      g.face(tile.turbine, 69.3 * s, 47, z, 29, 29, s, 0xb5916d)
      g.beam(carbon, [s * 86, 16, z], [s * 57, 78, z], 4.5, 7.1)
      g.lamp([s * 79, 30, z], running, 3.1)
    }
  }
  slab(g, zinc, [0, 77, 0], [133, 7, 619], 8)
  for (const s of [-1, 1]) {
    truss(g, [s * 55, 73, -312], [s * 55, 73, 312], [0, 12, 0], 34, 1.59, brass)
    g.pipe(steel, [s * 29, 83, -327], [s * 29, 83, 327], 3.4, 14)
  }
  for (let j = 0; j < 6; j++) g.roof(tile.grating, 0, 80.7, -255 + j * 102, 42, 101)
}
function crusher(g: Works) {
  course(g, steel, [0, 0, 0], [0, 76, 107, 13], [23, 65, 95, 8], [101, 36, 60, 11], [122, 58, 64, 11])
  slab(g, brass, [0, 123, 0], [134, 11, 148], 18)
  course(g, armour, [0, 0, 0], [128, 47, 59, 6], [155, 73, 79, 13], [160, 71, 76, 12])
  for (let i = 0; i < 4; i++) {
    const z = -56 + i * 38
    for (const s of [-1, 1]) {
      g.beam(oxide, [s * 69, 0, z], [s * 46, 126, z], 7, 7)
      g.pipe(steel, [s * 80, 12, z], [s * 56, 107, z], 3, 9)
      g.face(tile.glazing, s * 67.1, 123, z, 35, 7, s)
      g.lamp([s * 68, 120, z], arc, 3.5)
    }
    g.roof(tile.vent, 0, 160.1, z, 125, 33)
  }
}

export function refinery(y: Yard) {
  const part = (key: string, fn: (g: Works) => void, u: number, v: number, h: number) => {
    y.order('Copper • ' + key, fn, ...plates[key].map((b) => scaled(b, u, v, h)))
  }
  for (const [i, f] of [receiver, cascade, thermocline].entries())
    y.order('Copper • collector ' + i, f, scaled(plates.receiver[i], 130, 130, 640))
  y.detail('Copper • collector 0', (g) => receiver(g, true), 760)
  for (const [i, b] of plates.distiller.entries()) {
    const k = i % 5
    if (k === 0 || k === 3)
      y.order('Copper • fractionator', fractionator, scaled(b, 40, 32, 100, k === 3 ? 2 : 0))
    else
      y.order('Copper • concentrator ' + k, (g) => thermalPlant(g, (k + 3) % 4), scaled(b, 51, 51, 100))
  }
  part('furnace', furnace, 36, 36, 100)
  for (const [i, b] of plates.ore.entries())
    y.order(
      'Copper • treatment line ' + i,
      i === 2 ? oreDock : (g) => line(g, i),
      scaled(b, 105, 340, 88),
    )
  part('crusher', crusher, 85, 111, 167)
  for (const key of ['kiln', 'reactor'])
    for (const [i, b] of plates[key].entries()) {
      const k = (i * 3 + Number(key === 'kiln')) % 5
      y.order(
        'Copper • ' + key + ' ' + k,
        k === 4 ? condenser : (g) => thermalPlant(g, k),
        scaled(b, 51, 51, 100, i % 2 ? 0 : 2),
      )
    }
  exchange(y)
}
