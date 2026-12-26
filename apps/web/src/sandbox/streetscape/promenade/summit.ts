import { Shell, X, add, mul, tilt, type Coating, type V } from '../../vessel/geometry'
import { suit } from '../suits'
import {
  ash,
  basalt,
  both,
  bronze,
  ceramic,
  cubic,
  enamel,
  gasket,
  lacquer,
  lamp,
  nickel,
  pan,
  slate,
  tube,
  up,
} from './atelier'
import { machine, label } from './instruments'
import { mould } from './edging'

const menu: Coating = [0xffffff, 0.283, 18]
const dial: Coating = [0xc2e9d1, 0.36, 4]
const tea: Coating = [0x77503a, 0.277, 13]
const floor = 0.158

// Stone-top pass and a return shelf. The screen is recessed within its
// snap frame, the rear face carries a separate narrow heat sink.
function menuBoard(g: Shell) {
  const z = -0.707,
    y = 1.797,
    x = -7.652
  g.band(slate, [x, 0, z], 1.217, 1.393, 0.043, 0, 0.008, 14, up)
  g.band(bronze, [x, 0, z], 1.207, 1.251, 0.072, 0, 0.005, 14, up)
  g.loft(
    slate,
    [
      [-0.081, 0.376, 0.182, 0.027],
      [-0.054, 0.443, 0.242, 0.036],
      [0.017, 0.443, 0.242, 0.036],
      [0.029, 0.436, 0.236, 0.028],
    ],
    [x, y, z],
  )
  g.box(bronze, [x + 0.031, y, z], [0.016, 0.847, 0.459], 0.006)
  g.box(gasket, [x + 0.041, y, z], [0.015, 0.839, 0.451], 0.004)
  g.face(
    [
      [x + 0.05, y + 0.396, z + 0.22],
      [x + 0.05, y + 0.396, z - 0.22],
      [x + 0.05, y - 0.396, z - 0.22],
      [x + 0.05, y - 0.396, z + 0.22],
    ],
    menu,
    X,
    undefined,
    0,
  )
  for (let i = -6; i <= 6; i++)
    g.box(gasket, [x - 0.083, y, z + 0.023 * i], [0.017, 0.516, 0.008], 0.003)
  g.box(lamp, [x + 0.051, y - 0.408, z + 0.145], [0.006, 0.008, 0.071], 0.002)
}

function stack(g: Shell, base: V, n: number) {
  for (let j = 0; j < n; j++) {
    const p = add(base, [0, 0.038 * j, 0])
    g.turn(
      j % 2 ? ceramic : enamel,
      p,
      [
        [0, 0],
        [0, 0.031],
        [0.007, 0.033],
        [0.103, 0.046],
        [0.113, 0.048],
        [0.116, 0.046],
        [0.116, 0.043],
        [0.088, 0.042],
        [0.088, 0],
      ],
      15,
      up,
    )
    g.band(lacquer, p, 0.057, 0.089, 0.045, 0.039, 0.001, 17, up)
  }
}

// The terminal folds up from the till toward a standing guest. Its
// support is below the display, beyond the cup stack and the queue lamp.
function reader(g: Shell) {
  const x = -7.631,
    z = -0.299
  const center: V = [x, 1.339, z]
  const basis = tilt(0.889)
  const p = (a: number, b: number, d: number): V =>
    add(add(add(center, mul(basis[0], a)), mul(basis[1], b)), [0, 0, d])
  pan(g, gasket, [x, 1.22, z], 0.073, 0.066, 0.009, 0.021, 0.003)
  pan(g, nickel, [x, 1.228, z], 0.067, 0.061, 0.019, 0.027, 0.006)
  g.band(gasket, [x, 1.243, z], 0, 0.088, 0.029, 0, 0.003, 12, up)
  g.pipe(slate, p(-0.022, -0.011, -0.06), p(-0.022, -0.011, 0.06), 0.023, 12)
  g.loft(
    lacquer,
    [
      [-0.021, 0.061, 0.046, 0.013],
      [-0.011, 0.094, 0.069, 0.016],
      [0.013, 0.094, 0.069, 0.016],
      [0.018, 0.089, 0.063, 0.011],
    ],
    center,
    basis,
  )
  g.box(gasket, p(0.018, 0, 0), [0.006, 0.169, 0.116], 0.002, basis)
  g.box(dial, p(0.022, -0.066, 0.0), [0.002, 0.003, 0.053], 0.001, basis)
  // Three etched arcs and a brass fiducial under the optical window.
  const origin = p(0.022, 0.014, 0.021)
  for (const r of [0.012, 0.021, 0.03]) {
    tube(
      g,
      dial,
      14,
      5,
      (u) => {
        const t = 1.916 * (u - 0.5)
        return add(add(origin, mul(basis[1], r * Math.sin(t))), [0, 0, -r * Math.cos(t)])
      },
      () => 0.00091,
    )
  }
  g.band(bronze, p(0, 0.014, 0.021), 0.022, 0.024, 0.004, 0, 0.0005, 11, basis)
  for (let j = 0; j < 4; j++) {
    const t = 0.014 * (j - 1.5)
    g.box(j < 2 ? dial : bronze, p(0.023, -0.052, t), [0.002, 0.006, 0.009], 0.0007, basis)
  }
  tube(
    g,
    gasket,
    15,
    6,
    cubic(
      p(-0.024, 0.021, 0.047),
      [x - 0.118, 1.257, z + 0.072],
      [x - 0.102, 1.246, z + 0.071],
      [x - 0.074, 1.22, z - 0.041],
    ),
    () => 0.004,
  )
}

function cabinet(g: Shell) {
  const x = -7.814,
    body: V = [x, floor, 0]
  const { edge, lid } = mould(g, body, 0.314, 1.112, 0.177)
  edge(gasket, [0.117, 0], [0.117, 0.058], [0.091, 0.079])
  edge(bronze, [0.091, 0.077], [0.086, 0.097])
  edge(basalt, [0.083, 0.096], [0.06, 0.113], [0.061, 0.907])
  edge(ash, [0.06, 0.903], [0.033, 0.932], [0.03, 0.967])
  edge(lamp, [0.033, 0.964], [0.026, 0.983])
  edge(gasket, [0.024, 0.981], [0.024, 0.992])
  edge(ash, [0.017, 0.989], [0.008, 0.996], [0, 1.034], [0.004, 1.052], [0.021, 1.062])
  lid(ash, 0.021, 1.062)
  for (let j = -11; j <= 11; j++) {
    const z = 0.079 * j
    g.box(j % 3 === 0 ? slate : lacquer, [x + 0.257, 0.729, z], [0.021, 0.751, 0.062], 0.006)
  }
  for (const s of both) {
    g.box(bronze, [x + 0.259, 0.718, 0.91 * s], [0.023, 0.776, 0.029], 0.007)
    g.box(teal, [x + 0.268, 0.729, 0.816 * s], [0.019, 0.738, 0.039], 0.004)
  }
  // Warming rack and card reader. Its operator stands in the 1 m
  // void behind the pass with 210 mm clear to the return rail.
  pan(g, nickel, [x - 0.158, 1.22, -0.097], 0.138, 0.288, 0.011, 0.041, 0.002)
  for (let j = -7; j <= 7; j++)
    g.box(gasket, [x - 0.16, 1.234, -0.097 + 0.035 * j], [0.234, 0.007, 0.016], 0.002)
  stack(g, [x, 1.22, -0.34], 3)
  stack(g, [x - 0.15, 1.22, -0.633], 5)
  g.turn(
    ceramic,
    [x - 0.127, 1.235, -0.086],
    [
      [0, 0],
      [0, 0.034],
      [0.013, 0.037],
      [0.097, 0.044],
      [0.097, 0.04],
      [0.046, 0.036],
    ],
    19,
    up,
  )
  g.band(tea, [x - 0.127, 1.235, -0.086], 0.091, 0.093, 0.04, 0, 0.001, 16, up)
  const back = -8.986
  for (const z of [-1.019, 1.019]) {
    pan(g, bronze, [back, floor, z], 0.131, 0.132, 0.127, 0.031)
    g.box(slate, [back, 1.45, z], [0.127, 2.409, 0.106], 0.013)
    g.box(nickel, [back + 0.071, 1.63, z], [0.017, 1.94, 0.037], 0.005)
    g.beam(gasket, [back, 2.161, z], [back + 0.744, 2.621, z], 0.053, 0.058, 0.007)
  }
  for (const h of [1.301, 2.022]) {
    g.box(ash, [back + 0.092, h, 0], [0.297, 0.067, 2.104], 0.012)
    g.box(lamp, [back + 0.221, h - 0.034, 0], [0.033, 0.014, 1.881], 0.003)
  }
  for (let j = -4; j <= 4; j++) {
    const p: V = [back + 0.085, 2.056, j * 0.202]
    g.band(j % 2 ? teal : ceramic, p, 0, 0.154, 0.071, 0, 0.011, 19, up)
    g.band(bronze, p, 0.145, 0.178, 0.073, 0, 0.006, 19, up)
    label(g, add(p, [0.071, 0.071, 0]), j + 4)
  }
  g.loft(
    teal,
    [
      [2.57, 0.514, 1.16, 0.144],
      [2.586, 0.553, 1.203, 0.144],
      [2.714, 0.553, 1.203, 0.144],
      [2.756, 0.514, 1.157, 0.143],
    ],
    [-8.632, 0, 0],
    up,
  )
  g.box(lamp, [-8.206, 2.565, 0], [0.083, 0.022, 2.079], 0.005)
  g.box(bronze, [-8.073, 2.648, 0], [0.021, 0.072, 2.014], 0.004)
}
const teal: Coating = [0x18453e, 0.471, 0]

export const attendant: V = [-8.491, floor, -0.059]
export const customer: V = [-7.432, floor, 2.162]

function move(g: Shell, base: V, angle: number, guest: boolean) {
  const begin = g.pos.length
  suit(guest ? 'reader' : 'attendant', g, guest ? -0.052 : 0)
  const c = Math.cos(angle),
    s = Math.sin(angle)
  for (let i = begin; i < g.pos.length; i += 3) {
    const x = g.pos[i],
      z = g.pos[i + 2],
      u = g.norm[i],
      v = g.norm[i + 2]
    g.pos[i] = base[0] + x * c + z * s
    g.pos[i + 1] += base[1]
    g.pos[i + 2] = base[2] - x * s + z * c
    g.norm[i] = u * c + v * s
    g.norm[i + 2] = v * c - u * s
  }
}

export function coffee(g: Shell, identity: (tag: number) => void) {
  cabinet(g)
  machine(g)
  reader(g)
  menuBoard(g)
  identity(20)
  move(g, attendant, -Math.PI / 2 - 0.053, false)
  identity(30)
  move(g, customer, -Math.PI / 2 + 0.064, true)
  identity(0)
}
