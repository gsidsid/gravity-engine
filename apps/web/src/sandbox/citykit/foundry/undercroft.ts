import { asset, type CityAsset } from '../asset.ts'
import { bench } from '../market/craft.ts'
import { baySocket, bearing, foot, lane, passageSockets, socket, wallBay } from './undercroft/site.ts'
import { wage } from './undercroft/wage.ts'
import { petition } from './undercroft/petition.ts'
import { curtain } from './undercroft/curtain.ts'
import { rainhall } from './undercroft/rainhall.ts'
import { frosthall } from './undercroft/frosthall.ts'
import { sandhall } from './undercroft/sandhall.ts'

export const undercroft:CityAsset[]=[
  asset('public-space','public-foundry-gallery',[8.6,5.2,4.84],{
    use:'Through walk along X at y = 0.42. Butt the ends against another walk or a flush landing. Seat the two wall fittings on the rear brackets facing +Z. Hang the air monitor below the clear soffit.',
    clearance:[0,.81,.29,.46],
    sockets:[
      ...passageSockets(),baySocket(-1.815,'west-bay'),baySocket(1.815,'east-bay'),
      socket('soffit',[0,bearing,lane],foot),
    ]
  },(w,theme,d)=>{
    const b=bench(w,theme,d)
    if(theme==='alpine')rainhall(b)
    else if(theme==='ice')frosthall(b)
    else sandhall(b)
  }),
  asset('public-space','public-foundry-draft-monitor',[1.552,1.976,bearing],{
    mount:'suspended',underside:3.328,clearance:[.017,.023,.019,0],
    use:'Clamp to a gallery soffit 3.88 m over the structural slab. The long nozzle axis runs across the pedestrian lane. Keep the sampler below clear of suspended displays.',
    sockets:[socket('drop',[0,bearing,0],[0,1,0])],
  },(w,t,d)=>curtain(bench(w,t,d))),
  wallBay('wage',2.246,0.881,2.601,
    'Fit against an allotment office or a gallery service wall. Seat the jamb at 1.55 m above the walk and retain a clear approach for presenting a badge and picking up the issued tabs.',
    wage),
  wallBay('petition',2.132,0.462,1.934,
    'Mount in the occupied street gallery or on a housing service wall. Keep 1.55 m from the walk to the centre of the back plate. Allow access to the issue lever below the incident register.',
    petition),
]
