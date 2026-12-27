import { type V, Y } from '../../vessel/geometry'
import { metal, formedTube } from '../../port/metalwork'
import { skin, loom, zinc, limbs, warm, cool, seam, brass } from '../../headhouses/section'
import type { Building } from '../towers/frame'
import { plant, well } from './dwelling'

// The lecture hall is lit through a recessed light well in the folded
// monitor, with extract fans and a reed-filter tower on the service side.
export function lecture(
  b: Building,
  s: number,
  cant: number,
  bay: number,
  roof: number,
  deep: number,
  edge: number,
) {
  const { theme, g, detail, h } = b
  const dry = theme === 'badlands',
    ice = theme === 'ice'
  const p = { g, detail, dry, ice, ...skin[theme] }
  const rear = -deep - 0.42,
    front = edge + 0.69
  well(
    p,
    cant,
    bay * 1.84,
    rear,
    front,
    roof + 0.72,
    h,
    roof + 1.31,
    rear + 1.436,
    front - 1.973,
    dry ? 7.4 : ice ? 8.86 : 10.317,
    p.white,
    h - 0.75,
  )
  plant(p, -s * 7.49, -7.429, roof, 9.293, ice ? 1.448 : 1.169)
  const t = g.g
  const x = 6.112 * s,
    z = -7.662
  const head = roof + (ice ? 2.286 : dry ? 1.84 : 1.622)
  const lip = ice ? p.white : dry ? brass : zinc
  const cowl = (x: number): V[] => [
    [x, roof - 0.084, z - 2.653],
    [x, head - 0.681, z - 2.653],
    [x, head, z - 1.927],
    [x, head, z + 1.112],
    [x, head - 0.758, z + 2.794],
    [x, roof - 0.129, z + 2.794],
  ]
  const a = cowl(x - 4.138),
    c = cowl(x + 4.138)
  if (!detail) {
    t.face(a, loom, [-1, 0, 0])
    t.face(c, loom, [1, 0, 0])
    const finish = [seam, lip, p.dark, p.accent, loom]
    for (let i = 0; i < 5; i++)
      t.face([a[i], c[i], c[i + 1], a[i + 1]], finish[i], [
        0,
        a[i + 1][2] - a[i][2],
        a[i][1] - a[i + 1][1],
      ])
    for (const k of limbs)
      t.box(metal.grate(), [x + k * 1.998, head - 0.012, z - 0.374], [3.41, 0.095, 2.422])
    return
  }
  const n = dry ? 6 : 4
  for (let i = 0; i < n; i++) {
    const y = roof + 0.156 + ((head - 0.87 - roof) * (i + 0.47)) / n
    t.box(lip, [x, y, z - 2.716], [7.84, 0.117, 0.269], 0.043)
  }
  for (const k of [-1, 0, 1]) {
    const u = x + k * 3.985
    t.beam(loom, [u, roof - 0.111, z - 2.683], [u, head - 0.648, z - 2.683], 0.313, 0.167)
    t.beam(zinc, [u, head - 0.723, z - 2.721], [u, head + 0.055, z - 1.927], 0.137, 0.186)
    t.beam(loom, [u, head + 0.012, z + 1.116], [u, head - 0.762, z + 2.801], 0.157, 0.167)
  }
  // Coolant lines return into the same plenum instead of stopping in
  // mid-air behind the thin end of the intake.
  for (const k of limbs) {
    const line = z + k * 0.591
    formedTube(
      t,
      k < 0 ? brass : zinc,
      [
        [1.882 * s, roof + 0.627, line],
        [0.542 * s, roof + 0.627, line],
        [0.542 * s, roof + 0.296, line + 0.327],
        [-3.314 * s, roof + 0.296, line + 0.327],
      ],
      0.134,
      0.187,
      9,
    )
    t.pipe(p.dark, [-1.04, roof + 0.296, line + 0.327], [-0.788, roof + 0.296, line + 0.327], 0.186, 10)
  }
  t.box(p.accent, [0, roof + 0.092, z + 0.21], [2.098, 0.26, 1.831], 0.055)
  t.box(ice ? warm : cool, [x, roof + 0.406, z + 2.831], [3.026, 0.148, 0.114])
}

// Long gallery leaves meet at the true gutter. The outer leaf carries
// a dark laminated collector, the inner leaf is a band of northlight.
// The retaining flange turns inside the glass, never above the ridge
// used for flight clearance.
export function leaf(
  b: Building,
  x: number,
  y: number,
  x1: number,
  y1: number,
  d: number,
  end: number,
) {
  const { theme, g, detail } = b
  const t = g.g,
    ice = theme === 'ice',
    dry = theme === 'badlands'
  const { white, dark, accent } = skin[theme]
  const outer = end !== 0
  const a = outer ? (end === 1 ? 0.185 : 0.107) : 0.153,
    c = outer ? (end === 1 ? 0.893 : 0.815) : 0.847
  const span = d * (outer ? (ice ? 0.592 : 0.799) : 0.668)
  const drop = outer ? 0.099 : 0.259
  const glazing = outer
    ? metal.glass(ice ? 0x293f58 : 0x223847)
    : metal.glass(dry ? 0x374f4e : ice ? 0x496274 : 0x3b5c64)
  const frame = outer ? white : dry ? accent : white
  const at = (u: number, z: number, h = 0): V => [x + (x1 - x) * u, y + (y1 - y) * u + h, z]
  const field = (l: number, r: number, v: number, f: number, h = 0) => [
    at(l, v, h),
    at(r, v, h),
    at(r, f, h),
    at(l, f, h),
  ]
  if (!detail) {
    t.face(field(0, 1, -d, d, -0.54), dark, [0, -1, 0])
    t.face(field(0, a, -d, d), frame, Y)
    t.face(field(c, 1, -d, d), frame, Y)
    t.face(field(a, c, -d, -span), frame, Y)
    t.face(field(a, c, span, d), frame, Y)
    t.face(field(a, c, -span, span, -drop), glazing, Y)
    for (const s of limbs) {
      const v = s * d,
        z = s * span,
        u = s < 0 ? a : c
      t.face([at(0, v), at(1, v), at(1, v, -0.54), at(0, v, -0.54)], outer ? accent : dark, [0, 0, s])
      t.face([at(a, z), at(c, z), at(c, z, -drop), at(a, z, -drop)], dark, [0, 0, -s])
      t.face([at(u, -span), at(u, span), at(u, span, -drop), at(u, -span, -drop)], dark, [-s, 0, 0])
      if (end === s) {
        const k = s < 0 ? 0 : 1
        t.face([at(k, -d), at(k, d), at(k, d, -0.54), at(k, -d, -0.54)], dark, [s, 0, 0])
      }
    }
    return
  }
  const n = Math.round((2 * span) / (outer ? 2.342 : 2.878))
  for (let j = 0; j <= n; j++) {
    const z = span * ((j * 2) / n - 1)
    const h = outer ? 0.071 : 0.151
    t.beam(outer ? zinc : dark, at(a, z, -h), at(c, z, -h), h * 1.42, outer ? 0.084 : 0.169)
  }
  for (const u of [a, c]) {
    t.beam(ice ? accent : zinc, at(u, -span - 0.096, -0.044), at(u, span + 0.096, -0.044), 0.146, 0.14)
  }
  if (!outer) {
    for (const u of [a + (c - a) * 0.31, a + (c - a) * 0.659]) {
      t.beam(
        ice ? zinc : dry ? brass : loom,
        at(u, -span - 0.092, -0.189),
        at(u, span + 0.092, -0.189),
        0.183,
        0.096,
      )
    }
    if (dry) {
      for (let i = 0; i < 5; i++) {
        const u = a + ((c - a) * (i + 0.5)) / 5
        t.beam(brass, at(u, -span - 0.076, -0.047), at(u, span + 0.076, -0.047), 0.058, 0.267)
      }
    }
  } else {
    const edge = end === -1 ? 0 : 1
    const side = x + (x1 - x) * edge
    const eave = y + (y1 - y) * edge
    t.box(loom, [side + 0.033 * end, eave - 0.307, 0], [0.259, 0.381, d * 2 - 0.362], 0.041)
    t.box(ice ? accent : zinc, [side + 0.128 * end, eave - 0.154, 0], [0.129, 0.073, d * 2 - 0.179])
    for (const k of limbs) {
      const z = k * (d - 1.314)
      t.box(ice ? warm : cool, [side + 0.15 * end, eave - 0.307, z], [0.057, 0.115, 1.776])
    }
  }
}
