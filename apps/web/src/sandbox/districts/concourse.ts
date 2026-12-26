import { type Coating } from '../vessel/geometry'
import {
  up,
  sides,
  graphite,
  steel,
  glass,
  white,
  insulated,
  loam,
  brass,
  patina,
  lantern,
  nav,
  utility,
  plinth,
  truss,
  type Builder,
  type Region,
} from './engineering'

const rail: Coating = [0x5b6061, 0.49, 15],
  shade: Coating = [0x99a4a3, 0.29, 14],
  tower: Coating = [0x1a3441, 0.18, 13]

// The thinnest wings are passenger interchanges. Travelling light enters
// beneath the wide cantilever. Plant stays on the enclosed half, leaving
// the full length of the public frontage in shadow.
function station(style: Region): Builder {
  const ice = style === 'ice',
    rust = style === 'badlands'
  const edge = ice ? white : rust ? brass : shade
  const base = ice ? insulated : rust ? loam : steel
  return (g, main, d) => {
    const step = ice ? 12.71 : rust ? 10.14 : 8.74
    if (main) {
      plinth(g, 1.36, steel, 0.66)
      g.box(graphite, [0, (step + 1.31) * 0.5, 4.81], [18.53, step, 8.79])
      g.box(glass, [0, (step + 2.18) * 0.5, 0.19], [17.78, step - 3.41, 0.73])
      g.loft(
        edge,
        [
          [step - 1.53, 8.83, 5.26, 0.44, 0, -2.44],
          [step, 9.91, 6.24, 0.62, 0, -3.21],
        ],
        [0, 0, 0],
        up,
      )
      g.box(base, [0, step + 0.61, 1.41], [19.71, 1.27, 15.84])
      g.loft(
        ice ? glass : tower,
        [
          [step + 1.21, 8.68, 4.27, 0.81],
          [18.92, 8.72, 4.47, 0.89],
        ],
        [0, 0, 3.08],
        up,
      )
      g.loft(
        edge,
        [
          [18.47, 8.83, 4.59, 0.81],
          [19.42, 9.38, 5.42, 0.97],
          [20, 9.09, 5.14, 0.97],
        ],
        [0, 0, 2.61],
        up,
      )
      for (const s of sides) {
        g.box(utility, [s * 7.27, step * 0.5, 1.87], [3.72, step, 6.37])
        g.beam(base, [s * 7.27, 1.12, -6.31], [s * 7.27, step - 1, -7.31], 0.78, 0.87)
      }
      if (rust) g.box(patina, [0, step + 2, -4.71], [18.81, 0.42, 2.47])
    } else {
      truss(g, rail, [-9.1, step - 2.11, -7.18], [9.1, step - 2.11, -7.18], 1.57, d.bays * 2, 0.16)
      g.box(lantern, [0, step - 0.84, -8.47], [17.61, 0.171, 0.41])
      g.box(rail, [0, step - 1.23, -8.46], [18.31, 0.47, 0.66])
      for (let i = 0; i < d.bays + 1; i++) {
        const x = 16.39 * (i / d.bays - 0.5)
        g.box(edge, [x, step + 0.74, -3.28], [0.138, 0.24, 8.7])
        g.box(steel, [x, (step + 19.66) * 0.5, -1.42], [0.119, 18.94 - step, 0.28])
        g.box(steel, [x, step * 0.5, -0.25], [0.23, step, 0.59])
        if (ice) g.beam(white, [x, 2.14, 1.14], [x, step - 1.1, -4.37], 0.54, 0.54)
      }
      for (const s of sides) {
        g.box(graphite, [s * 9.53, step + 1.32, -1.46], [0.31, 0.24, 8.61])
        g.box(nav, [s * 9.37, 19.46, 2.41], [0.19, 0.18, 0.21])
      }
    }
  }
}

// Narrow housing overlooking the assembly lines. Facing the court, a
// single common room ties the two room stacks together over a loggia.
function lodging(style: Region): Builder {
  const ice = style === 'ice',
    mine = style === 'badlands',
    trim = ice ? insulated : mine ? loam : shade
  return (g, main, d) => {
    const floor = ice ? 6.63 : 4.96 + d.offset
    if (main) {
      plinth(g, 1.34, rail, 0.83)
      g.box(utility, [0, floor * 0.5 + 0.18, 1.11], [18.47, floor, 15.87])
      g.box(trim, [0, floor, -0.13], [19.78, 0.75, 18.4])
      g.box(tower, [0, floor + (19.23 - floor) * 0.51, 3.61], [15.83, 19.21 - floor, 8.31])
      g.box(graphite, [-6.73, 10.36, -1.42], [2.84, 19.28, 11.41])
      g.box(glass, [1.17, floor + 2.04, -3.47], [12.54, 3.74, 9.24])
      g.box(trim, [0.97, floor + 4.09, -2.18], [13.84, 0.61, 13.19])
      g.box(trim, [0, 19.42, 3.41], [16.78, 1.13, 10.86])
      if (mine) g.box(patina, [5.18, 12.41, 0.24], [3.16, 13.61, 3.74])
      if (ice)
        g.loft(
          trim,
          [
            [14.22, 7.21, 3.26, 0.51],
            [17.18, 8.71, 4.78, 0.68],
          ],
          [0, 0, 2.21],
          up,
        )
    } else {
      for (let i = 0; i < d.bays; i++) {
        const x = 13.51 * (i / (d.bays - 1) - 0.5)
        g.box(trim, [x, 12.61, 7.84], [0.23, 12.54, 0.44])
        if (i > 0) g.box(steel, [x, (floor + 23.27) * 0.5, -0.71], [0.19, 14.91 - floor, 0.36])
        g.box(graphite, [x, floor * 0.63, -6.85], [0.54, floor * 0.76, 0.42])
      }
      for (let j = 0; j < 4; j++) {
        const y = floor + 4.73 + (j * (13.31 - floor)) / 3
        for (const s of sides) g.box(trim, [1.07, y, 3.54 + s * 4.24], [13.42, 0.18, 1.31])
      }
      for (const s of sides) {
        g.box(lantern, [0.61, floor + 3.73, s * 7.47], [12.74, 0.102, 0.14])
        g.box(rail, [s * 7.52, floor + 0.67, -7.52], [0.39, 0.67, 2.21])
      }
    }
  }
}

export function auxiliaries(region: Region) {
  return [
    { name: 'Interchange canopy', build: station(region) },
    { name: 'Crew quarters', build: lodging(region) },
  ]
}
