import { Z } from '../../vessel/geometry'
import { socket, space } from './fabrication.ts'
import { intake } from './stationRail.ts'
import { tyreBay } from './stationCycles.ts'
import { nursery } from './stationNursery.ts'

export const stations=[
  space('rail-intake',[7.019,5.161,3.931],
    'Platform threshold with fare control and a separate ticket queue on the left. The open transfer aisle runs toward local −Z.',
    [.77,1.689,1.444,.59],intake,socket('rail-exit',[.047,.04,-2.118],[0,0,-1]),socket('power',[2.301,0,-.117])),
  space('cycle-court',[8.068,5.199,4.021],
    'Three locking bays and a separate service post in the old tyre shop. The right side admits a cycle to the clamp.',
    [.37,.472,1.782,.611],tyreBay,socket('air-compressor',[1.689,0,-1.043]),socket('service-bay',[1.713,.04,1.942],Z)),
  space('propagation-yard',[7.467,5.218,3.519],
    'Municipal planting classroom. Leave space on +Z for the demonstration group and connect water under the back trough.',
    [.67,.63,1.871,.66],nursery,socket('water',[0,0,-1.784]),socket('drain',[2.989,0,.139])),
]
