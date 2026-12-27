import { rampart } from '../citykit/fabric/rampart'
import { finish } from '../view/slices'
import { hall } from './admiralty/hall'
import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { commandYard } from '../citykit/fabric/command'
import { range } from './admiralty/range'
import { polarGate } from '../citykit/summits/index'
import { gantry } from './admiralty/gantry'

/** Port command. All three levels are complete metre-scale models,
 * measured from the passenger concourse and facing the flying apron. */
export function admiralty(g: Works, theme: PortTheme, lod: 0 | 1 | 2) {
  finish(admiraltySteps(g, theme, lod))
}

export function* admiraltySteps(g: Works, theme: PortTheme, lod: 0 | 1 | 2) {
  const d = commandYard(g, theme, lod)
  if (theme === 'alpine') range(d)
  else if (theme === 'ice') polarGate(d)
  else gantry(d)
  yield
  hall(d)
  yield
  rampart(d)
}
