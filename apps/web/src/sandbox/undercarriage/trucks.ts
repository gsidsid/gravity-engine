import { type Shell, type V, type Axes, X, Y, Z, add, mul } from '../vessel/geometry'
import { flightPaint as p } from '../vessel/finish'
import { trace } from '../vessel/skin'
import type { Joint } from './articulation'
import { armLength, pin, shutter } from './layout'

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
// cylinders bear on the cross pin. The light outer links level the shoe.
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

function shoe(g: Shell, trim: boolean) {
  journal(g, 0, 0.111, 0.247, trim)
  if (!trim) {
    // Laminated skid with a chamfer at both ends. Only the separate
    // replaceable treads below meet the ground plane.
    g.loft(
      p.graphite,
      [
        [-0.69, 0.027, 0.228, 0.016, 0.075],
        [-0.575, 0.062, 0.351, 0.026, 0.017],
        [-0.346, 0.084, 0.38, 0.033],
        [0.346, 0.084, 0.38, 0.033],
        [0.575, 0.062, 0.351, 0.026, 0.017],
        [0.69, 0.027, 0.228, 0.016, 0.075],
      ],
      [0, -0.282, 0],
    )
    for (const s of sides) {
      g.loft(
        p.zinc,
        [
          [-0.572, 0.021, 0.043, 0.009, 0.018],
          [-0.256, 0.09, 0.046, 0.019, 0.05],
          [-0.069, 0.146, 0.049, 0.02, 0.102],
          [0.089, 0.133, 0.049, 0.022, 0.093],
          [0.318, 0.067, 0.042, 0.016, 0.032],
          [0.548, 0.019, 0.034, 0.008, 0.017],
        ],
        [0, -0.189, s * 0.175],
      )
      // The offset clevis keeps the tie outboard of the ram.
      g.pipe(p.steel, [-pin.tie, -pin.lead, s * 0.154], [-pin.tie, -pin.lead, s * 0.475], 0.041, 8)
      g.beam(
        p.tungsten,
        [-pin.tie, -pin.lead, s * 0.371],
        [-0.224, -0.237, s * 0.314],
        0.081,
        0.074,
        0.012,
      )
      for (const x of [-0.342, 0, 0.342]) {
        g.loft(
          p.rubber,
          [
            [x - 0.156, 0.019, 0.084, 0.008, 0.021],
            [x - 0.129, 0.041, 0.101, 0.013],
            [x + 0.129, 0.041, 0.101, 0.013],
            [x + 0.156, 0.019, 0.084, 0.008, 0.021],
          ],
          [0, -pin.toe + 0.041, s * 0.239],
        )
      }
    }
    return
  }
  for (const x of [-0.536, 0.536]) {
    g.pipe(p.steel, [x, -0.248, -0.272], [x, -0.248, 0.272], 0.039, 8)
    g.pipe(p.hazard, [x, -0.248, -0.137], [x, -0.248, 0.137], 0.043, 8)
  }
  for (const s of sides) {
    g.beam(p.nickel, [-0.42, -0.283, s * 0.367], [0.42, -0.283, s * 0.367], 0.044, 0.032)
    g.beam(p.vermilion, [0.247, -0.268, s * 0.376], [0.344, -0.268, s * 0.376], 0.065, 0.024)
    for (const x of [-0.446, -0.178, 0.178, 0.446]) {
      const at: V = [x, -0.294, s * 0.369]
      g.pipe(p.shadow, at, add(at, [0, 0, s * 0.022]), 0.028, 8)
      g.pipe(p.zinc, at, add(at, [0, 0, s * 0.029]), 0.017, 6)
    }
    // Dovetailed rib webs transfer the bogie reaction into the full sole.
    for (const x of [-0.242, 0.242]) {
      g.beam(p.grey, [x * 0.32, -0.073, s * 0.184], [x, -0.219, s * 0.317], 0.057, 0.073)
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

export function truck(g: Shell, joint: Joint, trim: boolean) {
  switch (joint) {
    case 'pad':
      return shoe(g, trim)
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
