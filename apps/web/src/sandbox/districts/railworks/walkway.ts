import { type Shell } from '../../vessel/geometry'
import { sides, up, type Region } from '../engineering'
import { amber, chrome, fleet, lamp, seal, serial, steel, tread, web, wire } from './stock'

// The access side of each runway is built from standard walkway lengths.
// Guard height, the abrasive toe plate and the spacing of ladder rungs are
// independent of the span of the bridge or the height of its foundations.
export function walk(g: Shell, region: Region) {
  const { trim } = fleet[region]
  g.box(web, [0, -0.102, 0], [1, 0.18, 1.287])
  g.box(tread, [0, -0.016, 0], [1, 0.05, 1.231])
  g.box(steel, [0, 0.073, 0.621], [1, 0.17, 0.048])
  g.box(seal, [0, -0.112, 0.642], [1, 0.091, 0.029])
  g.box(trim, [0, 0.548, 0.618], [1, 0.037, 0.042])
  g.box(trim, [0, 1.076, 0.618], [1, 0.053, 0.057])
  g.box(steel, [0, -0.229, -0.423], [1, 0.134, 0.286])
  for (const t of sides) g.box(wire, [0, -0.294, -0.423 + t * 0.073], [1, 0.056, 0.049])
}

export function stanchion(g: Shell, region: Region) {
  const { trim } = fleet[region]
  g.box(steel, [0, -0.221, 0.109], [0.092, 0.128, 1.092])
  g.box(trim, [0, 0.442, 0.618], [0.058, 1.287, 0.061])
  g.box(steel, [0, 0.074, 0.641], [0.114, 0.17, 0.058])
  g.beam(web, [0, -0.231, 0.402], [0, -0.583, -0.471], 0.123, 0.118)
  g.box(web, [0, -0.433, -0.527], [0.113, 0.542, 0.193])
}

export function hanger(g: Shell) {
  g.box(web, [0, -0.235, 0], [0.204, 0.151, 1])
  g.box(steel, [0, -0.324, 0], [0.293, 0.047, 1])
  g.beam(steel, [0, -0.259, 0.28], [0, -0.848, -0.428], 0.144, 0.151)
  g.box(web, [0, -0.554, -0.421], [0.241, 0.713, 0.098])
}

export function landing(g: Shell, region: Region) {
  const { paint, trim } = fleet[region]
  g.loft(
    paint,
    [
      [-0.618, 0.161, 0.112, 0.022],
      [-0.533, 0.33, 0.132, 0.042],
      [0.533, 0.33, 0.132, 0.042],
      [0.618, 0.161, 0.112, 0.022],
    ],
    [0, -0.527, 0.326],
  )
  g.box(seal, [0, -0.543, 0.453], [1.089, 0.544, 0.073], 0.023)
  g.mark(0, [0, -0.543, 0.491], [1.057, 0, 0], [0, 0.511, 0], serial)
  for (const t of sides) {
    g.box(steel, [0.49 * t, -0.291, 0.074], [0.094, 0.294, 0.466])
    g.box(web, [0.526 * t, -0.931, -0.132], [0.363, 0.298, 0.447], 0.063)
    g.box(lamp, [0.526 * t, -1.067, -0.091], [0.259, 0.072, 0.327], 0.019)
    g.box(amber, [0.548 * t, -0.654, 0.391], [0.072, 0.103, 0.141])
    g.pipe(trim, [t * 0.641, -0.972, -0.131], [t * 0.641, -0.188, -0.131], 0.047)
    g.pipe(chrome, [t * 0.641, -0.851, -0.123], [t * 0.641, -0.842, 0.27], 0.042)
  }
}

// A fixed bay with eight grippy rungs and two formed hoop guards.
export const climb = 2.4
export function ladder(g: Shell, region: Region) {
  const { trim } = fleet[region]
  for (const t of sides) {
    g.box(web, [t * 0.373, climb * 0.5, 0], [0.055, climb, 0.113])
    g.box(trim, [t * 0.361, climb * 0.5, 0.057], [0.064, climb, 0.038])
    g.box(steel, [t * 0.267, climb * 0.5, 0.619], [0.036, climb, 0.039])
    g.box(steel, [t * 0.419, climb * 0.5, 0.296], [0.046, climb, 0.046])
  }
  for (let i = 0; i < 8; i++) {
    g.box(steel, [0, 0.139 + 0.3 * i, 0.012], [0.773, 0.037, 0.069])
    g.box(tread, [0, 0.159 + 0.3 * i, 0.012], [0.687, 0.011, 0.062])
  }
  for (const u of [0.271, 1.471]) {
    for (const t of sides) g.beam(steel, [t * 0.381, u, 0.021], [t * 0.426, u, 0.324], 0.071, 0.034)
    g.turn(
      trim,
      [0, u, 0.314],
      [
        [-0.042, 0.421],
        [0.042, 0.421],
        [0.042, 0.396],
        [-0.042, 0.396],
      ],
      10,
      up,
      Math.PI,
      Math.PI * 2,
    )
  }
}
