import { metal, formedTube } from '../../../port/metalwork'
import { Y, add, type V } from '../../../vessel/geometry'
import { socketHead, shade } from '../../foundry/form.ts'
import { scuff, weep } from '../../foundry/wear.ts'
import { up, front, sides, bright, black, type Shop } from '../joinery.ts'
import { tin, rear, feed, presswork, cornerBolts, copper, dry, numerals } from '../bench.ts'
import { blue, warning, gunmetal } from './wheel.ts'

const concrete = metal.grit(0x676258)
const abrasive = metal.grit(0x3a3e3e)
const drip = metal.grit(0x262326)

function foot(s: Shop) {
  const { g, m, theme, fine } = s
  if (theme === 'alpine') {
    g.loft(
      black,
      [
        [0, 3.731, 2.678, 0.164],
        [0.037, 3.8, 2.7, 0.127],
        [0.092, 3.8, 2.7, 0.127],
      ],
      [0, 0, 0],
      up,
    )
    for (let j = 0; j < 5; j++) {
      const z = (j - 2) * 1.03
      g.box(
        shade(m.tread, 0.869 + 0.127 * Math.cos(j * 4.675)),
        [0, 0.094, z],
        [7.312, 0.016, 1.021],
        0.003,
      )
      if (fine) {
        for (let i = 0; i < 4; i++) {
          const x = -3.005 + i * 1.55
          g.box(dry, [x, 0.101, z], [0.011, 0.006, 1.012])
        }
      }
    }
    if (fine)
      for (let k = 0; k < 49; k++)
        g.box(tin, [3.472, 0.099, -2.396 + k * 0.099], [0.218, 0.014, 0.051], 0.004)
  } else if (theme === 'ice') {
    g.loft(
      m.frame,
      [
        [0, 3.766, 2.644, 0.29],
        [0.067, 3.8, 2.7, 0.285],
        [0.097, 3.767, 2.656, 0.266],
      ],
      [0, 0, 0],
      up,
    )
    for (let j = 0; j < 6; j++) {
      const x = (j - 2.5) * 1.147
      presswork(s, m.tread, [x, 0.099, 0], up, 1.14, 5.193, 0.01, 0.048, 0.002, m.frame, 2)
      if (fine) for (const a of sides) g.box(m.trim, [x + 0.481 * a, 0.104, 0], [0.026, 0.004, 4.981])
    }
  } else {
    g.loft(
      concrete,
      [
        [0, 3.8, 2.7, 0.327],
        [0.058, 3.793, 2.699, 0.329],
        [0.101, 3.702, 2.636, 0.291],
      ],
      [0, 0, 0],
      up,
    )
    if (fine) {
      for (let j = 0; j < 6; j++) {
        g.box(black, [-2.909 + j * 1.102, 0.102, 0], [0.013, 0.006, 5.092], 0.001)
      }
      for (let j = 0; j < 4; j++) {
        g.box(dry, [0, 0.1004, -1.994 + j * 1.302], [7.16, 0.008, 0.008], 0.001)
      }
    }
  }
  // The flush anchor pan ties the gauge and the press frame together.
  presswork(s, gunmetal, [-0.988, 0.118, 1.168], up, 2.213, 2.101, 0.043, 0.176, 0.007, dry)
  presswork(s, black, [-1.179, 0.139, 1.169], up, 1.549, 1.868, 0.022, 0.108, 0.006)
  for (const a of sides) g.box(tin, [-1.124 + 0.887 * a, 0.149, 1.167], [0.068, 0.049, 1.853], 0.007)
  if (!fine) return
  for (let j = 0; j < 13; j++) {
    const z = 0.349 + j * 0.136
    g.box(abrade(j), [-1.186, 0.15, z], [1.454, 0.023, 0.113], 0.004)
  }
  for (const x of [-2.066, -0.327])
    for (let k = 0; k < 6; k++) {
      const z = 0.371 + 0.312 * k
      socketHead(g, [x, 0.1395, z], Y, 0.013, bright)
    }
  for (let j = 0; j < 6; j++) {
    const x = -1.798 + 0.234 * j
    g.beam(j === 4 ? concrete : warning, [x, 0.14, 2.111], [x + 0.084, 0.14, 2.199], 0.006, 0.05)
    scuff(g, [x, 0.1615, 1.124], [x + 0.086, 0.1615, 1.167], Y, 0.011, 36 + j, drip)
  }
}
const abrade = (k: number) => shade(abrasive, 0.846 + 0.201 * Math.cos(k * 3.197))

function service(s: Shop) {
  const { g, fine, m, theme } = s
  // Left and right cores share only the electrical feed. The hose wall
  // above the machine cabinet is on a separate removable collector.
  const height = theme === 'ice' ? 3.598 : theme === 'alpine' ? 3.017 : 3.207
  presswork(
    s,
    black,
    [-1.267, (height + 0.08) * 0.5, -2.483],
    front,
    4.601,
    height - 0.08,
    0.194,
    0.067,
    0.009,
    tin,
  )
  presswork(s, m.frame, [2.337, 1.538, -2.463], front, 2.772, 2.918, 0.168, 0.046, 0.012, gunmetal)
  feed(s, 5.4, 0.12, 0.113)
  for (const x of [-3.306, -1.904, -0.521]) {
    presswork(s, gunmetal, [x, 1.761, -2.581], rear, 0.492, 2.317, 0.079, 0.064, 0.013, black)
    if (fine) {
      cornerBolts(s, [x, 1.761, -2.6205], rear, 0.382, 2.106, 0.012)
      for (let j = 0; j < 13; j++)
        g.box(tin, [x, 1.134 + j * 0.113, -2.626], [0.307, 0.056, 0.041], 0.007)
      weep(g, [x - 0.191, 2.814, -2.6205], [0.018, -0.453, 0], [0, 0, -1], 0.043, 27)
    }
  }
  if (theme === 'badlands') {
    for (let j = 0; j < 8; j++) {
      const x = 1.307 + j * 0.303
      g.beam(
        j % 3 === 0 ? tin : blue,
        [x, 0.21, -2.569],
        [x - 0.277, 2.922, -2.576],
        0.051,
        0.096,
        0.011,
      )
    }
  } else if (theme === 'alpine') {
    for (let i = 0; i < 2; i++) {
      const x = 1.799 + i * 1.249
      presswork(s, blue, [x, 1.65, -2.568], rear, 1.118, 2.389, 0.125, 0.046, 0.008)
      if (fine) {
        g.box(black, [x, 2.004, -2.637], [0.891, 0.951, 0.068], 0.019)
        for (let j = 0; j < 10; j++)
          g.box(gunmetal, [x, 1.614 + 0.081 * j, -2.672], [0.717, 0.033, 0.019], 0.005)
        cornerBolts(s, [x, 1.65, -2.6305], rear, 1.011, 2.287, 0.011)
      }
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const x = 1.481 + i * 0.875
      presswork(s, m.panel, [x, 1.671, -2.568], rear, 0.832, 2.461, 0.114, 0.082, 0.017, m.inlay)
      if (fine) {
        for (let j = 0; j < 5; j++)
          g.box(m.frame, [x, 1.012 + 0.376 * j, -2.628], [0.667, 0.261, 0.057], 0.012)
      }
    }
  }
  if (fine) {
    for (let i = 0; i < 3; i++) {
      const x = 1.201 - 0.083 * i
      formedTube(
        g,
        i === 0 ? copper : dry,
        [
          [0.026, 0.694 + i * 0.064, -2.56],
          [0.026, 0.694 + i * 0.064, -2.668],
          [x, 0.694 + i * 0.064, -2.668],
          [x, 2.867, -2.668],
          [x, 2.867, -2.425],
        ],
        0.018,
        0.061,
        10,
      )
    }
    const tag: V = [0.411, 0.531, -2.6]
    presswork(s, warning, tag, rear, 0.326, 0.174, 0.052, 0.034, 0.008)
    numerals(s, '180', add(tag, [0, 0.013, -0.026]), 0.083, black, rear)
  }
}

export function plinth(s: Shop) {
  foot(s)
  service(s)
}
