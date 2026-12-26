import type { Venue } from './pavilion'
import { Shell, tau, type Coating, type V } from '../../vessel/geometry'
import {
  ash,
  both,
  bronze,
  ceramic,
  cubic,
  enamel,
  gasket,
  lacquer,
  nickel,
  patch,
  rotateAt,
  slate,
  teak,
  tube,
  up,
} from './atelier'

export function cafeSize(place: Venue) {
  const short = place === 'porch'
  return {
    x: short ? -3.804 : -6.183,
    w: short ? 2.663 : 3.55,
    l: short ? 2.191 : 4.248,
    height: short ? 0.114 : 0.158,
    tables: short ? [0] : [-2.208, 2.208],
  }
}

const cloth: Coating = [0x29736e, 0.872, 3]
const piping: Coating = [0x88a49a, 0.731, 3]
const brew: Coating = [0x60341e, 0.193, 13]
const espresso: Coating = [0xaa7244, 0.267, 13]

// A continuous steam-bent ash back wraps the pelvic support. The occupant
// faces local +Z. The shoulder line retreats 87 mm from the lumbar seam.
function chair(g: Shell, origin: V, angle: number, warm: boolean) {
  const point = rotateAt(...origin, angle)
  const seat = warm ? ([0xa45135, 0.833, 3] as const) : cloth
  const edge = (u: number, v: number, offset = 0): V => {
    const a = (u - 0.5) * (2.981 - 0.412 * v),
      side = Math.sin(a),
      arc = Math.cos(a)
    return point(
      side * (0.292 + 0.025 * v + offset),
      0.413 + (0.453 - 0.159 * (1 - arc)) * v - 0.022 * arc * (1 - v),
      -0.249 * arc - 0.092 * v - 0.029 * Math.sin(Math.PI * v) - offset * arc,
    )
  }
  patch(g, ash, 18, 6, edge)
  patch(g, teak, 18, 6, (u, v) => edge(u, v, 0.019), true)
  for (const side of [0, 1]) {
    patch(g, ash, 18, 1, (u, v) => edge(u, side, v * 0.019), !!side)
    patch(g, ash, 1, 6, (u, v) => edge(side, v, u * 0.019), !side)
    tube(
      g,
      bronze,
      5,
      7,
      (v) => edge(side, v, 0.0095),
      () => 0.009,
    )
  }
  tube(
    g,
    ash,
    20,
    8,
    (u) => edge(u, 1, 0.0095),
    () => 0.011,
  )
  // Upholstered insert follows the pan without protruding past the return.
  patch(g, seat, 17, 7, (u, v) => {
    const a = (u - 0.5) * 2.163
    const p = edge(0.102 + 0.796 * u, 0.126 + 0.788 * v, -0.01)
    const pad = 0.036 * Math.pow(Math.max(0, Math.sin(u * Math.PI) * Math.sin(v * Math.PI)), 0.38)
    return [
      p[0] - pad * Math.sin(a) * Math.cos(angle) + pad * Math.cos(a) * Math.sin(angle),
      p[1],
      p[2] + pad * Math.cos(a) * Math.cos(angle) + pad * Math.sin(a) * Math.sin(angle),
    ]
  })
  for (const v of [0.126, 0.914])
    tube(
      g,
      piping,
      15,
      6,
      (u) => edge(0.102 + 0.796 * u, v, -0.011),
      () => 0.0031,
    )
  for (const u of [0.102, 0.898])
    tube(
      g,
      piping,
      6,
      6,
      (v) => edge(u, 0.126 + 0.788 * v, -0.011),
      () => 0.0031,
    )
  g.turn(
    teak,
    point(0, 0, 0.037),
    [
      [0.367, 0],
      [0.367, 0.221],
      [0.386, 0.251],
      [0.411, 0.254],
      [0.424, 0.238],
      [0.424, 0],
    ],
    40,
    up,
  )
  g.turn(
    seat,
    point(0, 0, 0.037),
    [
      [0.421, 0.225],
      [0.424, 0.246],
      [0.437, 0.254],
      [0.457, 0.245],
      [0.467, 0.213],
      [0.478, 0.131],
      [0.471, 0],
    ],
    30,
    up,
  )
  g.band(piping, point(0, 0, 0.037), 0.436, 0.441, 0.255, 0.251, 0, 30, up)
  // A cast underpan and four pinned pads keep the deck furniture in
  // place in rotor wash. Rubber feet cover the circular mounting shoe.
  g.turn(
    slate,
    point(0, 0, 0.037),
    [
      [0.34, 0],
      [0.34, 0.089],
      [0.353, 0.169],
      [0.369, 0.2],
      [0.371, 0],
    ],
    40,
    up,
  )
  for (const s of both)
    for (const t of both) {
      const x = s * 0.194,
        z = 0.047 + t * 0.181
      tube(
        g,
        slate,
        4,
        9,
        cubic(
          point(x, 0.022, z),
          point(s * 0.172, 0.153, t * 0.159 + 0.047),
          point(s * 0.119, 0.273, t * 0.112 + 0.045),
          point(s * 0.076, 0.382, t * 0.062 + 0.044),
        ),
        (v) => 0.012 + 0.016 * v,
      )
      g.turn(
        gasket,
        point(x, 0, z),
        [
          [0.0, 0],
          [0.0, 0.048],
          [0.007, 0.048],
          [0.013, 0.042],
          [0.014, 0.03],
        ],
        15,
        up,
      )
      g.turn(
        nickel,
        point(x, 0, z),
        [
          [0.012, 0.041],
          [0.019, 0.038],
          [0.023, 0.027],
          [0.024, 0.021],
          [0.045, 0.017],
          [0.046, 0.012],
        ],
        16,
        up,
      )
      g.band(bronze, point(x, 0, z), 0.023, 0.03, 0.021, 0, 0.002, 14, up)
    }
  // Forward tapered arms and the diagonal braces form a continuous yoke.
  for (const s of both) {
    tube(
      g,
      slate,
      7,
      9,
      cubic(
        point(s * 0.113, 0.362, -0.049),
        point(s * 0.212, 0.349, -0.103),
        point(s * 0.225, 0.371, -0.202),
        edge(s > 0 ? 0.773 : 0.227, 0.23, 0.018),
      ),
      (u) => 0.016 + 0.011 * u,
    )
    const lug = edge(s > 0 ? 0.773 : 0.227, 0.23, 0.017)
    g.band(bronze, lug, -0.021, 0.028, 0.037, 0, 0.003, 14, up)
    tube(
      g,
      nickel,
      6,
      8,
      cubic(
        point(s * 0.168, 0.379, 0.103),
        point(s * 0.264, 0.392, 0.148),
        point(s * 0.291, 0.438, 0.152),
        point(s * 0.294, 0.616, 0.122),
      ),
      (u) => 0.024 - 0.009 * u,
    )
    tube(
      g,
      ash,
      7,
      10,
      cubic(
        edge(s > 0 ? 1 : 0, 0.909, 0.009),
        point(s * 0.306, 0.651, 0.024),
        point(s * 0.303, 0.634, 0.145),
        point(s * 0.293, 0.609, 0.193),
      ),
      (u) => 0.02 + 0.005 * Math.sin(Math.PI * u),
    )
  }
}

function service(g: Shell, x: number, h: number, z: number, turn: number) {
  const at: V = [x, h, z],
    p = rotateAt(...at, turn)
  // Saucers turn up over a glazed ring foot. Include the shallow meniscus,
  // a sliver of crema and a fired loop handle even at sitting distance.
  g.turn(
    ceramic,
    at,
    [
      [0, 0.039],
      [0, 0.059],
      [0.006, 0.064],
      [0.016, 0.091],
      [0.022, 0.092],
      [0.025, 0.085],
      [0.009, 0.061],
      [0.009, 0],
    ],
    42,
    up,
  )
  g.turn(
    lacquer,
    at,
    [
      [0.009, 0],
      [0.009, 0.026],
      [0.013, 0.029],
      [0.024, 0.034],
      [0.077, 0.045],
      [0.082, 0.043],
      [0.081, 0.04],
      [0.025, 0.029],
    ],
    40,
    up,
  )
  g.band(ceramic, at, 0.078, 0.083, 0.0448, 0.04, 0.0008, 40, up)
  g.turn(
    espresso,
    at,
    [
      [0.076, 0.041],
      [0.074, 0.032],
      [0.074, 0],
    ],
    40,
    up,
  )
  g.turn(
    brew,
    at,
    [
      [0.0741, 0.026],
      [0.0744, 0],
    ],
    36,
    up,
  )
  tube(
    g,
    lacquer,
    19,
    10,
    cubic(p(0.035, 0.03, 0), p(0.069, 0.023, 0), p(0.079, 0.081, 0), p(0.038, 0.068, 0)),
    () => 0.0049,
  )
  tube(
    g,
    nickel,
    4,
    6,
    cubic(
      p(-0.058, 0.021, 0.052),
      p(-0.053, 0.013, 0.038),
      p(-0.062, 0.013, -0.04),
      p(-0.059, 0.029, -0.084),
    ),
    (u) => 0.0023 + u * 0.0007,
  )
  const bowl = (u: number, v: number, back = 0.0): V => {
    const a = (u - 0.5) * 2.883
    const t = (v - 0.5) * Math.PI
    return p(
      -0.058 + 0.0119 * Math.sin(a) * Math.cos(t),
      0.0214 - 0.0031 * Math.cos(a) * Math.cos(t) + back,
      0.054 + 0.017 * Math.sin(t),
    )
  }
  patch(g, nickel, 9, 11, bowl)
  patch(g, nickel, 9, 11, (u, v) => bowl(u, v, -0.0008), true)
  for (const side of [0, 1])
    tube(
      g,
      nickel,
      9,
      6,
      (u) => bowl(side, u, -0.0004),
      () => 0.00066,
    )
}

function tumbler(g: Shell, x: number, h: number, z: number) {
  const at: V = [x, h, z]
  g.turn(
    enamel,
    at,
    [
      [0, 0],
      [0, 0.038],
      [0.008, 0.042],
      [0.128, 0.042],
      [0.149, 0.037],
      [0.151, 0.032],
      [0.152, 0],
    ],
    36,
    up,
  )
  g.band(bronze, at, 0.14, 0.149, 0.04, 0, 0.003, 20, up)
  g.band(gasket, at, 0.149, 0.158, 0.037, 0, 0.002, 20, up)
  g.band(nickel, at, 0.154, 0.162, 0.035, 0, 0.002, 20, up)
}

// Foot, pedestal and table top leave 688 mm of knee clearance. Seat
// centres on the western side allow a passenger to read clear of the rim.
export function cafe(g: Shell, at: V, side: number, warm: boolean) {
  const [x, y, z] = at
  g.turn(
    slate,
    at,
    [
      [0, 0.355],
      [0.013, 0.361],
      [0.034, 0.348],
      [0.039, 0.241],
      [0.053, 0.127],
      [0.107, 0.081],
      [0.601, 0.051],
      [0.675, 0.108],
      [0.693, 0.208],
    ],
    26,
    up,
  )
  g.band(nickel, at, 0.046, 0.059, 0.16, 0, 0.004, 24, up)
  g.band(gasket, at, 0.009, 0.019, 0.363, 0.346, 0.001, 30, up)
  for (let i = 0; i < 6; i++) {
    const phi = (tau * i) / 6
    const bolt: V = [x + 0.307 * Math.cos(phi), y, z + 0.307 * Math.sin(phi)]
    g.band(nickel, bolt, 0.034, 0.039, 0.027, 0, 0.001, 12, up)
    g.band(bronze, bolt, 0.039, 0.047, 0.016, 0, 0.001, 6, up)
  }
  g.band(nickel, at, 0.571, 0.581, 0.061, 0, 0.001, 24, up)
  g.band(bronze, at, 0.109, 0.142, 0.082, 0, 0.002, 24, up)
  g.turn(
    teak,
    at,
    [
      [0.683, 0],
      [0.683, 0.493],
      [0.697, 0.544],
      [0.72, 0.565],
      [0.729, 0.562],
      [0.733, 0],
    ],
    48,
    up,
  )
  g.band(bronze, at, 0.713, 0.734, 0.566, 0.542, 0.003, 48, up)
  g.turn(
    ceramic,
    at,
    [
      [0.73, 0.563],
      [0.739, 0.553],
      [0.739, 0],
    ],
    48,
    up,
  )
  g.band(ash, at, 0.737, 0.741, 0.512, 0.503, 0, 48, up)
  g.band(bronze, at, 0.738, 0.74, 0.498, 0.496, 0, 48, up)
  for (const dir of both)
    chair(
      g,
      [x + (dir < 0 ? -1.218 : 1.035), y, z + dir * 0.046],
      -dir * tau * 0.25 - 0.064 * side,
      warm,
    )
  if (side) chair(g, [x + 0.027, y, z + side * 1.044], side > 0 ? Math.PI - 0.089 : 0.021, warm)
  service(g, x - 0.346, y + 0.74, z + 0.094, 1.279)
  if (side === 1) service(g, x + 0.251, y + 0.74, z - 0.231, -0.78)
  else tumbler(g, x + 0.124, y + 0.74, z + 0.319)
}
