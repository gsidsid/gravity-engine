import { Shell, Z, type V, type Coating, type Axes, add, mul } from '../../vessel/geometry'
import {
  ash,
  basalt,
  both,
  bronze,
  cubic,
  enamel,
  gasket,
  heat,
  lamp,
  nickel,
  patch,
  slate,
  teak,
  tube,
  up,
} from './atelier'
import { mould } from './edging'

const body: Coating = [0x355466, 0.49, 0]
const mica: Coating = [0x415d6d, 0.29, 14]
const seal: Coating = [0x613121, 0.63, 0]
const reflector: Coating = [0xc57447, 0.29, 1]

type Roof = (u: number, v: number, depth?: number) => V

// The emitters are tilted down at the seating rail. The reflectors, quartz
// tubes and wire guard share the same hinge axis. Brackets terminate on the
// measured curved purlin even when the awning contracts to a single table.
export function radiant(g: Shell, x: number, z: number, roof: Roof, root: number) {
  const theta = 0.433,
    c = Math.cos(theta),
    s = Math.sin(theta)
  const o: V = [x + 0.314, 2.31, z]
  const axis: Axes = [[c, -s, 0], [s, c, 0], Z]
  const point = (a: number, b: number, d: number): V => [
    o[0] + a * c + b * s,
    o[1] + b * c - a * s,
    z + d,
  ]
  g.loft(
    slate,
    [
      [-0.133, 0.112, 0.837, 0.041],
      [-0.071, 0.163, 0.939, 0.051],
      [0.037, 0.161, 0.935, 0.063],
      [0.054, 0.147, 0.924, 0.048],
    ],
    o,
    axis,
  )
  g.box(nickel, point(0.046, 0, 0), [0.038, 0.308, 1.817], 0.017, axis)
  g.box(seal, point(0.064, 0, 0), [0.023, 0.269, 1.729], 0.011, axis)
  for (const j of [-1, 0, 1]) {
    const y = 0.079 * j
    patch(g, reflector, 8, 1, (u, v) =>
      point(0.076 + 0.036 * (2 * u - 1) ** 2, y + (2 * u - 1) * 0.039, (2 * v - 1) * 0.823),
    )
    g.pipe(heat, point(0.109, y, -0.822), point(0.109, y, 0.822), 0.0157, 10)
    for (const sign of both) {
      g.pipe(enamel, point(0.109, y, 0.793 * sign), point(0.109, y, 0.859 * sign), 0.0251, 9)
      g.pipe(bronze, point(0.156, y, 0.863 * sign), point(0.064, y, 0.863 * sign), 0.0117, 7)
    }
  }
  for (const side of both) {
    const a = point(0.135, side * 0.127, -0.846),
      b = point(0.135, side * 0.127, 0.846)
    g.pipe(bronze, a, b, 0.0079, 7)
    const tip = point(0.111, 0.0, side * 0.87)
    g.box(enamel, tip, [0.106, 0.271, 0.067], 0.022, axis)
    for (const y of [-0.086, 0, 0.086])
      g.band(slate, point(0, y, 0.87 * side), 0.163, 0.169, 0.013, 0, 0.001, 6, axis)
    const d = 0.727 * side
    const anchor = point(-0.139, 0.023, d)
    const mount = roof(root, 0.5 + anchor[2] / (2 * roof(root, 1)[2]), -0.134)
    const heel = add(mount, [0, anchor[1] - mount[1], 0])
    g.pipe(slate, heel, mount, 0.034, 10)
    g.band(nickel, mount, -0.151, -0.068, 0.043, 0, 0.006, 12, up)
    g.pipe(nickel, heel, anchor, 0.039, 12)
    g.pipe(nickel, add(anchor, [0, 0, -0.047]), add(anchor, [0, 0, 0.047]), 0.056, 12)
    g.pipe(bronze, add(anchor, [0, 0, -0.051]), add(anchor, [0, 0, 0.051]), 0.028, 6)
    g.pipe(body, add(heel, [0, -0.05, 0]), add(heel, [0, 0.113, 0]), 0.057, 12)
    if (side < 0)
      tube(
        g,
        gasket,
        11,
        7,
        cubic(
          add(heel, [0, 0.143, 0]),
          add(heel, [0.015, -0.159, 0]),
          add(anchor, [-0.061, -0.147, 0.104]),
          point(-0.053, -0.114, d + 0.123),
        ),
        () => 0.011,
      )
  }
  for (let j = -18; j <= 18; j++) {
    const d = j * 0.045
    patch(g, bronze, 6, 1, (u, v) =>
      point(0.135 + 0.009 * Math.sin(u * Math.PI), 0.254 * (u - 0.5), d + 0.0037 * (v - 0.5)),
    )
  }
}

export function windbreak(g: Shell, x: number, l: number) {
  // Insulating enamel, smoked mica and a double cap strip. Slip joints
  // give the glazing room to move without leaving an exposed free edge.
  const q = (y: number, z: number): V => [x - 0.151, y, z]
  const top = 2.769
  const n = l > 3 ? 4 : 2
  for (let j = 0; j < n; j++) {
    const z = l * (((j + 0.5) * 2) / n - 1)
    g.box(mica, q((1.073 + top) * 0.5, z), [0.043, top - 1.073, (2 * l) / n], 0.017)
  }
  for (let j = 0; j <= n; j++) {
    const z = l * ((j * 2) / n - 1)
    g.pipe(body, q(1.046, z), q(top + 0.013, z), 0.043, 12)
    g.band(nickel, q(1.103, z), 0.036, 0.132, 0.056, 0, 0.008, 10, up)
    g.band(bronze, q(top, z), -0.11, -0.021, 0.057, 0, 0.007, 12, up)
  }
  g.pipe(body, q(top, -l - 0.044), q(top, l + 0.044), 0.059, 14)
  g.pipe(nickel, q(1.156, -l), q(1.156, l), 0.044, 10)
}

// A moulded insulated backbone turns over the seat to exclude windblown
// snow. Two bent profiles define the actual inner and outer shell. Neither
// the overhead strip nor the grip rails extend beyond their attachment.
function carriage(g: Shell, x: number, z: number, l: number) {
  const p = (a: number, y: number, d: number): V => [x + a, y, z + d]
  const { edge, lid } = mould(g, p(0.041, 0, 0), 0.657, l + 0.064, 0.326)
  edge(basalt, [0.174, -0.017], [0.144, 0.079], [0.119, 0.116])
  edge(lamp, [0.124, 0.109], [0.117, 0.134])
  edge(nickel, [0.119, 0.132], [0.107, 0.152], [0.032, 0.171])
  edge(body, [0.036, 0.169], [0.023, 0.191], [0.041, 0.347], [0.049, 0.362], [0.089, 0.383])
  lid(slate, 0.089, 0.38)
  function contour(offset: number, f: number): V {
    // The lower near-vertical wall rolls over a circular shoulder into a
    // shallow eyebrow. The eyebrow rises gently to drain away from the seat.
    if (f < 0.398) return [0.452 + offset, 0.213 + (1.518 * f) / 0.398, 0]
    if (f < 0.632) {
      const t = ((f - 0.398) * Math.PI * 0.5) / 0.234,
        r = 0.523 + offset
      return [-0.071 + r * Math.cos(t), 1.731 + r * Math.sin(t), 0]
    }
    const u = (f - 0.632) / 0.368
    return [-0.071 - 1.087 * u, 2.254 + 0.117 * u * u + offset, 0]
  }
  function span(u: number) {
    return l - 0.151 * Math.sin(Math.PI * u) ** 2 - 0.039 * u
  }
  function lip(o: number, f: number, k: number, v = 0) {
    return add(p(0.0, 0.0, k * (span(f) - v)), contour(o, f))
  }
  patch(g, body, 47, 4, (u, v) => lip(0, u, 2 * v - 1))
  patch(g, enamel, 47, 4, (u, v) => lip(0.137, u, 2 * v - 1), true)
  patch(g, slate, 3, 17, (u, v) => lip(0.137 * u, 1, 2 * v - 1))
  for (const sign of both) {
    patch(g, body, 47, 3, (u, v) => lip(0.137 * v, u, sign), sign > 0)
    tube(
      g,
      nickel,
      42,
      9,
      (u) => lip(0.127, u, sign),
      () => 0.031,
    )
    tube(
      g,
      bronze,
      42,
      8,
      (u) => lip(0.014, u, sign),
      () => 0.024,
    )
    // Curved stays close the side against a crosswind without blocking
    // the central approach to either seat.
    const at = (u: number, v: number) => {
      const end = lip(0.074, 0.899 - 0.32 * u, sign, 0.089)
      const start = p(-0.412 + 0.78 * u, 0.291, sign * (l - 0.196))
      return add(add(mul(start, 1 - v), mul(end, v)), [
        -0.084 * Math.sin(v * Math.PI),
        0,
        0.111 * sign * Math.sin(v * Math.PI),
      ])
    }
    patch(g, mica, 18, 17, at)
    for (const i of [0, 1])
      tube(
        g,
        enamel,
        18,
        11,
        (v) => at(i, v),
        () => 0.053,
      )
    for (const i of [0.427, 0.616])
      tube(
        g,
        bronze,
        12,
        7,
        (u) => at(u, i),
        () => 0.012,
      )
    g.pipe(body, lip(0.064, 1, sign), lip(0.064, 1, sign, 0.131), 0.063, 13)
  }
  const half = l - 0.343
  const seat = half - 0.122
  // A warm hydronic channel sits beneath the slatted seat and vents
  // along the shoulder. Folded brackets carry the two grip rails.
  for (let j = 0; j < 7; j++) {
    const f = j / 6
    g.box(
      j % 4 === 1 ? teak : ash,
      p(-0.429 + 0.097 * j, 0.429 - 0.017 * Math.sin(f * Math.PI), 0),
      [0.092, 0.091, 2 * half],
      0.017,
    )
  }
  for (let j = 0; j < 7; j++) {
    const a = 0.188 + 0.018 * j
    g.box(j % 3 === 2 ? ash : teak, p(a, 0.518 + 0.091 * j, 0), [0.082, 0.084, 2 * half], 0.016)
  }
  const segments = l > 3 ? 4 : 2
  for (let j = 0; j <= segments; j++) {
    const d = ((j * 2) / segments - 1) * seat
    const arch = cubic(p(-0.398, 0.386, d), p(-0.353, 0.871, d), p(0.036, 0.659, d), p(0.229, 0.671, d))
    tube(g, nickel, 22, 11, arch, () => 0.0264)
    tube(
      g,
      bronze,
      18,
      12,
      (t) => arch(0.217 + 0.599 * t),
      (t) => 0.032 + 0.004 * Math.sin(t * Math.PI),
    )
    g.beam(slate, p(0.256, 0.376, d), p(0.397, 1.097, d), 0.087, 0.067, 0.012)
    g.pipe(slate, p(0.373, 1.076, d), p(0.471, 1.076, d), 0.047, 9)
    g.band(nickel, p(-0.398, 0.382, d), 0.051, 0.104, 0.048, 0, 0.006, 12, up)
  }
  g.box(gasket, p(0.387, 1.136, 0), [0.178, 0.125, 2 * half], 0.027)
  g.pipe(heat, p(0.311, 1.144, -seat), p(0.311, 1.144, seat), 0.012, 11)
  for (const h of [1.11, 1.17]) g.pipe(nickel, p(0.297, h, -seat), p(0.297, h, seat), 0.011, 10)
  for (const side of both) {
    g.box(body, p(0.297, 1.144, seat * side), [0.114, 0.126, 0.139], 0.021)
    g.pipe(body, p(-1.147, 2.427, 0), p(-1.147, 2.427, side * l), 0.091, 15)
    const at = p(-0.723, 2.295, side * 0.5 * half)
    g.box(gasket, at, [0.329, 0.087, half], 0.023)
    g.box(lamp, add(at, [0, -0.049, 0]), [0.27, 0.033, half - 0.135], 0.013)
  }
  // Heater return vents and a front access latch in reach of a technician.
  for (const side of both)
    for (let j = 0; j < 9; j++) {
      const d = side * (seat - 0.431 + 0.051 * j)
      g.box(gasket, p(-0.591, 0.268, d), [0.047, 0.087, 0.031], 0.008)
      g.box(bronze, p(-0.618, 0.281, d), [0.013, 0.087, 0.008], 0.002)
    }
}

export function shelter(g: Shell, garden: boolean) {
  if (garden) carriage(g, 8.776, 0.193, 3.73)
  else carriage(g, 4.749, -0.274, 2.174)
}
