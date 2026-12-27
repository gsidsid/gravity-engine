import { ashTower } from './cinders.ts'
import { sewer } from './scuppers.ts'
import { parcels } from './dispatch.ts'
import { Y } from '../../vessel/geometry'
import { socket, street } from './fabrication.ts'
import { wash } from './passengerWash.ts'
import { staple } from './passengerRacks.ts'
import { glassReturn } from './passengerGlass.ts'

export { wash, staple }

export const utilityStreet=[
  street('boot-scraper',[1.443,1.026,1.204],'Recessed grit trays at a wet works entrance. The opposed brushes face +Z.',
    [.47,.189,1.121,1.042],wash,socket('mud-return',[0,0,-.019])),
  street('cycle-staples',[3.019,1.407,1.168],'Three channels for front wheels perpendicular to a retaining wall. Leave the full length of a bicycle in front.',
    [.311,.19,1.873,.492],staple,socket('fixing',[.157,0,.458])),
  street('inspection-grille',[1.752,1.081,.188],'Set into a high gutter with the top outside the walking line. Clear the recess around both end plates.',
    [.21,.198,.217,.998],sewer,socket('sump',[0,0,0]),socket('lift',[.741,.145,.317],Y)),
  street('glass-hoppers',[1.794,1.063,1.589],'Separate glass return near a delivery route. Keep the collection doors clear.',
    [.39,.34,1.411,.316],glassReturn,socket('floor-latch',[0,0,0])),
  street('ash-trap',[.607,.646,1.147],'Extinguishing station at the edge of a designated smoking terrace. Leave the service lock accessible.',
    [.71,.47,1.039,.641],ashTower,socket('ash-store',[0,0,-.046])),
  street('parcel-sling',[1.914,1.221,1.148],'Mount on a level freight deck. Load the canvas, cold-chain tube or suspended weighing tray from the lower rail at +Z.',
    [.472,.59,1.238,.94],parcels,socket('sling',[0,.284,0],Y)),
]
