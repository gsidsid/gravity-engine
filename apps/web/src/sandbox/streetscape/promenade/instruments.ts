import { Shell, X, tau, add, type Coating, type V } from '../../vessel/geometry'
import {
  ash,
  both,
  bronze,
  ceramic,
  cubic,
  gasket,
  lacquer,
  nickel,
  pan,
  slate,
  tube,
  up,
} from './atelier'
import { mould } from './edging'

const stamp: Coating = [0xf7ecd0, 0.283, 7]
const needle: Coating = [0xb04327, 0.384, 0]
const steel: Coating = [0xd2cebd, 0.242, 1]
type Coordinates = (x: number, y: number, z: number) => V

// The manometers, serial and jars read from a single printed plate. Use
// true face coordinates on the discs to avoid a clipped square outside
// the watch glass. Origin on an east-facing plate is its upper left.
function print(
  g: Shell,
  p: V,
  w: number,
  h: number,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const index = g.pos.length / 3
  for (const v of [0, 1])
    for (const u of [0, 1])
      g.vertex(
        add(p, [0, h * (0.5 - v), w * (0.5 - u)]),
        X,
        stamp,
        (x + u * width) / 1024,
        (y + v * height) / 1024,
      )
  g.idx.push(index, index + 1, index + 2, index + 2, index + 1, index + 3)
}

export function label(g: Shell, p: V, j: number) {
  g.box(ceramic, p, [0.008, 0.075, 0.062], 0.003)
  print(g, add(p, [0.0043, 0, 0]), 0.055, 0.071, j * 113 + 1, 661, 109, 142)
}

function gauge(g: Shell, a: Coordinates, s: number) {
  const left = s === 1,
    z = 0.126 * s
  const o = a(0.226, 0.272, z)
  g.turn(
    gasket,
    o,
    [
      [0, 0.068],
      [0.008, 0.069],
      [0.013, 0.064],
      [0.019, 0.049],
    ],
    34,
  )
  g.turn(
    nickel,
    o,
    [
      [0.009, 0.062],
      [0.01, 0.066],
      [0.018, 0.066],
      [0.023, 0.062],
      [0.027, 0.061],
      [0.029, 0.059],
      [0.029, 0.054],
      [0.028, 0.052],
      [0.022, 0.051],
      [0.018, 0.051],
    ],
    36,
  )
  g.band(bronze, o, 0.024, 0.027, 0.061, 0.058, 0.0007, 36)
  g.band(gasket, o, 0.019, 0.022, 0.052, 0.048, 0.0008, 36)
  const face = add(o, [0.0204, 0, 0])
  const x = left ? 0.25 : 0.75
  const center = g.vertex(face, X, stamp, x, 0.25)
  for (let j = 0; j < 38; j++) {
    const t = (tau * j) / 38,
      dx = Math.sin(t),
      dy = Math.cos(t)
    const i = g.vertex(
      add(face, [0, 0.0492 * dy, -0.0492 * dx]),
      X,
      stamp,
      x + 0.244 * dx,
      0.25 - 0.244 * dy,
    )
    g.idx.push(center, i, center + 1 + ((j + 1) % 38))
  }
  const angle = -0.352 * s
  const tip = (r: number) => add(o, [0.0226, Math.cos(angle) * r, -Math.sin(angle) * r])
  g.pipe(needle, tip(-0.01), tip(0.039), 0.00141, 8, 0.00072)
  g.band(slate, o, 0.021, 0.024, 0.0051, 0, 0.0005, 14)
  g.band(bronze, o, 0.023, 0.025, 0.0031, 0, 0.0005, 14)
  // The two LCDs are recessed below the gauge bezels.
  g.box(steel, a(0.232, 0.178, z), [0.014, 0.044, 0.097], 0.006)
  g.box(gasket, a(0.239, 0.178, z), [0.007, 0.039, 0.089], 0.002)
  print(g, a(0.2428, 0.178, z), 0.0812, 0.0324, left ? 2 : 514, 816, 508, 204)
}

function head(g: Shell, a: Coordinates, s: number) {
  const z = 0.129 * s
  g.box(nickel, a(-0.108, 0.381, z), [0.186, 0.092, 0.149], 0.021)
  g.band(slate, a(-0.146, 0, z), 0.278, 0.347, 0.059, 0, 0.006, 21, up)
  g.band(nickel, a(-0.146, 0, z), 0.273, 0.306, 0.062, 0, 0.003, 23, up)
  g.band(gasket, a(-0.146, 0, z), 0.248, 0.281, 0.038, 0, 0.004, 21, up)
  g.pipe(slate, a(-0.146, 0.299, z), a(-0.305, 0.294, z + s * 0.026), 0.014, 12, 0.023)
  const pipe = cubic(
    a(-0.084, 0.316, 0.231 * s),
    a(-0.186, 0.313, 0.244 * s),
    a(-0.235, 0.218, 0.237 * s),
    a(-0.191, 0.128, 0.232 * s),
  )
  tube(g, nickel, 13, 8, pipe, () => 0.009)
  tube(
    g,
    gasket,
    7,
    9,
    (u) => pipe(0.291 + 0.311 * u),
    () => 0.012,
  )
}

function cabinet(g: Shell, o: V, a: Coordinates) {
  // Constant-radius corners continue around the insulated boiler. The
  // rear cowl clears two 80 mm cups on the pull-out drainboard.
  const body = mould(g, a(0.104, 0, 0), 0.128, 0.296, 0.079)
  body.edge(nickel, [0.031, 0.063], [0.013, 0.076], [0.009, 0.081])
  body.edge(
    lacquer,
    [0.009, 0.079],
    [0.005, 0.087],
    [0.002, 0.096],
    [0, 0.123],
    [0, 0.344],
    [0.001, 0.36],
    [0.004, 0.371],
    [0.011, 0.391],
    [0.023, 0.412],
    [0.039, 0.426],
    [0.059, 0.432],
  )
  body.lid(lacquer, 0.058, 0.431)
  const hood = mould(g, add(o, [-0.054, 0, 0]), 0.123, 0.292, 0.081)
  hood.edge(
    lacquer,
    [0.016, 0.328],
    [0.008, 0.331],
    [0.001, 0.343],
    [0, 0.382],
    [0.006, 0.401],
    [0.016, 0.414],
    [0.034, 0.424],
    [0.049, 0.431],
  )
  hood.lid(lacquer, 0.049, 0.431)
  const lid = mould(g, a(0.024, 0, 0), 0.173, 0.272, 0.059)
  lid.edge(gasket, [0.011, 0.426], [0, 0.432], [0.006, 0.439])
  lid.edge(bronze, [0.007, 0.438], [0.008, 0.447], [0.013, 0.451], [0.022, 0.454], [0.027, 0.447])
  lid.lid(slate, 0.026, 0.448)
  for (let j = -4; j <= 4; j++) g.box(steel, a(0.024, 0.452, 0.052 * j), [0.267, 0.009, 0.008], 0.003)
  tube(
    g,
    nickel,
    10,
    9,
    (v) => a(0.222, 0.38, (v - 0.5) * 0.414),
    () => 0.0033,
  )
  // Cast brass plate with recessed fasteners and darkened edge.
  g.box(gasket, a(0.231, 0.122, 0), [0.008, 0.057, 0.378], 0.003)
  g.box(bronze, a(0.235, 0.122, 0), [0.007, 0.055, 0.373], 0.003)
  print(g, a(0.2389, 0.122, 0), 0.369, 0.0514, 1, 513, 1022, 141)
  for (const s of both) {
    g.band(nickel, a(0.238, 0.122, s * 0.166), 0, 0.003, 0.0048, 0, 0.0006, 8)
    const z = 0.296 * s
    g.box(slate, a(0.101, 0.254, z), [0.082, 0.161, 0.009], 0.004)
    for (let j = -4; j <= 4; j++) {
      const y = 0.253 + j * 0.016
      g.beam(nickel, a(0.064, y, z + 0.006 * s), a(0.138, y, z + 0.006 * s), 0.006, 0.008, 0.002)
    }
    g.box(ash, a(0.101, 0.132, z), [0.084, 0.021, 0.013], 0.006)
  }
}

export function machine(g: Shell) {
  const base: V = [-7.816, 1.22, 0.601]
  const a = (x: number, y: number, z: number) => add(base, [x, y, z])
  for (const s of both)
    for (const t of both) g.band(gasket, a(0.173 * s, 0, 0.204 * t), 0, 0.039, 0.022, 0, 0.004, 16, up)
  pan(g, nickel, a(0, 0.031, 0), 0.247, 0.292, 0.038, 0.049, 0.006)
  pan(g, gasket, a(-0.121, 0.066, 0), 0.123, 0.26, 0.016, 0.042, 0.003)
  for (let i = -6; i <= 6; i++) g.box(nickel, a(-0.121, 0.084, 0.034 * i), [0.219, 0.009, 0.012], 0.003)
  cabinet(g, base, a)
  for (const s of both) {
    gauge(g, a, s)
    head(g, a, s)
  }
}
