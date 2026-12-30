import type { Yard } from '../../urban/admiralty/works'
import { interval, type Book } from './plan'
import { station, clearance, type Fitting } from './slipwayShop'
import { rotator } from './slipwayStoresLiner'
import { testCell, cartridgeBank } from './slipwayStoresYard'

// The central lane and hatch lines (-1299..-1228) stay open from the
// gate to the sill. Cross-haul and lift travel have separate reservations
// around z=-352 and z=112. Each stationary load sits on the real slab.
const bed=-342
const stock:[x:number,z:number,part:Fitting,s:number][]=[
  [-1210,325,'tender',1],
  [-1193,206,'fire',-1],
  [-1319,210,'cooler',1],
  [-1210,-91,'freight',1],
  [-1196,-167,'press',-1],
  [-1322,-37,'reel',1],
]
export function slipwayStores(book:Book) {
  const shelf=stock.map(([x,z,part])=>{
    const [u,v,h]=clearance[part]
    return interval(x-u,x+u,z-v,z+v,bed,bed+h)
  })
  book('engine stores',[
    // Do not close the higher air gap above the workpiece or behind the
    // travelling scanner with a single tall collision box for the shop.
    interval(-1369,-1303,244,312,bed,-325),
    interval(-1361,-1311,256,301,-326,-285),
    interval(-1368,-1356,245,259,-330,-277),
    interval(-1364,-1328,245,259,-293,-276),
    interval(-1319,-1304,299,311,-331,-296),
    interval(-1337,-1311,299,311,-309,-296),
    interval(-1370,-1305,-268,-158,bed,-321),
    interval(-1367,-1325,-265,-161,-322,-286),
    interval(-1331,-1307,-261,-209,-322,-304),
    interval(-1224,-1186,222,288,bed,-310),
    ...shelf,
  ],d=>shop(d))
}

function shop(d:Yard) {
  rotator(d,-1336,bed,278)
  testCell(d,-1338,bed,-213)
  cartridgeBank(d,-1205,bed,255)
  for(const [x,z,part,s] of stock)station(d,x,bed,z,s,part)
}
