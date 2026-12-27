import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { label, legend } from '../../port/legends'
import { letters } from '../../frontage/sign'
import { stock } from '../terminal/profiles'
import { first, pitch, door } from './timetable'

const black = metal.elastic(0x15191b),
  seal = metal.cord(0x252b2c)
const steel = metal.satin(0x777f81),
  green = metal.optic(0x8defcd)
const amber = metal.optic(0xffac45)
const red = metal.optic(0xe65539)
const laneMark = metal.stripe(0xe2ddca)
const dark = metal.carbon(0x1e292e)

function arrow(g: Works, x: number, y: number, z: number, a: number) {
  const q = g.g
  q.face(
    [
      [x, y + 0.265, z - 0.061],
      [x, y + 0.265, z + 0.061],
      [x, y - 0.075, z + 0.061],
      [x, y - 0.075, z - 0.061],
    ],
    green,
    [a, 0, 0],
  )
  q.face(
    [
      [x, y - 0.075, z - 0.264],
      [x, y - 0.075, z + 0.264],
      [x, y - 0.334, z],
    ],
    green,
    [a, 0, 0],
  )
}

/** Each side faces the drivers approaching the gate. The lower strip
 * sits above the centre of each lane, even on the reverse approach. */
export function gantry(g: Works, theme: PortTheme, lod: number) {
  const t = stock[theme],
    b = g.g
  b.box(t.frame, [0, 8.367, 0], [1.473, 0.86, 36.54])
  for (const a of [-1, 1]) {
    b.box(t.dark, [0, 6.936, -a * 6.18], [1.11, 2.754, 11.329], lod ? 0.18 : 0)
    if (!lod) continue
    b.box(t.trim, [a * 0.522, 7.421, -a * 6.18], [0.157, 1.533, 10.968], 0.062)
    b.box(dark, [a * 0.607, 7.42, -a * 6.18], [0.035, 1.398, 10.794])
    b.box(t.frame, [0, 6.315, a * 14.57], [1.204, 0.484, 6.85], 0.088)
    b.beam(t.rib, [0, 6.24, a * 12.026], [0, 8.23, a * 16.4], 0.494, 0.627)
    legend(b, label.lift, [a * 0.645, 7.415, -a * 7.724], 6.991, 1.201, 0.789, [0, 0, -a])
    const marker = theme === 'ice' ? 'B2' : theme === 'alpine' ? 'A1' : 'C3'
    letters(g, marker, [a * 0.659, 7.438, -a * 2.58], [0, 0, -a], [0, -1, 0], 0.862, 0xffcd6e, true)
    for (let k = 0; k < 3; k++) {
      const z = -a * (first + k * pitch)
      b.box(black, [a * 0.532, 6.119, z], [0.127, 0.853, 1.32], 0.063)
      arrow(g, 0.608 * a, 6.154, z, a)
      b.box(steel, [-a * 0.349, 5.578, z], [1.16, 0.248, 2.337], 0.087)
      b.box(t.light, [-a * 0.422, 5.455, z], [0.812, 0.051, 2.038])
      if (lod > 1) {
        b.box(t.rib, [a * 0.967, 8.33, z], [1.08, 0.14, 3.666], 0.045)
        for (const q of [-1, 1]) {
          b.box(black, [a * 0.523, 7.47, z + q * 1.8], [0.14, 1.708, 0.087])
          b.beam(
            t.flank,
            [-a * 0.752, 5.97, z + q * 1.27],
            [-a * 0.477, 8.443, z + q * 1.27],
            0.14,
            0.174,
          )
        }
      }
    }
    g.lamp([-0.47 * a, 5.444, -a * 6.18], t.light[0], 2.3)
    if (lod > 1) {
      for (let i = 0; i < 9; i++) {
        const z = a * (1.45 + 1.79 * i)
        b.pipe(steel, [-1.081, 8.236, z], [-1.081, 8.84, z], 0.04, 7)
        b.box(t.frame, [-0.913, 8.31, z], [0.439, 0.338, 0.2], 0.052)
      }
      b.pipe(steel, [-1.081, 8.84, 0], [-1.081, 8.84, 16 * a], 0.052, 8)
    }
  }
}

/** Operator's deck, lift engines, screening fins and six separated
 * roll-on lanes. +X points out towards the opposite transfer building. */
export function gate(g: Works, theme: PortTheme, lod: number, lifting = false) {
  const t = stock[theme],
    b = g.g
  // Solid steel diaphragm closes the longitudinal girder ends at the
  // lift, including the triangular haunches over each end bearing.
  b.loft(
    t.dark,
    [
      [0.012, 1.456, 13.091, 0.37],
      [0.511, 1.456, 13.091, 0.34],
    ],
    [0, -1.306, 0],
  )
  b.loft(
    t.frame,
    [
      [0.019, 5.824, 8.419, 0.614],
      [0.603, 5.811, 8.392, 0.618],
    ],
    [0, -6.979, 0],
  )
  b.box(t.frame, [0.63, 6.58, 0], [1.043, 13.298, 26.895])
  b.loft(
    t.rib,
    [
      [0.14, 2.55, 13.391, 0.61, 10.82],
      [10.763, 2.59, 13.4, 0.63, 10.833],
      [17.781, 1.39, 13.139, 0.444, 9.641],
    ],
    [0, 0, 0],
  )
  b.loft(t.frame, [
    [14.52, 1.428, 12.93, 0.556, 9.511],
    [20.327, 1.104, 13.354, 0.542, 7.714],
    [34.661, 0.649, 13.18, 0.49, 7.173],
  ])
  for (const a of [-1, 1]) {
    b.box(t.frame, [11.162, 4.256, 13.069 * a], [21.431, 8.779, 0.727])
    b.box(t.frame, [1.642, 6.209, 16.426 * a], [3.466, 4.594, 7.948], lod ? 0.364 : 0)
    b.beam(t.flank, [19.68, 0.692, 13.064 * a], [30.719, 6.925, 13.064 * a], 0.625, 0.53)
    b.box(t.glass, [5.76, 10.384, 13.386 * a], [8.425, 1.6, 0.121])
    if (!lod) continue
    b.box(t.flank, [5.747, 11.399, 13.225 * a], [9.192, 0.413, 0.438])
    b.box(t.trim, [5.75, 9.483, 13.367 * a], [9.337, 0.174, 0.149])
    for (let i = 0; i < 6; i++) {
      const x = 2.16 + i * 1.45
      b.box(t.dark, [x, 10.362, 13.388 * a], [0.119, 1.882, 0.155])
      b.box(t.frame, [x, 13.513, 7.82 * a], [0.947, 0.429, 6.331], 0.127)
    }
    b.box(black, [21.546, 4.123, 13.076 * a], [0.98, 8.461, 0.682], 0.119)
    b.box(t.trim, [21.998, 4.145, 13.069 * a], [0.245, 7.679, 0.51])
    b.box(seal, [25.898, 5.842, a * 12.539], [9.936, 0.19, 0.388])
    b.box(t.light, [25.919, 5.739, a * 12.541], [8.316, 0.048, 0.17])
    b.beam(t.frame, [21.528, 3.094, 13.027 * a], [21.528, 6.99, 12.548 * a], 0.33, 0.389)
    b.beam(t.frame, [30.237, 6.449, 13.034 * a], [30.237, 6.13, 12.593 * a], 0.33, 0.389)
    if (lod > 1) {
      g.face(9, 22.031, 3, 13.073 * a, 0.319, 1.246, 1)
      for (const k of [-1, 1]) {
        b.pipe(
          steel,
          [3, 12.349, 1.574 * k + 7.9 * a],
          [10.227, 12.349, 1.574 * k + 7.9 * a],
          0.173,
          10,
        )
        b.box(t.frame, [3.186, 6.217, 14.44 * a + 1.027 * k], [0.256, 2.47, 0.54], 0.079)
      }
    }
  }
  b.box(t.frame, [6.62, 2.349, 0], [11.677, 4.896, 0.847])
  b.box(t.frame, [door, 6.428, 0], [1.66, 4.505, 25.43])
  b.box(t.frame, [6.366, 8.18, 0], [11.433, 0.67, 24.51])
  if (!lod) return
  b.box(t.trim, [34.668, 7.261, 0], [0.214, 0.925, 25.039], 0.094)
  b.box(t.dark, [34.783, 7.26, 0], [0.062, 0.74, 24.711])
  // The outgoing half faces arriving drivers too. Mark it explicitly as
  // oncoming traffic, even when the active lane behind it is empty.
  for (const a of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = a * (first + pitch * i)
      for (const s of [-1, 1]) b.box(t.light, [34.822, 7.287, z + 0.943 * s], [0.048, 0.097, 0.882])
      if (a < 0) arrow(g, 34.842, 7.298, z, 1)
      else {
        b.beam(red, [34.842, 7.003, z - 0.248], [34.842, 7.497, z + 0.248], 0.103, 0.037)
        b.beam(red, [34.849, 7.003, z + 0.248], [34.849, 7.497, z - 0.248], 0.103, 0.037)
      }
    }
  }
  b.box(t.frame, [14.374, 7.989, 0], [1.255, 1.14, 25.603])
  b.box(t.frame, [10.951, 11.992, 0], [1.348, 2.297, 13.578], 0.244)
  for (const a of [-1, 1]) {
    if (a === 1) legend(b, label.wayOut, [12.457, 5.592, a * 6.179], 8.594, 1.569, 0.65, [0, 0, -1])
    else legend(b, label.lift, [12.457, 5.592, a * 6.179], 8.594, 1.569, 0.65, [0, 0, -1])
    for (let i = 0; i < 3; i++) {
      const z = a * (first + pitch * i)
      const post = z + pitch * a * 0.5
      b.box(t.rib, [6.557, 2.132, post], [11.417, 4.371, 0.338])
      b.box(steel, [door, 2.119, post], [1.32, 4.294, 0.432], 0.084)
      b.box(seal, [door + 0.671, 2.281, post], [0.063, 3.488, 0.275])
      b.box(amber, [door + 0.72, 2.607, post], [0.055, 2.215, 0.118])
      b.box(t.dark, [21.298, 6.543, z], [17.64, 0.38, 2.272], 0.117)
      b.box(t.light, [21.356, 6.352, z], [16.821, 0.067, 0.177])
      if (lod > 1) {
        b.box(black, [door + 0.86, 4.534, z], [0.093, 0.503, 3.272])
        letters(
          g,
          a > 0 ? 'A' + (i + 1) : 'B' + (i + 1),
          [door + 0.943, 4.55, z],
          [0, 0, -1],
          [0, -1, 0],
          0.313,
          0xffdf93,
          true,
        )
        b.box(black, [door + 1.338, 0.022, z], [0.642, 0.039, 2.683])
        for (let j = -7; j <= 7; j++)
          b.box(steel, [door + 1.342, 0.045, z + j * 0.169], [0.498, 0.011, 0.082])
        for (const q of [-1, 1]) {
          const start = lifting && i === 2 ? 10.87 : 6.3545
          b.box(laneMark, [(start + 16.1355) * .5, 0.017, z + q * 1.463], [16.1355 - start, 0.015, 0.073])
          b.pipe(steel, [13.852, 5.873, z + q * 1.259], [30.134, 5.873, z + q * 1.259], 0.057, 9)
          for (let j = 0; j < 4; j++)
            b.box(t.frame, [14 + j * 5.335, 6.197, z + q * 1.259], [0.108, 0.785, 0.134], 0.026)
        }
      }
    }
    g.lamp([23.149, 6.315, a * 6.178], t.light[0], 2.03)
  }
}
export function leaf(g: Works, theme: PortTheme) {
  const t = stock[theme],
    b = g.g
  b.box(t.frame, [0, 2.04, 0], [0.263, 4.092, 3.41], 0.071)
  for (let k = 0; k < 7; k++) b.box(t.flank, [0.137, 0.534 + k * 0.473, 0], [0.053, 0.434, 3.302])
  b.box(black, [0.164, 0.184, 0], [0.094, 0.277, 3.384])
  b.box(amber, [0.213, 0.183, 0], [0.025, 0.094, 2.962])
}
