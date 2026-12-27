import { part } from './part.ts'
import { validator } from './indent.ts'
import { returns } from './bookdrop.ts'
import { shifts } from './shifts.ts'

export const intake=[
  part('kiosk','indent-press',[.622,.622,.553],
    'Bolt to a platform rail shelf 0.84 m above the walk. The lever and turret need a clear swing above the ticket.',
    [.35,.2,.69,.47],['rail-bolt',[0,0,-.043],[0,-1,0]],validator),
  part('kiosk','ledger-return',[1.102,1.008,1.871],
    'Arrange the return chute beside the archive exit. Keep the front clear for removing saturated ledgers and the bin.',
    [.41,.34,1.64,.45],['collector',[0,0,-.081],[0,-1,0]],returns),
  part('kiosk','shift-call',[2.242,1.171,2.388],
    'Locate against a crew hall wall, with one queue for checking the shift and a clear side exit after taking a job card.',
    [.82,.5,1.83,.57],['floor-line',[0,0,-.073],[0,-1,0]],shifts),
]
