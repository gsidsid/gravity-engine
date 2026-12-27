import { part } from './part.ts'
import { malt } from './kettle.ts'
import { brine } from './preserves.ts'

export const provisions=[
  part('shopfront','malt-window',[3.133,1.49,2.421],
    'Place across a brew hall opening with the taps outward. Keep the back bar accessible for filling and service.',
    [.34,1.23,1.61,.54],['floor-waste',[0,0,-.223],[0,-1,0]],malt),
  part('shopfront','brine-window',[3.31,1.463,2.27],
    'Give the preserve stand a rear prep aisle and a washable apron. Pull the serving trays forward into the service queue.',
    [.417,1.221,1.489,.601],['wet-gully',[0,0,.121],[0,-1,0]],brine),
]
