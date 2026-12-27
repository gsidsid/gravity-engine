import { viaduct } from './covered.ts'
import { freightCrossing } from './marshalling.ts'
import { Z } from '../../vessel/geometry'
import { socket,space } from './fabrication.ts'
import { footbridge } from './viaduct.ts'

export const walks=[
  space('aerial-footbridge',[2.991,7.61,6.207],'Pass across a service alley at 3.24 m. Connect a pair of service stairs at the two ends.',[.41,1.62,1.62,.63],footbridge,
    socket('near',[0,3.24,3.7855],Z),socket('far',[0,3.24,-3.7855],[0,0,-1])),
  space('covered-passage',[3.55,5.741,3.59],'A through route between two outdoor queues. Connect either end to a 40 mm grade pad.',[.57,1.61,1.61,.3],viaduct,
    socket('entry',[0,.04,2.393],Z),socket('exit',[0,.04,-2.325],[0,0,-1])),
  space('freight-crossing',[5.86,3.25,2.628],'Align the two signal stacks across a service lane. Keep the 2.2 m central path unobstructed.',[.66,1.27,1.84,.34],freightCrossing,
    socket('control',[-1.418,0,-.118]),socket('repeat',[1.418,0,-.118])),
]
