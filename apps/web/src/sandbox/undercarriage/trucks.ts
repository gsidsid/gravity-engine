import { type Shell, type V, type Axes, X, Y, Z, add, mul } from '../vessel/geometry'
import { flightPaint as p } from '../vessel/finish'
import { trace } from '../vessel/skin'
import type { Joint } from './articulation'
import { armLength, pin, shutter, wheels, wheelLayout, type WheelProfile } from './layout'

const axle: Axes = [Z, X, Y]
const lug = armLength * pin.lug
const sides = [-1, 1]

function journal(g: Shell, x: number, r: number, span: number, trim: boolean) {
  const at: V = [x, 0, 0]
  if (!trim) {
    g.band(p.tungsten, at, -span, span, r, 0, 0.013, 14, axle)
    return
  }
  for (const s of sides) {
    const plate = add(at, mul(Z, s * span))
    const out: Axes = [mul(Z, s), mul(X, s), Y]
    g.turn(
      p.nickel,
      plate,
      [
        [-0.021, r * 0.84],
        [0.013, r * 0.84],
        [0.013, r * 0.445],
      ],
      10,
      out,
    )
    g.turn(
      p.carbon,
      plate,
      [
        [0.009, r * 0.524],
        [0.019, r * 0.524],
        [0.019, r * 0.36],
      ],
      10,
      out,
    )
    g.turn(
      p.bronze,
      plate,
      [
        [0.014, r * 0.386],
        [0.029, r * 0.386],
        [0.029, 0],
      ],
      6,
      out,
    )
    g.pipe(p.shadow, add(plate, mul(Z, s * 0.028)), add(plate, mul(Z, s * 0.031)), r * 0.157, 6)
  }
}

// Split forged arm, sleeved pivots and rigid hydraulic leads. The two
// cylinders bear on the cross pin. The light outer links keep the axles level.
function arm(g: Shell, trim: boolean) {
  journal(g, 0, 0.15, 0.277, trim)
  journal(g, lug, 0.136, 0.392, trim)
  const end = armLength
  if (!trim) {
    g.loft(p.grey, [
      [0, 0.124, 0.12, 0.041],
      [0.22, 0.13, 0.139, 0.022],
      [lug - 0.17, 0.098, 0.115, 0.031],
      [lug, 0.126, 0.14, 0.034],
      [lug + 0.16, 0.104, 0.11, 0.031],
      [end - 0.118, 0.092, 0.086, 0.028],
      [end, 0.088, 0.086, 0.024],
    ])
    g.band(p.graphite, [end, 0, 0], -0.171, 0.171, 0.122, 0, 0.013, 14, axle)
    // Tapered cheeks run from the long ram pin into the narrower ankle.
    for (const s of sides) {
      g.loft(p.zinc, [
        [lug, 0.107, 0.047, 0.016, 0, 0.245 * s],
        [lug + 0.126, 0.092, 0.063, 0.023, 0, 0.214 * s],
        [end - 0.177, 0.071, 0.037, 0.019, 0, 0.183 * s],
        [end, 0.086, 0.042, 0.019, 0, 0.166 * s],
      ])
    }
    return
  }
  g.beam(p.steel, [0.415, 0.143, -0.105], [0.415, 0.143, 0.105], 0.043, 0.032)
  for (const s of sides) {
    g.pipe(p.tungsten, [lug + 0.067, 0, 0.261 * s], [end - 0.066, 0, 0.19 * s], 0.056, 8, 0.038)
    g.pipe(p.nickel, [lug + 0.187, 0, 0.248 * s], [end - 0.163, 0, 0.2 * s], 0.049, 9, 0.042)
    g.pipe(p.hazard, [lug + 0.151, 0, 0.253 * s], [lug + 0.217, 0, 0.246 * s], 0.058, 8)
    for (const [a, b, h] of [
      [0.2, lug - 0.12, 0.122],
      [lug + 0.115, end - 0.116, 0.097],
    ]) {
      g.loft(
        p.graphite,
        [
          [a, 0.029, h - 0.02, 0.01],
          [a + 0.055, 0.078, h, 0.016],
          [b - 0.052, 0.081, h - 0.017, 0.016],
          [b, 0.029, h - 0.02, 0.009],
        ],
        [0, 0, s * 0.025],
      )
      for (const t of sides) {
        g.beam(p.ice, [a, t * 0.113, s * h], [b, t * 0.091, s * (h - 0.022)], 0.031, 0.046)
      }
    }
    g.pipe(p.polished, [0.17, -0.124, s * 0.061], [lug - 0.095, -0.11, s * 0.061], 0.017, 6)
    g.pipe(p.tungsten, [0.222, -0.123, s * 0.061], [0.306, -0.121, s * 0.061], 0.023, 7)
    // Formed tube returns into the pin block inside the barrel envelope.
    trace(
      g,
      s < 0 ? p.steel : p.copper,
      (u) => [
        0.153 + (lug - 0.198) * u,
        0.085 + 0.073 * Math.sin(Math.PI * u) ** 0.46,
        s * (0.069 + 0.028 * u),
      ],
      0.018,
      8,
    )
  }
  for (const [x, w, paint] of [
    [0.224, 0.088, p.vermilion],
    [0.32, 0.024, p.ice],
    [1.235, 0.061, p.hazard],
  ] as const) {
    const h = x < 1 ? 0.128 : 0.104
    g.loft(paint, [
      [x, h + 0.006, h + 0.012, 0.027],
      [x + w, h, h + 0.01, 0.029],
    ])
  }
}

function ram(g: Shell, barrel: boolean, trim: boolean) {
  for (const side of sides) {
    const axis: V = [0, 0, side * 0.339]
    if (!barrel) {
      if (!trim) {
        g.pipe(p.polished, axis, add(axis, [1.197, 0, 0]), 0.048, 10)
        g.band(p.steel, axis, 0.067, 0.183, 0.071, 0, 0.009, 10)
      } else {
        g.band(p.bronze, axis, 0.155, 0.191, 0.076, 0, 0.004, 10)
        g.band(p.carbon, axis, 0.209, 0.243, 0.051, 0, 0, 10)
      }
    } else if (!trim) {
      g.band(p.porcelain, axis, -1.156, -0.136, 0.086, 0, 0.019, 12)
      g.band(p.graphite, axis, -1.214, -1.089, 0.093, 0, 0.011, 12)
      g.band(p.tungsten, axis, -0.264, -0.03, 0.095, 0, 0.012, 12)
    } else {
      for (const [start, w, m] of [
        [-1.211, 0.025, p.polished],
        [-1.128, 0.027, p.bronze],
        [-0.38, 0.079, p.vermilion],
        [-0.279, 0.036, p.steel],
        [-0.175, 0.038, p.nickel],
      ] as const) {
        g.turn(
          m,
          axis,
          [
            [start, 0.083],
            [start, 0.099],
            [start + w, 0.099],
            [start + w, 0.083],
          ],
          9,
        )
      }
      trace(
        g,
        p.copper,
        (u) =>
          add(axis, [-1.105 + 0.934 * u, 0.064 + 0.042 * Math.sin(Math.PI * u) ** 0.27, 0.022 * side]),
        0.013,
        10,
        5,
      )
      for (const x of [-0.987, -0.491])
        g.turn(
          p.steel,
          axis,
          [
            [x, 0.082],
            [x, 0.096],
            [x + 0.036, 0.096],
            [x + 0.036, 0.082],
          ],
          9,
        )
      // Protected oil sight on the outboard half of each cylinder.
      const patch = add(axis, [-0.679, 0, 0.085 * side])
      g.box(p.carbon, patch, [0.428, 0.062, 0.016])
      g.box(p.hazard, add(patch, [-0.085, 0, side * 0.01]), [0.141, 0.022, 0.007])
    }
  }
  if (barrel) journal(g, 0, 0.111, 0.414, trim)
}

function tie(g: Shell, trim: boolean) {
  for (const s of sides) {
    const start: V = [0, 0, s * 0.476]
    if (trim) {
      g.band(p.nickel, start, 0.312, 0.458, 0.046, 0, 0.009, 7)
      g.band(p.bronze, start, 0.352, 0.388, 0.049, 0, 0, 7)
      g.band(p.steel, start, 0.491, 1.254, 0.044, 0, 0.007, 8)
      g.band(p.hazard, start, 1.217, 1.269, 0.047, 0, 0, 8)
    } else {
      g.pipe(p.steel, start, add(start, [armLength, 0, 0]), 0.037, 8)
      for (const x of [0, armLength]) {
        const at = add(start, [x, 0, 0])
        g.band(p.tungsten, at, -0.035, 0.035, 0.059, 0, 0.005, 9, axle)
        g.band(p.nickel, at, -0.042, 0.042, 0.032, 0, 0.004, 7, axle)
      }
    }
  }
}

function wheel(g: Shell, hub: V, side: number, size: number, trim: boolean) {
  // Turn a reference tire and its hardware at one uniform size.
  const out: Axes = [mul(Z, side * size), mul(X, side * size), mul(Y, size)]
  if (!trim) {
    // Two broad tread ribs and a recessed drain. Cardinal samples on
    // both shoulders keep the rolling radius exact at the contact plane.
    const r = wheels.radius
    g.turn(
      p.rubber,
      hub,
      [
        [-0.08, 0.079],
        [-0.086, 0.116],
        [-0.068, 0.143],
        [-0.049, r],
        [-0.009, r],
        [0, r - 0.012],
        [0.009, r],
        [0.049, r],
        [0.068, 0.143],
        [0.086, 0.116],
        [0.08, 0.079],
      ],
      16,
      out,
    )
    g.band(p.graphite, hub, -0.083, 0.073, 0.088, 0, 0, 16, out)
    return
  }
  // Raised bead, recessed brake carrier, locking cap and wheel studs.
  g.turn(
    p.zinc,
    hub,
    [
      [0.068, 0.087],
      [0.084, 0.092],
      [0.089, 0.081],
      [0.089, 0.07],
      [0.072, 0.061],
    ],
    16,
    out,
  )
  g.band(p.nickel, hub, 0.071, 0.091, 0.042, 0, 0.005, 10, out)
  g.band(p.bronze, hub, 0.089, 0.099, 0.026, 0, 0, 6, out)
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3
    const bolt = add(hub, mul([0.053 * Math.cos(angle), 0.053 * Math.sin(angle), side * 0.072], size))
    g.turn(p.steel, bolt, [[0, 0.008], [0.01, 0.008], [0.01, 0]], 6, out)
  }
}

function bogie(g: Shell, trim: boolean, profile: WheelProfile) {
  const { axleHeight, size, centers } = wheelLayout(profile)
  const { pitch, track } = profile
  journal(g, 0, 0.1, 0.145, trim)
  const stub = track - 0.054 * size
  for (const x of centers) {
    if (!trim) g.band(p.steel, [x, axleHeight, 0], -stub, stub, 0.046, 0, 0, 10, axle)
    for (const s of sides) wheel(g, [x, axleHeight, s * track], s, size, trim)
  }
  for (const s of sides) {
    const z = s * 0.102
    if (!trim) {
      // A fork straddles the central journal. Leave a passage for the
      // parallel tie pin between the two rear tire shoulders.
      g.loft(
        p.zinc,
        [
          [-pitch - 0.07, 0.045, 0.035, 0.013],
          [-pitch, 0.079, 0.044, 0.018],
          [-pin.tie, 0.088, 0.041, 0.02, 0.047],
          [-0.115, 0.124, 0.038, 0.02, 0.108],
          [0, 0.179, 0.035, 0.021, 0.117],
          [0.107, 0.12, 0.04, 0.017, 0.104],
          [pitch * 0.758, 0.068, 0.04, 0.017, 0.013],
          [pitch, 0.079, 0.044, 0.018],
          [pitch + 0.07, 0.045, 0.035, 0.013],
        ],
        [0, axleHeight, z],
      )
      g.pipe(p.steel, [-pin.tie, -pin.lead, z], [-pin.tie, -pin.lead, s * 0.475], 0.041, 8)
      g.band(p.tungsten, [-pin.tie, -pin.lead, z], -0.048, 0.048, 0.061, 0, 0, 10, axle)
    } else {
      g.pipe(p.copper, [-0.333, -0.163, z], [0.442, -0.185, z], 0.012, 6)
      g.band(p.hazard, [-pin.tie, -pin.lead, s * 0.405], -0.026, 0.026, 0.044, 0, 0, 8, axle)
      g.beam(p.vermilion, [0.12, -0.137, z], [0.212, -0.18, z], 0.039, 0.086)
    }
  }
}

const leafLength = 3.176
function leaf(g: Shell, s: number, trim: boolean) {
  const { half, span } = shutter
  const at: V = [0.444, 0, -s * span * 0.5]
  if (!trim) {
    g.box(p.shield, at, [leafLength, 2 * half, span], 0.021)
    g.beam(p.tungsten, [-1.117, -0.009, -s * 0.482], [2.011, -0.009, -s * 0.482], 0.045, 0.056, 0.005)
    return
  }
  // Weather seal and external identification stencils in the closed
  // position. Inside, hat-section ribs tie the edge to three hinges.
  g.box(p.rubber, add(at, [0, 0, -s * 0.249]), [3.082, 0.049, 0.024], 0.008)
  for (const x of [-0.902, 0.217, 1.751]) {
    const c: V = [x, 0, 0]
    g.band(p.steel, c, -0.146, 0.146, 0.052, 0, 0.007, 8)
    g.turn(
      p.bronze,
      c,
      [
        [-0.072, 0.054],
        [0.072, 0.054],
      ],
      8,
    )
    g.beam(p.graphite, add(c, [0, 0.02, -s * 0.025]), add(c, [0.113, 0.025, -s * 0.442]), 0.048, 0.076)
    g.beam(p.zinc, add(c, [0.011, 0.044, -s * 0.045]), add(c, [0.106, 0.044, -s * 0.42]), 0.015, 0.019)
  }
  g.mark(s > 0 ? 6 : 7, [0.852, -0.034, -s * 0.23], [1.045, 0, 0], [0, 0, 0.132])
  g.box(p.vermilion, [-0.684, -0.032, -s * 0.223], [0.127, 0.009, 0.366])
}

export function truck(g: Shell, joint: Joint, trim: boolean, profile = wheels) {
  switch (joint) {
    case 'pad':
      return bogie(g, trim, profile)
    case 'tie':
      return tie(g, trim)
    case 'arm':
      return arm(g, trim)
    case 'cylinder':
      return ram(g, true, trim)
    case 'piston':
      return ram(g, false, trim)
    default:
      return leaf(g, joint === 'left' ? -1 : 1, trim)
  }
}
