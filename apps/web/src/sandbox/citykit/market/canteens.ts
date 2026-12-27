import { part } from './part.ts'
import { broth } from './soupKits.ts'
import { brew } from './thermos.ts'
import { spices } from './condiments.ts'
import { loafBasket } from './dayBread.ts'
import { flaskRig } from './waterHarness.ts'
import { coffeeRig } from './coffeePress.ts'

export const canteens=[
  part('daily-life','broth-bail',[.367,.282,.213],
    'Rest the rented broth bowl at a counter place with the spoon to the left.',
    [.071,.073,.361,.259],['cup-foot',[0,0,0],[0,-1,0]],broth),
  part('daily-life','shift-flask',[.309,.211,.348],
    'Park the thermal flask rack by a refilling line or at a seat.',
    [.079,.127,.259,.239],['table',[0,0,0],[0,-1,0]],brew),
  part('daily-life','spice-carrier',[.433,.267,.301],
    'Offer the oil and salt caddy between eating places with both ends free.',
    [.136,.091,.189,.269],['table',[0,0,0],[0,-1,0]],spices),
  part('daily-life','daybread-basket',[.518,.367,.292],
    'Place day bread on a household shelf. Leave clearance to return the cover.',
    [.151,.186,.319,.344],['table',[0,0,0],[0,-1,0]],loafBasket),
  part('daily-life','water-holster',[.419,.319,.557],
    'Place a full bottle in its transport rack. Reserve enough space to release the carrier.',
    [.151,.116,.294,.372],['bottle-foot',[0,.042,0],[0,1,0]],flaskRig),
  part('daily-life','coffee-cup-press',[.326,.228,.369],
    'Place beside a berth power point with the left of the cup clear.',
    [.211,.094,.187,.247],['table',[0,0,0],[0,-1,0]],coffeeRig),
]
