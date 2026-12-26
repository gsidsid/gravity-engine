import { type Works, coat } from '../port/kit'
import { type V, Y } from '../vessel/geometry'

// Each shop process has a distinct roughness and wear response in resurfacing.ts.
// These UV values are in a spare part of the first white atlas cell.
export const finish = {
  plate: -24,
  vitreous: -25,
  extrusion: -26,
  machined: -27,
  paint: -28,
  nonslip: -29,
  drainage: -30,
  refractory: -31,
  guide: -32,
  thermal: -33,
  optic: -34,
  edge: -35,
  mooring: -36,
  carrier: -37,
  signal: -38,
}
export const stock = {
  cement: 0x878882,
  mineral: 0x676863,
  ebonite: 0x151b20,
  gap: 0x0b0e0f,
  satin: 0x899191,
  casing: 0xbdc0b6,
  alloy: 0x556067,
  bronze: 0x98755c,
  ceramic: 0x5e6466,
  shell: 0x32464c,
  deep: 0x20333b,
  safety: 0xd28936,
  quartz: 0xe1ddcc,
  coolant: 0x297477,
}

export const sides = [-1, 1]
export type Ring = [halfWidth: number, halfDepth: number, bevel: number, y: number]

/** Beveled rectangle centered in XZ. A rectangular outline still has eight
 * nodes so each corner can transition independently into a chamfer. */
export function polygon(x: number, z: number, [a, b, c, y]: Ring): V[] {
  return [
    [x - a + c, y, z + b],
    [x + a - c, y, z + b],
    [x + a, y, z + b - c],
    [x + a, y, z - b + c],
    [x + a - c, y, z - b],
    [x - a + c, y, z - b],
    [x - a, y, z - b + c],
    [x - a, y, z + b - c],
  ]
}

/** Constant-section reveals and gasket seats. Neither pass fills the aperture. */
export function frame(g: Works, color: number, x: number, z: number, outer: Ring, inner: Ring) {
  const p = polygon(x, z, outer),
    q = polygon(x, z, inner)
  for (let j = 0; j < 8; j++) {
    const next = (j + 1) % 8
    const normal: V = [
      (p[j][0] + p[next][0] - 2 * x) * Math.sign(inner[3] - outer[3]),
      1,
      (p[j][2] + p[next][2] - 2 * z) * Math.sign(inner[3] - outer[3]),
    ]
    const points = [p[j], p[next], q[next], q[j]]
    if (!outer[2] && j % 2) points.splice(1, 1)
    if (!inner[2] && j % 2) points.pop()
    if (points.length >= 3) g.g.face(points, coat(color), normal)
  }
}
export function plate(g: Works, color: number, y: number, x: number, z: number, a: number, b: number) {
  g.g.face(
    [
      [x - a, y, z - b],
      [x + a, y, z - b],
      [x + a, y, z + b],
      [x - a, y, z + b],
    ],
    coat(color),
    Y,
  )
}

/** Finish is baked into the existing metal draw. Hardware uses the stock
 * optical and shadow passes at both LODs. */
export function clad(g: Works, kind: number, draw: () => void, u = 0.09) {
  g.articulated(kind, draw, u)
}
