import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { metal } from '../../port/metalwork'
import { type Coating, type V, X, Y, Z } from '../../vessel/geometry'
import { stock } from '../../urban/terminal/profiles'

export const hands = [-1, 1] as const
export const span = 32
export const steel = metal.satin(0x738184)
export const rim = metal.turned(0x9da7a4)
export const boot = metal.elastic(0x1a2428)
export const tie = metal.carbon(0x30393d)
export const tar = metal.asphalt(0x393b3d)
export const rubber = metal.wheelpath(0x34383b)
export const ash = metal.stripe(0xd4d1bf)
export const ochre = metal.stripe(0xdb9e48)
export const reflector = metal.stripe(0xf1bf74)

type Edge = [z: number, y: number, coat: Coating]

// A course follows its cross-section in the outer half of the drawing.
// Both ends are open. Matching the cuts and elevations in all
// detail levels keeps the bearing planes continuous across a mitre.
export function drawing(g: Works, theme: PortTheme, detail: number, side: number, outline = false) {
  const t = g.g
  function run(z: number, y: number, ...path: Edge[]) {
    for (const [v, h, coat] of path) {
      t.face([
        [-span, y, z * side], [span, y, z * side],
        [span, h, v * side], [-span, h, v * side],
      ], coat, [0, v - z, (y - h) * side])
      z = v
      y = h
    }
  }
  function top(a: number, b: number, m: Coating, x = -span, end = span, y = 0) {
    t.face([[x, y, a * side], [end, y, a * side], [end, y, b * side], [x, y, b * side]], m, Y)
  }
  // Rolled stock has one constant octagonal section with a flat
  // underside. Reserve all-round bevels for cast joints and knuckles.
  function cheek(coat: Coating, center: V, size: V, cut: number) {
    const [w, h, depth] = size
    t.loft(coat, [
      [-depth / 2, h / 2, w / 2, cut],
      [depth / 2, h / 2, w / 2, cut],
    ], center, [Z, Y, X])
  }
  return {
    t, p: stock[theme], side, run, top, cheek, outline, mid: detail > 0, fine: detail > 1,
    cold: theme === 'ice', dry: theme === 'badlands',
  }
}
export type Drawing = ReturnType<typeof drawing>
