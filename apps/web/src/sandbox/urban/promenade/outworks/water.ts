import { front, hatch, signs, upright } from '../../../citykit/infrastructure/stock'
import { flange, tag } from '../../../citykit/infrastructure/precision'
import { formedTube, metal } from '../../../port/metalwork'
import { type V, type Coating, cross, sub, unit, Y } from '../../../vessel/geometry'
import { type Court, apron, body, brass, dock, drain, liner, pale, step, strip } from './court'
import { seating } from './garden'

const wet = metal.glass(0x37777d),
  foam = metal.glass(0x83b0aa)
const river = metal.enamel(0x347073),
  frost = metal.glass(0x7195a4)
const stone = metal.grit(0xb4a48b),
  chalk = metal.ceramic(0xd9d5c2)
const bronze = metal.turned(0xca9557),
  reed = metal.grit(0xa87342)

// A welded, chamfered basin. At the exposed waterline the wave falls
// exactly to zero so the lining never shows through the surface.
function pool(q: Court) {
  const { g, lod, fine, m } = q,
    x = -0.37,
    z = -1.219
  let low: V[] = []
  function run(y: number, u: number, v: number, k: number, coat: Coating) {
    const row = [
      [-u + k, -v],
      [u - k, -v],
      [u, -v + k],
      [u, v - k],
      [u - k, v],
      [-u + k, v],
      [-u, v - k],
      [-u, -v + k],
    ].map(([a, b]): V => [x + a, y, z + b])
    if (low.length)
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8
        g.face([low[i], low[j], row[j], row[i]], coat, cross(sub(row[i], low[i]), sub(low[j], low[i])))
      }
    low = row
  }
  run(0.021, 4.321, 2.153, 0.613, m.frame)
  if (lod) run(0.287, 4.317, 2.141, 0.586, m.tread)
  if (fine) {
    run(0.303, 4.288, 2.116, 0.574, liner)
    run(0.357, 4.288, 2.116, 0.574, river)
    run(0.388, 4.368, 2.196, 0.62, dock)
  }
  run(0.534, 4.367, 2.193, 0.624, q.dust ? stone : pale)
  run(0.534, 4.061, 1.899, 0.473, q.frost ? dock : chalk)
  run(0.404, 4.061, 1.899, 0.473, river)
  const water = q.frost ? frost : wet
  if (!fine) {
    g.face(low, water, Y)
    return
  }
  // Cylindrical ripples break up under the two weirs. The ice intake
  // leaves a much flatter surface on the protected meltwater side.
  const wave = (u: number, v: number) => {
    const a = u + 0.77,
      b = v + 1.087
    const d = Math.hypot(Math.max(0.003, Math.abs(Math.abs(a) - 1.326) - 0.557), b)
    const h =
      (0.018 * Math.sin(19 * d)) / (1 + d * 3) + 0.004 * Math.sin(u * 6 + v) * Math.cos(v * 8 - 1.1 * u)
    return q.frost ? h * 0.22 : h
  }
  function ring(radius: number) {
    const result: { p: V; n: V }[] = []
    for (let i = 0; i < 8; i++) {
      const a = low[i],
        b = low[(i + 1) % 8],
        div = i % 2 === 1 ? 5 : i % 4 ? 18 : 39
      for (let k = 0; k < div; k++) {
        const t = k / div
        const u = x + radius * (a[0] + t * (b[0] - a[0]) - x),
          v = z + radius * (a[2] + t * (b[2] - a[2]) - z)
        const tip = radius === 1 ? 0 : 1
        result.push({
          p: [u, 0.404 + tip * wave(u, v), v],
          n: unit([
            wave(u - 0.019, v) - wave(u + 0.019, v),
            0.038,
            wave(u, v - 0.019) - wave(u, v + 0.019),
          ]),
        })
      }
    }
    return result
  }
  let outer = ring(1)
  for (const d of [0.94, 0.876, 0.809, 0.744, 0.666, 0.59, 0.512, 0.432, 0.343, 0.266, 0.17, 0.086]) {
    const inner = ring(d)
    for (let i = 0; i < outer.length; i++) {
      const j = (i + 1) % outer.length
      for (const tri of [
        [outer[i], outer[j], inner[j]],
        [inner[j], inner[i], outer[i]],
      ])
        g.face(
          tri.map((v) => v.p),
          water,
          Y,
          tri.map((v) => v.n),
        )
    }
    outer = inner
  }
  const center: V = [x, 0.404 + wave(x, z), z]
  for (let i = 0; i < outer.length; i++) {
    const a = outer[i],
      b = outer[(i + 1) % outer.length]
    g.face([a.p, b.p, center], water, Y, [a.n, b.n, Y])
  }
}

// Each sheet leaves the lip horizontally. Ballistic drop increases the
// speed, so the sheet narrows through the fall. The lower edge always
// enters the rippled surface, never ends above it.
function spill(q: Court, x: number, head: number) {
  const { g, fine, dust } = q
  const points = fine ? 10 : 2,
    n = fine ? 13 : 2
  const arc = dust ? 0.573 : 0.453
  const at = (t: number, s: number): V => [
    x + (0.614 - 0.077 * t) * s,
    head - (head - 0.358) * t * t,
    -1.656 + arc * t + 0.021 * t * Math.cos(1.7 * t + 9 * s),
  ]
  for (let i = 0; i < points; i++)
    for (let j = 0; j < n; j++) {
      const a = i / points,
        b = (i + 1) / points,
        l = (2 * j) / n - 1,
        r = (2 * (j + 1)) / n - 1
      const normal = (t: number, s: number): V =>
        unit([0.133 * t * Math.sin(1.7 * t + 9 * s), arc, 2 * t * (head - 0.358)])
      const p = at(a, l),
        e = at(a, r),
        f = at(b, r),
        h = at(b, l)
      const m = j === 0 || j + 1 === n || i === points - 1 ? foam : j % 3 ? wet : metal.glass(0x508d92)
      const na = normal(a, l),
        nb = normal(a, r),
        nc = normal(b, r),
        nd = normal(b, l)
      g.face([p, e, f], m, [0, 1, 1], [na, nb, nc])
      g.face([p, f, h], m, [0, 1, 1], [na, nc, nd])
    }
}

function weir(q: Court) {
  const { g, lod, fine, m } = q
  const center = -0.77
  g.loft(
    m.frame,
    [
      [0.274, 0.503, 2.688, 0.191],
      [1.74, 0.354, 2.341, 0.145],
    ],
    [center, 0, -2.464],
    upright,
  )
  g.box(q.frost ? m.panel : brass, [center, 2.469, -2.413], [0.918, 2.181, 0.606], q.lod ? 0.109 : 0)
  for (const j of signs) {
    const u = center + j * 1.326
    const head = j < 0 ? 1.323 : 1.658
    if (!lod) {
      g.box(q.frost ? frost : foam, [u, (head + 0.378) / 2, -1.745], [1.172, head - 0.378, 0.821])
      continue
    }
    if (q.frost) {
      // Snow court: melt channels behind pressed heat collectors.
      g.loft(
        m.inlay,
        [
          [-0.783, 0.961, 0.144, 0.076],
          [0.783, 0.961, 0.144, 0.076],
        ],
        [u, 1.316, -1.825],
      )
      g.box(m.glass, [u, 1.442, -1.662], [1.418, 1.414, 0.09])
      for (let k = -2; k <= 2; k++)
        g.box(frost, [u + 0.276 * k, 1.301, -1.513], [0.191, 1.738, 0.244], fine ? 0.05 : 0)
      g.box(m.accent, [u, 0.622, -1.491], [1.636, 0.169, 0.592], fine ? 0.035 : 0)
      if (fine) {
        g.box(m.signal, [u, 0.603, -1.188], [1.349, 0.048, 0.024])
        for (const s of signs) {
          const v = u + s * 0.679
          formedTube(
            g,
            bronze,
            [
              [v, 0.286, -1.322],
              [v, 2.241, -1.322],
              [v, 2.241, -2.45],
              [v, 1.612, -2.45],
            ],
            0.033,
            0.118,
            7,
          )
          g.box(m.frame, [v, 1.866, -1.491], [0.078, 0.108, 0.483])
        }
      }
    } else {
      g.loft(
        m.panel,
        [
          [-0.748, 0.113, 0.345, 0.061],
          [0.748, 0.113, 0.345, 0.061],
        ],
        [u, head - 0.085, -1.956],
      )
      spill(q, u, head)
      if (fine) {
        for (const k of signs)
          g.box(brass, [u + k * 0.67, head - 0.029, -1.944], [0.132, 0.212, 0.783], 0.018)
        g.box(m.frame, [u, head - 0.178, -1.688], [1.362, 0.132, 0.221], 0.023)
        g.box(q.dust ? m.signal : m.glow, [u, head - 0.253, -1.646], [1.117, 0.043, 0.079])
        for (let i = 0; i < 9; i++) {
          const end = u + 0.131 * (i - 4),
            z = -1.157 + 0.039 * Math.sin(i * 2.7)
          g.pipe(
            foam,
            [end, 0.384, z],
            [end + 0.054 * Math.sin(i), 0.437 + 0.069 * Math.cos(i * 0.85) ** 2, z + 0.031],
            0.017 + 0.011 * Math.sin(i) ** 2,
            6,
            0.007,
          )
        }
      }
    }
    if (!fine) continue
    const end = center + j * 2.537
    formedTube(
      g,
      dock,
      [
        [end, 0.302, -2.426],
        [end, 1.875, -2.426],
        [u, 1.875, -2.426],
        [u, 1.64, -2.426],
      ],
      0.083,
      0.167,
      8,
    )
    flange(q, [end, 1.249, -2.426], upright, 0.157, step, 6, 12)
  }
  if (!fine) return
  for (const j of signs) {
    const x = center + j * 0.312
    g.pipe(dock, [x, 1.66, -2.028], [x, 3.444, -2.028], 0.071, 10)
    for (const h of [1.882, 2.884]) g.box(m.frame, [x, h, -2.092], [0.238, 0.091, 0.304], 0.02)
  }
  g.box(m.frame, [center, 2.121, -2.037], [0.737, 0.421, 0.153], 0.031)
  tag(q, [center, 2.121, -1.959], front, 0.641, 'pressure')
}

type Station = [x: number, y: number, depth: number, z: number]
// A folded collector feeds the central drain above the two weirs. The
// shaded court is broad over the seats, the ice collector steep and
// narrow, the alpine roof lifts away from both planted approaches.
function catchment(q: Court) {
  const { g, m, dust, frost, fine, lod } = q
  const deck: Station[] = dust
    ? [
        [-7.429, 5.041, 2.623, -1.496],
        [-5.78, 4.937, 3.043, -1.286],
        [-0.824, 3.731, 3.016, -1.772],
        [5.713, 5.23, 3.31, -1.161],
        [7.18, 5.75, 2.153, -1.264],
      ]
    : frost
      ? [
          [-6.693, 5.75, 1.337, -2.086],
          [-4.67, 5.1, 2.272, -1.793],
          [-0.682, 3.731, 2.788, -1.944],
          [5.235, 5.211, 1.687, -2.147],
          [6.211, 5.592, 1.216, -2.023],
        ]
      : [
          [-7.182, 5.116, 1.441, -2.599],
          [-5.363, 5.75, 2.782, -2.089],
          [-0.761, 3.731, 2.441, -2.113],
          [4.976, 4.84, 1.679, -1.646],
          [6.882, 4.708, 1.13, -2.115],
        ]
  const roof = (x: number) => {
    const i = deck.findIndex((s) => s[0] >= x)
    const a = deck[i - 1],
      b = deck[i]
    return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])
  }
  const cap = dust ? chalk : frost ? m.panel : metal.enamel(0x42665d)
  g.loft(
    cap,
    deck.map(([x, y, r, z]) => [x, 0.174, r, lod ? 0.113 : 0, y - 0.174, z]),
  )
  if (lod) {
    g.loft(
      m.frame,
      deck.map(([x, y, r, z], i) => [
        x + (i === 0 ? 0.121 : i === deck.length - 1 ? -0.121 : 0),
        0.136,
        r - 0.233,
        0.099,
        y - 0.396,
        z - 0.021,
      ]),
    )
    g.box(m.frame, [-0.751, 3.241, -2.392], [1.032, 0.281, 1.109])
    for (const j of signs) {
      const x = -0.76 + j * 1.832
      // The lamps sit level below the folded eaves.
      const rail = 3.067
      const u = x + j * 0.868
      g.box(m.inlay, [x, rail + 0.091, -1.12], [2.194, 0.138, 0.258])
      for (const k of signs)
        g.beam(
          dock,
          [x + k * 0.871, rail + 0.107, -1.119],
          [x + k * 0.871, roof(x + k * 0.871) - 0.382, -1.119],
          0.077,
        )
      strip(q, x, rail + 0.032, -1.12, 1.812, m.glow)
      if (fine)
        formedTube(
          g,
          brass,
          [
            [u, rail + 0.136, -1.101],
            [u, rail + 0.136, -1.832],
            [u, roof(u) - 0.275, -1.832],
          ],
          0.036,
          0.118,
          8,
        )
    }
  }
  for (const j of signs) {
    const x = j < 0 ? -5.416 : 4.827,
      z = -2.371
    const fork = roof(x) - 1.174
    g.loft(
      m.panel,
      [
        [0.026, 0.577, 0.479, lod ? 0.121 : 0],
        [0.948, 0.442, 0.452, lod ? 0.135 : 0],
        [fork, 0.321, 0.206, lod ? 0.108 : 0, 0.069, j * 0.284],
      ],
      [x, 0, z],
      upright,
    )
    for (const k of signs) {
      const v = x + k * 0.939
      g.beam(
        frost ? m.accent : brass,
        [x + j * 0.261, fork - 0.178, z + 0.051],
        [v, roof(v) - 0.263, z + 0.331],
        0.206,
        0.244,
        fine ? 0.042 : 0,
      )
    }
    if (!lod) continue
    g.box(body, [x, 0.291, z], [1.241, 0.538, 1.417], fine ? 0.11 : 0)
    if (!fine) continue
    const u = x + j * 0.444
    formedTube(
      g,
      dock,
      [
        [u, 0.29, z],
        [u, fork + 0.431, z],
        [u, fork + 0.431, z - 0.796],
        [u, roof(u) - 0.214, z - 0.796],
      ],
      0.072,
      0.191,
      9,
    )
    for (const y of [0.877, 2.094, fork - 0.384])
      g.box(dock, [x + j * 0.262, y, z], [0.612, 0.136, 0.271], 0.02)
    hatch(q, [x, 1.289, z + 0.386], 0.534, 0.713)
  }
  if (!fine) return
  for (let i = 1; i < deck.length; i++) {
    const [x, y, r, z] = deck[i - 1],
      [u, h, d, c] = deck[i]
    for (const j of signs) {
      const a: V = [x, y - 0.144, z + j * (r - 0.014)],
        b: V = [u, h - 0.144, c + j * (d - 0.014)]
      g.beam(frost ? step : brass, a, b, 0.101, 0.061, 0.018)
    }
    const cover = frost ? 7 : dust ? 6 : 5
    for (let k = 0; k < cover; k++) {
      const t = (k + 0.5) / cover
      const point = (j: number): V => [
        x + (u - x) * t,
        y + (h - y) * t - 0.517,
        z + (c - z) * t + j * (r + (d - r) * t - 0.349),
      ]
      g.beam(dust ? reed : frost ? dock : brass, point(-1), point(1), 0.079, 0.131, 0.014)
    }
    if (frost || dust) {
      for (const f of [-0.67, 0.61]) {
        const a: V = [x, y - 0.074, z + f * r],
          b: V = [u, h - 0.074, c + f * d]
        g.beam(frost ? step : m.trim, a, b, 0.141, 0.105, 0.018)
      }
    }
  }
}

export function water(q: Court) {
  apron(q, [
    [-7.8, -3.34],
    [-6.22, -5.6],
    [4.872, -5.6],
    [7.8, -2.09],
    [7.8, 2.84],
    [5.864, 5.6],
    [-5.592, 5.6],
    [-7.8, 3.132],
  ])
  pool(q)
  weir(q)
  catchment(q)
  for (const j of signs) seating(q, j)
  if (q.fine) {
    drain(q, -0.214, 1.531, 4.202)
    for (const j of signs) {
      const x = j < 0 ? -4.86 : 4.08
      gully(q, x, 0.811)
    }
  }
}

function gully(q: Court, x: number, z: number) {
  const { g, m } = q
  g.loft(
    m.frame,
    [
      [0.029, 0.267, 0.248, 0.07],
      [0.061, 0.273, 0.241, 0.07],
      [0.682, 0.153, 0.121, 0.034, 0.083, 0],
    ],
    [x, 0, z],
    upright,
  )
  g.box(brass, [x, 0.641, z + 0.143], [0.237, 0.061, 0.292], 0.014)
  g.box(m.glow, [x, 0.591, z + 0.23], [0.168, 0.059, 0.073], 0.017)
  g.box(liner, [x, 0.527, z + 0.244], [0.209, 0.102, 0.052], 0.019)
}
