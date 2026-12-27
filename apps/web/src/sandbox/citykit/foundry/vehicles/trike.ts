import type { PortTheme } from '../../../berths/reserve'
import type { Works } from '../../../port/kit'
import { coachShell } from './street.ts'
import { fleet } from './coachwork.ts'
import { courier } from './courier.ts'
import { snowrunner } from './snowrunner.ts'
import { switchback } from './switchback.ts'

const chassis = { alpine: courier, ice: snowrunner, badlands: switchback }

export function trike(w: Works, theme: PortTheme, fine: boolean) {
  chassis[theme](coachShell(w.g, fine), fleet(theme, fine))
}
