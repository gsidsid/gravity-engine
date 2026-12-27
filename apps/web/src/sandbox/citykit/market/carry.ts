// Home delivery and changing-room gear. These small items fit inside
// the shops' clear service aisles, on baggage belts or on upper shelves.
import { part } from './part.ts'
import { pack } from './returns.ts'
import { grain } from './flourBag.ts'
import { scraper } from './boots.ts'
import { pannier } from './courier.ts'
import { hamper } from './washline.ts'
import { tubeCase } from './express.ts'

export const carry=[
  part('daily-life','sling-crate',[.592,.657,.552],
    'Stage the marked return crate on a cargo shelf. Keep both ends clear to unfold the grips.',
    [.141,.073,.293,.39],['stack-pad',[0,0,0],[0,-1,0]],pack),
  part('daily-life','mill-sack',[.602,.604,.719],
    'Park bagged grain in the offload area. Keep the sampling closure accessible.',
    [.093,.174,.351,.291],['bag-sole',[0,0,0],[0,-1,0]],grain),
  part('daily-life','boot-scraper',[.591,.516,.518],
    'Fit wet-work footwear beside the drain. Leave a strip to lift the front of the tray.',
    [.134,.093,.459,.424],['tray-sole',[0,0,0],[0,-1,0]],scraper),
  part('daily-life','courier-pannier',[.461,.469,.598],
    'Park the quick-release courier bag on its heel beside a depot charging station.',
    [.113,.173,.366,.172],['hook-pair',[0,.35,-.174],[0,0,-1]],pannier),
  part('daily-life','laundry-sling',[.578,.66,.958],
    'Leave the sorting hamper below a drying vent. Reserve access to lift the draped cover.',
    [.102,.181,.52,.385],['linen-rail',[0,.921,-.142],[0,1,0]],hamper),
  part('daily-life','dispatch-capsule',[.52,.311,.341],
    'Park the pneumatic carrier on a receiving desk. Leave lateral reach to release the seals.',
    [.221,.118,.197,.279],['capsule-cradle',[0,0,.017],[0,-1,0]],tubeCase),
]
