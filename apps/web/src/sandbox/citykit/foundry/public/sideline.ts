import { stain } from './stain.ts'
import { formedTube, metal, milled, press } from '../../../port/metalwork'
import { add, cross, mul, sub, type V, type Axes, Y, Z } from '../../../vessel/geometry'
import { ash, front, pewter, pitch, rubber, salt, sides, up, type Site } from './commons.ts'
import { brass, ivory, label, screw, tint, zinc } from './fabric.ts'
import { holdall } from './luggage.ts'
import { paddle } from './rally.ts'

const steel = metal.satin(0x484e50)
const cloth = metal.cord(0xd0c9ad),
  selvage = metal.cord(0x69523e)
const center = 1.743,
  housing = -3.294,
  hinge = -2.976

function door(s: Site, index: number, z: number, angle: number) {
  const { g, m, fine } = s
  const along: V = [Math.sin(angle), 0, Math.cos(angle)],
    out: V = [along[2], 0, -along[0]]
  const axes: Axes = [along, Y, mul(out, -1)]
  const origin: V = [hinge, 0, z - 0.284]
  const p = (u: number, y: number, v: number): V =>
    add(origin, add(mul(along, u), add(mul(Y, y), mul(out, v))))
  const paint = index === 1 ? m.inlay : m.panel
  g.box(steel, p(0.289, 0.944, 0), [0.584, 1.366, 0.044], fine ? 0.018 : 0, axes)
  g.box(paint, p(0.289, 0.944, 0.019), [0.552, 1.338, 0.027], fine ? 0.012 : 0, axes)
  for (const y of [0.433, 1.456]) {
    g.pipe(zinc, p(-0.004, y - 0.072, 0.012), p(-0.004, y + 0.072, 0.012), 0.027, fine ? 10 : 6)
    if (fine) g.pipe(brass, p(-0.004, y - 0.017, 0.012), p(-0.004, y + 0.024, 0.012), 0.029, 8)
  }
  const x = 0.446
  g.box(pitch, p(x, 1.116, 0.046), [0.154, 0.329, 0.068], fine ? 0.024 : 0, axes)
  g.box(m.glass, p(x, 1.164, 0.078), [0.131, 0.194, 0.031], fine ? 0.011 : 0, axes)
  g.box(index === 2 ? m.glow : m.signal, p(x, 1.197, 0.093), [0.089, 0.023, 0.009], 0, axes)
  g.box(m.trim, p(x, 1.008, 0.094), [0.113, 0.033, 0.068], fine ? 0.009 : 0, axes)
  label(s, ['A1', 'B2', 'C3'][index], p(0.175, 1.448, 0.0325), 0.148, ivory, mul(along, -1))
  if (!fine) return
  stain(s, p(0.205, 1.59, 0.0325), mul(along, 0.176), out, 0.031, index + 7, 'chips')
  stain(s, p(0.466, 1.051, 0.0325), [0, -0.297, 0], out, 0.108, index + 21, 'rust')
  stain(s, p(0.073, 0.713, 0.0325), [0, -0.317, 0], out, 0.052, index + 88, 'runoff')
  stain(s, p(0.226, 0.75, 0.0325), mul(along, 0.159), out, 0.063, index + 12, 'chips')
  // Two die-cut rows with a folded lip over each opening. The rigid
  // return runs all the way around the back of the opening door.
  for (let i = 0; i < 6; i++) {
    const y = 0.387 + i * 0.042
    g.box(rubber, p(0.288, y, 0.034), [0.404, 0.019, 0.008], 0, axes)
    g.box(tint(paint, 26), p(0.288, y + 0.009, 0.039), [0.41, 0.01, 0.019], 0, axes)
  }
  for (const t of sides) {
    g.box(zinc, p(0.29 + t * 0.261, 0.934, -0.022), [0.019, 1.331, 0.043], 0, axes)
    g.box(rubber, p(0.29 + t * 0.243, 0.934, -0.026), [0.009, 1.314, 0.051], 0, axes)
    g.box(m.trim, p(0.282, 0.945 + t * 0.619, 0.033), [0.432, 0.012, 0.006], 0, axes)
    g.pipe(m.trim, p(x + t * 0.049, 1.143, 0.089), p(x + t * 0.049, 1.143, 0.101), 0.011, 7)
    g.box(pitch, p(0.25 + t * 0.158, 0.677, 0.035), [0.027, 0.026, 0.008], 0, axes)
  }
  for (let j = 0; j < 4; j++)
    g.box(m.trim, p(x - 0.042 + j * 0.027, 1.094, 0.082), [0.012, 0.014, 0.011], 0, axes)
  for (let j = 0; j < 6; j++)
    g.box(m.accent, p(0.115 + j * 0.041, 1.325, 0.035), [0.032, 0.017, 0.009], 0, axes)
  if (index === 2) {
    g.box(m.seam, p(0.426, 1.081, -0.036), [0.146, 0.188, 0.049], 0.017, axes)
    g.pipe(zinc, p(0.375, 1.083, -0.052), p(0.607, 1.083, -0.062), 0.014, 8)
    g.box(brass, p(0.587, 1.084, -0.049), [0.028, 0.079, 0.055], 0.012, axes)
  }
}

function service(s: Site) {
  const { g, m, fine } = s,
    x = housing,
    z = center + 1.01
  // The end wall carries the public scoring clock. The winding knob
  // and weather hood share the routed backing plate.
  g.box(pitch, [x, 1.164, z], [0.606, 0.832, 0.116], fine ? 0.053 : 0)
  if (fine) {
    press(
      g,
      m.trim,
      [x, 1.164, z + 0.042],
      [
        [0, 0.583, 0.804, 0.047],
        [0.039, 0.57, 0.791, 0.043],
        [0.042, 0.534, 0.756, 0.03],
        [0.014, 0.517, 0.735, 0.023, rubber],
      ],
      3,
    )
    for (const d of sides)
      for (const t of sides) screw(s, [x + d * 0.235, 1.167 + t * 0.349, z + 0.057], 0.011)
  }
  label(s, 'C12', [x, 1.465, z + 0.058], 0.1, ivory)
  const c: V = [x, 1.148, z + 0.064]
  g.band(zinc, c, -0.018, 0.041, 0.217, 0.166, 0.011, fine ? 32 : 12, front)
  g.band(m.glass, c, -0.012, 0.019, 0.186, 0, 0, fine ? 32 : 12, front)
  for (let j = 0; j < (fine ? 60 : 12); j++) {
    const a = (j * 2 * Math.PI) / (fine ? 60 : 12),
      major = !fine || j % 5 === 0
    const p = (r: number): V => add(c, [r * Math.sin(a), r * Math.cos(a), 0.02])
    g.beam(major ? m.signal : pewter, p(major ? 0.119 : 0.139), p(0.158), major ? 0.009 : 0.003, 0.005)
  }
  g.beam(ivory, add(c, [0.034, -0.016, 0.026]), add(c, [-0.106, 0.053, 0.026]), 0.017, 0.009)
  g.beam(m.accent, add(c, [-0.02, -0.026, 0.034]), add(c, [0.072, 0.084, 0.034]), 0.009, 0.011)
  g.pipe(m.trim, add(c, [0, 0, 0.013]), add(c, [0, 0, 0.05]), 0.022, 10)
  for (const d of sides) g.box(m.glow, [x + d * 0.117, 0.877, z + 0.059], [0.162, 0.029, 0.013])
  g.box(m.panel, [x, 0.544, z - 0.026], [0.539, 0.256, 0.066], fine ? 0.022 : 0)
  if (!fine) return
  g.box(steel, [x, 0.537, z + 0.006], [0.442, 0.139, 0.027])
  for (let j = -6; j <= 6; j++) g.box(pewter, [x + j * 0.031, 0.538, z + 0.024], [0.012, 0.118, 0.019])
  formedTube(
    g,
    rubber,
    [
      [x - 0.168, 0.645, z],
      [x - 0.187, 0.678, z + 0.064],
      [x - 0.061, 0.719, z + 0.05],
      [x - 0.061, 0.779, z + 0.037],
    ],
    0.011,
    0.025,
    7,
  )
  g.beam(m.trim, [x - 0.33, 1.579, z + 0.069], [x + 0.331, 1.579, z + 0.069], 0.031, 0.187)
}

function bays(s: Site) {
  const { g, m, slab, fine, ice } = s,
    x = housing
  g.loft(
    slab,
    [
      [0.021, 1.097, 0.397, 0.123],
      [0.106, 1.062, 0.396, 0.119],
      [0.142, 1.028, 0.349, 0.089],
    ],
    [x, 0, center],
    up,
  )
  g.box(m.frame, [x, 0.179, center], [0.704, 0.108, 2.068], fine ? 0.023 : 0)
  g.box(pitch, [x - 0.264, 0.926, center], [0.091, 1.469, 2.016])
  for (let i = 0; i < 4; i++) {
    const z = center + (i - 1.5) * 0.666
    g.box(m.frame, [x, 0.911, z], [0.644, 1.504, 0.067], fine ? 0.019 : 0)
    g.box(m.trim, [x + 0.308, 0.935, z], [0.039, 1.418, 0.052])
  }
  for (let i = 0; i < 3; i++) {
    const z = center + (i - 1) * 0.666
    g.box(pitch, [x, 0.222, z], [0.616, 0.07, 0.631])
    // Ribbed service backs and visible stand-off strips on the street side.
    g.box(tint(m.panel, i * 8 - 13), [x - 0.307, 0.932, z], [0.038, 1.351, 0.619], fine ? 0.017 : 0)
    if (fine) {
      for (const t of sides) g.box(zinc, [x - 0.329, 0.95, z + t * 0.272], [0.017, 1.294, 0.022])
      for (let j = 0; j < 5; j++) g.box(steel, [x - 0.326, 0.353 + j * 0.029, z], [0.023, 0.014, 0.394])
      g.box(rubber, [x - 0.322, 1.264, z], [0.032, 0.27, 0.382])
      stain(s, [x - 0.326, 1.036, z], [0, -0.311, 0], [-1, 0, 0], 0.227, 29 + i, 'rust')
      label(s, 'CAB', [x - 0.338, 1.305, z], 0.082, salt, Z)
      for (let j = 0; j < 6; j++)
        g.box(m.trim, [x - 0.339, 1.212, z + j * 0.038 - 0.097], [0.009, 0.019, 0.019])
    }
    if (i === 2) {
      // Last bay left open between games. Three stacked towels, a spare
      // paddle and canisters sit on separate perforated shelves.
      for (const y of [0.737, 1.171]) g.box(m.tread, [x, 0.018 + y, z], [0.574, 0.044, 0.599])
      for (let j = 0; j < 3; j++)
        g.box(
          j === 1 ? m.inlay : cloth,
          [x + 0.04 + j * 0.008, 0.303 + j * 0.089, z - j * 0.011],
          [0.422, 0.102, 0.491],
          fine ? 0.033 : 0,
        )
      paddle(s, [x + 0.054, 0.777, z - 0.045], -0.343, false)
      for (let j = 0; j < 2; j++) {
        const p: V = [x + 0.04, 1.209, z + (j - 0.5) * 0.221]
        g.turn(
          j ? m.inlay : pewter,
          p,
          [
            [0, 0],
            [0, 0.081],
            [0.271, 0.081],
            [0.299, 0.068],
            [0.299, 0],
          ],
          fine ? 12 : 7,
          up,
        )
        g.band(rubber, p, 0.284, 0.332, 0.073, 0, 0, fine ? 10 : 6, up)
        if (fine) g.band(ivory, p, 0.084, 0.192, 0.083, 0.073, 0, 12, up)
      }
      g.pipe(m.glow, [x + 0.197, 1.618, z - 0.264], [x + 0.197, 1.618, z + 0.264], 0.031, 8)
      g.box(steel, [x + 0.166, 1.642, z], [0.181, 0.049, 0.583])
    }
    door(s, i, z, i === 2 ? 0.988 : 0)
  }
  g.box(pitch, [x, 1.679, center], [0.693, 0.078, 2.124])
  g.beam(ice ? m.panel : pewter, [x - 0.417, 1.741, center], [x + 0.427, 1.799, center], 0.094, 2.201)
  g.box(zinc, [x - 0.394, 1.705, center], [0.113, 0.117, 2.167])
  if (fine) {
    for (let j = -3; j <= 3; j++)
      g.beam(
        m.trim,
        [x - 0.391, 1.788, center + j * 0.311],
        [x + 0.392, 1.843, center + j * 0.311],
        0.021,
        0.031,
      )
    g.box(m.glow, [x + 0.323, 1.715, center], [0.067, 0.024, 2.03])
    g.pipe(m.inlay, [x - 0.377, 0.141, center - 0.977], [x - 0.377, 1.709, center - 0.977], 0.043, 10)
  }
  service(s)
}

// The towel follows the front roll of the seat before hanging free. Fold
// waviness increases from the loaded surface to the unsupported hem.
function towel({ g, fine }: Site, x: number, z: number) {
  const path = [
    [0.221, 0.522],
    [0.093, 0.536],
    [-0.061, 0.532],
    [-0.215, 0.514],
    [-0.274, 0.487],
    [-0.302, 0.447],
    [-0.313, 0.342],
    [-0.302, 0.264],
    [-0.287, 0.227],
  ]
  const n = fine ? 19 : 5
  const point = (i: number, j: number, t: number): V => {
    const [a, b] = path[i],
      u = j / n,
      f = i / (path.length - 1)
    const r = 0.036 * Math.sin(18.4 * u + 0.3 * f) + 0.018 * Math.sin(35 * u + f)
    return [
      x + a + r * f * f - t * 0.007 * f,
      b + r * (1 - f) * 0.19 + t * 0.006 * (1 - f),
      z + (u - 0.5) * 0.449 + 0.025 * f,
    ]
  }
  for (let i = 1; i < path.length; i++)
    for (let j = 1; j <= n; j++) {
      const clothStock = i === 7 || j === 3 || j === n - 2 ? selvage : cloth
      for (const t of sides) {
        const v = point(i - 1, j - 1, t),
          w = point(i - 1, j, t),
          b = point(i, j, t),
          c = point(i, j - 1, t)
        const n = mul(cross(sub(w, v), sub(b, v)), -t)
        g.face([v, w, b, c], clothStock, n)
      }
      if (j === 1 || j === n) {
        const q = j === 1 ? 0 : j
        g.face([point(i - 1, q, -1), point(i - 1, q, 1), point(i, q, 1), point(i, q, -1)], cloth, [
          0,
          0,
          q ? 1 : -1,
        ])
      }
      if (i === 1 || i === path.length - 1) {
        const q = i === 1 ? 0 : i
        g.face(
          [point(q, j - 1, -1), point(q, j - 1, 1), point(q, j, 1), point(q, j, -1)],
          cloth,
          q ? [0, -1, 0] : [1, 0, 0],
        )
      }
    }
}

function changing(s: Site) {
  const { g, m, fine, seat, ice } = s,
    x = 3.283
  for (const t of sides) {
    const z = center + t * 0.824
    g.loft(
      ash,
      [
        [0.023, 0.13, 0.319, 0.05],
        [0.088, 0.122, 0.312, 0.043],
        [0.122, 0.091, 0.29, 0.033],
      ],
      [x, 0, z],
      up,
    )
    g.beam(m.frame, [x + 0.136, 0.078, z], [x - 0.051, 0.424, z], 0.123, 0.113)
    g.beam(m.trim, [x - 0.142, 0.078, z], [x + 0.08, 0.422, z], 0.097, 0.079)
    g.box(steel, [x, 0.397, z], [0.589, 0.087, 0.102], fine ? 0.021 : 0)
    if (fine) {
      for (const d of sides)
        g.pipe(pewter, [x + 0.011, 0.326, z + d * 0.034], [x + 0.011, 0.326, z + d * 0.098], 0.029, 8)
    }
  }
  for (const t of sides) g.box(m.frame, [x + t * 0.162, 0.409, center], [0.071, 0.061, 2.427])
  const n = ice ? 4 : fine ? 7 : 3
  for (let i = 0; i < n; i++) {
    const u = x + ((i - (n - 1) * 0.5) * 0.593) / n
    g.loft(
      tint(seat, 5 * Math.sin(i * 3.173)),
      [
        [-1.227, 0.211 / n, 0.016, 0.009, 0, 0.459],
        [-1.177, 0.266 / n, 0.037, 0.008, 0, 0.473],
        [1.177, 0.266 / n, 0.037, 0.008, 0, 0.473],
        [1.227, 0.211 / n, 0.016, 0.009, 0, 0.459],
      ],
      [u, 0, center],
      front,
    )
    if (fine)
      for (const d of sides)
        g.pipe(zinc, [u, 0.5, center + d * 0.841], [u, 0.513, center + d * 0.841], 0.008, 6)
  }
  g.box(m.frame, [x + 0.291, 0.594, center], [0.043, 0.181, 2.404])
  g.box(m.trim, [x + 0.294, 0.673, center], [0.056, 0.037, 2.438])
  if (fine) {
    for (let i = 0; i < n; i++) {
      const u = x + ((i - (n - 1) * 0.5) * 0.593) / n
      stain(
        s,
        [u, 0.51, center - 0.177 + (i - (n - 1) * 0.5) * 0.127],
        [0, 0, 0.192],
        [0, 1, 0],
        0.043,
        22 + i,
        'chips',
      )
    }
    for (let j = -6; j <= 6; j++)
      g.box(ash, [x + 0.283, 0.58, center + j * 0.173], [0.032, 0.105, 0.124])
    milled(g, m.frame, [x, 0.378, center + 1.058], 0.439, 0.13, 0.167, 0.041, 0.009, 2)
    label(s, 'C12', [x, 0.377, center + 1.1415], 0.069, m.glow)
  }
  holdall(s, [x - 0.012, 0.505, center - 0.437])
  towel(s, x, center + 0.39)
}

export function hire(s: Site) {
  bays(s)
  changing(s)
}
