import { part } from './part.ts'
import { tokens } from './tokens.ts'
import { binding } from './bindings.ts'
import { claim } from './claim.ts'

export const toll=[
  part('kiosk','brass-change',[.739,.56,.634],
    'Fasten to the outer rail of a 0.85 m fare counter. Stock from above and leave the operator side free.',
    [.27,.19,.84,.35],['tray-stud',[0,0,-.051],[0,-1,0]],tokens),
  part('kiosk','tag-spindle',[.921,.791,.719],
    'Fit on the side bench of a luggage gate. Route the loose tag ends toward the scales.',
    [.31,.23,.85,.47],['strap-rail',[0,0,-.081],[0,-1,0]],binding),
  part('kiosk','key-depot',[1.212,.991,1.974],
    'Bolt at an equipment loan window. Leave a clear side lane for returning kits without crossing the issue queue.',
    [.62,.42,1.39,.39],['claim-supply',[0,0,-.092],[0,-1,0]],claim),
]
