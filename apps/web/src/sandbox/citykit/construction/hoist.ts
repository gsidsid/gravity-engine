import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { found } from './fabrication.ts'
import { rack } from './rack.ts'
import { screw } from './screw.ts'
import { portal } from './portal.ts'

export function mastHoist(w: Works, theme: PortTheme, fine: boolean) {
  const m = found(w, theme, fine)
  if (theme === 'alpine') return rack(m)
  if (theme === 'ice') return screw(m)
  portal(m)
}
