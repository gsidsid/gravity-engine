// Shared fasteners and plate stock for equipment hung over public ways.
// Positions are metres in the receiving bay. Every pin, shoulder and
// retaining washer is dimensioned from a common centreline.
import {
  X,
  Y,
  Z,
  add,
  along,
  cross,
  mul,
  sub,
  unit,
  type Axes,
  type Shell,
  type V,
  type Coating,
} from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { socketHead, steel, carbon, seal, tau, coordinate } from '../form.ts'

export const down: Axes = [[0, -1, 0], X, Z]
export const aft: Axes = [[0, 0, -1], [-1, 0, 0], Y]
export const left: Axes = [[-1, 0, 0], Y, [0, 0, -1]]
export const heat = metal.turned(0x87664d)
export const dog = metal.satin(0x5b6466)
export const charcoal = metal.carbon(0x25282a)
export const mill = metal.turned(0x9d9c93)
export const tar = metal.elastic(0x222125)
export const loom = metal.cord(0x242628)
export const enamel = metal.enamel(0x465451)
export const primer = metal.enamel(0x865336)
export const zinc = metal.satin(0x717576)
export const lettering = metal.grit(0xbcb6a4)
export const oxide = metal.grit(0x614b3c)
export const cloth = metal.cord(0x3e3b38)
export const ivory = metal.ceramic(0xaeaaa0)
export const warm = metal.optic(0xf5b16c)
export const cold = metal.optic(0x82b8b4)
export const bronze = metal.satin(0x896e51)
export const red = metal.enamel(0x793e30)

export function polar(o: V, axis: Axes, d: number, angle: number, radius: number) {
  return coordinate(o, axis, d, radius * Math.cos(angle), radius * Math.sin(angle))
}

// Cross-drilled washer around a fixed stud. Situate the seat a little
// inside the parent plate to leave a tight join in both detail modes.
export function nut(g: Shell, p: V, axis: Axes, r: number, fine: boolean, stock = mill) {
  if (!fine) {
    g.band(stock, p, -0.23 * r, 0.66 * r, r, 0, 0, 6, axis)
    return
  }
  g.band(dog, p, -0.14 * r, 0.18 * r, 1.12 * r, 0, r * 0.062, 14, axis)
  g.turn(
    stock,
    p,
    [
      [0.109 * r, 0],
      [0.109 * r, 0.87 * r],
      [0.2 * r, 0.97 * r],
      [0.694 * r, 0.97 * r],
      [0.775 * r, 0.86 * r],
      [0.775 * r, 0.51 * r],
      [0.603 * r, 0.51 * r],
      [0.603 * r, 0],
    ],
    6,
    axis,
    0,
    tau,
    true,
  )
  g.band(charcoal, p, 0.48 * r, 0.909 * r, 0.437 * r, 0, 0.043 * r, 12, axis)
}

export function boltRing(
  g: Shell,
  p: V,
  axis: Axes,
  z: number,
  pitchRadius: number,
  count: number,
  r: number,
  phase = 0,
  stock: Coating = steel,
) {
  for (let i = 0; i < count; i++)
    socketHead(g, polar(p, axis, z, ((i + phase) * tau) / count, pitchRadius), axis[0], r, stock)
}

// A pivot seen from its exposed face. The outboard plate covers the
// plain-bearing seat. The bolt ends stand proud of a recessed dust shield.
export function kingpin(g: Shell, p: V, axis: Axes, r: number, fine: boolean, stock = zinc) {
  if (!fine) {
    g.band(stock, p, -0.19 * r, 0.156 * r, 1.013 * r, 0, 0, 9, axis)
    g.band(carbon, p, 0.145 * r, 0.231 * r, 0.542 * r, 0, 0, 8, axis)
    nut(g, add(p, mul(axis[0], r * 0.224)), axis, r * 0.344, false)
    return
  }
  const n = 32
  const rim = (m: Coating, profile: [number, number][]) =>
    g.turn(
      m,
      p,
      profile.map(([d, q]) => [d * r, q * r]),
      n,
      axis,
    )
  rim(seal, [
    [-0.18, 0],
    [-0.18, 0.972],
    [-0.06, 1.034],
    [0.034, 1.034],
    [0.056, 0.89],
    [0.056, 0],
  ])
  rim(stock, [
    [-0.03, 0.516],
    [-0.04, 0.91],
    [0.022, 0.991],
    [0.122, 0.99],
    [0.204, 0.899],
    [0.204, 0.571],
    [0.151, 0.533],
    [0.131, 0.486],
    [0.131, 0],
  ])
  rim(carbon, [
    [0.104, 0],
    [0.119, 0.525],
    [0.161, 0.54],
    [0.206, 0.51],
    [0.226, 0.42],
    [0.226, 0],
  ])
  nut(g, add(p, mul(axis[0], r * 0.224)), axis, r * 0.344, fine)
  if (fine) boltRing(g, p, axis, 0.204 * r, 0.75 * r, 6, 0.079 * r, 0.15)
}

// Hot-rolled I section with a dark recessed web, a welded bottom flange
// and a machined upper bearing surface. Hold the strong axis parallel to
// the supplied direction even on sloping and skewed runs.
export function joist(
  g: Shell,
  stock: Coating,
  a: V,
  b: V,
  depth: number,
  width: number,
  t: number,
  up: V = Y,
) {
  const d = sub(b, a),
    span = Math.hypot(...d),
    v = unit(d),
    edge = unit(cross(v, up))
  const axis: Axes = [v, cross(edge, v), edge]
  const mid = add(a, mul(d, 0.5))
  g.box(stock, mid, [span, depth - 1.3 * t, t], t * 0.11, axis)
  for (const s of [-1, 1])
    g.box(
      stock,
      add(mid, mul(axis[1], (depth - t) * 0.5 * s)),
      [span - 0.001, t, width],
      t * 0.145,
      axis,
    )
}

// Full-thickness split guard. Return the outside and inside arcs on
// themselves and cap only the two ends. Each radial fin has daylight
// around it. The shape stays open in coarse mode.
export function sector(
  g: Shell,
  m: Coating,
  o: V,
  axis: Axes,
  from: number,
  to: number,
  inner: number,
  outer: number,
  a: number,
  b: number,
  steps: number,
) {
  g.turn(
    m,
    o,
    [
      [from, inner],
      [from, outer],
      [to, outer],
      [to, inner],
    ],
    steps,
    axis,
    a,
    b,
  )
  // g.turn closes the radial cuts. Add the bore separately to avoid a
  // repeated vertex in the end fan.
  for (let j = 0; j < steps; j++) {
    const u = a + ((b - a) * j) / steps,
      v = a + ((b - a) * (j + 1)) / steps
    const p = polar(o, axis, from, u, inner),
      q = polar(o, axis, from, v, inner)
    const r = polar(o, axis, to, v, inner),
      s = polar(o, axis, to, u, inner)
    g.face([p, q, r, s], m, sub(coordinate(o, axis, from, 0, 0), p))
  }
}

// The exposed chrome rod enters the gland rather than passing through
// the barrel cap. Stops at both ends attach the link to the carrier.
export function ram(g: Shell, a: V, b: V, r: number, m: Coating, fine: boolean) {
  const l = Math.hypot(...sub(b, a)),
    axis = along(a, b),
    n = fine ? 20 : 7
  const u = (t: number) => add(a, mul(axis[0], l * t))
  g.pipe(m, a, u(0.646), r, n)
  g.pipe(mill, u(0.592), b, r * 0.513, n)
  g.band(charcoal, a, l * 0.571, l * 0.683, r * 1.09, r * 0.504, 0.037 * r, n, axis)
  g.band(mill, a, l * 0.619, l * 0.659, r * 1.146, r * 0.97, 0.036 * r, n, axis)
  g.band(zinc, a, l * 0.016, l * 0.101, r * 1.071, r * 0.87, 0.059 * r, n, axis)
  if (fine) {
    g.band(heat, a, 0.677 * l, 0.698 * l, r * 0.824, r * 0.49, r * 0.046, n, axis)
    g.band(tar, a, 0.698 * l, 0.718 * l, r * 0.655, r * 0.451, r * 0.045, n, axis)
  }
}
