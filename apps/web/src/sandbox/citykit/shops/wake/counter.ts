import { formedTube, metal } from '../../../port/metalwork'
import { Y, add, type V } from '../../../vessel/geometry'
import { shade, socketHead } from '../../foundry/form.ts'
import { brass, bright, black, up, sides, front, type Shop } from '../joinery.ts'
import {
  presswork,
  rivet,
  pull,
  ember,
  jade,
  copper,
  tin,
  side,
  milk,
  dry,
  orderPad,
} from '../bench.ts'
import { soup, seasonings, dishes, lacquer } from './service.ts'

const oak = metal.grit(0x865439)

function bar(s: Shop) {
  const { g, fine, m } = s
  // Walnut and bronze tambour following a continuous radiused edge.
  presswork(s, dry, [-0.337, 0.181, 0.924], up, 4.08, 0.53, 0.165, 0.24, 0.018)
  presswork(s, jade, [-0.337, 0.611, 0.912], up, 4.294, 0.654, 0.769, 0.315, 0.026)
  presswork(s, copper, [-0.337, 0.283, 0.909], up, 4.325, 0.681, 0.056, 0.332, 0.009)
  presswork(s, dry, [-0.337, 0.876, 0.909], up, 4.325, 0.684, 0.138, 0.33, 0.014)
  presswork(s, copper, [-0.337, 0.962, 0.918], up, 4.388, 0.737, 0.06, 0.362, 0.009)
  const n = fine ? 49 : 19,
    pitch = 3.61 / n
  for (let j = 0; j < n; j++) {
    const x = -0.337 + (j - (n - 1) * 0.5) * pitch
    const varnish = shade(oak, 0.92 + 0.13 * Math.cos(j * 4.095), 4 * Math.sin(j * 8.13))
    g.box(varnish, [x, 0.558, 1.241], [pitch - 0.011, 0.486, 0.039], fine ? 0.007 : 0)
    if (fine) {
      for (const k of sides) {
        const d = 0.006 * Math.sin(23 * j + 2 * k)
        g.beam(
          shade(varnish, k > 0 ? 0.844 : 1.086),
          [x + pitch * 0.23 * k, 0.326, 1.2604],
          [x + pitch * 0.23 * k + d, 0.787, 1.2604],
          0.0015,
          0.0019,
        )
        if (j % 3 === 0) rivet(s, [x, 0.559 + k * 0.204, 1.2605], front, 0.005, copper)
      }
    }
  }
  g.box(brass, [-0.337, 0.869, 1.248], [3.58, 0.11, 0.039], 0.012)
  g.box(black, [-0.337, 0.869, 1.263], [3.515, 0.096, 0.028], 0.009)
  g.box(ember, [-0.337, 0.889, 1.275], [3.466, 0.009, 0.011])
  if (fine) {
    for (let i = 0; i < 15; i++)
      g.box(
        i % 5 === 0 ? brass : tin,
        [-2.031 + i * 0.241, 0.856, 1.274],
        [i % 5 === 0 ? 0.063 : 0.015, 0.011, 0.012],
        0.003,
      )
    // Rounded ends turn the brass rail down into the warmer.
    formedTube(
      g,
      brass,
      [
        [-2.373, 0.387, 1.089],
        [-2.373, 0.387, 1.32],
        [1.704, 0.387, 1.32],
        [1.704, 0.387, 1.079],
      ],
      0.017,
      0.089,
      12,
    )
    for (const x of [-1.421, -0.227, 0.972]) {
      g.pipe(copper, [x, 0.387, 1.234], [x, 0.387, 1.322], 0.015, 12)
      g.band(black, [x, 0.387, 1.276], -0.019, 0.022, 0.027, 0.013, 0.004, 14, front)
    }
  }
  presswork(s, milk, [-0.337, 1.025, 0.956], up, 4.498, 0.764, 0.096, 0.353, 0)
  // Inlaid serving line on the lower edge and storage drawers on the cook's side.
  presswork(s, m.trim, [-0.337, 0.996, 0.956], up, 4.506, 0.771, 0.014, 0.36, 0.003)
  for (let j = 0; j < 4; j++) {
    const x = -1.68 + j * 0.898
    presswork(s, shade(jade, 1.16), [x, 0.615, 0.587], front, 0.862, 0.569, 0.055, 0.044, 0.009, tin, 2)
    if (fine) pull(s, [x, 0.796, 0.564], 0.217, 0.009, 0.042, [[0, 0, -1], [-1, 0, 0], Y], brass)
  }
}

function bridge(s: Shop) {
  const { g, m, fine } = s
  // Insulated thermal stores leave a clear footwell under the centre pass.
  for (const a of sides) {
    const x = -0.337 + a * 1.534
    g.loft(
      m.frame,
      [
        [0.098, 0.598, 0.287, 0.098],
        [0.211, 0.567, 0.281, 0.082],
        [0.303, 0.482, 0.249, 0.088],
        [0.744, 0.534, 0.258, 0.095],
        [0.961, 0.689, 0.312, 0.118],
      ],
      [x, 0, 0.903],
      up,
    )
    presswork(s, m.panel, [x, 0.48, 1.143], front, 0.821, 0.665, 0.113, 0.082, 0.016, m.trim)
    presswork(s, m.frame, [x, 0.489, 1.2], front, 0.607, 0.539, 0.028, 0.049, 0.008)
    presswork(s, m.inlay, [x, 0.49, 1.212], front, 0.581, 0.51, 0.032, 0.037, 0.008)
    const n = fine ? 14 : 5
    for (let i = 0; i < n; i++) {
      const y = 0.489 + 0.392 * ((i + 0.5) / n - 0.5)
      g.beam(
        m.trim,
        [x - 0.214, y + 0.018, 1.228],
        [x + 0.214, y - 0.018, 1.228],
        0.013,
        0.026,
        fine ? 0.003 : 0,
      )
    }
    if (fine) {
      for (const k of sides)
        for (const h of [0.245, 0.733]) socketHead(g, [x + k * 0.358, h, 1.1995], [0, 0, 1], 0.012)
      for (let j = 0; j < 4; j++)
        g.box(
          j === 1 ? m.glow : m.seam,
          [x - 0.093 + j * 0.062, 0.776, 1.199],
          [0.053, 0.012, 0.008],
          0.002,
        )
    }
  }
  g.box(m.inlay, [-0.337, 0.838, 0.917], [4.112, 0.223, 0.635], 0.04)
  g.box(m.seam, [-0.337, 0.911, 0.944], [4.342, 0.161, 0.686], 0.025)
  g.box(m.glow, [-0.337, 0.907, 1.285], [3.927, 0.018, 0.014], 0.005)
  g.box(m.trim, [-0.337, 0.998, 0.943], [4.408, 0.092, 0.747], 0.017)
  presswork(s, m.panel, [-0.337, 1.04, 0.956], up, 4.461, 0.764, 0.066, 0.087, 0)
  if (fine) {
    g.pipe(bright, [-1.498, 0.246, 1], [0.821, 0.246, 1], 0.031, 16)
    for (const y of [0.39, 0.492, 0.594]) {
      g.pipe(tin, [-1.521, y, 0.768], [0.84, y, 0.768], 0.028, 14)
      for (let i = 0; i < 7; i++) {
        const x = -1.204 + i * 0.279
        g.band(m.inlay, [x, y, 0.768], -0.064, 0.064, 0.041, 0.025, 0.005, 12, side)
      }
    }
  }
}

function trestle(s: Shop) {
  const { g, m, fine } = s
  // Kiln-fired storage crocks caught by the brace of each A-frame.
  for (let i = 0; i < 3; i++) {
    const x = -1.88 + i * 1.554
    const c: V = [x, 0, 0.913],
      r = 0.246 + i * 0.004
    g.turn(
      shade(m.panel, 0.99 - 0.07 * i),
      c,
      [
        [0.099, 0.191],
        [0.204, r * 0.96],
        [0.414, r],
        [0.596, 0.208],
        [0.681, 0.161],
        [0.712, 0.183],
        [0.739, 0.191],
        [0.746, 0],
      ],
      fine ? 21 : 10,
      up,
    )
    g.turn(
      m.frame,
      c,
      [
        [0.71, 0.181],
        [0.719, 0.19],
        [0.755, 0.198],
        [0.763, 0.142],
        [0.768, 0.038],
        [0.794, 0.032],
        [0.8, 0],
      ],
      fine ? 17 : 8,
      up,
    )
    if (fine) {
      for (let j = 0; j < 4; j++) {
        const h = 0.358 + j * 0.04
        g.turn(
          j === 0 || j === 3 ? m.inlay : milk,
          c,
          [
            [h, r - 0.024],
            [h + 0.006, r + 0.003],
            [h + 0.016, r + 0.003],
            [h + 0.02, r - 0.01],
          ],
          21,
          up,
        )
      }
      for (const a of sides) {
        const p = (u: number, v: number): V => [x + u, v, 0.913 + a * 0.194]
        formedTube(
          g,
          m.frame,
          [p(-0.124, 0.485), p(-0.124, 0.562), p(0.124, 0.562), p(0.124, 0.485)],
          0.011,
          0.039,
          10,
        )
      }
    }
    for (const a of sides) {
      const foot = x + a * 0.412
      for (const t of sides)
        g.beam(
          oak,
          [foot, 0.114, 0.902 + t * 0.239],
          [x + a * 0.19, 0.939, 0.902 + t * 0.227],
          0.068,
          0.087,
          fine ? 0.008 : 0,
        )
      g.box(m.frame, [foot, 0.126, 0.904], [0.129, 0.057, 0.609], 0.012)
      if (fine) {
        for (const h of [0.201, 0.233, 0.266]) {
          const xc = x + a * (0.412 - (h - 0.114) * 0.269)
          g.box(m.trim, [xc, h, 0.904], [0.118, 0.023, 0.581], 0.006)
        }
      }
    }
    g.box(m.inlay, [x, 0.807, 1.153], [1.08, 0.145, 0.107], 0.011)
    g.box(m.frame, [x, 0.79, 0.919], [0.951, 0.084, 0.086], 0.013)
  }
  for (const z of [0.659, 1.161]) {
    g.box(m.frame, [-0.337, 0.889, z], [4.342, 0.138, 0.114], 0.019)
    if (fine)
      for (const a of sides) g.box(tin, [-0.337 + 2.134 * a, 0.889, z], [0.056, 0.152, 0.124], 0.011)
  }
  g.loft(
    m.inlay,
    [
      [0.94, 2.144, 0.333, 0.09],
      [0.971, 2.192, 0.352, 0.107],
      [1.006, 2.213, 0.365, 0.095],
    ],
    [-0.337, 0, 0.958],
    up,
  )
  presswork(s, metal.ceramic(0xdca875), [-0.337, 1.035, 0.956], up, 4.483, 0.764, 0.076, 0.126, 0)
  if (fine) {
    for (let i = 0; i < 11; i++) {
      const x = -2.141 + i * 0.361
      g.box(
        shade(m.panel, 0.78 + 0.117 * Math.cos(i * 1.76)),
        [x, 1.028, 1.337],
        [0.35, 0.039, 0.006],
        0.002,
      )
      g.box(milk, [x, 1.024, 1.3401], [0.193, 0.009, 0.001], 0)
    }
  }
}

export function counter(s: Shop) {
  const { g, m, theme, fine } = s
  if (theme === 'alpine') bar(s)
  else if (theme === 'ice') bridge(s)
  else trestle(s)
  const top = 1.073
  seasonings(s, [-1.803, top, 0.846])
  soup(s, -0.468, top, 1.105, 1)
  soup(s, 0.781, top, 1.107, 0)
  orderPad(s, 1.568, top, 0.919)
  dishes(s, [-2.211, top, 0.957], 4)
  // Folded order chits sit in a shallow clip where the staff receive returns.
  const tray: V = [-0.924, top, 0.793]
  presswork(s, tin, add(tray, [0, 0.012, 0]), up, 0.449, 0.251, 0.025, 0.027, 0.005, m.seam)
  presswork(s, dry, add(tray, [0, 0.022, 0]), up, 0.422, 0.23, 0.008, 0.021, 0.003)
  for (let i = 0; i < 3; i++) {
    const x = tray[0] - 0.128 + i * 0.121
    const z = tray[2] + 0.013 * Math.sin(i * 4.33)
    g.box(i === 1 ? m.accent : milk, [x, top + 0.027, z], [0.097, 0.003, 0.167])
    if (fine)
      for (let k = 0; k < 9; k++) {
        const w = 0.04 + 0.034 * Math.sin(k * 1.46 + 1) ** 2
        g.box(
          k === 0 ? lacquer : m.frame,
          [x - 0.038 + w * 0.5, top + 0.0285, z - 0.055 + 0.013 * k],
          [w, 0.0014, k === 0 ? 0.007 : 0.0025],
        )
      }
  }
  if (!fine) return
  // Ceramic chopstick rests with narrow brass cuffs.
  for (const x of [-1.782, 0.069, 1.129]) {
    const c: V = [x, top, 1.225]
    g.turn(
      m.panel,
      c,
      [
        [-0.052, 0],
        [-0.05, 0.013],
        [-0.036, 0.012],
        [0, 0.009],
        [0.036, 0.012],
        [0.05, 0.013],
        [0.052, 0],
      ],
      12,
      side,
    )
    for (const a of sides)
      g.band(copper, c, 0.04 * a - 0.004, 0.04 * a + 0.004, 0.013, 0.011, 0, 10, side)
  }
}
