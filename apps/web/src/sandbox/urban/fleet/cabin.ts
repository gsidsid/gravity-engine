import { type V, add, sub, mul, Y, Z, X } from '../../vessel/geometry'
import { hardpoints } from './bodyworkCab'
import { glass, saloonGlass } from '../../motorpool/shop'
import { type Car, sides, alloy, iron, steel, seal, leather, fibre, rear } from './schedule'

type Window = [V, V, V, V]
type Line = [bottom: number, top: number]
// Transverse rakes, glazing heights and pillar stations are set on the
// body drawing. A cabin can be offset independently of the running gear.
export type Cab = {
  half: number
  rail: number
  base: number
  top: number
  offset: number
  posts: Line[]
}
const mix = (a: V, b: V, u: number) => add(mul(a, 1 - u), mul(b, u))

function glazing(b: Car, side: V, outline: Window, occupied: boolean, vent: boolean) {
  const { t, rig, fine } = b
  const point = (u: number, v: number, d: number) =>
    add(mix(mix(outline[0], outline[1], u), mix(outline[3], outline[2], u), v), mul(side, d))
  const edge = (u: number, v: number, d: number): Window => [
    point(u, v, d),
    point(1 - u, v, d),
    point(1 - u, 1 - v, d),
    point(u, 1 - v, d),
  ]
  const dx = Math.min(0.14, 0.059 / Math.hypot(...sub(outline[1], outline[0])))
  const dy = Math.min(0.22, 0.064 / Math.hypot(...sub(outline[3], outline[0])))
  let prior = outline
  const band = (q: Window, m: typeof iron, angled = false) => {
    for (let i = 0; i < 4; i++) {
      const k = (i + 1) % 4
      const hint = angled ? sub(point(0.5, 0.5, 0), mix(prior[i], prior[k], 0.5)) : side
      t.face([prior[i], prior[k], q[k], q[i]], m, hint)
    }
    prior = q
  }
  band(edge(dx, dy, 0), b.ink)
  if (fine) {
    band(edge(dx + 0.008, dy + 0.013, 0.008), alloy)
    band(edge(dx + 0.014, dy + 0.024, -0.026), seal, true)
    band(edge(dx + 0.023, dy + 0.04, -0.035), iron)
  }
  const q = prior
  const lowered = fine && vent
  const pane = lowered ? [mix(q[0], q[3], 0.65), mix(q[1], q[2], 0.65), q[2], q[3]] : q
  rig.skin(0x234452, pane, side, occupied && !lowered ? saloonGlass : glass)
  if (!fine) return
  // From the open quarter light the observer sees the inside of the
  // opposite door and its smoked inner pane, never the back of a decal.
  const inner = mul(side, -1)
  t.face(
    pane.map((v) => add(v, mul(inner, 0.008))),
    seal,
    inner,
  )
  for (let j = 0; j < 4; j++) {
    const k = (j + 1) % 4
    const reveal = [outline[j], outline[k], q[k], q[j]].map((v) => add(v, mul(inner, 0.008)))
    t.face(reveal, fibre, inner)
  }
  if (lowered) t.beam(steel, pane[0], pane[1], 0.017, 0.019)
  if (!occupied) {
    for (const [u, v] of [
      [0.11, 0.44],
      [0.52, 0.85],
    ]) {
      t.beam(iron, point(u, 0.76, -0.017), point(v, 0.83, -0.017), 0.017, 0.013)
      t.beam(steel, point((u + v) * 0.5, 0.803, -0.019), point(u + 0.02, 1, 0.01), 0.014, 0.018)
    }
  }
}

function seat(b: Car, x: number, y: number, z: number, s: number) {
  const { t, id } = b
  const m = id === 0 ? leather : fibre
  t.box(iron, [x, y + 0.071, z], [0.353, 0.178, 0.312], 0.038)
  t.box(m, [x, y + 0.18, z], [0.436, 0.119, 0.431], 0.048)
  t.loft(
    m,
    [
      [0, 0.213, 0.081, 0.043],
      [0.32, 0.237, 0.076, 0.051, 0, -s * 0.043],
      [0.47, 0.174, 0.046, 0.037, 0, -s * 0.068],
    ],
    [x, y + 0.158, z - s * 0.164],
    [Y, X, Z],
  )
  for (const d of sides) {
    t.box(iron, [x + d * 0.218, y + 0.293, z - s * 0.078], [0.048, 0.109, 0.239], 0.018)
    t.pipe(
      alloy,
      [x + d * 0.067, y + 0.54, z - s * 0.223],
      [x + d * 0.067, y + 0.689, z - s * 0.223],
      0.013,
      6,
    )
  }
  t.box(m, [x, y + 0.657, z - s * 0.223], [0.27, 0.143, 0.127], 0.039)
}

function interior(b: Car, c: Cab) {
  const { t, id } = b
  const { offset: x, base: y, rail: r, posts } = c
  const a = posts[0][0],
    d = posts.at(-1)![0]
  // Real interior fittings sit behind a partially lowered curb pane.
  // The moulded door trim returns to the seat pedestal under the sill.
  t.box(fibre, [x, y + 0.062, (d + a) * 0.5], [r * 1.82, 0.11, d - a - 0.31], 0.037)
  if (id === 0) {
    for (const q of sides) {
      // The seat bases lie below the sash on a passenger car.
      const p = x + q * 0.337
      t.box(leather, [p, y + 0.166, 0.11], [0.443, 0.431, 0.169], 0.066)
      t.box(leather, [p, y + 0.408, 0.087], [0.272, 0.118, 0.126], 0.034)
    }
  } else if (id === 3) {
    for (const s of sides) for (const q of sides) seat(b, x + 0.524 * s, y + 0.047, q * 1.817, -q)
    for (const z of [-0.931, 0.923])
      t.pipe(alloy, [x + 0.507, y, z], [x + 0.507, c.top - 0.061, z], 0.026, 10)
  } else seat(b, x - r * 0.19, y + 0.044, a + 0.453, 1)
  const dash = d - (id === 0 ? 0.43 : 0.27)
  t.box(iron, [x, y + 0.124, dash], [r * 1.77, 0.174, 0.315], 0.055)
  t.box(steel, [x, y + 0.193, dash - 0.137], [r * 0.64, 0.091, 0.08], 0.014)
}

// Glass, roof seals and pillars meet along the same raked intersections.
export function cabin(b: Car) {
  const c = hardpoints(b)
  const { t, fine, id } = b
  const { offset: x, base: y, half: w, top: h, rail: r, posts } = c
  const crown = h - 0.103
  const lo = (s: number, z: number): V => [x + s * w, y, z]
  const hi = (s: number, z: number): V => [x + s * r, crown, z]
  for (const s of sides) {
    const [a, d] = s < 0 ? posts[0] : posts.at(-1)!
    glazing(b, s < 0 ? rear : Z, [hi(-s, d), hi(s, d), lo(s, a), lo(-s, a)], false, false)
    for (let j = 1; j < posts.length; j++) {
      const [u, v] = posts[j - 1],
        [i, k] = posts[j]
      const panel: Window = [hi(s, v), hi(s, k), lo(s, i), lo(s, u)]
      glazing(b, [s, 0, 0], panel, true, s === 1 && j === (id === 3 ? 1 : posts.length - 1))
    }
    if (fine)
      t.beam(
        iron,
        [x + s * w, y + 0.011, posts[0][0]],
        [x + s * w, y + 0.011, posts.at(-1)![0]],
        0.022,
        0.033,
      )
  }
  const z0 = posts[0][1],
    z1 = posts.at(-1)![1]
  if (!b.mid) {
    t.loft(
      b.ink,
      [
        [z0 - 0.061, r - 0.054, 0.033, 0],
        [z0 + 0.09, r + 0.024, 0.062, 0],
        [z1 - 0.09, r + 0.024, 0.062, 0],
        [z1 + 0.057, r - 0.046, 0.032, 0],
      ],
      [x, h - 0.062, 0],
      [Z, X, Y],
    )
    return
  }
  t.loft(
    b.ink,
    [
      [z0 - 0.061, r - 0.054, 0.033, 0.022],
      [z0 + 0.09, r + 0.024, 0.062, 0.049],
      [z1 - 0.09, r + 0.024, 0.062, 0.049],
      [z1 + 0.057, r - 0.046, 0.032, 0.018],
    ],
    [x, h - 0.062, 0],
    [Z, X, Y],
  )
  if (!fine) return
  t.box(fibre, [x, crown - 0.013, (z0 + z1) * 0.5], [2 * r - 0.016, 0.033, z1 - z0 + 0.012])
  for (const s of sides) {
    t.beam(
      alloy,
      [x + s * r, crown + 0.021, z0 + 0.031],
      [x + s * r, crown + 0.021, z1 - 0.031],
      0.024,
      0.05,
    )
    // External release just below the forward quarter glass.
    const z = posts.at(-2)![0] + 0.21
    t.box(iron, [x + s * w, y + 0.029, z], [0.056, 0.061, 0.237], 0.013)
    t.box(steel, [x + s * (w + 0.024), y + 0.036, z], [0.027, 0.026, 0.196], 0.008)
  }
  interior(b, c)
}
