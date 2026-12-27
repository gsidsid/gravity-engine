import { formedTube, metal } from '../../../port/metalwork'
import { Z, add, along, type V } from '../../../vessel/geometry'
import { socketHead, strand, tau, bezier } from '../../foundry/form.ts'
import { weep, scuff } from '../../foundry/wear.ts'
import { up, front, sides, bright, black, type Shop } from '../joinery.ts'
import { dry, side, tin, copper, milk, presswork, numerals, cornerBolts } from '../bench.ts'
import { spindle, wheel, blue, gunmetal, warning } from './wheel.ts'

const oil = metal.grit(0x36312d)
const cable = metal.cord(0x232426)
const stop = metal.enamel(0x753426)

function collars(s: Shop) {
  const { g, fine, m } = s,
    n = fine ? 28 : 10
  const p = (x: number, y: number, z: number) => add(spindle, [x, y, z])
  // Complete exterior cap and mating face at 1.394 m. The engagement bolt
  // and its six radial holes stay behind that face, in the front bearing.
  g.turn(
    bright,
    spindle,
    [
      [-0.338, 0],
      [-0.338, 0.044],
      [-0.311, 0.046],
      [-0.299, 0.05],
      [-0.173, 0.057],
      [0.19, 0.057],
      [0.298, 0.05],
      [0.303, 0.059],
      [0.318, 0.059],
      [0.321, 0.053],
      [0.321, 0],
    ],
    n,
    front,
  )
  for (const a of sides) {
    const c = p(0, 0, a * 0.255)
    g.turn(
      blue,
      c,
      [
        [-0.05, 0.053],
        [-0.05, 0.094],
        [-0.032, 0.11],
        [0.038, 0.11],
        [0.047, 0.103],
        [0.048, 0.073],
        [0.048, 0.044],
      ],
      n,
      front,
    )
    g.band(tin, c, 0.033, 0.055, 0.092, 0.073, 0.005, n, front)
    if (fine) {
      g.band(dry, c, 0.037, 0.054, 0.069, 0.046, 0.002, n, front)
      for (let j = 0; j < 8; j++) {
        const t = (j * tau) / 8 + 0.122
        const center = add(c, [0.085 * Math.cos(t), 0.085 * Math.sin(t), 0.055])
        socketHead(g, center, Z, 0.007, tin)
      }
    }
  }
  if (fine) {
    const c = p(0, 0, 0.316)
    // Steel alignment key, line of hardened rollers and exposed index ring.
    g.band(m.trim, c, -0.017, -0.003, 0.071, 0.056, 0.003, n, front)
    for (let j = 0; j < 6; j++) {
      const t = (j * tau) / 6
      const q = p(0.063 * Math.sin(t), 0.063 * Math.cos(t), 0.314)
      g.turn(
        black,
        q,
        [
          [-0.003, 0.004],
          [0, 0.004],
          [0, 0],
        ],
        7,
        front,
      )
    }
    g.band(copper, spindle, -0.324, -0.294, 0.082, 0.041, 0.006, 12, front)
  }
}

export function fork(s: Shop) {
  const { g, fine, m, theme } = s
  const x = spindle[0],
    z = spindle[2],
    ice = theme === 'ice'
  const h = ice ? 0.306 : 2.312
  for (const a of sides) {
    const p = (u: number, v: number, d: number): V => [x + u, v, z + a * 0.255 + d]
    // Bearings are eccentric on the ice press and straight on both overhead
    // stands. The inner walls clear the fattest flotation casing by at least 18 mm.
    if (ice)
      g.loft(
        m.inlay,
        [
          [0.259, 0.145, 0.053, 0.019, 0.077, 0],
          [0.436, 0.141, 0.053, 0.016, 0.077, 0],
          [0.721, 0.098, 0.046, 0.017, 0.061, 0],
          [1.219, 0.062, 0.045, 0.011, 0, 0],
          [1.327, 0.052, 0.044, 0.013, 0, 0],
        ],
        p(0, 0, 0),
        up,
      )
    else if (theme === 'badlands') {
      for (const k of sides)
        g.beam(
          k === 1 ? blue : gunmetal,
          p(0.058 * k, 1.344, 0),
          p(0.267 * k, 2.27, 0),
          0.054,
          0.078,
          0.011,
        )
    } else {
      g.loft(
        blue,
        [
          [1.29, 0.066, 0.037, 0.012],
          [1.504, 0.058, 0.036, 0.007],
          [1.875, 0.051, 0.034, 0.01],
          [2.23, 0.087, 0.04, 0.009],
          [2.326, 0.078, 0.039, 0.012],
        ],
        p(0, 0, 0),
        up,
      )
      if (fine) {
        g.beam(tin, p(0, 1.646, 0.034), p(0, 2.219, 0.038), 0.017, 0.025, 0.004)
        for (let j = 0; j < 7; j++)
          g.box(
            j % 2 === 0 ? m.trim : warning,
            p(0.017, 1.492 + 0.041 * j, 0.034),
            [0.038, 0.007, 0.009],
            0.001,
          )
      }
    }
  }
  const width = ice ? 0.647 : theme === 'badlands' ? 0.783 : 0.481
  presswork(s, gunmetal, [x, h, z], front, width, 0.186, 0.683, 0.051, 0.013, black)
  presswork(s, warning, [x, h, z + 0.342], front, width - 0.036, 0.137, 0.054, 0.041, 0.009)
  if (fine) {
    cornerBolts(s, [x, h, z + 0.369], front, width - 0.126, 0.081, 0.01)
    numerals(s, ice ? '036' : '018', [x, h, z + 0.369], 0.058, blue)
    scuff(g, [x - 0.084, h + 0.042, z + 0.369], [x + 0.089, h + 0.043, z + 0.369], Z, 0.006, 12)
  }
}

function ram(s: Shop) {
  const { g, m, theme, fine } = s
  const c: V = [spindle[0], 0, spindle[2]],
    n = fine ? 25 : 10
  if (theme === 'ice') {
    presswork(s, black, add(c, [0, 0.165, 0]), up, 0.813, 0.978, 0.111, 0.118, 0.019, tin)
    for (const a of sides) {
      const x = spindle[0] + a * 0.247
      g.turn(
        bright,
        [x, 0, c[2]],
        [
          [0.186, 0.087],
          [0.277, 0.079],
        ],
        n,
        up,
      )
      if (fine) g.band(tin, [x, 0, c[2]], 0.201, 0.244, 0.106, 0.071, 0.009, n, up)
    }
    return
  }
  if (theme === 'badlands') {
    for (const a of sides) {
      const p = add(c, [0.278 * a, 2.336, 0]),
        q = add(c, [0.227 * a, 3.519, 0])
      g.pipe(black, p, q, 0.033, fine ? 14 : 7)
      if (fine) {
        // Swaged cables with helical wire lays and two pressed thimbles.
        for (let i = 0; i < 3; i++) {
          const pts = Array.from({ length: 88 }, (_, j): V => {
            const t = j / 87,
              angle = tau * (i / 3 + t * 9)
            return add(c, [
              a * (0.278 - 0.051 * t) + 0.033 * Math.cos(angle),
              2.346 + t * 1.104,
              0.033 * Math.sin(angle),
            ])
          })
          strand(g, tin, pts, 0.005, 6)
        }
        g.band(warning, p, 0.05, 0.153, 0.052, 0.026, 0.009, 12, along(p, q))
      }
    }
    return
  }
  g.turn(
    bright,
    c,
    [
      [2.355, 0.128],
      [2.447, 0.136],
      [2.482, 0.097],
      [2.94, 0.093],
    ],
    n,
    up,
  )
  g.turn(
    m.frame,
    c,
    [
      [2.715, 0.084],
      [2.741, 0.153],
      [2.802, 0.167],
      [2.839, 0.151],
      [3.265, 0.145],
      [3.319, 0.17],
    ],
    n,
    up,
  )
  if (fine) {
    for (let j = 0; j < 6; j++) {
      const y = 2.823 + j * 0.062
      g.band(j === 1 ? warning : dry, c, y, y + 0.031, 0.158, 0.139, 0.004, n, up)
    }
    g.turn(
      dry,
      c,
      [
        [2.703, 0.079],
        [2.705, 0.122],
        [2.745, 0.133],
      ],
      n,
      up,
    )
    for (const a of sides) {
      const d = spindle[2] + 0.085 * a,
        x = spindle[0] + 0.127
      formedTube(
        g,
        a === 1 ? copper : tin,
        [
          [x - 0.036, 2.785, d],
          [x + 0.116, 2.785, d],
          [x + 0.116, 3.026, d],
          [x - 0.02, 3.026, d],
        ],
        0.014,
        0.046,
        10,
      )
    }
  }
}

export function gauge(s: Shop) {
  const { g, fine, m, theme } = s
  const x = -0.171,
    z = spindle[2],
    at = (u: number, y: number, v: number): V => [x + u, y, z + v]
  presswork(s, gunmetal, at(0, 0.181, 0), up, 0.376, 0.426, 0.143, 0.073, 0.021, tin)
  g.turn(
    black,
    at(0, 0, 0),
    [
      [0.206, 0.126],
      [0.274, 0.128],
      [0.297, 0.092],
      [0.993, 0.086],
      [1.071, 0.092],
      [1.091, 0.045],
    ],
    fine ? 20 : 8,
    up,
  )
  g.pipe(tin, at(0, 1.043, 0), at(0, 1.461, 0), 0.05, fine ? 15 : 8)
  // Calibrated plunger located on the equator. Its heel contacts the post.
  const tip = theme === 'alpine' ? -0.47 : theme === 'ice' ? -0.447 : -0.469
  const u = tip - x
  g.turn(
    tin,
    at(0, 1.315, 0),
    [
      [u, 0],
      [u, 0.005],
      [u + 0.041, 0.007],
      [u + 0.058, 0.017],
      [u + 0.098, 0.017],
      [u + 0.104, 0.035],
      [u + 0.18, 0.032],
      [-0.029, 0.024],
    ],
    fine ? 14 : 7,
    side,
  )
  g.pipe(gunmetal, at(-0.026, 1.316, 0), at(-0.148, 1.55, 0.113), 0.026, fine ? 12 : 7)
  const dial = at(-0.137, 1.565, 0.138)
  g.turn(
    black,
    dial,
    [
      [-0.079, 0.092],
      [-0.058, 0.116],
      [0.022, 0.115],
      [0.037, 0.101],
      [0.037, 0.087],
    ],
    fine ? 32 : 12,
    front,
  )
  g.turn(
    milk,
    dial,
    [
      [0.017, 0.114],
      [0.034, 0.103],
      [0.034, 0],
    ],
    fine ? 28 : 10,
    front,
  )
  if (!fine) return
  g.band(blue, dial, 0.021, 0.043, 0.118, 0.09, 0.005, 30, front)
  for (let i = 0; i < 31; i++) {
    const a = -2.487 + (4.974 * i) / 30
    const p = (r: number) => add(dial, [r * Math.sin(a), r * Math.cos(a), 0.0345])
    g.beam(i < 24 ? dry : stop, p(i % 5 ? 0.073 : 0.064), p(0.083), 0.003, 0.004)
  }
  const a = theme === 'badlands' ? 1.794 : theme === 'ice' ? -0.766 : 0.298
  g.beam(
    stop,
    add(dial, [0, -0.013, 0.036]),
    add(dial, [0.075 * Math.sin(a), 0.075 * Math.cos(a), 0.036]),
    0.004,
    0.006,
  )
  g.band(bright, dial, 0.034, 0.042, 0.011, 0, 0.001, 14, front)
  g.band(warning, at(0, 0, 0), 0.771, 0.934, 0.094, 0.079, 0.003, 16, up)
  presswork(s, blue, at(0.016, 0.936, 0.091), front, 0.197, 0.331, 0.104, 0.041, 0.011, tin)
  presswork(s, m.glass, at(0.016, 0.983, 0.145), front, 0.154, 0.128, 0.025, 0.023, 0.004)
  numerals(s, '012', at(0.016, 0.984, 0.1575), 0.041, m.signal)
  for (let j = 0; j < 3; j++)
    g.box(
      j === 1 ? warning : m.trim,
      at(-0.034 + 0.051 * j, 0.848, 0.146),
      [0.033, 0.038, 0.024],
      0.004,
    )
  strand(
    g,
    cable,
    bezier(
      at(0.02, 0.804, 0.121),
      at(0.076, 0.328, 0.358),
      at(0.227, 0.485, 0.472),
      at(0.013, 0.247, 0.15),
      22,
    ),
    0.011,
    8,
  )
  // Drain pan to catch oil from the test head.
  g.box(black, at(0.164, 0.196, 0), [0.068, 0.034, 0.293], 0.008)
  weep(g, at(0.044, 0.922, 0.143), [0.008, -0.079, 0], Z, 0.013, 31, oil)
}

export function stand(s: Shop) {
  wheel(s)
  collars(s)
  fork(s)
  ram(s)
  gauge(s)
}
