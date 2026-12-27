import { metal } from '../../../port/metalwork'
import { Y, Z, add, sub, unit, mul, type V } from '../../../vessel/geometry'
import { socketHead, strand, tau, bezier } from '../../foundry/form.ts'
import { up, sides, front, bright, black, type Shop } from '../joinery.ts'
import { copper, jade, dry, presswork, tin, numerals } from '../bench.ts'
import { seedling } from './botany.ts'

const column = metal.enamel(0x303f3a)
const oak = metal.grit(0x5b4935)
const pump = metal.satin(0x494744)
const hose = metal.cord(0x272821)

function helix(s: Shop) {
  const { g, m, fine, w } = s
  const c: V = [-1.771, 0, 0.847],
    n = fine ? 32 : 11
  // The nutrient solution drains down an open helix to a low settling sump.
  // Every shoe pivots on an independently removable support.
  g.turn(
    pump,
    c,
    [
      [0.079, 0.538],
      [0.137, 0.619],
      [0.294, 0.581],
      [0.359, 0.468],
      [0.369, 0.288],
      [0.394, 0.209],
      [0.408, 0.161],
      [0.416, 0],
    ],
    n,
    up,
  )
  g.band(copper, c, 0.151, 0.183, 0.622, 0.556, 0.007, n, up)
  g.turn(
    column,
    c,
    [
      [0.372, 0.196],
      [0.431, 0.201],
      [0.623, 0.127],
      [2.368, 0.119],
      [2.648, 0.173],
      [2.687, 0.261],
      [2.725, 0.299],
    ],
    n,
    up,
  )
  const at = (u: number, r: number, v = 0): V =>
    add(c, [r * Math.cos(u), 0.421 + 0.111 * u + v, r * Math.sin(u)])
  const angle = tau / 5.71
  const count = 13
  const close = (r: number, h: number, paint = copper) => {
    const pts = Array.from({ length: (count - 1) * (fine ? 8 : 3) + 1 }, (_, i) =>
      at((angle * i) / (fine ? 8 : 3), r, h),
    )
    strand(g, paint, pts, fine ? 0.016 : 0.021, fine ? 10 : 6)
  }
  close(0.439, -0.046)
  if (fine) {
    close(0.452, -0.092, dry)
    close(0.199, -0.019, tin)
  }
  for (let j = 0; j < count; j++) {
    const t = angle * j
    const p = at(t, 0.591)
    const size = 0.927 + 0.111 * Math.cos(6.96 * j)
    g.beam(pump, at(t, 0.076, -0.087), at(t, 0.611, -0.049), 0.066, 0.078, fine ? 0.011 : 0)
    g.turn(
      j % 4 ? column : jade,
      p,
      [
        [-0.097, 0.044],
        [-0.076, 0.069],
        [-0.019, 0.137],
        [0.011, 0.136],
        [0.014, 0.119],
        [0.004, 0.104],
        [0.001, 0],
      ],
      fine ? 16 : 8,
      up,
    )
    if (fine) {
      g.band(tin, p, -0.007, 0.017, 0.146, 0.126, 0.004, 16, up)
      g.beam(tin, at(t, 0.09, -0.183), at(t, 0.446, -0.051), 0.021, 0.047, 0.004)
      g.band(jade, at(t, 0), -0.104, -0.061, 0.148, 0.113, 0.005, 15, up)
      const feed = at(t, 0.422, -0.013),
        q = at(t, 0.537, 0.111)
      strand(g, hose, bezier(feed, add(feed, [0, 0.137, 0]), add(q, [0, 0.098, 0]), q, 13), 0.005, 6)
    }
    seedling(s, add(p, [0, 0.001, 0]), size, 0.681 + j * 2.164)
  }
  g.turn(
    pump,
    c,
    [
      [2.574, 0.146],
      [2.612, 0.334],
      [2.674, 0.759],
      [2.727, 0.782],
      [2.851, 0.592],
      [2.891, 0.382],
      [2.908, 0.226],
      [2.908, 0],
    ],
    n,
    up,
  )
  g.turn(
    m.glow,
    c,
    [
      [2.611, 0.341],
      [2.623, 0.548],
      [2.642, 0.644],
      [2.662, 0.654],
    ],
    n,
    up,
  )
  w.lamp(add(c, [0, 2.566, 0]), 0xcad6af, 0.998, -0.832)
  if (fine) {
    for (let i = 0; i < 11; i++) {
      const a = (tau * i) / 11
      const p = (r: number, h: number): V => add(c, [r * Math.cos(a), h, r * Math.sin(a)])
      g.beam(i === 3 ? copper : jade, p(0.111, 2.908), p(0.744, 2.734), 0.02, 0.054, 0.004)
      socketHead(g, p(0.237, 2.886), Y, 0.012)
    }
    g.turn(
      tin,
      c,
      [
        [2.691, 0.771],
        [2.699, 0.788],
        [2.717, 0.791],
        [2.721, 0.758],
      ],
      n,
      up,
    )
  }
}

// Six self-levelling trays sweep between the frost shield and the wash station.
export const magazineAxis: V = [-1.681, 1.432, 0.739]
export const magazinePitch = 0.636
export function cultureTray(s: Shop, p: V, j: number) {
  const { g, m, fine } = s
  const t = (tau * j) / 6 + 0.193
  for (const a of sides) {
    g.beam(pump, add(p, [0, 0, 0.181 * a]), add(p, [0, -0.289, 0.181 * a]), 0.027, 0.036, 0.004)
    if (fine) {
      for (const b of sides)
        g.beam(
          m.trim,
          add(p, [0.009 * b, -0.076, 0.181 * a]),
          add(p, [0.163 * b, -0.279, 0.181 * a]),
          0.014,
          0.019,
        )
    }
  }
  presswork(
    s,
    j === 3 ? blue : m.inlay,
    add(p, [0, -0.301, 0]),
    up,
    0.469,
    0.416,
    0.068,
    0.061,
    0.009,
    m.trim,
  )
  for (const a of sides) {
    const q = add(p, [0.11 * a, -0.268, 0.017])
    seedling(s, q, 0.667 + 0.041 * Math.cos(t * 13.23 + 3.91 * a), t + 2.133 * a)
  }
  if (fine) {
    const q = add(p, [0, -0.302, 0.212])
    g.box(black, q, [0.169, 0.046, 0.013], 0.003)
    numerals(s, String(16 + j), add(q, [0, 0.001, 0.0065]), 0.027, m.signal)
  }
}

function magazine(s: Shop) {
  const { g, fine, m, w } = s,
    n = fine ? 42 : 16
  const hub = magazineAxis
  // Six pendulums carry paired cultures. The outer rings turn about a
  // horizontal shaft and each gondola remains upright under its own weight.
  const point = (t: number, r: number, d: number): V => add(hub, [r * Math.cos(t), r * Math.sin(t), d])
  const mount: V = [hub[0], 0, hub[2]]
  presswork(s, m.frame, add(mount, [0, 0.193, 0]), up, 1.527, 1.223, 0.214, 0.236, 0.021, tin)
  presswork(s, m.inlay, add(mount, [0, 0.288, 0]), up, 1.112, 0.637, 0.065, 0.089, 0.011)
  for (const a of sides) {
    const bearing = add(hub, [0, 0, a * 0.444])
    g.loft(
      a > 0 ? m.frame : m.inlay,
      [
        [0.165, 0.309, 0.133, 0.039, 0, 0],
        [0.454, 0.191, 0.103, 0.027, 0, 0],
        [1.179, 0.081, 0.069, 0.019, 0, 0.017],
        [1.446, 0.102, 0.071, 0.023, 0, 0],
      ],
      add(mount, [0, 0, a * 0.457]),
      up,
    )
    g.band(black, bearing, -0.113, 0.113, 0.176, 0.052, 0.017, fine ? 24 : 9, front)
    const ring = add(hub, [0, 0, a * 0.274])
    g.band(a > 0 ? m.panel : m.inlay, ring, -0.038, 0.042, 0.71, 0.585, 0.013, n, front)
    g.band(tin, ring, 0.035, 0.051, 0.698, 0.678, 0.003, n, front)
    if (fine) {
      g.band(black, ring, 0.04, 0.048, 0.631, 0.607, 0.002, n, front)
      for (let j = 0; j < 18; j++) {
        const t = (tau * j) / 18
        g.beam(
          j % 3 === 0 ? m.glow : m.frame,
          point(t, 0.635, a * 0.274 + 0.043),
          point(t, 0.675, a * 0.274 + 0.043),
          0.014,
          0.011,
          0.002,
        )
      }
    }
  }
  g.turn(
    tin,
    hub,
    [
      [-0.616, 0],
      [-0.606, 0.084],
      [-0.576, 0.117],
      [-0.47, 0.089],
      [0.456, 0.078],
      [0.583, 0.123],
      [0.621, 0.102],
      [0.629, 0],
    ],
    n,
    front,
  )
  for (let j = 0; j < 6; j++) {
    const t = (tau * j) / 6 + 0.193
    const p = point(t, magazinePitch, 0)
    g.pipe(bright, add(p, [0, 0, -0.326]), add(p, [0, 0, 0.328]), 0.027, fine ? 12 : 7)
    for (const a of sides) {
      const r = t + 0.233
      g.beam(
        tin,
        point(r, 0.069, 0.274 * a),
        point(t, 0.612, 0.274 * a),
        0.047,
        0.038,
        fine ? 0.007 : 0,
      )
      g.pipe(black, add(p, [0, 0, a * 0.253]), add(p, [0, 0, a * 0.321]), 0.053, fine ? 14 : 8)
    }
    cultureTray(s, p, j)
  }
  if (fine) {
    for (let i = 0; i < 8; i++) {
      const t = (tau * i) / 8
      socketHead(g, point(t, 0.148, 0.557), Z, 0.009)
    }
    g.turn(
      blue,
      hub,
      [
        [0.611, 0.074],
        [0.638, 0.084],
        [0.657, 0.062],
        [0.657, 0],
      ],
      21,
      front,
    )
    g.band(m.glow, hub, 0.633, 0.652, 0.079, 0.061, 0.002, 18, front)
  }
  presswork(s, black, add(hub, [0, 1.026, 0.051]), up, 1.669, 1.174, 0.179, 0.173, 0.022, tin)
  presswork(s, m.signal, add(hub, [0, 0.931, 0.049]), up, 1.424, 0.721, 0.045, 0.103, 0.012)
  g.box(m.frame, add(hub, [0, 0.505, -0.507]), [0.176, 1.199, 0.112], 0.021)
  w.lamp(add(hub, [0, 0.861, 0.043]), 0xe7d5ee, 1.127, -0.973)
}
const blue = metal.enamel(0x314652)

const chainBed: V = [-1.739, 0, 0.579]
const halfSpan = 0.583
const linkPitch = (2 * halfSpan) / 3
const idlerRadius = linkPitch / (2 * Math.sin(Math.PI / 8))
export const chainCount = 14

// Eight-tooth idlers turn four chain links through each half circle. Three
// straight links travel along each side. Match the chord length at the
// pin centers so that a loaded carrier clears its neighbors at both turns.
export function chainCenter(i: number): V {
  const j = i % 7
  const direction = i % chainCount < 7 ? 1 : -1
  const theta = (Math.min(j, 4) * Math.PI) / 4
  return add(chainBed, [
    direction * idlerRadius * Math.cos(theta),
    0.591,
    direction * (halfSpan + idlerRadius * Math.sin(theta) - Math.max(0, j - 4) * linkPitch),
  ])
}

function paddock(s: Shop) {
  const { g, fine, m, w } = s,
    c = chainBed
  presswork(s, m.frame, add(c, [0, 0.208, 0]), up, 1.644, 2.551, 0.224, 0.639, 0.027, tin)
  presswork(s, oak, add(c, [0, 0.328, 0]), up, 1.451, 2.479, 0.101, 0.614, 0.019)
  for (const a of sides) {
    const q = add(c, [0, 0, a * halfSpan])
    g.turn(
      pump,
      q,
      [
        [0.349, 0.24],
        [0.431, 0.318],
        [0.502, 0.323],
        [0.522, 0.298],
        [0.522, 0.133],
        [0.538, 0.109],
        [0.538, 0],
      ],
      fine ? 24 : 9,
      up,
    )
    for (let j = 0; j < 8; j++) {
      const theta = ((j + 0.5) * tau) / 8
      const at = (r: number): V => add(q, [r * Math.cos(theta), 0.481, r * Math.sin(theta)])
      g.beam(j === 3 ? copper : tin, at(0.277), at(0.438), 0.071, 0.052, fine ? 0.006 : 0)
    }
    if (fine) {
      for (let j = 0; j < 11; j++) {
        const t = (j * tau) / 11
        const p = add(q, [0.262 * Math.cos(t), 0.522, 0.262 * Math.sin(t)])
        socketHead(g, p, Y, 0.013)
      }
    }
  }
  for (let i = 0; i < chainCount; i++) {
    const p = chainCenter(i),
      q = chainCenter(i + 1)
    const b = add(p, [0, -0.129, 0]),
      e = add(q, [0, -0.129, 0])
    const inset = mul(unit(sub(e, b)), 0.037)
    g.pipe(tin, add(b, inset), sub(e, inset), 0.033, fine ? 11 : 6)
    g.turn(
      i % 3 ? m.inlay : m.frame,
      p,
      [
        [-0.207, 0.077],
        [-0.136, 0.082],
        [-0.123, 0.047],
        [-0.061, 0.044],
        [-0.046, 0.117],
        [0.009, 0.129],
        [0.011, 0.104],
        [0, 0.071],
        [0, 0],
      ],
      fine ? 14 : 8,
      up,
    )
    if (fine) {
      g.band(copper, p, -0.034, -0.012, 0.129, 0.106, 0.004, 14, up)
      g.band(black, p, -0.178, -0.114, 0.092, 0.066, 0.005, 14, up)
    }
    seedling(s, p, 0.763 + 0.144 * Math.sin(i * 2.397), i * 2.487 + 0.632)
  }
  presswork(s, dry, add(c, [0, 0.409, 0]), up, 1.232, 2.282, 0.091, 0.583, 0.014)
  g.turn(
    copper,
    c,
    [
      [0.357, 0.123],
      [0.679, 0.112],
      [0.861, 0.076],
      [1.759, 0.071],
      [1.862, 0.093],
    ],
    fine ? 20 : 9,
    up,
  )
  for (const a of sides) {
    const p = add(c, [0, 1.686, 0.407 * a])
    if (a < 0) g.box(m.frame, add(c, [0, 1.686, 0]), [0.211, 0.092, 1.89], 0.017)
    for (const d of sides) {
      const q = add(p, [0.331 * d, 0, 0])
      g.beam(tin, p, q, 0.044, 0.061, 0.004)
      g.box(black, q, [0.159, 0.113, 0.761], 0.011)
      g.box(m.glow, add(q, [0, -0.062, 0]), [0.091, 0.026, 0.683], 0.007)
    }
  }
  w.lamp(add(c, [0, 1.547, 0.039]), 0xffb77c, 1.065, -0.921)
}

export function orbit(s: Shop) {
  if (s.theme === 'alpine') helix(s)
  else if (s.theme === 'ice') magazine(s)
  else paddock(s)
}
