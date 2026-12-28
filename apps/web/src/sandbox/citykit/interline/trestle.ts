import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { yard } from '../../urban/admiralty/works'
import { cliffPier } from './trestleRange'
import { icePier } from './trestleFrost'
import { millPier } from './trestleCopper'

// The cap, two bearing packs and survey foot are shared with the civil
// works. These assemblies start inside the footing and finish 158 mm
// inside the cap. +X is along the road even at a reversed approach.
export function trestle(g:Works,theme:PortTheme,detail:number,lo:number,hi:number) {
  const d=yard(g,theme,detail)
  if(d.dry)millPier(d,lo,hi)
  else if(d.ice)icePier(d,lo,hi)
  else cliffPier(d,lo,hi)
}
