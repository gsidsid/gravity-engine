import { hireWing } from './pressingWing'
import { hail, haunch, cantRail } from './pressworkHire'
import { type Car, sides } from '../../../urban/fleet/schedule'
import { type Frame, monocoque } from './monocoque'
import { glasshouse, type Post } from './glasshouse'
import { salon } from './salon'
import { rivaDeck } from './rivaDeck'
import { hireSide } from './fareDoors'
import { apron } from './fareShell'

// ROTHE Riva. A short luggage deck behind an upright passenger cell.
// The driver and both passenger doors share a level rail. The rise into
// the boot is entirely aft of the rear door at the separate quarter.
export const chariotFrame:Frame={
  // Keep the 407 mm body station. The replaceable arch return occupies
  // the outer 39.2 mm, beyond the swept tyre and its stone clearance.
  rear:-1.992,front:1.213,arch:.3678,welt:.0392,wing:hireWing,
  ribs:[
    [-2.176,.272,.848,.914,.814,.752,.883,0],
    [-2.086,.254,.862,.928,.834,.779,.893,.002],
    [-1.992,.226,.847,.931,.837,.795,.899,.003],
    [-1.917,.212,.848,.94,.836,.811,.897,0],
    [-1.719,.211,.847,.949,.824,.813,.884,0],
    [-1.51,.211,.847,.949,.809,.812,.868,0],
    [-1.312,.212,.848,.944,.793,.809,.853,0],
    [-1.103,.212,.848,.928,.791,.804,.853,0],
    [-.975,.212,.871,.908,.786,.803,.853,.012],
    [-.715,.202,.887,.903,.784,.802,.853,.019],
    [-.169,.192,.887,.904,.784,.801,.853,.021],
    [.469,.197,.887,.905,.784,.805,.853,.019],
    [.862,.206,.879,.908,.785,.806,.853,.018],
    [1.083,.205,.848,.919,.787,.808,.853,0],
    [1.213,.204,.848,.929,.789,.807,.853,0],
    [1.49,.21,.848,.935,.802,.79,.839,0],
    [1.711,.215,.848,.934,.794,.783,.833,0],
    [1.897,.221,.848,.922,.762,.756,.801,0],
    [2.034,.238,.864,.922,.741,.71,.783,.002],
    [2.167,.251,.849,.911,.717,.689,.761,0],
  ],
}
export const rivaPosts:Post[]=[
  [-1.992,-1.373,.646,1.337],[-1.312,-1.054,.676,1.35],
  [-.169,-.169,.682,1.35],[1.213,.502,.656,1.35],
]

export function chariot(b:Car) {
  monocoque(b,chariotFrame)
  glasshouse(b,chariotFrame,rivaPosts,-1,undefined,(car,s)=>cantRail(car,s,rivaPosts),false,.0195)
  salon(b)
  for(const s of sides){
    hireSide(b,s,chariotFrame)
    apron(b,s)
    haunch(b,s)
  }
  rivaDeck(b)
  hail(b)
}
