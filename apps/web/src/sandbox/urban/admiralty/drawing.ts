import type { PortTheme } from '../../berths/reserve'
import { commandYard } from '../../citykit/fabric/command'
import type { Works } from '../../port/kit'
import { admiraltySteps } from '../admiralty'
import { royalApronSteps } from './apron'
import { foundation, supports } from './foundry'
import { transfer } from './transfer'
import { undercity } from './undercity'
import { wing } from './wing'
import foundations from './foundations.json' with { type: 'json' }

export type Section = 'command' | 'apron' | 'spine' | 'bearings' | 'freight' | 'exchange' | number
export type Drawing = { section: Section, theme: PortTheme, level: 0 | 1 | 2, rise: number }

/** The worker and the incremental fallback use the same design, stock and
 * vertex order. Only the bearings depend on the local ground elevation. */
export function* drawSection(g: Works, { section, theme, level, rise }: Drawing) {
  if (typeof section === 'number') {
    transfer(g, theme, level, undercity(theme)[section], section)
  } else if (section === 'command') {
    yield* admiraltySteps(g, theme, level)
  } else if (section === 'apron') {
    yield* royalApronSteps(g, theme, level)
  } else if (section === 'spine') {
    foundation(commandYard(g, theme, level), foundations[theme].wings)
  } else if (section === 'bearings') {
    supports(commandYard(g, theme, level), foundations[theme].feet, rise)
  } else {
    wing(g, theme, section === 'exchange' ? 1 : -1, level)
  }
}
