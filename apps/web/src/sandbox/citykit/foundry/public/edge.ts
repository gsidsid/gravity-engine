import { holdall } from './luggage.ts'
import { formedTube, metal } from '../../../port/metalwork'
import { add, type V, type Coating, type Axes } from '../../../vessel/geometry'
import {
  ash,
  bronze,
  cedar,
  chalk,
  pewter,
  pitch,
  rubber,
  salt,
  sides,
  type Site,
  up,
} from './commons.ts'
import { brass, course, ivory, label, tint, zinc } from './fabric.ts'

const lampX = 5.012,
  mid = 2.328
const satin = metal.satin(0x484e50)
const linen = metal.grit(0xb2a992)

// A sectioned blade. The two creases meet along the vein. A thin return
// to the darker, waxed underside gives the leaf presence against the sky.
function blade(
  { g, fine }: Site,
  p: V,
  a: number,
  l: number,
  rise: number,
  r: number,
  bend: number,
  coat: Coating,
) {
  const ax = Math.cos(a),
    az = Math.sin(a)
  const row = (t: number): V[] => {
    const m = Math.sin(Math.PI * t)
    const w = r * (0.071 + m * 0.94) * (1 + 0.083 * Math.sin(a + t * 8.82))
    const stem: V = [p[0] + ax * l * t, p[1] + rise * t + bend * m, p[2] + az * l * t]
    const tip = (s: number, h: number): V => [
      stem[0] - az * s * w,
      stem[1] + h * w,
      stem[2] + ax * s * w,
    ]
    return [tip(-1, 0.104), tip(0, -0.236), tip(1, 0.14), tip(0, -0.354)]
  }
  const n = fine ? 5 : 2
  const shadow = tint(coat, -17),
    edge = tint(coat, 9)
  let base = row(0)
  for (let i = 1; i <= n; i++) {
    const next = row(i / n)
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4
      g.face([base[j], next[j], next[k], base[k]], j === 0 ? coat : j === 1 ? edge : shadow, [
        0,
        j < 2 ? 1 : -1,
        0,
      ])
    }
    base = next
  }
}

function planter(s: Site) {
  const { g, m, fine, ice, dry } = s
  const c: V = [4.602, 0, -0.084]
  const n = fine ? 26 : 9
  g.turn(
    m.frame,
    c,
    [
      [0.015, 0],
      [0.015, 0.298],
      [0.047, 0.315],
      [0.083, 0.275],
      [0.12, 0.325],
      [0.12, 0],
    ],
    n,
    up,
  )
  g.turn(
    dry ? m.panel : ash,
    c,
    [
      [0.078, 0],
      [0.078, 0.281],
      [0.331, 0.362],
      [0.371, 0.397],
      [0.422, 0.394],
      [0.437, 0.355],
      [0.416, 0.331],
      [0.253, 0.311],
      [0.252, 0],
    ],
    n,
    up,
  )
  g.band(ice ? m.glow : brass, c, 0.39, 0.434, 0.403, 0.353, 0.007, n, up)
  g.pipe(metal.grit(0x342c28), add(c, [0, 0.304, 0]), add(c, [0, 0.397, 0]), 0.345, n)
  if (fine)
    for (let j = 0; j < 21; j++) {
      const a = (j * 2 * Math.PI) / 21,
        ca = Math.cos(a),
        sa = Math.sin(a)
      g.beam(
        j % 3 === 0 ? zinc : tint(m.panel, (j % 9) - 5),
        add(c, [ca * 0.296, 0.109, sa * 0.296]),
        add(c, [ca * 0.382, 0.367, sa * 0.382]),
        0.032,
        0.039,
      )
    }
  if (fine) {
    for (let j = 0; j < 36; j++) {
      const a = j * 2.39996
      const ring = 0.137 + 0.162 * Math.sqrt(j / 36),
        r = 0.013 + 0.024 * (0.5 + 0.49 * Math.sin(a * 1.7))
      g.turn(
        tint(ash, -24 + 15 * Math.sin(2.48 * j)),
        add(c, [Math.cos(a) * ring, 0.394, Math.sin(a) * ring]),
        [
          [-r * 0.46, r * 0.773],
          [r * 0.204, r],
          [r * 0.567, r * 0.686],
          [r * 0.781, 0],
        ],
        5,
        up,
      )
    }
    for (let j = 0; j < 37; j++) {
      const a = j * 2.39996,
        k = 0.228 + 0.04 * Math.sin(j * 1.173)
      const p = add(c, [k * Math.cos(a), 0.381, k * Math.sin(a)])
      blade(
        s,
        p,
        a,
        0.061 + 0.046 * Math.sin(j * 1.387),
        0.053 + 0.061 * Math.cos(j * 0.628),
        dry ? 0.039 : 0.018,
        0.076,
        tint(metal.grit(ice ? 0x697d7b : dry ? 0x878356 : 0x68714b), 12 * Math.sin(a)),
      )
    }
  }
  // Dormant native grasses are warmed by an annulus below the soil in cold
  // climates. Dry installations hold a rosette of thick water-storing leaves.
  const shoots = ice ? 26 : dry ? 19 : 17
  const foliage = ice ? metal.grit(0x728485) : dry ? metal.grit(0x69735b) : metal.grit(0x405940)
  for (let j = 0; j < (fine ? shoots : 10); j++) {
    const a = j * 2.39996,
      b = j / shoots,
      ca = Math.cos(a),
      sa = Math.sin(a)
    const x = 0.15 * b * ca,
      z = 0.15 * b * sa
    const w = dry ? 0.058 : ice ? 0.011 : 0.039
    const p = add(c, [x, 0.368, z])
    const reach = (0.106 + 0.241 * b) * (1 + 0.135 * Math.cos(j * 6.12))
    const h = (ice ? 0.421 : dry ? 0.499 : 0.608) - b * 0.427 + 0.132 * Math.cos(a * 2.79)
    blade(s, p, a, reach, h, w, dry ? 0.041 : 0.148, tint(foliage, Math.sin(a * 6.7) * 22))
    if (!fine || dry || j % 4 !== 0) continue
    const top = add(p, [ca * 0.206, 0.493 + 0.202 * Math.sin(j * 5.31), sa * 0.206])
    g.pipe(metal.grit(0x7b7650), p, top, 0.006, 5, 0.004)
    for (let k = 0; k < 4; k++) {
      const r = 0.032 + k * 0.022,
        y = -0.079 + 0.022 * k
      const t = j + k * 1.613
      g.pipe(
        ice ? linen : metal.grit(k % 2 ? 0xa09f89 : 0x8e7b5c),
        add(top, [0, y, 0]),
        add(top, [Math.cos(t) * r, y + 0.078, Math.sin(t) * r]),
        0.013,
        6,
        0.004,
      )
    }
  }
}

function mast(s: Site) {
  const { g, w, m, fine, ice, dry } = s
  const x = lampX,
    z = mid
  g.loft(
    satin,
    [
      [0.014, 0.202, 0.123, 0.051],
      [0.127, 0.209, 0.145, 0.041],
      [0.319, 0.117, 0.104, 0.037],
    ],
    [x, 0, z],
    up,
  )
  g.loft(
    m.frame,
    [
      [0.296, 0.081, 0.067, 0.028],
      [1.953, 0.06, 0.053, 0.014],
      [2.242, 0.123, 0.087, 0.038, 0, -0.029],
    ],
    [x, 0, z],
    up,
  )
  g.box(m.trim, [x - 0.01, 2.184, z], [0.174, 0.101, 0.329], 0.023)
  g.box(m.panel, [x, 1.102, z], [0.152, 0.449, 0.203], fine ? 0.036 : 0)
  g.box(m.glow, [x - 0.072, 1.102, z], [0.026, 0.343, 0.044])
  const shape: Axes = [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ]
  for (const d of sides) {
    // Reader lamps pivot around the swan neck. The underside has a
    // dark skirt, gasket and translucent diffuser inside the reflector.
    const u = z + d * 0.981
    if (!fine) {
      g.beam(m.trim, [x, 2.078, z + d * 0.039], [x, 2.319, u], 0.069)
      g.beam(m.trim, [x, 2.319, u], [x - 0.361, 2.212, u], 0.075)
    } else
      formedTube(
        g,
        ice ? pewter : m.trim,
        [
          [x, 2.032, z + d * 0.046],
          [x, 2.319, z + d * 0.418],
          [x, 2.319, u],
          [x - 0.352, 2.319, u],
          [x - 0.352, 2.213, u],
        ],
        0.033,
        0.074,
        fine ? 10 : 6,
      )
    g.loft(
      m.panel,
      [
        [-0.362, 0.033, 0.117, 0.022],
        [-0.314, 0.05, 0.176, 0.021],
        [-0.239, 0.061, 0.194, 0.029],
        [0.114, 0.074, 0.186, 0.041],
        [0.214, 0.057, 0.172, 0.027],
        [0.261, 0.035, 0.135, 0.021],
      ],
      [x - 0.387, 2.186, u],
    )
    g.box(pitch, [x - 0.421, 2.129, u], [0.571, 0.061, 0.303], fine ? 0.021 : 0)
    g.box(m.glow, [x - 0.42, 2.099, u], [0.512, 0.035, 0.229], fine ? 0.012 : 0)
    if (fine) {
      g.box(zinc, [x - 0.418, 2.14, u], [0.592, 0.029, 0.329], 0.009)
      g.box(m.frame, [x - 0.352, 2.254, u], [0.319, 0.043, 0.212], 0.015)
      for (let j = -3; j <= 3; j++)
        g.beam(
          pewter,
          [x - 0.694, 2.219, u + j * 0.036],
          [x - 0.503, 2.263, u + j * 0.036],
          0.018,
          0.016,
        )
      g.band(satin, [x - 0.352, 2.265, u], 0.004, 0.022, 0.081, 0.058, 0.003, 12, up)
      for (const t of sides)
        g.pipe(zinc, [x - 0.699, 2.189, u + t * 0.065], [x - 0.755, 2.189, u + t * 0.065], 0.011, 6)
    }
    if (fine) {
      for (let j = 0; j < 5; j++) g.box(satin, [x - 0.612 + j * 0.095, 2.091, u], [0.019, 0.037, 0.258])
      g.band(satin, [x - 0.352, 2.253, u], -0.018, 0.038, 0.069, 0, 0.007, 12, up)
      g.band(m.trim, [x - 0.352, 2.284, u], -0.003, 0.012, 0.059, 0.031, 0, 10, up)
      g.pipe(m.frame, [x - 0.322, 2.212, u - 0.025], [x - 0.323, 2.213, u + 0.025], 0.04, 8)
      if (d === 1)
        g.loft(
          m.glass,
          [
            [-0.064, 0.04, 0.12, 0.022],
            [0.064, 0.04, 0.118, 0.021],
          ],
          [x, 1.774, z],
          shape,
        )
    }
    w.lamp([x - 0.432, 2.044, u], m.glow[0], 0.89, -0.64)
  }
  if (fine) {
    for (const d of sides) {
      g.pipe(zinc, [x + 0.063, 1.121, z + d * 0.055], [x + 0.043, 2.152, z + d * 0.052], 0.011, 6)
      g.pipe(pewter, [x + 0.098, 0.163, z + d * 0.154], [x + 0.098, 0.244, z + d * 0.154], 0.018, 6)
    }
    g.box(pitch, [x + 0.067, 1.575, z], [0.022, 0.737, 0.057])
  }
  if (dry) {
    for (let i = 0; i < 9; i++) g.box(m.trim, [x + 0.083, 1.491 + i * 0.031, z], [0.083, 0.009, 0.143])
  }
}

function seat(s: Site, x: number, z: number) {
  const { g, m, seat, fine, ice } = s
  for (const d of sides) {
    const u = z + d * 0.349
    g.beam(m.frame, [x + d * 0.197, 0.051, z], [x + d * 0.071, 0.306, z], 0.113, 0.113)
    g.beam(satin, [x - 0.27, 0.336, u], [x + 0.206, 0.376, u], 0.061, 0.063)
    g.beam(m.frame, [x + 0.196, 0.364, u], [x + 0.392, 0.974, u], 0.072, 0.068)
    if (fine) {
      formedTube(
        g,
        pewter,
        [
          [x - 0.219, 0.363, u],
          [x - 0.219, 0.662, u],
          [x + 0.149, 0.662, u],
          [x + 0.219, 0.399, u],
        ],
        0.024,
        0.078,
        8,
      )
      g.pipe(ice ? rubber : m.trim, [x - 0.113, 0.662, u], [x + 0.076, 0.662, u], 0.031, 9)
      for (const t of sides) {
        g.pipe(zinc, [x + 0.236, 0.464, u + t * 0.026], [x + 0.236, 0.464, u + t * 0.049], 0.03, 8)
        g.pipe(satin, [x + 0.363, 0.891, u + t * 0.022], [x + 0.363, 0.891, u + t * 0.049], 0.03, 8)
      }
    }
  }
  // Bent, individually replaceable ribs round the front edge at the knee.
  // The radius changes through the seat pan and into a 13-degree backrest.
  const n = ice ? 3 : fine ? 8 : 2
  for (let i = 0; i < n; i++) {
    const d = 0.641 / n,
      u = z + (i - (n - 1) * 0.5) * d
    const stock = ice ? seat : tint(seat, 8 * Math.sin(i * 17.32))
    g.loft(
      stock,
      [
        [-0.343, 0.028, d * 0.347, 0.014, 0.391],
        [-0.31, 0.034, d * 0.448, 0.013, 0.442],
        [-0.245, 0.039, d * 0.47, 0.013, 0.458],
        [0.069, 0.038, d * 0.47, 0.011, 0.423],
        [0.187, 0.042, d * 0.438, 0.016, 0.454],
        [0.245, 0.041, d * 0.421, 0.018, 0.526],
      ],
      [x, 0, u],
    )
    g.loft(
      stock,
      [
        [0.477, d * 0.434, 0.046, 0.012, 0, 0.218],
        [0.594, d * 0.463, 0.036, 0.017, 0, 0.205],
        [0.771, d * 0.468, 0.034, 0.019, 0, 0.267],
        [0.938, d * 0.456, 0.041, 0.016, 0, 0.317],
        [0.978, d * 0.39, 0.037, 0.013, 0, 0.328],
      ],
      [x, 0, u],
      up,
    )
    if (fine) {
      g.pipe(zinc, [x + 0.336, 0.881, u], [x + 0.373, 0.879, u], 0.012, 6)
      g.pipe(zinc, [x - 0.298, 0.362, u], [x - 0.298, 0.422, u], 0.009, 6)
    }
  }
  for (const [a, b] of [
    [0.203, 0.549],
    [0.337, 0.904],
    [-0.198, 0.371],
  ])
    g.pipe(m.frame, [x + a, b, z - 0.386], [x + a, b, z + 0.386], 0.045, fine ? 10 : 6)
  g.box(m.trim, [x + 0.337, 0.962, z], [0.082, 0.052, 0.774], fine ? 0.018 : 0)
  if (fine)
    for (const d of sides) {
      g.pipe(pewter, [x - 0.179, 0.352, z + d * 0.345], [x - 0.179, 0.351, z + d * 0.39], 0.041, 8)
      g.beam(cedar, [x + 0.209, 0.449, z + d * 0.371], [x + 0.373, 0.894, z + d * 0.371], 0.021, 0.039)
    }
}

function table(s: Site, x: number, z: number) {
  const { g, m, fine } = s
  g.loft(
    satin,
    [
      [0.338, 0.161, 0.088, 0.028],
      [0.578, 0.131, 0.062, 0.031],
      [0.635, 0.214, 0.251, 0.079],
    ],
    [x, 0, z],
    up,
  )
  g.loft(
    salt,
    [
      [0.609, 0.191, 0.221, 0.032],
      [0.638, 0.262, 0.314, 0.062],
      [0.676, 0.262, 0.314, 0.065],
      [0.69, 0.247, 0.296, 0.061],
    ],
    [x, 0, z],
    up,
  )
  g.box(pitch, [x - 0.31, 0.657, z], [0.03, 0.034, 0.329])
  g.box(m.signal, [x - 0.325, 0.654, z + 0.058], [0.009, 0.018, 0.082])
  // Traveller's insulated bottle, knurled stopper and retaining loop.
  const flask: V = [x + 0.147, 0.688, z + 0.043]
  g.turn(
    m.inlay,
    flask,
    [
      [0, 0],
      [0, 0.055],
      [0.009, 0.064],
      [0.037, 0.066],
      [0.202, 0.061],
      [0.24, 0.037],
      [0.258, 0.036],
      [0.258, 0],
    ],
    fine ? 20 : 8,
    up,
  )
  g.band(rubber, flask, 0.25, 0.287, 0.047, 0, 0.004, fine ? 16 : 8, up)
  if (fine) {
    g.band(pewter, flask, 0.171, 0.19, 0.066, 0.057, 0.003, 14, up)
    g.band(pitch, flask, 0.014, 0.061, 0.067, 0.059, 0, 16, up)
    g.band(brass, flask, 0.254, 0.261, 0.049, 0.041, 0, 12, up)
    const pt = (y: number, q: number) => add(flask, [0, y, q])
    formedTube(
      g,
      rubber,
      [pt(0.258, -0.033), pt(0.294, -0.084), pt(0.336, -0.048), pt(0.269, 0.029)],
      0.006,
      0.019,
      6,
    )
  }
  // Open route guide on a black rubber cover. The fold falls between
  // the bus lines and a rotated brass clip holds down the near leaf.
  g.loft(
    rubber,
    [
      [-0.229, 0.172, 0.011, 0.006],
      [-0.009, 0.174, 0.017, 0.009, 0.0, 0.006],
      [0.181, 0.169, 0.011, 0.006],
    ],
    [x - 0.122, 0.697, z],
    [
      [0, 0, 1],
      [1, 0, 0],
      [0, 1, 0],
    ],
  )
  for (const d of sides) {
    const u = z - 0.024 + d * 0.095
    g.box(chalk, [x - 0.119, 0.713, u], [0.311, 0.016, 0.184])
    if (!fine) continue
    g.box(m.inlay, [x - 0.247, 0.72, u], [0.041, 0.008, 0.151])
    for (let j = 0; j < 3; j++) {
      const px = x - 0.184 + j * 0.066
      const paint = j === 0 ? m.accent : j === 1 ? m.frame : m.panel
      g.box(paint, [px, 0.721, u], [0.007, 0.003, 0.124])
      for (let k = 0; k < 3; k++)
        g.pipe(m.trim, [px, 0.721, u + (k - 1) * 0.046], [px, 0.725, u + (k - 1) * 0.046], 0.01, 6)
    }
  }
  if (fine) g.beam(bronze, [x - 0.253, 0.723, z + 0.119], [x - 0.186, 0.723, z + 0.184], 0.011, 0.021)
}

export function bank(s: Site) {
  const { g, m, fine, slab } = s,
    x = 4.56
  g.box(ash, [3.663, 0.008, 1.548], [3.022, 0.016, 6.352])
  g.box(m.trim, [2.241, 0.016, 1.579], [0.081, 0.009, 6.098])
  g.box(m.frame, [5.087, 0.015, 1.581], [0.072, 0.011, 6.078])
  if (fine) {
    course(s, tint(slab, -18), [3.67, 0.016, 1.561], 2.71, 6.284, 4, 9)
    for (let i = 0; i < 8; i++)
      g.box(m.accent, [2.286, 0.021, -1.106 + i * 0.746], [0.017, 0.009, 0.209])
    g.box(satin, [2.627, 0.023, 4.381], [0.383, 0.012, 0.402])
    label(s, 'R3', [2.627, 0.029, 4.381], 0.149, ivory, [1, 0, 0], [0, 0, -1], 0.002)
    for (const d of sides)
      for (const u of sides)
        g.pipe(
          zinc,
          [2.627 + d * 0.163, 0.027, 4.381 + u * 0.17],
          [2.627 + d * 0.163, 0.034, 4.381 + u * 0.17],
          0.014,
          6,
        )
  }
  g.loft(
    m.tread,
    [
      [0.012, 1.704, 0.416, 0.212],
      [0.061, 1.683, 0.396, 0.182],
    ],
    [x, 0, mid],
    up,
  )
  g.box(m.frame, [x, 0.35, mid], [0.148, 0.157, 2.936])
  for (const t of sides) seat(s, x, mid + t * 0.902)
  table(s, x, mid)
  holdall(s, [4.496, fine ? 0.016 : 0.012, 4.399])
  mast(s)
  planter(s)
}
