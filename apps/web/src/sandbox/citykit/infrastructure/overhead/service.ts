import { socket } from '../stock.ts'
import { tray } from './cabling.ts'
import { hang } from './build.ts'
import { hose } from './reels.ts'
import { balancer } from './balance.ts'

export const service=[
  hang('wash-reel',[1.21,.98,1.982],[[0,0]],'Mount against the bay ceiling with the lance hanging over a grate.',[.367,.342,.771,.157],hose),
  hang('tool-balancer',[.75,.55,1.911],[[0,0]],'Centre above a fabrication bench. Keep the lowered clevis outside the pedestrian path.',[.673,.457,.514,.102],balancer),
  hang('cable-elbow',[1.51,1.5,3.7],[[-.515,-.045],[.047,.496]],'Turn a ceiling route through 90 degrees from the left wall toward the front of the bay.',[.181,.263,.211,.096],tray,
    [-2,-1,0,1,2].flatMap(i=>[
      socket('lead-in-'+(i+3),[-.751,3.843,-.063-.101*i],[-1,0,0]),
      socket('lead-out-'+(i+3),[.054+.101*i,3.843,.742],[0,0,1]),
    ])),
]
