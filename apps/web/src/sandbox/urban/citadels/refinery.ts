import { core, web, windows } from '../../headhouses/section'
import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import {
  type District,
  sides,
  gasket,
  beam,
  steel,
  zinc,
  edge,
  brass,
  amber,
  code,
  strip,
  pane,
  intake,
  passage,
  pipe,
  gallery,
  beacons,
  rail,
} from './shop'
import { lift, lattice, plant, loggia } from './plant'

const fire = metal.grit(0x81452f),
  oxide = metal.enamel(0xa44726),
  copper = metal.satin(0xad7044)

// A refractory wind box, exhaust throat and economiser form one profile.
// The descending feeds always meet the same pair of insulated saddles.
function kiln(b: District, x: number, z: number, top: number, left: boolean) {
  const { t, g, mid, close, rib, frame, shell, plinth: p, cold, dry } = b
  const c = left ? 1 : -1
  const face = z + 40
  core(g, x, z, [
    [p - 0.12, 70, 52, 14, beam],
    [189.7, 70, 52, 14, rib],
    [191, 58, 40, 12, steel],
    [top - 69, 58, 40, 12, left ? shell : frame],
    [top - 55, 58, 40, 12, fire],
    [top - 49, 58, 40, 12, oxide],
    [top - 44, 58, 40, 12, fire],
    [top - 43, 49, 34, 9, beam],
    [top - 16, 49, 34, 9, windows(tile.vent, tile.vent, tile.vent, gasket)],
    [top - 14, 51, 36, 10, steel],
    [top - 5, 51, 36, 10, oxide],
    [top - 1.2, 51, 36, 10, fire],
    [top, 44, 30, 8, beam],
  ])
  loggia(b, x, (191 + top - 69) * 0.5, z - 40, 81, top - 266, -1, tile.vent)
  intake(b, x, 82, z - 52, 96, 52, -1)
  for (const s of sides) {
    web(g, s < 0 ? oxide : frame, x + s * 43, 9.41, [
      [191, face - 4.84],
      [top - 55, face - 4.84],
      [top - 55, face + 8.46],
      [191, face + 8.46],
    ])
    strip(b, x + s * 43, (top - 55 + 217) * 0.5, face + 8.53, 1.19, top - 275, amber)
    t.beam(steel, [x + s * 47, top - 36, z - 23], [x + s * 47, top - 36, z + 23], 5.1, 10.42)
    const u = x + s * 23
    const depth = dry ? 29.31 : cold ? 20.61 : 25.43
    const bend = face + depth
    pipe(
      b,
      [
        [u, top - 82, face - 2],
        [u, top - 82, bend],
        [u, 165, bend],
        [u, 165, face - 5],
      ],
      6.29,
      cold ? shell : copper,
      13.2,
    )
    t.beam(frame, [u, 208, face - 2], [u, 208, bend], 7.6, 17)
    t.beam(frame, [u, top - 106, face - 2], [u, top - 106, bend], 6.7, 16.81)
    for (const y of [208, top - 106]) t.pipe(oxide, [u, y - 3.5, bend], [u, y + 3.5, bend], 7.71, 9)
    if (mid) {
      const f = z - 39
      const a = x + s * 44
      for (let j = 0; j < 5; j++)
        t.beam(fire, [a + j * c, top - 40, f + 1.4], [a + j * c, top - 17, f + 1.4], 0.43, 0.69)
      const m = x + s * 12
      pipe(
        b,
        [
          [m, 143, face + 1],
          [m, 143, bend + 3],
          [m, top - 77, bend + 3],
          [m, top - 77, face - 2],
        ],
        1.4,
        brass,
        4.96,
      )
      for (let i = 0; i < 4; i++) {
        const y = 157 + (i * (top - 248)) / 4
        t.beam(b.frame, [m, y, bend + 3], [u, y, bend], 2, 1.77)
      }
      if (close)
        for (const y of [208, top - 106]) {
          for (let j = 0; j < 10; j++) {
            const a = (j * Math.PI) / 5
            t.pipe(
              edge,
              [u + 7.12 * Math.cos(a), y + 3.44, bend + 7.12 * Math.sin(a)],
              [u + 7.12 * Math.cos(a), y + 4.12, bend + 7.12 * Math.sin(a)],
              0.24,
              6,
            )
          }
        }
    }
  }
  if (left) code(b, 'F3', x, top - 110, face + 0.15, 14.6, amber)
  else lift(b, x, face, 195, top - 70, 0.41)
  if (mid) {
    for (let j = 0; j < 16; j++) {
      const x0 = x - 38 + j * 5.07
      t.beam(b.trim, [x0, top - 44, z + 34.08], [x0, top - 16, z + 34.08], 1.42, 0.82)
      t.beam(steel, [x0, top - 44, z - 34.18], [x0, top - 16, z - 34.18], 1.43, 0.93)
      t.beam(steel, [x0, top - 1.31, z - 28], [x0, top - 1.31, z + 28], 3.12, 1.83)
    }
    for (const k of sides) {
      const u = x + k * 58.11
      pane(b, u, (top - 69 + 191) * 0.5, z, 36, top - 271, tile.vent, k, true)
      for (let j = -2; j <= 2; j++) t.beam(zinc, [u, 192, z + j * 10], [u, top - 65, z + j * 10], 1.17, 1.46)
    }
  }
}

// Central district heating station. The hot and cold exhaust stacks are
// staggered for the prevailing wind. The two identical heat banks at the
// front are set into upright duct galleries with an open service lane between.
export function refinery(b: District) {
  const { t, g, h, plinth: p, mid, close, shell } = b
  kiln(b, -82, -39, h - 2, true)
  kiln(b, 74, -34, 334, false)
  beacons(b, -82, h, -39, 29)
  for (const s of sides) {
    const x = 79 * s
    web(g, b.frame, x, 137, [
      [p - 0.14, 5],
      [172, 5],
      [175, 8],
      [175, 94],
      [172, 97],
      [p - 0.14, 97],
    ])
    loggia(b, x, 53, 97, 109, 31, 1, tile.vent, fire)
    const a = x - 62,
      c = x + 62
    t.beam(b.line, [a, 153, 95], [c, 153, 95], 10.43, 16.39)
    strip(b, x, 151, 103.29, 109, 0.67, b.glow)
    for (let j = 0; j < 7; j++) {
      const u = x + (j - 3) * 18.61
      web(g, j === 0 || j === 6 ? b.trim : b.rib, u, 5.68, [
        [68, 93],
        [153, 93],
        [153, 104],
        [70, 104],
        [68, 102],
      ])
      if (j < 6) t.beam(beam, [u + 9.31, 76, 97], [u + 9.31, 151, 97], 7.82, 11.82)
      if (mid && j < 6) {
        for (let k = 0; k < 9; k++) {
          const y = 81 + k * 7.8,
            z = 101.6
          t.beam(k % 3 ? steel : b.line, [u + 2.5, y, z], [u + 16.11, y, z], 1.62, 2.42)
          if (close) {
            t.pipe(zinc, [u + 2.69, y + 0.98, z + 1], [u + 16, y + 0.98, z + 1], 0.235, 8)
            t.pipe(edge, [u + 2.69, y - 0.976, z + 1], [u + 16, y - 0.976, z + 1], 0.235, 8)
          }
        }
      }
    }
    const u = 171 * s
    core(g, u, -8, [
      [p - 0.32, 20, 76, 8, b.dark],
      [101, 20, 76, 8, b.rib],
      [102, 18, 69, 8, steel],
      [202, 18, 69, 8, b.shell],
      [203, 16, 57, 7, b.line],
      [208, 16, 57, 7, b.frame],
    ])
    lift(b, u, 61, 105, 172, 0.78)
    pane(b, s * 189.071, 139, -8, 96, 39, tile.vent, s, true)
    plant(b, u, 208, -11, 2)
    if (mid) {
      lattice(b, [a, 174, 85], [c, 174, 85], 8.4, 10, 0.99, b.frame)
      rail(b, [a+.38, 158.21, 102.11], [c-.38, 158.21, 102.11])
      for (const k of sides) t.beam(fire, [x + k * 61, 147.7, 96], [x + k * 61, 176, 96], 3.69, 3.72)
    }
  }
  // Insulated crossover for staff, and a separate hot metal conveyor.
  passage(b, [-38, 266, -28], [29, 252, -28], 8, true, b.frame)
  passage(b, [-41, 194, 11], [45, 201, 11], 7, false, oxide)
  lattice(b, [-42, 180, 13], [45, 185, 13], 12, 8, 1.71, steel)
  gallery(b, 0, 47, 21, 22, p - 0.23, 84, shell, tile.transit)
  t.beam(steel, [0, 79, 26], [0, 179, 26], 13, 14)
  if (mid) {
    for (const s of sides) {
      t.beam(beam, [s * 34, 176, 14], [s * 34, 202, 14], 3.91, 4.19)
      pipe(
        b,
        [
          [s * 169, 146, 13],
          [s * 169, 146, 74],
          [s * 169, 76, 74],
          [s * 169, 76, 64],
        ],
        1.82,
        brass,
      )
    }
  }
}
