import { type V, type Coating, X, Y, Z } from '../../vessel/geometry'
import { limbs, loom, zinc, seam, cool, warm } from '../../headhouses/section'
import { metal, formedTube } from '../../port/metalwork'
import type { Works } from '../../port/kit'

export type Fittings = {
  g: Works
  detail: boolean
  dry: boolean
  ice: boolean
  white: Coating
  dark: Coating
  accent: Coating
}

const bronze = metal.turned(0xb28559)
const rubber = metal.elastic(0x181e20)
const edge = metal.satin(0x737e7f)

// The soffit and day well share one sloping profile. There is no roof
// beneath the glass. The rebate is measured vertically to leave room
// for the timber stops below it, including at the shallow desert eave.
export function well(
  p: Fittings,
  x: number,
  w: number,
  b: number,
  f: number,
  base: number,
  tail: number,
  head: number,
  a: number,
  c: number,
  width: number,
  finish: Coating,
  back = base,
) {
  const {
    g: { g: t },
    detail,
    dry,
    ice,
    dark,
    accent,
  } = p
  const slope = (head - tail) / (f - b)
  const l = x - w / 2,
    r = x + w / 2,
    u = x - width / 2,
    v = x + width / 2
  const point = (i: number, z: number, h = 0): V => [i, tail + slope * (z - b) + h, z]
  const strip = (l: number, r: number, b: number, f: number, h: number, m: Coating) =>
    t.face([point(l, b, h), point(r, b, h), point(r, f, h), point(l, f, h)], m, Y)
  const rise = ice ? 0.291 : dry ? 0.173 : 0.234
  const glazing = metal.glass(ice ? 0x526c74 : dry ? 0x294443 : 0x355a67)
  const retainer = ice ? zinc : dry ? bronze : accent
  if (!detail) {
    t.face(
      [
        [l, back, b],
        [r, back, b],
        [r, base, f],
        [l, base, f],
      ],
      dark,
      [0, -1, 0],
    )
    for (const k of limbs) {
      const s = k < 0 ? l : r,
        z = k < 0 ? b : f
      t.face([[s, back, b], [s, base, f], point(s, f), point(s, b)], finish, [k, 0, 0])
      t.face(
        [[l, k < 0 ? back : base, z], [r, k < 0 ? back : base, z], point(r, z), point(l, z)],
        k < 0 ? dark : finish,
        [0, 0, k],
      )
      const jamb = k < 0 ? u : v,
        edge = k < 0 ? a : c
      t.face([point(jamb, a), point(jamb, c), point(jamb, c, -rise), point(jamb, a, -rise)], retainer, [
        -k,
        0,
        0,
      ])
      t.face([point(u, edge), point(v, edge), point(v, edge, -rise), point(u, edge, -rise)], seam, [
        0,
        0,
        -k,
      ])
    }
    strip(l, r, b, a, 0, finish)
    strip(l, r, c, f, 0, finish)
    strip(l, u, a, c, 0, finish)
    strip(v, r, a, c, 0, finish)
    strip(u, v, a, c, -rise, glazing)
    // The two continuous beams divide the roof light into side vents and
    // a fixed central bank. A heated sill takes their lower ends.
    for (const k of limbs)
      t.beam(
        loom,
        point(x + k * width * 0.313, a - 0.038, -rise * 0.59),
        point(x + k * width * 0.313, c + 0.038, -rise * 0.59),
        rise * 0.937,
        0.145,
      )
    return
  }
  for (const k of limbs) {
    const s = k < 0 ? u : v,
      z = k < 0 ? a : c
    t.beam(zinc, point(s, a - 0.023, -0.043), point(s, c + 0.023, -0.043), 0.097, 0.129)
    t.beam(retainer, point(u - 0.109, z, -0.079), point(v + 0.109, z, -0.079), 0.167, 0.178)
  }
  const rows = Math.max(2, Math.round((c - a) / (ice ? 1.64 : 2.3)))
  for (let i = 1; i < rows; i++) {
    const z = a + ((c - a) * i) / rows
    t.beam(
      edge,
      point(u - 0.016, z, -rise * 0.651),
      point(v + 0.016, z, -rise * 0.651),
      rise * 0.897,
      0.089,
    )
  }
  if (dry) {
    // The horizontal blades shade the opening. Their ends bed into
    // the cut faces clear of the optical surface.
    const n = Math.ceil((c - a) / 0.46)
    for (let j = 0; j < n; j++) {
      const z = a + ((c - a) * (j + 0.5)) / n
      t.beam(bronze, point(u - 0.031, z, -0.043), point(v + 0.031, z, -0.043), 0.046, 0.257)
    }
  } else {
    const low = tail < head ? a : c,
      hand = tail < head ? 1 : -1
    const shelf = point(x, low + 0.147 * hand, -rise * 0.251)
    t.box(ice ? warm : edge, shelf, [width + 0.075, 0.049, 0.196])
  }
  // The profiled eaves return over the valley and the drip edge. The
  // back of the channel turns down inside the insulated slab.
  const y = Math.min(tail, head)
  const z = tail < head ? b : f
  const sign = z === b ? -1 : 1
  const foot = tail < head ? back : base
  t.box(retainer, [x, (y + foot) * 0.5, z + sign * 0.037], [w - 0.096, (y - foot) * 0.419, 0.119])
  t.box(dark, [x, foot + 0.071, z + sign * 0.077], [w - 0.169, 0.112, 0.188], 0.023)
}

// Short roof-mounted heat pumps. The axial outflow has an open neck
// and turbine below the lip. The front filter bank can slide out without
// taking the return and its diverters apart.
export function plant(p: Fittings, x: number, z: number, y: number, w: number, rise: number) {
  const {
    g: { g: t },
    detail,
    ice,
    dry,
    dark,
    white,
    accent,
  } = p
  const left = x - w / 2,
    right = x + w / 2
  const high = y + rise,
    base = y - 0.238
  const tray = high - 0.27
  const face = ice ? white : dry ? accent : edge
  const n = Math.max(1, Math.floor(w / 2.18))
  const r = Math.min(0.907, ((w - 0.493) / n) * 0.391)
  const pitch = (w - 0.403) / n
  const at = (i: number): V => [x + (i - (n - 1) * 0.5) * pitch, tray - 0.012, z - 0.083]
  if (!detail) {
    const form = (x: number): V[] => [
      [x, base, z - 1.489],
      [x, tray - 0.241, z - 1.418],
      [x, tray, z - 1.222],
      [x, tray, z + 1.132],
      [x, tray - 0.238, z + 1.542],
      [x, base, z + 1.542],
    ]
    const l = form(left),
      h = form(right)
    t.face(l, dark, [-1, 0, 0])
    t.face(h, dark, X)
    const colours = [face, accent, dark, face, metal.grate(0x2c3534)]
    for (let j = 0; j < 5; j++)
      t.face([l[j], h[j], h[j + 1], l[j + 1]], colours[j], [
        0,
        l[j + 1][2] - l[j][2],
        l[j][1] - l[j + 1][1],
      ])
    for (let i = 0; i < n; i++)
      t.turn(
        loom,
        at(i),
        [
          [-0.018, r],
          [0.238, r * 0.863],
          [0.238, 0],
        ],
        8,
        [Y, Z, X],
      )
    return
  }
  for (let i = 0; i < n; i++) {
    const [u, lo, v] = at(i)
    // The backplate belongs to the middle distance shell. A strainer
    // and motor sit over it, with their rims returned beneath the casting.
    t.turn(
      face,
      [u, lo, v],
      [
        [0.006, r * 1.088],
        [0.191, r * 0.998],
        [0.272, r * 0.956],
        [0.272, r * 0.813],
        [0.231, r * 0.776],
      ],
      14,
      [Y, Z, X],
    )
    t.turn(
      rubber,
      [u, lo, v],
      [
        [0.224, r * 0.789],
        [0.241, r * 0.771],
        [0.241, 0],
      ],
      14,
      [Y, Z, X],
    )
    const corner = (a: number, k: number, h: number): V => [
      u + Math.cos(a) * r * k,
      lo + h,
      v + Math.sin(a) * r * k,
    ]
    for (let j = 0; j < 5; j++) {
      const a = (j * 2 * Math.PI) / 5
      t.face(
        [
          corner(a, 0.081, 0.242),
          corner(a + 0.122, 0.73, 0.249),
          corner(a + 0.497, 0.715, 0.254),
          corner(a + 0.624, 0.142, 0.257),
        ],
        edge,
        Y,
      )
    }
    t.turn(
      zinc,
      [u, lo, v],
      [
        [0.229, r * 0.181],
        [0.259, r * 0.146],
        [0.262, 0],
      ],
      9,
      [Y, Z, X],
    )
    // Three fine steel spokes clamp the outer shroud to the hub.
    for (let k = 0; k < 3; k++)
      t.beam(
        loom,
        [u, lo + 0.263, v],
        corner((k * Math.PI * 2) / 3 + 0.611, 0.898, 0.266),
        0.022,
        0.057,
      )
  }
  const line = tray - 0.242 - y
  for (let i = 0; i < 5; i++)
    t.box(
      ice ? white : dry ? bronze : zinc,
      [x, y + 0.154 + ((i + 0.42) * (line - 0.154)) / 5, z + 1.573],
      [w - 0.21, Math.min(0.067, line * 0.124), 0.198],
    )
  t.box(dark, [x, y + 0.054, z], [w + 0.26, 0.244, 3.292], 0.083)
  for (const side of limbs) {
    t.box(
      face,
      [x + side * (w / 2 - 0.065), y + line * 0.518, z + 1.534],
      [0.144, line + 0.108, 0.211],
      0.043,
    )
    const u = x + side * w * 0.287
    const back = z - 2.325
    formedTube(
      t,
      side < 0 ? bronze : zinc,
      [
        [u, y + 0.272, z - 1.29],
        [u, y + 0.272, back],
        [u, y - 0.245, back],
      ],
      0.087,
      0.209,
      8,
    )
    t.pipe(loom, [u, y - 0.239, back], [u, y + 0.144, back], 0.193, 10, 0.146)
    t.pipe(edge, [u, y + 0.272, z - 1.756], [u, y + 0.272, z - 1.835], 0.136, 10)
  }
  t.box(dry ? cool : warm, [right - 0.242, y + line * 0.623, z + 1.664], [0.299, 0.038, 0.067])
}

// Tilt is measured at the two bases, not derived from the world slope.
// A copper bus carries the long edge and terminates in a single recessed
// junction. The continuous dark layer shows through the module gaps.
export function collector(
  p: Fittings,
  x: number,
  w: number,
  a: number,
  b: number,
  y: number,
  end: number,
) {
  const {
    g: { g: t },
    detail,
    ice,
    dry,
  } = p
  const pitch = (end - y) / (b - a)
  const point = (i: number, z: number, h: number): V => [i, y + pitch * (z - a) + h, z]
  const left = x - w * 0.5,
    right = x + w * 0.5
  const gasket = ice ? zinc : dry ? bronze : edge
  const solar = metal.glass(ice ? 0x263d51 : dry ? 0x233943 : 0x213242)
  if (!detail) {
    t.beam(loom, point(x, a, 0.093), point(x, b, 0.093), 0.232, w, 0.047)
    const n = Math.max(1, Math.round(w / 2.41))
    const normals: V[] = [[0, 0, -1], X, Z, [-1, 0, 0]]
    for (let i = 0; i < n; i++) {
      const u = left + 0.131 + (i * (w - 0.262)) / n + 0.016,
        v = left + 0.131 + ((i + 1) * (w - 0.262)) / n - 0.016
      const frame = (h: number) => [
        point(u, a + 0.129, h),
        point(v, a + 0.129, h),
        point(v, b - 0.129, h),
        point(u, b - 0.129, h),
      ]
      const top = frame(0.249),
        sill = frame(0.194)
      t.face(top, solar, Y)
      for (let j = 0; j < 4; j++) {
        const k = (j + 1) % 4
        t.face([top[j], top[k], sill[k], sill[j]], j % 2 ? seam : gasket, normals[j])
      }
    }
    return
  }
  const n = Math.max(2, Math.round((b - a) / 1.939))
  for (const q of limbs) {
    const u = x + q * (w * 0.5 - 0.082)
    t.beam(gasket, point(u, a + 0.031, 0.231), point(u, b - 0.031, 0.231), 0.123, 0.159)
    const z = q < 0 ? a + 0.097 : b - 0.097
    t.beam(rubber, point(left + 0.154, z, 0.203), point(right - 0.154, z, 0.203), 0.117, 0.14)
  }
  for (let j = 1; j < n; j++) {
    const z = a + 0.137 + ((b - a - 0.274) * j) / n
    t.beam(edge, point(left + 0.136, z, 0.241), point(right - 0.136, z, 0.241), 0.068, 0.067)
  }
  const u = right + 0.184
  for (const v of [a + 0.689, b - 0.754]) {
    t.box(seam, point(u, v, 0.064), [0.484, 0.238, 0.436], 0.067)
  }
  t.beam(ice ? bronze : edge, point(u, a + 0.685, 0.173), point(u, b - 0.753, 0.173), 0.102, 0.147)
  t.box(gasket, point(u, b - 0.76, 0.203), [0.449, 0.173, 0.319], 0.041)
}
