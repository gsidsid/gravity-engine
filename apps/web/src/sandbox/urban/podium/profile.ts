// Buildings, bridges and pavement all use the same station coordinates.
// A below-grade pier ends exactly where the shallow street deck begins.
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, type Coating, Y } from '../../vessel/geometry'
import { stock } from '../terminal/profiles'

export const sides = [-1, 1]
export const down: V = [0, -1, 0]
export const lining = metal.carbon(0x30383b)
export const weather = metal.satin(0x74797b)
export const asphalt = metal.grit(0x484b4a)
export const datum = -8.4
export const soffit = -1.52

// Occupancy sets the depth of the concourse and which face opens out. Keep
// all the structural spans rational, particularly at the four through routes.
const blocks = [
  { x: 78, half: 54, gap: 21, shoulder: 8, rake: 7, street: 77, step: 6 }, // maisonettes
  { x: 91, half: 59, gap: 29, shoulder: 14, rake: 13, street: 73, step: -4 }, // transfer hall
  { x: 99, half: 52, gap: 24, shoulder: 10, rake: 9, street: 79, step: -9 }, // exchange
  { x: 87, half: 66, gap: 17, shoulder: 6, rake: 4, street: 71, step: 4 }, // workshops
]

export function ward(g: Works, use: number, theme: PortTheme) {
  const polar = theme === 'ice',
    dry = theme === 'badlands'
  const path = metal.grit(polar ? 0x78858a : dry ? 0x938679 : 0x8d8e85)
  return { g, use, theme, polar, dry, path, ...stock[theme], ...blocks[use] }
}
export type Ward = ReturnType<typeof ward>

// Each pair of opposed quarters shares its shaft alignment. A station
// hall opens toward a different avenue than a freighting dock does.
export function quarter(w: Ward, s: number, t: number) {
  const offset = s * t * w.step
  return {
    x: s * (w.x + offset),
    z: t * (54 + offset * 0.5),
    u: w.half,
    d: w.polar ? 34 : w.dry ? 29 : 31,
    cut: w.polar ? 5 : w.shoulder,
    s,
    t,
  }
}
export type Quarter = ReturnType<typeof quarter>

// Stations describe actual setbacks and exposed undersides. Facades on
// straight faces can be broken into bays without drawing a blank solid
// behind them. No horizontal overdraw where foundations meet the deck.
export type Level = [
  y: number,
  halfX: number,
  halfZ: number,
  cut: number,
  finish: Coating,
  dx?: number,
  dz?: number,
]
export function stack(g: Works, x: number, z: number, levels: Level[], capTop = true, capBottom = true) {
  let prev: V[] = []
  for (const [j, [y, u, v, c, m, dx = 0, dz = 0]] of levels.entries()) {
    const a = x + dx,
      b = z + dz
    const ring: V[] = [
      [a - u + c, y, b + v],
      [a + u - c, y, b + v],
      [a + u, y, b + v - c],
      [a + u, y, b - v + c],
      [a + u - c, y, b - v],
      [a - u + c, y, b - v],
      [a - u, y, b - v + c],
      [a - u, y, b + v - c],
    ]
    if (!j && capBottom) g.g.face(ring, m, down)
    if (j === levels.length - 1 && capTop) g.g.face(ring, m, Y)
    if (j)
      for (let k = 0; k < 8; k++) {
        const l = (k + 1) % 8
        const p = ring[k],
          q = ring[l]
        // Project the outward vector onto the horizontal plane. Opposite
        // stations have parallel edges, so even the bevels are planar here.
        g.g.face([prev[k], prev[l], q, p], m, [p[2] - q[2], 0, q[0] - p[0]])
      }
    prev = ring
  }
}

export function terrace(g: Works, m: Coating, x: number, z: number, u: number, v: number, y: number) {
  g.g.face(
    [
      [x, y, z],
      [u, y, z],
      [u, y, v],
      [x, y, v],
    ],
    m,
    Y,
  )
}
