import { type V, type Axes, add, sub, mul, cross, unit, tau, along } from '../vessel/geometry'
import { coat, type Works } from './kit'

type Cut = [elevation: number, halfWidth: number, halfDepth: number, advance?: number]
const sides = [-1, 1]
// Height, shoulder width, negative forward depth. +Z faces the apron.
const up: Axes = [
  [0, 1, 0],
  [1, 0, 0],
  [0, 0, -1],
]
const black = 0x151f24,
  iron = 0x465560,
  trim = 0x748180,
  ivory = 0xccc6b1

/** Elliptic rings for the articulated suits. The normal field is continuous
 * over the garment and its pleats. A fold impacts both silhouette and light.
 * The ends are concealed inside the adjacent collar or limb. */
function rings(
  g: Works,
  tint: number,
  p: V,
  section: Cut[],
  n: number,
  frame: Axes = up,
  warp?: (height: number, angle: number) => number,
  start = 0,
  end = tau,
) {
  const loop = end - start >= tau - 0.0001
  const surface = section.map(([t, w, h, z = 0]) =>
    Array.from({ length: n + 1 }, (_, j) => {
      const a = start + ((end - start) * j) / n
      const f = warp?.(t, a) ?? 0
      return add(
        add(p, mul(frame[0], t)),
        add(mul(frame[1], (w + f) * Math.cos(a)), mul(frame[2], (h + f) * Math.sin(a) - z)),
      )
    }),
  )
  for (let i = 0; i < surface.length; i++) {
    const row = surface[i]
    for (let j = 0; j <= n; j++) {
      const dx = sub(row[j === n ? (loop ? 1 : n) : j + 1], row[j === 0 ? (loop ? n - 1 : 0) : j - 1])
      const dy = sub(surface[Math.min(surface.length - 1, i + 1)][j], surface[Math.max(i - 1, 0)][j])
      const k = g.g.vertex(row[j], unit(cross(dx, dy)), coat(tint))
      if (i && j) g.g.idx.push(k - n - 2, k - 1, k, k - n - 2, k, k - n - 1)
    }
  }
}

/** Fine fabric bunches at the knee and below a cuff. Stiffer shell sections
 * support the thinner tape and housings without intersecting the liner. */
export function sleeve(g: Works, a: V, b: V, r: number, tip: number, paint: number) {
  const frame = along(a, b),
    l = Math.hypot(...sub(b, a)),
    rows: Cut[] = []
  for (let i = 0; i < 21; i++) {
    const t = i / 20,
      extent = t * (l + 0.095) - 0.058
    const relax = 0.907 + 0.094 * Math.sin(Math.PI * t) + 0.044 * Math.sin(3.71 * Math.PI * t)
    const radius = (r * (1 - t) + tip * t) * relax
    const hem = i === 0 || i === 20 ? 0.733 : 1
    rows.push([extent, radius * hem, radius * hem * 1.054])
  }
  rings(g, paint, a, rows, 16, frame, (t, θ) => {
    const wave = 139 * t + 1.77 * Math.cos(θ + 1.6 * t) + 11.3 * a[2]
    const fold =
      (0.024 + 0.041 * Math.abs(0.5 - t / l)) * (Math.sin(wave) + 0.51 * Math.cos(0.57 * wave))
    const slack = 0.017 * Math.sin(6 * θ + t * 11.34) + 0.013 * Math.cos(7 * θ + t * 5.1)
    return r * (slack + fold)
  })
  // Roll-over seams and a recessed support in the crook of each sleeve.
  for (const t of [0.183, 0.759]) {
    const radius = (1 - t) * r + t * tip
    g.g.band(
      coat(t > 0.5 ? iron : paint),
      a,
      t * l - 0.004,
      t * l + 0.009,
      radius * 1.073,
      0.84 * radius,
      0.002,
      16,
      frame,
    )
  }
  rings(
    g,
    paint,
    a,
    [
      [-0.084, r * 0.02, r * 0.02],
      [-0.071, r * 0.572, r * 0.572],
      [-0.044, r * 0.839, r * 0.839],
      [-0.012, r * 0.958, r * 0.958],
      [0.04, 0.92 * r, 0.92 * r],
    ],
    16,
    frame,
  )
}

function strap(g: Works, side: number, p: V) {
  const line: V[] = [
    [0.137 * side, 1.032, 0.123],
    [0.131 * side, 1.16, 0.139],
    [0.111 * side, 1.287, 0.151],
    [0.141 * side, 1.369, 0.143],
    [0.148 * side, 1.462, 0.124],
    [0.148 * side, 1.502, 0.09],
    [0.148 * side, 1.517, 0.013],
    [0.159 * side, 1.498, -0.087],
    [0.117 * side, 1.366, -0.154],
  ]
  for (let j = 1; j < line.length; j++) {
    const a = add(line[j - 1], p),
      b = add(line[j], p)
    g.beam(black, a, b, 0.028, 0.053)
    if (j < 5) {
      g.beam(trim, add(a, [0, 0, 0.014]), add(b, [0, 0, 0.014]), 0.019, 0.042)
      for (const dx of [-0.014, 0.014])
        g.beam(iron, add(a, [dx, 0, 0.025]), add(b, [dx, 0, 0.025]), 0.002, 0.003)
    }
  }
  const buckle: V = [side * 0.126, 1.217, 0.164]
  g.box(black, buckle, [0.081, 0.086, 0.032], 0.009)
  for (const h of [-0.032, 0.032]) g.box(trim, add(buckle, [0, h, 0.017]), [0.073, 0.012, 0.008], 0.003)
  g.box(iron, add(buckle, [0, 0.002, 0.019]), [0.034, 0.042, 0.012], 0.005)
}
export function jacket(g: Works, paint: number, insulation: number, task: number) {
  const mid: V = [0, 0, 0]
  rings(
    g,
    iron,
    mid,
    [
      [0.74, 0.031, 0.029],
      [0.778, 0.13, 0.09],
      [0.848, 0.188, 0.129],
      [0.927, 0.183, 0.123],
      [0.994, 0.169, 0.109],
    ],
    22,
  )
  const cut: Cut[] = []
  for (let i = 0; i <= 32; i++) {
    const y = 0.968 + i * 0.0162,
      t = i / 32
    const r = 0.167 + 0.057 * Math.sin(0.68 * Math.PI * t) + insulation
    const yoke = 1 - 0.181 * Math.max(0, 1 - i * 0.091) - 0.184 * Math.max(0, i - 29) * 0.333
    cut.push([y, r * yoke, 0.111 + 0.042 * Math.sin(t * 2.413), 0.008])
  }
  rings(g, paint, mid, cut, 24, up, (h, t) => {
    const slack = 0.54 + 0.66 * Math.cos(2.56 * h + 2.41 * t)
    const folds = 0.0047 * Math.sin(h * 54 + 3.61 * Math.cos(t) + task) * slack
    return 0.00311 * Math.sin(7 * t + h * 4.14) + 0.0034 * Math.cos(11 * t + 1.1) + folds
  })
  // Padded collar, detachable bib and shoulder harness.
  rings(
    g,
    iron,
    mid,
    [
      [1.43, 0.223, 0.131],
      [1.461, 0.213, 0.137],
      [1.484, 0.173, 0.116],
      [1.52, 0.133, 0.117],
      [1.533, 0.138, 0.123],
    ],
    24,
  )
  rings(
    g,
    paint,
    mid,
    [
      [1.48, 0.182, 0.139],
      [1.499, 0.171, 0.133],
      [1.521, 0.158, 0.131],
    ],
    24,
  )
  g.g.band(coat(black), [0, 0, 0.004], 1.511, 1.527, 0.152, 0.126, 0.004, 32, up)
  rings(
    g,
    black,
    mid,
    [
      [0.938, 0.177, 0.137],
      [0.965, 0.193, 0.149],
      [1.021, 0.19, 0.145],
      [1.041, 0.182, 0.134],
    ],
    28,
  )
  for (const v of [0.949, 1.009]) g.g.band(coat(iron), mid, v, v + 0.012, 0.155, 0.141, 0.003, 26, up)
  rings(
    g,
    ivory,
    mid,
    [
      [1.11, 0.226 + insulation, 0.152, 0.011],
      [1.116, 0.228 + insulation, 0.156, 0.011],
      [1.147, 0.231 + insulation, 0.155, 0.012],
      [1.151, 0.227 + insulation, 0.151, 0.011],
    ],
    28,
  )
  for (const s of sides) {
    strap(g, s, mid)
    const u: V = [0.186 * s, 0.987, 0.066]
    g.box(iron, u, [0.092, 0.126, 0.119], 0.019)
    g.box(black, add(u, [0, 0.024, 0.046]), [0.091, 0.044, 0.042], 0.007)
    g.pipe(trim, add(u, [0, 0.024, 0.061]), add(u, [0, 0.024, 0.071]), 0.013, 8)
  }
  g.box(iron, [0, 0.988, 0.154], [0.121, 0.082, 0.041], 0.008)
  g.box(black, [0, 0.984, 0.171], [0.081, 0.044, 0.023], 0.004)
  const p: V = [0, 1.341, 0.176]
  g.box(black, p, [0.164, 0.166, 0.04], 0.012)
  g.box(iron, add(p, [0, 0, 0.018]), [0.147, 0.148, 0.031], 0.008)
  g.box(0x142737, add(p, [0, 0.028, 0.033]), [0.117, 0.049, 0.013], 0.002)
  for (let j = 0; j < 4; j++) {
    g.box(
      j === 0 ? 0xf59b4b : trim,
      add(p, [-0.044 + 0.029 * j, -0.032, 0.037]),
      [0.021, 0.031, 0.012],
      0.004,
    )
    g.box(0x6bcfd2, add(p, [0.021 - 0.007 * j, 0.021 + j * 0.006, 0.041]), [
      0.043 + j * 0.01,
      0.003,
      0.004,
    ])
  }
  for (const s of sides)
    for (const y of [-0.059, 0.061])
      g.pipe(black, add(p, [s * 0.061, y, 0.031]), add(p, [s * 0.061, y, 0.036]), 0.005, 6)
  const base: V = [-0.16, 1.181, -0.163]
  let p0 = base
  for (let j = 1; j <= 13; j++) {
    const t = j / 13
    const q: V = [
      -0.112 - 0.198 * Math.sin(t * Math.PI),
      1.244 - 0.034 * Math.sin(2 * t * Math.PI),
      -0.166 + t * 0.334,
    ]
    g.pipe(j % 3 === 0 ? trim : black, p0, q, 0.01, 7)
    p0 = q
  }
}

export function footwear(g: Works, foot: V, paint: number) {
  const p: V = [foot[0], 0, foot[2]]
  rings(
    g,
    black,
    p,
    [
      [0.008, 0.071, 0.135, 0.051],
      [0.012, 0.083, 0.161, 0.062],
      [0.033, 0.087, 0.155, 0.063],
      [0.047, 0.084, 0.148, 0.063],
    ],
    20,
  )
  rings(
    g,
    iron,
    p,
    [
      [0.042, 0.081, 0.143, 0.062],
      [0.063, 0.081, 0.142, 0.064],
      [0.098, 0.079, 0.136, 0.053],
      [0.138, 0.073, 0.102, 0.019],
      [0.15, 0.071, 0.088, 0.011],
      [0.192, 0.076, 0.078, 0.002],
      [0.24, 0.067, 0.066],
    ],
    20,
  )
  rings(
    g,
    black,
    p,
    [
      [0.023, 0.075, 0.063, 0.154],
      [0.071, 0.076, 0.063, 0.147],
      [0.089, 0.069, 0.058, 0.147],
      [0.115, 0.041, 0.046, 0.131],
      [0.118, 0.009, 0.012, 0.118],
    ],
    18,
  )
  for (let j = 0; j < 8; j++)
    g.box(0x0b1419, add(p, [0, 0.009, 0.031 * j - 0.057]), [0.127, 0.018, 0.019], 0.004)
  for (const h of [0.124, 0.178]) {
    g.g.band(coat(black), p, h, h + 0.024, 0.081, 0.065, 0.004, 18, up)
    g.box(paint, add(p, [0, h + 0.011, 0.09]), [0.044, 0.013, 0.02], 0.004)
  }
  g.g.band(coat(paint), p, 0.201, 0.213, 0.079, 0.069, 0.002, 18, up)
}
export function glove(g: Works, p: V, s: number, paint: number, reach: boolean) {
  const apex: V = [p[0], p[1] - (reach ? 0.036 : 0.057), p[2]]
  rings(
    g,
    black,
    apex,
    [
      [-0.007, 0.023, 0.029],
      [0.007, 0.054, 0.041],
      [0.037, 0.061, 0.052],
      [0.101, 0.053, 0.057],
      [0.123, 0.036, 0.05],
      [0.131, 0.013, 0.021],
    ],
    12,
  )
  for (let j = 0; j < 4; j++) {
    const at = add(apex, [s * (0.023 - j * 0.015), 0.025 + j * 0.021, 0.041])
    const tip = add(at, [-s * 0.019, -0.01, 0.024])
    g.pipe(iron, at, tip, 0.015, 8)
    g.pipe(black, tip, add(tip, [-0.031 * s, 0.002, -0.006]), 0.013, 8)
  }
  g.pipe(iron, add(apex, [-0.021 * s, 0.103, 0.009]), add(apex, [-0.053 * s, 0.068, 0.04]), 0.019, 9)
  g.box(paint, add(apex, [0.053 * s, 0.072, 0]), [0.011, 0.036, 0.037], 0.004)
}
export function helmet(g: Works, paint: number, task: number) {
  const mid: V = [0, 0, 0]
  g.articulated(-2.5, () => {
    rings(
      g,
      black,
      mid,
      [
        [1.489, 0.116, 0.112],
        [1.538, 0.138, 0.131],
        [1.564, 0.129, 0.117],
      ],
      32,
    )
    const cover = task === 2 ? paint : ivory
    rings(
      g,
      cover,
      mid,
      [
        [1.539, 0.108, 0.126, 0.012],
        [1.565, 0.128, 0.146, 0.011],
        [1.622, 0.147, 0.154, 0.009],
        [1.685, 0.151, 0.157, 0.008],
        [1.74, 0.142, 0.154, 0.003],
        [1.774, 0.131, 0.138],
        [1.801, 0.109, 0.119],
        [1.829, 0.078, 0.082],
        [1.838, 0.041, 0.046],
        [1.841, 0.001, 0.002],
      ],
      36,
    )
    const start = -Math.PI * 0.864,
      end = -Math.PI * 0.136
    rings(
      g,
      black,
      mid,
      [
        [1.583, 0.122, 0.134, 0.036],
        [1.595, 0.148, 0.152, 0.034],
        [1.665, 0.158, 0.168, 0.021],
        [1.734, 0.157, 0.169, 0.018],
        [1.769, 0.141, 0.153, 0.016],
        [1.775, 0.132, 0.138, 0.012],
      ],
      32,
      up,
      undefined,
      start,
      end,
    )
    rings(
      g,
      iron,
      mid,
      [
        [1.539, 0.112, 0.126, 0.023],
        [1.557, 0.126, 0.148, 0.029],
        [1.587, 0.136, 0.148, 0.033],
        [1.597, 0.127, 0.139, 0.032],
      ],
      32,
      up,
    )
    for (const s of sides) {
      const p: V = [s * 0.142, 1.676, -0.007]
      g.g.band(coat(black), p, -0.022, 0.022, 0.079, 0, 0.009, 24)
      g.g.band(coat(cover), add(p, [s * 0.021, 0, 0]), -0.011, 0.011, 0.067, 0, 0.006, 24)
      g.g.band(coat(iron), add(p, [s * 0.032, 0, 0]), -0.005, 0.005, 0.041, 0, 0.002, 20)
      for (let j = 0; j < 7; j++) {
        const t = (tau * j) / 7,
          q = add(p, [s * 0.032, 0.05 * Math.sin(t), 0.05 * Math.cos(t)])
        g.pipe(black, q, add(q, [s * 0.003, 0, 0]), 0.006, 8)
      }
      g.box(0x2e3a40, [s * 0.063, 1.78, 0.139], [0.037, 0.031, 0.042], 0.006)
      g.box(0xffe4be, [s * 0.065, 1.784, 0.161], [0.024, 0.014, 0.014], 0.004)
      for (let j = 0; j < 5; j++)
        g.box(black, [s * 0.046, 1.553 + j * 0.0061, 0.171], [0.038, 0.004, 0.008])
      g.pipe(black, [s * 0.127, 1.689, 0.051], [s * 0.093, 1.777, 0.118], 0.009, 8)
    }
    g.box(black, [0, 1.789, 0.138], [0.091, 0.029, 0.052], 0.008)
    g.box(0x7d9497, [0, 1.792, 0.161], [0.058, 0.017, 0.012], 0.004)
    g.pipe(black, [0.158, 1.639, 0.029], [0.107, 1.596, 0.163], 0.007, 8)
    g.pipe(iron, [0.107, 1.596, 0.163], [0.066, 1.586, 0.182], 0.006, 8)
    g.box(black, [0.068, 1.59, 0.184], [0.043, 0.019, 0.018], 0.004)
  })
  g.articulated(-2.9, () => {
    rings(
      g,
      0x16282c,
      mid,
      [
        [1.6, 0.128, 0.143, 0.043],
        [1.604, 0.142, 0.158, 0.034],
        [1.638, 0.152, 0.171, 0.027],
        [1.681, 0.16, 0.18, 0.02],
        [1.709, 0.161, 0.178, 0.02],
        [1.733, 0.157, 0.171, 0.023],
        [1.759, 0.145, 0.151, 0.025],
        [1.762, 0.124, 0.137, 0.021],
      ],
      32,
      up,
      undefined,
      -Math.PI * 0.844,
      -Math.PI * 0.156,
    )
  })
}
