import { Z, Y } from '../../vessel/geometry'
import { socket, street } from './fabrication.ts'
import { bench } from './bench.ts'
import { dryingStand } from './rainGear.ts'
import { reliefMap } from './locator.ts'

export const streetExamples = [
  street('concourse-bench',[2.14,.82,1.03],
    'Modular seating, a heated double bench or woven daybed. Keep the approach clear for transfers.',
    [.92,.18,1.5,.9],job=>bench(job),socket('left-anchor',[-.79,0,0]),socket('right-anchor',[.79,0,0])),
  street('umbrella-dryer',[1.27,.716,1.073],
    'Loan umbrellas next to a vestibule. Leave the empty socket available for returns.',
    [.15,.25,1.3,.98],dryingStand,socket('sump',[0,0,0])),
  street('tactile-district-map',[1.79,1.08,1.1],
    'Raised model of the local station precinct. Face the keys toward the main approach.',
    [.9,.65,1.52,.96],reliefMap,socket('power',[0,0,-.15]),socket('key-rail',[0,.761,.5195],Z),
    socket('line-stop',[.207,.88,.024],Y)),
]
