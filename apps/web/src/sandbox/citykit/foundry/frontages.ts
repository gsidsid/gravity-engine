import { asset, type CityAsset, type CityPlacement } from '../asset.ts'
import { bench, type Bench } from '../market/craft.ts'
import { linenBank } from './frontages/linen.ts'
import { clogRack } from './frontages/clogs.ts'
import { baths } from './frontages/baths.ts'
import { trials } from './frontages/trials.ts'
import { lap } from './frontages/lap.ts'
import { collimator } from './frontages/collimator.ts'
import { parallax } from './frontages/parallax.ts'
import { tracking } from './frontages/tracking.ts'
import { carriers } from './frontages/carriers.ts'
import { exchange } from './frontages/exchange.ts'
import { depot } from './frontages/depot.ts'
import { balance } from './frontages/balance.ts'
import { reclaim } from './frontages/reclaim.ts'
import { portion } from './frontages/portion.ts'

function shop(id:string,size:[number,number,number],plan:CityPlacement,draw:(b:Bench)=>void){
  return asset('shopfront','shop-foundry-'+id,size,plan,(w,t,fine)=>draw(bench(w,t,fine)))
}

export const frontages:CityAsset[]=[
  shop('soap-cutter',[.892,.608,.719],{
    use:'Counter mill at the bath ticket window. Leave a hand span above the feed and room to collect the cut bar in front.',
    clearance:[.09,.04,.44,.22],
    sockets:[{name:'bed',at:[0,0,0],normal:[0,-1,0]}],
  },portion),
  shop('linen-bank',[1.482,.984,1.884],{
    use:'Laundry exchange by the public baths. Place dirty returns in front, with side room for the wringer or steriliser.',
    clearance:[.22,.15,.96,.31],
    sockets:[{name:'anchor',at:[0,0,0],normal:[0,-1,0]}],
  },linenBank),
  shop('clog-rack',[1.346,.904,1.106],{
    use:'Pool clog loan stand. Keep the operator face open and allow a hand at the sides to turn or brush each pair.',
    clearance:[.16,.12,.89,.22],
    sockets:[{name:'base',at:[0,0,0],normal:[0,-1,0]}],
  },clogRack),
  shop('deepwell-bath',[7.8,5.52,4.9],{
    use:'Public baths and laundry. Face the ticket counter into the concourse, leave the left passage open to the wash rooms and reserve the counter pad for a soap mill.',
    clearance:[.24,.86,2.02,.69],
    sockets:[
      {name:'supply',at:[.148,.521,-2.661],normal:[0,0,-1]},
      {name:'bar-mill',at:[1.62,1.013,1.256],normal:[0,1,0]},
      {name:'dry-deck',at:[-2.213,0,-.647],normal:[0,-1,0]},
    ],
  },baths),
  shop('trial-lenses',[.966,.714,.608],{
    use:'Dispensing counter trial kit. Maintain an open display arc above the sample racks and space for a technician to reach the front row.',
    clearance:[.09,.06,.31,.21],
    sockets:[{name:'foot',at:[0,0,0],normal:[0,-1,0]}],
  },trials),
  shop('toric-lap',[.936,.732,.864],{
    use:'Small optical grinder for reshaping lenses. Keep the swarf tray clear in front and allow space for the feed wheel and coolant.',
    clearance:[.11,.07,.38,.19],
    sockets:[{name:'foot',at:[0,0,0],normal:[0,-1,0]}],
  },lap),
  shop('collimator',[1.684,1.208,2.091],{
    use:'Floor-standing lens alignment stand. Orient its marked axis into a dim bay. Preserve the front adjustment arc and access to the return mirror.',
    clearance:[.27,.21,.93,.24],
    sockets:[{name:'foot',at:[0,0,0],normal:[0,-1,0]}],
  },collimator),
  shop('parallax-optics',[7.01,4.95,4.89],{
    use:'Lens resurfacing dispensary. Fit the lap to the left pad and trial case to the middle pad. Keep the side fitting route and the rear transfer aisle clear.',
    clearance:[.34,.56,1.83,.64],
    sockets:[
      {name:'lap',at:[-1.971,1.083,1.022],normal:[0,1,0]},
      {name:'trials',at:[-.33,1.083,1.212],normal:[0,1,0]},
      {name:'deck',at:[-.97,0,.61],normal:[0,-1,0]},
    ],
  },parallax),
  shop('tracking-rig',[.91,.641,.81],{
    use:'Arc tracking sample bench. Leave a clean zone around the closed test position with room for the witness tray and manual feed.',
    clearance:[.14,.09,.56,.28],
    sockets:[{name:'foot',at:[0,0,0],normal:[0,-1,0]}],
  },tracking),
  shop('bushing-cart',[2.18,1.56,1.96],{
    use:'Insulator trolley parked with its brake jack down. Leave through space for the draw handle and side access for a separate lifting sling.',
    clearance:[.32,.19,.84,.48],
    sockets:[{name:'jack',at:[0,0,0],normal:[0,-1,0]}],
  },carriers),
  shop('arc-chute-exchange',[2.312,1.56,2.711],{
    use:'Traction spares pass-through for worn arc chutes, divider fins and terminal shoes. Protect the drawer stops, grit apron and shutter return.',
    clearance:[.23,.47,1.27,.46],
    sockets:[{name:'deck',at:[0,0,0],normal:[0,-1,0]}],
  },exchange),
  shop('flashover-works',[8.14,6.08,5.93],{
    use:'Traction porcelain depot. Park a trolley under the empty hook, mount an inspection rig on the right, and reserve the centre path for stock transfer.',
    clearance:[.54,.73,2.41,1.27],
    sockets:[
      {name:'trolley',at:[-2.098,.104,1.349],normal:[0,1,0]},
      {name:'sample',at:[1.873,1.167,1.162],normal:[0,1,0]},
      {name:'deck',at:[1.125,0,.115],normal:[0,-1,0]},
    ],
  },depot),
  shop('assay-balance',[.834,.652,.79],{
    use:'Pawnbroker’s bench balance. Keep the side arms clear and the tray within reach from the counter opening.',
    clearance:[.1,.07,.41,.22],
    sockets:[{name:'sole',at:[0,0,0],normal:[0,-1,0]}],
  },balance),
  shop('reclaim-case',[1.617,1.174,1.608],{
    use:'Redemption lots and impounded contacts on display. Protect the open collection drawer and the hinged lid from through traffic.',
    clearance:[.19,.17,.91,.37],
    sockets:[{name:'foot',at:[0,0,0],normal:[0,-1,0]}],
  },reclaim),
]
