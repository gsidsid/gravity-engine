import { front, signs, upright } from '../../../citykit/infrastructure/stock'
import { pinhead } from '../../../citykit/infrastructure/precision'
import { formedTube, metal } from '../../../port/metalwork'
import { type V } from '../../../vessel/geometry'
import { district } from '../../commons/district'
import { leaf, olive, pine, sage } from '../../roofline/setback/living/foliage'
import { type Court, brass, dock, grade, liner, pale, step } from './court'

const timber = metal.grit(0xab774b),
  heart = metal.grit(0x93613f)
const straw = metal.grit(0xbb984d)
const herbs = [pine, olive, sage, metal.grit(0x7b9252), metal.grit(0x94a950)]

// The planter back follows the heel of the reclined bench. Reserve the
// whole centre walk, with staggered seating on the two side approaches.
function bed(q: Court, x: number, z: number, w: number) {
  const { g, lod, dust, frost, fine, m } = q
  const u = w / 2
  if (!lod) {
    g.box(m.frame, [x, 0.361, z], [w, 0.698, 0.846])
    return
  }
  g.loft(
    m.frame,
    [
      [-u, 0.338, 0.374, 0.071],
      [u, 0.338, 0.374, 0.071],
    ],
    [x, 0.358, z],
  )
  g.loft(
    dust ? brass : pale,
    [
      [-u - 0.069, 0.085, 0.432, 0.037],
      [u + 0.069, 0.085, 0.432, 0.037],
    ],
    [x, 0.684, z],
  )
  g.box(
    frost ? m.glass : metal.grit(0x47412e),
    [x, 0.752, z],
    [w - 0.183, 0.094, 0.617],
    fine ? 0.03 : 0,
  )
  if (frost) {
    // The unplanted tundra court has a ribbed, heated wind screen.
    const high = 1.4
    g.loft(
      m.inlay,
      [
        [-u + 0.227, 0.363, 0.117, 0.077],
        [u - 0.227, 0.363, 0.117, 0.077],
      ],
      [x, high - 0.35, z],
    )
    g.box(pale, [x, high, z], [w - 0.232, 0.123, 0.382], fine ? 0.038 : 0)
    for (const j of signs)
      g.box(m.accent, [x + j * (u - 0.215), 1.089, z], [0.165, 0.738, 0.414], fine ? 0.048 : 0)
    if (fine) {
      for (let i = 0; i < 12; i++) {
        const a = x + (w - 0.743) * (i / 11 - 0.5)
        g.box(dock, [a, 1.079, z + 0.131], [0.067, 0.613, 0.122], 0.019)
      }
      formedTube(
        g,
        brass,
        [
          [x - u + 0.426, 0.755, z + 0.237],
          [x - u + 0.426, 1.268, z + 0.237],
          [x + u - 0.426, 1.268, z + 0.237],
          [x + u - 0.426, 0.755, z + 0.237],
        ],
        0.029,
        0.137,
        8,
      )
      g.box(m.glow, [x, 1.353, z - 0.198], [w - 0.819, 0.045, 0.065])
    }
    return
  }
  const d = district(q.w, q.theme, 1, lod)
  const n = fine ? 13 : 6
  for (let i = 0; i < n; i++) {
    const a = x + (w - 0.626) * (i / (n - 1) - 0.5),
      b = z + 0.149 * Math.sin(i * 2.872)
    const phase = x + z + i * 2.471
    const size = 0.53 + 0.19 * Math.cos(1.7 * phase)
    const count = fine ? 15 : 5
    for (let j = 0; j < count; j++) {
      const theta = phase + j * 2.399
      const out = (j + 1) / count
      const l = dust ? 0.189 + 0.343 * out : 0.152 + 0.382 * out
      const h = dust ? size * (1 - 0.893 * out) : size * (0.839 - 0.79 * out)
      leaf(
        d,
        [a, 0.782, b],
        theta,
        l,
        h,
        (dust ? 0.029 : 0.039) + 0.013 * Math.sin(theta),
        dust ? 0.052 : 0.134,
        dust && j % 4 === 1 ? straw : herbs[(i + j) % herbs.length],
        fine ? 1 : 0,
      )
    }
    if (fine && i % 3 === 1) {
      const p: V = [a + 0.073, 0.788, b]
      const head: V = [p[0] + 0.153, 1.02 + size, p[2] - 0.048]
      g.pipe(pine, p, head, 0.009, 5, 0.005)
      for (let k = 1; k < 5; k++) {
        const v = (p[1] - head[1]) * 0.079 * k
        leaf(
          d,
          [head[0] - 0.0121 * k, head[1] + v, head[2] + 0.00379 * k],
          phase + 2.4 * k,
          0.081,
          0.127,
          0.022,
          0.034,
          dust ? olive : straw,
        )
      }
    }
  }
}

export function seating(q: Court, j: number) {
  const { g, fine, frost, lod, m } = q
  const x = j < 0 ? -4.696 : 4.427,
    w = j < 0 ? 3.371 : 2.715,
    z = j < 0 ? 2.737 : 3.335
  const end = w / 2 - 0.279
  bed(q, x, z + 0.926, w + 0.512)
  if (!lod) return
  const oak = frost ? m.panel : timber
  if (!fine) {
    g.box(oak, [x, 0.46, z], [w, 0.105, 0.618])
    g.box(oak, [x, 0.847, z + 0.339], [w, 0.423, 0.132])
    for (const k of signs) {
      const u = x + k * end
      g.box(m.frame, [u, 0.237, z], [0.141, 0.438, 0.563])
      g.beam(dock, [u, 0.318, z + 0.103], [u, 0.987, z + 0.348], 0.091, 0.096)
    }
    return
  }
  for (const k of signs) {
    const u = x + k * end
    g.loft(
      liner,
      [
        [0, 0.303, 0.144, 0.05],
        [0.068, 0.268, 0.112, 0.035],
      ],
      [u, 0.031, z],
      upright,
    )
    g.loft(
      m.frame,
      [
        [0.058, 0.236, 0.091, 0.033],
        [0.271, 0.128, 0.089, 0.036, 0.048],
        [0.43, 0.278, 0.123, 0.041],
      ],
      [u, grade, z],
      upright,
    )
    g.beam(dock, [u, 0.318, z + 0.103], [u, 1.097, z + 0.446], 0.088, 0.091, 0.013)
    g.box(m.frame, [u, 0.411, z], [0.105, 0.081, 0.733], 0.016)
    formedTube(
      g,
      step,
      [
        [u, 0.411, z - 0.244],
        [u, 0.704, z - 0.244],
        [u, 0.704, z + 0.262],
        [u, 0.429, z + 0.262],
      ],
      0.028,
      0.104,
      9,
    )
    g.box(oak, [u, 0.73, z - 0.01], [0.081, 0.079, 0.359], 0.021)
    pinhead(q, [u, 0.411, z + 0.366], front, 0.023)
    pinhead(q, [u, 0.837, z + 0.38], front, 0.023)
  }
  for (let i = 0; i < 5; i++) {
    const seat = z + (i - 2) * 0.128
    g.box(frost || i % 3 ? oak : heart, [x, 0.484, seat], [w, 0.084, 0.112], 0.016)
  }
  for (let i = 0; i < 3; i++) {
    const y = 0.721 + 0.143 * i
    g.box(oak, [x, y, z + 0.238 + 0.062 * i], [w, 0.128, 0.086], 0.019)
  }
  // Shield and glow under the front nosing, facing the walk.
  g.box(m.frame, [x, 0.403, z - 0.279], [w - 0.756, 0.091, 0.089], 0.013)
  g.face(
    [
      [x - end + 0.173, 0.378, z - 0.325],
      [x + end - 0.173, 0.378, z - 0.325],
      [x + end - 0.173, 0.421, z - 0.325],
      [x - end + 0.173, 0.421, z - 0.325],
    ],
    m.glow,
    [0, 0, -1],
  )
}
