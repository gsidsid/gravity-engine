import { pour } from './casting.ts'
import { formedTube, metal } from '../../../port/metalwork'
import { tile } from '../../../port/kit'
import { type V, add, sub, unit } from '../../../vessel/geometry'
import { ash, front, pewter, rubber, sides, type Site, up } from './commons.ts'
import { brass, course, ivory, label, screw, tint, zinc } from './fabric.ts'

const basalt = metal.grit(0x494a48)
const steel = metal.satin(0x484e50)
const sand = metal.grit(0x9b8163)
const antiSlip = metal.elastic(0x383e40)
const glass = metal.glass(0x426066)

// The handrail centreline follows the pitch of the walk. Every post lands
// on a casting and clamps the lower guard separately from the handrail.
function handrail(s: Site, a: V, b: V, height: number, rail: 'ridge' | 'ramp' | 'cheek') {
  const { g, m, fine, ice, dry } = s
  const run = sub(b, a),
    dir = unit(run),
    length = Math.hypot(...run)
  const nx = -dir[2],
    nz = dir[0]
  const p = (t: number, h: number, across = 0): V => [
    a[0] + run[0] * t + across * nx,
    a[1] + run[1] * t + h,
    a[2] + run[2] * t + across * nz,
  ]
  const count = Math.ceil(length / (rail === 'ramp' ? 1.32 : 1.49))
  const shield = rail === 'cheek' || ice
  const cable = ice ? m.trim : zinc
  for (let i = 0; i <= count; i++) {
    const t = i / count
    if (fine) {
      const pin = p(t, 0)
      g.loft(
        steel,
        [
          [-0.014, 0.077, 0.076, 0.025],
          [0.022, 0.078, 0.077, 0.024],
          [0.043, 0.062, 0.059, 0.018],
        ],
        pin,
        up,
      )
      g.loft(
        m.frame,
        [
          [0.036, 0.047, 0.045, 0.012],
          [0.119, 0.043, 0.042, 0.011],
          [height - 0.124, 0.025, 0.027, 0.007],
          [height - 0.031, 0.033, 0.031, 0.008],
        ],
        pin,
        up,
      )
      g.pipe(m.trim, p(t, height - 0.066), p(t, height - 0.015), 0.042, 10)
      g.box(m.trim, p(t, 0.124), [0.095, 0.017, 0.091])
      for (const d of sides) {
        const v = add(pin, [d * 0.052, 0.041, d * 0.048])
        g.pipe(pewter, add(v, [0, -0.019, 0]), add(v, [0, 0.001, 0]), 0.0115, 6)
      }
    } else g.box(m.frame, p(t, height * 0.477), [0.065, height * 0.976, 0.061])
    if (!i) continue
    const prev = (i - 1) / count
    if (shield) {
      const lo = 0.173,
        hi = height - 0.193
      const skin = ice ? glass : dry ? tint(m.panel, i * 4) : tint(m.frame, i * 6)
      g.beam(skin, p(prev, (lo + hi) * 0.5), p(t, (lo + hi) * 0.5), hi - lo, 0.024)
      for (const h of [lo, hi])
        g.beam(cable, p(prev + 0.009 / length, h), p(t - 0.009 / length, h), 0.029, 0.044)
      if (fine) {
        for (const d of sides)
          for (const h of [lo + 0.083, hi - 0.083]) {
            if (i > 1 && d < 0) continue
            const u = d > 0 ? t : prev
            g.box(m.trim, p(u, h), [0.094, 0.049, 0.092])
            g.pipe(m.frame, p(u, h, -0.053), p(u, h, 0.053), 0.015, 6)
          }
        if (ice)
          g.beam(
            m.glow,
            p(prev + 0.014 / length, lo - 0.009),
            p(t - 0.014 / length, lo - 0.009),
            0.021,
            0.051,
          )
        if (dry)
          for (let k = 0; k < 5; k++)
            g.beam(
              brass,
              p(prev + 0.012 / length, lo + 0.11 + k * 0.094),
              p(t - 0.012 / length, lo + 0.11 + k * 0.094),
              0.019,
              0.048,
            )
      }
    }
  }
  if (!shield) {
    const n = fine ? 6 : 3
    for (let j = 1; j <= n; j++) {
      const q = height * (j / (n + 1))
      if (fine) {
        const step = 0.129 / length
        g.pipe(cable, p(0.052 / length, q), p(1 - 0.052 / length, q), 0.006, 5)
        for (const d of sides) {
          const end = d > 0 ? 1 : 0
          g.pipe(steel, p(end, q), p(end - d * step, q), 0.019, 7, 0.011)
          g.pipe(pewter, p(end - d * step * 0.83, q), p(end - d * step * 1.12, q), 0.016, 6)
        }
      } else g.beam(cable, p(0, q), p(1, q), 0.028, 0.021)
    }
  }
  // Flush hemispherical returns at ramp mouths keep sleeves off the ends.
  if (fine) {
    if (rail === 'ramp') {
      const dt = 0.104 / length
      formedTube(
        g,
        m.trim,
        [
          p(0, height - 0.173),
          p(-dt, height - 0.173),
          p(-dt, height),
          p(1 + dt, height),
          p(1 + dt, height - 0.173),
          p(1, height - 0.173),
        ],
        0.033,
        0.065,
        10,
      )
    } else g.pipe(m.trim, p(-0.037 / length, height), p(1 + 0.037 / length, height), 0.037, 12)
    for (let i = 0; i <= count; i++) {
      const t = i / count
      g.pipe(steel, p(t - 0.039 / length, height), p(t + 0.039 / length, height), 0.043, 10)
      if (ice && i < count)
        g.pipe(
          antiSlip,
          p(t + 0.077 / length, height),
          p(t + 1 / count - 0.077 / length, height),
          0.041,
          10,
        )
    }
  } else g.beam(m.trim, p(-0.033 / length, height), p(1 + 0.033 / length, height), 0.077, 0.074)
}

// A dissimilar metal strip protects the lip of the stone. The upper pad
// includes tactile buttons and cross-grooved inserts where rain collects.
function nosing(s: Site, z: number, y: number) {
  const { g, m, fine } = s
  g.box(zinc, [3.512, y - 0.022, z - 0.032], [2.807, 0.048, 0.092])
  g.box(m.glow, [3.512, y - 0.033, z + 0.015], [2.543, 0.014, 0.009])
  g.box(sand, [3.512, y + 0.002, z - 0.074], [2.721, 0.009, 0.069])
  if (fine) {
    for (let j = -1; j <= 1; j++)
      g.box(rubber, [3.512, y + 0.006, z - 0.074 + j * 0.019], [2.662, 0.004, 0.007])
    for (const d of sides) {
      g.box(m.accent, [3.512 + 1.289 * d, y - 0.097, z], [0.121, 0.065, 0.009])
      screw(s, [3.512 + 1.347 * d, y - 0.023, z + 0.014], 0.012)
    }
  }
}

function stairs(s: Site) {
  const { g, m, fine, slab, ice } = s
  for (let i = 1; i <= 2; i++) {
    const z = -2.4 + (i - 0.5) * 0.386,
      h = (3 - i) * 0.18
    g.box(fine ? ash : slab, [3.512, h * 0.5, z], [2.89, h, 0.386])
    if (fine) {
      course(s, slab, [3.512, h, z - 0.051], 2.872, 0.276, 4, 1)
      for (let j = 0; j < 4; j++) {
        const x = 3.512 + (j - 1.5) * 0.72
        g.box(tint(slab, j * 4 - 11), [x, h - 0.112, z + 0.193], [0.71, 0.127, 0.012])
      }
    }
    nosing(s, z + 0.193, h)
  }
  nosing(s, -2.4, 0.54)
  for (const x of [2.188, 4.836]) {
    const lower: V = [x, 0.891, -1.477],
      upper: V = [x, 1.422, -2.484]
    g.pipe(m.frame, [x, 0.524, -2.484], upper, 0.038, fine ? 12 : 6)
    g.pipe(m.frame, [x, 0.013, -1.477], lower, 0.039, fine ? 12 : 6)
    if (fine) {
      g.band(zinc, [x, 0, -1.477], 0.014, 0.047, 0.073, 0, 0.008, 12, up)
      g.band(zinc, [x, 0.54, -2.484], -0.001, 0.036, 0.069, 0, 0.006, 12, up)
      formedTube(
        g,
        ice ? m.inlay : brass,
        [
          [x, 1.254, -2.484],
          [x, 1.254, -2.798],
          [x, 1.422, -2.798],
          upper,
          lower,
          [x, 0.891, -1.17],
          [x, 0.725, -1.17],
          [x, 0.725, -1.477],
        ],
        0.034,
        0.065,
        10,
      )
      g.pipe(zinc, [x, 0.522, -1.477], [x, 1.052, -2.484], 0.013, 8)
      g.pipe(zinc, [x, 0.301, -1.477], [x, 0.832, -2.484], 0.012, 8)
    } else g.beam(m.trim, upper, lower, 0.071)
  }
}

function slope(s: Site) {
  const { g, w, m, fine, ice } = s
  const grade = -0.53 / 7.25
  const level = (z: number) => 0.54 + (z + 2.4) * grade
  g.loft(
    m.tread,
    [
      [-2.4, 1.15, 0.27, 0, 0, 0.27],
      [4.85, 1.15, 0.005, 0, 0, 0.005],
    ],
    [-4, 0, 0],
    front,
  )
  if (fine) {
    const q = ice ? metal.grit(0x808886) : tint(m.tread, 27)
    course(s, q, [-4, level(1.198), 1.198], 1.949, 7.17, 3, 12, grade)
    for (let i = 0; i < 12; i++) {
      const z = 1.198 + (i - 5.5) * 0.598
      for (const d of sides) {
        const x = -4 + d * 0.89
        g.beam(
          zinc,
          [x, level(z - 0.265) + 0.005, z - 0.265],
          [x, level(z + 0.265) + 0.005, z + 0.265],
          0.004,
          0.052,
        )
      }
    }
    g.box(zinc, [-4, 0.012, 4.797], [1.937, 0.009, 0.071])
  }
  for (const x of [-5.066, -2.935]) {
    handrail(s, [x, 0.54, -2.384], [x, 0.023, 4.658], 0.914, 'ramp')
    g.beam(m.frame, [x, 0.56, -2.386], [x, 0.058, 4.776], 0.099, 0.132)
    g.box(m.signal, [x, 0.76, 4.683], [0.04, 0.134, 0.026])
    if (fine) {
      g.beam(m.trim, [x, 0.598, -2.386], [x, 0.116, 4.776], 0.018, 0.093)
      g.box(steel, [x, 0.147, 4.717], [0.151, 0.114, 0.152], 0.017)
      screw(s, [x, 0.145, 4.793], 0.023)
    }
  }
  // Narrow side trench over the service duct beside the ramp.
  g.box(steel, [-2.733, 0.015, 1.018], [0.229, 0.03, 6.798])
  if (fine) {
    for (let j = 0; j < 13; j++) {
      const z = 1.017 + (j - 6) * 0.511
      w.roof(tile.grating, -2.733, 0.0307, z, 0.19, 0.48, 0x948e82)
      g.box(zinc, [-2.733, 0.032, z + 0.25], [0.224, 0.016, 0.026])
    }
  }
}

function landing(s: Site) {
  const { g, m, slab, fine, dry } = s
  g.box(fine ? ash : slab, [0, 0.27, -3.8], [10.4, 0.54, 2.8])
  if (fine) {
    course(s, slab, [0, 0.54, -3.956], 10.349, 2.411, 12, 4)
    g.box(m.trim, [0, 0.537, -2.769], [10.27, 0.02, 0.047])
    for (let i = -5; i <= 5; i++) {
      const x = i * 0.911
      pour(
        s,
        [x, 0.21, -5.217],
        0.901,
        0.318,
        0.041,
        i + 13,
        [
          [-1, 0, 0],
          [0, 1, 0],
          [0, 0, -1],
        ],
        tint(slab, 9 * Math.sin(i * 1.972)),
      )
      g.box(basalt, [x, 0.392, -5.193], [0.869, 0.054, 0.026])
    }
    g.box(zinc, [0, 0.482, -5.199], [10.218, 0.113, 0.034])
  } else g.box(m.frame, [0.03, 0.329, -5.192], [9.86, 0.291, 0.036])
  g.box(m.signal, [0.03, 0.424, -5.209], [8.72, 0.038, 0.012])
  for (const side of sides)
    handrail(s, [5.079 * side, 0.54, -4.931], [5.079 * side, 0.54, -2.596], 1.114, 'cheek')
  handrail(s, [-4.899, 0.54, -5.036], [4.899, 0.54, -5.036], 1.121, 'ridge')
  handrail(s, [-2.705, 0.54, -2.505], [1.916, 0.54, -2.505], 1.091, 'ridge')
  g.box(ash, [-4, 0.538, -2.64], [1.91, 0.013, 0.233])
  g.box(m.accent, [3.512, 0.54, -2.644], [2.448, 0.012, 0.069])
  if (fine) {
    for (let i = -8; i <= 8; i++) g.box(m.trim, [-4 + i * 0.104, 0.545, -2.64], [0.042, 0.012, 0.211])
    for (let i = -11; i <= 11; i++)
      for (const d of sides) {
        const x = 3.512 + i * 0.099,
          z = -2.644 + 0.071 * d
        g.pipe(dry ? brass : zinc, [x, 0.539, z], [x, 0.548, z], 0.023, 6, 0.019)
      }
    // Wayfinding can be read by someone coming from the stairs or seats.
    const x = -4.933,
      z = 4.658
    g.box(m.frame, [x, 0.681, z], [0.359, 0.49, 0.069], 0.016)
    g.box(m.panel, [x, 0.689, z + 0.034], [0.331, 0.436, 0.021])
    label(s, 'R3', [x, 0.762, z + 0.0445], 0.123, ivory)
    g.box(m.glow, [x, 0.653, z + 0.044], [0.163, 0.014, 0.012])
    for (const d of sides)
      g.beam(steel, [x + 0.061 * d, 0.536, z + 0.045], [x + 0.005 * d, 0.592, z + 0.045], 0.013, 0.01)
    g.box(m.trim, [x, 0.47, z + 0.031], [0.292, 0.018, 0.031])
  }
}

export function promenade(s: Site) {
  landing(s)
  stairs(s)
  slope(s)
}
