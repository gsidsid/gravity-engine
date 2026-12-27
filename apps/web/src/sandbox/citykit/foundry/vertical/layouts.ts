import type {V} from '../../../vessel/geometry'
import type {CityExample} from '../../manifest.ts'

const place=(name:string,at:V,yaw=0)=>({id:'transit-foundry-'+name,at,yaw})

export const verticalExamples: CityExample[]=[
  {
    name:'West face of the lift shaft',
    host:'Fix the mast on a piled bed. Keep the return shaft open at the back of the wall, with the adjustment plates facing the maintenance gantry.',
    placements:[
      place('lift-guide',[0,0,0]),
      place('return-ballast',[0,2.22,-1.045],Math.PI),
    ],
    joins:[
      {from:[0,'return-left'],to:[1,'right-runner']},
      {from:[0,'return-right'],to:[1,'left-runner']},
    ]
  },
]
