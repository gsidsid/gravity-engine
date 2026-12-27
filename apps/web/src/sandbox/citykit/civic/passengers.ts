import { gates } from './fareline.ts'
import { Y, Z } from '../../vessel/geometry'
import { socket, street } from './fabrication.ts'
import { timetable } from './passengerBoards.ts'
import { readingBar } from './passengerLedges.ts'
import { scale } from './passengerScales.ts'
import { trolley } from './passengerTrucks.ts'
import { repair } from './passengerHoists.ts'

export { repair, timetable }

export const passengerKit=[
  street('rail-schedule',[1.184,.823,2.37],'Local line board and stub printer on the up platform. Read from +Z.',
    [.62,.39,1.73,.351],timetable,socket('data',[0,0,-.089])),
  street('reading-bar',[1.72,.937,1.493],'Full standing ledge and bag hook. Leave the counter edge on +Z clear.',
    [.37,.27,1.07,.86],readingBar,socket('foot-left',[-.528,0,0]),socket('foot-right',[.527,0,0])),
  street('luggage-scale',[1.051,1.348,1.55],'Supervised luggage check before the fare line. The case rests on the measuring deck.',
    [.471,.119,1.346,.43],scale,socket('mains',[0,0,-.47]),socket('load-cell',[0,.2185,.086],Y)),
  street('porters-trolley',[.81,1.368,1.161],'Hand trolley for a left luggage room. Point its nested end toward the pickup bay.',
    [.169,.299,1.1,.682],trolley,socket('handle',[0,1.068,.655],Z)),
  street('cycle-service',[.969,1.036,1.546],'Cycle hoist, tyre line and tethered repair tools. Face into a two metre lay-by.',
    [.864,.177,2.3,.821],repair,socket('air-inlet',[0,0,-.147]),socket('fork-clamp',[0,1.369,.343],Y)),
  street('fare-wings',[1.85,1.49,1.231],'Paired leaves shown closed. Reserve the 0.952 m open lane and the 90 degree swing toward the exit on −Z. The reader is on the right facing the entrance.',
    [.18,1.561,1.814,.926],gates,socket('lane',[0,.044,.7385],Z),socket('scanner',[.714,1.2025,.32],Y)),
]
