import { part } from './part.ts'
import { atlas } from './wayfinding.ts'
import { numbers } from './ticket.ts'
import { news } from './optics.ts'

export const queues=[
  part('kiosk','take-number',[.803,.811,1.84],
    'Set outside a permit hatch with the queue starting behind the reader. Lift the head from above to rethread.',
    [.38,.45,1.45,.52],['floor-feed',[0,0,-.094],[0,-1,0]],numbers),
  part('kiosk','index-drum',[1.493,1.01,2.061],
    'Put the route atlas at a stair landing. Keep the crank clear and pull fresh maps through the removable endcap.',
    [.84,.24,1.46,.36],['plinth',[0,0,0],[0,-1,0]],atlas),
  part('kiosk','archive-reader',[.951,.984,2.002],
    'Stand under cover along an archive queue, away from direct glare. Leave the reel side open for service.',
    [.58,.44,1.24,.48],['media-feed',[0,0,-.125],[0,-1,0]],news),
]
