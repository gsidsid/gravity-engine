import { type V, type Coating, Y, add, sub } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Hall, signs, street, zinc, mix, lift, level } from './setting'

const bark = metal.grit(0x6d4735)
const earth = metal.grit(0x454234)
const sage = metal.grit(0x93a66e)
const teal = metal.grit(0x588d75)
type Bed = [x: number, z: number, half: number, rise: number, seed: number]
const plots: Bed[][] = [
  [
    [-20.82, -2.979, 4.17, 3.56, 3],
    [11.091, -2.931, 3.46, 3.97, 1],
    [25.19, 2.696, 3.67, 3.45, 7],
  ],
  [
    [-26.38, 1.854, 4.67, 4.07, 4],
    [-15.05, -2.805, 5.21, 3.89, 6],
    [-9.1, 2.506, 6.94, 4.01, 3],
    [-1.27, -2.848, 4.229, 4.016, 1],
    [6.47, 2.006, 5.963, 4.118, 7],
    [20.449, 2.256, 6.507, 4.513, 5],
    [26.54, -2.816, 3.69, 4.052, 8],
  ],
  [
    [-17.458, -2.979, 2.77, 3.512, 7],
    [11.562, -2.769, 3.251, 3.799, 6],
  ],
]

function frond(d: Hall, a: V, h: number, w: number, seed: number, n: number) {
  const { t, ice, dry, leaf, shade } = d
  for (let j = 0; j < n; j++) {
    const q = 2.39996 * j + seed
    const u = Math.cos(q),
      v = Math.sin(q)
    const reach = w * (0.235 + (0.753 * j) / n)
    const high = h * (0.982 - (0.334 * j) / n + 0.109 * Math.sin(3 * q))
    const thick = w * (ice ? 0.24 : dry ? 0.138 : 0.232)
    const at = (r: number, y: number, s = 0): V =>
      add(a, [u * reach * r - v * thick * s, high * y, v * reach * r + u * thick * s])
    const end = at(1, dry ? 1 : 0.792),
      ridge = at(0.623, 0.726)
    for (const dir of signs) {
      const b = at(0.43, 0.591, dir)
      const m = j % 3 ? (dir === 1 ? shade : leaf) : ice ? teal : sage
      t.face([a, ridge, b], m, [u, 0.71, v])
      t.face([ridge, b, end], m, [u, 0.83, v])
    }
  }
}

// Leaves break the silhouette on three independent limbs. Frost cedars
// carry denser, deeper skirts, dry palms a crown of pointed blades.
function crown(d: Hall, at: V, h: number, r: number, phase: number, m: Coating) {
  const { t, leaf, shade, ice } = d
  const n = d.fine ? 8 : 5
  const rings = (f: number, width: number) =>
    Array.from({ length: n }, (_, i): V => {
      const q = (i * Math.PI * 2) / n + phase
      const size = r * width * (1 + 0.136 * Math.sin(q * 3 + phase))
      return add(at, [size * Math.cos(q), h * (f + 0.061 * Math.cos(q * 3)), size * Math.sin(q)])
    })
  const low = rings(0.137, 1),
    upper = rings(ice ? 0.547 : 0.653, ice ? 0.57 : 0.873)
  const top = lift(at, h)
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const out = sub(mix(low[i], low[j], 0.5), at)
    const color = i % 3 ? leaf : m
    t.face([low[j], low[i], at], shade, out)
    if (d.fine) {
      d.quad(color, low[i], low[j], upper[j], upper[i], out)
      t.face([upper[i], upper[j], top], i % 2 ? m : color, out)
    } else t.face([low[i], low[j], top], color, out)
  }
}

function tree(d: Hall, root: V, h: number, phase: number) {
  const { t, ice, dry, fine } = d
  const bend = add(root, [0.211 * Math.cos(phase), h * 0.442, 0.121 * Math.sin(phase)])
  if (!fine) {
    t.beam(bark, root, bend, 0.224, 0.193)
    crown(d, bend, h * 0.553, ice ? 0.919 : 1.352, phase, d.leaf)
    return
  }
  t.pipe(bark, root, bend, 0.142, 6, 0.093)
  if (ice) {
    const tip = lift(bend, h * 0.428)
    t.pipe(bark, bend, tip, 0.098, 5, 0.067)
    for (let j = 0; j < 3; j++)
      crown(
        d,
        lift(bend, (j - 1) * 0.151 * h),
        h * 0.392,
        1.064 - j * 0.224,
        phase + j,
        j === 2 ? teal : d.leaf,
      )
  } else if (dry) {
    const node = add(bend, [0.064, h * 0.267, -0.086])
    t.pipe(bark, bend, node, 0.121, 6, 0.094)
    frond(d, node, h * 0.287, 1.553, phase, 19)
    frond(d, bend, h * 0.286, 0.876, phase + 1, 12)
  } else {
    for (let i = 0; i < 3; i++) {
      const a = phase + i * 2.094
      const b = add(bend, [0.574 * Math.sin(a), h * (0.043 + i * 0.064), 0.411 * Math.cos(a)])
      t.pipe(bark, bend, b, 0.092, 5, 0.056)
      crown(d, b, h * (0.359 + i * 0.023), 0.913 + i * 0.083, a, i === 2 ? sage : d.leaf)
    }
  }
}

function grove(d: Hall, [x, z, u, h, seed]: Bed) {
  const { t, p, box, kind, mid, fine } = d
  const v = z < 0 ? 0.862 : 1.159
  const rise = kind === 1 ? 0.729 : 0.601
  const y = street + rise
  if (!mid) {
    // A broad tent of foliage seen in the open roof slot at survey scale.
    const a: V = [x - u, street, z],
      b: V = [x + u, street, z]
    const l: V = [x - u * 0.216, y + h * 0.709, z - v],
      r: V = [x + u * 0.216, y + h * 0.787, z + v]
    t.face([a, l, r], d.leaf, Y)
    t.face([b, l, r], d.shade, Y)
    return
  }
  box(d.stone, x, street + rise * 0.5, z, u * 2, rise, v * 2)
  box(fine ? earth : d.leaf, x, y + 0.012, z, u * 2 - 0.308, 0.048, v * 2 - 0.214)
  const q = x + u * 0.193 * Math.cos(seed)
  tree(d, [q, y - 0.047, z], h, seed)
  if (!fine) return
  for (const s of signs) {
    box(d.trim, x, y - 0.036, z + s * v, 2 * u + 0.089, 0.124, 0.217)
    box(p.frame, x + s * u, y - 0.071, z, 0.184, 0.143, v * 2 - 0.103)
    box(d.light, x, y - 0.237, z + s * (v + 0.021), u * 1.828, 0.043, 0.057)
  }
  const n = Math.round(u * 1.378)
  for (let i = 0; i < n; i++) {
    const a = x + u * ((2 * (i + 0.5)) / n - 1)
    const high = kind === 1 ? 1.146 : 0.788
    frond(
      d,
      [a, y + 0.017, z + 0.269 * Math.sin(i + seed)],
      high * (0.809 + 0.248 * Math.sin(a)),
      0.629,
      i * 1.492,
      6,
    )
  }
  if (kind === 1 && u > 4.3) {
    const a = q < x ? 1 : -1
    const b = x + a * u * 0.694
    tree(d, [b, y - 0.061, z - 0.092], h * 0.729, seed + 1.119)
  }
}

export function bench(d: Hall, x: number, z: number, w: number) {
  const { box, p, t } = d
  box(p.frame, x, street + 0.39, z, w, 0.172, 0.651)
  for (const s of signs) box(d.deck, x + s * w * 0.372, street + 0.197, z, 0.214, 0.394, 0.579)
  for (let j = 0; j < 4; j++)
    box(d.trim, x, street + 0.498, z + 0.145 * (j - 1.5), w + 0.138, 0.088, 0.124)
  for (const s of signs) {
    const q = x + s * w * 0.384
    t.beam(zinc, [q, street + 0.278, z + 0.198], [q, street + 1.039, z + 0.372], 0.094, 0.091)
    box(p.rib, q, street + 0.773, z, 0.067, 0.073, 0.593)
    box(p.frame, q, street + 0.574, z - 0.235, 0.047, 0.417, 0.076)
  }
  for (let j = 0; j < 3; j++)
    box(d.trim, x, street + 0.672 + j * 0.15, z + 0.247 + j * 0.041, w - 0.081, 0.116, 0.084)
}

export function gardens(d: Hall) {
  for (const row of plots[d.kind]) grove(d, row)
  if (!d.fine) return
  if (d.kind === 1) {
    bench(d, -19.564, 2.144, 3.243)
    bench(d, 29.024, 2.639, 3.304)
    // Stone stepping courses along the shared garden walk.
    for (let i = 0; i < 25; i++) {
      const q = -30 + i * 2.5
      d.t.face(level(q, street + 0.011, -0.98, 2.422, 0.914), i % 4 ? d.stone : d.deck, Y)
    }
  } else if (d.kind === 0) {
    bench(d, -26.624, 1.444, 5.795)
    bench(d, 4.693, 1.657, 4.687)
    bench(d, 15.251, 2.042, 5.203)
  } else {
    bench(d, -26.771, -2.492, 4.14)
    bench(d, 25.814, -2.617, 3.71)
  }
}
