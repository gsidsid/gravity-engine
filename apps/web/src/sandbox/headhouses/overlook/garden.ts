import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { random } from '../../land/field'
import { letters } from '../../frontage/sign'
import { metal, formedTube } from '../../port/metalwork'
import { type V, X, Y, add, mul, unit, cross } from '../../vessel/geometry'
import { skin, loom, zinc, limbs, warm, cool, core } from '../section'

// A water-storing desert rosette. Individual lanceolate leaves curl out
// from a central keel. The older, wider blades shade the planter edge.
function rosette(g: Works, [x, y, z]: V, size: number, rng: () => number) {
  const t = g.g
  const phase = rng() * Math.PI * 2
  for (let j = 0; j < 13; j++) {
    const f = j / 12,
      a = phase + j * 2.39996,
      ray: V = [Math.cos(a), 0, Math.sin(a)]
    const side: V = [-ray[2], 0, ray[0]]
    const length = size * (0.94 + 0.11 * rng())
    const skin = metal.grit(j < 4 ? 0x869566 : j < 10 ? 0x527560 : 0x586559)
    const start: V = [x, y - 0.017, z]
    const pair = (u: number): V[] => {
      const d = length * (0.048 + 0.623 * f) * u * (0.47 + 0.53 * u)
      const h = length * u * (1 - 0.41 * f - 0.26 * f * u * u)
      const c: V = [x + d * ray[0], y + h, z + d * ray[2]]
      const r = length * 0.102 * (0.54 + 0.46 * f) * Math.sin(Math.PI * (0.051 + 0.949 * u))
      return [add(c, mul(side, r)), add(c, mul(ray, r * 0.49)), add(c, mul(side, -r))]
    }
    let prev = [start, start, start]
    for (let i = 1; i <= 5; i++) {
      const row = pair(i / 5)
      const out: V = [-ray[0], 0.43 + f, -ray[2]]
      for (let k = 0; k < 2; k++) {
        if (i === 1) t.face([start, row[k], row[k + 1]], skin, out)
        else if (i === 5) t.face([prev[k], row[k], prev[k + 1]], skin, out)
        else t.face([prev[k], row[k], row[k + 1], prev[k + 1]], skin, out)
      }
      prev = row
    }
  }
}

// Low beds sit behind the seats and break the wind through the picnic
// court. On ice the planting tray is replaced with a warm-air register.
export function garden(g: Works, theme: PortTheme, close: boolean) {
  const t = g.g,
    { accent, dark, white } = skin[theme]
  const ice = theme === 'ice'
  const light = ice ? warm : cool
  const fill = ice ? loom : metal.grit(0x554b38)
  core(
    g,
    0,
    0,
    close
      ? [
          [0, 2.06, 0.517, 0.28, loom],
          [0.103, 2.06, 0.517, 0.28, zinc],
          [0.166, 2.21, 0.595, 0.311, dark],
          [0.425, 2.25, 0.613, 0.332, white],
          [0.461, 2.214, 0.603, 0.321, accent],
          [0.49, 2.063, 0.47, 0.218, dark],
          [0.47, 1.991, 0.428, 0.16, fill],
        ]
      : [
          [0, 2.06, 0.517, 0.28, loom],
          [0.425, 2.25, 0.613, 0.332, white],
          [0.47, 1.991, 0.428, 0.16, fill],
        ],
  )
  for (const side of limbs) {
    if (close) {
      t.beam(light, [-1.71, 0.136, side * 0.564], [1.71, 0.136, side * 0.564], 0.033, 0.031)
      t.beam(zinc, [-1.8, 0.44, side * 0.602], [1.8, 0.44, side * 0.602], 0.027, 0.022)
    } else {
      t.face(
        [
          [-1.71, 0.119, side * 0.543],
          [1.71, 0.119, side * 0.543],
          [1.71, 0.153, side * 0.558],
          [-1.71, 0.153, side * 0.558],
        ],
        light,
        [0, 0, side],
      )
    }
  }
  if (ice) {
    // One inclined face per louvre beyond the bench court. Preserve the
    // pitch and glow of the heating register without modelling the ducts.
    if (!close) {
      for (let i = -8; i <= 8; i++) {
        const a = 0.209 * i
        t.face(
          [
            [a - 0.035, 0.534, -0.33],
            [a + 0.035, 0.534, -0.33],
            [a + 0.058, 0.559, 0.33],
            [a - 0.012, 0.559, 0.33],
          ],
          zinc,
          Y,
        )
      }
      for (const side of limbs) {
        t.box(warm, [1.86 * side, 0.503, 0], [0.08, 0.074, 0.665])
        t.box(zinc, [0, 0.514, side * 0.334], [3.7, 0.096, 0.061])
      }
      return
    }
    for (const side of limbs) {
      t.beam(warm, [1.86 * side, 0.503, -0.34], [1.86 * side, 0.503, 0.34], 0.074, 0.08)
      t.beam(zinc, [-1.85, 0.499, side * 0.334], [1.85, 0.499, side * 0.334], 0.061, 0.064)
    }
    for (let i = -8; i <= 8; i++)
      t.beam(dark, [0.209 * i, 0.512, -0.33], [0.209 * i + 0.023, 0.537, 0.33], 0.069, 0.047)
    for (let j = -2; j <= 2; j++)
      t.pipe(warm, [-1.835, 0.489, j * 0.13], [1.835, 0.489, j * 0.13], 0.016, 8)
    return
  }
  const rng = random(theme === 'alpine' ? 437 : 136)
  const dry = theme === 'badlands'
  // A far tuft and its detailed counterpart share the same planting plan.
  const plan = Array.from({ length: 8 }, (_, i) => ({
    x: -1.71 + i * 0.481 + rng() * 0.068,
    z: (i % 2 ? 1 : -1) * (0.052 + rng() * 0.076),
    h: 0.34 + rng() * 0.271,
  }))
  for (const { x, z, h } of plan) {
    const root: V = [x, 0.472, z]
    if (close && dry) {
      rosette(g, root, h, rng)
      continue
    }
    const count = close ? 42 : 6
    for (let i = 0; i < count; i++) {
      const yaw = i * 2.39996
      const a = Math.sin(yaw),
        b = Math.cos(yaw)
      const height = h * (0.51 + rng() * 0.47)
      const r = 0.043 + rng() * 0.191,
        w = close ? 0.013 : dry ? 0.087 : 0.063
      const left: V = [x + a * r * 0.2 - b * w, 0.464, z + b * r * 0.2 + a * w]
      const right: V = [x + a * r * 0.2 + b * w, 0.464, z + b * r * 0.2 - a * w]
      const tip: V = [x + r * a, 0.47 + height, z + r * b]
      const m = metal.grit(dry ? 0x697760 : i % 3 === 0 ? 0x657c53 : 0x3e5a45)
      if (!close) {
        t.face([left, tip, right], m, [-a, 0.17, -b])
        continue
      }
      const mid: V = [x + r * a * 0.55, 0.47 + height * 0.6, z + r * b * 0.55]
      // A folded two-faced leaf keeps a readable silhouette at grazing
      // angles without a square billboard or an opaque soil-coloured box.
      t.face([left, tip, mid], m, [-a, 0.17, -b])
      t.face([mid, tip, right], m, [-a, 0.17, -b])
    }
  }
  if (close)
    for (let j = 0; j < 42; j++) {
      const x = (rng() - 0.5) * 3.71,
        z = (rng() - 0.5) * 0.725
      const r = 0.018 + 0.048 * rng()
      const stone = metal.grit(dry ? 0xa77a52 : 0x736559)
      t.pipe(stone, [x, 0.456, z], [x, 0.47 + 0.35 * r, z], r, 5, r * 0.52)
    }
}

export function table(g: Works, theme: PortTheme, close: boolean) {
  const t = g.g,
    { dark, accent, white } = skin[theme]
  if (!close) {
    core(g, 0, 0, [
      [0.688, 1.361, 0.389, 0.139, dark],
      [0.809, 1.478, 0.478, 0.159, metal.grit(0x928576)],
    ])
    for (const side of limbs) {
      const x = side * 1.067
      for (const s of limbs) t.beam(dark, [x, 0.067, s * 0.241], [x, 0.712, s * 0.294], 0.087)
      t.box(accent, [x, 0.043, 0], [0.21, 0.086, 0.67])
    }
    return
  }
  core(g, 0, 0, [
    [0.688, 1.29, 0.328, 0.11, dark],
    [0.724, 1.478, 0.478, 0.159, zinc],
    [0.777, 1.478, 0.478, 0.159, white],
    [0.809, 1.448, 0.448, 0.136, metal.grit(0x928576)],
  ])
  for (const s of limbs) {
    const x = s * 1.067
    formedTube(
      t,
      dark,
      [
        [x, 0.712, -0.294],
        [x, 0.067, -0.241],
        [x, 0.067, 0.241],
        [x, 0.712, 0.294],
      ],
      0.048,
      0.107,
      10,
    )
    t.box(accent, [x, 0.031, 0], [0.21, 0.062, 0.67], 0.021)
    t.pipe(zinc, [x, 0.107, 0.231], [x, 0.248, 0.243], 0.066, 10)
    t.pipe(zinc, [x, 0.107, -0.231], [x, 0.248, -0.243], 0.066, 10)
    for (const j of limbs)
      t.pipe(dark, [x + s * 0.071, 0.049, j * 0.278], [x + s * 0.071, 0.088, j * 0.278], 0.02, 8)
  }
}

// An inclined panorama has its own surveyed cutout in the plinth. Route
// markers are thrown forward from the valley silhouette, with the current
// bearing picked out in warm light.
export function atlas(g: Works, theme: PortTheme, close: boolean) {
  const t = g.g,
    { dark, white, accent } = skin[theme]
  core(
    g,
    0,
    0,
    close
      ? [
          [0, 0.921, 0.334, 0.122, loom],
          [0.087, 0.921, 0.334, 0.122, zinc],
          [0.259, 0.788, 0.241, 0.09, accent],
          [0.776, 0.788, 0.241, 0.09, dark],
          [0.821, 0.8, 0.251, 0.09, dark],
        ]
      : [
          [0, 0.921, 0.334, 0.122, accent],
          [0.821, 0.8, 0.251, 0.09, dark],
        ],
  )
  const down = unit([0, -0.44, 1]),
    n = cross(down, X)
  const at = (x: number, u: number, h: number): V => add([x, 0.972, 0], add(mul(down, u), mul(n, h)))
  const screen = (w: number, d: number, h: number): V[] => [
    at(-w, -d, h),
    at(w, -d, h),
    at(w, d, h),
    at(-w, d, h),
  ]
  const p = screen(1.182, 0.445, -0.144),
    q = screen(1.235, 0.489, -0.041),
    r = screen(1.2, 0.458, 0.012)
  t.face(p, loom, mul(n, -1))
  for (let j = 0; j < 4; j++) {
    const k = (j + 1) % 4
    const normal = [mul(down, -1), X, down, mul(X, -1)][j]
    t.face([p[j], p[k], q[k], q[j]], dark, normal)
    t.face([q[j], q[k], r[k], r[j]], white, normal)
  }
  t.face(r, metal.glass(0x20383e), n)
  if (close) letters(g, 'CLIFF', at(-0.701, 0.289, 0.015), X, down, 0.108, 0xc9e7e9, true, theme)
  const ridge = [
    0.106, 0.021, 0.056, -0.072, -0.161, -0.067, -0.232, -0.154, -0.251, -0.089, 0.028, -0.125, -0.087,
    0.07, 0.069,
  ]
  const line = (i: number): V => at(-1.076 + i * 0.1537, ridge[i], 0.019)
  if (!close) {
    const edge = (i: number, d: number) => at(-1.076 + i * 0.1537, ridge[i] + d, 0.026)
    for (let i = 1; i < ridge.length; i++)
      t.face([edge(i - 1, -0.015), edge(i, -0.015), edge(i, 0.015), edge(i - 1, 0.015)], cool, n)
    for (const j of [3, 7, 11]) {
      const x = -1.076 + j * 0.1537,
        y = ridge[j]
      t.face(
        [
          at(x, y - 0.047, 0.036),
          at(x + 0.041, y, 0.036),
          at(x, y + 0.047, 0.036),
          at(x - 0.041, y, 0.036),
        ],
        warm,
        n,
      )
    }
    return
  }
  for (let i = 1; i < ridge.length; i++) t.beam(cool, line(i - 1), line(i), 0.017, 0.019)
  for (const j of [3, 7, 11]) {
    t.pipe(warm, add(line(j), mul(n, -0.009)), add(line(j), mul(n, 0.013)), 0.034, 12)
    t.beam(
      zinc,
      at(-1.076 + j * 0.1537, ridge[j] - 0.029, 0.015),
      at(-1.076 + j * 0.1537, -0.337, 0.015),
      0.007,
      0.01,
    )
  }
}
