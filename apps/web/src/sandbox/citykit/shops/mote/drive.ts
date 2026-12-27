import { metal, formedTube } from '../../../port/metalwork'
import { Y, Z, add, type V } from '../../../vessel/geometry'
import { socketHead, strand, bezier, tau } from '../../foundry/form.ts'
import { scuff, weep } from '../../foundry/wear.ts'
import { up, front, sides, black, bright, type Shop } from '../joinery.ts'
import { copper, dry, tin, jade, presswork, numerals, cornerBolts, rivet } from '../bench.ts'

import { magazineAxis } from './orbit.ts'

const mud = metal.grit(0x4e473b)
const steel = metal.satin(0x686761)
const harness = metal.cord(0x1e2323)
const bands = metal.enamel(0x474532)
const field = metal.amber(0x91603b)

function pump(s: Shop) {
  const { g, m, fine } = s
  const c: V = [-1.771, 0, 0.847],
    p = (x: number, y: number, z: number) => add(c, [x, y, z])
  g.turn(
    jade,
    c,
    [
      [0.093, 0.589],
      [0.147, 0.672],
      [0.21, 0.652],
      [0.234, 0.561],
    ],
    fine ? 28 : 10,
    up,
  )
  const belt: V = p(0, 0.237, 0.567)
  presswork(s, dry, belt, front, 0.592, 0.187, 0.157, 0.049, 0.012, tin)
  presswork(s, steel, add(belt, [0, 0, 0.079]), front, 0.495, 0.144, 0.058, 0.032, 0.009)
  g.turn(
    black,
    c,
    [
      [2.883, 0.166],
      [2.89, 0.264],
      [2.93, 0.253],
      [3.204, 0.147],
    ],
    fine ? 19 : 9,
    up,
  )
  g.turn(
    steel,
    c,
    [
      [2.217, 0.104],
      [2.336, 0.188],
      [2.491, 0.198],
      [2.588, 0.237],
    ],
    fine ? 24 : 10,
    up,
  )
  if (!fine) return
  numerals(s, '16', p(-0.083, 0.251, 0.675), 0.071, m.signal)
  for (let i = 0; i < 3; i++) {
    const x = 0.051 + i * 0.054
    g.turn(
      i === 1 ? field : black,
      p(x, 0.239, 0.673),
      [
        [-0.004, 0.017],
        [0.009, 0.019],
        [0.011, 0],
      ],
      10,
      front,
    )
  }
  for (let i = 0; i < 7; i++) {
    const t = (tau * i) / 7 + 0.3
    const point = (r: number, h: number): V => p(r * Math.cos(t), h, r * Math.sin(t))
    g.pipe(copper, point(0.182, 2.587), point(0.169, 2.308), 0.012, 8)
    socketHead(g, point(0.632, 0.173), Y, 0.019, tin)
  }
  // Two vacuum lines run down the hollow central shaft.
  for (const a of sides) {
    const x = 0.11 * a
    formedTube(
      g,
      a > 0 ? tin : harness,
      [
        p(x, 0.326, 0),
        p(x, 0.326, 0.282),
        p(x, 0.424, 0.282),
        p(x, 0.424, 0.12),
        p(x, 2.488, 0.12),
        p(x, 2.488, 0.214),
      ],
      0.014,
      0.037,
      10,
    )
  }
  for (let j = 0; j < 12; j++) {
    const h = 2.356 + 0.019 * j
    g.band(j === 9 ? field : bands, c, h, h + 0.011, 0.223, 0.163, 0.002, 18, up)
  }
  cornerBolts(s, p(0, 0.237, 0.675), front, 0.421, 0.091, 0.009)
}

function chiller(s: Shop) {
  const { g, m, fine } = s
  const p = (u: number, y: number, d: number): V => [magazineAxis[0] + u, y, magazineAxis[2] + d]
  g.loft(
    m.inlay,
    [
      [0.131, 0.294, 0.111, 0.034],
      [0.289, 0.317, 0.117, 0.021],
      [0.498, 0.236, 0.08, 0.021],
      [0.946, 0.169, 0.067, 0.018],
      [1.203, 0.083, 0.051, 0.021],
    ],
    p(0, 0, 0.531),
    up,
  )
  const cover = p(0, 0.513, 0.626)
  presswork(s, black, cover, front, 0.429, 0.452, 0.087, 0.062, 0.009, tin)
  presswork(s, m.frame, add(cover, [0, 0, 0.043]), front, 0.37, 0.391, 0.053, 0.041, 0.009)
  presswork(s, m.glass, add(cover, [0, 0.058, 0.069]), front, 0.299, 0.177, 0.02, 0.023, 0.004)
  // The raised gallery protects the journal and carries the cold return.
  g.turn(
    m.frame,
    p(0, 1.432, 0.578),
    [
      [-0.029, 0.146],
      [0.021, 0.193],
      [0.083, 0.173],
      [0.136, 0.104],
      [0.141, 0.064],
    ],
    fine ? 22 : 8,
    front,
  )
  g.turn(
    black,
    p(0, 1.432, 0.702),
    [
      [0, 0.071],
      [0.027, 0.079],
      [0.032, 0.054],
      [0.032, 0],
    ],
    fine ? 18 : 8,
    front,
  )
  presswork(s, black, p(0, 2.465, 0.607), front, 1.271, 0.133, 0.102, 0.039, 0.014, m.trim)
  g.box(m.trim, p(0.122, 2.466, 0.666), [0.927, 0.047, 0.026], 0.009)
  if (!fine) return
  numerals(s, '006', p(-0.011, 0.571, 0.705), 0.083, m.signal)
  for (let j = 0; j < 4; j++)
    g.box(j === 3 ? field : tin, p(-0.126 + j * 0.082, 0.409, 0.698), [0.064, 0.039, 0.018], 0.004)
  for (let j = 0; j < 9; j++) {
    const t = (j * tau) / 9
    socketHead(g, p(0.124 * Math.sin(t), 1.432 + 0.124 * Math.cos(t), 0.698), Z, 0.013, bright)
  }
  for (const a of sides) {
    const x = 0.069 * a
    formedTube(
      g,
      a > 0 ? m.trim : harness,
      [p(x, 1.391, 0.612), p(x, 1.391, 0.723), p(x, 0.761, 0.723), p(x, 0.761, 0.536)],
      0.014,
      0.036,
      11,
    )
    g.band(steel, p(x, 1.05, 0.723), -0.047, 0.047, 0.024, 0.011, 0.004, 12, up)
    const run = p(0.147 * a, 0.291, 0.546)
    strand(
      g,
      dry,
      bezier(
        run,
        p(0.361 * a, 0.252, 0.186),
        p(0.728 * a, 0.432, 0.561),
        p(0.482 * a, 0.279, 0.474),
        16,
      ),
      0.013,
      7,
    )
    for (const d of sides) socketHead(g, p(0.546 * a, 0.3, 0.368 * d), Y, 0.012)
  }
  for (let j = 0; j < 15; j++)
    g.box(m.frame, p(-0.292 + j * 0.058, 2.466, 0.678), [0.026, 0.043, 0.012], 0.004)
  for (let i = 0; i < 5; i++) {
    const q = p(-0.496 + 0.248 * i, 2.538, 0.077)
    g.box(m.trim, q, [0.153, 0.101, 0.823], 0.009)
    g.box(black, add(q, [0, 0.051, 0]), [0.081, 0.021, 0.691], 0.007)
  }
}

function evaporator(s: Shop) {
  const { g, m, fine } = s
  const p = (u: number, y: number, d: number): V => [-1.739 + u, y, 0.579 + d]
  const core = p(0, 0, 0)
  g.turn(
    mud,
    core,
    [
      [0.664, 0.097],
      [0.774, 0.194],
      [1.411, 0.174],
      [1.566, 0.127],
      [1.611, 0.084],
    ],
    fine ? 19 : 8,
    up,
  )
  presswork(s, steel, p(0, 0.243, 1.213), front, 0.571, 0.246, 0.179, 0.052, 0.013, black)
  presswork(s, black, p(0, 0.252, 1.305), front, 0.482, 0.181, 0.037, 0.041, 0.004)
  for (const d of sides) {
    g.box(m.frame, p(0, 1.616, 0.713 * d), [0.918, 0.044, 0.081], 0.01)
    g.box(black, p(0, 1.794, 0.719 * d), [0.277, 0.128, 0.171], 0.021)
    g.beam(tin, p(0, 1.784, 0.688 * d), p(0, 1.872, 0.051 * d), 0.039, 0.058, 0.007)
    for (const a of sides)
      g.beam(
        m.frame,
        p(0.373 * a, 1.664, 0.662 * d),
        p(0.107 * a, 1.851, 0.059 * d),
        0.046,
        0.059,
        0.004,
      )
  }
  g.turn(
    black,
    core,
    [
      [1.781, 0.092],
      [1.911, 0.184],
      [2.007, 0.173],
      [2.049, 0.112],
      [2.049, 0],
    ],
    fine ? 22 : 9,
    up,
  )
  if (!fine) return
  for (let j = 0; j < 14; j++) {
    const h = 0.797 + j * 0.049
    g.band(j === 3 ? field : bands, core, h, h + 0.029, 0.203, 0.166, 0.004, 19, up)
  }
  for (const a of sides) {
    formedTube(
      g,
      copper,
      [p(0.067 * a, 1.923, 0), p(0.224 * a, 1.923, 0), p(0.224 * a, 0.594, 0), p(0.032 * a, 0.594, 0)],
      0.021,
      0.083,
      10,
    )
    for (const z of [-0.532, 0.532])
      for (let j = 0; j < 5; j++) {
        const x = a * 0.329
        g.box(j % 2 ? steel : m.inlay, p(x, 1.741, z - 0.148 + 0.076 * j), [0.192, 0.048, 0.037], 0.006)
      }
  }
  numerals(s, '19', p(-0.089, 0.257, 1.3235), 0.098, m.glow)
  for (let i = 0; i < 3; i++) {
    g.box(i === 0 ? field : tin, p(0.047 + i * 0.056, 0.261, 1.323), [0.036, 0.074, 0.016], 0.004)
  }
  for (const a of sides) rivet(s, p(0.244 * a, 0.243, 1.3025), front, 0.013)
  scuff(g, p(-0.21, 0.151, 1.3025), p(0.164, 0.153, 1.3025), Z, 0.009, 5)
  weep(g, p(0.245, 0.248, 1.3025), [0.002, -0.071, 0], Z, 0.016, 17)
}

export function drive(s: Shop) {
  if (s.theme === 'alpine') pump(s)
  else if (s.theme === 'ice') chiller(s)
  else evaporator(s)
}
