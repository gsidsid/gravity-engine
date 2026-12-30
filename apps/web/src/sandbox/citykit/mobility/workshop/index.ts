import { type Car, sides } from '../../../urban/fleet/schedule'
import { frame } from '../heavy/chassis'
import { impact } from '../heavy/impact'
import { wheels } from '../motor/wheels'
import { freightWheels } from '../heavy/freightWheels'
import { monocoque } from '../motor/monocoque'
import { signature } from '../motor/signature'
import { tramFrame } from '../motor/tram'
import { estateFrame } from '../motor/estate'
import { parcel } from './parcel'
import { linecrew } from './linecrew'
import { staff } from './staff'
import { pickup } from './pickup'

export function bodywork(b:Car){
  switch(b.model){
    case 1: return parcel(b)
    case 2: return linecrew(b)
    case 3: return staff(b)
    case 4: return pickup(b)
    default: throw Error('No alternate body on chassis '+b.model)
  }
}

// Keep the actual suspension, light sources and articulated wheels.
// None of the alternative bodies inherit a complete parent shell.
export function coachwork(b:Car){
  if(b.model<3){
    frame(b)
    for(const s of sides)impact(b,s)
  }else{
    monocoque(b,b.model===3?tramFrame:estateFrame)
    // The airport shuttle has its own front projectors in staff().
    // It keeps the same rear optical carrier as the stop-equipped bus.
    for(const s of sides)if(b.model!==3||s<0)signature(b,s)
  }
  bodywork(b)
  // The work pickup is ordered with the fleet five-spoke wheel,
  // complete with its spun centre. Same 343 mm tyres and bearings.
  if(b.model===2)freightWheels(b)
  else wheels(b.model===4 ? {...b,model:0} : b)
}
