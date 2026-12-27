import { part } from './part.ts'
import { chainHouse } from './chainhouse.ts'
import { lampShop } from './lampworks.ts'
import { wireShop } from './wirebench.ts'

export const armatures=[
  part('shopfront','chain-house',[5.541,4.425,4.026],
    'Stand the rigging shop off the haul road. Keep the rear right clear for returning load blocks and an unobstructed approach to the test stand.',
    [.694,1.688,2.382,.842],['block-entry',[1.853,.102,-2.041],[0,0,-1]],chainHouse),
  part('shopfront','lamp-works',[3.183,1.421,2.383],
    'Fit to a repair alcove with a dark test aisle behind. Keep the front clear for display and rewiring collections.',
    [.39,1.627,1.539,.773],['lamp-line',[0,0,-.095],[0,-1,0]],lampShop),
  part('shopfront','wire-bench',[3.139,1.287,2.389],
    'Mount on a dry bonded pad in an electrical arcade. Provide an insulated rear bench for live continuity tests and side clearance for pulling stock.',
    [.709,1.633,1.517,.574],['earth-braid',[-1.323,0,.043],[0,-1,0]],wireShop),
]
