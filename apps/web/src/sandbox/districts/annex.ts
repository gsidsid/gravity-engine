import { Shell, X, Y, type Coating, type Axes } from '../vessel/geometry'
import type { Family, Stage } from './works'
import type { Drawing } from './engineering'

// High-capacity alternatives use the same measured outer bounds as the
// original factories. Local coordinates span ±10 horizontally and 0–20 up.
const up: Axes = [Y, X, [0, 0, -1]]
const steel: Coating = [0x666a6b, 0.417, 0],
  ceramic: Coating = [0xd2d2c9, 0.553, 0],
  skin: Coating = [0xadaea7, 0.54, 2]
const blue: Coating = [0x335262, 0.157, 1],
  lamp: Coating = [0xffc17c, 0.78, 7],
  signal: Coating = [0xffffff, 0.637, 5]
const dark: Coating = [0x3f4645, 0.59, 3],
  red: Coating = [0xff3211, 0.51, 6],
  cells: Coating = [0x28465f, 0.196, 4]
const sides = [-1, 1]

function canopy(g: Shell, level: number, x: number, z: number, span: number, depth: number) {
  g.box(skin, [x, level, z], [span, 0.331, depth], 0.083)
  for (const side of sides) {
    g.box(lamp, [x, level - 0.143, z + side * (depth * 0.5 - 0.05)], [span * 0.963, 0.142, 0.151])
    g.box(steel, [x, level + 0.225, z + side * (depth * 0.5 - 0.17)], [span, 0.12, 0.106])
  }
}

function hangar(g: Shell, main: boolean, d: Drawing) {
  // Long-span ribs over a stepped, partially-open handling bay.
  if (main) {
    g.loft(
      ceramic,
      [
        [-9.26, 0.21, 9.36, 0.0, 10.94],
        [-6.71, 1.11, 9.36, 0.0, 14.98],
        [-2.98, 1.61, 9.36, 0, 17.91],
        [0.0, 1.71, 9.36, 0.0, 18.29],
        [2.98, 1.61, 9.36, 0, 17.91],
        [6.71, 1.11, 9.36, 0.0, 14.98],
        [9.26, 0.21, 9.36, 0.0, 10.94],
      ],
      [0, 0, 0],
      [[0, 0, 1], Y, [-1, 0, 0]],
    )
    for (const s of sides) {
      g.box(dark, [0, 6.39, s * 8.37], [18.61, 9.14, 1.88])
      g.box(signal, [0, 10.25, s * 9.24], [18.89, 1.25, 0.61])
    }
    g.box(skin, [-0.87, 7.71, 0], [12.13, 11.36, 16.68])
    g.box(blue, [-0.91, 14.48, 0], [12.51, 4.96, 10.88])
  } else {
    for (let i = 0; i <= d.bays; i++) {
      const x = (i / d.bays - 0.5) * 17.22
      for (const s of sides) {
        g.beam(steel, [x, 10.67, 9.38 * s], [x, 16.37, 6.73 * s], 0.17, 0.12)
        g.beam(steel, [x, 16.27, 6.73 * s], [x, 19.74, 2.96 * s], 0.16, 0.14)
        g.box(steel, [x, 6.25, s * 9.46], [0.34, 8.25, 0.54])
      }
    }
    for (const s of sides) {
      g.box(cells, [0, 19.771, 1.26 * s], [13.91, 0.256, 2.17])
      g.box(lamp, [0, 9.41, 9.53 * s], [18.42, 0.17, 0.16])
    }
    for (let j = -2; j <= 2; j++)
      g.box(j % 2 ? signal : steel, [7.29, 3.9, j * 2.812], [3.92, 3.63, 2.27], 0.19)
  }
}

// Linked fractionation train, including the horizontal pressure line,
// maintenance rings, forced draft exchanger and alternating ladder frames.
function refining(g: Shell, main: boolean, d: Drawing) {
  for (const [x, z, h, r] of [
    [-6, -4, 20, 2.35],
    [-0.413, -4, 13.81 + d.offset * 2.83, 2.03],
    [4.96, -4, 17.1, 2.86],
    [-6, 4, 14.43, 2.7],
  ]) {
    if (main) {
      g.loft(
        steel,
        [
          [2, r, r, 0.34],
          [h - 2.41, r * 0.86, r * 0.86, 0.31],
          [h - 0.41, r * 0.86, r * 0.86, 0.31],
        ],
        [x, 0, z],
        up,
      )
      g.box(ceramic, [x, h - 0.24, z], [1.94 * r, 0.48, 1.91 * r])
      g.box(signal, [x, h - 1.81, z], [1.83 * r, 0.44, 1.86 * r])
    } else {
      for (let j = 4.51; j < h - 1; j += 3.21) g.box(dark, [x, j, z], [2 * r, 0.16, 2 * r])
      g.box(dark, [x - r, h * 0.5, z], [0.62, h - 1.57, 0.71])
      g.box(red, [x, h - 0.146, z], [0.31, 0.29, 0.31])
      g.pipe(steel, [x, 6.8, z], [x, 6.8, 0], 0.179, 6)
    }
  }
  if (main) {
    g.box(dark, [4.16, 5.85, 5.62], [9.81, 8.13, 7.42])
    g.box(signal, [3.34, 10.26, 5.38], [8.2, 0.83, 7.31])
    g.box(steel, [0, 6.62, 0], [15.61, 1.5, 1.94])
  } else {
    for (let z = 0; z < 2; z++) {
      g.pipe(steel, [-7, 7.59, z - 0.7], [7, 7.59, z - 0.7], 0.29, 8)
      for (let i = -1; i <= 1; i++) g.box(dark, [i * 4.17, 4.12, z - 0.7], [0.25, 4.12, 0.336])
    }
    for (let i = 0; i < 3; i++) g.box(steel, [0.711 + 3.03 * i, 10.82, 5.53], [2.11, 0.58, 5.13])
  }
}

function generator(g: Shell, main: boolean, d: Drawing) {
  // Twin exhaust shafts over an active recuperation and boiler hall.
  for (const s of sides) {
    const p: [number, number, number] = [5.13 * s, 0, -4.12]
    if (main) {
      g.loft(
        steel,
        [
          [2, 3.51, 3.4, 0.52],
          [9 + 1.96 * d.offset, 2.18, 2.12, 0.3],
          [17, 1.53, 1.62, 0.25],
          [20, 1.42, 1.51, 0.19],
        ],
        p,
        up,
      )
      g.box(dark, [p[0], 19.87, p[2]], [2.16, 0.26, 2.29])
      g.box(skin, [s * 3.04, 5.5, 3.71], [8.96, 8.43, 10.34])
    } else {
      for (const h of [13.14, 15.27, 17.42, 19.41])
        g.box(signal, [p[0], h + 0.21, p[2]], [4.61 - 0.155 * (h - 10), 0.42, 4.76 - 0.155 * (h - 10)])
      g.box(red, [5.13 * s, 19.85, -5.53], [0.53, 0.3, 0.42])
      g.pipe(dark, [5.13 * s, 7, -4], [4.21 * s, 7, 5.6], 1.039, 8)
      g.box(blue, [4.81 * s, 8.47, 8.94], [5.48, 1.54, 0.31])
      for (let j = 0; j < 3; j++) g.box(dark, [4.08 * s, 9.91, 1.5 + j * 2.28], [6.62, 0.64, 1.26])
    }
  }
  if (main) g.box(signal, [0, 10.13, 3.71], [2.51, 2.37, 10.56])
  else canopy(g, 6.48, 0, 8.56, 15, 2.17)
}

function telemetry(g: Shell, main: boolean, d: Drawing) {
  if (main) {
    g.loft(
      dark,
      [
        [1.64, 4.87, 3.91, 1.63],
        [16, 0.82, 0.99, 0.146],
      ],
      [0, 0, 0],
      up,
    )
    g.box(signal, [0, 17.73, 0], [0.91, 4.54, 1.07])
  }
  for (const t of sides) {
    if (main) {
      g.box(cells, [6.18 * t, 4.73, 0], [5.74, 1.119, 18.74])
      g.box(skin, [6.18 * t, 3.04, 0], [2.08, 3.83, 16.19])
      g.box(ceramic, [3.77 * t, 13.3 + 1.51 * d.offset, 0], [3.41, 6.14, 1.52])
      g.box(steel, [2.61 * t, 11.5, 0], [6.22, 0.913, 1.23])
    } else
      for (const s of sides) {
        g.beam(steel, [4.93 * s, 3, 4.26 * t], [0.939 * s, 16, 0.97 * t], 0.331)
        g.box(lamp, [8.94 * t, 5.187, 8.92 * s], [0.614, 0.414, 0.423])
      }
  }
}

export function annex(g: Shell, family: Family, alt: number, stage: Stage, d: Drawing) {
  if (stage === 'motion' || family === 'apron' || family === 'equipment') return false
  const create =
    alt === 2 && family !== 'habitat' && family !== 'yards'
      ? { cargo: hangar, plant: refining, power: generator, array: telemetry }[family]
      : undefined
  if (!create) return false
  create(g, stage === 'mass', d)
  return true
}
