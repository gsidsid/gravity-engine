import { signs, shoe, upright, front } from '../../../citykit/infrastructure/stock'
import { pinhead, tag } from '../../../citykit/infrastructure/precision'
import { formedTube } from '../../../port/metalwork'
import { type V } from '../../../vessel/geometry'
import { type Court, apron, body, brass, dock, grade, liner, step, strip } from './court'
import { receiving } from './receiving'
import { hoist } from './hoist'

// The primary arch stands over the live side, on a wide paired foundation.
// Its narrower front legs carry the runway, isolated from the bus supports.
function portal(q: Court) {
  const { g, lod, fine, m, dust } = q
  const c = lod ? 0.153 : 0
  const side = dust ? brass : m.trim
  const z = -3.16
  g.loft(
    m.panel,
    [
      [-11.037, 0.313, 0.561, c, -0.539],
      [-9.2, 0.818, 0.774, c, -0.284],
      [-4.491, 0.584, 0.689, c, 0.112],
      [6.201, 0.649, 0.711, c, 0.156],
      [9.229, 0.827, 0.771, c, -0.235],
      [11.286, 0.396, 0.536, c, -0.58],
    ],
    [0, 10.342, z],
  )
  for (const s of signs) {
    const x = s * 9.914
    const center: V = [x, 0, z]
    if (fine) {
      shoe(q, x, z, 2.568, 2.943, 0.585, grade)
      shoe(q, s * 9.72, 1.284, 1.72, 1.72, 0.389, grade)
    }
    g.loft(
      m.frame,
      [
        [fine ? 0.498 : 0.017, 0.871, 0.798, c],
        [4.817, 0.624, 0.535, c, 0, s * 0.173],
        [7.303, 0.682, 0.679, c, 0, -s * 0.118],
        [9.986, 0.773, 0.832, c, 0, -s * 0.685],
      ],
      center,
      upright,
    )
    g.beam(m.panel, [s * 10.051, 5.06, z], [s * 6.072, 10.072, z], 0.695, 0.933, fine ? 0.093 : 0)
    g.loft(
      m.inlay,
      [
        [fine ? 0.34 : 0.023, 0.532, 0.482, c, 4.444, -s * 0.194],
        [5.683, 0.403, 0.317, c, 4.444, -s * 0.194],
        [7.089, 0.415, 0.461, c, 4.444, -s * 0.194],
      ],
      center,
      upright,
    )
    g.beam(side, [s * 9.781, 6.955, 1.284], [s * 9.301, 9.773, z], 0.428, 0.574, fine ? 0.085 : 0)
    const pole = s * 9.229
    if (!lod) {
      if (s === 1) g.box(side, [pole, 11.65, z], [0.227, 1.5, 0.218])
      continue
    }
    g.box(side, [s * 9.872, 6.959, -0.938], [0.572, 0.462, 4.51], fine ? 0.062 : 0)
    g.box(m.accent, [s * 10.06, 4.729, z], [1.226, 0.663, 1.392], fine ? 0.082 : 0)
    // Strike finial with a bonded run to the outer edge of each column.
    const tip = s === 1 ? 12.4 : 12.107
    g.pipe(side, [pole, 10.69, z], [pole, tip, z], 0.191, fine ? 11 : 5, 0.033)
    if (!fine) continue
    g.band(liner, [pole, 10.906, z], -0.127, 0.154, 0.259, 0, 0.031, 10, upright)
    const lead: V[] = [
      [pole, 11.003, z],
      [s * 10.839, 10.12, z],
      [s * 10.898, 7.315, z],
      [s * 10.758, 4.163, z],
      [s * 10.79, 0.431, z],
    ]
    formedTube(g, brass, lead, 0.028, 0.126)
    for (const [y, u] of [
      [7.336, 10.892],
      [4.136, 10.757],
      [1.346, 10.789],
    ]) {
      g.box(m.trim, [s * (u - 0.249), y, z], [0.596, 0.148, 0.136])
    }
    // Bearing flanges follow the skew cuts at the knee. The tension ties
    // continue to the upper shoe rather than stopping above the beam.
    for (const k of signs) {
      g.beam(side, [s * 9.731, 5.083, z + k * 0.454], [s * 5.882, 9.96, z + k * 0.454], 0.17, 0.157)
      g.beam(
        body,
        [s * 9.718, 5.219, 1.286 + k * 0.239],
        [s * 8.233, 6.991, 1.286 + k * 0.239],
        0.292,
        0.182,
        0.034,
      )
      g.box(m.trim, [s * 9.722 + k * 0.232, 2.714, 1.756], [0.072, 4.612, 0.165], 0.018)
    }
    g.loft(
      m.panel,
      [
        [0.377, 0.577, 0.542, 0.128],
        [1.412, 0.532, 0.461, 0.126],
      ],
      [s * 9.72, 0, 1.284],
      upright,
    )
    for (const k of signs) pinhead(q, [s * 9.72 + k * 0.313, 1.09, 1.83], front, 0.052)
    g.box(m.accent, [s * 9.72, 5.58, 1.284], [0.747, 0.318, 0.939], 0.032)
    g.box(m.frame, [s * 9.72, 5.611, 1.742], [0.48, 0.137, 0.108], 0.021)
    g.box(m.glow, [s * 9.72, 5.607, 1.796], [0.348, 0.063, 0.013])
    g.box(m.inlay, [s * 7.096, 9.357, z + 0.658], [1.532, 0.132, 0.255])
    for (const k of signs) g.box(dock, [s * 7.096 + k * 0.603, 9.556, z + 0.615], [0.097, 0.457, 0.137])
    strip(q, s * 7.096, 9.28, z + 0.658, 1.351, m.glow)
  }
  if (!lod) return
  const header: V = [-0.686, 9.853, z]
  g.box(body, header, [0.655, 0.584, 3.814], fine ? 0.119 : 0)
  if (!fine) return
  for (const k of signs) {
    g.beam(side, [-0.686, 10.101, z + k * 0.466], [-0.686, 9.943, z + k * 1.664], 0.173, 0.241, 0.027)
    g.beam(m.inlay, [-8.148, 9.903, z + k * 0.691], [-4.31, 10.272, z + k * 0.691], 0.452, 0.117, 0.028)
    g.beam(m.inlay, [-4.31, 10.272, z + k * 0.691], [6.307, 10.301, z + k * 0.691], 0.455, 0.119, 0.029)
    g.beam(m.inlay, [6.307, 10.301, z + k * 0.691], [8.623, 10.012, z + k * 0.691], 0.458, 0.124, 0.03)
  }
}

// Segmented screen and paired sliding leaves. An open maintenance aisle
// runs behind them directly beneath the hook. The path on the public side
// remains level and unobstructed all the way to the houses.
function fence(q: Court) {
  const { g, m, fine, lod } = q
  if (!lod) return
  const z = 2.332
  // Insulating rear baffle above the cable pits. The side returns bury
  // their ends into both pier shoes and close against the gate posts.
  g.box(m.frame, [0, 0.952, -6.537], [17.75, 1.859, 0.122])
  if (fine) {
    g.box(m.trim, [0, 1.884, -6.537], [17.88, 0.092, 0.234])
    for (let i = -4; i <= 4; i++) {
      g.box(m.inlay, [i * 1.968, 0.939, -6.549], [0.119, 1.826, 0.216])
      g.box(m.panel, [i * 1.968, 0.974, -6.591], [1.826, 1.469, 0.108])
    }
  }
  for (const k of signs) {
    const at = (x: number, z: number): V => [k * x, 0.943, z]
    const returnPath = [at(8.804, -6.537), at(10.282, -4.947), at(10.305, -3.404)]
    g.beam(m.inlay, returnPath[0], returnPath[1], 1.838, 0.139)
    g.beam(m.inlay, returnPath[1], returnPath[2], 1.835, 0.194)
    g.beam(m.inlay, at(10.306, -2.815), at(9.808, 1.281), 1.821, 0.136)
    if (fine) {
      g.box(m.trim, returnPath[1], [0.192, 1.852, 0.237])
      for (let j = 0; j < 7; j++) {
        const u = j / 6
        g.box(m.trim, at(10.26 - u * 0.355, -2.13 + u * 2.847), [0.264, 1.792, 0.091])
      }
    }
    const span = 6.792
    const x = k * 6.247
    g.box(m.inlay, [x, 0.33, z], [span, 0.624, 0.31], fine ? 0.073 : 0)
    g.box(m.trim, [x, 1.368, z], [span, 0.104, 0.11], q.cut)
    for (const j of signs) g.box(body, [x + j * 3.344, 0.731, z], [0.143, 1.423, 0.162], q.cut)
    g.box(m.frame, [k * 1.462, 0.73, z - 0.081], [2.807, 1.366, 0.134], q.cut)
    if (!fine) continue
    for (let i = -12; i <= 12; i++) {
      const a = x + i * 0.262
      g.beam(m.trim, [a - 0.089, 0.594, z], [a + 0.089, 1.359, z], 0.053, 0.079)
    }
    g.box(m.trim, [x, 0.884, z - 0.045], [span - 0.101, 0.045, 0.078])
    g.box(m.tread, [k * 1.451, 0.047, z - 0.081], [2.86, 0.026, 0.198])
    const a = k * 1.462
    g.box(m.inlay, [a, 0.819, z - 0.009], [2.63, 1.017, 0.036], 0.009)
    for (const i of [-1, 0, 1]) {
      g.box(m.trim, [a + i * 0.857, 0.786, z + 0.021], [0.081, 1.082, 0.051], 0.012)
    }
    tag(q, [a - k * 0.516, 0.989, z + 0.013], front, 0.531, k === 1 ? 'warning' : 'isolation')
    formedTube(
      g,
      step,
      [
        [k * 0.212, 0.826, z],
        [k * 0.212, 0.826, z + 0.131],
        [k * 0.212, 1.184, z + 0.131],
        [k * 0.212, 1.184, z],
      ],
      0.022,
      0.059,
    )
    const end = x + k * 3.344
    formedTube(
      g,
      dock,
      [
        [end, 1.374, z],
        [end, 1.374, 1.626],
        [end, 0.164, 1.626],
      ],
      0.039,
      0.132,
    )
  }
}

export function electrical(q: Court) {
  apron(
    q,
    [
      [-11.993, -5.589],
      [-10.714, -7],
      [8.981, -7],
      [11.949, -5.281],
      [12, 2.883],
      [9.186, 6.225],
      [-5.31, 7],
      [-10.902, 5.404],
      [-12, 3.542],
    ],
    true,
  )
  portal(q)
  receiving(q)
  hoist(q)
  fence(q)
}
