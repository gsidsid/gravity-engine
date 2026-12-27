import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { found } from './fabrication.ts'
import { spider } from './spider.ts'
import { snowrail } from './snowrail.ts'
import { straddle } from './straddle.ts'

export function panelSetter(w: Works, theme: PortTheme, fine: boolean) {
  const m = found(w, theme, fine)
  if (theme === 'alpine') return spider(m)
  if (theme === 'ice') return snowrail(m)
  straddle(m)
}
