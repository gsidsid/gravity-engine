import type { Yard } from '../../urban/admiralty/works'
import { rangeStation } from './atriumRange'
import { frostStation } from './atriumFrost'
import { copperStation } from './atriumCopper'

// Each load path picks up the same three electrical phases on the
// landing below. The insulated wall, open headframe and rescue tower
// are independent designs, each including its own lifting machinery.
export function power(d:Yard,ground:number) {
  if(d.ice)frostStation(d,ground)
  else if(d.dry)copperStation(d,ground)
  else rangeStation(d,ground)
}
