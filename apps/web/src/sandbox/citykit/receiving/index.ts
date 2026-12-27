import type { Yard } from '../../urban/admiralty/works'
import { inscription } from '../../urban/estates/front'
import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { finishedWorks } from '../surface.ts'
import { beacon, guard, station } from '../freightwing/station'
import { type Finish, type Point, plate, rail, rect } from '../transfer/folds'
import { signed } from '../transfer/plan'
import apron from '../../urban/admiralty/apron/clearance.json' with { type: 'json' }

// Apron coordinates are metres from the terminal's surveyed origin. Use
// the same anchor in all three drawings. No offset is applied to the deck.
function shop(yard: Yard, name: string) {
  const g = finishedWorks(yard.g, yard.theme, 'receiving-' + name)
  const d = station({ ...yard, g, t: g.g })
  const { top, mid, dark, steel, seal, leg, front } = d
  const block = (x: number, z: number, base: number, cap: number, w: number, r: number,
    m: Finish, cut = 0, lip = 0, roof = m) =>
    plate(top, rect(x - w, x + w, -z - r, -z + r, cut), base, cap, roof, m,
      mid ? lip : 0, steel, base > 0 ? dark : undefined)
  const run = (x: number, y: number, z: number, w: number, size: number, m: Finish) =>
    rail(front, [[x - w, y], [x + w, y]], size, z - size * 0.5, z + size * 0.5, m, dark, seal)
  const sign = (label: string, x: number, y: number, z: number, w: number, h: number) => {
    plate(front, rect(x - w, x + w, y - h, y + h, 0.249 * h), z - 0.104, z + 0.128,
      seal, leg, mid ? 0.057 : 0, steel)
    inscription(g, label, [x, y, z + 0.152], 1.741 * w, 1.587 * h, d.glow, true, true)
  }
  return { ...d, block, run, sign }
}

type Bay = ReturnType<typeof shop>
const oxide = metal.enamel(0x734d39)
const zinc = metal.satin(0x979f9d)
const ash = metal.grit(0x494541)
const phenolic = metal.grit(0x5c5043)

// Intermodal box and airfreight can. The latter has the cut lower chine
// of a belly hold. Long boxes stack on the flat land between corner keys.
function consignment(b: Bay, x: number, z: number, y: number, n: number, air = false) {
  const { front, top, dark, seal, steel, hull, leg, edge, stripe, mid, fine, block, run } = b
  const coat = [leg, oxide, hull, b.band, phenolic, b.ice ? edge : steel, ash][n % 7]
  const w = air ? 1.59 : 3.03, r = air ? 1.183 : 1.219
  const h = y + (air ? 2.36 : 2.591)
  const l = x - w, u = x + w, f = z + r
  const k = air ? 0.516 : 0.127
  const shape: Point[] = [
    [l + k, y], [u - k, y], [u, y + k], [u, h - 0.163],
    [u - 0.163, h], [l + 0.163, h], [l, h - 0.163], [l, y + k],
  ]
  plate(front, shape, z - r, f, coat, coat, mid ? 0.067 : 0, steel, dark)
  front.applique(air ? tile.shutter : tile.rib, coat[0], l + k + 0.103, u - k - 0.103,
    y + k + 0.067, h - 0.237, f + 0.063)
  run(l + 0.778, h - 0.416, f + 0.093, 0.331, 0.102, edge)
  if (mid || !air || n % 2 === 0)
    b.back.applique(air ? tile.rib : tile.shutter, n % 2 ? 0x465053 : 0x605854,
      -x - w + k + 0.097, -x + w - k - 0.097, y + k + 0.046, h - 0.231, r - z + 0.083)
  if (!mid) return
  for (const s of signed) {
    const p = -x + (air ? 0.819 : 2.142) * s
    rail(b.back, [[p, y + k + 0.103], [p, h - 0.127]],
      0.126, r - z + 0.038, r - z + 0.141, zinc, dark, seal)
    const q = -x + 0.427 * s
    if (!air) rail(b.back, [[q, y + 0.267], [q, h - 0.246]], 0.082, r - z + 0.072, r - z + 0.125, leg, dark)
  }
  const t = w - 0.115
  for (const s of signed) {
    const q = x + s * t
    rail(front, [[q - s * (k - 0.022), y + 0.082], [q, y + k + 0.06], [q, h - 0.084]],
      0.127, f - 0.109, f + 0.12, steel, dark, seal)
    rail(top, [[q, -f + 0.036], [q, -z + r - 0.045]], 0.143, h - 0.194, h - 0.016, zinc, dark)
    const a = b.end(s)
    const pos = s * x + w
    a.applique(air ? tile.rib : tile.shutter, n % 2 ? 0x4b5352 : 0x62655e,
      -s * z - 0.947, -s * z + 0.947, y + k + 0.111, h - 0.279, pos + 0.069)
    for (const j of signed) {
      const q = -s * z + j * 0.512
      rail(a, [[q, y + k + 0.132], [q, h - 0.205]], 0.081, pos + 0.023, pos + 0.123, zinc, dark, seal)
      if (fine)
        for (const v of [y + k + 0.231, y + k + 0.713, h - 0.384]) {
          rail(a, [[q - 0.123, v], [q + 0.123, v]], 0.113, pos + 0.053, pos + 0.15, leg, seal)
        }
    }
  }
  if (air) {
    for (const j of signed) {
      const a = x + j * 0.754
      rail(front, [[a, y + 0.193], [a, h - 0.09]], 0.087, f - 0.013, f + 0.133, seal, steel)
      run(a, y + 0.864, f + 0.155, 0.098, 0.122, stripe)
    }
  } else {
    const count = fine ? 12 : 6
    for (let j = 0; j < count; j++) {
      const q = x - 2.176 + 4.572 * j / count
      rail(front, [[q, y + 0.238], [q, h - 0.238]], fine ? 0.063 : 0.089,
        f + 0.024, f + 0.107, coat, dark)
    }
    for (let i = 0; i < (fine ? 9 : 3); i++) {
      const u = l + 0.796 + i * (fine ? 0.533 : 1.712)
      rail(top, [[u, -z - 1.017], [u, -z + 1.017]], 0.178, h - 0.061, h + 0.014, leg, seal)
    }
  }
  // Waybill pocket, weight stripe and stencil are fixed to the panel.
  // Keep the identification field on the visible long face and the roof
  // so it can be picked out on the first airside pass.
  const tag = n % 3 ? edge : stripe
  const xx = x + (air ? 0 : n % 2 ? 1.317 : -0.926)
  plate(front, rect(xx - 0.511, xx + 0.523, h - 1.241, h - 0.571, 0.072),
    f + 0.034, f + 0.137, n % 2 ? dark : tag, steel, 0.023, dark)
  inscription(b.g, ['TX','RL','UX','FE','OT','OX','LE'][n % 7], [xx, h - 0.898, f + 0.156],
    0.872, 0.51, n % 2 ? edge : seal, true)
  rail(top, [[l + 0.162, -z - 0.771], [l + 0.804, -z - 0.771]], 0.24,
    h - 0.041, h + 0.022, tag, steel)
  // These short, asymmetric stains collect under the pressings, off
  // the hinge side. Their shallow returns intersect the rolled sheet.
  if (!fine) return
  for (const s of signed) {
    const q = x + s * (w - 0.277)
    const a = n % 2 ? 0.336 : 0.527
    rail(front, [[q, h - 0.176], [q, h - a]], 0.097, f - 0.018, f + 0.019, ash, dark)
    for (const dy of [y + k + 0.127, h - 0.143]) {
      block(x + s * (w - 0.143), f + 0.061, dy - 0.076, dy + 0.087,
        0.129, 0.103, dark, 0.036, 0.022, steel)
    }
  }
  block(u - 0.76, f + 0.087, y + 0.859, y + 1.24, 0.233, 0.072, edge, 0.019)
  for (let j = 0; j < 6; j++) {
    const q = u - 0.935 + j * 0.064
    rail(front, [[q, y + 0.927], [q, y + 1.167]], j % 3 ? 0.024 : 0.047,
      f + 0.148, f + 0.174, dark, seal)
  }
}

// East berth. A rail-mounted straddle portal lifts a six-metre freight
// box on four independent falls. The car moves across the rail gauge.
function straddle(b: Bay, x: number, centre: number) {
  const { front, top, dark, steel, leg, edge, seal, stripe, screen, mid, dry, ice, block, run } = b
  const z = centre + (ice ? 1.474 : dry ? -1.051 : 0.664)
  const t = x + (ice ? 2.432 : dry ? -3.165 : 0.764)
  const y = dry ? 5.293 : ice ? 4.674 : 4.117
  const half = 13.332
  const spread = 1.748
  const knee = ice ? 3.2 : dry ? 1.98 : 2.624
  const height = ice ? 11.74 : dry ? 11.257 : 10.913
  const cap = height + 0.658
  const path: Point[] = [
    [x - half, 0.881], [x - half, height - knee], [x - half + knee, height],
    [x + half - knee, height], [x + half, height - knee], [x + half, 0.881],
  ]
  for (const s of signed) {
    const q = x + half * s
    const v = z + spread * s
    rail(top, [[q, 9.782 - centre], [q, -9.782 - centre]], 0.581, 0, 0.26, steel, dark)
    block(q, z, 0.214, 1.216, 0.893, 4.264, leg, 0.562, 0.157, steel)
    rail(front, path, 1.316, v - 0.637, v + 0.637, s > 0 ? leg : dark, steel, dark)
    const paint: Point[] = path.map(([p, q], i) => [p, i && i < 5 ? q : 1.493])
    rail(front, paint, 0.344, v + 0.611, v + 0.806, stripe, dark)
    for (const m of signed) {
      block(q, z + m * 3.528, 0.189, 1.504, 0.833, 0.821, dark, 0.233, 0.153, steel)
    }
    if (mid) {
      rail(top, [[x - half + knee, -v], [x + half - knee, -v]], 0.304, cap - 0.108, cap + 0.161, zinc, dark)
      for (const h of [1.284, 5.823, height - knee]) {
        block(q, z, h - 0.228, h + 0.238, 0.49, 1.856, steel, 0.165, 0.069)
      }
      for (const a of signed) {
        const flank = b.end(a)
        const p = q * a + 0.622
        rail(flank, [[-z * a - 1.612, 1.463], [-z * a + 1.612, 4.687]],
          0.291, p - 0.197, p + 0.135, leg, steel, dark)
        rail(flank, [[-z * a + 1.612, 5.968], [-z * a - 0.884, 8.464]],
          0.242, p - 0.161, p + 0.129, steel, leg, dark)
      }
    }
  }
  block(t, z, cap - 0.059, cap + 0.729, 4.212, 2.275, dark, 0.55, 0.129, steel)
  block(t - 1.163, z, cap + 0.628, cap + 1.774, 2.289, 1.703, leg, 0.417, 0.122, edge)
  block(t + 2.772, z + 0.274, cap + 0.682, cap + 1.282, 1.116, 0.983, stripe, 0.272, 0.086)
  beacon(b, t - 2.931, z + 0.869, cap + 1.774, cap + 2.684, true)
  const lug = y + 2.591
  consignment(b, t, z, y, 1)
  block(t, z, lug, lug + 0.407, 3.188, 1.302, stripe, 0.224, 0.091, steel)
  for (const s of signed) {
    const q = t + s * 2.516
    for (const m of signed) {
      const v = z + m * 0.871
      block(q, v, lug + 0.364, cap + 0.016, 0.079, 0.076, dark)
      if (mid) {
        block(q, v, lug + 0.228, lug + 0.748, 0.285, 0.203, leg, 0.101, 0.053, steel)
        block(q, v, cap - 0.326, cap + 0.17, 0.381, 0.227, steel, 0.115)
      }
    }
  }
  // Carry the return feed on the beam on the far side of the hoist.
  // The exposed turn and the frost gallery change its whole silhouette.
  const rear = z - spread - 0.637
  const left = x - half + knee
  if (ice) {
    const q = rear - 0.845
    plate(front, rect(left - 0.627, x + 9.433, cap - 1.218, cap + 1.692, 0.547),
      q - 1.129, rear + 0.189, leg, dark, mid ? 0.083 : 0, steel, leg)
    block(x - 0.589, q, cap + 1.602, cap + 2.082, 10.569, 1.269, steel, 0.525, 0.148, edge)
    for (const s of signed) {
      const u = x + s * 8.371
      block(u, q, cap + 1.987, cap + 2.65, 0.643, 1.011, dark, 0.237, 0.098, steel)
      block(u, q, cap - 1.536, cap - 0.978, 0.57, 1.143, steel, 0.224, 0.053, edge)
    }
    if (mid) {
      for (let i = 0; i < 6; i++) {
        const u = left + 1.317 + 3.081 * i
        b.back.applique(i === 0 || i === 4 ? tile.vent : tile.ribbon,
          i % 3 ? 0x47565f : 0x405259, -u - 1.289, -u + 1.289,
          cap - 0.703, cap + 1.124, 1.199 - q)
        block(u, q, cap + 2.037, cap + 2.243, 0.113, 1.026, leg)
      }
    }
  } else if (dry) {
    // A high-side breathing bank shields the manual brake. The deep,
    // diagonal cheek doubles as a mounting flange for the filter rack.
    const q = rear - 0.991
    const line: Point[] = [
      [left - 1.814, cap - 5.228], [left - 1.814, cap - 2.215],
      [left + 1.014, cap + 0.613], [left + 3.464, cap + 0.613],
    ]
    rail(front, line, 0.856, q - 1.036, rear + 0.488, steel, leg, dark)
    block(left + 1.639, q, cap + 0.237, cap + 1.736, 2.167, 1.213, leg, 0.473, 0.147, steel)
    if (mid) {
      for (let i = 0; i < 8; i++) {
        const u = left - 0.069 + i * 0.491
        block(u, q, cap + 1.652, cap + 2.08, 0.121, 1.086, steel, 0.072, 0.044)
      }
      b.back.applique(tile.vent, 0x584a40, -left - 3.136, -left - 0.19,
        cap + 0.496, cap + 1.476, 1.274 - q)
    }
  } else {
    const q = rear - 0.417
    const line: Point[] = [[left, cap - 0.149], [left, cap + 0.472],
      [left + 1.279, cap + 1.751], [x - 5.371, cap + 1.751], [x - 3.948, cap + 0.328],
      [x - 3.948, cap - 0.223]]
    rail(front, line, 0.484, q - 0.377, rear + 0.664, steel, leg, dark)
    block(left + 2.143, q, cap - 0.369, cap + 1.489, 0.828, 0.877, leg, 0.218, 0.081)
    if (mid) {
      rail(front, line.slice(1, 5), 0.171, rear + 0.647, rear + 0.819, stripe, dark)
      for (const s of signed)
        block(left + 2.143 + s * 0.593, q, cap + 1.348, cap + 2.049, 0.186, 0.846, edge, 0.119)
    }
  }
  const f = z + spread + 0.637
  const cab = x + half - knee - 2.909
  const window = rect(cab - 2.054, cab + 2.11, height - 3.17, height - 0.366, 0.539)
  plate(front, window, f - 2.718, f + 1.862, leg, dark, mid ? 0.196 : 0, steel, seal)
  plate(front, rect(cab - 1.813, cab + 1.854, height - 2.539, height - 0.754, 0.358),
    f + 1.807, f + 1.992, screen, dark, mid ? 0.09 : 0, steel)
  run(cab, height - 2.757, f + 1.884, 1.353, 0.117, b.glow)
  b.sign('LIFT', x - 5.281, height, f + 0.168, 3.583, 0.722)
  if (ice) {
    block(t - 0.114, z, cap + 1.64, cap + 2.249, 3.863, 1.974, edge, 0.53, 0.141)
    block(x - half, z, 1.131, height - knee + 0.184, 0.697, 1.684, leg, 0.462, 0.134)
  } else if (dry) {
    for (let j = 0; j < (mid ? 12 : 4); j++) {
      const q = t - 3.172 + j * (mid ? 0.359 : 1.154)
      block(q, z, cap + 1.653, cap + 2.214, mid ? 0.1 : 0.311, 1.813, steel)
    }
  } else {
    for (const s of signed)
      block(t - 1.187, z + s * 1.539, cap + 1.684, cap + 2.127, 2.38, 0.19, dark)
  }
  if (mid) {
    guard(b, front, x - half + knee + 0.123, x + half - knee, cap, f - 0.104)
    serviceBridge(b, x, z, t, f, height, half, knee, cab)
    for (const i of [-1, 0, 1]) {
      const u = cab + i * 1.145
      rail(front, [[u, height - 2.647], [u, height - 0.683]], 0.108, f + 1.79, f + 2.061, steel, dark)
    }
    front.applique(tile.vent, 0x575d5a, t - 3.112, t + 0.756, cap + 0.875, cap + 1.545, z + 1.781)
  }
  mule(b, x - 3.274, centre - 6.529, false)
  for (const [q, v, n, count] of [
    [-17.628, 6.718, 3, ice ? 3 : 2], [-17.628, 3.627, 0, 1],
    [17.731, -4.146, 2, dry ? 1 : 2], [17.731, -7.24, 5, 1],
    [6.418, -7.165, 4, 1], [-7.177, 7.28, 1, 1],
  ])
    for (let i = 0; i < count; i++) consignment(b, x + q, centre + v, i * 2.591, n + i * 2)
}

// West berth. Airfreight goes through a transverse customs reader. The
// roller table and queue keep the two-way tug route free on the south.
function bonded(b: Bay, x: number, z: number) {
  const { front, top, dark, steel, leg, edge, seal, stripe, mid, dry, ice, block, run } = b
  const a = x + 8.264
  const v = z + 1.283
  const h = ice ? 8.827 : dry ? 7.486 : 8.153
  const u = a + 0.836
  const route: Point[] = [
    [a - 4.539, 0], [a - 4.539, h - 1.765], [a - 2.774, h],
    [a + 2.774, h], [a + 4.539, h - 1.765], [a + 4.539, 0],
  ]
  for (const s of signed) {
    const q = v + s * 2.738
    rail(front, route, 1.497, q - 0.634, q + 0.634, leg, steel, dark)
    rail(front, route, 0.227, q + 0.608, q + 0.809, stripe, seal)
    block(a + s * 4.539, v, 0, h - 1.734, 0.618, 2.682, dark, 0.417, 0.108, steel)
    block(a + s * 4.539, v, 0, 1.678, 1.056, 3.565, leg, 0.606, 0.161, steel)
    const k = a + s * 3.682
    block(k, v, 1.176, h - 1.884, 0.29, 0.995, stripe, 0.157)
    block(k - s * 0.193, v, 1.53, h - 2.188, 0.183, 0.641, b.glow)
  }
  block(a, v, h - 0.477, h + 0.681, 3.081, 2.731, dark, 0.419, 0.138, steel)
  if (ice) {
    block(a, v, h + 0.524, h + 1.173, 3.854, 3.747, edge, 0.788, 0.183)
    for (const s of signed) block(a + s * 2.643, v, h + 0.832, h + 1.783, 0.431, 2.771, steel, 0.316)
  } else if (dry) {
    for (let i = 0; i < (mid ? 14 : 5); i++)
      block(a - 2.398 + i * (mid ? 0.371 : 1.199), v, h + 0.611, h + 1.404,
        mid ? 0.107 : 0.369, 3.389, steel)
  } else {
    const line: Point[] = [[a - 2.868, 2.393 - v], [a, 2.393 - v], [a + 0.797, 1.596 - v], [a + 0.797, -v - 2.631]]
    rail(top, line, 0.743, h + 0.539, h + 1.326, edge, steel)
  }
  beacon(b, a + 1.281, v - 0.238, h + 0.666, h + 2.318, true)
  const f = v + 3.526
  b.sign('BOND', a, h, f, 2.558, 0.847)
  run(a, h - 0.887, f - 0.171, 2.115, 0.146, b.glow)
  block(a, v, 0, 0.752, 2.537, 8.167, dark, 0.472, 0.07, steel)
  for (const s of signed) {
    const q = a + s * 2.37
    rail(top, [[q, 8.09 - v], [q, -8.09 - v]], 0.288, 0.704, 1.143, stripe, leg)
  }
  for (const [q, m] of [[-5.318, 2], [-0.494, 1], [5.016, 3]]) consignment(b, a, v + q, 0.752, m, true)
  if (mid) {
    const flank = b.end(1)
    for (let i = 0; i < (b.fine ? 33 : 15); i++) {
      const k = v - 7.777 + i * (b.fine ? 0.486 : 1.111)
      rail(flank, [[-k, 0.698], [-k, 0.764]], 0.17, a - 2.123, a + 2.123, zinc, seal, steel)
    }
    for (const s of signed) {
      const start = a + s * 4.539
      front.applique(tile.vent, 0x545c5e, start - 0.512, start + 0.512, 2.164, h - 2.169, f - 0.072)
    }
  }
  // The hand-over sled and returned cans sit north of every painted
  // diagonal. The first steel foot starts more than 1 m beyond the paint.
  mule(b, x + 17.41, z - 6.697, true)
  const lane = x - 11.263
  block(lane, z + 6.184, 0, 0.814, 9.279, 1.643, leg, 0.563, 0.087, steel)
  for (const i of [-2, -1, 0, 2])
    consignment(b, lane + i * 3.614, z + 6.184, 0.814, i + 4, true)
  block(lane, z + 1.024, 0, 0.573, 8.524, 1.723, dark, 0.453, 0.079, steel)
  for (const i of [-1, 1]) consignment(b, lane + i * 3.729, z + 1.024, 0.573, i + 1)
  block(u + 7.347, v, 0, 3.073, 1.718, 2.993, leg, 0.543, 0.146, steel)
  block(u + 7.347, v - 0.432, 2.913, 4.618, 1.611, 2.357, b.screen, 0.44, 0.147, dark)
  block(u + 7.347, v - 0.397, 4.553, 4.905, 1.867, 2.631, steel, 0.377, 0.087)
  front.applique(tile.shutter, 0x61635b, u + 6.107, u + 8.64, 0.183, 2.644, v + 3.064)
  shelter(b, lane, z)
  if (!mid) return
  const booth = u + 7.347
  for (const s of signed) {
    const q = booth + 1.374 * s
    rail(front, [[q, 0.137], [q, 2.329], [q - s * 0.397, 2.726]],
      0.179, v + 2.827, v + 3.157, steel, dark, seal)
    block(q, v + 1.732, 2.712, 4.666, 0.128, 0.259, steel, 0.073, 0.056)
    block(q, v + 3.19, 0, 0.79, 0.203, 0.256, seal, 0.081, 0.071, stripe)
    for (const m of signed) {
      const facing = b.end(s)
      const d = booth * s + 1.616
      const j = -s * (v + 1.22 * m)
      rail(facing, [[j, 2.789], [j, 4.774]], 0.136, d - 0.082, d + 0.106, leg, dark, seal)
      if (s > 0 && m > 0)
        facing.applique(tile.vent, 0x505358, -v - 1.859, -v + 1.936, 0.42, 2.337, d + 0.163)
    }
  }
  run(booth, 2.887, v + 2.966, 0.902, 0.123, b.glow)
  block(booth - 0.467, v + 0.417, 4.832, 5.556, 0.688, 0.997, dark, 0.16, 0.113, steel)
  for (let i = 0; i < 5; i++) {
    block(booth - 0.921 + i * 0.219, v + 0.417, 5.516, 5.672, 0.059, 0.882, leg)
  }
  beacon(b, booth + 1.297, v - 1.397, 4.905, 5.896, false)
  for (const s of signed) {
    const q = a + s * 4.539
    for (let j = 0; j < 4; j++) {
      const u = q - 0.623 + j * 0.337
      rail(front, [[u, 0.562], [u + 0.233, 0.795]], 0.162,
        v + 3.493, v + 3.608, edge, dark, seal)
    }
    block(q - s * 0.419, v + 3.371, 2.021, 3.753, 0.251, 0.396, dark, 0.126, 0.099)
    for (const j of signed)
      run(q - s * 0.419, 3.095 + j * 0.307, v + 3.742, 0.132, 0.198, j > 0 ? b.stop : b.glow)
  }
}

// Automated sideloader at the low bay and remote straddle shuttle at
// the heavy berth. Both use independent drives housed outside the tub.
// The lift has a moving carriage. The low chassis has four twist locks.
function mule(b: Bay, x: number, z: number, lift: boolean) {
  const { front, top, dark, leg, seal, stripe, steel, screen, mid, fine, dry, ice, block, run, t } = b
  const w = lift ? 2.517 : 4.631
  const coat = dry ? oxide : ice ? b.hull : b.band
  const axles = lift ? [-1.608, 1.523] : [-3.643, -1.92, 1.92, 3.643]
  const n = fine ? 24 : mid ? 16 : 12
  block(x, z, 0.393, 1.265, w, 1.271, dark, 0.47, 0.163, steel)
  block(x, z, 1.118, 1.498, w + 0.082, 1.493, coat, 0.393, 0.104, steel)
  for (const s of signed) {
    const f = z + s * 1.391
    const side = s > 0 ? front : b.back
    if (ice) {
      // Deep track skirts seal the heating manifold. Leave a pronounced
      // return over the leading shoe and a full-height maintenance hatch.
      plate(side, rect(s * x - w + 0.156, s * x + w - 0.156, 0, 1.263, 0.435),
        f * s - 0.291, f * s + 0.212, seal, dark, mid ? 0.067 : 0, steel, dark)
      rail(side, [[s * x - w + 0.462, 0.841], [s * x + w - 0.462, 0.841]], 0.331,
        f * s + 0.159, f * s + 0.31, leg, steel)
      if (mid) for (const q of axles) {
        const u = s * (q + x)
        t.pipe(steel, [x + q, 0.652, f + s * 0.162], [x + q, 0.652, f + s * 0.374], 0.41, n)
        rail(side, [[u - 0.118, 0.67], [u + 0.118, 0.67]], 0.147,
          f * s + 0.318, f * s + 0.436, stripe, dark)
      }
    } else {
      for (const q of axles) {
        const u = x + q
        const r = dry ? 0.652 : 0.619
        t.pipe(seal, [u, r, f - s * 0.286], [u, r, f + s * 0.185], r, n)
        if (!mid) continue
        t.pipe(steel, [u, r, f + s * 0.109], [u, r, f + s * 0.245], r * 0.717, n)
        t.pipe(dark, [u, r, f + s * 0.182], [u, r, f + s * 0.303], r * 0.514, n)
        t.pipe(stripe, [u, r, f + s * 0.269], [u, r, f + s * 0.358], r * 0.273, n)
        if (fine) {
          for (let j = 0; j < 8; j++) {
            const a = Math.PI * j / 4
            const X = u + Math.cos(a) * 0.253, y = r + Math.sin(a) * 0.253
            t.pipe(zinc, [X, y, f + s * 0.29], [X, y, f + s * 0.343], 0.038, 7)
          }
        }
      }
    }
    const lens = x + s * (w - 0.731)
    run(lens, 1.318, z + 1.523, 0.243, 0.113, s < 0 ? b.glow : b.stop)
    if (mid) {
      side.applique(tile.vent, dry ? 0x54443a : 0x48595e, s * x - 0.656, s * x + 0.656, 0.678, 1.106,
        s * f + (ice ? 0.414 : -0.054))
      const u = x + s * (w - 0.462)
      block(u, z, 0.478, 0.846, 0.599, 0.563, seal, 0.276, 0.098, leg)
    }
  }
  const k = x + (lift ? 1.098 : 3.927)
  block(k, z, 1.379, lift ? 2.71 : 1.933, lift ? 1.239 : 0.581, 1.238, coat, 0.318, 0.116, steel)
  const lid = lift ? 2.691 : 1.921
  block(k - 0.082, z, lid - 0.068, lid + 0.314, lift ? 1.182 : 0.541, 1.172, screen, 0.269, 0.051, dark)
  block(k - 0.047, z, lid + 0.243, lid + 0.418, lift ? 1.232 : 0.63, 1.213, steel, 0.218, 0.038)
  if (dry) {
    for (let i = 0; i < 4; i++)
      block(k - 0.47 + i * 0.297, z, lid + 0.374, lid + 0.592, 0.082, 1.04, ash)
  } else if (ice) {
    block(k, z, lid + 0.383, lid + 0.782, 0.599, 0.821, b.edge, 0.187, 0.101)
  }
  if (!lift) {
    for (const s of signed) {
      const u = x + s * 2.846
      for (const m of signed) {
        const v = z + m * 1.062
        block(u, v, 1.392, 1.681, 0.233, 0.226, stripe, mid ? 0.081 : 0)
        if (mid) block(u, v, 1.608, 1.799, 0.114, 0.095, dark, 0.043, 0.028)
      }
      if (mid) rail(top, [[u, 0.828 - z], [u, -0.828 - z]], 0.182, 1.437, 1.572, steel, dark)
    }
    return
  }
  const mast = x - w
  for (const s of signed) {
    const v = z + s * 0.798
    rail(front, [[mast - 2.477, 0.628], [mast, 0.628], [mast, 4.856]],
      0.243, v - 0.154, v + 0.154, leg, dark, seal)
    if (mid) {
      block(mast + 0.233, v, 1.327, 4.327, 0.177, 0.174, steel, 0.109)
      block(mast + 0.213, v, 3.859, 4.629, 0.117, 0.112, zinc)
      block(mast, v, 1.017, 1.73, 0.247, 0.33, stripe, 0.083, 0.052)
      rail(front, [[mast + 0.148, 3.086], [mast + 1.846, 1.388]],
        0.14, v - 0.102, v + 0.102, steel, dark, seal)
    }
  }
  block(mast, z, 4.519, 4.977, 0.297, 1.082, stripe, 0.161, 0.087, steel)
  block(mast - 1.483, z, 0.747, 0.96, 1.1, 1.007, dark, 0.104, 0.044, steel)
  block(mast - 1.483, z, 0.958, 2.38, 1.027, 0.904, phenolic, 0.108, 0.068, ash)
  for (const s of signed) {
    const u = mast - 1.483 + s * 0.697
    block(u, z, 0.867, 2.394, 0.073, 0.933, stripe)
  }
  if (mid) {
    front.applique(tile.vent, coat[0], k - 0.837, k + 0.936, 1.739, 2.442, z + 1.318)
    beacon(b, k - 0.967, z + 0.397, lid + 0.418, lid + 1.054, false)
    for (const s of signed) {
      run(mast - 1.48, 1.681 + s * 0.558, z + 0.919, 0.999, 0.079, steel)
    }
  }
}

export function receiving(d: Yard) {
  const [x, z] = apron[21], [u, v] = apron[22]
  bonded(shop(d, 'bond'), x, z)
  straddle(shop(d, 'lift'), u, v)
}

// The sheltered belt is independently replaceable. Piles at the ends
// carry its cantilever, keeping the two-metre aisle between tables open.
function shelter(b: Bay, x: number, z: number) {
  const { block, run, front, top, end, mid, fine, ice, dry, dark, leg, steel, seal, stripe, edge } = b
  const h = ice ? 6.609 : dry ? 5.871 : 5.327
  const a = z - 1.191
  const r = z + (ice ? 8.311 : dry ? 6.207 : 3.788)
  const elbow = dry ? 1.829 : 1.382
  for (const s of signed) {
    const q = x + s * 9.078
    const path: Point[] = [[-a, 0], [-a, h - elbow], [-a - elbow, h], [-r + 0.116, h]]
    rail(end(1), path, 0.517, q - 0.364, q + 0.364, leg, steel, dark)
    if (mid) {
      const conduit = path.map(([u, v], i): Point => [-s * (u + (i === 3 ? 0.271 : 0)), i ? v : 0.422])
      rail(end(-s), conduit, 0.196, -q * s + 0.337, -q * s + 0.452, stripe, seal)
      block(q, a, 0, 1.146, 0.461, 0.463, dark, 0.163, 0.083, steel)
      rail(front, [[q, 1.034], [q, h - elbow + 0.058]], 0.192,
        a - 0.073, a + 0.384, steel, dark)
    }
  }
  block(x, a + elbow, h - 0.656, h + 0.178, 9.201, 0.249, dark, 0, 0.071, steel)
  if (ice) {
    block(x, a + 0.341, 0, h + 0.062, 9.047, 0.244, leg)
    block(x, (a + r) / 2, h + 0.093, h + 0.696, 9.466, (r - a) / 2, edge, 0.608, 0.133)
    for (const s of signed) {
      const q = x + s * 8.987
      block(q - s * 0.619, r - 0.718, 0, h + 0.141, 0.316, 0.483, steel, 0.207, 0.112)
    }
    block(x, r - 0.413, h - 0.439, h + 0.235, 8.788, 0.216, dark)
    if (mid) {
      for (const s of signed) {
        const q = x + s * 8.987
        block(q, z + 3.883, 0, h + 0.211, 0.238, 3.911, leg, 0.193, 0.096)
        const u = s * (z + 3.882)
        end(s).applique(tile.rib, 0x637984, -u - 3.448, -u + 3.448, 0.562, h - 0.613, q * s + 0.316)
      }
      for (let i = 0; i < 5; i++) {
        const u = x - 7.192 + i * 3.596
        block(u, r - 0.488, h - 0.981, h + 0.269, 1.673, 0.306, leg, 0.18, 0.123)
        front.applique(tile.vent, 0x465964, u - 1.441, u + 1.441, h - 0.836, h - 0.167, r - 0.128)
      }
    }
  } else if (dry) {
    // Sun blades are free at their ends, leaving a path for abrasive
    // dust to fall through and a clear view of the loaded transport.
    const count = mid ? 9 : 4
    for (let i = 0; i < count; i++) {
      const u = a + elbow + 0.482 + 4.917 * i / (count - 1)
      block(x, u, h + 0.108, h + 0.557, 9.385, mid ? 0.174 : 0.449,
        i === 1 ? stripe : steel, 0, 0.074, i === 1 ? stripe : leg)
    }
    if (mid) {
      for (const s of signed) {
        const q = x + s * 3.366
        block(q, a + 4.547, h - 0.091, h + 0.252, 0.218, 2.783, dark, 0.091)
        rail(front, [[x + s * 8.991, 2.149], [x + s * 5.814, 5.326]],
          0.242, a - 0.139, a + 0.136, steel, seal, dark)
      }
      block(x, a, 5.183, 5.669, 6.214, 0.161, dark, 0.116, 0.043, steel)
    }
  } else {
    block(x, (a + r + elbow) / 2, h + 0.112, h + 0.391, 9.318, (r - a - elbow) * 0.5, leg)
    for (const s of signed)
      block(x, s < 0 ? a + elbow : r, h + 0.279, h + 0.69, 9.461, 0.198, steel)
    if (mid) {
      for (let i = -5; i <= 5; i++) {
        const q = x + i * 1.584
        rail(top, [[q, -a - elbow - 0.139], [q, -r + 0.126]], 0.119, h + 0.317, h + 0.473, steel, dark)
      }
      for (const s of signed) {
        const q = x + s * 9.304
        rail(end(s), [[-s * a, 0], [-s * a, h - elbow], [-s * (a + elbow), h], [-s * r, h]],
          0.191, q * s + 0.026, q * s + 0.322, seal, steel, dark)
      }
    }
  }
  if (!mid) return
  const rim = z + 7.828
  for (const s of signed) {
    run(x + s * 4.268, h - 0.216, a + elbow + 0.257, 2.978, 0.158, b.glow)
    block(x + s * 8.79, rim + 0.219, 0, 1.312, 0.194, 0.253, stripe, 0.069, 0.048, steel)
  }
  // Exposed roller ends and the empty drop position share a pitch.
  for (let i = 0; i < (fine ? 33 : 17); i++) {
    const u = x - 8.504 + i * (fine ? 0.5315 : 1.063)
    block(u, rim - 0.051, 0.241, 0.689, 0.117, 0.099, i % 6 ? dark : stripe, 0.033)
    if (u > x + 1.724 && u < x + 5.482)
      block(u, rim - 1.712, 0.767, 0.941, 0.091, 1.473, zinc, 0.037, 0.024)
  }
  run(x, 0.363, rim + 0.048, 8.612, 0.109, steel)
  if (fine) {
    for (const s of signed) {
      const q = x + s * 9.078
      for (let j = 0; j < 5; j++)
        block(q, a, 0.713 + j * 0.727, 0.805 + j * 0.727, 0.397, 0.424, steel, 0.081)
    }
  }
}

// Service ladder, rear festoon channel, the four bogie drives, and the
// operator's remote camera. There are no open passenger cabins here.
function serviceBridge(
  b: Bay, x: number, z: number, trolley: number, f: number, h: number,
  half: number, knee: number, cab: number,
) {
  const { front, top, dark, leg, steel, seal, edge, stripe, block, run, t, fine, dry, ice } = b
  const n = fine ? 22 : 14
  const left = x - half, right = x + half
  const a = left + knee, c = right - knee
  for (const q of [left, right]) {
    const s = q < x ? -1 : 1
    for (const m of signed) {
      const v = z + m * 3.529
      for (const sign of signed) {
        t.pipe(ash, [q + sign * 0.743, 0.738, v], [q + sign * 0.917, 0.738, v], 0.48, n)
        t.pipe(steel, [q + sign * 0.875, 0.738, v], [q + sign * 0.974, 0.738, v], 0.346, n)
        if (fine) {
          t.pipe(seal, [q + sign * 0.936, 0.738, v], [q + sign * 1.023, 0.738, v], 0.237, n)
          t.pipe(stripe, [q + sign * 0.986, 0.738, v], [q + sign * 1.082, 0.738, v], 0.146, n)
        }
      }
      block(q, v, 1.447, 1.969, 0.49, 0.517, leg, 0.157, 0.085, steel)
      block(q, v, 1.899, 2.141, 0.266, 0.282, b.yellow, 0.123, 0.037)
    }
    const u = q - 0.309 * s
    rail(front, [[u, 2.938], [u, h - knee - 0.221], [u - s * knee, h - 0.221]],
      0.13, f - 0.118, f + 0.192, seal, steel)
    for (const m of signed) {
      const v = z + 4.344 * m
      block(q, v, 0.334, 0.859, 0.447, 0.256, seal, 0.073, 0.054)
    }
    // Removable diagonal corner plates, visibly clear of the lift.
    const shoulder = q - s * knee
    const outer = q - s * 0.378
    const inner = shoulder - s * 0.308
    rail(front, [[outer, h - knee - 1.773], [outer, h - knee - 0.654], [inner, h + 0.032],
      [inner - s * 1.198, h + 0.032]], 0.292, f - 0.177, f + 0.11, steel, dark)
    for (let j = 0; j < 4; j++) {
      const u = q - 0.427 + j * 0.286
      rail(front, [[u, 2.751], [u + 0.233, 2.984]], 0.138, f - 0.075, f + 0.227, edge, leg)
    }
  }
  for (const s of signed) {
    const q = left + s * 0.394
    block(q, f + 0.146, 1.473, h - knee - 0.496, 0.057, 0.143, steel)
    const u = trolley + s * 3.156
    block(u, z, h + 0.591, h + 1.436, 0.261, 1.916, dark, 0.143, 0.111)
  }
  const count = Math.ceil((h - knee - 2.313) / (fine ? 0.382 : 0.631))
  for (let i = 0; i <= count; i++)
    run(left, 1.626 + i * (h - knee - 2.313) / count, f + 0.238, 0.434, 0.082, i % 4 ? steel : stripe)

  const u = trolley - 1.422
  const tray: Point[] = [[a + 0.121, 1.967 - z], [u - 0.746, 1.967 - z], [u, 1.221 - z], [u, 0.618 - z]]
  rail(top, tray, 0.372, h + 0.717, h + 1.113, stripe, seal, dark)
  for (const q of [a + 0.373, c - 0.898])
    block(q, z - 1.843, h + 0.578, h + 1.329, 0.427, 0.484, leg, 0.213, 0.072, steel)
  // Remote optics are shielded on the bridge side of the collision
  // clearance. A toothed cable drum is visible on the lower return.
  block(cab - 0.371, f - 0.147, h - 3.55, h - 3.062, 1.057, 1.047, dark, 0.283, 0.097, steel)
  block(cab - 0.204, f + 0.441, h - 3.87, h - 3.442, 0.441, 0.528, steel, 0.187, 0.118)
  run(cab - 0.204, h - 3.667, f + 0.962, 0.184, 0.157, b.glow)
  if (ice) {
    for (const s of signed)
      block(cab + 1.961 * s, f + 1.245, h - 2.667, h - 0.466, 0.207, 0.519, edge, 0.169, 0.062)
  } else if (dry) {
    for (let j = 0; j < 4; j++)
      block(cab, f + 1.965, h - 0.428 - j * 0.273, h - 0.332 - j * 0.273, 1.927, 0.404, steel, 0.173)
  } else {
    block(cab, f + 1.836, h - 0.572, h - 0.286, 2.126, 0.726, leg, 0.289, 0.077)
  }
  if (!fine) return
  for (let i = 0; i < 12; i++) {
    const q = a + 0.778 + (c - a - 1.556) * i / 11
    run(q, h - 0.479, f + 0.024, 0.391, 0.117, i % 3 ? steel : edge)
    for (const m of signed) t.pipe(zinc, [q, h + m * 0.273, f - 0.039],
      [q, h + m * 0.273, f + 0.129], 0.076, 9)
  }
  for (const s of signed) {
    for (const m of signed) {
      const q = trolley + s * 2.516
      const v = z + m * 0.871
      t.pipe(steel, [q - 0.268, h + 0.273, v], [q + 0.244, h + 0.273, v], 0.233, n)
      for (let i = 0; i < 5; i++) {
        const u = q - 0.173 + i * 0.084
        t.pipe(i % 2 ? dark : zinc, [u, h + 0.273, v], [u + 0.052, h + 0.273, v], 0.258, 13)
      }
    }
  }
}
