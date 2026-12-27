// One surveyed ward. Upper deck in metres from its finished surface, deep
// structure in units of one hundredth of the exposed height below the deck.
// Detail passes are additive. Distant prototypes replace the complete part.
import type { Works } from '../port/kit'
import type { PortTheme } from '../berths/reserve'
import { ward } from './podium/profile'
import { upper, distantUpper } from './podium/deck'
import { below, distantBelow } from './podium/levels'

export function podium(g: Works, use: number, theme: PortTheme, detail: boolean) {
  upper(ward(g, use, theme), detail)
}
export function foundation(g: Works, use: number, theme: PortTheme, detail: boolean) {
  below(ward(g, use, theme), detail)
}
export function farPodium(g: Works, use: number, theme: PortTheme) {
  distantUpper(ward(g, use, theme))
}
export function farFoundation(g: Works, use: number, theme: PortTheme) {
  distantBelow(ward(g, use, theme))
}
