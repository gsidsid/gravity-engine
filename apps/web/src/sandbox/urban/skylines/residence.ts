import { showroom } from '../../citykit/showrooms'
import { sounding } from '../../citykit/showrooms/survey'
import type { Site } from './stock'

// The address already has its entrance and transfer. Detail here means
// the supplementary street pass, never a second set of flats or ships.
export function residence(b:Site){
  if(!b.detail)showroom(b.g,b.theme,sounding,b.lod,b.base)
}
