import {Y,Z} from '../../../vessel/geometry'
import {aft,socket,vehicle} from './frame.ts'
import {raincar} from './raincar.ts'
import {cryocar} from './cryocar.ts'
import {pitcar} from './pitcar.ts'

export const cabin=vehicle('shaft-car',[3.368,2.752,3.651],{
  mount:'wall',
  use:'Hang the passenger car on the outer rail pair. Set the front landing bridge level with its 382 mm riding floor. Keep a clear 1.03 × 2.10 m passage between landing and car.',
  clearance:[.164,0,1.6,.112],
  sockets:[
    socket('shoe-left',[-.91,1.545,-1.376],aft[0]),socket('shoe-right',[.91,1.545,-1.376],aft[0]),
    socket('suspension',[0,3.651,-1.02],Y),socket('threshold',[0,.339,1.376],Z),
  ],
},{alpine:raincar,ice:cryocar,badlands:pitcar})
