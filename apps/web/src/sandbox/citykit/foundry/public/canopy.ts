import { pour } from './casting.ts'
import { stain } from './stain.ts'
import { formedTube, metal } from '../../../port/metalwork'
import {
  add,
  mul,
  cross,
  sub,
  unit,
  Y,
  pi,
  tau,
  type Axes,
  type V,
  type Coating,
} from '../../../vessel/geometry'
import { ash, cedar, pitch, pewter, salt, sides, up, type Site } from './commons.ts'
import { brass, label, tint, zinc } from './fabric.ts'
import {
  bay,
  blue,
  clay,
  firstRib,
  lastRib,
  gild,
  iron,
  pitchAngle,
  ray,
  shell,
  vellum,
  zero,
} from './orbit.ts'

const verdigris = metal.satin(0x45544e)
const patina = metal.turned(0x705e4b)

type Patch = (u: number, v: number, h: number) => V

// Standalone double-skin roof panel. U follows the eave to the crown,
// V follows the bay. Both sides have soffits with physical depth and
// a metal return under the outer edge. Warped quads split explicitly.
function sheet(
  { g }: Site,
  point: Patch,
  upper: Coating,
  lower: Coating,
  edge: Coating,
  nu: number,
  nv: number,
  thickness: number,
) {
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      for (const d of sides) {
        const p = (u: number, v: number) => point((i + u) / nu, (j + v) / nv, d * thickness * 0.5)
        const a = p(0, 0),
          b = p(1, 0),
          c = p(1, 1),
          e = p(0, 1),
          paint = d > 0 ? upper : lower
        g.face([a, b, c], paint, mul(Y, d))
        g.face([a, c, e], paint, mul(Y, d))
      }
    }
  for (const t of sides) {
    const k = t < 0 ? 0 : 1
    const out = (a: V, b: V, c: V) => cross(sub(b, a), sub(c, a))
    for (let j = 0; j < nv; j++) {
      const a = point(k, j / nv, -thickness * 0.5),
        b = point(k, (j + 1) / nv, -thickness * 0.5)
      const c = point(k, (j + 1) / nv, thickness * 0.5),
        d = point(k, j / nv, thickness * 0.5)
      g.face([a, b, c, d], edge, mul(out(a, b, c), -t))
    }
    for (let i = 0; i < nu; i++) {
      const a = point(i / nu, k, -thickness * 0.5),
        b = point((i + 1) / nu, k, -thickness * 0.5)
      const c = point((i + 1) / nu, k, thickness * 0.5),
        d = point(i / nu, k, thickness * 0.5)
      g.face([a, b, c, d], edge, mul(out(a, b, c), t))
    }
  }
}

function ridge(s: Site, a: number, r: number, h: number, paint: Coating) {
  const { g, fine, m } = s
  const { p } = bay(a)
  const eave = p(0, 3.081, 4.691),
    top = p(0, h, r)
  g.beam(paint, eave, top, 0.193, 0.128)
  if (!fine) return
  g.beam(iron, p(0, 3.181, 4.691), p(0, h + 0.103, r), 0.048, 0.161)
  for (const t of sides)
    g.beam(m.trim, p(0.063 * t, 3.047, 4.593), p(0.063 * t, h - 0.081, r + 0.002), 0.025, 0.031)
  const mid = add(mul(eave, 0.61), mul(top, 0.39))
  g.beam(iron, p(0, 2.763, 4.186), mid, 0.083, 0.081)
  g.pipe(zinc, p(-0.084, 2.807, 4.12), p(0.084, 2.807, 4.12), 0.041, 8)
}

export function scallop(s: Site) {
  const { m, g, fine, w } = s
  const height = (k: number) => 3.617 + 0.82 * Math.pow(Math.abs(k - 5.5) / 5.5, 2.1)
  const radius = (k: number) => 1.238 + 0.979 * Math.pow(Math.abs(k - 5.5) / 5.5, 3.1)
  for (let i = 0; i < 12; i++) {
    const a = firstRib + i * pitchAngle
    ridge(s, a, radius(i), height(i), cedar)
    if (i === 11) continue
    const b = a + pitchAngle,
      n = fine ? 8 : 3,
      steps = fine ? 5 : 2
    const mix = (x: number, y: number, t: number) => x + (y - x) * t
    const point: Patch = (u, v, z) => {
      const r = mix(4.761, mix(radius(i), radius(i + 1), v), u)
      const h = mix(3.131, mix(height(i), height(i + 1), v) + 0.073, u)
      const bulge = (0.107 + 0.068 * u) * Math.sin(v * pi) + 0.107 * Math.sin(pi * u) * Math.sin(pi * v)
      return ray(a + pitchAngle * v, r, h + z + bulge)
    }
    const field = i % 3 === 1 ? verdigris : tint(verdigris, 6 * Math.sin(4 * i))
    sheet(s, point, field, i % 3 === 0 ? cedar : vellum, patina, steps, n, 0.078)
    shell(s, patina, 4.619, 4.844, 3.004, 3.159, n, a + 0.002, b - 0.002, fine ? 0.022 : 0)
    shell(s, iron, 4.754, 4.871, 3.132, 3.216, n, a + 0.004, b - 0.004)
    g.beam(cedar, point(1, 0, -0.042), point(1, 1, -0.042), 0.21, 0.224)
    g.pipe(brass, point(1, 0.011, 0.058), point(1, 0.989, 0.058), 0.063, fine ? 11 : 6)
    if (i % 2 === 1) {
      const c = point(0.462, 0.5, -0.047)
      g.pipe(iron, c, add(c, [0, -0.406, 0]), 0.024, fine ? 9 : 6)
      g.turn(
        blue,
        c,
        [
          [-0.474, 0.127],
          [-0.474, 0.229],
          [-0.43, 0.213],
          [-0.352, 0.082],
          [-0.352, 0],
        ],
        fine ? 20 : 7,
        up,
      )
      g.band(m.glow, c, -0.482, -0.46, 0.168, 0, 0, fine ? 16 : 6, up)
      w.lamp(add(c, [0, -0.512, 0]), m.glow[0], 1.41, -1.16)
    }
    if (!fine) continue
    // Folded standing seams and brass anti-lift clips take the roof skin
    // over the timber shell. The valley scuppers spill into iron troughs.
    for (const k of [0.25, 0.5, 0.75]) {
      for (let j = 0; j < steps; j++) {
        const r = j / steps,
          t = (j + 1) / steps
        g.beam(patina, point(r, k, 0.04), point(t, k, 0.04), 0.045, 0.024 - j * 0.001)
        if ((i + j) % 3 === 1)
          g.box(iron, point(r, k, 0.052), [0.083, 0.045, 0.077], 0.011, bay(a + pitchAngle * k).axes)
      }
    }
    for (const d of sides) {
      const p = bay(a + pitchAngle * 0.5).p
      g.box(pewter, p(0.606 * d, 3.066, 4.764), [0.058, 0.212, 0.21], 0, bay(a + pitchAngle * 0.5).axes)
      g.pipe(gild, p(0.606 * d, 3.085, 4.811), p(0.606 * d, 3.085, 4.893), 0.032, 7)
    }
    g.beam(brass, point(1, 0.026, -0.162), point(1, 0.974, -0.162), 0.054, 0.164)
  }
  // Pipe risers follow the downstand of the folded end plates.
  for (const a of [firstRib, lastRib]) {
    const { p } = bay(a)
    formedTube(
      g,
      patina,
      [p(0, 3.079, 4.753), p(0, 2.924, 4.719), p(0, 2.889, 4.603), p(0, 0.196, 4.615)],
      0.063,
      0.079,
      fine ? 12 : 6,
    )
    if (fine)
      for (let j = 0; j < 4; j++)
        g.band(iron, p(0, 0.633 + j * 0.63, 4.614), 0, 0.056, 0.077, 0.051, 0.006, 10, up)
  }
}

// A high snow-shedding roof and double insulated wind returns. The front
// leaves slide back along the arc so the approach keeps its full opening.
export function cap(s: Site) {
  trace(s)
  const { g, m, fine, w } = s
  const n = 16,
    unit = tau / n
  for (let j = 0; j < n; j++) {
    const a = unit * (j - 0.5),
      b = a + unit
    const pane = j % 4 === 2
    const point: Patch = (u, v, z) =>
      ray(a + unit * v, 4.817 - 4.142 * u, 3.101 + 2.163 * u + 0.061 * Math.sin(pi * v) + z)
    sheet(
      s,
      point,
      pane ? m.glass : j % 3 ? tint(m.panel, -23) : ash,
      pane ? m.glass : salt,
      iron,
      1,
      fine ? 6 : 2,
      0.095,
    )
    ridge(s, a, 0.683, 5.238, blue)
    shell(s, blue, 4.717, 4.939, 2.984, 3.147, fine ? 6 : 2, a + 0.001, b - 0.001, fine ? 0.024 : 0)
    if (j % 2 === 0) {
      const c = point(0.503, 0.5, -0.018)
      g.pipe(m.frame, c, add(c, [0, -0.412, 0]), 0.034, fine ? 10 : 6)
      g.band(m.glow, c, -0.428, -0.296, 0.115, 0, 0.018, fine ? 16 : 7, up)
      w.lamp(add(c, [0, -0.464, 0]), m.glow[0], 1.19, -1.08)
    }
    if (!fine) continue
    const { p } = bay(a)
    g.beam(zinc, p(0, 3.138, 4.852), p(0, 5.321, 0.659), 0.084, 0.056)
    for (let k = 1; k <= 5; k++) {
      const d = k / 6
      g.box(iron, point(d, 0, 0.061), [0.152, 0.098, 0.129], 0.012, bay(a).axes)
    }
    for (const k of [0.188, 0.533, 0.821]) {
      for (let i = 0; i < 6; i++) {
        g.pipe(pane ? m.frame : zinc, point(k, i / 6, 0.048), point(k, (i + 1) / 6, 0.048), 0.018, 6)
      }
    }
  }
  g.turn(
    iron,
    zero,
    [
      [5.094, 0],
      [5.094, 0.816],
      [5.253, 0.816],
      [5.439, 0.553],
      [5.439, 0],
    ],
    fine ? 44 : 16,
    up,
  )
  g.band(m.glow, zero, 5.168, 5.231, 0.829, 0.69, 0, fine ? 36 : 16, up)
  g.band(salt, zero, 5.412, 5.486, 0.578, 0, 0.026, fine ? 32 : 12, up)
  const opening = 0.237
  for (const t of sides) {
    const a = t > 0 ? opening : tau - firstRib,
      b = t > 0 ? firstRib : tau - opening
    const sections = fine ? 12 : 4
    shell(s, blue, 4.012, 4.541, 0.012, 0.449, sections, a, b, fine ? 0.051 : 0)
    shell(s, m.glass, 4.188, 4.311, 0.414, 2.729, sections, a + 0.004, b - 0.004)
    shell(s, m.panel, 4.111, 4.563, 2.663, 3.199, sections, a + 0.003, b - 0.003, fine ? 0.05 : 0)
    for (const h of [0.986, 1.104, 2.432])
      shell(s, h === 1.104 ? m.glow : zinc, 4.16, 4.35, h, h + 0.038, sections, a + 0.001, b - 0.001)
    for (let i = 0; i < 3; i++) {
      const q = bay(t * (opening + 0.253 * i))
      g.box(m.panel, q.p(0, 1.565, 4.278), [0.159, 3.095, 0.314], fine ? 0.037 : 0, q.axes)
      g.box(iron, q.p(0, 1.423, 4.429), [0.078, 2.106, 0.049], 0, q.axes)
    }
    const x = t * 1.026
    g.box(blue, [x, 1.387, 4.334], [0.193, 2.734, 0.439], fine ? 0.043 : 0)
    g.box(salt, [x, 1.327, 4.551], [0.147, 2.529, 0.081], fine ? 0.022 : 0)
    g.box(m.glow, [x, 1.396, 4.591], [0.043, 1.719, 0.037])
    if (fine) g.box(iron, [x, 0.632, 4.599], [0.083, 0.167, 0.067])
  }
  g.box(iron, [0, 2.863, 4.339], [2.394, 0.555, 0.674], fine ? 0.062 : 0)
  pour(s, [0, 2.861, 4.728], 2.466, 0.483, 0.184, 72)
  g.box(blue, [0, 2.835, 4.747], [1.083, 0.289, 0.058])
  label(s, 'AIR', [0, 2.839, 4.776], 0.174, m.signal)
  if (fine) {
    for (const t of sides) {
      stain(s, [t * 0.769, 3.019, 4.728], [0, -0.253, 0], [0, 0, 1], 0.167, 43 + t, 'mineral')
      stain(s, [t * 0.974, 2.953, 4.728], [0, -0.226, 0], [0, 0, 1], 0.087, 61 + t, 'rust')
    }
    g.box(pitch, [0, 2.574, 4.341], [1.809, 0.076, 0.336])
    for (let j = 0; j < 13; j++) g.box(zinc, [0.133 * (j - 6), 2.535, 4.338], [0.045, 0.017, 0.312])
  }
}

// Positive pressure from a tower feeds a ceramic-lined downdraft shaft.
// The overhanging mouth is open. Exposed guide vanes turn the flow toward
// a washable dust bed, reached from the service walk behind the collection.
function scoop(s: Site, d: number) {
  const { g, m, fine } = s
  const x = d * 4.091,
    z = 0.557,
    h = d > 0 ? 6.168 : 5.319
  const paint = d > 0 ? m.panel : vellum
  const p = (u: number, y: number, r: number): V => [x + d * u, y, z + r]
  g.loft(
    paint,
    [
      [2.992, 0.831, 0.611, 0.158],
      [3.459, 0.716, 0.547, 0.144, -0.118, 0.062 * d],
      [h - 1.204, 0.441, 0.467, 0.127, -0.223, 0.092 * d],
      [h - 0.998, 0.48, 0.501, 0.11, -0.221, 0.104 * d],
    ],
    [x, 0, z],
    up,
  )
  g.loft(
    blue,
    [
      [h - 1.114, 0.473, 0.491, 0.1, -0.216, 0.1 * d],
      [h - 0.967, 0.497, 0.519, 0.128, -0.22, 0.103 * d],
      [h - 0.844, 0.478, 0.49, 0.116, -0.208, 0.104 * d],
    ],
    [x, 0, z],
    up,
  )
  g.beam(m.frame, p(0.095, h - 1.041, -0.665), p(0.145, h - 0.157, -0.784), 0.098, 1.094)
  g.beam(iron, p(0.095, h - 0.971, -0.598), p(0.145, h - 0.139, -0.676), 0.095, 1.019)
  // Tapered cheek plates carry the canted leading edge and protect the
  // first two vanes. The throat stays visible from the approach.
  for (const t of sides) {
    const plate = (k: number, i: number) => {
      const corners = [
        [0.094 + t * 0.461, h - 1.086, -0.667],
        [0.117 + t * 0.473, h - 1.074, 0.234],
        [0.154 + t * 0.691, h - 0.064, 0.794],
        [0.141 + t * 0.557, h - 0.124, -0.759],
      ]
      const [u, y, r] = corners[i]
      return p(u + k * 0.043, y, r)
    }
    for (const k of sides) {
      const facing: V = [d * k, 0, 0]
      g.face([plate(k, 0), plate(k, 1), plate(k, 2)], paint, facing)
      g.face([plate(k, 2), plate(k, 3), plate(k, 0)], paint, facing)
    }
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      const out: V = i === 0 ? [0, -1, 0] : i === 1 ? [0, 0, 1] : i === 2 ? Y : [0, 0, -1]
      g.face([plate(-1, i), plate(1, i), plate(1, j), plate(-1, j)], m.trim, out)
    }
    g.beam(gild, plate(0, 1), plate(0, 2), 0.076, 0.109)
    g.beam(iron, p(0.096 + t * 0.42, h - 1.141, 0.173), p(0.052 + t * 0.574, 3.15, 0.742), 0.084, 0.111)
    if (fine)
      for (let i = 0; i < 5; i++) {
        const q = (i + 0.5) / 5
        const u = add(mul(plate(0, 1), 1 - q), mul(plate(0, 2), q))
        g.pipe(iron, u, add(u, [0, 0, 0.081]), 0.031, 8)
      }
  }
  g.beam(paint, p(0.141, h - 0.126, -0.834), p(0.154, h - 0.066, 0.914), 0.128, 1.566)
  g.beam(blue, p(-0.617, h - 0.109, 0.871), p(0.921, h - 0.109, 0.871), 0.105, 0.162)
  g.beam(m.glow, p(-0.509, h - 0.148, 0.881), p(0.796, h - 0.148, 0.881), 0.048, 0.174)
  for (let i = 0; i < 4; i++) {
    const q = i / 4
    g.beam(
      i % 2 ? clay : gild,
      p(0.117, h - 0.892 + 0.766 * q, -0.66),
      p(0.128, h - 0.754 + 0.766 * q, 0.301 + 0.399 * q),
      0.059,
      1.039 + 0.18 * q,
    )
  }
  if (!fine) return
  for (let k = 0; k < 4; k++) {
    const u = (k - 1.5) * 0.361 + 0.154
    g.beam(m.trim, p(u, h - 0.07, -0.729), p(u, h - 0.001, 0.753), 0.037, 0.063)
  }
  for (let j = 0; j < 6; j++) {
    const y = 3.524 + ((h - 4.819) * j) / 6
    const r = 0.598 - (0.38 * (y - 3.459)) / (h - 4.663)
    g.box(iron, p(0.093, y, r), [0.647, 0.049, 0.097], 0.013)
    g.box(m.trim, p(0.091, y + 0.021, r + 0.022), [0.683, 0.026, 0.094], 0.006)
  }
  for (const t of sides) {
    g.box(blue, p(0.094, 3.177 + 0.143 * t, 0.795), [1.176, 0.066, 0.112])
    g.pipe(zinc, p(0.042 + t * 0.423, 3.168, 0.659), p(0.116 + t * 0.384, h - 1.092, 0.258), 0.031, 9)
  }
  g.box(pitch, p(0.044, 3.252, 0.781), [0.499, 0.316, 0.106], 0.031)
  label(s, d > 0 ? 'A1' : 'B2', p(0.044, 3.263, 0.834), 0.144, vellum)
}

export function lee(s: Site) {
  const { g, m, fine } = s
  for (const t of sides) scoop(s, t)
  for (let j = 0; j < 12; j++) {
    const a = firstRib + pitchAngle * j
    const { p } = bay(a)
    const low = j === 2 || j === 3 || j === 8 || j === 9
    const r = j < 3 || j > 8 ? 2.187 : 2.369
    g.beam(m.frame, p(0, 3.086, 4.722), p(0, 3.406, r), 0.213, 0.147)
    g.beam(clay, p(0, 2.472, 4.137), p(0, 3.311, 2.794), 0.144, 0.105)
    if (fine) {
      for (const t of sides)
        g.beam(gild, p(t * 0.081, 3.074, 4.682), p(t * 0.081, 3.382, r + 0.043), 0.049, 0.047)
      g.pipe(zinc, p(-0.127, 2.604, 3.922), p(0.127, 2.604, 3.922), 0.048, 10)
    }
    if (low) {
      const k = bay(a + (j === 2 || j === 8 ? 0.195 : -0.195))
      g.beam(clay, p(0, 2.752, 4.409), k.p(0, 3.097, 4.304), 0.216, 0.262)
      g.beam(iron, p(0, 2.555, 4.411), k.p(0, 2.879, 4.283), 0.059, 0.091)
    }
    if (j === 11) continue
    if (j === 2 || j === 8) {
      const b = bay(a + 0.195)
      g.box(pitch, b.p(0, 2.992, 4.285), [0.762, 0.327, 0.314], fine ? 0.029 : 0, b.axes)
      label(s, j === 2 ? 'B2' : 'A1', b.p(0, 3.003, 4.128), 0.143, m.glow, b.right)
      continue
    }
    // Individually replaceable blades bed into opposed brackets. Gaps
    // above the steps purge hot air into the prevailing breeze.
    const b = bay(a + pitchAngle * 0.5)
    const count = j === 0 || j === 10 ? 7 : 6
    const length = j < 3 || j > 7 ? 2.407 : 2.237
    for (let i = 0; i < count; i++) {
      const r = 4.523 - (i * length) / count
      const y = 3.179 + (i * 0.32) / count
      const distance = r * 0.397
      g.beam(
        (j + i) % 4 ? ash : vellum,
        b.p(0, y - 0.113, r + 0.159),
        b.p(0, y + 0.128, r - 0.188),
        0.059,
        distance,
      )
      if (!fine) continue
      g.beam(
        m.trim,
        b.p(-distance * 0.407, y + 0.129, r - 0.188),
        b.p(distance * 0.407, y + 0.129, r - 0.188),
        0.047,
        0.048,
      )
      for (const t of sides) {
        g.box(iron, b.p(t * distance * 0.437, y, r), [0.088, 0.138, 0.159], 0, b.axes)
        g.pipe(gild, b.p(t * distance * 0.426, y, r), b.p(t * distance * 0.518, y, r), 0.027, 8)
      }
    }
    const r0 = j < 3 || j > 7 ? 2.191 : 2.376
    g.beam(blue, ray(a + 0.014, r0, 3.38), ray(a + pitchAngle - 0.014, r0, 3.38), 0.312, 0.137)
    g.beam(
      m.glow,
      ray(a + 0.02, r0 - 0.044, 3.237),
      ray(a + pitchAngle - 0.02, r0 - 0.044, 3.237),
      0.059,
      0.09,
    )
    if (j === 4 || j === 6) s.w.lamp(ray(a + 0.195, r0, 3.196), m.glow[0], 1.245, -1.21)
  }
}

export function roof(s: Site) {
  if (s.dry) lee(s)
  else if (s.ice) cap(s)
  else scallop(s)
}

// A second-generation glycol loop bypasses the failed buried feed to the
// eave. The service ladder bears on spreader plates across the radial
// seams. A separate nose rail catches sliding ice above the entrance.
function trace(s: Site) {
  const { g, m, fine } = s
  const rise = 2.163 / 4.142
  const along = (a: number) => {
    const { p, right, into, out } = bay(a)
    const slope = unit(add(out, mul(Y, rise)))
    const normal = unit(add(Y, mul(into, rise)))
    const axes: Axes = [right, normal, slope]
    const at = (x: number, h: number, r: number) => p(x, 3.2095 + rise * (4.817 - r) + h, r)
    return { at, axes, normal, slope }
  }
  const { at, axes } = along(pi / 8)
  for (const t of sides) {
    const x = t * 0.237
    g.beam(iron, at(x, 0.134, 0.858), at(x, 0.134, 4.82), 0.074, 0.056)
    for (let i = 0; i < 5; i++) {
      const r = 0.951 + 0.913 * i
      g.box(blue, at(x, 0.023, r), [0.139, 0.21, 0.193], 0, axes)
      if (fine) g.pipe(pewter, at(x, 0.146, r), at(x, 0.198, r), 0.022, 7)
    }
    if (fine) {
      formedTube(
        g,
        m.trim,
        [at(x, 0.128, 4.777), at(x, 0.377, 4.538), at(x, 0.372, 3.899), at(x, 0.127, 3.681)],
        0.021,
        0.083,
        8,
      )
    }
  }
  for (let j = 0; j < 16; j++) {
    const r = 1.002 + 0.244 * j
    g.box(j === 7 ? patina : zinc, at(0, 0.122, r), [0.464, 0.06, 0.057], 0, axes)
    if (fine) g.box(iron, at(0, 0.153, r), [0.312, 0.016, 0.036], 0, axes)
  }
  const heat = along(-pi / 8)
  const q = heat.at
  for (let j = 0; j < 2; j++) {
    const x = (j - 0.5) * 0.297
    formedTube(
      g,
      j ? m.inlay : patina,
      [q(x, -0.196, 0.954), q(x, 0.221, 1.143), q(x, 0.182, 4.334), q(x, -0.239, 4.518)],
      0.084,
      0.166,
      fine ? 12 : 7,
    )
    for (let k = 0; k < 5; k++) {
      const r = 1.317 + k * 0.694
      g.box(iron, q(x, 0.036, r), [0.141, 0.25, 0.108], 0, heat.axes)
      if (fine) {
        g.pipe(zinc, q(x, 0.198, r - 0.051), q(x, 0.198, r + 0.052), 0.119, 10)
        g.pipe(iron, q(x, 0.207, r - 0.02), q(x, 0.207, r + 0.026), 0.124, 8)
      }
    }
  }
  g.box(iron, q(0, 0.148, 3.624), [0.991, 0.487, 0.643], fine ? 0.034 : 0, heat.axes)
  g.box(blue, q(0, 0.403, 3.624), [1.012, 0.133, 0.687], fine ? 0.021 : 0, heat.axes)
  g.box(pitch, q(0, 0.474, 3.621), [0.862, 0.057, 0.496], 0, heat.axes)
  if (fine) {
    for (let i = 0; i < 11; i++)
      g.box(pewter, q(0, 0.507, 3.409 + i * 0.043), [0.791, 0.049, 0.019], 0, heat.axes)
    for (const t of sides) {
      const x = 0.384 * t
      const a = q(x, 0.128, 3.918),
        b = q(x, 0.129, 3.521)
      g.pipe(zinc, a, b, 0.041, 9)
      g.pipe(m.trim, q(x, 0.173, 3.918), q(x, 0.196, 3.918), 0.056, 8)
    }
  }
  const n = fine ? 21 : 7
  for (let j = 0; j < n; j++) {
    const a = (j / n - 0.5) * 0.585,
      b = ((j + 1) / n - 0.5) * 0.585
    g.pipe(iron, ray(a, 4.652, 3.413), ray(b, 4.652, 3.413), 0.047, fine ? 10 : 6)
    if (fine) g.pipe(zinc, ray(a, 4.687, 3.326), ray(b, 4.687, 3.326), 0.023, 8)
    if (j % 3 === 0) g.beam(blue, ray(a, 4.734, 3.149), ray(a, 4.638, 3.451), 0.069, 0.086)
  }
}
