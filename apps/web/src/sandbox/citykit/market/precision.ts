import { part } from './part.ts'
import { surveyShop } from './surveyshop.ts'
import { clocks } from './chronos.ts'
import { seals } from './seals.ts'

export const precision=[
  part('shopfront','survey-yard',[5.728,4.682,4.731],
    'Set off the surveyed approach with an eastern sight line. Leave clear sky above, a protected rear stock door and a public aperture facing the local datum.',
    [.588,1.782,2.293,1.339],['optics-door',[-1.916,.102,-2.095],[0,0,-1]],surveyShop),
  part('shopfront','chronometer',[2.981,1.242,2.379],
    'Fit at a clock exchange bay on the concourse. Preserve a splash-free front aisle for comparing the shop movement against the station time feed.',
    [.489,1.489,1.372,.879],['time-feed',[.251,0,-.052],[0,-1,0]],clocks),
  part('shopfront','gasket-exchange',[3.277,1.391,2.313],
    'Locate the seat and seal counter beside pressure shops. Run a test-air loop beneath the return die. Keep a rear bay free for opening the lathe cover.',
    [.524,1.699,1.411,.624],['die-feed',[-1.122,0,.094],[0,-1,0]],seals),
]
