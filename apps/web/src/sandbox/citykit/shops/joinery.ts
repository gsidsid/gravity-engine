import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Axes } from '../../vessel/geometry'
import { palette } from '../asset.ts'

export function workshop(w: Works, theme: PortTheme, fine: boolean) {
  return { w, g: w.g, theme, m: palette(theme), fine }
}
export type Shop = ReturnType<typeof workshop>
export const up: Axes = [
  [0, 1, 0],
  [1, 0, 0],
  [0, 0, -1],
]
export const front: Axes = [
  [0, 0, 1],
  [1, 0, 0],
  [0, 1, 0],
]
export const black = metal.carbon(0x172529)
export const bright = metal.turned(0xb5b4aa)
export const brass = metal.satin(0xbd8846)
export const sides = [-1, 1]
