import type { CityExample } from '../../manifest.ts'
import type { V } from '../../../vessel/geometry'

const place=(name:string,at:V,yaw=0)=>({id:'shop-foundry-'+name,at,yaw})

export const frontagesExamples:CityExample[]=[
  {
    name:'Deepwell public baths and wet laundry',
    host:'Fourteen metre dry concourse. Keep the left aisle to the changing rooms open and attach the water riser at the back.',
    placements:[
      place('deepwell-bath',[0,0,0]),
      place('soap-cutter',[1.62,1.013,1.256]),
      place('clog-rack',[-5.451,0,2.127],.244),
      place('linen-bank',[5.617,0,1.739],-.256),
    ],
    joins:[{from:[0,'bar-mill'],to:[1,'bed']}],
  },
  {
    name:'Parallax optical fitting rooms',
    host:'Dry north arcade. Put the trial case beside the proofing tower, keep the grinding head on the left and face the collimator into a dim alcove.',
    placements:[
      place('parallax-optics',[0,0,0]),
      place('toric-lap',[-1.971,1.083,1.022]),
      place('trial-lenses',[-.33,1.083,1.212]),
      place('collimator',[5.894,0,.716],-.72),
    ],
    joins:[
      {from:[0,'lap'],to:[1,'foot']},
      {from:[0,'trials'],to:[2,'foot']},
    ],
  },
  {
    name:'Flashover traction stores and testing yard',
    host:'Service court on the tram supply walk. Leave a loading lane in front of the left bay. Align the exchange shutter with the dry counter.',
    placements:[
      place('flashover-works',[0,0,0]),
      place('tracking-rig',[1.873,1.167,1.162]),
      place('bushing-cart',[-2.098,.104,1.349]),
      place('arc-chute-exchange',[6.31,0,1.193]),
    ],
    joins:[
      {from:[0,'sample'],to:[1,'foot']},
      {from:[0,'trolley'],to:[2,'jack']},
    ],
  },
]
