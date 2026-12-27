import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { stock, type Terminal } from './terminal/profiles'
import { transfer } from './terminal/transfer'
import { glacier } from './terminal/glacier'
import { ice } from './terminal/ice'
import { docks } from './terminal/docks'

// The near pass is additive. Every lamp, swept roof and skyline marker
// belongs to the long-range mesh so an approach never changes its outline.
export function terminal(g: Works, theme: PortTheme, role: 0 | 1 | 2, detail: boolean) {
  const p: Terminal = { g, theme, role, detail, height: [360, 148, 226][role], ...stock[theme] }
  transfer(p)
  if (theme === 'alpine') glacier(p)
  else if (theme === 'ice') ice(p)
  else docks(p)
}

export function fittedTerminal(g: Works, theme: PortTheme, role: 0 | 1 | 2) {
  terminal(g, theme, role, false)
  terminal(g, theme, role, true)
}
