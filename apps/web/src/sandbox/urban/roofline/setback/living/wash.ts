import { type V, type Coating, Y, Z, tau } from '../../../../vessel/geometry'
import { tile } from '../../../../port/kit'
import { metal } from '../../../../port/metalwork'
import { zinc, seal, bronze, signs, milk, oak, warm, install } from '../../../commons/district'
import { pond, canvas, kelp, task, fold, landing, shoe, vertical, radial, oxblood } from './joinery'
import { pillow } from './soft'
import type { Terrace } from '../lot'

// A pair of recessed wash drums at one end of the terrace and
// a trough for the workers who have come in from the kilns.
function washhouse(s: Terrace, l: number, r: number, z: number) {
  const { d } = s
  const { box, t, p, mid, ice, fine } = d
  const x = (r + l) * 0.5,
    w = r - l
  const back = z - 0.857
  const cap = ice ? p.shell : p.flank
  fold(
    d,
    l,
    r,
    [
      [back, 0.003],
      [back, 3.237],
      [z - 0.193, 3.468],
      [z + 0.776, 3.127],
      [z + 1.113, 2.821],
      [z + 1.113, 2.647],
    ],
    [p.frame, d.accent, cap, zinc, d.iron],
    p.trim,
  )
  if (!mid) return
  const v = z + 0.287
  box(d.iron, x, 1.359, back + 0.124, w - 0.023, 2.75, 0.301)
  t.face(
    [
      [l, 2.647, z + 1.113],
      [r, 2.647, z + 1.113],
      [r, 2.647, back],
      [l, 2.647, back],
    ],
    p.frame,
    [0, -1, 0],
  )
  box(p.rib, x, 0.571, z - 0.086, w - 0.163, 1.142, 0.937, fine ? 0.058 : 0)
  box(d.trellis, x, 1.19, z - 0.078, w + 0.131, 0.148, 1.067, fine ? 0.049 : 0)
  for (const k of signs) {
    const u = x + k * w * 0.43
    t.beam(p.trim, [u, 1.137, z - 0.155], [u, 2.721, z + 0.344], 0.141, 0.153)
  }
  const drum = fine ? 14 : 7
  for (let j = 0; j < 2; j++) {
    const u = l + 0.586 + j * 0.873
    t.pipe(zinc, [u, 0.575, v], [u, 0.575, v + 0.132], 0.364, drum, 0.338)
    t.pipe(pond, [u, 0.575, v + 0.122], [u, 0.575, v + 0.189], 0.291, drum, 0.251)
    if (!fine) continue
    box(seal, u, 0.984, v + 0.102, 0.595, 0.113, 0.072)
    d.flat(warm, u + 0.106, 1.006, v + 0.141, 0.241, 0.033)
    for (let i = 0; i < 3; i++)
      t.pipe(
        bronze,
        [u - 0.211 + 0.073 * i, 0.979, v + 0.102],
        [u - 0.211 + 0.073 * i, 0.979, v + 0.168],
        0.024,
        7,
      )
    box(d.p.trim, u + 0.288, 0.573, v + 0.184, 0.063, 0.232, 0.081, 0.02)
  }
  const trough = r - 0.878
  if (w > 3.553) {
    box(ice ? seal : d.iron, trough, 1.286, z, 1.037, 0.086, 0.544)
    box(zinc, trough, 1.341, z, 0.926, 0.048, 0.458)
    if (fine) {
      for (const k of signs) {
        const u = trough + 0.198 * k
        t.pipe(bronze, [u, 1.154, z - 0.367], [u, 1.687, z - 0.367], 0.04, 9)
        t.pipe(bronze, [u, 1.668, z - 0.383], [u, 1.668, z + 0.008], 0.043, 9)
      }
    }
  }
  if (fine) {
    const v = back + 0.309
    box(oak, x, 2.071, v, w - 0.257, 0.087, 0.398, 0.026)
    for (const j of [0, 1, 2, 3]) {
      const u = l + 0.431 + 0.274 * j
      t.pipe(j % 2 ? oxblood : milk, [u, 2.098, v], [u, 2.363, v], 0.086, 10)
      t.pipe(d.iron, [u, 2.343, v], [u, 2.411, v], 0.062, 10)
    }
    const a = r - 0.846,
      b = 0.461
    box(d.iron, a, 2.365, v - 0.034, 1.028, 0.417, 0.061)
    d.g.sheet(
      tile.vent,
      0x9fa9a8,
      [
        [a - b, 2.549, v],
        [a + b, 2.549, v],
        [a + b, 2.181, v],
        [a - b, 2.181, v],
      ],
      Z,
    )
  }
  task(d, x, 2.643, z + 0.667, w * 0.764)
}

// Pegs hang from the load line. Each folded sheet follows its actual
// sag and opens further toward the weighted hem. The front and hanging
// return are different surfaces, so the fold reads from both sides.
const indigo = metal.grit(0x4d6276)
const flax = metal.grit(0xeee6cf)
const madder = metal.grit(0x9c5640)
function sheets(s: Terrace, l: number, r: number, z: number, bay: number) {
  const { d } = s
  const { t, fine, box, dry, ice } = d
  const span = r - l
  const count = Math.max(1, Math.floor((span - 0.367) / 1.302))
  const pitch = (span - 0.367) / count
  const top = (u: number) => 2.451 - 0.181 * (1 - ((2 * (u - l)) / span - 1) ** 2)
  const n = fine ? 9 : 3
  for (let j = 0; j < n; j++) {
    const x = l + (j * span) / n,
      end = l + ((j + 1) * span) / n
    t.beam(zinc, [x, top(x), z], [end, top(end), z], 0.037, 0.037)
  }
  const cloths = [flax, indigo, canvas, kelp, flax, madder]
  for (let j = 0; j < count; j++) {
    const key = j + bay * 5 + d.role
    const start = l + 0.183 + (j + 0.062) * pitch
    const width = pitch * [0.509, 0.858, 0.881, 0.447, 0.639][key % 5]
    const tall = [1.073, 1.729, 1.692, 0.769, 1.279][key % 5]
    const point = (u: number, k: number, returnFold: boolean): V => {
      const x = start + width * u
      const curl =
        0.082 * Math.sin(2.21 * tau * u + 0.77 * key) + 0.037 * Math.sin(4.57 * tau * u + j)
      return [
        x + 0.061 * k,
        top(x) + 0.012 - (tall - (returnFold ? 0.173 : 0)) * k + 0.048 * k * Math.cos(tau * u),
        z +
          (returnFold ? -0.024 : 0.028) +
          (dry ? 0.427 : ice ? 0.102 : 0.284) * k * k +
          (k + 0.07) * curl,
      ]
    }
    const n = fine ? 9 : 3,
      h = fine ? 4 : 1
    const cloth = cloths[key % cloths.length]
    for (const turn of [false, true]) {
      const direction: V = [0, 0, turn ? -1 : 1]
      for (let i = 0; i < n; i++) {
        const u = i / n,
          v = (i + 1) / n
        if (!turn)
          t.face(
            [point(u, 0, false), point(v, 0, false), point(v, 0, true), point(u, 0, true)],
            cloth,
            Y,
          )
        for (let k = 0; k < h; k++) {
          const a = fine ? [0, 0.215, 0.571, 0.963][k] : 0,
            b = fine ? [0.215, 0.571, 0.963, 1][k] : 1
          const p = point(u, a, turn),
            q = point(v, a, turn),
            r = point(u, b, turn),
            s = point(v, b, turn)
          const hem =
            fine && k === h - 1 && key % 3 !== 1 ? (cloth === flax ? indigo : flax) : cloth
          t.face([p, q, s], hem, direction)
          t.face([p, s, r], hem, direction)
        }
      }
    }
    if (fine) {
      for (const k of [0.074, 0.927]) {
        const u = start + k * width
        box(oak, u, top(u) + 0.011, z, 0.057, 0.141, 0.099, 0.014)
      }
    }
  }
}

function linen(s: Terrace, x: number, y: number, z: number, heading: number, m: Coating) {
  const { d } = s
  install(d, x, z, Math.cos(heading), Math.sin(heading), () => {
    pillow(d, m, 0, y + 0.051, 0, 0.619, 0.106, 0.434, 0, m === flax ? canvas : flax)
    // Contrast woven tape follows the actual rounded fold.
    const marks = [
      [-0.187, 0.106],
      [-0.216, 0.073],
      [-0.219, 0.039],
      [-0.187, -0.002],
    ]
    for (const side of signs)
      for (let i = 0; i < 3; i++) {
        const pt = (k: number, x: number): V => [x, y + marks[k][1], side * marks[k][0]]
        d.t.face(
          [pt(i, 0.19), pt(i, 0.232), pt(i + 1, 0.232), pt(i + 1, 0.19)],
          m === flax ? indigo : flax,
          [0, 1 - i, -side],
        )
      }
    d.box(m === flax ? indigo : flax, 0.211, y + 0.106, 0, 0.042, 0.004, 0.37)
  })
}

function foldingTable(s: Terrace, x: number, z: number, w: number) {
  const { d } = s
  const { box, t, fine, p } = d
  const step = w * 0.366
  box(oak, x, 0.987, z, w, 0.092, 0.974, fine ? 0.031 : 0)
  box(d.iron, x, 0.918, z, w - 0.117, 0.064, 0.914)
  box(p.trim, x, 0.275, z, w - 0.29, 0.061, 0.704)
  for (const side of signs) {
    const u = x + side * step
    for (const k of signs) {
      const v = z + 0.289 * k
      t.beam(zinc, [u + side * 0.087, 0.002, v], [u, 0.913, v - 0.124 * k], 0.068, 0.071)
      if (!fine) continue
      box(seal, u + side * 0.087, 0.036, v, 0.092, 0.082, 0.139, 0.016)
      t.beam(d.iron, [u, 0.574, v - 0.061 * k], [u - side * 0.387, 0.923, v], 0.056)
    }
    t.beam(bronze, [u, 0.867, z - 0.371], [u, 0.867, z + 0.371], 0.081, 0.084)
  }
  if (!fine) return
  task(d, x, 0.887, z + 0.312, w * 0.529)
  const bowl: V = [x - step + 0.325, 1.032, z]
  t.turn(
    d.trellis,
    bowl,
    [
      [0, 0.254],
      [0.049, 0.279],
      [0.398, 0.38],
      [0.428, 0.376],
      [0.428, 0.344],
      [0.083, 0.247],
      [0.083, 0],
    ],
    14,
    vertical,
  )
  t.turn(
    zinc,
    bowl,
    [
      [0.409, 0.379],
      [0.428, 0.388],
      [0.441, 0.378],
      [0.441, 0.342],
    ],
    14,
    vertical,
  )
  for (let j = 0; j < 12; j++) {
    const k = (tau * j) / 12
    t.beam(
      d.iron,
      radial(bowl[0], z, 0.274, k, 1.073),
      radial(bowl[0], z, 0.379, k, 1.453),
      0.023,
      0.031,
    )
  }
  for (const side of signs) {
    const u = bowl[0] + side * 0.37
    t.beam(oak, [u, 1.358, z - 0.139], [u, 1.358, z + 0.139], 0.037, 0.065)
    for (const k of signs)
      t.beam(zinc, [u, 1.358, z + 0.126 * k], [u - 0.071 * side, 1.266, z + 0.126 * k], 0.024)
  }
  pillow(d, indigo, bowl[0], 1.305, z, 0.499, 0.401, 0.499, 0.13)
  pillow(d, flax, bowl[0] - 0.079, 1.477, z - 0.047, 0.483, 0.134, 0.379, 0.424)
  linen(s, x - 0.109, 1.032, z - 0.097, 0.086, indigo)
  linen(s, x - 0.075, 1.135, z - 0.108, -0.094, flax)
  linen(s, x + 0.763, 1.032, z + 0.153, 0.337, canvas)
  // Rolled towels kept under the counter, with a visible ring of binding.
  for (let i = 0; i < 4; i++) {
    const u = x + 0.149 + 0.265 * i
    const m = i === 0 ? indigo : i === 2 ? madder : flax
    t.pipe(m, [u, 0.423, z - 0.269], [u, 0.423, z + 0.289], 0.123, 10)
    t.pipe(
      i === 1 ? indigo : canvas,
      [u, 0.423, z + 0.287],
      [u, 0.423, z + 0.302],
      0.084,
      10,
      0.078,
    )
    t.pipe(m, [u, 0.423, z + 0.301], [u, 0.423, z + 0.309], 0.052, 9)
  }
  const jar: V = [x + 1.477, 1.032, z - 0.134]
  t.turn(
    pond,
    jar,
    [
      [0, 0.115],
      [0.223, 0.132],
      [0.291, 0.074],
      [0.363, 0.063],
      [0.363, 0],
    ],
    12,
    vertical,
  )
  t.pipe(bronze, [jar[0], 1.357, jar[2]], [jar[0], 1.428, jar[2]], 0.071, 10)
}

export function wash(s: Terrace) {
  const { a, r, depth, d, width } = s
  const { t, box, mid, fine, ice, p } = d
  const start = 0.354 - a
  const span = Math.min(5.434, width * 0.394)
  const end = start + span
  const z = Math.min(2.263, 0.413 * depth) - r
  washhouse(s, start, end, z)
  const l = end + 0.863,
    v = z - 0.239
  const high = Math.min(a - 0.348, l + 16.516)
  const n = Math.min(3, Math.ceil((high - l) / 6.223))
  const pitch = (high - l) / n
  const line = v + 0.669
  if (!mid) {
    t.face(
      [
        [l, 2.653, v - 0.623],
        [high, 2.653, v - 0.623],
        [high, 2.899, line],
        [l, 2.899, line],
      ],
      p.rib,
      Y,
    )
    for (let i = 0; i <= n; i++) {
      const x = l + i * pitch
      t.face(
        [
          [x - 0.074, 0.013, v],
          [x + 0.074, 0.013, v],
          [x, 2.812, v],
        ],
        p.frame,
        Z,
      )
    }
    return
  }
  landing(d, d.deck, start - 0.154, high + 0.223, z - 0.913, z + 1.195, 0.366)
  fold(
    d,
    l - 0.141,
    high + 0.142,
    [
      [v - 0.662, 2.514],
      [v - 0.662, 2.732],
      [v + 0.338, 3.105],
      [line, 2.921],
      [line, 2.709],
    ],
    [p.rib, ice ? milk : pond, d.trellis, p.frame],
    d.iron,
    d.iron,
  )
  for (let j = 0; j <= n; j++) {
    const x = l + j * pitch
    box(d.iron, x, 1.392, v, 0.114, 2.772, 0.12)
    box(d.trellis, x, 2.487, v + 0.197, 0.142, 0.087, 0.921)
    if (fine) {
      shoe(d, x, v)
      t.beam(zinc, [x, 2.116, v], [x, 2.472, v + 0.548], 0.072, 0.097)
      box(seal, x, 2.436, v + 0.284, 0.203, 0.194, 0.172, 0.029)
    }
    if (j < n) {
      sheets(s, x, x + pitch, v + 0.305, j)
      const rail = v - 0.323
      box(p.frame, x + pitch * 0.5, 2.572, rail, pitch - 0.039, 0.134, 0.222)
      task(d, x + pitch * 0.5, 2.511, rail, pitch * 0.553)
    }
  }
  if (ice) box(p.glass, (l + high) / 2, 1.283, v - 0.484, high - l, 2.563, 0.139)
  if (depth > 4.52 || a - high > 5.876) {
    const x = depth > 4.52 ? (l + high) * 0.5 : high + 3.489
    const q = depth > 4.52 ? r - 1.112 : z + 0.293
    const width = Math.min(4.32, high - l)
    foldingTable(s, x, q, width)
  }
  if (a - high > 11.273) {
    // Lockers face the folding table from the far end. Separately
    // vented boot drawers sit below a slatted change bench.
    const x = a - 2.927,
      b = z - 0.515
    const w = 3.972
    box(p.frame, x, 1.207, b, w, 2.429, 0.814, fine ? 0.087 : 0)
    box(d.trellis, x, 2.492, b + 0.298, w + 0.254, 0.193, 1.616)
    box(d.shadow, x, 0.225, b + 0.712, w - 0.24, 0.465, 0.682)
    box(oak, x, 0.466, b + 0.73, w - 0.09, 0.094, 0.686, fine ? 0.036 : 0)
    task(d, x, 2.402, b + 0.821, 2.111)
    const n = 6,
      pitch = (w - 0.117) / n
    for (let i = 0; i < n; i++) {
      const u = x + pitch * (i + 0.5 - n / 2)
      box(i === 1 || i === 3 ? d.accent : p.flank, u, 1.469, b + 0.406, pitch - 0.037, 1.593, 0.029)
      if (!fine) continue
      const v = b + 0.422
      const aft = b + 1.056
      d.g.sheet(
        tile.vent,
        0x948c87,
        [
          [u - 0.183, 0.342, aft],
          [u + 0.183, 0.342, aft],
          [u + 0.183, 0.109, aft],
          [u - 0.183, 0.109, aft],
        ],
        Z,
      )
      box(zinc, u + 0.208, 1.469, b + 0.449, 0.037, 0.278, 0.041)
      for (const side of signs)
        box(seal, u + 0.208, 1.469 + 0.106 * side, b + 0.427, 0.044, 0.039, 0.052)
      for (let j = 0; j < 3; j++) box(seal, u, 1.921 + j * 0.061, v, 0.286, 0.022, 0.036)
    }
  }
}
