import { type Coating, type Shell } from '../vessel/geometry'
import {
  up,
  sides,
  graphite,
  steel,
  lantern,
  nav,
  glass,
  loam,
  brass,
  white,
  insulated,
  marking,
  patina,
  plinth,
  truss,
  type Builder,
  type Region,
} from './engineering'

const concrete: Coating = [0x8a8c83, 0.71, 14]
const casing: Coating = [0x505b61, 0.47, 15]

// An open fan deck above a rectangular recuperator. Bearings stay clear
// of the moving rotor (swept radius 5.08, local height 18.85–19.95).
function fanDeck(g: Shell, main: boolean, w: number, v: number, trim: Coating, shell: Coating) {
  if (main) {
    g.box(graphite, [0, 17.71, 0], [w * 2, 0.85, v * 2])
    for (const s of sides) {
      g.box(shell, [0, 18.93, s * (v + 5.23) * 0.5], [w * 2, 2.14, v - 5.23])
      g.box(trim, [s * (w + 5.23) * 0.5, 18.94, 0], [w - 5.23, 2.12, 10.46])
    }
  } else {
    for (const s of sides) {
      g.box(steel, [0, 19.41, s * 5.27], [10.66, 0.25, 0.28])
      g.box(steel, [s * 5.27, 19.41, 0], [0.28, 0.25, 10.66])
      for (let j = -3; j <= 3; j++) {
        g.box(graphite, [j * 1.54, 19.87, s * (v + 5.43) * 0.5], [1.32, 0.13, v - 5.67])
        g.box(steel, [j * 1.54, 19.92, s * (v + 5.43) * 0.5], [0.17, 0.16, v - 5.61])
      }
      g.box(nav, [s * (w - 0.62), 19.83, s * (v - 0.54)], [0.44, 0.34, 0.44])
    }
  }
}

export function powerhouse(style: Region): Builder {
  return (g, main, d) => {
    const ice = style === 'ice',
      mine = style === 'badlands',
      outboard = d.variant === 1
    const trim = ice ? insulated : mine ? brass : marking,
      jacket = ice ? white : mine ? loam : concrete
    const rise = outboard ? 11.94 + d.offset * 1.2 : 7.2 + 0.55 * d.offset,
      w = outboard ? 9.47 : 6.59,
      v = ice ? 9.13 : outboard ? 7.87 : 6.64
    fanDeck(g, main, w, v, trim, jacket)
    if (main) {
      plinth(g, 1.56, jacket, 1.92)
      if (ice) {
        g.loft(
          graphite,
          [
            [1.41, 5.34, 7.67, 0.97],
            [rise - 2.31, 4.85, 4.92, 0.68],
            [rise, 6.23, 6.9, 0.86],
            [17.7, 6.37, 6.94, 0.81],
          ],
          [0, 0, 0],
          up,
        )
        g.loft(
          insulated,
          [
            [rise, 5.88, 6.16, 1.41],
            [16.32, w, 9.43, 1.41],
            [17.54, w, 9.43, 1.41],
          ],
          [0, 0, 0],
          up,
        )
      } else if (mine) {
        g.box(graphite, [0, 9.57, 0], [10.89, 16.2, 11.12])
        g.box(loam, [0, rise * 0.5 + 0.81, 0], [15.64, rise - 1.47, 13.15])
        for (const s of sides) g.box(patina, [s * 6.47, 7.38, 0], [2.32, 11.83, 15.21])
      } else {
        g.box(casing, [0, 9.46, 0], [11.43, 16.13, 12.16])
        g.box(glass, [0, rise, 0], [12.23, 2.34, 12.49])
        g.box(steel, [0, rise + 1.22, 0], [14.36, 0.59, 13.71])
        g.box(white, [0, rise - 1.41, 0], [14.33, 0.51, 13.69])
      }
      for (const s of sides) {
        g.box(jacket, [s * 7.32, rise * 0.5 + 0.71, 0], [3.69, rise - 1.15, 8.13])
        if (outboard) g.beam(jacket, [s * 6.47, rise * 0.72, 0], [s * 8.21, 17.31, 0], 1.09, 1.43)
        else g.box(casing, [s * 5.14, 4.32, s * 7.31], [5.31, 5.43, 3.68])
      }
    } else {
      for (const s of sides) {
        g.box(lantern, [0, 17.37, v * s], [w * 1.62, 0.139, 0.092])
        for (const t of sides) {
          const x = 4.46 * t
          g.beam(steel, [x, 1.71, s * 8.74], [x, 17.51, s * (v - 0.81)], 0.71, 0.55)
          g.beam(trim, [x, 1.71, s * 8.91], [x, 17.51, s * (v - 0.46)], 0.27, 0.32)
        }
        for (let i = 0; i < d.bays; i++) {
          const x = 7.2 * (i / (d.bays - 1) - 0.5)
          if (mine) g.pipe(brass, [x, 2.01, s * 7.69], [x, 17.51, s * (v - 0.64)], 0.34, 5)
          else g.beam(steel, [x, 2.01, s * 7.69], [x, 17.51, s * (v - 0.64)], 0.17, 0.93)
        }
        const x = s * 9.34
        g.box(graphite, [x, rise * 0.5 + 1.2, 0], [0.29, rise - 2.41, 7.61])
        for (let i = 0; i < 4; i++) g.box(steel, [x, rise - (i + 1) * 0.89, 0], [0.44, 0.21, 7.74])
      }
    }
  }
}

// Separated condensers and recovery stacks along a single transfer duct.
// The compact version leaves one free bay for a heat exchange grating.
export const recovery: Builder = (g, main, d) => {
  const close = d.variant === 1
  if (main) {
    plinth(g, 1.86, steel, 0.86)
    g.box(casing, [0, 4.12, 0], [17.61, 4.79, 16.38])
    g.box(concrete, [0, 6.42, 0.31], [17.77, 0.71, 16.27])
    g.box(glass, [0, 5.61, 0], [17.75, 0.84, 16.62])
  }
  const n = close ? 3 : 2
  for (let i = 0; i < n; i++) {
    const x = 15.93 * ((i + 0.5) / n - 0.5),
      z = close ? -3.48 : 1.21,
      top = i === 0 ? 20 : 13.3 + 1.29 * d.offset + i * 1.49,
      half = 7.31 / n
    if (main) {
      g.loft(
        steel,
        [
          [6.6, half, 4.14, 0.38],
          [top - 3.61, half * 0.78, 3.41, 0.33],
          [top - 0.16, half * 0.78, 3.41, 0.33],
        ],
        [x, 0, z],
        up,
      )
      g.box(concrete, [x, top - 0.31, z], [2 * half, 0.62, 7.11])
      g.box(graphite, [x, top - 0.046, z], [1.41 * half, 0.092, 6.43])
      g.box(graphite, [x - half * 0.84, (top + 6) * 0.5, z], [0.61, top - 6.46, 5.97])
    } else {
      for (const s of sides) {
        g.box(marking, [x, top - 2.17, z + s * 3.41], [1.59 * half, 0.41, 0.41])
        for (let j = 1; j < 5; j++)
          g.box(steel, [x, top - 0.061, z + 2.74 - j * 1.08], [1.48 * half, 0.117, 0.31])
        g.pipe(
          casing,
          [x + s * half * 0.66, 7.16, z + 4.37],
          [x + s * half * 0.66, top - 2.1, z + 3.64],
          0.29,
          5,
        )
      }
      g.box(nav, [x + half * 0.88, top - 0.12, z + 3.37], [0.18, 0.24, 0.17])
    }
  }
  const f = close ? 6.41 : -6.37
  if (main) {
    g.box(graphite, [0, 8.42, f], [15.74, 3.91, 3.41])
    g.box(marking, [0, 10.51, f], [16.37, 0.51, 3.7])
  } else {
    truss(g, steel, [-7.23, 7.21, f * 1.31], [7.23, 7.21, f * 1.31], 2.54, d.bays * 2)
    for (let i = 0; i < d.bays; i++) {
      const x = 12.87 * (i / (d.bays - 1) - 0.5)
      g.box(steel, [x, 11.06, f], [1.73, 0.62, 2.72])
      g.box(graphite, [x, 11.32, f], [1.46, 0.29, 2.34])
    }
  }
}
