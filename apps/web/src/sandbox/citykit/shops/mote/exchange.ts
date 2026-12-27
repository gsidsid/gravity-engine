import { metal, formedTube } from '../../../port/metalwork'
import { Y, add, type V } from '../../../vessel/geometry'
import { strand, bezier, shade, tau } from '../../foundry/form.ts'
import { scuff } from '../../foundry/wear.ts'
import { up, front, black, brass, sides, type Shop } from '../joinery.ts'
import { presswork, copper, tin, side, jade, dry, pull, numerals, cornerBolts } from '../bench.ts'
import { seedling } from './botany.ts'

const sink = metal.enamel(0x39423e)
const peat = metal.grit(0x634733)
const porous = metal.grit(0x73644e)
const sheet = metal.grit(0xb6a784)

function bench(s: Shop) {
  const { g, fine, m, theme } = s
  const x = 0.34,
    z = 0.803
  if (theme === 'alpine') {
    // Recovered ceramic wash-down sink on a weathered brick footing.
    g.loft(
      porous,
      [
        [0.071, 0.911, 0.246, 0.113],
        [0.265, 0.928, 0.232, 0.094],
        [0.661, 0.866, 0.228, 0.069],
        [0.768, 0.961, 0.251, 0.084],
      ],
      [x, 0, z],
      up,
    )
    presswork(s, sink, [x, 0.729, z], up, 2.073, 0.657, 0.344, 0.109, 0.018, copper)
    for (const a of sides) {
      const p: V = [x + 0.518 * a, 0.717, 1.116]
      presswork(s, black, p, front, 0.923, 0.243, 0.086, 0.053, 0.009, tin)
      presswork(s, jade, add(p, [0, 0, 0.039]), front, 0.881, 0.204, 0.052, 0.046, 0.007)
      if (fine) {
        pull(s, add(p, [0, 0.021, 0.061]), 0.331, 0.011, 0.046, front, brass)
        cornerBolts(s, add(p, [0, 0, 0.065]), front, 0.792, 0.137, 0.009)
      }
    }
    if (fine) {
      for (let k = 0; k < 4; k++)
        for (let j = 0; j < 6; j++) {
          const u = x + 0.266 * (j - 2.5) + 0.068 * (k % 2)
          const v = 0.181 + k * 0.103
          g.box(
            shade(peat, 0.863 + 0.145 * Math.sin(k * 4.923 + j * 2.12)),
            [u, v, 1.028],
            [0.258, 0.094, 0.033],
            0.006,
          )
        }
      formedTube(
        g,
        copper,
        [
          [0.633, 0.564, 0.981],
          [0.633, 0.564, 1.123],
          [0.633, 0.267, 1.123],
          [0.633, 0.267, 0.919],
        ],
        0.021,
        0.057,
        12,
      )
    }
  } else if (theme === 'ice') {
    g.loft(
      m.frame,
      [
        [0.094, 1.041, 0.291, 0.063],
        [0.266, 1.029, 0.304, 0.054],
        [0.565, 0.955, 0.251, 0.031],
        [0.856, 1.033, 0.317, 0.046],
      ],
      [x, 0, z],
      up,
    )
    presswork(s, m.panel, [x, 0.578, 1.083], front, 1.817, 0.562, 0.133, 0.117, 0.017, tin)
    presswork(s, m.frame, [x, 0.631, 1.141], front, 1.593, 0.331, 0.056, 0.073, 0.011)
    presswork(s, m.glass, [x, 0.631, 1.167], front, 1.47, 0.237, 0.036, 0.046, 0.007, tin)
    if (fine) {
      for (let k = 0; k < 3; k++) {
        const u = x - 0.421 + k * 0.427
        numerals(s, ['228', '014', '067'][k], [u, 0.655, 1.185], 0.087, m.signal)
        g.box(k === 0 ? m.glow : tin, [u, 0.563, 1.185], [0.249, 0.017, 0.008], 0.002)
      }
      for (const a of sides) {
        g.box(m.inlay, [x + a * 0.947, 0.404, 1.072], [0.171, 0.493, 0.166], 0.019)
        for (let j = 0; j < 4; j++)
          g.box(m.trim, [x + a * 0.947, 0.269 + 0.093 * j, 1.149], [0.122, 0.031, 0.034], 0.009)
      }
    }
  } else {
    for (const a of sides) {
      const p: V = [x + 0.743 * a, 0, z]
      g.loft(
        peat,
        [
          [0.084, 0.224, 0.268, 0.057],
          [0.283, 0.196, 0.244, 0.061],
          [0.51, 0.152, 0.204, 0.063],
          [0.791, 0.198, 0.252, 0.044],
        ],
        p,
        up,
      )
      g.box(black, add(p, [0, 0.249, 0]), [0.413, 0.103, 0.519], 0.013)
    }
    g.box(m.frame, [x, 0.788, z], [2.084, 0.203, 0.602], 0.021)
    g.box(m.inlay, [x, 0.365, z], [1.367, 0.068, 0.384], 0.009)
    for (let i = 0; i < 4; i++) {
      const c: V = [x - 0.349 + i * 0.224, 0.395, 0.854]
      g.turn(
        i === 3 ? peat : porous,
        c,
        [
          [0, 0.078],
          [0.064, 0.107],
          [0.174, 0.101],
          [0.219, 0.058],
          [0.244, 0.062],
          [0.258, 0.057],
          [0.258, 0],
        ],
        fine ? 17 : 8,
        up,
      )
      if (fine) {
        g.band(copper, c, 0.095, 0.118, 0.108, 0.091, 0.004, 18, up)
        g.band(dry, c, 0.232, 0.271, 0.063, 0, 0.004, 14, up)
      }
    }
  }
  presswork(s, tin, [x, 0.864, 0.818], up, 2.154, 0.676, 0.068, 0.089, 0.008, black)
  const work =
    theme === 'alpine' ? metal.ceramic(0x8f8974) : theme === 'ice' ? metal.ceramic(0xa5aca8) : porous
  presswork(s, work, [x, 0.904, 0.832], up, 2.189, 0.699, 0.06, 0.097, 0)
  if (!fine) return
  for (let i = 0; i < 24; i++) {
    const u = x - 0.448 + i * 0.042
    g.box(i % 6 ? dry : copper, [u, 0.933, 1.128], [0.002, 0.004, i % 6 ? 0.023 : 0.048], 0.0006)
  }
  scuff(g, [0.771, 0.934, 1.152], [1.196, 0.934, 1.159], Y, 0.008, 3)
}

function microscope(s: Shop) {
  const { g, fine, m } = s
  const p: V = [0.552, 0.934, 0.763],
    n = fine ? 18 : 8
  const local = (x: number, y: number, z: number) => add(p, [x, y, z])
  presswork(s, dry, local(0, 0.021, 0), up, 0.326, 0.389, 0.045, 0.049, 0.009)
  presswork(s, sink, local(0, 0.06, 0.021), up, 0.294, 0.317, 0.053, 0.061, 0.009, tin)
  g.turn(
    black,
    local(0, 0.082, 0.071),
    [
      [0, 0.085],
      [0.015, 0.09],
      [0.024, 0.083],
      [0.027, 0.061],
      [0.027, 0],
    ],
    n,
    up,
  )
  g.band(m.glass, local(0, 0.108, 0.071), -0.003, 0.003, 0.064, 0, 0.001, n, up)
  g.loft(
    tin,
    [
      [0.029, 0.069, 0.046, 0.017, 0, 0],
      [0.119, 0.067, 0.051, 0.014, 0, 0.017],
      [0.318, 0.043, 0.046, 0.012, 0, 0.054],
      [0.421, 0.047, 0.061, 0.014, 0, 0.026],
      [0.479, 0.059, 0.069, 0.011, 0, -0.082],
    ],
    local(0, 0, -0.113),
    up,
  )
  const c = local(0, 0.41, 0.071)
  g.turn(
    sink,
    c,
    [
      [-0.109, 0.05],
      [-0.086, 0.072],
      [-0.063, 0.07],
      [-0.051, 0.061],
      [0.036, 0.059],
      [0.06, 0.049],
      [0.061, 0],
    ],
    n,
    up,
  )
  g.beam(sink, local(0, 0.419, -0.122), c, 0.083, 0.113, 0.021)
  g.band(tin, c, -0.121, -0.088, 0.061, 0.026, 0.005, n, up)
  for (let i = 0; i < 3; i++) {
    const a = (tau * i) / 3 + 0.197
    const q = add(c, [0.037 * Math.cos(a), -0.114, 0.037 * Math.sin(a)])
    g.turn(
      black,
      q,
      [
        [-0.053, 0],
        [-0.053, 0.013],
        [-0.047, 0.017],
        [-0.011, 0.014],
        [0.011, 0.019],
      ],
      12,
      up,
    )
    if (fine) g.band(brass, q, -0.033, -0.023, 0.017, 0.011, 0.002, 11, up)
  }
  for (const a of sides) {
    const q = add(c, [a * 0.034, 0.106, -0.043])
    g.pipe(dry, c, q, 0.023, n)
    g.pipe(black, q, add(q, [0, 0.021, -0.014]), 0.031, n, 0.027)
    g.turn(
      m.frame,
      local(0.072 * a, 0.274, -0.158),
      [
        [-0.058, 0.029],
        [0.042, 0.049],
        [0.052, 0.038],
        [0.052, 0],
      ],
      n,
      side,
    )
  }
  if (fine) {
    for (let i = 0; i < 6; i++) {
      const q = local(-0.044 + i * 0.017, 0.112, 0.061)
      g.beam(i === 2 ? m.signal : tin, q, add(q, [0.003, 0, 0.027]), 0.004, 0.006)
    }
    for (let i = 0; i < 6; i++)
      g.band(
        gunmetal,
        local(0.068, 0.274, -0.158),
        0.017 + 0.005 * i,
        0.019 + 0.005 * i,
        0.046,
        0.03,
        0,
        14,
        side,
      )
    strand(
      g,
      dry,
      bezier(
        local(0.017, 0.293, -0.16),
        local(0.173, 0.376, -0.231),
        local(0.287, 0.168, -0.221),
        local(0.123, 0.027, -0.127),
        16,
      ),
      0.008,
      7,
    )
  }
}
const gunmetal = metal.satin(0x453f37)

function tray(s: Shop) {
  const { g, fine } = s
  const c: V = [-0.22, 0.934, 0.829]
  presswork(s, sink, add(c, [0, 0.023, 0]), up, 0.898, 0.521, 0.051, 0.056, 0.008, copper)
  presswork(s, black, add(c, [0, 0.049, 0]), up, 0.827, 0.47, 0.023, 0.039, 0.006)
  for (let i = 0; i < 2; i++) {
    const p = add(c, [i === 0 ? -0.192 : 0.182, 0.059, i === 0 ? 0.017 : -0.039])
    g.band(tin, p, 0, 0.016, 0.111, 0.078, 0.003, fine ? 18 : 8, up)
    seedling(s, p, i === 0 ? 0.916 : 1.143, i === 0 ? 1.117 : 2.467)
  }
  if (!fine) return
  for (let j = 0; j < 4; j++) {
    const p = add(c, [0.078 * j - 0.039, 0.027, 0.261])
    g.box(j === 2 ? sheet : gunmetal, p, [0.056, 0.046, 0.011], 0.003)
  }
}

function sampleReader(s: Shop) {
  const { g, fine, m } = s
  const p = (x: number, h: number, z: number): V => [1.136 + x, 0.934 + h, 0.788 + z]
  presswork(s, dry, p(0, 0.031, 0), up, 0.359, 0.405, 0.068, 0.037, 0.007, tin)
  g.loft(
    m.frame,
    [
      [0.041, 0.161, 0.182, 0.034, 0, 0],
      [0.139, 0.149, 0.173, 0.028, 0, 0.006],
      [0.238, 0.141, 0.064, 0.014, 0, 0.119],
    ],
    p(0, 0, 0),
    up,
  )
  const f = p(0, 0.127, 0.17)
  presswork(s, tin, f, front, 0.318, 0.119, 0.067, 0.012, 0.005)
  g.box(black, add(f, [0, 0, 0.033]), [0.216, 0.028, 0.018], 0.004)
  g.box(sheet, add(f, [0, -0.008, 0.053]), [0.123, 0.004, 0.059], 0.001)
  g.box(m.signal, add(f, [0.139, 0, 0.034]), [0.012, 0.064, 0.011], 0.003)
  const lens = p(0, 0.233, -0.111)
  presswork(s, black, lens, up, 0.253, 0.101, 0.034, 0.017, 0.005)
  presswork(s, m.glass, add(lens, [0, 0.017, 0]), up, 0.207, 0.073, 0.017, 0.013, 0.004)
  if (!fine) return
  numerals(s, '004', add(lens, [0, 0.0255, 0]), 0.038, m.signal, up)
  for (let i = 0; i < 8; i++)
    g.box(
      i === 0 ? m.glow : gunmetal,
      p(-0.094 + 0.028 * i, 0.194, 0.047),
      [0.018, 0.023, 0.029],
      0.003,
    )
  for (let j = 0; j < 5; j++) {
    const x = -0.044 + j * 0.019
    g.box(dry, add(f, [x, -0.005, 0.065]), [0.006, 0.003, 0.021])
  }
  for (const a of sides) g.box(m.inlay, p(0.149 * a, 0.131, -0.032), [0.029, 0.074, 0.199], 0.007)
}

export function exchange(s: Shop) {
  bench(s)
  microscope(s)
  tray(s)
  sampleReader(s)
}
