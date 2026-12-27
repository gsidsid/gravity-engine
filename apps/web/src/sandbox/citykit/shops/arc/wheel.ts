import { metal } from '../../../port/metalwork'
import { add, along, type V, type Axes, type Coating } from '../../../vessel/geometry'
import { shade, socketHead, tau, forge, coordinate } from '../../foundry/form.ts'
import { black, front, bright, sides, type Shop } from '../joinery.ts'
import { copper, tin, dry } from '../bench.ts'

export const spindle: V = [-1.222, 1.315, 1.073]
export const warning = metal.amber(0xbd7537)
export const gunmetal = metal.satin(0x505654)
export const blue = metal.enamel(0x303e44)
const tread = metal.elastic(0x252423)
const belt = metal.elastic(0x181b1c)
const titanium = metal.turned(0x958e7b)
const chalk = metal.grit(0xa59979)

const polar = (theta: number): Axes => [
  [Math.cos(theta), Math.sin(theta), 0],
  [-Math.sin(theta), Math.cos(theta), 0],
  [0, 0, 1],
]

function pattern(s: Shop, c: V, r: number, w: number, ice: boolean, desert: boolean) {
  const { g, fine } = s
  const n = ice ? 38 : desert ? 25 : 57
  const pitch = tau / n
  for (let i = 0; i < n; i++) {
    const theta = i * pitch
    const rubber = shade(tread, 0.861 + 0.213 * Math.cos(i * 2.43))
    if (desert) {
      // Deep, cambered paddles with a narrow void down the middle leave a
      // self-clearing ridge. The raised shoulders do not close the sand gap.
      for (const side of sides) {
        const basis = polar(theta + side * 0.033)
        g.loft(
          rubber,
          [
            [r - 0.018, 0.041, w * 0.43, 0.011, 0.019, w * 0.462 * side],
            [r + 0.009, 0.035, w * 0.451, 0.014, -0.004, w * 0.488 * side],
            [r + 0.044, 0.027, w * 0.38, 0.012, -0.016, w * 0.481 * side],
          ],
          c,
          basis,
        )
        if (fine) {
          const ax = polar(theta + side * 0.048 + 0.126)
          g.loft(
            shade(rubber, 1.14),
            [
              [r - 0.057, 0.036, 0.019, 0.007, 0.003, w * 0.87 * side],
              [r + 0.014, 0.022, 0.023, 0.009, 0.014, w * 0.853 * side],
            ],
            c,
            ax,
          )
        }
      }
    } else if (ice) {
      for (const side of sides) {
        const basis = polar(theta + 0.027 * side)
        g.loft(
          rubber,
          [
            [r - 0.024, 0.048, 0.064, 0.013, -0.011, side * 0.074],
            [r + 0.018, 0.05, 0.059, 0.019, 0.003, side * 0.073],
            [r + 0.029, 0.042, 0.055, 0.014, 0.009, side * 0.077],
          ],
          c,
          basis,
        )
        if (fine) {
          g.loft(
            belt,
            [
              [r + 0.02, 0.028, 0.006, 0.003, 0, side * 0.077],
              [r + 0.032, 0.022, 0.005, 0.002, 0.004, side * 0.074],
            ],
            c,
            basis,
          )
          const pt = coordinate(c, basis, r + 0.028, 0.017, side * (i % 2 ? 0.041 : 0.105))
          if (i !== 4 || side < 0)
            g.turn(
              titanium,
              pt,
              [
                [-0.002, 0.012],
                [0.002, 0.011],
                [0.008, 0.006],
                [0.009, 0],
              ],
              8,
              basis,
            )
          else
            g.turn(
              belt,
              pt,
              [
                [-0.002, 0.012],
                [0.0017, 0.01],
                [0.0017, 0],
              ],
              9,
              basis,
            )
        }
      }
    } else {
      // Split road channels alternating between the wet-weather shoulders.
      const drift = i % 2 ? 1 : -1
      g.loft(
        rubber,
        [
          [r - 0.016, 0.029, 0.04, 0.006, 0, 0.009 * drift],
          [r + 0.011, 0.025, 0.033, 0.007, 0.006, 0.009 * drift],
        ],
        c,
        polar(theta),
      )
      if (fine)
        for (const side of sides) {
          const basis = polar(theta + side * 0.036)
          g.loft(
            shade(rubber, 1.052),
            [
              [r - 0.021, 0.032, 0.024, 0.008, -0.008, side * 0.074],
              [r + 0.006, 0.027, 0.021, 0.005, 0.002, side * 0.068],
            ],
            c,
            basis,
          )
        }
    }
  }
}

function rotor(s: Shop, c: V, d: number, size: number, finish: Coating) {
  const { g, fine } = s
  const n = fine ? 48 : 18
  g.band(gunmetal, c, d - 0.011, d + 0.007, size - 0.049, size - 0.116, 0.003, n, front)
  g.band(finish, c, d - 0.012, d + 0.011, size, size - 0.021, 0.004, n, front)
  const slots = fine ? 25 : 11
  for (let j = 0; j < slots; j++) {
    const t = (j * tau) / slots
    const slot = (tau / slots) * (j % 4 === 1 ? 0.618 : 0.747)
    // Separate blocks span the annulus. The cuts pass all the way through.
    g.turn(
      titanium,
      c,
      [
        [d - 0.009, size - 0.057],
        [d - 0.009, size - 0.016],
        [d + 0.009, size - 0.016],
        [d + 0.009, size - 0.057],
      ],
      fine ? 3 : 2,
      front,
      t,
      t + slot,
    )
  }
  if (!fine) return
  for (let k = 0; k < 3; k++) {
    const r = size - 0.054 - 0.008 * k
    g.band(k === 1 ? tin : dry, c, d + 0.006, d + 0.0076, r, r - 0.003, 0, n, front)
  }
}

function hub(s: Shop, c: V) {
  const { g, m, fine, theme } = s,
    n = fine ? 36 : 12
  const motor = theme === 'ice',
    desert = theme === 'badlands'
  const r = motor ? 0.318 : desert ? 0.183 : 0.126
  g.turn(
    motor ? m.inlay : gunmetal,
    c,
    [
      [-0.16, 0.07],
      [-0.16, r * 0.686],
      [-0.146, r * 0.883],
      [-0.119, r],
      [-0.064, r],
      [-0.059, r * 0.931],
      [0.082, r * 0.931],
      [0.086, r],
      [0.144, r],
      [0.159, r * 0.85],
      [0.159, 0.073],
    ],
    n,
    front,
  )
  g.turn(
    tin,
    c,
    [
      [-0.184, 0.052],
      [-0.18, 0.074],
      [-0.15, 0.082],
      [0.159, 0.087],
      [0.196, 0.074],
      [0.202, 0.052],
    ],
    n,
    front,
  )
  g.band(dry, c, 0.151, 0.162, r * 0.824, 0.076, 0.003, n, front)
  if (fine) {
    const count = motor ? 16 : 8
    for (let j = 0; j < count; j++) {
      const basis = polar((tau * j) / count)
      const at = coordinate(c, basis, r * 0.714, 0, 0.162)
      socketHead(g, at, front[0], motor ? 0.012 : 0.008, bright)
    }
    g.band(black, c, -0.151, -0.138, r * 0.947, r * 0.845, 0.002, n, front)
    g.band(motor ? warning : titanium, c, 0.127, 0.138, r + 0.004, r - 0.002, 0.001, n, front)
    g.band(black, c, 0.172, 0.185, 0.083, 0.074, 0.003, n, front)
  }
}

function wireWheel(s: Shop, c: V) {
  const { g, fine } = s,
    n = fine ? 31 : 13
  // Alternating lacing connects opposed hub flanges to one dished rim.
  for (let k = 0; k < n; k++) {
    const a = (k * tau) / n
    for (const d of sides) {
      const p = coordinate(c, polar(a), 0.118, 0, d * 0.107)
      const q = coordinate(c, polar(a + 0.411 * d), 0.548, 0, d * 0.021)
      g.pipe(k % 3 ? tin : bright, p, q, fine ? 0.005 : 0.008, fine ? 7 : 5)
      if (fine) {
        const b = along(q, p)
        g.turn(
          titanium,
          q,
          [
            [0, 0.008],
            [0.032, 0.011],
            [0.041, 0.008],
            [0.047, 0.004],
          ],
          8,
          b,
        )
      }
    }
  }
  rotor(s, c, 0.122, 0.341, bright)
  for (let j = 0; j < 7; j++) {
    const axis = polar((tau * j) / 7)
    g.loft(
      blue,
      [
        [0.096, 0.026, 0.013, 0.003, 0, 0.115],
        [0.167, 0.022, 0.018, 0.005, 0.018, 0.117],
        [0.267, 0.031, 0.011, 0.004, 0.055, 0.119],
      ],
      c,
      axis,
    )
  }
  // The missing paint mark is intentional. The rim is indexed on the stem.
  const b = polar(0.912)
  g.turn(
    tin,
    coordinate(c, b, 0.494, 0, 0.024),
    [
      [0, 0],
      [0, 0.011],
      [0.072, 0.008],
    ],
    9,
    b,
  )
  if (fine) g.band(dry, coordinate(c, b, 0.504, 0, 0.024), -0.012, 0.019, 0.014, 0.008, 0.003, 12, b)
}

function motorWheel(s: Shop, c: V) {
  const { g, fine, m } = s
  rotor(s, c, 0.089, 0.406, tin)
  for (let i = 0; i < 8; i++) {
    const b = polar((tau * i) / 8)
    // Cast turbine cheeks feed the cooling ports behind the motor.
    forge(
      g,
      i === 6 ? gunmetal : m.frame,
      c,
      b,
      [
        [0.286, 0.087, 0.088, 0.014, 0.014, 4],
        [0.333, 0.079, 0.08, 0.034, 0.006, 4],
        [0.428, 0.061, 0.068, 0.093, -0.009, 5],
        [0.532, 0.078, 0.063, 0.117, 0.007, 4],
        [0.559, 0.095, 0.076, 0.123, 0.01, 4],
      ],
      fine ? 14 : 7,
    )
    if (fine) {
      const p = coordinate(c, b, 0.42, 0.101, 0.047),
        q = coordinate(c, b, 0.531, 0.139, 0.061)
      g.beam(m.trim, p, q, 0.017, 0.022, 0.004)
      const u = coordinate(c, b, 0.268, 0, 0.151)
      g.turn(
        dry,
        u,
        [
          [-0.021, 0.036],
          [0.005, 0.034],
          [0.009, 0.024],
          [0.009, 0],
        ],
        12,
        front,
      )
      g.turn(
        tin,
        u,
        [
          [0.007, 0.016],
          [0.012, 0.016],
          [0.013, 0],
        ],
        8,
        front,
      )
    }
  }
  const n = fine ? 27 : 12
  for (let j = 0; j < n; j++) {
    const b = polar((tau * j) / n)
    const p = coordinate(c, b, 0.113, 0, 0.158),
      q = coordinate(c, b, 0.191, 0.022, 0.154)
    g.beam(m.frame, p, q, 0.018, 0.028, fine ? 0.004 : 0)
  }
}

function paddleWheel(s: Shop, c: V) {
  const { g, m, fine } = s
  rotor(s, c, 0.093, 0.296, copper)
  for (let j = 0; j < 11; j++) {
    const angle = (tau * j) / 11
    const axis = polar(angle)
    // Boxed lower links take the landing load. Upper links are replaceable
    // wedges, clamped to the scraper ring at each end.
    g.loft(
      j === 3 ? warning : m.frame,
      [
        [0.163, 0.036, 0.068, 0.012, 0.014, -0.006],
        [0.294, 0.028, 0.044, 0.007, 0.037, -0.031],
        [0.446, 0.024, 0.043, 0.007, 0.101, -0.024],
        [0.552, 0.045, 0.076, 0.012, 0.128, -0.008],
      ],
      c,
      axis,
    )
    const p = coordinate(c, polar(angle + 0.11), 0.269, 0, 0.072)
    const q = coordinate(c, polar(angle - 0.176), 0.552, 0, 0.021)
    g.beam(tin, p, q, 0.023, 0.048, fine ? 0.006 : 0)
    if (fine) {
      const z = coordinate(c, polar(angle + 0.056), 0.254, 0, 0.11)
      socketHead(g, z, front[0], 0.009, warning)
      g.pipe(black, add(z, [0, 0, -0.032]), z, 0.022, 10)
    }
  }
  g.band(blue, c, 0.057, 0.105, 0.559, 0.457, 0.009, fine ? 48 : 16, front)
  if (fine) {
    for (let j = 0; j < 22; j++) {
      const p = coordinate(c, polar((tau * j) / 22), 0.494, 0, 0.105)
      socketHead(g, p, front[0], 0.011, tin)
    }
  }
}

export function wheel(s: Shop, c = spindle) {
  const { g, theme, fine, m } = s
  const ice = theme === 'ice',
    desert = theme === 'badlands'
  const r = ice ? 0.775 : desert ? 0.753 : 0.741,
    w = ice ? 0.163 : desert ? 0.192 : 0.114
  const n = fine ? 68 : 20
  g.turn(
    tread,
    c,
    [
      [-w + 0.031, 0.606],
      [-w, 0.651],
      [-w, 0.676],
      [-w * 0.877, r - 0.028],
      [-w * 0.68, r - 0.006],
      [-w * 0.29, r],
      [w * 0.52, r],
      [w * 0.82, r - 0.016],
      [w * 0.971, r - 0.052],
      [w, 0.654],
      [w * 0.974, 0.626],
      [w - 0.032, 0.603],
    ],
    n,
    front,
  )
  g.turn(
    ice ? m.inlay : gunmetal,
    c,
    [
      [w - 0.025, 0.598],
      [w - 0.017, 0.627],
      [w - 0.006, 0.616],
      [w - 0.007, 0.546],
      [w - 0.014, 0.535],
      [-w + 0.019, 0.536],
      [-w + 0.002, 0.571],
      [-w + 0.001, 0.598],
      [-w + 0.018, 0.619],
      [-w + 0.038, 0.603],
    ],
    n,
    front,
  )
  g.band(desert ? warning : tin, c, w - 0.017, w + 0.004, 0.598, 0.574, 0.004, n, front)
  if (fine) {
    g.band(belt, c, w - 0.009, w + 0.003, 0.648, 0.633, 0.002, n, front)
    g.band(chalk, c, w - 0.006, w + 0.002, 0.669, 0.662, 0.001, n, front)
    for (let j = 0; j < 43; j++) {
      const b = polar((j * tau) / 43)
      const p = coordinate(c, b, 0.643, 0, w + 0.001)
      if (j % 9 < 4) g.box(j % 9 === 1 ? warning : gunmetal, p, [0.017, 0.028, 0.008], 0.002, b)
    }
    for (let k = 0; k < 12; k++) {
      const b = polar((k * tau) / 12 + 0.292)
      const p = coordinate(c, b, 0.565, 0, w - 0.006)
      g.turn(
        k === 6 ? dry : titanium,
        p,
        [
          [-0.002, 0.011],
          [0.004, 0.01],
          [0.004, 0],
        ],
        8,
        front,
      )
    }
  }
  pattern(s, c, r, w, ice, desert)
  hub(s, c)
  if (ice) motorWheel(s, c)
  else if (desert) paddleWheel(s, c)
  else wireWheel(s, c)
}
