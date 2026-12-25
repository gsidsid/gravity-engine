import { Shell, X, Y, type Coating, type Axes } from '../vessel/geometry'
import type { Family, Stage } from './works'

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

// Transfer halls with two independent vented towers, sky concourses and
// diagonal outriggers. The bridge never crosses into an uncharted gap.
function linked(g: Shell, main: boolean) {
  for (const side of sides) {
    const x = side * 5.69,
      top = side > 0 ? 19.64 : 16.76
    if (main) {
      g.loft(
        blue,
        [
          [2.1, 4.15, 7.15, 1.09],
          [11.8, 3.54, 6.98, 0.69],
          [top, 3.04, 4.72, 0.44],
        ],
        [x, 0, 0],
        up,
      )
      g.box(skin, [x + side * 1.65, (top + 2) * 0.5, 1.16], [1.82, top - 2, 5.13], 0.23)
      g.box(ceramic, [x, top + 0.18, 0], [6.39, 0.36, 9.61])
      continue
    }
    for (const s of sides) {
      g.beam(ceramic, [x + 1.741 * s, 2.37, -7.22], [x - 1.741 * s, 11.93, -7.03], 0.19, 0.26)
      g.beam(steel, [x - 1.741 * s, 11.69, -7.08], [x + 1.231 * s, top, -4.72], 0.21, 0.038)
      g.box(lamp, [x + s * 1.8, top - 0.36, -4.853], [0.21, 0.15, 0.45])
    }
    for (let h = 4; h < 11; h += 1.8) g.box(steel, [x, h, 7.05], [5.83, 0.071, 0.87])
  }
  for (const h of [6.13, 13.74]) {
    if (main) {
      g.box(signal, [0, h, 0], [8, 1.28, 5.41])
      g.box(blue, [0, h + 0.12, 0], [7.87, 0.73, 5.74])
    } else {
      for (const s of sides)
        for (let i = 0; i < 4; i++)
          g.beam(
            ceramic,
            [i * 1.411 - 2.82, h - 0.64, s * 2.894],
            [(i + 1) * 1.411 - 2.82, h + 0.64, s * 2.894],
            0.098,
            0.072,
          )
      for (const s of sides) g.box(lamp, [0, h - 0.641, s * 2.57], [5.71, 0.103, 0.1])
    }
  }
  if (!main) canopy(g, 3.62, 0.24, -8.51, 15.1, 2.38)
}

function spire(g: Shell, main: boolean) {
  if (main) {
    g.turn(
      blue,
      [0, 0, 0],
      [
        [1.9, 8.914],
        [6.32, 8.51],
        [6.48, 6.86],
        [16.56, 5.82],
        [17.33, 3.84],
        [18.37, 2.53],
        [18.4, 0],
      ],
      18,
      up,
    )
    g.band(dark, [0, 0, 0], 17.36, 18.91, 2.91, 0, 0, 12, up)
    g.box(ceramic, [0, 17.63, 0.32], [1.46, 4.74, 1.29])
    for (const s of sides) g.box(skin, [6.81 * s, 8.6, 0], [1.41, 13.83, 5.56])
  } else {
    for (let j = 0; j < 7; j++)
      g.band(
        j === 5 ? signal : ceramic,
        [0, 0, 0],
        6.72 + j * 1.51,
        6.82 + j * 1.51,
        7.21 - 0.137 * j,
        0,
        0,
        18,
        up,
      )
    for (let j = 0; j < 9; j++) {
      const a = j * 0.69813,
        x = Math.cos(a),
        z = Math.sin(a)
      g.beam(steel, [7.01 * x, 6.5, 7.01 * z], [5.93 * x, 16.57, 5.93 * z], 0.38, 0.31)
    }
    g.box(red, [0, 19.92, 0.21], [0.52, 0.16, 1.52])
  }
}

function hangar(g: Shell, main: boolean) {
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
    for (let i = -3; i <= 3; i++) {
      const x = i * 2.87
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
function refining(g: Shell, main: boolean) {
  for (const [x, z, h, r] of [
    [-6, -4, 20, 2.35],
    [-0.413, -4, 13.81, 2.03],
    [4.96, -4, 17.1, 2.86],
    [-6, 4, 14.43, 2.7],
  ]) {
    const p: [number, number, number] = [x, 0, z]
    if (main) {
      g.turn(
        ceramic,
        p,
        [
          [2, r],
          [h - 1.24, r],
          [h - 0.46, 0.74 * r],
          [h, 0.38 * r],
          [h, 0],
        ],
        12,
        up,
      )
      g.band(signal, p, h - 2.2, h - 1.53, r + 0.074, 0, 0, 12, up)
    } else {
      for (let j = 4.51; j < h - 1; j += 3.21)
        g.band(steel, p, j, j + 0.096, r + 0.311, 0, 0, 10, up)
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

function generator(g: Shell, main: boolean) {
  // Twin exhaust shafts over an active recuperation and boiler hall.
  for (const s of sides) {
    const p: [number, number, number] = [5.13 * s, 0, -4.12]
    if (main) {
      g.turn(
        steel,
        p,
        [
          [2, 3.51],
          [9, 2.18],
          [17, 1.53],
          [20, 1.42],
          [20, 1.17],
          [17, 1.18],
          [17, 0],
        ],
        12,
        up,
      )
      g.box(skin, [s * 3.04, 5.5, 3.71], [8.96, 8.43, 10.34])
    } else {
      for (const h of [13.14, 15.27, 17.42, 19.41])
        g.band(signal, p, h, h + 0.42, 2.21 - 0.08 * (h - 10), 0, 0, 12, up)
      g.box(red, [5.13 * s, 19.85, -5.53], [0.53, 0.3, 0.42])
      g.pipe(dark, [5.13 * s, 7, -4], [4.21 * s, 7, 5.6], 1.039, 8)
      g.box(blue, [4.81 * s, 8.47, 8.94], [5.48, 1.54, 0.31])
      for (let j = 0; j < 3; j++) g.box(dark, [4.08 * s, 9.91, 1.5 + j * 2.28], [6.62, 0.64, 1.26])
    }
  }
  if (main) g.box(signal, [0, 10.13, 3.71], [2.51, 2.37, 10.56])
  else canopy(g, 6.48, 0, 8.56, 15, 2.17)
}

function telemetry(g: Shell, main: boolean) {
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
      g.box(ceramic, [3.77 * t, 13.3, 0], [3.41, 6.14, 1.52])
      g.box(steel, [2.61 * t, 11.5, 0], [6.22, 0.913, 1.23])
    } else
      for (const s of sides) {
        g.beam(steel, [4.93 * s, 3, 4.26 * t], [0.939 * s, 16, 0.97 * t], 0.331)
        g.box(lamp, [8.94 * t, 5.187, 8.92 * s], [0.614, 0.414, 0.423])
      }
  }
}

function siding(g: Shell, main: boolean) {
  for (const s of sides) {
    if (main) {
      g.box(steel, [0, 17.09, s * 8.42], [19.62, 1.63, 2.18])
      g.box(dark, [0, 2.92, s * 5.17], [18.42, 2.47, 4.78])
      for (const t of sides) g.box(signal, [8.77 * t, 10.65, 8.42 * s], [1.31, 18.7, 1.38])
    } else {
      for (let i = -2; i <= 2; i++)
        for (let j = 0; j < 2; j++) {
          const h = 3.21 + 2 * Math.sin(5.41 * i + 4.22 * j + s)
          g.box(
            j ? skin : signal,
            [i * 3.43, 4.21 + 0.5 * h, s * (3.4 + 2.31 * j)],
            [3.01, h, 2.19],
          )
        }
      g.box(lamp, [0, 16.416, s * 8.81], [16.51, 0.201, 0.53])
    }
  }
}

export function annex(g: Shell, family: Family, alt: number, stage: Stage) {
  if (stage === 'motion' || family === 'apron') return false
  const create =
    family === 'habitat'
      ? alt === 3
        ? linked
        : alt === 4
          ? spire
          : undefined
      : alt === 2
        ? { cargo: hangar, plant: refining, power: generator, array: telemetry, yards: siding }[
            family
          ]
        : undefined
  if (!create) return false
  create(g, stage === 'mass')
  return true
}
