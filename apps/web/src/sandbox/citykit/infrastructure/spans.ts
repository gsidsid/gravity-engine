import { asset } from '../asset.ts'
import { Y } from '../../vessel/geometry.ts'
import { down, signs, socket } from './stock.ts'
import { siphon } from './overhead/siphon.ts'
import { festoon } from './overhead/power.ts'
import { pneumatic } from './overhead/pneumatic.ts'

export const spans = [
  asset('suspended-utility','suspended-utility-stay-siphon',[11.92,2.52,7.31],{
    use:'Centre on a service lane up to 6.8 m wide with 4.7 m headroom. Connect paired return and feed lines at both ends.',
    clearance:[.55,.25,.71,.45],
    sockets: signs.flatMap(s=>[
      socket(s<0?'feed-in':'feed-out',[s*5.96,5.174,.315],[s,0,0]),
      socket(s<0?'return-out':'return-in',[s*5.96,5.174,-.315],[s,0,0]),
      socket(s<0?'west-shoe':'east-shoe',[s*5.35,0,.827],down),
    ]),
  },siphon),
  asset('suspended-utility','suspended-utility-power-festoon',[9.85,1.86,6.85],{
    use:'Place outside loading gates. Keep trucks under 4.35 m between the two feeder cabinets.',
    clearance:[.51,.51,.971,.82],
    sockets:signs.map(s=>socket(s<0?'feeder':'takeoff',[4.422*s,0,-.233],down)),
  },festoon),
  asset('suspended-utility','suspended-utility-pneumatic-post',[8,1.58,5.2],{
    use:'Bolt into an arcade soffit at 5.2 m. Align the carrier tube and the smaller return line between spans.',
    mount:'suspended', underside:3.42, clearance:[0,.241,.512,.16],
    sockets:signs.flatMap(s=>[
      socket(s<0?'post-in':'post-out',[4*s,3.931,0],[s,0,0]),
      socket(s<0?'bypass-out':'bypass-in',[4*s,4.466,-.197],[s,0,0]),
      socket(s<0?'hanger-left':'hanger-right',[3.202*s,5.2,0],Y),
    ]),
  },pneumatic),
]

