import type { PortTheme } from '../../../berths/reserve'
import type { Works } from '../../../port/kit'
import { coachShell } from './street.ts'
import { fleet } from './coachwork.ts'
import { transfer, overhead } from './rail.ts'
import { lantern } from './lantern.ts'
import { pressure } from './pressure.ts'
import { ferry } from './ferry.ts'

const body = { alpine: lantern, ice: pressure, badlands: ferry }

/** Only the mechanical stop and roller interfaces are standardized. */
export function cabin(w: Works, theme: PortTheme, fine: boolean) {
  const p = fleet(theme, fine),
    g = coachShell(w.g, fine)
  transfer(g, p)
  body[theme](g, p)
  overhead(g, p)
}
