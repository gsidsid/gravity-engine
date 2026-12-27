import { gantry, storm } from './cantilever.ts'
import { formedTube, metal } from '../../../port/metalwork'
import { cross, mul, sub, unit, type V } from '../../../vessel/geometry'
import { chalk, front, pewter, pitch, rubber, salt, sides, up, type Site } from './commons.ts'
import { ivory, label, screw, zinc } from './fabric.ts'

const steel = metal.satin(0x484e50)
const linen = metal.cord(0x847f6d)
const web = metal.cord(0x5b564a)
const bearing = 3.243

function leg(s: Site, d: number, t: number, eave: number) {
  const { g, m, slab, fine, ice } = s
  const x = d * bearing,
    z = -2 + t * 1.34,
    tip = -2 + t * 0.271
  const mat = t > 0 ? m.panel : m.frame
  g.loft(
    slab,
    [
      [0.023, 0.318, 0.233, 0.111],
      [0.099, 0.32, 0.241, 0.119],
      [0.243, 0.239, 0.179, 0.063],
    ],
    [x, 0, z],
    up,
  )
  g.loft(
    steel,
    [
      [0.219, 0.232, 0.173, 0.047],
      [0.267, 0.243, 0.189, 0.047],
      [0.318, 0.198, 0.163, 0.032],
    ],
    [x, 0, z],
    up,
  )
  const stem = (a: number, b = 0, r = 0): V => [x + b, 0.31 + (eave - 0.31) * a, z + (tip - z) * a + r]
  g.loft(
    mat,
    [
      [0.257, 0.173, 0.116, 0.032],
      [0.577, 0.129, 0.093, 0.028, -t * 0.071],
      [eave - 0.516, 0.105, 0.081, 0.024, -t * 0.913],
      [eave, 0.134, 0.137, 0.037, tip - z],
    ],
    [x, 0, z],
    up,
  )
  g.box(m.trim, [x, 0.361, z], [0.277, 0.072, 0.34])
  g.box(m.panel, [x, eave - 0.131, tip], [0.384, 0.29, 0.358], fine ? 0.052 : 0)
  if (!fine) return
  // The load passes into a bolted clevis on the support plinth. Keep the
  // sliding conduit on one face and the replaceable rub strip on the other.
  for (const q of sides) {
    g.box(steel, [x + q * 0.123, 0.422, z - t * 0.029], [0.061, 0.305, 0.238], 0.026)
    g.pipe(zinc, [x + q * 0.14, 0.475, z - t * 0.021], [x + q * 0.164, 0.475, z - t * 0.021], 0.079, 12)
    g.pipe(
      pewter,
      [x + q * 0.16, 0.475, z - t * 0.021],
      [x + q * 0.184, 0.475, z - t * 0.021],
      0.047,
      6,
    )
    for (const v of sides)
      g.pipe(zinc, [x + 0.155 * q, 0.298, z + 0.18 * v], [x + 0.155 * q, 0.349, z + 0.18 * v], 0.02, 6)
    g.beam(q === d ? zinc : pitch, stem(0.058, q * 0.103), stem(0.872, q * 0.086), 0.094, 0.027)
    g.pipe(steel, stem(0.128, q * 0.081, 0.058), stem(0.798, q * 0.081, 0.058), 0.016, 8)
  }
  g.beam(steel, stem(0.162, 0, t * 0.109), stem(0.898, 0, t * 0.106), 0.047, 0.123)
  g.beam(m.accent, stem(0.173, 0, t * 0.131), stem(0.252, 0, t * 0.131), 0.032, 0.092)
  if (t > 0) {
    g.box(pitch, [x, 0.768, z + 0.016], [0.186, 0.37, 0.081], 0.024)
    g.box(zinc, [x, 0.759, z + 0.058], [0.137, 0.298, 0.016])
    label(s, d < 0 ? 'A1' : 'B2', [x, 0.822, z + 0.066], 0.063, m.frame)
    for (let k = 0; k < 4; k++) g.box(m.frame, [x, 0.657 + 0.024 * k, z + 0.066], [0.113, 0.009, 0.011])
    for (const a of sides) screw(s, [x + a * 0.044, 0.861, z + 0.066], 0.009)
  }
  // Supply line and insulated couplers. The free span never crosses a leg.
  formedTube(
    g,
    ice ? m.inlay : rubber,
    [
      stem(0.027, -d * 0.117, -0.107),
      stem(0.116, -d * 0.177, -0.103),
      stem(0.84, -d * 0.144, -0.097),
      stem(0.955, -d * 0.097, -0.065),
    ],
    0.027,
    0.076,
    9,
  )
  for (let i = 0; i < 4; i++) {
    const a = i * 0.19 + 0.195
    g.box(zinc, stem(a, -d * 0.122, -0.071), [0.165, 0.043, 0.151], 0.006)
  }
  g.pipe(m.trim, [x - 0.236, eave - 0.137, tip], [x + 0.236, eave - 0.137, tip], 0.082, 14)
  g.pipe(pitch, [x - 0.249, eave - 0.137, tip], [x + 0.249, eave - 0.137, tip], 0.044, 6)
}

function rail(s: Site, d: number, eave: number) {
  const { g, m, fine, ice, w } = s,
    x = d * bearing
  for (const t of sides) leg(s, d, t, eave)
  g.loft(
    m.frame,
    [
      [-4.226, 0.108, 0.081, 0.029, 0, eave],
      [-4.077, 0.15, 0.139, 0.031, 0, eave],
      [-0.147, 0.15, 0.139, 0.031, 0, eave],
      [0.073, 0.113, 0.079, 0.027, 0, eave + 0.008],
    ],
    [x, 0, 0],
    front,
  )
  g.box(zinc, [x, eave - 0.138, -2.096], [0.241, 0.056, 4.012])
  if (fine) {
    for (const t of sides) {
      g.box(m.trim, [x + t * 0.148, eave, -2.102], [0.023, 0.089, 3.853])
      for (let j = 0; j < 8; j++) {
        const z = -3.916 + j * 0.514
        g.box(pitch, [x + t * 0.151, eave + 0.012, z], [0.031, 0.041, 0.254])
      }
      g.box(steel, [x, eave + 0.135, -2.098 + t * 1.888], [0.362, 0.136, 0.171], 0.033)
    }
    // Hooded cartridges. Each reflector is visible from the narrow end
    // of the court without presenting an unshielded panel to the server.
    for (let j = 0; j < 6; j++) {
      const z = -3.833 + j * 0.69
      g.box(satinLight, [x, eave - 0.177, z], [0.224, 0.086, 0.553], 0.017)
      g.box(pitch, [x, eave - 0.219, z], [0.192, 0.032, 0.521])
      g.box(m.glow, [x, eave - 0.237, z], [0.164, 0.021, 0.492])
      for (let k = -2; k <= 2; k++)
        g.box(m.frame, [x, eave - 0.239, z + k * 0.084], [0.191, 0.042, 0.012])
    }
    for (const t of sides) {
      const z = -2.106 + t * 1.92
      g.beam(m.frame, [x, eave - 0.697, -2 + t * 0.431], [x, eave - 0.079, z], 0.072, 0.096)
      g.pipe(
        zinc,
        [x - d * 0.054, eave - 0.677, -2 + t * 0.431],
        [x - d * 0.054, eave - 0.064, z],
        0.017,
        7,
      )
    }
    g.box(m.panel, [x, eave, 0.076], [0.227, 0.166, 0.047], 0.017)
    label(s, 'C12', [x, eave, 0.0995], 0.061, ivory)
  } else g.box(m.glow, [x, eave - 0.164, -2.183], [0.153, 0.034, 3.621])
  w.lamp([x, eave - 0.285, -2.097], m.glow[0], 2.28, -1.07)
  if (ice) {
    for (const t of sides) {
      const z = -2 + t * 0.692
      g.box(m.glass, [x, 1.342, z], [0.049, 1.966, 1.37])
      g.box(m.frame, [x, 0.353, z], [0.097, 0.119, 1.38])
      g.box(m.glow, [x, 2.329, z], [0.061, 0.061, 1.358])
      if (fine) for (const h of [0.738, 0.825, 1.951]) g.box(m.trim, [x, h, z], [0.067, 0.014, 1.366])
    }
    g.box(satinLight, [x, 1.331, -2], [0.078, 2.044, 0.084])
    for (const t of sides) g.box(steel, [x, 1.342, -2 + t * 1.368], [0.087, 2.023, 0.061])
  }
}
const satinLight = metal.satin(0x6d6c62)

// Alpine rainfly. A low spine collects the runoff. Bias-cut panels
// pull against both side runners. The front cable bows into the court.
function fly(s: Site) {
  const { g, m, fine } = s
  const nx = fine ? 40 : 12,
    nz = fine ? 18 : 6
  const point = (u: number, v: number, h: number): V => {
    const sag = 1 - u * u
    const ripple = fine ? 0.008 * Math.sin(37.7 * v) * Math.sin(3 * u + 0.33) * sag : 0
    return [
      u * 3.332,
      4.329 - (0.754 - 0.247 * v) * sag + 0.026 * Math.sin(Math.PI * v) + ripple + h,
      -4.166 + 4.171 * v + sag * (0.101 - 0.818 * v),
    ]
  }
  for (const t of sides) {
    const start = g.pos.length / 3
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const u = (2 * i) / nx - 1,
          v = j / nz
        const dx = sub(point(u + 0.001, v, 0), point(u - 0.001, v, 0))
        const dz = sub(point(u, v + 0.001, 0), point(u, v - 0.001, 0))
        const n = mul(unit(cross(dz, dx)), t)
        g.vertex(point(u, v, t * 0.016), n, t > 0 ? linen : chalk)
        if (i && j) {
          const k = start + i + j * (nx + 1),
            a = k - nx - 2
          if (t > 0) g.idx.push(a, a + 1, k, a, k, k - 1)
          else g.idx.push(a, k, a + 1, a, k - 1, k)
        }
      }
  }
  // Close the section at all four selvages, with tight tension cables
  // traversing the front and rear hems.
  for (const end of [0, 1]) {
    for (let i = 0; i < nx; i++) {
      const a = (2 * i) / nx - 1,
        b = (2 * (i + 1)) / nx - 1
      g.face(
        [point(a, end, -0.016), point(b, end, -0.016), point(b, end, 0.016), point(a, end, 0.016)],
        web,
        [0, 0, end ? 1 : -1],
      )
      if (fine) {
        g.pipe(zinc, point(a, end, 0.008), point(b, end, 0.008), 0.026, 7)
        if (i % 4 === 1) g.box(m.inlay, point(a, end, 0.011), [0.052, 0.088, 0.077], 0.011)
      }
    }
    for (let j = 0; j < nz; j++) {
      const x = end * 2 - 1
      g.face(
        [
          point(x, j / nz, -0.016),
          point(x, j / nz, 0.016),
          point(x, (j + 1) / nz, 0.016),
          point(x, (j + 1) / nz, -0.016),
        ],
        web,
        [x, 0, 0],
      )
    }
  }
  if (fine) {
    // Bonded lap seams run along the fall line. The narrow ridges meet
    // the skin at both edges and avoid ornamental ribs across the fabric.
    for (let i = 0; i < 7; i++) {
      const u = (i - 3) * 0.273
      for (let j = 0; j < nz; j++) {
        const a = j / nz,
          b = (j + 1) / nz
        for (const t of sides) {
          g.face(
            [
              point(u, a, 0.032),
              point(u, b, 0.032),
              point(u + t * 0.009, b, 0.011),
              point(u + t * 0.009, a, 0.011),
            ],
            i === 3 ? zinc : web,
            [0, 1, 0],
          )
        }
      }
    }
  }
  g.beam(m.inlay, [0, 3.54, -4.063], [0, 3.782, -0.731], 0.135, 0.191)
  g.pipe(steel, [0, 2.689, -4.097], [0, 3.614, -4.059], 0.067, fine ? 14 : 7)
  if (fine)
    for (let j = 0; j < 3; j++)
      g.band(zinc, [0, 2.837 + j * 0.282, -4.083], 0, 0.063, 0.084, 0.056, 0.005, 12, up)
}

function winter(s: Site) {
  const { g, m, fine } = s
  for (const d of sides) {
    const u = 3.496 * d,
      h = 3.659
    g.beam(m.frame, [u, h, -2.092], [d * 0.07, 4.663, -2.092], 0.12, 4.141)
    const n = fine ? 9 : 2
    for (let i = 0; i < n; i++) {
      const z = -2.097 + ((i - (n - 1) * 0.5) * 4.171) / n
      const c = i % 4 === 0 ? salt : m.panel
      g.beam(c, [u, h + 0.083, z], [d * 0.066, 4.73, z], 0.074, 4.171 / n - 0.012)
      if (fine) {
        g.beam(zinc, [u, h + 0.116, z + 0.222], [d * 0.08, 4.772, z + 0.222], 0.053, 0.028)
        if (i % 2 === 0) g.beam(pitch, [u * 0.967, h, z], [d * 0.09, 4.575, z], 0.144, 0.066)
      }
    }
    // Snow rail over an insulated drain. Keep the gutter ends accessible.
    g.box(m.inlay, [d * 3.49, 3.651, -2.087], [0.21, 0.227, 4.238])
    g.box(zinc, [d * 3.565, 3.776, -2.091], [0.052, 0.086, 4.25])
    g.box(m.glow, [d * 3.556, 3.633, -2.097], [0.089, 0.027, 4.202])
    if (fine) {
      g.pipe(steel, [d * 3.107, 3.932, -4.144], [d * 3.107, 3.932, -0.043], 0.039, 10)
      for (let j = 0; j < 5; j++)
        g.box(zinc, [d * 3.108, 3.881, -3.914 + j * 0.891], [0.067, 0.141, 0.061])
      for (const z of [-4.132, -0.052]) {
        g.beam(m.trim, [d * 0.066, 4.648, z], [d * 3.419, 3.634, z], 0.102, 0.123)
        g.beam(pitch, [d * 3.108, 3.694, z], [d * 1.817, 3.711, z], 0.128, 0.077)
        g.beam(steel, [d * 1.879, 3.692, z], [d * 1.513, 4.131, z], 0.098, 0.06)
        g.pipe(pewter, [d * 1.869, 3.727, z - 0.07], [d * 1.869, 3.727, z + 0.077], 0.069, 10)
      }
    }
  }
  g.box(m.trim, [0, 4.708, -2.111], [0.231, 0.208, 4.226], fine ? 0.034 : 0)
}

export function sail(s: Site) {
  if (s.dry) {
    gantry(s)
    return
  }
  const eave = s.ice ? 3.64 : 4.236
  for (const side of sides) rail(s, side, eave)
  if (s.ice) {
    winter(s)
    storm(s)
  } else fly(s)
}
