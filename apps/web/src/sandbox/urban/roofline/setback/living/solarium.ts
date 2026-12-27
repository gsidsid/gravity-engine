import { type V, type Coating, Y, sub, cross, Z, unit } from '../../../../vessel/geometry'
import { formedTube, metal } from '../../../../port/metalwork'
import { bronze, milk, oak, signs, zinc, seal, warm, install } from '../../../commons/district'
import type { Terrace } from '../lot'
import { canvas, coal, cup, fold, landing, pond, shoe, task, teak } from './joinery'
import { pillow } from './soft'

const water = metal.glass(0x287883)
const foam = metal.glass(0x9dccb7)

// Upholstery ends at a real hinge. Under it the open X frame bears
// on replaceable glides. Nothing bends with the neighbouring recliner.
function recliner(s: Terrace, x: number, z: number, slope: number, towel: boolean) {
  const { d } = s
  const { t, p, box, fine } = d
  const h = [1.026, 0.792, 0.957, 0.724][slope]
  const end = z - [0.768, 0.926, 0.833, 0.954][slope]
  const finish = slope === 0 || slope === 3 ? canvas : d.ice ? p.rib : d.accent
  if (!fine) {
    fold(
      d,
      x - 0.349,
      x + 0.349,
      [
        [end, h - 0.088],
        [end + 0.068, h],
        [z - 0.186, 0.487],
        [z - 0.26, 0.386],
      ],
      [seal, finish, finish],
      d.trellis,
      seal,
    )
    fold(
      d,
      x - 0.343,
      x + 0.343,
      [
        [z - 0.217, 0.376],
        [z - 0.171, 0.474],
        [z + 0.164, 0.508],
        [z + 1.013, 0.359],
        [z + 1.014, 0.272],
      ],
      [seal, finish, finish, seal],
      d.trellis,
      d.iron,
    )
    box(d.trellis, x, 0.421, z - 0.207, 0.647, 0.109, 0.132)
    for (const k of signs) box(p.frame, x, 0.206, z + 0.145 + k * 0.323, 0.563, 0.382, 0.136)
    return
  }
  const dz = z - 0.19 - end,
    dy = h - 0.486,
    tilt = Math.atan2(dy, dz)
  pillow(
    d,
    finish,
    x,
    h - 0.044 - 0.5 * dy,
    end + 0.5 * dz,
    0.661,
    0.141,
    Math.hypot(dz, dy),
    tilt,
    seal,
  )
  pillow(d, finish, x, 0.367, z + 0.403, 0.655, 0.161, 1.227, 0.074, seal)
  pillow(
    d,
    finish,
    x,
    h - 0.044 - 0.17 * dy + 0.131 * Math.cos(tilt),
    end + 0.17 * dz + 0.131 * Math.sin(tilt),
    0.496,
    0.143,
    0.241,
    tilt,
  )
  const hinge = z - 0.206
  t.pipe(zinc, [x - 0.414, 0.422, hinge], [x + 0.414, 0.422, hinge], 0.083, 8)
  for (const k of signs) {
    const u = x + 0.337 * k
    const frame = d.dry ? teak : zinc
    t.beam(frame, [u, 0.383, hinge], [u, h - 0.029, end + 0.046], 0.086, 0.085)
    t.beam(frame, [u, 0.403, hinge], [u, 0.299, z + 1.021], 0.067, 0.062)
    t.beam(d.iron, [u, 0.083, z - 0.439], [u, 0.364, z + 0.412], 0.091, 0.073)
    t.beam(d.iron, [u, 0.073, z + 0.708], [u, 0.406, z - 0.153], 0.079, 0.077)
    t.pipe(bronze, [u - 0.049, 0.241, z + 0.027], [u + 0.049, 0.241, z + 0.027], 0.039, 8)
    for (const w of [-0.439, 0.708])
      t.loft(
        seal,
        [
          [-0.054, 0.047, 0.087, 0.027],
          [0.054, 0.047, 0.087, 0.027],
        ],
        [u, 0.061, z + w],
      )
  }
  if (towel) pillow(d, milk, x, 0.448, z + 0.831, 0.549, 0.076, 0.252, 0.074, pond)
}

// Keep the water welded to every bevel of the liner. A low wave between
// the two spouts is strongest where the falling sheets hit the pool. The
// outer rows are closer together to resolve the short crests near the lip.
function surface(
  s: Terrace,
  edge: V[],
  x: number,
  z: number,
  tint: Coating,
  tap: number,
  reach: number,
) {
  const { d } = s
  const crest = (u: number, v: number) => {
    const a = u - x,
      b = v - reach
    const ripple = Math.hypot(Math.abs(a) - tap, b)
    const shower = d.ice ? 0 : (0.019 * Math.sin(13 * ripple)) / (1 + ripple * ripple * 2.7)
    return shower + 0.005 * Math.sin(3.13 * a + 2.06 * b) * Math.sin(1.31 * b - 1.47 * a)
  }
  const sample = (u: number, v: number, k: number) => {
    const step = 0.021
    const normal = unit([
      crest(u - step, v) - crest(u + step, v),
      2 * step,
      crest(u, v - step) - crest(u, v + step),
    ])
    const p: V = [u, 0.626 + crest(u, v) * k, v]
    return { p, normal }
  }
  const loop = (scale: number) => {
    const points: ReturnType<typeof sample>[] = []
    for (let j = 0; j < edge.length; j++) {
      const a = edge[j],
        b = edge[(j + 1) % edge.length]
      const n = [11, 6, 1, 11, 6, 1][j]
      for (let i = 0; i < n; i++) {
        const u = a[0] + ((b[0] - a[0]) * i) / n
        const v = a[2] + ((b[2] - a[2]) * i) / n
        points.push(sample(x + (u - x) * scale, z + (v - z) * scale, scale === 1 ? 0 : 1))
      }
    }
    return points
  }
  const tri = (
    a: ReturnType<typeof sample>,
    b: ReturnType<typeof sample>,
    c: ReturnType<typeof sample>,
  ) => d.t.face([a.p, b.p, c.p], tint, Y, [a.normal, b.normal, c.normal])
  let row = loop(1)
  for (const k of [0.953, 0.887, 0.804, 0.681, 0.551, 0.38, 0.193]) {
    const next = loop(k)
    for (let i = 0; i < row.length; i++) {
      const j = (i + 1) % row.length
      tri(row[i], row[j], next[j])
      tri(row[i], next[j], next[i])
    }
    row = next
  }
  const center = sample(x, z, 1)
  for (let i = 0; i < row.length; i++) tri(row[i], row[(i + 1) % row.length], center)
}

function overflow(s: Terrace, x: number, z: number) {
  const { d } = s
  const { box, t, fine } = d
  const lip = z + 0.532
  box(d.iron, x, 1.023, z + 0.479, 0.422, 0.108, 0.103)
  if (fine) {
    box(zinc, x, 1.052, z + 0.475, 0.433, 0.039, 0.147)
    box(d.signal, x, 1.029, z + 0.528, 0.389, 0.017, 0.031)
    for (const k of signs) box(zinc, x + k * 0.223, 1.018, z + 0.441, 0.052, 0.146, 0.205, 0.017)
  }
  if (d.ice) return
  const n = fine ? 7 : 1
  const run = (v: number, u: number): V => [
    x + (0.189 + 0.037 * v) * u,
    1.011 - 0.419 * v * v,
    lip - 0.013 + 0.17 * v + 0.0036 * v * Math.cos(13 * u + v),
  ]
  for (let j = 0; j < n; j++) {
    const a = j / n,
      b = (j + 1) / n
    for (let k = 0; k < n; k++) {
      const u = (2 * k) / n - 1,
        v = (2 * (k + 1)) / n - 1
      const m = k === 0 || k === n - 1 ? foam : k % 3 ? water : pond
      t.face([run(a, u), run(a, v), run(b, v), run(b, u)], m, [0, 0.27, 1])
    }
  }
}

// Dry return, annular slot, glazed lip and the dyed liner of a plunge
// bath. The angled ends leave room for the two supply heads at the back.
function dip(s: Terrace, l: number, r: number, z: number, width: number) {
  const { d } = s
  const { t, box, fine, mid } = d
  const x = (l + r) * 0.5,
    w = (r - l) * 0.5,
    b = width * 0.5
  const ring = (gap: number, h: number): V[] => {
    const i = w - gap,
      j = b - gap,
      c = 0.57 - gap * 0.48
    return [
      [x - i + c, h, z - j],
      [x + w - gap, h, z - j],
      [x + i, h, z + j - c],
      [x + i - c, h, z + j],
      [x - i, h, z + j],
      [x - i, h, z - j + c],
    ]
  }
  let row = ring(0, -0.017)
  const edge = (gap: number, h: number, m: Coating) => {
    const next = ring(gap, h)
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6
      t.face(
        [row[i], row[j], next[j], next[i]],
        m,
        cross(sub(next[i], row[i]), sub(row[j], row[i])),
      )
    }
    row = next
  }
  const tint = d.ice ? pond : water
  if (!mid) {
    edge(0, 0.688, d.clay)
    t.face(row, tint, Y)
    return
  }
  edge(0.066, 0.096, coal)
  edge(0, 0.132, d.iron)
  edge(0, 0.616, d.shadow)
  edge(0.016, 0.631, zinc)
  edge(0, 0.693, d.p.frame)
  edge(0.054, 0.758, d.p.shell)
  edge(0.399, 0.758, d.dry ? d.clay : milk)
  if (fine) {
    edge(0.424, 0.711, zinc)
    edge(0.494, 0.711, coal)
    edge(0.502, 0.759, zinc)
  }
  edge(0.556, 0.759, bronze)
  edge(0.558, 0.626, pond)
  const line = z - b + 0.223
  if (fine) surface(s, row, x, z, tint, w * 0.269, line + 0.689)
  else t.face(row, tint, Y)
  const entry = x - 0.298 * w
  for (let j = 0; j < 3; j++) {
    const lip = z + b + 0.148 + j * 0.303
    box(d.concrete, entry, 0.094 * (3 - j), lip, 1.79, 0.194 * (3 - j), 0.292, fine ? 0.023 : 0)
    const y = (3 - j) * 0.191
    box(d.iron, entry, y - 0.049, lip + 0.146, 1.751, 0.066, 0.051)
    d.flat(warm, entry, y - 0.043, lip + 0.173, 1.378, 0.016)
    if (fine) {
      for (const k of signs)
        box(seal, entry, y - 0.003, lip + 0.068 + k * 0.023, 1.582, 0.011, 0.021)
    }
  }
  box(d.iron, x, 1.024, line, 2 * w - 1.473, 0.587, 0.292, fine ? 0.07 : 0)
  box(d.trellis, x, 1.314, line + 0.123, 2 * w - 1.265, 0.108, 0.577)
  task(d, x, 1.261, line + 0.338, 1.618)
  for (const k of signs) {
    const u = x + k * w * 0.269
    box(bronze, u, 1.035, line + 0.245, 0.503, 0.164, 0.523, fine ? 0.043 : 0)
    overflow(s, u, line)
    const a = entry + k * 0.759
    if (fine) {
      formedTube(
        t,
        zinc,
        [
          [a, 0.719, z + b - 0.214],
          [a, 1.639, z + b - 0.214],
          [a, 1.639, z + b + 0.232],
          [a, 1.074, z + b + 1.027],
          [a, 0.012, z + b + 1.027],
        ],
        0.037,
        0.127,
        7,
      )
      t.pipe(d.iron, [a, 0.002, z + b + 1.027], [a, 0.097, z + b + 1.027], 0.097, 9)
      t.pipe(zinc, [a, 0.743, z + b - 0.214], [a, 0.814, z + b - 0.214], 0.091, 10, 0.078)
      const wall = x + k * w
      t.pipe(
        zinc,
        [wall - k * 0.207, 0.737, z - 1.306],
        [wall - k * 0.207, 1.043, z - 1.306],
        0.046,
        8,
      )
      t.pipe(
        zinc,
        [wall - k * 0.207, 0.737, z + 1.306],
        [wall - k * 0.207, 1.043, z + 1.306],
        0.046,
        8,
      )
      t.pipe(
        zinc,
        [wall - k * 0.207, 1.032, z - 1.35],
        [wall - k * 0.207, 1.032, z + 1.35],
        0.052,
        10,
      )
    } else {
      t.beam(d.iron, [a, 0.722, z + b - 0.216], [a, 1.556, z + b - 0.216], 0.087)
      t.beam(d.iron, [a, 1.556, z + b - 0.216], [a, 0.02, z + b + 1.027], 0.087)
    }
  }
  if (fine) {
    const panel = x + 0.44 * w,
      v = z + b + 0.018
    box(d.iron, panel, 0.36, v, 1.321, 0.424, 0.097, 0.04)
    t.face(
      [
        [panel - 0.513, 0.483, v + 0.051],
        [panel + 0.513, 0.483, v + 0.051],
        [panel + 0.513, 0.246, v + 0.051],
        [panel - 0.513, 0.246, v + 0.051],
      ],
      coal,
      Z,
    )
    for (let i = 0; i < 6; i++) box(zinc, panel, 0.268 + i * 0.036, v + 0.056, 1.044, 0.014, 0.041)
    for (const k of signs) box(bronze, panel + 0.584 * k, 0.373, v + 0.061, 0.026, 0.219, 0.032)
  }
}

// Doubly curved membrane cut across the bias. Split each quad on the
// diagonal rather than treating a twisted sheet as a planar polygon.
export function solarium(s: Terrace) {
  const { a, r, d, depth } = s
  const { mid, t, fine, dry, ice, box, p } = d
  const wet = depth > 5.37 && a >= 6.75
  const span = wet ? Math.min(a * 0.945, 13.773) : Math.min(a * 1.642, 14.89)
  const left = 0.301 - a,
    end = left + span,
    back = 0.22 - r
  const reach = Math.min(4.225, depth - 0.398)
  const cloth = dry ? canvas : ice ? p.shell : d.accent
  const point = (u: number, v: number, drop = 0): V => {
    const y = 2.777 + 0.614 * (2 * u - 1) * (2 * v - 1) + 0.138 * Math.sin(2.13 * u + 1.42 * v)
    const sag = 0.265 * Math.sin(v * Math.PI)
    return [
      left + u * span + sag * (1 - 2 * u),
      y - drop,
      back + v * reach + 0.367 * Math.sin(u * Math.PI) * (1 - 2 * v),
    ]
  }
  const n = fine ? 16 : mid ? 7 : 3,
    rows = fine ? 7 : mid ? 3 : 2
  for (let i = 0; i < n; i++)
    for (let j = 0; j < rows; j++) {
      const color = i === 0 || i === n - 1 ? d.trellis : cloth
      const a = i / n,
        b = (i + 1) / n,
        v = j / rows,
        z = (j + 1) / rows
      const surface = (h: number, m: Coating, normal: V) => {
        const p = point(a, v, h),
          q = point(b, v, h),
          c = point(b, z, h),
          r = point(a, z, h)
        t.face([p, q, c], m, normal)
        t.face([p, c, r], m, normal)
      }
      surface(0, color, Y)
      if (!mid) continue
      surface(0.073, ice ? d.iron : canvas, [0, -1, 0])
      for (const side of signs) {
        const x = side < 0 ? a : b,
          y = side < 0 ? v : z
        if (i === (side < 0 ? 0 : n - 1))
          t.face([point(x, v), point(x, z), point(x, z, 0.073), point(x, v, 0.073)], p.trim, [
            side,
            0,
            0,
          ])
        if (j === (side < 0 ? 0 : rows - 1))
          t.face([point(a, y), point(b, y), point(b, y, 0.073), point(a, y, 0.073)], p.rib, [
            0,
            0,
            side,
          ])
      }
    }
  if (wet) {
    const l = end + 1.314,
      right = Math.min(a - 0.339, l + 10.738)
    dip(s, l, right, 0.158 - r + Math.min(3.106, depth * 0.352), Math.min(6.212, depth * 0.704))
  }
  for (const i of [0, 1])
    for (const j of [0, 1]) {
      const v = point(i, j, 0.027)
      const x = v[0] + (1 - 2 * i) * 0.112,
        z = v[2] + (1 - 2 * j) * 0.171
      if (!mid) {
        t.face([[x - 0.081, 0, z], [x + 0.081, 0, z], v], d.iron, [0, 0, 1])
        continue
      }
      t.beam(d.iron, [x, 0.051, z], v, 0.137, 0.128)
      if (fine) shoe(d, x, z)
    }
  if (!mid) return
  landing(
    d,
    d.dry ? d.clay : d.deck,
    left - 0.118,
    end + 0.116,
    back - 0.139,
    back + reach + 0.115,
    0.267,
  )
  const count = Math.min(6, Math.floor((span - 0.831) / 1.414))
  const pitch = (span - 0.831) / count
  const center = back + reach * 0.466
  for (let i = 0; i < count; i++) {
    const x = left + 0.416 + (i + 0.5) * pitch
    const yaw = [0.059, -0.012, -0.074, 0.087, 0.023, -0.036][i]
    const offset = [-0.141, 0.219, 0.001, -0.17, 0.11, -0.003][i]
    install(d, x, center + offset, Math.cos(yaw), Math.sin(yaw), () =>
      recliner(s, 0, 0, [0, 1, 3, 2, 1, 0][i], i === 1 || i === 4),
    )
    if (fine && i % 2 === 0) {
      const u = x + pitch * 0.51
      t.pipe(zinc, [u, 0.026, center], [u, 0.43, center], 0.114, 8, 0.072)
      t.pipe(oak, [u, 0.419, center], [u, 0.482, center], 0.264, 14)
      cup(d, u, 0.482, center + 0.097, milk)
    }
  }
  const light = point(0.486, 0.5, 0.173)
  box(p.frame, light[0], light[1], light[2], 1.416, 0.264, 0.188)
  task(d, light[0], light[1] - 0.128, light[2], 1.264)
  if (fine) {
    for (const k of [0, 1]) {
      for (let i = 0; i < n; i++)
        t.beam(
          ice ? zinc : bronze,
          point(i / n, k, 0.032),
          point((i + 1) / n, k, 0.032),
          0.111,
          0.124,
        )
      for (let j = 0; j < rows; j++)
        t.beam(p.trim, point(k, j / rows, 0.041), point(k, (j + 1) / rows, 0.041), 0.142, 0.131)
    }
    // The ropes work in tension between the four corner shoes.
    for (const k of [0.247, 0.486, 0.784])
      for (let i = 0; i < rows; i++)
        t.beam(seal, point(k, i / rows, 0.094), point(k, (i + 1) / rows, 0.094), 0.053, 0.073)
  }
}
