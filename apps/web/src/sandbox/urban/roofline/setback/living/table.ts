import { Y, Z, type V } from '../../../../vessel/geometry'
import { formedTube } from '../../../../port/metalwork'
import { tile } from '../../../../port/kit'
import {
  bronze,
  milk,
  oak,
  signs,
  zinc,
  seal,
  warm,
  down,
  install,
} from '../../../commons/district'
import {
  fold,
  cup,
  landing,
  task,
  herbs,
  pond,
  coal,
  kelp,
  vertical,
  canvas,
  teak,
} from './joinery'
import { pillow } from './soft'
import { bouquet } from './foliage'
import type { Terrace } from '../lot'

// The private host's galley is open on three sides. Its flue rises
// through the low half of the roof, never through the skylight.
function galley(s: Terrace, x: number, z: number, w: number) {
  const { d } = s
  const { ice, dry, p, g, t, box, fine } = d
  const metal = ice ? zinc : bronze
  const l = x - w * 0.5,
    r = x + w * 0.5
  const back = z - 0.873
  const shell = dry ? d.clay : ice ? milk : p.frame
  fold(
    d,
    l,
    r,
    [
      [back, 2.341],
      [back, 3.149],
      [z - 0.282, 3.301],
      [z + 0.424, 3.133],
      [z + 1.276, 2.652],
      [z + 1.293, 2.38],
    ],
    [d.p.flank, metal, pond, shell, p.rib],
    p.frame,
    d.mid ? d.iron : undefined,
  )
  const chimney = x + w * 0.176
  const side = chimney - 0.614
  fold(
    d,
    side,
    side + 1.221,
    [
      [z - 0.771, 0],
      [z - 0.771, 3.702],
      [z - 0.342, 3.702],
      [z - 0.342, 0],
    ],
    [d.iron, metal, d.shadow],
    p.trim,
  )
  if (!d.mid) return
  box(d.iron, chimney, 3.682, z - 0.561, 1.393, 0.181, 0.619)
  box(d.concrete, x, 1.258, z - 0.626, w - 0.283, 2.541, 0.332)
  // Service island with a removable front and a hot slate worktop.
  box(d.clay, x, 0.472, z + 0.115, w - 0.283, 0.914, 1.109)
  box(d.trellis, x, 0.971, z + 0.122, w - 0.061, 0.119, 1.233, fine ? 0.039 : 0)
  const range = ice ? p.flank : d.dry ? bronze : zinc
  const sink = x - 0.26 * w
  const plaque = x + 0.264 * w
  box(seal, sink, 1.051, z + 0.184, 0.867, 0.083, 0.631)
  box(range, sink, 1.095, z + 0.184, 0.734, 0.044, 0.498)
  box(coal, plaque, 1.044, z + 0.174, 1.263, 0.073, 0.697)
  fold(
    d,
    plaque - 0.831,
    plaque + 0.831,
    [
      [z - 0.476, 1.891],
      [z - 0.476, 2.411],
      [z + 0.032, 2.411],
      [z + 0.458, 2.107],
      [z + 0.458, 1.891],
    ],
    [seal, d.iron, metal, p.rib],
    p.frame,
    d.iron,
  )
  task(d, plaque, 1.892, z + 0.297, 1.374)
  for (const k of signs) {
    const a = x + k * (w * 0.5 - 0.198)
    t.beam(metal, [a, 0.977, z - 0.191], [a, 2.449, z + 0.947], 0.136, 0.169)
    if (fine) t.beam(d.p.frame, [a, 2.156, z + 0.681], [a, 2.415, z + 0.154], 0.077, 0.089)
  }
  box(d.iron, x, 2.389, z + 1.094, w - 0.137, 0.14, 0.181)
  task(d, sink, 2.318, z + 1.094, 1.053)
  if (!fine) return
  for (let i = 0; i < 4; i++) {
    const u = x + (w - 0.463) * ((i + 0.5) / 4 - 0.5)
    box(d.dry ? oak : p.trim, u, 0.451, z + 0.678, (w - 0.491) * 0.25, 0.691, 0.057, 0.024)
    box(zinc, u, 0.688, z + 0.732, 0.317, 0.035, 0.069, 0.012)
  }
  for (const k of signs) {
    const u = plaque + k * 0.267
    t.pipe(seal, [u, 1.072, z + 0.23], [u, 1.098, z + 0.23], 0.181, 13)
    t.pipe(zinc, [u, 1.097, z + 0.23], [u, 1.112, z + 0.23], 0.144, 13)
    t.pipe(metal, [u, 0.806, z + 0.705], [u, 0.806, z + 0.783], 0.042, 8)
  }
  for (let i = 0; i < 4; i++) {
    const u = chimney - 0.48 + i * 0.312
    box(seal, u, 3.472, z - 0.337, 0.242, 0.223, 0.045)
    box(zinc, u, 3.51, z - 0.301, 0.236, 0.041, 0.056)
  }
  g.sheet(
    tile.vent,
    0xb3aea4,
    [
      [plaque - 0.584, 1.882, z - 0.381],
      [plaque + 0.584, 1.882, z - 0.381],
      [plaque + 0.584, 1.882, z + 0.184],
      [plaque - 0.584, 1.882, z + 0.184],
    ],
    down,
  )
  formedTube(
    t,
    zinc,
    [
      [sink, 1.003, z - 0.232],
      [sink, 1.456, z - 0.232],
      [sink, 1.456, z + 0.081],
      [sink, 1.312, z + 0.081],
    ],
    0.028,
    0.077,
    8,
  )
  for (const k of signs)
    t.pipe(
      bronze,
      [sink + k * 0.132, 1.028, z - 0.261],
      [sink + k * 0.132, 1.131, z - 0.261],
      0.045,
      9,
    )
  d.flat(warm, x, 1.832, z - 0.448, w * 0.247, 0.065)
  cup(d, x, 1.033, z + 0.171, milk)
}

function dining(s: Terrace, x: number, v: number, len: number) {
  const { d } = s
  const { t, fine, box } = d
  const rear = v - 0.887
  const n = Math.max(1, Math.floor((len - 0.879) / 1.116))
  const pitch = (len - 0.839) / n
  const measure = (j: number) => x + pitch * (j + 0.5 - 0.5 * n)
  // Supported along the wall side. Loose stools can be drawn up to
  // the view side or moved out for a wheelchair.
  box(d.trellis, x, 0.414, rear, len - 0.562, 0.101, 0.493, fine ? 0.036 : 0)
  const supports = Math.max(1, Math.ceil(len / 3.478))
  for (let j = 0; j <= supports; j++) {
    const u = x + (len - 1.037) * (j / supports - 0.5)
    t.beam(d.iron, [u, 0.026, rear - 0.172], [u, 0.401, rear - 0.023], 0.145, 0.132)
    t.beam(d.iron, [u, 0.026, rear + 0.175], [u, 0.401, rear - 0.023], 0.151, 0.126)
    if (fine) {
      box(seal, u, 0.066, rear, 0.206, 0.069, 0.457)
      t.beam(d.iron, [u, 0.342, rear - 0.107], [u, 0.937, rear - 0.281], 0.084, 0.078)
    }
    // A long slab also needs intermediate load paths.
    if (j === 0 || j === supports) continue
    for (const k of signs)
      t.beam(d.iron, [u, 0.031, v + 0.412 * k], [u, 0.748, v + 0.171 * k], 0.12, 0.107)
  }
  if (fine) {
    box(teak, x, 0.864, rear - 0.268, len - 0.83, 0.174, 0.088, 0.034)
    box(d.iron, x, 0.717, v + 0.469, len - 0.357, 0.085, 0.122)
    task(d, x, 0.681, v + 0.481, len - 0.581)
  }
  for (let j = 0; j < n; j++) {
    const u = measure(j)
    if (fine) {
      pillow(d, canvas, u, 0.514, rear, pitch - 0.027, 0.122, 0.457, 0.014)
      if (j % 4 === 3)
        pillow(d, d.accent, u + 0.132, 0.708, rear - 0.141, 0.402, 0.124, 0.396, 1.187)
    }
    if (n > 5 && j === n - 3) continue
    const turn = [0.07, 0.204, -0.121, -0.189, 0.043][j % 5]
    const row = v + [0.942, 0.871, 0.806, 1.039, 0.858][j % 5]
    install(d, u, row, Math.cos(turn), Math.sin(turn), () => {
      if (!fine) {
        box(d.iron, 0, 0.237, 0, 0.253, 0.461, 0.313)
        box(d.accent, 0, 0.459, 0, 0.54, 0.129, 0.423)
        return
      }
      pillow(d, j === 2 ? teak : d.accent, 0, 0.46, 0, 0.552, 0.122, 0.428, 0, canvas)
      for (const k of signs) {
        const right = k * 0.224
        const front: V = [right, 0.048, 0.17]
        const back: V = [right, 0.048, -0.189]
        const top: V = [right * 0.618, 0.412, 0]
        t.pipe(zinc, front, top, 0.029, 6)
        t.pipe(zinc, back, top, 0.029, 6)
        t.beam(seal, back, front, 0.036, 0.073)
      }
      t.beam(bronze, [-0.167, 0.406, 0], [0.167, 0.406, 0], 0.047, 0.217)
    })
  }
  if (!fine) return
  for (const k of signs)
    for (let j = 0; j < n; j++) {
      if ((j + k) % 3 !== 0 || (k === 1 && j === n - 3)) continue
      const u = measure(j)
      const z = v + 0.306 * k
      t.turn(
        milk,
        [u, 0.861, z],
        [
          [0, 0.089],
          [0.016, 0.105],
          [0.046, 0.151],
          [0.046, 0.136],
          [0.021, 0.082],
          [0.021, 0],
        ],
        12,
        vertical,
      )
      t.pipe(zinc, [u - 0.183, 0.871, z - 0.112], [u - 0.165, 0.871, z + 0.121], 0.008, 6)
      cup(d, u + 0.247, 0.864, v + 0.175 * k, kelp)
    }
  const vase = measure(Math.floor(n * 0.523)) - 0.25 * pitch
  t.turn(
    pond,
    [vase, 0.863, v],
    [
      [0, 0.086],
      [0.077, 0.131],
      [0.183, 0.084],
      [0.262, 0.04],
      [0.262, 0.027],
    ],
    12,
    vertical,
  )
  bouquet(d, vase, v)
}

export function table(s: Terrace) {
  const { a, r, d, width, depth } = s
  const { t, p, box, fine, ice, dry } = d
  const l = Math.max(0.385 - a, -12.741)
  const span = Math.min(5.741, width * 0.421)
  const kitchen = l + span * 0.5
  const z = -r + Math.min(depth * 0.402, 2.65)
  const start = l + span + 1.281
  const len = Math.min(10.71, a - start - 0.511)
  const x = start + 0.5 * len
  const v = z + Math.min(0.624, depth * 0.077)
  const step = Math.min(2.923, depth - 0.401)
  galley(s, kitchen, z, span)
  const stripe = dry ? oak : d.p.flank
  const low = v - step * 0.5,
    high = v + step * 0.5
  if (!d.mid) {
    t.face(
      [
        [start, 2.571, low],
        [start + len, 2.571, low],
        [start + len, 2.939, high],
        [start, 2.939, high],
      ],
      stripe,
      Y,
    )
    for (const k of signs) {
      const u = x + (len * 0.5 - 0.21) * k
      t.face(
        [
          [u - 0.107, 0, low + 0.171],
          [u + 0.107, 0.017, low + 0.171],
          [u, 2.653, low + 0.171],
        ],
        p.frame,
        Z,
      )
    }
    return
  }
  landing(
    d,
    d.deck,
    l - 0.144,
    start + len + 0.274,
    Math.min(low, z - 0.822) - 0.086,
    Math.min(r - 0.028, high + 0.153),
    0.524,
  )
  // The table's roof is carried by two inclined crutches. Trellis
  // spacing is tighter in hot sun and sealed against ice on the tundra.
  fold(
    d,
    start - 0.251,
    start + len + 0.251,
    [
      [low, 2.409],
      [low, 2.578],
      [high - 0.448, 2.941],
      [high, 2.871],
      [high, 2.755],
    ],
    [p.frame, ice ? milk : dry ? stripe : pond, bronze, p.rib],
    p.frame,
    d.iron,
  )
  for (const k of signs) {
    const u = x + k * (len * 0.5 - 0.172)
    const foot = low + 0.147
    t.beam(d.iron, [u, 0.044, foot], [u, 2.536, foot + 0.207], 0.168, 0.171)
    t.beam(d.trellis, [u, 1.929, foot + 0.157], [u, 2.763, high - 0.516], 0.188, 0.142)
    box(p.flank, u, 0.122, foot, 0.317, 0.232, 0.318)
    box(d.iron, u, 0.399, v, 0.206, 0.758, 0.871)
  }
  box(dry ? milk : oak, x, 0.802, v, len - 0.087, 0.126, 1.118, fine ? 0.058 : 0)
  box(p.frame, x, 2.621, v + 0.081, len - 0.283, 0.151, 0.264)
  task(d, x, 2.548, v + 0.081, Math.min(len - 0.697, 3.639))
  dining(s, x, v, len)
  if (fine) {
    const m = Math.ceil(len / (dry ? 0.588 : 1.377))
    for (let j = 0; j <= m; j++) {
      const u = x + (len + 0.196) * (j / m - 0.5)
      t.beam(ice ? zinc : bronze, [u, 2.583, low], [u, 2.955, high - 0.44], 0.116, 0.088)
    }
    t.beam(zinc, [start - 0.173, 2.841, high], [start + len + 0.173, 2.841, high], 0.079, 0.179)
  }
  if (a - start - len > 4.661) herbs(d, start + len + 2.643, v, 3.566)
  if (a - start - len > 10.723) brewhouse(s, a - 3.517, v)
}

// A twin tea urn at the far end of the longest guest terraces. The
// insulated feed runs from behind the counter to each tapered crown.
function brewhouse(s: Terrace, x: number, z: number) {
  const { d } = s
  const { box, p, t, dry, fine } = d
  const side = dry ? bronze : zinc
  fold(
    d,
    x - 2.129,
    x + 2.129,
    [
      [z - 0.777, 0],
      [z - 0.777, 0.831],
      [z - 0.539, 0.974],
      [z + 0.551, 0.974],
      [z + 0.669, 0.766],
      [z + 0.669, 0],
    ],
    [p.frame, d.trellis, d.clay, p.flank, p.frame],
    d.shadow,
  )
  box(d.iron, x, 1.017, z, 4.362, 0.117, 1.463, fine ? 0.038 : 0)
  box(d.trellis, x, 2.217, z - 0.614, 4.007, 2.445, 0.191)
  box(p.shell, x, 3.417, z - 0.068, 4.458, 0.223, 1.669, fine ? 0.068 : 0)
  task(d, x, 3.311, z + 0.495, 2.181)
  for (const k of signs) {
    const u = x + 0.688 * k
    t.turn(
      side,
      [u, 0, z],
      [
        [1.043, 0.28],
        [1.327, 0.36],
        [2.063, 0.367],
        [2.337, 0.109],
        [2.337, 0],
      ],
      fine ? 14 : 6,
      vertical,
    )
    if (!fine) continue
    const a = x + k * 1.891
    t.beam(d.iron, [a, 2.317, z - 0.578], [a, 3.351, z + 0.629], 0.153, 0.162)
    t.pipe(seal, [u, 1.346, z + 0.284], [u, 1.346, z + 0.558], 0.052, 8)
    t.pipe(zinc, [u, 1.458, z + 0.53], [u, 1.253, z + 0.53], 0.044, 8)
    t.pipe(d.iron, [u, 1.036, z + 0.496], [u, 1.089, z + 0.496], 0.189, 9)
    cup(d, u, 1.087, z + 0.49, milk)
    formedTube(
      t,
      bronze,
      [
        [u, 2.157, z],
        [u, 2.737, z],
        [u, 2.737, z - 0.596],
      ],
      0.059,
      0.143,
      9,
    )
    for (const y of [1.418, 1.986])
      t.band(zinc, [u, 0, z], y, y + 0.051, 0.382, 0.343, 0, 15, vertical)
  }
}
