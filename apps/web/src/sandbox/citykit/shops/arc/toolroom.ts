import { formedTube, metal } from '../../../port/metalwork'
import { Z, add, type V } from '../../../vessel/geometry'
import { bezier, shade, socketHead, strand, tau } from '../../foundry/form.ts'
import { scuff } from '../../foundry/wear.ts'
import { black, bright, up, front, sides, type Shop } from '../joinery.ts'
import { copper, tin, dry, presswork, cornerBolts, side, pull, rivet, numerals } from '../bench.ts'
import { gunmetal, blue, warning } from './wheel.ts'

const ochre = metal.grit(0x9e8248)
const red = metal.enamel(0x67372b)
const cord = metal.cord(0x28211b)

function shelving(s: Shop) {
  const { g, m, fine, theme } = s
  // The upper drawer at the right was pulled for the bearing job on the
  // floor. The empty saddle on the back suggests where the tool came from.
  for (let j = 0; j < 3; j++) {
    const x = -2.614 + j * 1.374
    const paint = j === 2 ? red : theme === 'ice' ? m.inlay : blue
    presswork(s, black, [x, 0.193, -1.893], up, 1.203, 0.773, 0.194, 0.068, 0.011)
    presswork(s, gunmetal, [x, 0.648, -1.909], front, 1.346, 0.863, 0.899, 0.046, 0.009)
    const count = j === 0 ? 2 : j === 1 ? 5 : 4,
      pitch = 0.782 / count
    for (let k = 0; k < count; k++) {
      const y = 0.646 + (k - (count - 1) * 0.5) * pitch
      const out = j === 2 && k === 3 ? 0.322 : 0
      if (out > 0) {
        g.box(black, [x, y - 0.077, -1.303], [1.241, 0.049, 0.381], 0.006)
        for (const a of sides) g.box(tin, [x + 0.593 * a, y, -1.309], [0.043, 0.158, 0.386], 0.009)
        if (fine)
          for (let q = 0; q < 10; q++) {
            const u = x + 0.113 * (q - 4.5)
            g.band(
              q % 3 === 1 ? tin : dry,
              [u, y - 0.051, -1.304],
              -0.003,
              0.071,
              0.037,
              0.022,
              0.003,
              10,
              up,
            )
          }
      }
      const p: V = [x, y, -1.441 + out]
      presswork(
        s,
        shade(paint, 0.942 + 0.039 * Math.sin(j * 3 + k * 2.53)),
        p,
        front,
        1.243,
        pitch - 0.014,
        0.062,
        0.023,
        0.005,
        gunmetal,
        2,
      )
      const h = add(p, [0, 0.158 * pitch, 0.027])
      g.box(black, h, [0.881, 0.042, 0.031], 0.006)
      if (fine) {
        g.box(tin, add(h, [0, 0.009, 0.019]), [0.871, 0.036, 0.017], 0.005)
        const label = add(p, [-0.469, -0.034, 0.029])
        g.box(ochre, label, [0.162, 0.046, 0.011], 0.004)
        numerals(s, String(10 + j * count + k), add(label, [0, 0, 0.0055]), 0.024, black)
        for (const a of sides) rivet(s, add(p, [0.589 * a, 0.013, 0.031]), front, 0.007)
      }
    }
    if (fine)
      for (const a of sides) {
        g.box(tin, [x + 0.642 * a, 0.645, -1.452], [0.026, 0.73, 0.019], 0.004)
      }
  }
  presswork(s, tin, [-1.243, 1.084, -1.889], up, 4.361, 1.008, 0.093, 0.051, 0.014, gunmetal)
  g.box(black, [-1.243, 1.134, -1.884], [4.138, 0.015, 0.783], 0.004)
  presswork(s, gunmetal, [-1.221, 2.159, -2.327], front, 4.208, 1.734, 0.164, 0.083, 0.021, black)
  presswork(s, black, [-1.221, 2.144, -2.242], front, 4.017, 1.551, 0.073, 0.046, 0.01)
  for (let j = 0; j < (fine ? 19 : 7); j++) {
    const y = 1.448 + j * (fine ? 0.076 : 0.221)
    g.box(j % 5 ? blue : gunmetal, [-1.221, y, -2.202], [3.923, 0.041, 0.029], 0.005)
  }
  if (fine) {
    cornerBolts(s, [-1.221, 2.159, -2.245], front, 4.053, 1.557, 0.014)
    for (let j = 0; j < 7; j++) {
      const x = -2.894 + j * 0.563
      scuff(g, [x, 1.114, -1.385], [x + 0.238, 1.097, -1.385], Z, 0.008, j)
      g.box(j === 2 ? warning : tin, [x, 2.826, -2.177], [0.38, 0.041, 0.039], 0.009)
    }
  }
}

function spanners(s: Shop) {
  const { g, fine } = s
  const n = fine ? 6 : 3
  for (let j = 0; j < n; j++) {
    const x = -1.941 + j * (fine ? 0.178 : 0.31),
      z = -2.087
    const length = 0.578 - 0.047 * j
    const y = 2.561 - length
    const r = 0.056 - 0.003 * j
    const c: V = [x, 2.546, z]
    if (fine && j === 3) {
      g.pipe(tin, [x, 2.546, -2.228], [x, 2.546, z + 0.014], 0.016, 10)
      g.beam(ochre, [x, 2.445, -2.21], [x, 2.017, -2.21], 0.036, 0.035)
      continue
    }
    g.pipe(
      tin,
      [x, 2.546 + r * 0.351, -2.228],
      [x, 2.546 + r * 0.351, z + 0.023],
      r * 0.285,
      fine ? 10 : 7,
    )
    g.band(bright, c, -0.012, 0.012, r, r * 0.614, 0.003, fine ? 16 : 8, front)
    g.loft(
      tin,
      [
        [y, 0.047, 0.013, 0.007],
        [y + 0.12, 0.021, 0.011, 0.005],
        [2.518, 0.024, 0.011, 0.004],
      ],
      [x, 0, z],
      up,
    )
    g.turn(
      bright,
      [x, y, z],
      [
        [-0.014, r * 0.742],
        [-0.014, r * 1.281],
        [0.014, r * 1.281],
        [0.014, r * 0.742],
      ],
      fine ? 16 : 8,
      front,
      -0.84,
      3.76,
    )
    if (fine) {
      g.box(blue, [x, (y + 2.56) * 0.5, z + 0.009], [0.016, length * 0.482, 0.009], 0.003)
      for (const a of sides)
        g.box(gunmetal, [x + 0.016 * a, y + 0.066, z + 0.012], [0.009, 0.032, 0.006], 0.001)
    }
  }
}

function vise(s: Shop) {
  const { g, m, fine } = s
  const p: V = [0.343, 1.14, -1.613],
    n = fine ? 22 : 9
  g.turn(
    black,
    p,
    [
      [0, 0.144],
      [0.023, 0.149],
      [0.038, 0.149],
      [0.043, 0.103],
      [0.067, 0.099],
    ],
    n,
    up,
  )
  presswork(s, red, add(p, [0, 0.114, 0]), side, 0.126, 0.178, 0.406, 0.032, 0.007, gunmetal)
  for (const a of sides) {
    const q = add(p, [0.082 * a, 0.133, 0])
    g.loft(
      a > 0 ? red : gunmetal,
      [
        [0, 0.068, 0.072, 0.019],
        [0.084, 0.053, 0.069, 0.018],
        [0.158, 0.045, 0.103, 0.016],
      ],
      q,
      up,
    )
    g.box(tin, add(q, [-0.038 * a, 0.154, 0]), [0.019, 0.097, 0.216], 0.008)
    if (fine)
      for (let i = 0; i < 7; i++) {
        const t = add(q, [-0.045 * a, 0.16, (i - 3) * 0.027])
        g.box(dry, t, [0.009, 0.063, 0.008], 0.002)
      }
  }
  // Ground spindle and cross slide hold an unfinished hub sleeve.
  g.turn(
    bright,
    add(p, [0, 0.113, 0]),
    [
      [-0.316, 0.014],
      [-0.281, 0.036],
      [-0.243, 0.036],
      [-0.227, 0.023],
      [0.246, 0.022],
      [0.253, 0],
    ],
    n,
    side,
  )
  g.band(m.inlay, add(p, [0, 0.283, 0]), -0.081, 0.086, 0.067, 0.034, 0.006, n, front)
  const q = add(p, [-0.265, 0.119, 0])
  g.pipe(tin, add(q, [0, -0.093, -0.104]), add(q, [0, 0.162, 0.185]), 0.009, fine ? 10 : 6)
  if (fine) {
    for (const [y, z] of [
      [-0.093, -0.104],
      [0.162, 0.185],
    ]) {
      const knob = add(q, [0, y, z])
      g.turn(
        black,
        knob,
        [
          [-0.021, 0],
          [-0.018, 0.011],
          [0, 0.019],
          [0.018, 0.012],
          [0.021, 0],
        ],
        10,
        up,
      )
    }
    for (let i = 0; i < 5; i++)
      g.band(
        gunmetal,
        add(p, [0, 0.111, 0]),
        -0.229 + 0.014 * i,
        -0.224 + 0.014 * i,
        0.026,
        0.019,
        0.001,
        10,
        side,
      )
    g.band(tin, add(p, [0, 0.283, 0]), 0.063, 0.077, 0.069, 0.052, 0.004, n, front)
  }
}

function reel(s: Shop) {
  const { g, m, fine, theme } = s
  const p: V = [-2.646, 2.091, -2.004]
  const n = fine ? 31 : 12
  g.pipe(black, add(p, [0, 0, -0.232]), add(p, [0, 0, 0.201]), 0.059, n)
  for (const a of sides) {
    const q = add(p, [0, 0, a * 0.122])
    g.turn(
      a === 1 ? gunmetal : dry,
      q,
      [
        [-0.019, 0.032],
        [-0.019, 0.329],
        [-0.014, 0.354],
        [0.017, 0.354],
        [0.021, 0.346],
        [0.027, 0.229],
        [0.012, 0.084],
        [0.012, 0.048],
      ],
      n,
      front,
    )
  }
  if (fine) {
    g.band(dry, p, -0.143, 0.127, 0.294, 0.049, 0.009, n, front)
    for (let i = 0; i < 7; i++) {
      const z = -0.099 + i * 0.033
      g.turn(
        i % 3 === 0 ? warning : cord,
        p,
        [
          [z - 0.014, 0.287],
          [z - 0.013, 0.302],
          [z, 0.31],
          [z + 0.011, 0.306],
          [z + 0.016, 0.291],
        ],
        n,
        front,
      )
    }
    for (let j = 0; j < 5; j++) {
      const t = (j * tau) / 5
      const q = add(p, [0.268 * Math.cos(t), 0.268 * Math.sin(t), 0.146])
      socketHead(g, q, Z, 0.013, bright)
    }
    g.band(theme === 'ice' ? m.trim : warning, p, 0.14, 0.173, 0.123, 0.055, 0.004, n, front)
  } else g.band(cord, p, -0.139, 0.125, 0.292, 0.11, 0, n, front)
  strand(
    g,
    cord,
    bezier(
      add(p, [-0.279, 0.047, 0]),
      [-3.14, 1.182, -1.924],
      [-2.722, 1.016, -1.648],
      [-2.312, 1.144, -1.664],
      fine ? 24 : 8,
    ),
    0.024,
    fine ? 10 : 6,
  )
  const air: V = [-2.299, 1.174, -1.669]
  g.turn(
    blue,
    air,
    [
      [-0.096, 0.026],
      [-0.042, 0.031],
      [-0.012, 0.044],
      [0.086, 0.046],
      [0.102, 0.023],
      [0.205, 0.023],
      [0.21, 0],
    ],
    fine ? 17 : 8,
    side,
  )
  g.beam(black, air, add(air, [-0.081, 0.01, -0.163]), 0.058, 0.042, 0.004)
  if (fine) {
    for (let j = 0; j < 4; j++)
      g.band(bright, air, 0.104 + 0.014 * j, 0.111 + 0.014 * j, 0.026, 0.019, 0.002, 10, side)
    pull(s, [-2.62, 2.093, -1.871], 0.211, 0.013, 0.086)
  }
}

export function spring(s: Shop, p: V, height: number) {
  const { g, fine, m } = s
  const n = fine ? 16 : 8
  g.turn(
    gunmetal,
    p,
    [
      [0, 0.084],
      [0.026, 0.088],
      [0.062, 0.051],
      [height * 0.574, 0.05],
      [height * 0.625, 0.034],
      [height - 0.043, 0.032],
      [height, 0.071],
      [height, 0],
    ],
    n,
    up,
  )
  for (const c of [0.103, height - 0.063])
    g.band(black, p, c - 0.025, c + 0.017, 0.112, 0.029, 0.007, n, up)
  if (fine) {
    const points = Array.from({ length: 124 }, (_, i): V => {
      const t = i / 123
      const a = t * tau * 7
      return add(p, [0.085 * Math.cos(a), 0.094 + (height - 0.132) * t, 0.085 * Math.sin(a)])
    })
    strand(g, m.accent, points, 0.013, 8)
    g.turn(
      bright,
      p,
      [
        [0.053, 0.039],
        [0.06, 0.061],
        [0.074, 0.061],
        [0.078, 0.046],
      ],
      n,
      up,
    )
  } else {
    for (let k = 0; k < 6; k++) {
      const h = 0.148 + ((height - 0.254) * k) / 5
      g.band(m.accent, p, h - 0.013, h + 0.014, 0.093, 0.027, 0.004, n, up)
    }
  }
}

function localStock(s: Shop) {
  const { g, fine, m, theme } = s
  if (theme === 'alpine') {
    for (let i = 0; i < 3; i++) spring(s, [-1.818 + i * 0.293, 1.14, -1.949], 0.594 - i * 0.051)
    const p: V = [-0.405, 2.27, -2.034]
    g.pipe(tin, add(p, [0, 0, -0.193]), add(p, [0, 0, 0.204]), 0.041, 12)
    g.band(blue, p, -0.133, 0.096, 0.343, 0.034, 0.026, fine ? 28 : 9, front)
    g.band(tin, p, 0.087, 0.133, 0.267, 0.047, 0.009, fine ? 24 : 9, front)
    if (fine)
      for (let k = 0; k < 9; k++) {
        const a = (k * tau) / 9
        socketHead(g, add(p, [0.224 * Math.cos(a), 0.224 * Math.sin(a), 0.133]), Z, 0.014)
      }
  } else if (theme === 'ice') {
    for (let i = 0; i < 2; i++) {
      const x = -0.564 + i * 0.773
      presswork(s, m.inlay, [x, 2.073, -2.081], front, 0.759, 1.161, 0.307, 0.056, 0.012, gunmetal)
      presswork(s, m.glass, [x, 2.227, -1.928], front, 0.646, 0.627, 0.048, 0.041, 0.009)
      g.box(m.glow, [x, 2.472, -1.902], [0.558, 0.018, 0.009])
      if (fine) {
        for (let j = 0; j < 8; j++)
          g.box(tin, [x, 1.614 + 0.027 * j, -1.929], [0.54, 0.014, 0.021], 0.003)
        cornerBolts(s, [x, 2.076, -1.9275], front, 0.677, 1.038, 0.008)
      }
    }
    formedTube(
      g,
      copper,
      [
        [-1.833, 1.123, -1.892],
        [-1.833, 1.654, -1.892],
        [-1.161, 1.654, -1.892],
        [-1.161, 1.121, -1.892],
      ],
      0.051,
      0.113,
      fine ? 12 : 6,
    )
  } else {
    for (let k = 0; k < 3; k++) {
      const x = -0.74 + 0.503 * k
      g.pipe(tin, [x, 2.621, -2.219], [x, 2.621, -1.86], 0.029, 10)
      g.pipe(gunmetal, [x, 2.662, -1.915], [x, 2.493, -1.915], 0.032, 9)
      spring(s, [x, 1.795, -1.915], 0.738)
    }
  }
}

export function toolroom(s: Shop) {
  shelving(s)
  spanners(s)
  vise(s)
  reel(s)
  localStock(s)
}
