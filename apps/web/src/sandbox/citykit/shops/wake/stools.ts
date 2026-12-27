import { metal, formedTube } from '../../../port/metalwork'
import { Y, add, type V } from '../../../vessel/geometry'
import { bezier, forge, shade, socketHead, strand, tau } from '../../foundry/form.ts'
import { bright, front, brass, black, up, sides, type Shop } from '../joinery.ts'
import { dry, tin, copper, jade, presswork } from '../bench.ts'

const saddle = metal.elastic(0x793f31)
const leather = metal.elastic(0x382e28)
const tan = metal.grit(0xa28257)

function swivel(s: Shop, c: V, index: number) {
  const { g, fine } = s,
    n = fine ? 32 : 10
  const p = (x: number, y: number, z: number) => add(c, [x, y, z])
  // Turned pedestal, swivel gland and telescopic chrome ram.
  g.turn(
    black,
    c,
    [
      [0, 0.168],
      [0.013, 0.176],
      [0.033, 0.159],
      [0.051, 0.094],
      [0.096, 0.068],
      [0.412, 0.063],
      [0.439, 0.063],
      [0.452, 0.047],
    ],
    n,
    up,
  )
  g.turn(
    bright,
    c,
    [
      [0.433, 0.049],
      [0.574, 0.049],
      [0.594, 0.095],
      [0.601, 0.133],
      [0.636, 0.141],
      [0.646, 0.117],
      [0.646, 0],
    ],
    n,
    up,
  )
  g.turn(
    brass,
    c,
    [
      [0.423, 0.062],
      [0.428, 0.068],
      [0.442, 0.068],
      [0.45, 0.05],
    ],
    n,
    up,
  )
  if (fine) {
    g.turn(
      tin,
      c,
      [
        [0.015, 0.17],
        [0.019, 0.175],
        [0.024, 0.17],
        [0.025, 0.159],
      ],
      n,
      up,
    )
    for (let k = 0; k < 6; k++) {
      const t = (tau * k) / 6
      socketHead(g, p(0.121 * Math.cos(t), 0.042, 0.121 * Math.sin(t)), Y, 0.008)
    }
    g.turn(
      dry,
      c,
      [
        [0.447, 0.049],
        [0.451, 0.055],
        [0.46, 0.054],
        [0.461, 0.048],
      ],
      n,
      up,
    )
    for (let j = 0; j < 4; j++)
      g.band(black, c, 0.472 + j * 0.018, 0.477 + j * 0.018, 0.0494, 0.048, 0.0005, n, up)
  }
  // A spun footrest returns on four cast spokes.
  for (let k = 0; k < 4; k++) {
    const t = (tau * (k + 0.123)) / 4
    g.beam(
      tin,
      p(0.039 * Math.sin(t), 0.242, 0.039 * Math.cos(t)),
      p(0.273 * Math.sin(t), 0.222, 0.273 * Math.cos(t)),
      0.018,
      0.024,
      fine ? 0.004 : 0,
    )
  }
  if (fine)
    g.turn(
      copper,
      c,
      [
        [0.208, 0.269],
        [0.211, 0.275],
        [0.218, 0.279],
        [0.228, 0.279],
        [0.234, 0.273],
        [0.234, 0.263],
        [0.229, 0.259],
        [0.216, 0.259],
        [0.208, 0.264],
        [0.208, 0.269],
      ],
      n,
      up,
    )
  else g.band(copper, c, 0.21, 0.231, 0.278, 0.258, 0, n, up)
  // A crowned pad with a piping welt and an upholstered curved lumbar return.
  g.turn(
    copper,
    c,
    [
      [0.621, 0.117],
      [0.634, 0.184],
      [0.651, 0.203],
      [0.668, 0.203],
      [0.67, 0.18],
    ],
    n,
    up,
  )
  g.turn(
    saddle,
    c,
    [
      [0.656, 0.182],
      [0.672, 0.208],
      [0.703, 0.212],
      [0.724, 0.204],
      [0.733, 0.183],
      [0.738, 0.115],
      [0.741, 0],
    ],
    n,
    up,
  )
  if (fine)
    for (const h of [0.675, 0.715]) {
      const r = h < 0.7 ? 0.21 : 0.208
      g.turn(
        tan,
        c,
        [
          [h - 0.003, r - 0.003],
          [h - 0.001, r + 0.001],
          [h + 0.002, r + 0.001],
          [h + 0.004, r - 0.003],
        ],
        n,
        up,
      )
    }
  const phase = 1.5 * Math.PI + 0.154 * (index - 1)
  for (const a of sides) {
    const t = phase + 0.743 * a
    const point = (y: number, r: number) => p(Math.cos(t) * r, y, -Math.sin(t) * r)
    const path = [point(0.638, 0.146), point(0.649, 0.218), point(0.893, 0.237)]
    if (fine) formedTube(g, tin, path, 0.013, 0.026, 10)
    else for (let j = 0; j < 2; j++) g.beam(tin, path[j], path[j + 1], 0.026)
  }
  g.turn(
    jade,
    c,
    [
      [0.84, 0.219],
      [0.839, 0.24],
      [0.85, 0.252],
      [0.97, 0.255],
      [0.986, 0.241],
      [0.982, 0.224],
    ],
    fine ? 20 : 7,
    up,
    phase - 1.025,
    phase + 1.025,
  )
  g.turn(
    leather,
    c,
    [
      [0.847, 0.217],
      [0.86, 0.235],
      [0.97, 0.237],
      [0.982, 0.224],
      [0.976, 0.209],
      [0.856, 0.204],
    ],
    fine ? 20 : 7,
    up,
    phase - 0.984,
    phase + 0.984,
  )
  if (fine) {
    for (const a of sides) {
      const t = phase + 0.743 * a
      socketHead(
        g,
        p(0.254 * Math.cos(t), 0.884, -0.254 * Math.sin(t)),
        [Math.cos(t), 0, -Math.sin(t)],
        0.008,
      )
    }
    g.turn(
      tan,
      c,
      [
        [0.97, 0.205],
        [0.982, 0.217],
        [0.979, 0.228],
        [0.968, 0.217],
      ],
      20,
      up,
      phase - 0.981,
      phase + 0.981,
    )
  }
}

function sled(s: Shop, c: V) {
  const { g, m, fine } = s
  const p = (x: number, y: number, z: number) => add(c, [x, y, z])
  // Tubular hot-water loop returns through two floor ferrules. The cast
  // cheeks carry the back shell independently of the padded seat.
  for (const a of sides) {
    const path = [
      p(0.163 * a, -0.004, -0.06),
      p(0.163 * a, 0.036, -0.06),
      p(0.163 * a, 0.036, 0.186),
      p(0.163 * a, 0.622, 0.119),
      p(0.163 * a, 0.64, -0.164),
      p(0.163 * a, 0.228, -0.204),
      p(0.163 * a, 0.228, 0.102),
    ]
    if (fine) {
      formedTube(g, m.trim, path, 0.019, 0.03, 12)
      g.band(dry, p(0.163 * a, -0.001, -0.06), 0, 0.019, 0.032, 0.018, 0.002, 14, up)
      for (let j = 0; j < 3; j++) {
        const y = 0.171 + j * 0.115
        const pt = p(0.163 * a, y, 0.186 - (y - 0.036) * 0.1143)
        g.band(jade, pt, -0.026, 0.028, 0.024, 0.016, 0.003, 12, up)
      }
    } else formedTube(g, m.trim, path, 0.017, 0.027, 6)
    g.loft(
      m.panel,
      [
        [0.582, 0.047, 0.164, 0.026, 0, 0],
        [0.643, 0.054, 0.24, 0.033, 0, -0.008],
        [0.794, 0.041, 0.056, 0.018, 0, -0.196],
        [1.012, 0.034, 0.042, 0.021, 0, -0.246],
      ],
      p(0.19 * a, 0, 0),
      up,
    )
  }
  presswork(s, m.seam, p(0, 0.615, 0), up, 0.461, 0.396, 0.059, 0.082, 0.009, m.trim)
  presswork(s, m.inlay, p(0, 0.674, -0.005), up, 0.418, 0.384, 0.085, 0.076, 0.02)
  forge(
    g,
    m.frame,
    p(0, 0, 0),
    up,
    [
      [0.683, 0.192, 0.031, 0, -0.154, 4],
      [0.865, 0.224, 0.052, 0, -0.206, 4],
      [1.047, 0.203, 0.043, 0, -0.242, 4],
      [1.06, 0.154, 0.031, 0, -0.243, 4],
    ],
    fine ? 24 : 10,
  )
  g.beam(m.trim, p(-0.174, 0.234, -0.207), p(0.174, 0.234, -0.207), 0.034, 0.044, 0.003)
  if (!fine) return
  for (let i = 0; i < 5; i++) {
    const x = 0.073 * (i - 2)
    forge(
      g,
      shade(m.inlay, 0.77 + 0.05 * i),
      p(x, 0, 0),
      up,
      [
        [0.738, 0.026, 0.015, 0, -0.138, 4],
        [0.77, 0.036, 0.029, 0, -0.148, 4],
        [0.964, 0.036, 0.033, 0, -0.194, 4],
        [1.018, 0.029, 0.017, 0, -0.2, 4],
      ],
      14,
    )
  }
  for (const a of sides) socketHead(g, p(0.23 * a, 0.866, 0.21), [a, 0, 0], 0.016)
}

function sling(s: Shop, c: V, turn: number) {
  const { g, m, fine } = s
  const p = (x: number, y: number, z: number) => add(c, [x, y, z])
  const radius = 0.231
  // Three splayed, replaceable struts with a brazed stretcher triangle.
  for (let i = 0; i < 3; i++) {
    const t = (tau * i) / 3 + turn
    const leg = (a: number, h: number, r: number) => p(r * Math.cos(a), h, r * Math.sin(a))
    const foot = leg(t, -0.002, 0.247)
    g.pipe(m.frame, foot, leg(t, 0.632, 0.151), 0.022, fine ? 12 : 6, 0.015)
    g.band(dry, foot, 0, 0.046, 0.033, 0, 0.004, fine ? 12 : 6, up)
    g.pipe(brass, leg(t, 0.231, 0.213), leg(t + tau / 3, 0.231, 0.213), 0.011, fine ? 10 : 6)
    if (fine) {
      const bracket = leg(t, 0.607, 0.155)
      g.turn(
        copper,
        bracket,
        [
          [-0.031, 0.014],
          [-0.029, 0.026],
          [0.014, 0.028],
          [0.027, 0.022],
        ],
        12,
        up,
      )
      riveted(bracket)
    }
  }
  g.turn(
    m.frame,
    c,
    [
      [0.583, 0.133],
      [0.593, 0.198],
      [0.621, 0.224],
      [0.678, radius],
      [0.685, 0.219],
      [0.629, 0.209],
      [0.594, 0.158],
    ],
    fine ? 26 : 10,
    up,
  )
  // Wrapped seat slings sag toward the centre under pre-tension.
  const n = fine ? 18 : 7
  for (let i = 0; i < n; i++) {
    const x = 0.393 * ((i + 0.5) / n - 0.5)
    const z = Math.sqrt(radius * radius - x * x)
    const y = 0.68 - 0.051 * (1 - (x / radius) ** 2)
    if (fine) {
      const yarn = i % 4 === 0 ? copper : tan
      const u = 0.0072
      for (const dx of [-u, 0, u])
        strand(
          g,
          yarn,
          bezier(
            p(x + dx, 0.671, -z),
            p(x + dx, y, -z * 0.51),
            p(x + dx, y, z * 0.51),
            p(x + dx, 0.671, z),
            10,
          ),
          0.00346,
          7,
        )
    } else {
      g.loft(
        tan,
        [
          [-z, 0.025, 0.008, 0.003, 0, 0.669],
          [0, 0.025, 0.008, 0.003, 0, y],
          [z, 0.025, 0.008, 0.003, 0, 0.669],
        ],
        p(x, 0, 0),
        front,
      )
    }
  }
  function riveted(at: V) {
    g.band(brass, at, -0.016, -0.01, 0.028, 0.023, 0.001, 12, up)
  }
}

export function stools(s: Shop) {
  for (const [i, x] of [-1.747, -0.287, 1.038].entries()) {
    const c: V = [x, 0.1, 1.805 + (i === 1 ? 0.09 : 0)]
    if (s.theme === 'alpine') swivel(s, c, i)
    else if (s.theme === 'ice') sled(s, c)
    else sling(s, c, -0.612 + i * 0.893)
  }
}
