import type { PortTheme } from '../../../berths/reserve'
import type { Works } from '../../../port/kit'
import { coachShell } from './street.ts'
import { fleet } from './coachwork.ts'
import { trolley } from './trolley.ts'
import { crawler } from './crawler.ts'
import { jitney } from './jitney.ts'

const chassis = { alpine: trolley, ice: crawler, badlands: jitney }

/** All versions board from +X with the same continuous clear central bay. */
export function pod(w: Works, theme: PortTheme, fine: boolean) {
  chassis[theme](coachShell(w.g, fine), fleet(theme, fine))
}
