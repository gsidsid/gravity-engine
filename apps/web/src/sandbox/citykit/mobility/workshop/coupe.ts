import { type Car, sides } from '../../../urban/fleet/schedule'
import { paint, silver, flint } from './marqueShell'
import { coupeHalf, coupeInk } from './coupePlan'
import { coupeEnds } from './coupeEnds'
import { coupeWheels } from './coupeWheels'
import { flanks } from './gtFlanks'
import { closures } from './gtClosures'
import { gtCabin } from './gtCabin'

// The SEN sport shell retains the public-road chassis and all four
// optical hard points. Both the open display body and the moving car
// receive the complete skin, including the returns inside each wing.
export function coupe(car:Car,panelsOnly=false){
  if(car.model!==0)throw Error('SEN Sumi requires the low passenger running gear')
  const b={...car,nose:coupeHalf,ink:paint(coupeInk,.223),accent:silver,
    sill:.143,livery:flint}
  for(const q of sides){
    const shell=flanks(b,q,panelsOnly)
    coupeEnds(b,q,shell)
    closures(b,q,shell.seat)
  }
  gtCabin(b)
  if(!panelsOnly)coupeWheels(b)
}
