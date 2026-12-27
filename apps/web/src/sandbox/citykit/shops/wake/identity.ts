import { formedTube, metal } from '../../../port/metalwork'
import { add, Z, type V } from '../../../vessel/geometry'
import { bezier, strand, socketHead, tau } from '../../foundry/form.ts'
import { black, brass, front, up, sides, type Shop } from '../joinery.ts'
import { jade, milk, ember, dry, tin, copper, presswork, rivet, numerals } from '../bench.ts'
import { word } from '../signs.ts'
import { lacquer } from './service.ts'

type Mark = [number, number]
type Stroke = [Mark, Mark, Mark, Mark]
// Continuous hand-bent tubing. The strokes do not follow the industrial stencil
// used on the crew stores. Each return terminates on its own porcelain socket.
const script: Stroke[][] = [
  [
    [
      [0.021, 0.61],
      [-0.16, 1.016],
      [0.262, 1.125],
      [0.199, 0.798],
    ],
    [
      [0.199, 0.798],
      [0.156, 0.64],
      [-0.078, -0.516],
      [0.43, 0.331],
    ],
    [
      [0.43, 0.331],
      [0.534, 0.483],
      [0.54, 0.609],
      [0.59, 0.609],
    ],
    [
      [0.59, 0.609],
      [0.643, 0.609],
      [0.616, 0.467],
      [0.606, 0.415],
    ],
    [
      [0.606, 0.415],
      [0.428, -0.51],
      [1.213, 0.574],
      [0.923, 0.903],
    ],
  ],
  [
    [
      [1.374, 0.394],
      [1.244, 0.69],
      [0.81, 0.166],
      [0.998, 0.062],
    ],
    [
      [0.998, 0.062],
      [1.18, -0.024],
      [1.236, 0.345],
      [1.303, 0.4],
    ],
    [
      [1.303, 0.4],
      [1.378, 0.465],
      [1.426, 0.391],
      [1.367, 0.31],
    ],
    [
      [1.367, 0.31],
      [1.279, 0.093],
      [1.336, 0.012],
      [1.472, 0.13],
    ],
  ],
  [
    [
      [1.575, 0.031],
      [1.616, 0.288],
      [1.851, 0.781],
      [1.777, 0.925],
    ],
  ],
  [
    [
      [1.995, 0.538],
      [1.884, 0.426],
      [1.711, 0.371],
      [1.711, 0.296],
    ],
    [
      [1.711, 0.296],
      [1.711, 0.226],
      [1.891, -0.068],
      [1.987, 0.116],
    ],
  ],
  [
    [
      [2.064, 0.2],
      [2.464, 0.303],
      [2.419, 0.681],
      [2.143, 0.428],
    ],
    [
      [2.143, 0.428],
      [1.846, 0.119],
      [2.077, -0.089],
      [2.415, 0.126],
    ],
  ],
  [
    [
      [0.561, -0.189],
      [1.311, -0.113],
      [1.819, -0.088],
      [2.458, -0.192],
    ],
  ],
]

export function railSign(s: Shop) {
  const { g, m, fine } = s
  const base: V = [-0.62, 2.952, 2.143]
  presswork(s, tin, base, front, 3.109, 0.814, 0.124, 0.372, 0.018, copper, 5)
  presswork(s, jade, add(base, [0, 0, 0.067]), front, 3.024, 0.747, 0.067, 0.344, 0.007, brass, 5)
  presswork(s, black, add(base, [0, 0, 0.101]), front, 2.941, 0.68, 0.036, 0.311, 0.006, jade, 6)
  const position = ([u, v]: Mark): V => add(base, [-0.512 + 0.674 * u, -0.128 + 0.443 * v, 0.155])
  for (const [index, path] of script.entries()) {
    const pts: V[] = []
    for (const b of path) {
      const [p, a, c, d] = b.map(position)
      pts.push(...bezier(p, a, c, d, fine ? 15 : 6).slice(pts.length ? 1 : 0))
    }
    strand(
      g,
      index === 5 ? metal.glass(0x443f38) : index === 4 ? metal.optic(0x976a3d) : m.glow,
      pts,
      index === 5 ? 0.009 : 0.0127,
      fine ? 9 : 5,
    )
    for (const i of [0, pts.length - 1]) {
      if (fine) g.band(milk, pts[i], -0.041, 0.004, 0.023, 0, 0.004, 10, front)
      else g.pipe(milk, add(pts[i], [0, 0, -0.041]), pts[i], 0.018, 5)
    }
    if (fine)
      for (let j = 13; j < pts.length - 4; j += 18)
        g.pipe(brass, add(pts[j], [0, 0, -0.039]), pts[j], 0.011, 7)
  }
  const center = add(base, [-0.989, 0, 0.155])
  const local = (x: number, y: number) => add(center, [x, y, 0])
  g.turn(
    copper,
    center,
    [
      [-0.042, 0.263],
      [-0.02, 0.272],
      [-0.01, 0.269],
      [-0.01, 0.255],
      [-0.044, 0.252],
    ],
    fine ? 28 : 12,
    front,
  )
  const a = local(-0.17, 0.016),
    b = local(0.17, 0.016)
  strand(
    g,
    ember,
    bezier(a, local(-0.151, -0.183), local(0.151, -0.183), b, fine ? 24 : 9),
    0.012,
    fine ? 8 : 5,
  )
  for (const p of [a, b])
    g.band(milk, p, -0.044, 0.008, 0.016, 0, fine ? 0.004 : 0, fine ? 9 : 5, front)
  g.pipe(m.glow, local(-0.174, 0.011), local(0.174, 0.011), 0.011, 9)
  for (let i = -1; i < 2; i++) {
    const x = i * 0.076
    const q = local(x - 0.016, 0.061)
    strand(
      g,
      m.glow,
      bezier(
        q,
        local(x + 0.071, 0.089),
        local(x - 0.048, 0.135),
        local(x + 0.017, 0.163),
        fine ? 11 : 5,
      ),
      0.009,
      fine ? 8 : 5,
    )
    g.band(milk, q, -0.041, 0.004, 0.014, 0, fine ? 0.003 : 0, fine ? 9 : 5, front)
  }
  if (fine)
    for (const d of sides)
      for (const a of sides) socketHead(g, add(base, [d * 1.302, a * 0.176, 0.119]), Z, 0.011)
}

export function railLight(s: Shop, x: number, y: number, z: number) {
  const { g, w, fine } = s,
    n = fine ? 24 : 9,
    c: V = [x, y, z]
  g.turn(
    black,
    c,
    [
      [0.26, 0.031],
      [0.517, 0.022],
      [0.546, 0.064],
      [0.641, 0.061],
    ],
    n,
    up,
  )
  g.turn(
    lacquer,
    c,
    [
      [0.112, 0.172],
      [0.143, 0.17],
      [0.205, 0.079],
      [0.247, 0.046],
      [0.308, 0.045],
      [0.319, 0.028],
    ],
    n,
    up,
  )
  g.turn(
    metal.optic(0xffc37d),
    c,
    [
      [-0.156, 0],
      [-0.142, 0.048],
      [-0.084, 0.091],
      [0.06, 0.099],
      [0.122, 0.072],
      [0.158, 0.042],
      [0.178, 0.132],
    ],
    n,
    up,
  )
  w.lamp(add(c, [0, -0.18, 0]), 0xffc689, 1.12, -0.87)
  g.band(brass, c, 0.11, 0.132, 0.181, 0.149, 0.004, n, up)
  if (!fine) return
  for (let j = 0; j < 6; j++) {
    const t = (j * tau) / 6
    const pt = (r: number, h: number) => add(c, [r * Math.cos(t), h, r * Math.sin(t)])
    strand(
      g,
      copper,
      bezier(pt(0.156, 0.119), pt(0.118, 0.062), pt(0.126, -0.13), pt(0.031, -0.154), 12),
      0.0047,
      6,
    )
  }
  g.turn(
    jade,
    c,
    [
      [-0.183, 0],
      [-0.175, 0.042],
      [-0.161, 0.069],
      [-0.142, 0.067],
      [-0.139, 0.042],
    ],
    n,
    up,
  )
  for (let k = 0; k < 3; k++)
    g.band(brass, c, 0.249 + k * 0.023, 0.256 + k * 0.023, 0.049, 0.042, 0.001, n, up)
}

// Menu mounted on a hinged return at the head of the counter. It stays clear
// of both seated reach and the centre of the order lane.
export function menu(s: Shop, at: V) {
  const { g, m, fine, w } = s
  const p = (x: number, y: number, z: number) => add(at, [x, y, z])
  presswork(s, m.frame, at, front, 0.528, 0.859, 0.098, 0.048, 0.009, tin)
  presswork(s, dry, p(0, 0, 0.052), front, 0.464, 0.789, 0.042, 0.035, 0.006)
  presswork(s, m.glass, p(0, 0, 0.073), front, 0.431, 0.761, 0.014, 0.019, 0.004)
  word(w, 'WAKE', p(0, 0.276, 0.08), 0.056, m.glow, false)
  for (let i = 0; i < 4; i++) {
    const y = 0.142 - i * 0.119
    g.box(i === 2 ? m.signal : m.glow, p(-0.084, y, 0.08), [0.145 - 0.016 * i, 0.012, 0.006])
    if (fine) {
      numerals(
        s,
        ['12', '17', '09', '04'][i],
        p(0.131, y - 0.012, 0.08),
        0.037,
        i === 2 ? m.signal : m.glow,
      )
      g.box(tin, p(-0.066, y - 0.024, 0.079), [0.174, 0.005, 0.011])
      g.box(tin, p(-0.093, y - 0.038, 0.079), [0.12, 0.004, 0.011])
    }
  }
  if (fine) {
    for (const a of sides) for (const b of sides) rivet(s, p(a * 0.226, b * 0.385, 0.049), front, 0.008)
    formedTube(
      g,
      copper,
      [
        p(-0.188, -0.441, -0.013),
        p(-0.188, -0.491, -0.013),
        p(0.188, -0.491, -0.013),
        p(0.188, -0.419, -0.013),
      ],
      0.012,
      0.03,
      10,
    )
  }
}
