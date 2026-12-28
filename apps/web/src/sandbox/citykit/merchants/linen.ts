import type { Bay } from '../tenants/returnsJoinery'
import { bathPlant, pressPlant } from './linenPlant'
import { drying, shelfStock } from './linenCloth'

// Same external return slot and casing drawing at every site. The
// vanes, coils and linen rails are outside the moving handover area.
export function laundry(b:Bay[]){
  const front=b[0]
  pressPlant(front)
  if(front.ice){
    // A clear hanging shelf next to the press. Clean insulated covers
    // travel to the return door flat, pinned inside the carrying rails.
    drying(b[1],7,2,true)
    shelfStock(b[2],'coffer')
    drying(b[4],1,3)
    shelfStock(b[5],'folds')
  }else if(front.dry){
    // Exposed shelf bottoms are screened. Move the longer cloths away
    // from the sand collector and issue dry bolts closest to the hatch.
    shelfStock(b[1],'coffer')
    drying(b[2],3,4)
    shelfStock(b[4],'bolts')
    drying(b[5],2,2,true)
  }else{
    drying(b[1],5,3)
    drying(b[2],2,2,true)
    shelfStock(b[4],'folds')
    shelfStock(b[5],'robes')
  }
}

export function bathing(b:Bay[]){
  bathPlant(b[0])
  if(b[0].ice)shelfStock(b[1],'robes')
  else if(b[0].dry)drying(b[1],7,3,true)
  else shelfStock(b[1],'folds')
}
