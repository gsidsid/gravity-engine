import { part } from './part.ts'
import { oil } from './lubricants.ts'
import { screens } from './scrubber.ts'
import { safety } from './lifeline.ts'

export const utility=[
  part('kiosk','metered-oil',[1.489,1.192,1.925],
    'Place by the equipment gate with the dirty drain under the grating. Leave a full hose length clear in front.',
    [.67,.55,2.11,.52],['oil-main',[0,0,-.168],[0,-1,0]],oil),
  part('kiosk','scrubber-swap',[1.344,1.373,1.926],
    'Leave a handcart path and a dirty-side queue for exchanging spent filter cassettes at the plant entrance.',
    [.51,.66,1.91,.49],['purge',[0,0,-.083],[0,-1,0]],screens),
  part('kiosk','tether-hire',[1.335,1.062,2.219],
    'Rent a tether immediately before an exposed walk. Keep the landing beside the post clear for checking out a line.',
    [.69,.46,1.86,.45],['reel-stud',[0,0,-.129],[0,-1,0]],safety),
]
