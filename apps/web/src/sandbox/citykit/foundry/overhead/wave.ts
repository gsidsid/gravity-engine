// The acoustic datum is normal to the diaphragm. Use the same frame for
// the suspension ring, the moving piston, the gasket and the safety grid.
import { add, cross, mul, type V, type Shell, type Coating, type Axes } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { carbon, coordinate, seal, tau } from '../form.ts'
import { boltRing, charcoal, dog, heat, mill } from './hardware.ts'

export const soundMount = (s: number): V => [s * 1.944, 7.22, -0.051]
export function focus(yaw: number, dip: number): Axes {
  const n: V = [Math.sin(yaw) * Math.cos(dip), -Math.sin(dip), Math.cos(yaw) * Math.cos(dip)]
  const x: V = [Math.cos(yaw), 0, -Math.sin(yaw)]
  return [n, x, cross(n, x)]
}

const cloth = metal.elastic(0x2e3032)
const graphite = metal.carbon(0x43474a)
export function piston(g: Shell, p: V, axis: Axes, r: number, fine: boolean, grid = true) {
  const n = fine ? 36 : 11
  const contour = (stock: Coating, profile: [number, number][]) =>
    g.turn(
      stock,
      p,
      profile.map(([z, d]) => [r * z, r * d]),
      n,
      axis,
    )
  contour(carbon, [
    [-0.411, 0],
    [-0.411, 0.34],
    [-0.373, 0.46],
    [-0.202, 0.913],
    [-0.044, 0.976],
    [0.048, 0.975],
    [0.081, 0.928],
    [0.053, 0.88],
    [-0.189, 0.731],
    [-0.37, 0.176],
    [-0.37, 0],
  ])
  contour(cloth, [
    [-0.17, 0.18],
    [-0.189, 0.202],
    [-0.181, 0.248],
    [-0.137, 0.31],
    [-0.047, 0.514],
    [-0.008, 0.738],
    [0.073, 0.788],
    [0.074, 0.822],
    [0.008, 0.888],
    [-0.016, 0.929],
  ])
  contour(seal, [
    [0.044, 0.733],
    [0.081, 0.75],
    [0.117, 0.788],
    [0.126, 0.836],
    [0.119, 0.864],
    [0.079, 0.893],
    [0.038, 0.896],
    [0.026, 0.866],
    [0.031, 0.828],
    [0.022, 0.782],
    [0.044, 0.733],
  ])
  contour(graphite, [
    [-0.263, 0],
    [-0.25, 0.204],
    [-0.147, 0.272],
    [-0.091, 0.234],
    [-0.037, 0.149],
    [-0.021, 0.077],
    [-0.018, 0],
  ])
  contour(dog, [
    [0.018, 0.887],
    [0.018, 0.991],
    [0.047, 1.029],
    [0.125, 1.027],
    [0.134, 0.957],
    [0.134, 0.898],
    [0.018, 0.887],
  ])
  if (fine) {
    boltRing(g, p, axis, r * 0.134, r * 0.96, 10, 0.034 * r, 0.243, mill)
    contour(charcoal, [
      [0.021, 0.968],
      [0.038, 1.036],
      [0.057, 1.034],
      [0.062, 0.996],
    ])
    contour(heat, [
      [-0.084, 0.199],
      [-0.063, 0.201],
      [-0.069, 0.22],
      [-0.089, 0.246],
      [-0.084, 0.199],
    ])
  }
  if (!grid) return
  const count = fine ? 14 : 6
  for (let i = 0; i < count; i++) {
    const y = (i / (count - 1) - 0.5) * 1.716 * r,
      w = Math.sqrt((r * 0.946) ** 2 - y * y)
    const a = coordinate(p, axis, 0.136 * r, -w, y),
      b = coordinate(p, axis, 0.136 * r, w, y)
    // Rounded back of the bar meets the upright at both ends.
    g.pipe(i === 1 ? dog : charcoal, a, b, r * (fine ? 0.012 : 0.021), fine ? 9 : 5)
  }
  if (!fine) return
  const u = add(p, mul(axis[0], 0.14 * r))
  for (let k = 0; k < 4; k++) {
    const t = (tau * k) / 8 + 0.215
    const x = 0.949 * r * Math.sin(t),
      y = 0.949 * r * Math.cos(t)
    g.pipe(
      charcoal,
      coordinate(u, axis, 0.008 * r, x, y),
      coordinate(u, axis, 0.008 * r, -x, -y),
      0.008 * r,
      8,
    )
  }
}
