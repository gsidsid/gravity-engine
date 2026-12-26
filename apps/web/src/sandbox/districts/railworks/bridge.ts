import { type Shell } from '../../vessel/geometry'
import { sides, up, type Region } from '../engineering'
import {
  across,
  amber,
  chrome,
  caution,
  fleet,
  lamp,
  rim,
  seal,
  steel,
  tread,
  web,
  wire,
  intake,
} from './stock'
import { journal, wheel } from './rollers'

// Twin box chords, clear between them for the four falls. Only this
// member stretches across the whole surveyed span. The lifting trolley
// actually runs on the bright rail inside each top flange.
export function bridge(g: Shell, region: Region, fine: boolean) {
  const { paint, trim } = fleet[region]
  for (const t of sides) {
    const x = t * 1.437
    if (!fine) {
      g.box(paint, [x, 1.116, 0], [0.546, 0.842, 1])
      g.box(web, [x, 1.542, 0], [0.693, 0.072, 1])
    } else {
      g.loft(
        paint,
        [
          [-0.5, 0.303, 0.261, 0.048],
          [0.5, 0.303, 0.261, 0.048],
        ],
        [x, 1.094, 0],
        across,
      )
      g.box(web, [x, 0.756, 0], [0.611, 0.139, 1])
      g.box(trim, [x, 1.433, 0], [0.594, 0.106, 1])
      g.box(web, [x, 1.494, 0], [0.638, 0.044, 1])
      g.box(chrome, [x, 1.547, 0], [0.131, 0.061, 1])
      g.box(steel, [x + t * 0.277, 1.262, 0], [0.094, 0.136, 1])
      g.box(seal, [x + t * 0.294, 1.262, 0], [0.076, 0.061, 1])
    }
  }
  if (!fine) return
  // Single access side. Toe curb and rails sit on steel brackets. The
  // opposite chord is free of balconies, reserved for the festoon cable.
  g.box(web, [-2.202, 1.369, 0], [1.057, 0.082, 1])
  g.box(tread, [-2.22, 1.426, 0], [1.018, 0.067, 1])
  g.box(steel, [-2.704, 1.508, 0], [0.074, 0.146, 1])
  for (const level of [1.972, 2.489]) {
    g.box(trim, [-2.704, level, 0], [0.049, 0.046, 1])
    g.box(web, [2.111, level - 1.35, 0], [0.061, 0.053, 1])
  }
}

// The haunch follows the bending moment. Vertical dimensions are derived
// from span; the end bearing always returns to the same end-truck shoe.
export function haunch(g: Shell, region: Region, fine: boolean) {
  const { paint } = fleet[region]
  for (const s of sides) {
    const x = s * 1.437
    g.loft(
      web,
      [
        [-0.5, 0.021, 0.224, 0, -0.021],
        [-0.364, 0.281, 0.224, 0, -0.281],
        [-0.214, 0.456, 0.224, 0, -0.456],
        [0.214, 0.456, 0.224, 0, -0.456],
        [0.364, 0.281, 0.224, 0, -0.281],
        [0.5, 0.021, 0.224, 0, -0.021],
      ],
      [x, 0, 0],
      across,
    )
    if (!fine) continue
    g.loft(
      paint,
      [
        [-0.5, 0.022, 0.263, 0, -0.041],
        [-0.364, 0.022, 0.263, 0, -0.558],
        [-0.214, 0.022, 0.263, 0, -0.912],
        [0.214, 0.022, 0.263, 0, -0.912],
        [0.364, 0.022, 0.263, 0, -0.558],
        [0.5, 0.022, 0.263, 0, -0.041],
      ],
      [x, 0, 0],
      across,
    )
    for (let i = -6; i <= 6; i++) {
      const z = i * 0.073
      const d = Math.abs(z)
      const depth =
        d < 0.214 ? 0.913 : d < 0.364 ? 0.913 - (d - 0.214) * 2.36 : 0.558 - (d - 0.364) * 3.79
      g.box(steel, [x, -depth * 0.5, z], [0.527, depth, 0.0027])
    }
  }
}

// One 3–4 m bay of walking surface. The access posts, continuous rails,
// protected lights and conduit hangers all share the same cross station.
export function saddle(g: Shell, region: Region) {
  const { trim } = fleet[region]
  g.box(web, [-2.169, 1.274, 0], [1.202, 0.127, 0.05])
  g.beam(steel, [-1.65, 0.764, 0], [-2.581, 1.282, 0], 0.111, 0.048)
  g.box(trim, [-2.704, 1.935, 0], [0.054, 1.141, 0.018])
  g.box(steel, [-2.704, 1.519, 0], [0.072, 0.337, 0.031])
  g.box(web, [1.887, 1.187, 0], [0.53, 0.076, 0.041])
  g.box(web, [2.106, 0.891, 0], [0.079, 0.654, 0.038])
  // Gravity forms the relaxed service loop between clips.
  for (let i = 0; i < 6; i++) {
    const h = (u: number) => 0.609 - 0.586 * Math.sin((Math.PI * u) / 6)
    g.beam(wire, [2.105, h(i), i / 6], [2.105, h(i + 1), (i + 1) / 6], 0.041, 0.039)
  }
  g.box(web, [-2.233, 1.298, 0.36], [0.27, 0.113, 0.519])
  g.box(lamp, [-2.233, 1.223, 0.36], [0.178, 0.052, 0.442])
}

// This equaliser takes a central pivot and a pair of driven two-wheel
// bogies. The roof shoe clears the deep drop of a long-span girder.
export function endTruck(g: Shell, region: Region, detail: boolean) {
  const { paint, trim } = fleet[region]
  g.loft(paint, [
    [-3.331, 0.075, 0.266, 0.04, 0.442],
    [-3.016, 0.177, 0.412, 0.067, 0.469],
    [-1.79, 0.162, 0.412, 0.065, 0.538],
    [1.79, 0.162, 0.412, 0.065, 0.538],
    [3.016, 0.177, 0.412, 0.067, 0.469],
    [3.331, 0.075, 0.266, 0.04, 0.442],
  ])
  if (!detail) {
    for (const s of sides) g.box(web, [2.143 * s, 0.209, 0], [1.737, 0.412, 0.691])
    return
  }
  for (const s of sides) {
    const drive = 2.18 * s
    g.box(web, [1.437 * s, 0.673, 0], [0.774, 0.116, 0.996], 0.028)
    g.box(steel, [1.437 * s, 0.724, 0], [0.69, 0.121, 0.753], 0.018)
    for (const t of sides) {
      const x = drive + t * 0.516
      wheel(g, x)
      g.box(web, [drive, 0.246, t * 0.281], [1.672, 0.326, 0.14], 0.036)
      for (const k of sides) journal(g, x, 0.373 * k)
      g.box(steel, [drive, 0.231, t * 0.386], [0.362, 0.295, 0.123], 0.037)
      g.band(rim, [drive, 0.231, t * 0.422], -0.066, 0.066, 0.116, 0, 0.013, 12, across)
      g.box(caution, [drive, 0.51, t * 0.416], [1.396, 0.192, 0.033])
    }
    g.box(seal, [3.244 * s, 0.318, 0], [0.23, 0.181, 0.512], 0.049)
    g.box(amber, [3.274 * s, 0.457, 0], [0.155, 0.092, 0.442], 0.023)
    for (const k of sides) g.box(lamp, [3.261 * s, 0.291, k * 0.22], [0.114, 0.091, 0.139], 0.015)
  }
  // Retractable electrical collector and ventilated inverter on the
  // outboard cheek. An armoured conduit snakes down to each drive.
  g.box(web, [0, 0.495, -0.321], [1.835, 0.227, 0.516], 0.061)
  g.loft(
    trim,
    [
      [-0.814, 0.151, 0.232, 0.061],
      [-0.683, 0.27, 0.31, 0.046],
      [0.732, 0.27, 0.31, 0.046],
      [0.828, 0.137, 0.263, 0.046],
    ],
    [0, 0.769, -0.478],
  )
  g.box(intake, [-0.234, 0.787, -0.783], [0.778, 0.29, 0.062])
  g.box(web, [0.41, 0.775, -0.782], [0.312, 0.278, 0.058], 0.011)
  for (const s of sides) {
    g.band(steel, [s * 0.832, 0.792, -0.519], -0.067, 0.067, 0.124, 0, 0.009, 14)
    g.pipe(wire, [s * 0.91, 0.792, -0.519], [s * 1.03, 0.726, -0.535], 0.054, 10)
    g.pipe(wire, [s * 1.03, 0.726, -0.535], [s * 1.49, 0.546, -0.438], 0.054, 10)
  }
  g.band(web, [0, 0, -0.499], 1.013, 1.127, 0.162, 0, 0.023, 12, up)
  g.band(amber, [0, 0, -0.499], 1.082, 1.172, 0.13, 0, 0.017, 12, up)
}
