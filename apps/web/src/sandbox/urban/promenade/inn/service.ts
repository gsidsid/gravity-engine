import { type V, Z, X, Y } from '../../../vessel/geometry'
import { formedTube, milled } from '../../../port/metalwork'
import { slab, signs, vertical } from '../../../citykit/civic/fabrication'
import { inscription } from '../../estates/front'
import { type Yard, brass, down, steel, timber } from './yard'

// A dark, recessed lightwell keeps the canopy itself from glowing.
export function light(s: Yard, x: number, y: number, z: number, w: number) {
  const { g, m, fine } = s
  const aperture = w / 2 - 0.045
  g.box(m.frame, [x, y - 0.044, z], [w, 0.093, 0.148], fine ? 0.016 : 0)
  if (fine) {
    g.box(m.seam, [x, y - 0.094, z], [w - 0.044, 0.011, 0.113], 0.004)
    for (const k of signs)
      g.box(brass, [x + k * (w * 0.5 - 0.049), y - 0.041, z], [0.014, 0.11, 0.154], 0.003)
  }
  const b = y - (fine ? 0.101 : 0.093)
  g.face(
    [
      [x - aperture, b, z - 0.041],
      [x + aperture, b, z - 0.041],
      [x + aperture, b, z + 0.041],
      [x - aperture, b, z + 0.041],
    ],
    m.glow,
    down,
  )
}

// Frost-proof bottle filler. Two service covers, a catch tray under the
// return spout and a short shroud with the supply and lamp routed inside.
export function refill(s: Yard) {
  const { g, m, d, fine, mid } = s
  const x = 4.08
  if (!mid) {
    g.box(m.panel, [x, 0.839, 0.044], [1.12, 1.678, 0.471])
    return
  }
  const body = (paint: typeof steel, y: number, z: number, w: number, h: number, depth: number) => {
    if (fine) milled(g, paint, [x, y, z], w, h, depth, 0.045, 0.009, 3)
    else g.box(paint, [x, y, z], [w, h, depth])
  }
  body(m.frame, 0.081, 0.021, 1.04, 0.162, 0.408)
  body(m.panel, 0.86, 0.028, 1.124, 1.468, 0.446)
  body(m.frame, 1.115, 0.265, 0.791, 0.755, 0.093)
  body(d.clay, 0.751, 0.413, 0.862, 0.119, 0.647)
  body(d.clay, 1.529, 0.349, 1.136, 0.133, 0.742)
  light(s, x, 1.465, 0.611, 0.43)
  if (!fine) return
  const basin: V = [x, 0.806, 0.512]
  g.turn(
    steel,
    basin,
    [
      [0, 0.212],
      [0.025, 0.209],
      [0.029, 0.194],
      [0.009, 0.161],
    ],
    20,
    vertical,
  )
  g.turn(
    m.seam,
    basin,
    [
      [0.009, 0.161],
      [0.009, 0],
    ],
    20,
    vertical,
  )
  for (let i = -4; i <= 4; i++) {
    const a = Math.sqrt(0.158 ** 2 - (0.033 * i) ** 2)
    g.box(steel, [x, 0.821, 0.512 + 0.033 * i], [2 * a, 0.012, 0.016], 0.003)
  }
  g.pipe(brass, [x, 1.229, 0.299], [x, 1.229, 0.334], 0.061, 14)
  formedTube(
    g,
    steel,
    [
      [x, 1.229, 0.322],
      [x, 1.229, 0.512],
      [x, 1.133, 0.512],
    ],
    0.022,
    0.054,
    10,
  )
  g.turn(
    brass,
    [x, 1.114, 0.512],
    [
      [0, 0.035],
      [0.033, 0.035],
      [0.041, 0.027],
      [0.041, 0.022],
    ],
    12,
    vertical,
  )
  g.turn(
    m.seam,
    [x, 1.114, 0.512],
    [
      [0, 0.035],
      [0, 0],
    ],
    12,
    vertical,
  )
  for (const k of signs) {
    const a = x + k * 0.231
    milled(g, d.shadow, [a, 0.401, 0.254], 0.431, 0.45, 0.028, 0.029, 0.006, 2)
    milled(g, m.panel, [a, 0.401, 0.267], 0.411, 0.429, 0.017, 0.022, 0.004, 2)
    for (let j = 0; j < 4; j++) g.box(m.frame, [a, 0.274 + j * 0.024, 0.277], [0.306, 0.009, 0.006])
    g.turn(
      brass,
      [a, 0.533, 0.272],
      [
        [0, 0.018],
        [0.009, 0.018],
        [0.009, 0],
      ],
      8,
      [Z, X, Y],
    )
  }
  inscription(s.w, 'WATER', [x, 1.525, 0.722], 0.56, 0.073, m.frame)
  inscription(s.w, 'REFILL', [x, 1.344, 0.313], 0.46, 0.055, d.clay)
  const sensor = x + 0.239
  g.turn(
    brass,
    [sensor, 0.947, 0.309],
    [
      [0, 0.058],
      [0.019, 0.058],
      [0.024, 0.044],
      [0.024, 0],
    ],
    16,
    [Z, X, Y],
  )
  g.turn(
    m.signal,
    [sensor, 0.947, 0.332],
    [
      [0, 0.017],
      [0.004, 0.017],
      [0.004, 0],
    ],
    10,
    [Z, X, Y],
  )
}

function cup(s: Yard, p: V) {
  const { g, d } = s
  g.turn(
    d.clay,
    p,
    [
      [0, 0.041],
      [0.013, 0.041],
      [0.098, 0.053],
      [0.114, 0.054],
      [0.114, 0.048],
      [0.022, 0.033],
      [0.022, 0],
    ],
    12,
    vertical,
  )
  const [x, y, z] = p
  formedTube(
    g,
    d.clay,
    [
      [x + 0.042, y + 0.089, z],
      [x + 0.084, y + 0.089, z],
      [x + 0.084, y + 0.035, z],
      [x + 0.042, y + 0.035, z],
    ],
    0.008,
    0.019,
    6,
  )
}

// Twin insulated urns above a common return tray. Leave the space below
// the tap high enough for a cup. Draw the lids, gauges and pull handles
// independently of the spun body so the rolled lip catches the sun.
export function tea(s: Yard) {
  const { g, d, m, mid, fine } = s
  const x = -2.12,
    z = -1.287
  if (!mid) return
  const top = 0.916
  if (fine) {
    slab(g, m.frame, [x, 0.101, z], 1.22, 0.202, 0.588, 0.061)
    slab(g, m.panel, [x, 0.492, z], 1.382, 0.72, 0.699, 0.105)
    slab(g, d.clay, [x, 0.873, z], 1.492, 0.086, 0.789, 0.116)
    milled(g, timber, [x, 0.512, z + 0.357], 1.125, 0.496, 0.049, 0.04, 0.008, 2)
    inscription(s.w, 'TEA', [x, 0.52, z + 0.383], 0.48, 0.119, m.frame)
  } else {
    g.box(m.panel, [x, 0.458, z], [1.462, 0.916, 0.73])
  }
  for (const k of signs) {
    const a = x + k * 0.302
    const y = top + (k > 0 ? 0.716 : 0.605)
    const p: V = [a, y, z - 0.091]
    const colour = k > 0 ? m.inlay : m.trim
    if (!fine) {
      g.pipe(colour, [a, top, z - 0.091], p, 0.191, 6)
      continue
    }
    g.pipe(m.frame, [a, top, z - 0.091], [a, top + 0.163, z - 0.091], 0.169, 14)
    const base = top + 0.142 - y
    g.turn(
      colour,
      p,
      [
        [base, 0.142],
        [base + 0.024, 0.188],
        [-0.071, 0.188],
        [-0.048, 0.169],
        [-0.039, 0.14],
      ],
      20,
      vertical,
    )
    g.turn(
      brass,
      p,
      [
        [-0.046, 0.18],
        [-0.027, 0.18],
        [-0.016, 0.113],
        [0.01, 0.048],
        [0.01, 0],
      ],
      20,
      vertical,
    )
    g.pipe(m.frame, [a, y, z - 0.091], [a, y + 0.066, z - 0.091], 0.029, 10, 0.046)
    formedTube(
      g,
      brass,
      [
        [a, top + 0.269, z + 0.087],
        [a, top + 0.269, z + 0.225],
        [a, top + 0.204, z + 0.225],
      ],
      0.017,
      0.033,
      8,
    )
    g.pipe(steel, [a, top + 0.251, z + 0.18], [a, top + 0.357, z + 0.18], 0.014, 7)
    g.pipe(m.frame, [a - 0.052, top + 0.357, z + 0.18], [a + 0.052, top + 0.357, z + 0.18], 0.014, 8)
    g.box(m.seam, [a, top + 0.011, z + 0.227], [0.326, 0.022, 0.198], 0.009)
    for (let j = -3; j <= 3; j++)
      g.box(steel, [a, top + 0.024, z + 0.227 + j * 0.025], [0.29, 0.009, 0.017])
    if (k > 0) cup(s, [a, top + 0.028, z + 0.226])
    g.turn(
      m.frame,
      [a, y - 0.163, z + 0.093],
      [
        [0, 0.06],
        [0.018, 0.06],
        [0.018, 0],
      ],
      14,
      [Z, X, Y],
    )
    g.turn(
      d.clay,
      [a, y - 0.163, z + 0.111],
      [
        [0, 0.049],
        [0.003, 0.049],
        [0.003, 0],
      ],
      14,
      [Z, X, Y],
    )
    g.beam(m.frame, [a, y - 0.163, z + 0.116], [a + k * 0.023, y - 0.14, z + 0.116], 0.006)
  }
}

export function lunch(s: Yard, x: number, y: number, z: number) {
  const { g, m } = s
  const p: V = [x, y + 0.024, z]
  slab(g, m.frame, [x, y + 0.012, z], 0.617, 0.024, 0.403, 0.045)
  cup(s, [x - 0.15, p[1], z + 0.039])
  g.turn(
    steel,
    [x + 0.118, p[1], z],
    [
      [0, 0.079],
      [0.006, 0.137],
      [0.014, 0.145],
      [0.014, 0.137],
      [0.009, 0],
    ],
    16,
    vertical,
  )
  g.pipe(m.inlay, [x + 0.118, y + 0.033, z], [x + 0.118, y + 0.067, z], 0.072, 9, 0.065)
}
