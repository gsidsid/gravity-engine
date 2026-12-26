import {
  Shell,
  X,
  Y,
  Z,
  add,
  along,
  mul,
  sub,
  type Axes,
  type Coating,
  type V,
} from '../../vessel/geometry'
import { ash, both, bronze, cubic, gasket, lamp, nickel, pan, slate, tube, up } from './atelier'

type Fabric = (u: number, v: number, down: number) => V
const hinge: Axes = [Z, X, Y]

function pivot(g: Shell, p: V, metal: Coating) {
  g.band(metal, p, -0.136, 0.136, 0.107, 0, 0.013, 17, hinge)
  for (const s of both) {
    const face = add(p, [0, 0, s * 0.143])
    g.band(gasket, face, -0.013, 0.013, 0.083, 0, 0.003, 16, hinge)
    g.band(bronze, add(face, [0, 0, 0.014 * s]), -0.01, 0.01, 0.068, 0, 0.003, 16, hinge)
    g.band(nickel, add(face, [0, 0, 0.026 * s]), -0.009, 0.009, 0.038, 0, 0.002, 6, hinge)
  }
}

function tie(g: Shell, a: V, b: V) {
  const span = sub(b, a)
  const axes = along(a, b)
  const centre = add(a, mul(span, 0.548))
  g.pipe(nickel, a, b, 0.011, 7)
  g.band(bronze, centre, -0.146, 0.146, 0.0187, 0, 0.003, 10, axes)
  g.band(gasket, centre, -0.091, 0.091, 0.023, 0, 0.002, 10, axes)
  for (const s of both) {
    const lug = add(centre, mul(axes[0], s * 0.089))
    g.band(nickel, lug, -0.023, 0.023, 0.031, 0, 0.003, 6, axes)
  }
}

// Clevises transfer tension through the perimeter tube into the four
// compression feet. Intermediate hangers pick up the shaded front eave.
export function takeup(
  g: Shell,
  stock: Coating,
  x: number,
  w: number,
  l: number,
  h: number,
  roof: Fabric,
) {
  const front = x + w - 0.513
  for (const s of both) {
    const v = 0.5 + 0.459 * s
    const y = h + 0.135
    const a: V = [front, y, s * (l - 0.501)]
    const b = roof(0.943, v, -0.139)
    const c = roof(1, 0.5 + 0.35 * s, -0.068)
    pan(g, slate, [a[0], h, a[2]], 0.211, 0.206, 0.039, 0.071, 0.006)
    pan(g, nickel, [a[0], h + 0.038, a[2]], 0.178, 0.178, 0.026, 0.05, 0.004)
    for (const i of both)
      for (const j of both) {
        const p: V = [a[0] + i * 0.119, h + 0.062, a[2] + j * 0.116]
        g.band(gasket, p, 0, 0.009, 0.027, 0, 0.001, 11, up)
        g.band(bronze, p, 0.007, 0.024, 0.019, 0, 0.002, 6, up)
      }
    const leg = cubic(a, add(a, [-0.318, 0.832, 0]), add(b, [-0.246, -0.811, -0.18 * s]), b)
    tube(g, stock, 13, 11, leg, (t) => 0.068 + 0.049 * (1 - t) ** 3 + 0.024 * t ** 3)
    tube(
      g,
      bronze,
      10,
      6,
      (u) => add(leg(0.13 + 0.68 * u), [0.067, 0, 0]),
      () => 0.007,
    )
    tube(
      g,
      slate,
      3,
      12,
      (u) => leg(0.082 * u),
      (u) => 0.136 - 0.038 * u,
    )
    g.band(stock, a, -0.081, 0.046, 0.137, 0, 0.008, 15, up)
    g.band(bronze, a, 0.034, 0.052, 0.138, 0, 0.003, 15, up)
    const cut = leg(0.683)
    tube(
      g,
      nickel,
      7,
      9,
      cubic(cut, add(cut, [0.151, 0.184, 0]), add(c, [-0.121, -0.237, 0.188 * s]), c),
      (q) => 0.044 - 0.026 * q,
    )
    pivot(g, b, stock)
    const align = roof(0.617, 0.5 + 0.5 * s, -0.063)
    tie(g, leg(0.737), align)
    tie(g, leg(0.621), roof(1, 0.5 + 0.279 * s, -0.069))
    // The edge cable is held in a folded, reinforced hem. A second
    // narrow dark return masks the lamps from someone above the roof.
    tube(
      g,
      ash,
      16,
      8,
      (t) => roof(t, 0.5 + 0.497 * s, -0.116),
      (u) => 0.093 - 0.032 * u,
    )
    tube(
      g,
      stock,
      17,
      9,
      (t) => roof(t, 0.5 + 0.492 * s, -0.183),
      () => 0.039,
    )
    tube(
      g,
      bronze,
      17,
      6,
      (t) => roof(t, 0.5 + 0.486 * s, 0.003),
      () => 0.011,
    )
    for (let i = 0; i < 8; i++) {
      const u = (i + 0.5) / 8
      const lug = roof(u, 0.5 + 0.499 * s, -0.117)
      g.band(nickel, lug, -0.089, 0.089, 0.021, 0, 0.003, 10, hinge)
      g.band(stock, add(lug, [0, 0, 0.092 * s]), -0.012, 0.012, 0.017, 0, 0.002, 6, hinge)
    }
  }
  for (const end of [0, 1]) {
    tube(
      g,
      stock,
      22,
      12,
      (t) => roof(end, t, -0.153),
      () => 0.062,
    )
    tube(
      g,
      bronze,
      22,
      7,
      (t) => roof(end, t, -0.211),
      () => 0.022,
    )
    tube(
      g,
      lamp,
      22,
      7,
      (t) => roof(end, 0.109 + 0.782 * t, -0.229),
      () => 0.011,
    )
  }
}

export function access(g: Shell, x: number, h: number, length: number) {
  // A pedestrian turn-out at either side of the sloping trolley route.
  // Separate nosing, dim perimeter lights and grab rails keep the step
  // legible at night while preserving an unobstructed centre 1.96 m wide.
  for (const s of both) {
    const z = s * 2.445
    pan(g, slate, [x + 0.165, -0.006, z], 0.193, 0.936, h * 0.41, 0.139, 0.006)
    pan(g, ash, [x + 0.167, h * 0.36, z], 0.196, 0.962, h * 0.173, 0.142, 0.005)
    g.box(bronze, [x + 0.343, h * 0.531, z], [0.026, 0.009, 1.709], 0.003)
    g.box(lamp, [x + 0.359, h * 0.298, z], [0.012, 0.017, 1.659], 0.003)
    const z0 = 1.053 * s
    const post = (q: number): V => [x + (length - 0.24) * q + 0.061, h * (1 - q), z0]
    for (const q of [0.049, 0.911]) {
      const a = post(q)
      g.band(nickel, a, -0.057, 0.018, 0.066, 0, 0.003, 13, up)
      g.band(gasket, a, 0.015, 0.047, 0.044, 0, 0.004, 13, up)
      g.pipe(slate, a, add(a, [0, 0.887, 0]), 0.028, 10, 0.023)
      g.band(bronze, a, 0.761, 0.813, 0.031, 0, 0.003, 10, up)
    }
    const p = add(post(0.049), [0, 0.877, 0]),
      q = add(post(0.911), [0, 0.877, 0])
    g.pipe(nickel, p, q, 0.023, 10)
    g.pipe(ash, add(p, [0, 0.015, 0]), add(q, [0, 0.015, 0]), 0.029, 12)
    for (const end of both) {
      const a = end < 0 ? p : q
      const back = add(a, [0, -0.143, 0])
      tube(
        g,
        nickel,
        9,
        9,
        cubic(a, add(a, [end * 0.118, 0, 0]), add(back, [end * 0.118, 0, 0]), back),
        () => 0.023,
      )
    }
  }
}
