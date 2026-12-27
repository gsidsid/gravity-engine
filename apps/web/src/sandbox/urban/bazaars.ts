import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { block } from './bazaars/section'
import { doors } from './bazaars/doors'
import { plant } from './bazaars/plant'
import { street } from './bazaars/street'
import { alpine } from './bazaars/alpine'
import { ice } from './bazaars/ice'
import { copper } from './bazaars/copper'

// Roles follow the survey: garden, transfer hall, hotel, market.
// Public doors face +Z. The detail pass only adds fittings.
export function bazaar(g: Works, theme: PortTheme, role: number, detail: boolean) {
  const b = block(g, theme, role, detail)
  street(b)
  doors(b)
  plant(b)
  if (theme === 'alpine') alpine(b)
  else if (theme === 'ice') ice(b)
  else copper(b)
}
