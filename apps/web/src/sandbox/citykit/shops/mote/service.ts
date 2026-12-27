import { metal, formedTube } from '../../../port/metalwork'
import { Z, add, type V } from '../../../vessel/geometry'
import { shade, socketHead, tau, forge } from '../../foundry/form.ts'
import { weep } from '../../foundry/wear.ts'
import { black, bright, front, sides, up, type Shop } from '../joinery.ts'
import { presswork, cornerBolts, dry, copper, tin, jade, rear, feed, numerals, pull } from '../bench.ts'

import { packets, coldStore, mineralStore } from './reserves.ts'

const panel = metal.enamel(0x334c43)
const terracotta = metal.grit(0x78543c)
const ink = metal.carbon(0x303432)
const paper = metal.grit(0x9f966e)
const dark = metal.grit(0x353129)

function floor(s: Shop) {
  const { g, fine, theme, m } = s
  const ice = theme === 'ice',
    alpine = theme === 'alpine'
  if (ice) {
    presswork(s, m.frame, [0, 0.049, 0], up, 5.8, 4.2, 0.098, 0.241, 0.024, tin)
    for (let j = 0; j < 5; j++) {
      const x = 1.039 * (j - 2)
      presswork(s, m.tread, [x, 0.098, 0.041], up, 1.019, 3.874, 0.009, 0.056, 0.003, tin, 2)
      if (fine) {
        g.box(black, [x, 0.102, 1.79], [0.902, 0.005, 0.17], 0.001)
        for (let k = 0; k < 15; k++) {
          g.box(tin, [x + 0.056 * (k - 7), 0.104, 1.79], [0.02, 0.004, 0.116], 0.001)
        }
      }
    }
  } else {
    g.loft(
      alpine ? ink : terracotta,
      [
        [0, 2.881, 2.078, 0.235],
        [0.052, 2.9, 2.1, 0.214],
        [0.099, 2.856, 2.072, 0.211],
      ],
      [0, 0, 0],
      up,
    )
    if (fine) {
      const rows = alpine ? 21 : 6,
        count = alpine ? 2 : 8
      for (let i = 0; i < count; i++)
        for (let j = 0; j < rows; j++) {
          const x = 5.397 * ((i + 0.5) / count - 0.5),
            z = 3.842 * ((j + 0.5) / rows - 0.5)
          const stone = shade(
            alpine ? metal.grit(0x52483a) : dark,
            0.915 + 0.163 * Math.sin(i * 7.568 + j * 3.522),
          )
          g.box(stone, [x, 0.0983, z], [5.397 / count - 0.013, 0.009, 3.842 / rows - 0.012], 0.002)
        }
      for (const d of sides) {
        for (let k = 0; k < 4; k++)
          g.box(
            d > 0 ? tin : paper,
            [0.759 + d * 1.131, 0.103, 1.621 + k * 0.092],
            [0.689, 0.006, 0.026],
          )
      }
    }
  }
}

function rearWall(s: Shop) {
  const { g, m, theme, fine } = s
  const height = theme === 'ice' ? 3.32 : theme === 'alpine' ? 2.836 : 3.042
  g.loft(
    m.frame,
    [
      [0.077, 2.644, 0.094, 0.021],
      [height, 2.704, 0.098, 0.021],
    ],
    [0, 0, -1.909],
    up,
  )
  feed(s, 4.2, 0.096)
  if (fine) {
    // Rear service panel, rated-pressure plate and clean-water stop valve.
    for (const a of sides) {
      const p: V = [a * 1.376, 1.194, -2.021]
      presswork(s, black, p, rear, 2.064, 1.927, 0.053, 0.074, 0.008)
      presswork(
        s,
        theme === 'badlands' ? terracotta : m.panel,
        add(p, [0, 0, -0.031]),
        rear,
        1.966,
        1.846,
        0.049,
        0.066,
        0.011,
        tin,
      )
      cornerBolts(s, add(p, [0, 0, -0.0555]), rear, 1.823, 1.688, 0.012)
      for (let j = 0; j < 8; j++) {
        const v = add(p, [0, 0.541 - 0.104 * j, -0.057])
        g.box(m.frame, v, [1.649, 0.066, 0.019], 0.004)
        g.box(tin, add(v, [0, 0.014, -0.007]), [1.611, 0.022, 0.014], 0.004)
      }
      for (const d of sides)
        weep(g, add(p, [d * 0.9115, 0.844, -0.0555]), [0.017, -0.477, 0], [0, 0, -1], 0.03, d + 35)
    }
    for (let j = 0; j < 3; j++) {
      const x = 0.292 - 0.064 * j
      formedTube(
        g,
        j === 1 ? copper : tin,
        [
          [0.006, 0.841 + 0.084 * j, -1.936],
          [0.006, 0.841 + 0.084 * j, -2.053],
          [x, 0.841 + 0.084 * j, -2.053],
          [x, 2.436 + 0.063 * j, -2.053],
          [x, 2.436 + 0.063 * j, -1.932],
        ],
        0.019,
        0.062,
        10,
      )
    }
    const p: V = [-0.182, 0.929, -2.019]
    presswork(s, dry, p, rear, 0.251, 0.499, 0.072, 0.031, 0.009, tin)
    numerals(s, '62', add(p, [0, 0.121, -0.036]), 0.074, paper, rear)
    g.band(m.accent, add(p, [0, -0.092, -0.039]), -0.009, 0.036, 0.089, 0.057, 0.004, 19, rear)
    g.pipe(gunmetal, add(p, [-0.078, -0.092, -0.056]), add(p, [0.078, -0.092, -0.056]), 0.013, 9)
  }
}
const gunmetal = metal.satin(0x60594d)

function reservoir(s: Shop) {
  const { g, m, fine, theme } = s
  const c: V = [1.948, 0, -1.098],
    n = fine ? 32 : 10
  const point = (x: number, y: number, z: number) => add(c, [x, y, z])
  g.turn(
    ink,
    c,
    [
      [0.076, 0.489],
      [0.284, 0.502],
      [0.362, 0.462],
      [0.398, 0.349],
    ],
    n,
    up,
  )
  if (theme === 'ice') {
    // Vacuum flask with fused glass sight strips and a sealed heat break.
    forge(
      g,
      m.panel,
      c,
      up,
      [
        [0.293, 0.414, 0.425, 0, 0, 4],
        [0.441, 0.536, 0.492, 0, 0, 4],
        [1.834, 0.542, 0.516, 0, 0, 4],
        [2.119, 0.492, 0.479, 0, 0, 4],
        [2.214, 0.267, 0.278, 0, 0, 4],
      ],
      fine ? 31 : 12,
    )
    for (const y of [0.522, 1.736, 1.924]) {
      presswork(s, m.inlay, point(0, y, 0), up, 1.117, 1.078, 0.14, 0.266, 0.019, black)
    }
    g.turn(
      black,
      c,
      [
        [2.119, 0.189],
        [2.244, 0.239],
        [2.347, 0.237],
        [2.384, 0.191],
        [2.384, 0],
      ],
      n,
      up,
    )
    for (const a of sides) {
      g.box(m.frame, point(0.335 * a, 1.119, 0.469), [0.096, 0.894, 0.131], 0.023)
      g.box(m.signal, point(0.335 * a, 1.178, 0.533), [0.016, 0.458, 0.021], 0.009)
    }
  } else if (theme === 'alpine') {
    g.turn(
      panel,
      c,
      [
        [0.313, 0.388],
        [0.37, 0.468],
        [0.541, 0.502],
        [1.951, 0.489],
        [2.161, 0.357],
        [2.217, 0.227],
        [2.291, 0.176],
        [2.291, 0],
      ],
      n,
      up,
    )
    for (let i = 0; i < (fine ? 12 : 6); i++) {
      const a = (tau * i) / (fine ? 12 : 6) + 0.203
      const p = (h: number, r: number) => point(r * Math.cos(a), h, r * Math.sin(a))
      g.beam(i === 5 ? copper : tin, p(0.43, 0.486), p(2.064, 0.436), 0.032, 0.037, 0.007)
    }
    for (const y of [0.638, 1.738]) g.band(copper, c, y - 0.044, y + 0.044, 0.514, 0.47, 0.009, n, up)
  } else {
    g.turn(
      terracotta,
      c,
      [
        [0.318, 0.391],
        [0.503, 0.511],
        [0.993, 0.553],
        [1.513, 0.544],
        [1.868, 0.394],
        [2.162, 0.237],
        [2.316, 0.268],
        [2.327, 0.244],
        [2.327, 0],
      ],
      n,
      up,
    )
    for (let j = 0; j < 6; j++) {
      const h = 0.959 + 0.089 * j
      g.turn(
        j === 2 ? m.inlay : gunmetal,
        c,
        [
          [h, 0.521],
          [h + 0.019, 0.561],
          [h + 0.046, 0.559],
          [h + 0.058, 0.521],
        ],
        n,
        up,
      )
    }
    g.band(black, c, 2.26, 2.403, 0.305, 0, 0.012, n, up)
  }
  presswork(s, black, point(0, 1.21, 0.493), front, 0.246, 1.141, 0.123, 0.066, 0.011, tin)
  presswork(s, m.glass, point(0, 1.219, 0.558), front, 0.119, 1.017, 0.035, 0.038, 0.008)
  g.box(m.signal, point(0, 1.003, 0.576), [0.026, 0.478, 0.01], 0.003)
  const fill = theme === 'ice' ? 2.557 : 2.488
  g.turn(
    bright,
    c,
    [
      [2.181, 0.072],
      [fill - 0.169, 0.103],
      [fill - 0.139, 0.084],
      [fill - 0.068, 0.067],
      [fill, 0.051],
    ],
    n,
    up,
  )
  formedTube(
    g,
    theme === 'badlands' ? copper : tin,
    [point(0, fill - 0.124, 0), point(0, fill + 0.061, 0), point(0, fill + 0.061, -0.803)],
    0.043,
    0.116,
    fine ? 13 : 7,
  )
  if (!fine) return
  for (let j = 0; j < 12; j++) {
    const h = 0.791 + 0.081 * j
    g.box(j % 3 ? m.trim : bright, point(0.081, h, 0.554), [j % 3 ? 0.041 : 0.067, 0.009, 0.007], 0.003)
  }
  for (const a of sides) {
    const x = 0.119 * a
    formedTube(
      g,
      a === 1 ? hose : copper,
      [point(x, 0.437, 0.197), point(x, 0.437, 0.591), point(x, 0.194, 0.591), point(x, 0.194, 0.311)],
      0.021,
      0.079,
      10,
    )
    for (let i = 0; i < 3; i++) socketHead(g, point(0.085 * a, 0.783 + 0.399 * i, 0.5545), Z, 0.007)
  }
  g.turn(
    m.frame,
    c,
    [
      [2.353, 0.079],
      [2.374, 0.114],
      [2.401, 0.111],
      [2.42, 0.059],
    ],
    16,
    up,
  )
}
const hose = metal.cord(0x262728)

function bank(s: Shop) {
  const { g, m, theme, fine } = s
  if (theme === 'badlands') return mineralStore(s)
  if (theme === 'ice') return coldStore(s)
  packets(s)
  // Light-tight seed vault and gravity-fed nutrient cabinet. The columns are
  // intentionally different widths for sachets, bulk packs and sealed clonal stock.
  for (const x of [-2.327, -0.608, 1.034]) {
    g.box(m.frame, [x, 1.478, -1.659], [0.092, 2.786, 0.379], 0.013)
    if (fine)
      for (let j = 0; j < 7; j++)
        g.box(tin, [x, 0.31 + 0.392 * j, -1.483], [0.119, 0.033, 0.089], 0.007)
  }
  for (let j = 0; j < 3; j++) {
    const y = 0.564 + 0.734 * j
    presswork(s, ink, [-0.627, y, -1.594], up, 3.51, 0.539, 0.081, 0.049, 0.012, tin)
    if (fine)
      for (const x of [-2.336, -0.619, 0.984]) {
        g.beam(gunmetal, [x, y - 0.236, -1.799], [x, y, -1.371], 0.031, 0.054, 0.006)
      }
    for (let i = 0; i < 6; i++) {
      const x = -2.033 + 0.556 * i
      if (j === 1 && i === 1) continue
      const p: V = [x, y + 0.289, -1.58]
      if (j === 0 || i % 3 === 0) {
        presswork(s, jade, p, front, 0.511, 0.499, 0.409, 0.051, 0.009, gunmetal, 2)
        presswork(s, dry, add(p, [0, 0.057, 0.204]), front, 0.379, 0.134, 0.018, 0.026, 0.004, tin, 2)
        if (fine) {
          const face = add(p, [0, 0.057, 0.213])
          numerals(s, String(21 + i + j * 6), face, 0.065, j === 1 && i === 3 ? m.signal : paper)
          pull(s, add(p, [0, -0.13, 0.201]), 0.271, 0.009, 0.037)
        }
      } else {
        const stock = i === 4 ? dark : panel
        for (const dx of sides) {
          const r: V = [x + 0.119 * dx, y + 0.039, -1.534]
          const h = 0.294 + 0.073 * Math.sin(i + dx + 3 * j)
          g.turn(
            stock,
            r,
            [
              [0, 0.085],
              [0.051, 0.109],
              [h, 0.107],
              [h + 0.037, 0.084],
              [h + 0.073, 0.079],
              [h + 0.073, 0],
            ],
            fine ? 14 : 7,
            up,
          )
          g.turn(
            tin,
            r,
            [
              [h + 0.058, 0.077],
              [h + 0.061, 0.092],
              [h + 0.103, 0.093],
              [h + 0.112, 0],
            ],
            fine ? 14 : 7,
            up,
          )
          if (fine) {
            g.box(dx < 0 ? paper : m.inlay, add(r, [0, 0.162, 0.103]), [0.099, 0.077, 0.017], 0.004)
            g.box(dark, add(r, [0, 0.174, 0.109]), [0.063, 0.013, 0.009], 0.002)
          }
        }
      }
    }
  }
}

export function service(s: Shop) {
  floor(s)
  rearWall(s)
  reservoir(s)
  bank(s)
}
