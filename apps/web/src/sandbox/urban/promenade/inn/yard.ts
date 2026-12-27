import type { PortTheme } from '../../../berths/reserve'
import type { Works } from '../../../port/kit'
import type { V } from '../../../vessel/geometry'
import type { Job } from '../../../citykit/civic/fabrication'
import { palette } from '../../../citykit/asset'
import { district, type District } from '../../commons/district'
import { metal } from '../../../port/metalwork'

export type Yard = Job & { d: District; mid: boolean; lodge: boolean }

export function yard(w: Works, theme: PortTheme, level: number, lodge: boolean): Yard {
  return {
    w,
    g: w.g,
    m: palette(theme),
    theme,
    fine: level === 2,
    mid: level !== 0,
    ice: theme === 'ice',
    dry: theme === 'badlands',
    steps: level === 2 ? 18 : 8,
    d: district(w, theme, 0, level),
    lodge,
  }
}

export const timber = metal.grit(0xac7550)
export const heartwood = metal.grit(0x855638)
export const steel = metal.satin(0x869390)
export const brass = metal.turned(0xb98752)
export const down: V = [0, -1, 0]
