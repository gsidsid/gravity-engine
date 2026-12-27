import { shelterSigns } from '../citykit/tenants/streets'
import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { label, legend } from '../port/legends'
import { captive, formedTube, metal, milled, press } from '../port/metalwork'
import { type Coating, type V, X, Y, Z, add } from '../vessel/geometry'
import { inscription } from './estates/front'
import { stock, surface } from './terminal/profiles'

const down: V = [0, -1, 0],
  rear: V = [0, 0, -1]
const signs = [-1, 1]
const alloy = metal.satin(0x9d9d92)
const enamel = metal.enamel(0xa04631)
const seam = metal.elastic(0x1a2023)
const straw = metal.amber(0xc48143)
const ceramic = metal.ceramic(0xdddbc3)
const timber = metal.grit(0x986345)
const sand = metal.grit(0xc09561)
const bronze = metal.turned(0xa27a49)
const lamp = metal.optic(0xffcf84)
const signal = metal.optic(0x88e7d7)

function drawing(g: Works, theme: PortTheme, lod: number) {
  const ice = theme === 'ice',
    copper = theme === 'badlands'
  return {
    g,
    t: g.g,
    p: stock[theme],
    ice,
    copper,
    fine: lod > 1,
    ink: ice ? ceramic : copper ? straw : metal.enamel(0x235f55),
    seat: ice ? metal.enamel(0xb67a49) : copper ? metal.grit(0xba895b) : timber,
  }
}
type Stand = ReturnType<typeof drawing>

// Folded weather skin. Each station defines the height and reach of
// the leading gutter, crown of the sheet and rise at the back. A single
// section drives both skins, edge returns, braces, posts and fixtures.
type Station = [x: number, y: number, z: number, crown: number, rise: number]
function hood(b: Stand, stations: Station[], cloth = false) {
  const { g, t, p, ice, copper, fine } = b
  const thick = cloth ? 0.081 : ice ? 0.232 : copper ? 0.13 : 0.156
  const at = (x: number, q: number, d = 0): V => {
    let i = 1
    while (i < stations.length - 1 && x > stations[i][0]) i++
    const a = stations[i - 1],
      c = stations[i]
    const k = (x - a[0]) / (c[0] - a[0])
    const mix = (j: number) => a[j] + (c[j] - a[j]) * k
    const z = mix(2) * q - 1.064 * (1 - q)
    const y = mix(1) + mix(4) * (1 - q) + 4 * mix(3) * q * (1 - q) + d
    return [x, y, z]
  }
  const n = fine ? 9 : 3
  const skin = cloth ? (copper ? straw : ice ? p.trim : enamel) : p.shell
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1][0],
      c = stations[i][0]
    for (let k = 0; k < n; k++) {
      const u = k / n,
        v = (k + 1) / n
      const m = cloth && i % 2 === 0 ? ceramic : skin
      surface(g, m, at(a, u, thick), at(a, v, thick), at(c, v, thick), at(c, u, thick), Y)
      surface(g, cloth ? p.rib : p.frame, at(a, u), at(a, v), at(c, v), at(c, u), down)
      for (const end of [0, stations.length - 1]) {
        if (end !== 0 ? i !== end : i !== 1) continue
        const x = stations[end][0]
        t.face([at(x, u), at(x, v), at(x, v, thick), at(x, u, thick)], p.rib, [end ? 1 : -1, 0, 0])
      }
    }
    for (const q of [0, 1]) {
      t.face([at(a, q), at(a, q, thick), at(c, q, thick), at(c, q)], q ? p.trim : p.flank, q ? Z : rear)
    }
  }
  if (fine) {
    for (const q of [0, 1]) {
      formedTube(
        t,
        q ? alloy : p.frame,
        stations.map(([x]) => at(x, q, 0.013)),
        q ? 0.055 : 0.046,
        0.118,
        8,
      )
    }
    for (const [x] of stations) {
      const spar = [0, 0.25, 0.5, 0.75, 1].map((k) => at(x, k, -0.026))
      formedTube(t, cloth ? bronze : p.rib, spar, 0.047, 0.148, 8)
      for (const k of [0.08, 0.43, 0.88]) t.box(p.flank, at(x, k, -0.044), [0.114, 0.116, 0.145])
    }
  }
  // Snow guards sit between two load-bearing end posts. In dry
  // districts the same collars carry raked louvres above head height.
  if (ice || copper)
    for (const s of signs) {
      const x = stations[s < 0 ? 0 : stations.length - 1][0] - s * 0.103
      for (const q of [0.114, 0.786]) {
        const [u, h, z] = at(x, q)
        const y = ice ? 0 : h - 0.943
        t.box(p.frame, [u, 0.5 * (h + y + 0.049), z], [0.133, h - y + 0.049, 0.112])
        if (!fine) continue
        t.box(p.flank, [u, h - 0.246, z], [0.176, 0.314, 0.193], 0.023)
        t.beam(p.rib, [u, h - 0.314, z], at(x - s * 0.53, q, 0.027), 0.091, 0.118)
      }
      const a = at(x, 0.114),
        c = at(x, 0.786)
      if (ice) {
        const z = (a[2] + c[2]) * 0.5,
          w = (c[2] - a[2]) * 0.5 - 0.019
        t.loft(
          p.glass,
          [
            [-0.032, 0.847, w, 0.109],
            [0.032, 0.847, w, 0.109],
          ],
          [x, 1.363, z],
        )
        for (const y of [0.616, 2.124]) t.beam(p.rib, [x, y, a[2]], [x, y, c[2]], 0.11, 0.143)
        if (fine)
          for (const q of signs) {
            t.beam(p.trim, [x + q * 0.033, 1.179, a[2]], [x + q * 0.033, 1.179, c[2]], 0.066, 0.017)
            t.beam(alloy, [x + q * 0.036, 1.341, a[2]], [x + q * 0.036, 1.341, c[2]], 0.033, 0.015)
          }
      } else {
        for (let i = 0; i < 3; i++) {
          const d = 0.254 + i * 0.231
          const x1 = x - 0.119 * s,
            x2 = x + 0.136 * s
          const strip = [
            add(a, [x1 - x, 0.061 - d, 0]),
            add(c, [x1 - x, 0.061 - d, 0]),
            add(c, [x2 - x, -0.071 - d, 0]),
            add(a, [x2 - x, -0.071 - d, 0]),
          ]
          const bottom = strip.map((p) => add(p, [0, -0.047, 0]))
          t.face(strip, p.flank, Y)
          t.face(bottom, p.frame, down)
          const out: V = [s, 0, 0]
          t.face([strip[2], strip[3], bottom[3], bottom[2]], p.trim, out)
          t.face([strip[0], strip[1], bottom[1], bottom[0]], p.rib, [-s, 0, 0])
          for (const j of [0, 1])
            t.face([strip[j], strip[3 - j], bottom[3 - j], bottom[j]], p.frame, j ? Z : rear)
        }
      }
    }
  // The rear shoe takes the thrust from each cantilever. It leaves the
  // full width of the opening usable at the kerb.
  const post = (x: number, ground = 0) => {
    const z = -0.874,
      h = at(x, 0.091)[1]
    const width = ice ? 0.267 : copper ? 0.156 : 0.183
    t.box(
      p.frame,
      [x, (h + ground + 0.047) / 2, z],
      [width, h - ground + (fine ? 0.012 : 0.047), 0.211],
    )
    const root: V = [x, h - 0.744, z]
    t.beam(p.flank, root, at(x, 0.768, 0.021), 0.133, width * 0.766)
    t.beam(p.rib, [x, h - 0.314, z], at(x, 0.372, 0.025), 0.197, width * 0.94)
    if (!fine) return
    t.box(p.rib, [x, ground + 0.123, z], [width + 0.139, 0.246, 0.342], 0.029)
    t.box(alloy, [x, h - 0.706, z], [width + 0.076, 0.316, 0.296], 0.021)
    for (const s of signs) {
      t.pipe(
        p.dark,
        [x + s * 0.042, h - 0.657, z + 0.127],
        [x + s * 0.042, h - 0.657, z + 0.169],
        0.018,
        6,
      )
    }
    t.pipe(p.trim, [x, ground + 0.179, z - 0.126], [x, h + 0.023, z - 0.126], 0.052, 8)
  }
  return { at, post }
}
type Hood = ReturnType<typeof hood>

function board(
  b: Stand,
  words: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  ink: Coating,
) {
  const { g, p, t, fine } = b
  const r = Math.min(0.118, h * 0.194)
  if (fine) {
    milled(t, p.frame, [x, y, z - 0.076], w, h, 0.164, r, 0.018, 2)
    press(
      t,
      alloy,
      [x, y, z],
      [
        [-0.021, w - 0.04, h - 0.04, r - 0.011],
        [0.029, w - 0.04, h - 0.04, r - 0.011],
        [0.032, w - 0.133, h - 0.133, r - 0.061],
        [0.003, w - 0.149, h - 0.149, r - 0.069, seam],
      ],
      2,
    )
  } else t.box(p.frame, [x, y, z - 0.076], [w, h, 0.164])
  inscription(g, words, [x, y, z + (fine ? 0.042 : 0.014)], w - 0.223, h * 0.752, ink, fine)
}

function hang(b: Stand, roof: Hood, x: number, y: number, z: number, w: number) {
  for (const s of signs) {
    const q = x + s * w * 0.379
    b.t.beam(b.p.flank, [q, y, z - 0.093], roof.at(q, 0.914, 0.025), 0.073, 0.089)
  }
}

function seat(b: Stand, x: number, z: number, w: number, arms: boolean) {
  const { t, p, fine } = b
  const underside = 0.356
  for (const s of signs) {
    const u = x + s * (w * 0.5 - 0.248)
    t.box(p.frame, [u, 0.195, z], [0.133, fine ? 0.362 : 0.39, 0.399])
    t.beam(p.frame, [u, 0.255, z - 0.129], [u, 0.889, z - 0.312], 0.112, 0.073)
    if (!fine) continue
    t.box(alloy, [u, 0.041, z], [0.223, 0.082, 0.488], 0.016)
    if (arms) {
      formedTube(
        t,
        alloy,
        [
          [u, 0.487, z - 0.261],
          [u, 0.686, z - 0.295],
          [u, 0.686, z + 0.174],
          [u, 0.383, z + 0.127],
        ],
        0.024,
        0.071,
        8,
      )
      t.beam(b.seat, [u, 0.699, z - 0.161], [u, 0.699, z + 0.078], 0.048, 0.062, 0.008)
    }
  }
  t.box(p.frame, [x, underside, z], [w - 0.198, 0.132, 0.467])
  t.beam(p.flank, [x - w * 0.462, 0.756, z - 0.269], [x + w * 0.462, 0.756, z - 0.269], 0.294, 0.068)
  if (!fine) {
    t.box(b.seat, [x, 0.431, z], [w, 0.081, 0.529])
    t.box(b.seat, [x, 0.743, z - 0.21], [w, 0.298, 0.064])
    return
  }
  for (let k = 0; k < 5; k++) t.box(b.seat, [x, 0.429, z + 0.11 * (k - 2)], [w, 0.071, 0.098], 0.011)
  for (let k = 0; k < 3; k++)
    t.box(b.seat, [x, 0.615 + k * 0.123, z - 0.17 - 0.031 * k], [w, 0.106, 0.073], 0.012)
  t.pipe(p.rib, [x - w * 0.49, 0.363, z + 0.254], [x + w * 0.49, 0.363, z + 0.254], 0.036, 8)
}

function grove(b: Stand, s: number) {
  const { t, p, ice, copper, fine } = b
  const x = s * 5.62
  const bark = metal.grit(0x635042)
  const leaves = ice ? [0x637456, 0x95a87a] : copper ? [0x635e38, 0x99854b] : [0x2b5f45, 0x778951]
  const green = leaves.map(metal.grit)
  t.loft(
    p.rib,
    [
      [-2.164, 0.319, 0.624, 0.139],
      [-1.838, 0.382, 0.879, 0.168],
      [1.838, 0.382, 0.879, 0.168],
      [2.164, 0.319, 0.624, 0.139],
    ],
    [x, 0.382, 0.046],
  )
  t.box(b.seat, [x, 0.745, 0.077], [3.978, 0.178, 1.555])
  t.box(metal.grit(0x444337), [x, 0.834, 0.052], [3.729, 0.053, 1.412])
  for (let i = 0; i < 3; i++) {
    const u = x + s * (i - 1) * 1.253,
      z = i === 1 ? 0.097 : -0.053
    const h = i === 1 ? 1.826 : i === 0 ? 2.292 : 2.106
    t.pipe(bark, [u, 0.804, z], [u + 0.122 * s, h, z - 0.188], 0.097, 6, 0.039)
    const n = fine ? 15 : 6
    for (let k = 0; k < n; k++) {
      const r = k / (n - 1),
        a = k * 2.377 + i * 1.81
      const radius = (0.568 + 0.096 * Math.sin(4 * k)) * (1 - 0.387 * r)
      const dx = radius * Math.cos(a),
        dz = radius * Math.sin(a)
      const y = 0.893 + r * (h - 0.917)
      const q = (y - 0.804) / (h - 0.804)
      const start: V = [u + 0.122 * s * q, y, z - 0.188 * q]
      const tip = add(start, [dx, 0.095 + r * 0.367, dz])
      const leaf = (u: number, edge: number): V =>
        add(start, [dx * u - dz * edge, (tip[1] - y) * u + u * (1 - u) * 0.61, dz * u + dx * edge])
      const left = leaf(0.49, -0.253),
        right = leaf(0.49, 0.253)
      const mid = add(leaf(0.55, 0), [0, 0.094, 0])
      const blade = [start, left, tip, right]
      for (let j = 0; j < 4; j++) {
        const a = blade[j],
          c = blade[(j + 1) % 4]
        t.face([a, c, mid], green[(i + k) % 2], Y)
        if (fine) t.face([a, c, add(mid, [0, -0.053, 0])], green[0], down)
      }
      if (fine && i === 0 && k % 4 === 1) {
        const fruit = leaf(0.39, 0)
        t.pipe(bark, mid, add(fruit, [0, -0.112, 0]), 0.011, 5)
        t.turn(
          copper ? enamel : straw,
          fruit,
          [
            [-0.193, 0],
            [-0.156, 0.057],
            [-0.091, 0.062],
            [-0.064, 0],
          ],
          7,
          [Y, Z, X],
        )
      }
    }
  }
  for (const r of signs) {
    const q = x + 1.621 * r
    t.box(p.frame, [q, 0.409, 0.917], [0.141, 0.512, 0.114])
    t.box(lamp, [q, 0.606, 0.982], [0.108, 0.133, 0.023])
    if (!fine) continue
    t.box(p.trim, [q, 0.362, 0.976], [0.094, 0.121, 0.027])
    t.box(p.flank, [q, 0.679, 0.882], [0.19, 0.061, 0.161])
  }
  if (!fine) return
  for (let i = 0; i < 4; i++)
    t.beam(
      b.seat,
      [x - 1.821, 0.217 + 0.102 * i, 0.931],
      [x + 1.821, 0.217 + 0.102 * i, 0.931],
      0.071,
      0.042,
    )
  for (const r of signs) {
    const q = x + 1.837 * r
    formedTube(
      t,
      alloy,
      [
        [q, 0.634, 0.644],
        [q, 0.927, 0.644],
        [q, 0.927, -0.518],
        [q, 0.739, -0.518],
      ],
      0.021,
      0.077,
      7,
    )
  }
}

function garden(b: Stand) {
  const { p, t, fine } = b
  const roof = hood(b, [
    [-7.967, 2.862, 0.739, 0.122, 0.153],
    [-6.28, 3.314, 1.052, 0.316, -0.21],
    [-3.221, 3.628, 1.137, 0.284, -0.479],
    [0.613, 2.953, 1.049, 0.178, 0.139],
    [3.211, 3.516, 1.128, 0.361, -0.362],
    [6.319, 3.33, 1.036, 0.331, -0.254],
    [7.918, 2.849, 0.775, 0.081, 0.159],
  ])
  for (const s of signs) {
    grove(b, s)
    roof.post(3.194 * s)
    roof.post(6.257 * s, 0.322)
    seat(b, 1.343 * s, -0.303, 2.327, false)
    const q = 1.737 * s
    t.box(p.frame, [q, 0.363, 0.404], [0.211, 0.726, 0.616])
    t.box(p.rib, [q, 0.064, 0.404], [0.41, 0.117, 0.712])
    t.box(p.flank, [q, 0.428, -0.956], [2.979, 0.516, 0.084])
    t.box(p.glass, [1.619 * s, 1.517, -0.94], [3.063, 1.863, 0.078])
    const hanger = roof.at(q, 0.638)
    t.pipe(p.frame, hanger, [q, 2.261, hanger[2]], 0.027, 6)
    t.pipe(p.trim, [q, 2.261, hanger[2]], [q, 2.138, hanger[2]], 0.073, fine ? 12 : 6, 0.244)
    t.pipe(lamp, [q, 2.151, hanger[2]], [q, 2.114, hanger[2]], 0.196, fine ? 12 : 6, 0.143)
  }
  t.box(p.rib, [0, 2.427, -0.929], [6.485, 0.156, 0.145])
  t.box(p.frame, [0, 1.513, -0.922], [0.193, 1.948, 0.084])
  t.box(p.flank, [0, 0.701, 0.436], [4.91, 0.14, 0.781], fine ? 0.034 : 0)
  if (fine) {
    for (let i = 0; i < 6; i++) {
      t.box(b.seat, [0, 0.779, 0.433 + (i - 2.5) * 0.132], [4.969, 0.063, 0.123], 0.009)
    }
    for (const s of signs) {
      const x = s * 2.26
      t.beam(alloy, [x, 0.695, 0.093], [x, 0.695, 0.762], 0.099, 0.101)
      t.beam(p.frame, [1.59 * s, 2.478, -0.964], roof.at(1.59 * s, 0.068), 0.102, 0.079)
    }
    t.box(ceramic, [0, 0.548, -0.899], [6.452, 0.133, 0.134])
    for (const dx of [-1, 0, 1]) t.box(inkwell, [dx * 1.61, 1.311, -0.893], [1.508, 0.048, 0.057])
  } else t.box(b.seat, [0, 0.774, 0.433], [4.969, 0.069, 0.782])
}
const inkwell = metal.enamel(0x507664)

function urn(b: Stand, x: number, z: number, y: number) {
  const { t, p, fine } = b
  const at: V = [x, y, z]
  t.turn(
    p.flank,
    at,
    [
      [0, 0],
      [0, 0.242],
      [0.081, 0.282],
      [0.638, 0.263],
      [0.712, 0.163],
      [0.725, 0],
    ],
    fine ? 16 : 7,
    [Y, Z, X],
  )
  t.pipe(p.frame, add(at, [0, 0.697, 0]), add(at, [0, 0.761, 0]), 0.124, 8)
  t.pipe(bronze, add(at, [0, 0.216, 0.222]), add(at, [0, 0.216, 0.403]), 0.047, 6)
  t.pipe(enamel, add(at, [0, 0.173, 0.381]), add(at, [0, 0.318, 0.381]), 0.028, 6)
  if (!fine) return
  for (const s of signs) {
    const d = 0.341 * s
    formedTube(
      t,
      alloy,
      [
        [x + 0.24 * s, y + 0.286, z],
        [x + d, y + 0.286, z],
        [x + d, y + 0.516, z],
        [x + 0.24 * s, y + 0.516, z],
      ],
      0.028,
      0.052,
      9,
    )
  }
  t.turn(
    alloy,
    at,
    [
      [0.564, 0.251],
      [0.568, 0.278],
      [0.59, 0.278],
      [0.592, 0.232],
    ],
    16,
    [Y, Z, X],
  )
  t.box(p.frame, add(at, [0, 0.44, 0.261]), [0.152, 0.282, 0.052], 0.017)
  t.box(paper, add(at, [0, 0.487, 0.289]), [0.119, 0.068, 0.021])
}

const paper = metal.ceramic(0xe0dbc5)
function bakery(b: Stand) {
  const { t, p, fine } = b
  const roof = hood(
    b,
    [
      [-7.263, 2.843, 0.856, -0.076, 0.624],
      [-6.208, 2.785, 1.117, -0.123, 0.712],
      [-4.322, 2.961, 1.147, -0.159, 0.639],
      [-2.381, 2.756, 1.117, -0.148, 0.792],
      [-0.644, 3.054, 1.135, -0.106, 0.584],
      [1.229, 2.882, 1.163, -0.157, 0.682],
      [3.113, 3.177, 1.133, -0.099, 0.597],
      [4.783, 3.487, 1.106, -0.072, 0.453],
      [6.162, 3.193, 0.944, -0.071, 0.46],
    ],
    true,
  )
  for (const x of [-6.671, -1.379, 3.424, 5.429]) roof.post(x, 0.139)
  t.box(p.frame, [-0.641, 1.477, -0.946], [12.173, 2.862, 0.141])
  t.box(p.rib, [-0.619, 2.695, -0.796], [12.328, 0.347, 0.464])
  for (const s of signs) {
    const x = s * 5.978 - 0.618
    t.box(p.rib, [x, 0.921, -0.629], [0.233, 1.778, 0.687])
    t.beam(p.trim, [x, 1.776, -0.492], roof.at(x, 0.423, 0.017), 0.154, 0.217)
  }
  t.box(p.frame, [-1.368, 0.451, 0.708], [8.297, 0.902, 0.639])
  t.box(straw, [-1.368, 0.947, 0.746], [8.521, 0.164, 0.843], fine ? 0.041 : 0)
  t.box(p.rib, [-1.368, 0.546, 1.016], [8.193, 0.493, 0.179])
  t.box(b.seat, [-1.368, 0.533, 1.106], [7.82, 0.349, 0.068])
  t.box(p.dark, [-1.368, 0.827, 1.087], [8.023, 0.096, 0.138])
  t.box(lamp, [-1.368, 0.841, 1.164], [7.915, 0.042, 0.036])
  t.box(p.flank, [4.328, 0.547, -0.171], [2.216, 1.094, 1.492])
  t.box(ceramic, [4.328, 1.086, -0.141], [2.373, 0.148, 1.55], fine ? 0.027 : 0)
  const bottleCount = fine ? 3 : 2
  for (let i = 0; i < bottleCount; i++) urn(b, 3.61 + 0.712 * i, -0.027, 1.157)
  // Long yellow light hidden behind the pass. The attendant has a
  // continuous standing aisle with a return at the left-hand end.
  t.box(b.seat, [-1.327, 1.72, -0.718], [8.537, 0.164, 0.52])
  t.box(p.frame, [-1.327, 1.588, -0.629], [7.692, 0.121, 0.109])
  t.box(lamp, [-1.327, 1.529, -0.632], [7.549, 0.051, 0.086])
  const name = 'DAY BREAD'
  board(b, name, -1.823, 2.438, 1.017, 5.628, 0.686, lamp)
  hang(b, roof, -1.823, 2.635, 1.017, 5.628)
  const x = -2.727
  t.box(p.frame, [x, 1.078, 0.756], [4.157, 0.122, 0.664])
  t.box(p.glass, [x, 1.316, 1.079], [4.102, 0.416, 0.057])
  t.box(alloy, [x, 1.542, 1.081], [4.283, 0.063, 0.069])
  for (const s of signs) {
    t.box(p.flank, [x + s * 2.037, 1.313, 0.763], [0.113, 0.468, 0.686])
  }
  for (let i = 0; i < (fine ? 10 : 5); i++) {
    const u = x + (0.391 * (i % 5) - 0.782) * 2
    const z = i < 5 ? 0.571 : 0.894
    const m = i % 3 === 0 ? sand : straw
    t.loft(
      m,
      [
        [-0.321, 0.067, 0.089, 0.039],
        [-0.229, 0.127, 0.142, 0.078],
        [0.217, 0.126, 0.142, 0.077],
        [0.297, 0.071, 0.087, 0.041],
      ],
      [u, 1.257, z],
    )
    if (!fine) continue
    for (const q of [-1, 0, 1])
      t.beam(
        b.seat,
        [u + 0.099 * q - 0.022, 1.383, z - 0.062],
        [u + 0.099 * q + 0.021, 1.383, z + 0.062],
        0.014,
        0.021,
      )
  }
  // One tilted till and a pair of insulated bread lockers.
  t.box(p.frame, [1.684, 1.248, 0.664], [0.342, 0.468, 0.318])
  t.box(p.flank, [1.684, 1.513, 0.778], [0.886, 0.543, 0.192], fine ? 0.038 : 0)
  t.box(p.glass, [1.684, 1.513, 0.875], [0.771, 0.398, 0.047])
  t.box(signal, [1.684, 1.548, 0.903], [0.584, 0.103, 0.027])
  if (!fine) return
  for (const q of [-1, 1]) {
    const u = -2.719 + q * 1.748
    milled(t, p.flank, [u, 2.171, -0.731], 3.266, 0.744, 0.382, 0.12, 0.019, 2)
    milled(t, p.glass, [u, 2.171, -0.536], 3.013, 0.518, 0.084, 0.102, 0.017, 2)
    formedTube(
      t,
      alloy,
      [
        [u - 0.572, 2.294, -0.514],
        [u - 0.572, 2.294, -0.392],
        [u + 0.572, 2.294, -0.392],
        [u + 0.572, 2.294, -0.514],
      ],
      0.028,
      0.064,
      8,
    )
    t.box(lamp, [u, 2.014, -0.478], [2.626, 0.046, 0.041])
  }
  for (const dx of [-0.28, 0, 0.28]) t.box(straw, [1.684 + dx, 1.411, 0.907], [0.127, 0.064, 0.024])
  for (let i = 0; i < 4; i++) {
    const c = 0.093 + 0.26 * i
    const y = 1.026
    t.turn(
      i % 2 ? ceramic : enamel,
      [c, y, 0.581],
      [
        [0, 0],
        [0, 0.081],
        [0.2, 0.106],
        [0.207, 0.096],
        [0.037, 0.071],
        [0.037, 0],
      ],
      12,
      [Y, Z, X],
    )
  }
  for (const s of signs) {
    formedTube(
      t,
      alloy,
      [
        [x + s * 1.843, 1.117, 0.619],
        [x + s * 1.843, 1.583, 0.619],
        [x + s * 1.843, 1.583, 1.047],
        [x + s * 1.843, 1.317, 1.047],
      ],
      0.017,
      0.038,
      8,
    )
  }
}

function reader(b: Stand, x: number, z: number) {
  const { p, t, fine } = b
  t.box(p.frame, [x, 0.769, z], [0.29, 1.538, 0.378])
  t.box(alloy, [x, 0.133, z], [0.573, 0.247, 0.591], fine ? 0.034 : 0)
  if (fine) {
    milled(t, b.ink, [x, 1.343, z], 0.574, 0.822, 0.528, 0.116, 0.027, 3)
    press(
      t,
      p.rib,
      [x, 1.453, z + 0.274],
      [
        [-0.018, 0.472, 0.437, 0.065],
        [0.015, 0.439, 0.406, 0.049],
        [0.016, 0.383, 0.347, 0.031],
        [0.003, 0.356, 0.338, 0.026, seam],
      ],
      3,
    )
    t.box(p.glass, [x, 1.453, z + 0.265], [0.371, 0.347, 0.038])
    for (let j = 0; j < 4; j++) {
      const q = x + (j - 1.5) * 0.068
      t.box(j === 0 ? lamp : signal, [q, 1.443, z + 0.286], [0.026, 0.148 - j * 0.024, 0.014])
    }
    t.box(seam, [x, 1.161, z + 0.259], [0.419, 0.086, 0.057])
    t.box(bronze, [x, 1.144, z + 0.29], [0.36, 0.019, 0.127])
    for (const s of signs) captive(t, [x + s * 0.177, 1.039, z + 0.264], 0.029, false)
  } else {
    t.box(b.ink, [x, 1.343, z], [0.574, 0.822, 0.528])
    t.box(p.glass, [x, 1.453, z + 0.266], [0.395, 0.338, 0.035])
    t.box(signal, [x, 1.532, z + 0.29], [0.287, 0.046, 0.016])
  }
}

function tram(b: Stand) {
  const { t, g, p, ice, copper, fine } = b
  const roof = hood(b, [
    [-7.983, 3.646, 0.747, 0.276, -0.423],
    [-6.829, 3.535, 1.076, 0.314, -0.417],
    [-4.836, 3.237, 1.139, 0.389, -0.331],
    [0.914, 3.014, 1.162, 0.293, -0.208],
    [4.262, 3.243, 1.107, 0.243, -0.109],
    [6.524, 3.811, 1.019, 0.211, -0.423],
    [7.736, 4.013, 0.762, 0.126, -0.45],
  ])
  const legs = [-6.737, -4.321, 0.894, 4.772, 6.516]
  for (const x of legs) roof.post(x)
  for (let i = 1; i < legs.length; i++) {
    const a = legs[i - 1],
      c = legs[i],
      x = 0.5 * (a + c)
    const w = c - a
    // Sealed wind panes rise behind the seating, with a more open
    // slatted sun screen on the hot world's centre panel.
    t.box(p.flank, [x, 0.281, -0.903], [w - 0.074, 0.343, 0.117])
    t.box(p.frame, [x, 2.383, -0.892], [w - 0.121, 0.213, 0.117])
    if (copper && i === 2) {
      for (let k = 0; k < 7; k++)
        t.box(p.flank, [x, 0.529 + k * 0.298, -0.842], [w - 0.122, 0.221, 0.146])
    } else {
      t.box(i === 1 ? p.rib : p.glass, [x, 1.366, -0.913], [w - 0.068, 1.919, 0.068])
      t.box(ice ? p.trim : p.rib, [x, 1.217, -0.87], [w - 0.147, 0.109, 0.057])
    }
    if (fine) {
      for (const y of [0.45, 2.291]) t.pipe(alloy, [a, y, -0.857], [c, y, -0.857], 0.041, 8)
      for (const x of [a + 0.23, c - 0.23]) {
        t.box(p.rib, [x, 2.359, -0.812], [0.093, 0.167, 0.13])
        t.pipe(p.frame, [x, 2.353, -0.761], [x, 2.353, -0.714], 0.028, 6)
      }
    }
  }
  for (const [x, w] of [
    [-2.981, 2.227],
    [-0.407, 2.11],
    [2.059, 1.884],
  ])
    seat(b, x, -0.238, w, true)
  // Leave the eastern bay clear for a wheelchair facing the road.
  t.beam(p.flank, [4.823, 0.898, -0.684], [6.534, 0.898, -0.684], 0.089, 0.116)
  for (const x of [4.884, 6.461]) t.beam(p.frame, [x, 0.901, -0.931], [x, 0.901, -0.617], 0.155, 0.138)
  reader(b, -6.721, 0.473)
  const sign = b.ice ? 'NORTH LINE' : b.copper ? 'PORT LINE' : 'RIVER LINE'
  board(b, sign, -2.469, 2.618, 1.024, 5.933, 0.685, signal)
  hang(b, roof, -2.469, 2.852, 1.024, 5.933)
  t.box(p.frame, [5.718, 1.537, -0.692], [1.521, 1.763, 0.417])
  const mapX = 5.736
  t.box(p.dark, [mapX, 1.562, -0.477], [1.393, 1.567, 0.027])
  inscription(g, 'TRAM', [mapX, 2.18, -0.455], 1.128, 0.267, lamp)
  const colors = [p.trim, signal, lamp]
  for (let j = 0; j < 3; j++) {
    const x = 5.284 + j * 0.189
    t.box(colors[j], [x, 1.464, -0.45 + j * 0.033], [0.064, 0.97, 0.035])
    const y = 1.371 + j * 0.194
    t.box(colors[j], [0.5 * (x + 6.155), y, -0.446 + j * 0.033], [6.155 - x, 0.043, 0.039])
    if (fine)
      for (const dy of [-0.193, 0, 0.193]) {
        t.pipe(
          ceramic,
          [x, 1.379 + dy, -0.447 + j * 0.033],
          [x, 1.379 + dy, -0.401 + j * 0.033],
          0.057,
          10,
        )
      }
  }
  const panelX = -5.501
  t.box(p.frame, [panelX, 1.578, -0.681], [2.115, 1.539, 0.394])
  t.box(p.dark, [panelX, 1.597, -0.48], [1.912, 1.341, 0.04])
  inscription(g, 'NEXT', [panelX, 2.048, -0.451], 1.529, 0.237, lamp)
  if (!fine) return
  const list = ice
    ? ['EAST', 'FERRY', 'HILL']
    : copper
      ? ['SHOPS', 'YARD', 'DOCKS']
      : ['MARKET', 'PARK', 'WEST']
  for (const [i, name] of list.entries()) {
    const y = 1.737 - i * 0.286
    inscription(g, name, [panelX - 0.144, y, -0.452], 1.177, 0.209, i === 0 ? signal : paper)
    for (let j = 0; j < 3; j++)
      t.box(j <= i ? lamp : p.rib, [panelX + 0.556 + j * 0.093, y, -0.444], [0.051, 0.103, 0.036])
  }
  for (const i of [0, 1]) {
    const q = i ? 0.897 : -4.321
    const root = roof.at(q, 0.095)
    formedTube(
      t,
      alloy,
      [
        [q, root[1] - 0.573, -0.807],
        [q, root[1] - 0.511, -0.362],
        roof.at(q, 0.677, -0.094),
        roof.at(q, 0.856, 0.023),
      ],
      0.035,
      0.094,
      8,
    )
  }
}

function exchange(b: Stand) {
  const { t, p, fine } = b
  const roof = hood(b, [
    [-7.216, 3.168, 0.802, 0.131, -0.081],
    [-6.314, 3.268, 1.073, 0.193, -0.139],
    [-3.278, 3.411, 1.101, 0.113, -0.191],
    [0.815, 3.646, 1.124, 0.157, -0.298],
    [2.878, 3.743, 1.127, 0.112, -0.286],
    [3.714, 3.257, 0.974, 0.173, -0.29],
    [6.876, 2.873, 0.853, 0.19, -0.292],
  ])
  for (const x of [-6.334, -3.145, 2.813, 6.283]) roof.post(x, x === -3.145 || x === 6.283 ? 0.177 : 0)
  // The insulated cabin stands clear of the drain rail. A shallow
  // chamfer wraps the ribbed side wall onto the threshold and header.
  t.loft(
    p.rib,
    [
      [-6.38, 1.336, 0.718, 0.127],
      [-6.15, 1.608, 0.908, 0.172],
      [2.374, 1.682, 0.929, 0.068, 0.074],
      [2.761, 1.493, 0.643, 0.033, 0.033],
    ],
    [-0.002, 1.608, -0.139],
  )
  for (const x of [-5.934, -3.212, 2.125]) {
    t.box(p.frame, [x, 1.567, 0.774], [0.194, 3.091, 0.311])
    t.beam(p.flank, [x, 2.931, 0.869], roof.at(x, 0.934, 0.059), 0.219, 0.223)
  }
  // Access hatch with a vision panel, mechanical override and elbow pull.
  t.box(p.frame, [-4.556, 1.402, 0.769], [2.263, 2.804, 0.18])
  t.box(p.flank, [-4.556, 1.333, 0.856], [1.988, 2.543, 0.073])
  t.box(p.glass, [-4.532, 1.826, 0.894], [1.388, 0.976, 0.047])
  t.box(p.dark, [-4.57, 0.273, 0.927], [1.701, 0.302, 0.132])
  t.box(lamp, [-4.57, 2.704, 0.903], [1.539, 0.067, 0.143])
  if (fine) {
    press(
      t,
      p.rib,
      [-4.532, 1.826, 0.899],
      [
        [-0.022, 1.537, 1.128, 0.157],
        [0.058, 1.467, 1.08, 0.13],
        [0.058, 1.247, 0.877, 0.083],
        [0.012, 1.216, 0.831, 0.077, seam],
      ],
      3,
    )
    formedTube(
      t,
      alloy,
      [
        [-3.882, 0.936, 0.871],
        [-3.882, 0.936, 1.092],
        [-3.882, 1.361, 1.092],
        [-3.882, 1.361, 0.89],
      ],
      0.028,
      0.073,
      9,
    )
    milled(t, seam, [-4.553, 1.115, 0.942], 0.974, 0.271, 0.137, 0.079, 0.017, 2)
    legend(t, label.warning, [-4.553, 1.112, 1.018], 0.892, 0.223)
    for (const y of [0.307, 1.294, 2.427]) {
      t.box(p.frame, [-5.57, y, 0.905], [0.194, 0.173, 0.091])
      t.pipe(alloy, [-5.512, y - 0.113, 0.943], [-5.512, y + 0.113, 0.943], 0.032, 8)
    }
  }
  const mid = -0.494
  t.box(p.dark, [mid, 1.879, 0.859], [4.784, 1.798, 0.319])
  t.box(p.glass, [mid, 1.903, 1.009], [4.609, 1.483, 0.088])
  t.box(p.flank, [mid, 1.137, 0.945], [4.98, 0.162, 0.569], fine ? 0.023 : 0)
  t.box(p.trim, [mid, 0.979, 0.875], [4.674, 0.166, 0.294])
  t.box(p.dark, [mid, 1.811, 1.059], [0.099, 1.413, 0.095])
  t.box(p.frame, [mid, 2.487, 1.066], [4.709, 0.096, 0.076])
  board(b, 'DISPATCH', mid, 2.967, 1.091, 4.663, 0.629, lamp)
  hang(b, roof, mid, 3.038, 1.091, 4.663)
  const x = 4.926
  t.box(p.frame, [x, 1.071, -0.583], [2.794, 2.142, 0.961])
  t.box(p.flank, [x, 1.093, -0.074], [2.618, 1.997, 0.136])
  t.box(p.rib, [x, 0.641, 0.023], [2.399, 0.874, 0.161])
  t.box(p.frame, [x, 1.597, 0.061], [2.371, 0.68, 0.191])
  legend(t, label.cargo, [x, 1.607, 0.164], 2.139, 0.546, 0.25)
  t.box(p.trim, [x, 1.156, 0.18], [2.887, 0.114, 0.693])
  t.box(p.frame, [3.327, 1.617, -0.753], [0.238, 3.227, 0.334])
  t.beam(p.trim, [3.358, 2.321, -0.738], [6.389, 2.321, -0.738], 0.166, 0.319)
  // Roof exhaust shrouds and the shallow, street-accessible service bay.
  for (let i = 0; i < 2; i++) {
    const u = -5.17 + 1.192 * i
    const foot = roof.at(u, 0.354)
    t.pipe(p.frame, add(foot, [0, -0.094, 0]), add(foot, [0, 0.439, 0]), 0.496, fine ? 12 : 6, 0.448)
    t.pipe(p.flank, add(foot, [0, 0.404, 0]), add(foot, [0, 0.693, 0]), 0.466, fine ? 12 : 6, 0.389)
    if (!fine) continue
    t.pipe(p.dark, add(foot, [0, 0.675, 0]), add(foot, [0, 0.706, 0]), 0.361, 14)
    for (let j = -3; j <= 3; j++) {
      const z = j * 0.091,
        w = Math.sqrt(0.354 * 0.354 - z * z)
      t.beam(alloy, add(foot, [-w, 0.718, z]), add(foot, [w, 0.718, z]), 0.044, 0.054)
    }
  }
  if (!fine) return
  for (let i = 0; i < 6; i++) {
    t.box(p.frame, [x, 0.342 + i * 0.11, 0.126], [2.159, 0.059, 0.112])
    t.box(i === 4 ? p.trim : alloy, [mid, 0.223 + i * 0.119, 0.806], [4.339, 0.083, 0.156])
  }
  t.box(paper, [0.547, 1.331, 1.133], [1.101, 0.231, 0.162])
  legend(t, label.lift, [0.547, 1.331, 1.221], 0.82, 0.198, 0.2)
  for (const i of signs) {
    const q = x + i * 0.776
    formedTube(
      t,
      bronze,
      [
        [q, 0.738, 0.075],
        [q, 0.738, 0.287],
        [q, 0.538, 0.287],
        [q, 0.538, 0.11],
      ],
      0.029,
      0.071,
      8,
    )
    t.box(seam, [q, 1.968, -0.01], [0.531, 0.117, 0.093])
    t.box(signal, [q, 1.983, 0.044], [0.342, 0.038, 0.052])
  }
  for (let i = 0; i < 3; i++) {
    const h = 2.493 + i * 0.143,
      z = -0.787 + i * 0.142
    formedTube(
      t,
      i === 2 ? bronze : p.rib,
      [
        [2.532, h - 0.311, z],
        [3.104, h - 0.311, z],
        [3.104, h, z],
        [5.949, h, z],
        [5.949, 2.097, z],
      ],
      0.041,
      0.097,
      8,
    )
  }
}

export function canopy(g: Works, theme: PortTheme, type: number, lod: number) {
  const b = drawing(g, theme, lod)
  switch (type) {
    case 0:
      garden(b)
      break
    case 1:
      bakery(b)
      break
    case 2:
      tram(b)
      break
    case 3:
      exchange(b)
      break
  }
  shelterSigns(g, theme, type, lod)
}
