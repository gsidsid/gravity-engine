import { stain } from './stain.ts'
import { formedTube, metal } from '../../../port/metalwork'
import { add, along, mul, sub, tau, unit, Y, type V } from '../../../vessel/geometry'
import { ash, pitch, pewter, rubber, sides, up, type Site } from './commons.ts'
import { brass, ivory, label, tint, zinc } from './fabric.ts'
import { bay, blue, clay, gild, iron, ray, vellum } from './orbit.ts'

const scale = metal.grit(0x92866c)
const wet = metal.glass(0x426066)
const brassOxide = metal.turned(0x997049)
const centers: V[] = [
  [-0.808, 0.937, -1.242],
  [0.568, 0.642, 0.526],
  [-0.591, 0.472, 2.922],
]
const radii = [1.072, 1.071, 1.359]

// A set of stepped, sealed recovery cisterns for a dry city. Water drips
// down the conical sight glass into a narrow ring. The copper cover retraces
// the annulus, cutting exposure without hiding the returning liquid.
function basin(s: Site, j: number) {
  const { g, m, fine } = s
  const c = centers[j],
    r = radii[j],
    h = c[1]
  const n = fine ? 48 : 14
  const q = (a: number, u: number, y: number) => add(c, ray(a, u, y))
  g.turn(
    ash,
    c,
    [
      [0.016 - h, 0],
      [0.016 - h, r - 0.106],
      [0.091 - h, r - 0.031],
      [-0.218, r - 0.047],
      [-0.146, r],
      [-0.119, r],
      [-0.119, 0],
    ],
    n,
    up,
  )
  g.turn(
    j === 1 ? vellum : m.panel,
    c,
    [
      [-0.204, r - 0.086],
      [-0.156, r + 0.027],
      [-0.07, r + 0.041],
      [0.036, r + 0.028],
      [0.077, r - 0.012],
      [0.077, r - 0.161],
      [0.012, r - 0.176],
      [-0.143, r - 0.186],
    ],
    n,
    up,
  )
  g.band(rubber, c, -0.093, -0.021, r + 0.053, r + 0.019, 0, n, up)
  g.band(m.trim, c, 0.044, 0.094, r - 0.007, r - 0.174, 0.012, n, up)
  g.band(pitch, c, -0.148, -0.047, r - 0.146, 0, 0.013, n, up)
  const surface = metal.glass(0x536868)
  const lower = r * 0.312
  const rings: Array<[number, number]> = [
    [-0.062, r - 0.075],
    [-0.005, r - 0.104],
    [0.008, r - 0.219],
    [0.002, r - 0.267],
    [0.018, r * 0.594],
    [0.096, lower],
    [0.128, lower - 0.024],
  ]
  g.turn(surface, c, rings, n, up)
  // A dark rolled lip and a bright crest cut across the glazed cone.
  g.band(iron, c, 0.079, 0.147, lower + 0.01, lower - 0.043, 0.009, n, up)
  g.band(m.signal, c, 0.11, 0.126, lower + 0.023, lower - 0.014, 0, n, up)
  g.band(iron, c, -0.054, 0.123, lower - 0.019, 0, 0.024, n, up)
  const count = fine ? 12 : 6
  for (let i = 0; i < count; i++) {
    const a = (tau * i) / count,
      { axes, p } = bay(a)
    const place = (u: number, y: number, v: number) => add(c, p(u, y, v))
    g.beam(j === 2 ? clay : brassOxide, q(a, r * 0.488, 0.061), q(a, r - 0.063, 0.133), 0.054, 0.082)
    g.box(m.trim, place(0, 0.091, r - 0.097), [0.134, 0.142, 0.141], fine ? 0.023 : 0, axes)
    if (!fine) continue
    for (const t of sides) {
      g.pipe(pewter, place(t * 0.043, 0.147, r - 0.083), place(t * 0.043, 0.172, r - 0.083), 0.014, 6)
    }
    g.box(iron, place(0, -0.058, r + 0.047), [0.089, 0.129, 0.039], 0.007, axes)
    g.pipe(zinc, place(0, -0.074, r + 0.058), place(0, -0.074, r + 0.085), 0.021, 7)
    const b = a + tau / count
    g.turn(
      tint(scale, -6 * Math.sin(j * 33 + i * 43)),
      c,
      [
        [0.075, r - 0.178],
        [0.096, r - 0.012],
        [0.131, r - 0.022],
        [0.139, r - 0.15],
      ],
      4,
      up,
      a + 0.009,
      b - 0.009,
    )
    const angle = (a + b) * 0.5
    g.beam(brass, q(angle, r - 0.172, 0.109), q(angle, r - 0.017, 0.127), 0.043, 0.061)
    for (let k = 0; k < 2; k++) {
      const d = a + 0.117 + k * 0.128,
        rg = (0.53 + k * 0.087) * r
      g.turn(
        k ? wet : surface,
        c,
        [
          [-0.013, rg + 0.062],
          [0.042, rg + 0.017],
          [0.041, rg - 0.012],
        ],
        3,
        up,
        d,
        d + 0.093,
      )
    }
    if (i % 3 === 1) {
      g.box(iron, place(0, 0.034 - h * 0.5, r - 0.033), [0.279, h - 0.319, 0.066], 0.016, axes)
      g.box(brass, place(0, 0.039 - h * 0.5, r + 0.006), [0.074, h - 0.36, 0.012], 0, axes)
    }
  }
  if (j > 0) {
    const h = j === 1 ? 1.154 : 0.558
    g.turn(
      j === 1 ? m.panel : blue,
      c,
      [
        [0.109, 0],
        [0.109, 0.277],
        [0.209, 0.312],
        [h - 0.146, 0.145],
        [h, 0.289],
        [h, 0],
      ],
      n / 2,
      up,
    )
    g.band(gild, c, h - 0.018, h + 0.082, 0.354, 0, 0.016, n / 2, up)
    g.band(m.glass, c, h + 0.058, h + 0.099, 0.265, 0, 0, n / 2, up)
    g.band(m.signal, c, h + 0.076, h + 0.12, 0.085, 0, 0, n / 2, up)
    for (let i = 0; i < (fine ? 16 : 6); i++) {
      const a = (tau * i) / (fine ? 16 : 6)
      g.pipe(i % 4 ? zinc : m.trim, q(a, 0.273, 0.123), q(a, 0.215, h + 0.006), 0.013, fine ? 8 : 5)
    }
    if (fine)
      for (let k = 0; k < 3; k++)
        g.band(
          j === 1 ? brass : m.panel,
          c,
          0.157 + 0.037 * k,
          0.177 + 0.037 * k,
          0.324 - 0.009 * k,
          0.145,
          0,
          20,
          up,
        )
  }
}

// The collector's high radiative surface fans out above the hot core and
// narrows into three independent drain lines on the shaded underside.
function condenser(s: Site) {
  const { g, m, fine } = s
  const c = centers[0],
    n = fine ? 36 : 12
  g.turn(
    blue,
    c,
    [
      [0.087, 0],
      [0.087, 0.36],
      [0.318, 0.318],
      [0.537, 0.191],
      [2.613, 0.118],
      [2.722, 0.245],
      [2.78, 0],
    ],
    n,
    up,
  )
  for (const u of [0.346, 0.722, 1.473, 2.281, 2.61])
    g.band(brass, c, u - 0.034, u + 0.026, u === 0.346 ? 0.321 : 0.26, 0, 0.009, n / 2, up)
  for (let j = 0; j < 3; j++) {
    const a = (tau * j) / 3 + 0.27
    formedTube(
      g,
      pewter,
      [
        add(c, ray(a, 0.716, 0.081)),
        add(c, ray(a, 0.328, 0.573)),
        add(c, ray(a, 0.331, 1.526)),
        add(c, ray(a, 0.634, 2.339)),
        add(c, ray(a, 0.631, 2.514)),
      ],
      0.041,
      0.145,
      fine ? 10 : 6,
    )
    if (fine)
      for (let k = 0; k < 6; k++) {
        const u = 0.637 + 0.161 * k
        const v = add(c, ray(a, 0.331, u))
        g.band(iron, v, -0.029, 0.028, 0.063, 0.036, 0.004, 8, up)
        g.pipe(zinc, v, add(c, ray(a, 0.105, u)), 0.019, 7)
      }
  }
  const count = fine ? 15 : 10
  for (let i = 0; i < count; i++) {
    const a = (tau * i) / count
    const petal = (t: number, r: number, h: number) =>
      add(c, ray(a + 0.336 * (h - 1.68) + t * (tau / count) * 0.453, r, h))
    const rows = [
      [0.219, 1.345],
      [0.44, 1.923],
      [0.912, 2.449],
      [1.295, 2.727],
      [1.34, 2.841],
    ]
    const paint = i % 4 ? tint(m.panel, 13 * Math.sin(i * 6.23)) : iron
    for (let k = 1; k < rows.length; k++) {
      const [r, u] = rows[k - 1],
        [v, w] = rows[k]
      for (const t of sides) {
        const pt = (d: number, b: number, l: number) => petal(d, b + t * 0.027, l)
        const normal = ray(a, t, -t)
        const mat = t > 0 ? paint : scale
        g.face([pt(-1, r, u), pt(1, r, u), pt(1, v, w)], mat, normal)
        g.face([pt(-1, r, u), pt(1, v, w), pt(-1, v, w)], mat, normal)
        g.face(
          [
            petal(t, r - 0.027, u),
            petal(t, r + 0.027, u),
            petal(t, v + 0.027, w),
            petal(t, v - 0.027, w),
          ],
          brass,
          ray(a + t * 1.57, 1, 0),
        )
      }
      if (fine) {
        g.beam(m.trim, petal(0.672, r + 0.016, u), petal(0.672, v + 0.016, w), 0.027, 0.046)
        if (k === 2)
          g.beam(iron, petal(-0.788, r + 0.019, u), petal(-0.683, v + 0.021, w), 0.029, 0.081)
      }
    }
    const p = petal(-1, 1.339, 2.834),
      q = petal(1, 1.339, 2.834)
    g.beam(iron, p, q, 0.072, 0.066)
    if (fine) {
      g.pipe(gild, petal(0, 0.878, 2.409), petal(0, 0.928, 2.416), 0.038, 8)
      g.pipe(zinc, petal(0.616, 1.296, 2.622), petal(0.616, 1.296, 2.766), 0.019, 8)
    }
  }
  // Reversed cone shades the actual droplet collector. A flared throat
  // opens to the sky even though the lower stem stays in permanent shade.
  g.turn(
    iron,
    c,
    [
      [1.498, 0.164],
      [2.464, 0.608],
      [2.521, 0.832],
      [2.596, 0.819],
      [2.565, 0.545],
      [2.449, 0.443],
      [2.368, 0.129],
    ],
    n,
    up,
  )
  g.turn(
    gild,
    c,
    [
      [2.538, 0.197],
      [2.851, 0.254],
      [3.136, 0.388],
      [3.231, 0.275],
      [3.243, 0],
    ],
    n,
    up,
  )
  g.band(m.signal, c, 3.116, 3.155, 0.386, 0.292, 0, n, up)
}

function conduit(s: Site, a: V, b: V) {
  const { g, m, fine } = s
  const dir = unit(sub(b, a)),
    basis = along(a, b)
  const p = (t: number) => add(a, mul(dir, t))
  const start = 0.818,
    end = Math.hypot(...sub(b, a)) - 1.001
  g.pipe(iron, p(start), p(end), 0.146, fine ? 20 : 8)
  for (const d of sides) {
    const v = mul(basis[2], 0.243 * d)
    g.pipe(gild, add(p(start), v), add(p(end), v), 0.044, fine ? 9 : 6)
    if (fine)
      g.pipe(
        m.trim,
        add(p(start), add(v, mul(Y, -0.103))),
        add(p(end), add(v, mul(Y, -0.103))),
        0.026,
        8,
      )
  }
  const mid = p((start + end) * 0.5)
  g.band(m.panel, mid, -0.104, 0.104, 0.21, 0.103, 0.019, 12, basis)
  g.box(iron, mid, [0.104, 0.113, 0.577], fine ? 0.016 : 0, basis)
  if (fine)
    for (const t of sides)
      g.band(zinc, mid, 0.086 * t - 0.022, 0.086 * t + 0.022, 0.219, 0.171, 0, 16, basis)
}

export function recovery(s: Site) {
  const { g, m, fine } = s
  g.loft(
    ash,
    [
      [0, 3.377, 2.313, 0.276],
      [0.032, 3.342, 2.291, 0.269],
    ],
    [-0.25, 0, 1.033],
    up,
  )
  if (fine)
    for (let j = 0; j < 24; j++) {
      const x = -0.25 + ((j % 6) - 2.5) * 0.686,
        z = 1.036 + (Math.floor(j / 6) - 1.5) * 1.524
      g.box(tint(m.tread, 4 * Math.sin(j * 1213)), [x, 0.031, z], [0.673, 0.019, 1.516])
    }
  for (let i = 0; i < 3; i++) basin(s, i)
  condenser(s)
  for (let j = 0; j < 2; j++)
    conduit(s, add(centers[j], [0, -0.146, 0]), add(centers[j + 1], [0, -0.161, 0]))
  // Header supply is exposed for flushing. Feed nozzles enter each bowl
  // through a keyed socket just below the removable overflow band.
  const x = -2.359
  g.pipe(iron, [x, 0.179, -1.754], [x, 0.179, 3.293], 0.101, fine ? 14 : 7)
  for (let j = 0; j < 8; j++) {
    const z = -1.578 + j * 0.667
    g.box(m.panel, [x, 0.1, z], [0.247, 0.159, 0.164], fine ? 0.023 : 0)
    g.pipe(gild, [x, 0.179, z - 0.042], [x, 0.179, z + 0.043], 0.13, fine ? 12 : 6)
  }
  for (const t of sides) {
    const z = t < 0 ? -1.768 : 3.331
    g.pipe(gild, [x, 0.177, z], [-1.055, 0.365, z], 0.094, fine ? 10 : 6)
    g.box(iron, [x, 0.181, z], [0.273, 0.268, 0.201], fine ? 0.043 : 0)
  }
  g.loft(
    pitch,
    [
      [0.014, 0.283, 0.659, 0.073],
      [0.434, 0.233, 0.599, 0.064],
      [0.723, 0.194, 0.581, 0.057],
    ],
    [1.179, 0, 3.861],
    up,
  )
  g.box(m.panel, [1.179, 0.453, 4.056], [1.039, 0.417, 0.103], fine ? 0.026 : 0)
  label(s, 'RIFT', [1.179, 0.491, 4.1075], 0.164, ivory)
  g.box(m.signal, [1.177, 0.322, 4.106], [0.755, 0.038, 0.019])
  g.box(m.trim, [1.178, 0.72, 3.873], [1.281, 0.078, 0.531], fine ? 0.019 : 0)
  if (fine) {
    stain(s, [0.978, 0.299, 4.1075], [0.168, -0.019, 0], [0, 0, 1], 0.034, 74, 'chips')
    for (const t of sides)
      stain(s, [1.179 + t * 0.384, 0.599, 4.1075], [0, -0.242, 0], [0, 0, 1], 0.123, 43 + t, 'rust')
  }
  if (fine)
    for (let j = 0; j < 14; j++)
      g.box(rubber, [1.177 + (j - 6.5) * 0.077, 0.761, 3.879], [0.048, 0.016, 0.342])
}
