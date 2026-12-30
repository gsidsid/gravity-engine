import { workCab, workNose } from '../../citykit/mobility/heavy/campCab'
import { carrierBed, pickupBed } from '../../citykit/mobility/heavy/campBed'
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { frame, outfitter } from './bodyworkCampFrame'
import { bars, cab } from './bodyworkCampCab'
import { fieldService, survey } from './bodyworkCampTools'

export { campSpec, campAxles, campRolling, campLamps } from './bodyworkCampFrame'

// Static work-camp placements or dedicated mobile batches. Dimensions
// are length, width, height, turning radius in metres. +Z faces the road,
// with the centre between the bumpers at ground level. Leave 1.3 m on
// the +X side of the carrier for access to the open service bench.
export function campFleet(g: Works, theme: PortTheme, id: number, lod: number) {
  const v = outfitter(g, theme, id, lod)
  frame(v)
  cab(v)
  bars(v)
  workCab(v)
  workNose(v)
  if(v.carrier){
    fieldService(v)
    carrierBed(v)
  }else{
    survey(v)
    pickupBed(v)
  }
}
