import { part } from './part.ts'
import { tare } from './weigh.ts'
import { exchange } from './exchange.ts'
import { relief } from './dispensary.ts'

export const freight=[
  part('kiosk','freight-tare',[1.441,.992,1.948],
    'Weigh hand baggage before a freight gate. Reserve both sides for unloading, with the ticket facing the queue.',
    [.89,.39,1.4,.49],['scale-foundation',[0,0,0],[0,-1,0]],tare),
  part('kiosk','flask-credit',[1.249,1.094,1.829],
    'Place at the dirty end of a filling line. Keep the right side unobstructed for the compactor lever and collection.',
    [.72,.58,1.23,.48],['collection-line',[0,0,-.095],[0,-1,0]],exchange),
  part('kiosk','relief-locker',[1.682,1.197,2.36],
    'Offer sealed relief packs at a shift gate. Provide overhead lift access and room for an open tray at waist height.',
    [.58,.63,1.58,.7],['rack-supply',[0,0,-.13],[0,-1,0]],relief),
]
