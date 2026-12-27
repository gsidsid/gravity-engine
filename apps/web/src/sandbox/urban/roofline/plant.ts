import { X, Y, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { bronze, seal, signs, zinc } from '../commons/district'
import { channel, joints, type Section } from './sections'

// Short, open bellmouth under a three-arm guard. The motor and chevron
// fan blades sit down inside the housing, below the rounded intake lip.
function blower(s: Section, x: number, z: number, y: number, r: number) {
  const {
    point,
    d: { t, p, iron },
    fine,
    dry,
    lip,
  } = s
  const h = 0.493
  const at = point(x, y, z)
  if (!fine) {
    t.turn(
      iron,
      at,
      [
        [-0.135, r],
        [h, r * 0.87],
        [h, 0],
      ],
      9,
      [Y, Z, X],
    )
    return
  }
  const rim = 18
  t.turn(
    p.rib,
    at,
    [
      [-0.102, r],
      [0.103, r],
      [h - 0.062, r * 0.923],
      [h, r * 0.88],
      [h, r * 0.796],
      [h - 0.072, r * 0.76],
    ],
    rim,
    [Y, Z, X],
  )
  t.turn(
    seal,
    at,
    [
      [h - 0.072, r * 0.76],
      [0.021, r * 0.782],
      [0.021, 0],
    ],
    rim,
    [Y, Z, X],
  )
  t.turn(
    lip,
    at,
    [
      [0.016, r * 0.139],
      [h - 0.096, r * 0.139],
      [h - 0.038, r * 0.086],
      [h - 0.031, 0],
    ],
    12,
    [Y, Z, X],
  )
  const atRadius = (q: number, d: number, v: number) =>
    point(x + r * d * Math.cos(q), y + v, z + r * d * Math.sin(q))
  for (let i = 0; i < 9; i++) {
    const a = (i * 2 * Math.PI) / 9
    const root = atRadius(a, 0.098, 0.155),
      heel = atRadius(a + 0.45, 0.109, 0.262)
    const tip = atRadius(a + 0.26, 0.714, 0.287),
      nose = atRadius(a - 0.019, 0.693, 0.166)
    t.face([root, heel, tip], dry ? bronze : p.flank, Y)
    t.face([root, tip, nose], p.flank, Y)
  }
  for (let i = 0; i < 3; i++) {
    const azimuth = 0.22 + (i * Math.PI * 2) / 3
    t.beam(zinc, point(x, y + h - 0.061, z), atRadius(azimuth, 0.871, h - 0.018), 0.087, 0.083)
  }
}

// The filters all share a supply trunk, a grit skirt that continues
// below the roof and a return at the service head. On Copper, windblown
// dust is met first by the sloping baffles of the rear intake.
export function extraction(s: Section) {
  const {
    d: { p, iron, accent, signal },
    a,
    c,
    v,
    h,
    mid,
    fine,
    ice,
    dry,
    cap,
    pad,
    pipe,
  } = s
  const depth = Math.min(v * 0.411, 2.08)
  const z = v * 0.326,
    body = h * 0.389
  const back = -v * 0.887,
    front = z - depth - 0.31
  const shelf = h * 0.774
  channel(
    s,
    a,
    c,
    [
      [back, 0],
      [back, shelf],
      [back + 0.61, h],
      [front - 0.72, h],
      [front, shelf - 0.094],
      [front, 0],
    ],
    [iron, p.flank, cap, dry ? bronze : p.rib, iron],
    accent,
  )
  if (!mid) return
  const start = a + 0.38,
    end = c - 0.41
  channel(
    s,
    start,
    end,
    [
      [front - 0.117, 0],
      [front - 0.117, body],
      [z + depth - 0.061, body],
      [z + depth + 0.14, body - 0.193],
      [z + depth + 0.14, 0],
    ],
    [p.frame, iron, accent, p.flank],
    p.frame,
  )
  const n = Math.max(2, Math.min(4, Math.floor((end - start) / (depth * 2 + 0.93))))
  const step = (end - start) / n
  const r = Math.min(step * 0.412, depth * 0.874)
  for (let i = 0; i < n; i++) blower(s, start + step * (i + 0.5), z, body, r)
  const x = (start + end) * 0.5,
    w = end - start
  pad(signal, end - 0.86, body * 0.714, z + depth + 0.17, 1.13, 0.092, 0.089)
  if (!fine) return
  for (let j = 0; j < 6; j++)
    pad(
      ice ? p.rib : dry ? bronze : zinc,
      x,
      shelf - 0.21 - j * 0.142,
      back - 0.038,
      w - 0.31,
      0.062,
      0.192,
    )
  const line = z + depth + 0.489
  const y = body * 0.494
  pipe(
    dry ? bronze : zinc,
    [
      [start + 0.41, y, z + depth],
      [start + 0.41, y, line],
      [end - 0.42, y, line],
      [end - 0.42, y, z + depth],
    ],
    0.178,
    0.191,
  )
  joints(start + 1.07, end - 1.07, 4.47, (u) => {
    pad(p.frame, u, y, line - 0.172, 0.153, 0.259, 0.524)
    pad(iron, u, 0.344, line - 0.009, 0.172, 0.7, 0.242)
  })
  joints(start, end, 5.27, (u) => pad(p.rib, u, h * 0.432, front - 0.058, 0.18, h * 0.846, 0.189))
}

// Two heat recovery trains, each with a raised supply cowl over a dark
// plenum. Condensate is drawn to the lower end by the sloping floor.
// Food halls have a washable spill lip and independent kitchen stacks.
export function kitchen(s: Section) {
  const {
    d: { p, t, iron, signal },
    a,
    c,
    h,
    v,
    mid,
    fine,
    pad,
    ice,
    dry,
    cap,
    lip,
    point,
    pipe,
  } = s
  const shelf = h * 0.472,
    high = h * 0.714
  const left = a + 0.076,
    right = c - 0.076
  const split = left + (right - left) * 0.412
  const r = v * 0.646
  if (!mid) {
    channel(
      s,
      a,
      c,
      [
        [-r, 0],
        [-r, high],
        [0, h],
        [r, shelf],
        [r, 0],
      ],
      [iron, cap, lip, p.frame],
      iron,
    )
    return
  }
  for (const k of signs) {
    const from = k < 0 ? left : split + 0.296,
      to = k < 0 ? split - 0.294 : right
    const center = (from + to) * 0.5
    const z = k < 0 ? -0.189 * v : 0.082 * v
    channel(
      s,
      from,
      to,
      [
        [z - r, 0],
        [z - r, shelf],
        [z - r * 0.43, high],
        [z + r * 0.2, high],
        [z + r, shelf * 0.821],
        [z + r, 0],
      ],
      [p.frame, dry ? p.flank : cap, iron, k < 0 ? p.rib : p.trim, p.frame],
      p.flank,
    )
    const reach = Math.min(2.67, (to - from) * 0.36)
    channel(
      s,
      center - reach,
      center + reach,
      [
        [z - 0.334 * r, high - 0.076],
        [z - 0.334 * r, h - 0.169],
        [z + 0.058 * r, h - 0.169],
        [z + 0.058 * r, high - 0.076],
      ],
      [iron, iron, iron],
      p.frame,
    )
    pad(lip, center, h - 0.096, z - r * 0.146, reach * 2 + 0.174, 0.192, r * 0.689)
    if (!fine) continue
    for (let i = 0; i < 4; i++) {
      const y = high + ((h - high - 0.169) * (i + 0.316)) / 4
      pad(p.rib, center, y, z + r * 0.064, reach * 2 + 0.033, 0.049, 0.172)
    }
    pad(signal, from + 0.81, shelf * 0.61, z + r, 0.974, 0.054, 0.124)
    const n = Math.ceil((to - from) / 2.5)
    for (let i = 0; i <= n; i++) {
      const x = from + 0.09 + ((to - from - 0.18) * i) / n
      t.beam(
        p.frame,
        point(x, high + 0.021, z + 0.19 * r),
        point(x, shelf * 0.815, z + r + 0.04),
        0.091,
        0.172,
      )
    }
  }
  if (!fine) return
  // Paired drops leave the aisle between the extract trunks clear.
  for (const j of signs) {
    const z = v * (0.841 + j * 0.051)
    const y = shelf * (j < 0 ? 0.58 : 0.358)
    pipe(
      j < 0 ? lip : zinc,
      [
        [left + 0.264, y, v * 0.38],
        [left + 0.264, y, z],
        [right - 0.283, y, z],
        [right - 0.283, y, v * 0.486],
      ],
      0.141,
      0.172,
    )
  }
  joints(left + 0.874, right - 0.87, 4.15, (x) =>
    pad(ice ? p.flank : iron, x, shelf * 0.328, v * 0.796, 0.146, shelf * 0.689, v * 0.271),
  )
}

// Exhaust leaves through a louvred gap between weather hoods. Exposed
// pipework lives in the low trench rather than on the hood surfaces.
export function thermal(s: Section) {
  const {
    a,
    c,
    v,
    h,
    fine,
    mid,
    d: { p, iron, signal },
    point,
    cap,
    pad,
    lip,
    dry,
    ice,
  } = s
  const high = h * 0.773,
    depth = v * 0.068
  for (const k of signs) {
    const edge = k < 0 ? a : a + 0.38,
      end = k < 0 ? c - 0.71 : c
    const outside = v * 0.883,
      e = high * (k < 0 ? 0.59 : 0.83)
    const crown = k < 0 ? h : h * 0.881
    const profile: [number, number][] = [
      [depth, 0],
      [depth, crown],
      [outside * 0.57, crown],
      [outside, e],
      [outside, 0],
    ]
    if (k < 0) {
      profile.forEach((a) => (a[0] *= -1))
      profile.reverse()
    }
    channel(
      s,
      edge,
      end,
      profile,
      k < 0 ? [p.frame, p.trim, cap, iron] : [iron, lip, p.flank, p.frame],
      iron,
    )
    if (!mid) continue
    const w = end - edge,
      center = (end + edge) * 0.5
    const tint = ice ? p.frame : dry ? bronze : p.rib
    const fins = fine ? 7 : 3
    for (let j = 0; j < fins; j++) {
      const f = (j + 0.5) / fins
      const y = crown + f * (e - crown)
      const z = k * outside * (0.57 + 0.43 * f)
      pad(tint, center, y, z, w - 0.35, 0.173, fine ? 0.167 : 0.24)
    }
    if (fine) {
      pad(signal, edge + 1.17, e * 0.586, k * outside, 1.483, 0.093, 0.128)
      for (const i of signs) {
        const x = i < 0 ? edge + 0.137 : end - 0.137
        s.d.t.beam(
          p.rib,
          point(x, crown - 0.083, k * outside * 0.559),
          point(x, e - 0.086, k * outside),
          0.15,
          0.215,
        )
      }
    }
  }
  if (!fine) return
  for (const k of signs) {
    const z = depth * k * 0.46,
      y = h * (k < 0 ? 0.562 : 0.477)
    s.pipe(
      k < 0 ? metal.turned(0xb78145) : zinc,
      [
        [a + 0.391, -0.04, z],
        [a + 0.391, y, z],
        [c - 0.541, y, z],
        [c - 0.541, -0.014, z],
      ],
      0.153,
      0.246,
    )
  }
  joints(a + 1.83, c - 1.62, 4.23, (x) => pad(p.frame, x, h * 0.441, 0, 0.179, h * 0.357, depth * 2.3))
}
