import {pack} from './returns.ts'
import {scraper} from './boots.ts'
import {tubeCase} from './express.ts'
import {hamper} from './washline.ts'
import {part} from './part.ts'
export const rework=[
  part('daily-life','laundry-sling',[.578,.66,.958],
    'Leave the sorting hamper below a drying vent. Reserve access to lift the draped cover.',
    [.102,.181,.52,.385],['linen-rail',[0,.921,-.142],[0,1,0]],hamper),
  part('daily-life','dispatch-capsule',[.52,.311,.341],
    'Park the pneumatic carrier on a receiving desk. Leave lateral reach to release the seals.',
    [.221,.118,.197,.279],['capsule-cradle',[0,0,.017],[0,-1,0]],tubeCase),
  part('daily-life','boot-scraper',[.591,.516,.518],
    'Fit wet-work footwear beside the drain. Leave a strip to lift the front of the tray.',
    [.134,.093,.459,.424],['tray-sole',[0,0,0],[0,-1,0]],scraper),
  part('daily-life','sling-crate',[.592,.657,.552],
    'Stage the marked return crate on a cargo shelf. Keep both ends clear to unfold the grips.',
    [.141,.073,.293,.39],['stack-pad',[0,0,0],[0,-1,0]],pack),
]
