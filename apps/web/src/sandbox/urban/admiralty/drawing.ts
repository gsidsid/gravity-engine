import type { PortTheme } from '../../berths/reserve'
import { commandYard } from '../../citykit/fabric/command'
import { harbours } from '../../citykit/harbours/index'
import type { Contract } from '../../citykit/harbours/plan'
import type { Works } from '../../port/kit'
import { admiraltySteps } from '../admiralty'
import { royalApronSteps } from './apron'
import { drawHarbour } from './returns/index'
import { foundation, supports } from './foundry'
import { transfer } from './transfer'
import { undercity } from './undercity'
import { wing } from './wing'
import foundations from './foundations.json' with { type: 'json' }

export type Section = 'command' | 'apron' | 'spine' | 'bearings' | 'freight' | 'exchange' | number | { harbour: string }
export type Drawing = { section: Section, theme: PortTheme, level: 0 | 1 | 2, rise: number }

// Builders capture site geometry and cannot be posted to another realm.
// Share a contract name with the worker, then resolve its local drawing
// from the same catalogue used for culling and the first approach.
const issued = new Map<PortTheme, readonly Contract[]>()
export function harbourLots(theme: PortTheme) {
  let lots = issued.get(theme)
  if (!lots) {
    lots = harbours(theme)
    issued.set(theme, lots)
  }
  return lots
}

/** The worker and the incremental fallback use the same design, stock and
 * vertex order. Only the bearings depend on the local ground elevation. */
export function* drawSection(g: Works, { section, theme, level, rise }: Drawing) {
  if (typeof section === 'object') {
    const piece = harbourLots(theme).find(p => p.name === section.harbour)
    if (!piece) throw new Error('Unknown ' + theme + ' harbour ' + section.harbour)
    drawHarbour(commandYard(g, theme, level), piece)
  } else if (typeof section === 'number') {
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
