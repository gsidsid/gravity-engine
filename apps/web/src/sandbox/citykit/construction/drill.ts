import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { found } from './fabrication.ts'
import { water } from './water.ts'
import { geothermal } from './geothermal.ts'
import { alluvial } from './alluvial.ts'

export function coreDrill(w: Works, theme: PortTheme, fine: boolean) {
  const m = found(w, theme, fine)
  if (theme === 'alpine') return water(m)
  if (theme === 'ice') return geothermal(m)
  alluvial(m)
}
