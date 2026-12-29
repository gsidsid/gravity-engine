import { metal } from '../../port/metalwork'
import { type Stall, cabinet, register, pair, up, nickel, lead, gold,
  ash, walnut, tan, skin, linen, reed } from './arcadeKit'
import { rootBox, nurseryBench } from './arcadeNurseryBed'
import { potting } from './arcadeNurseryTools'

const kraft=metal.grit(0xc29c6d)

// Pull cut lengths of paper over the hinged fence. Keep the entire
// receiving side of the counter free for customers carrying a root ball.
function packing(b:Stall){
  cabinet(b,1.167,.081,2.074,.917,1.654,b.field,ash)
  register(b,.517,.915,.636)
  const {detail,t,at,rod,box}=b
  if(!detail){
    box(walnut,1.458,.95,-.349,1.12,.079,.474)
    for(const s of pair)box(lead,1.458+s*.473,1.069,-.391,.056,.233,.214)
    rod(nickel,[.907,1.136,-.387],[2.008,1.136,-.387],.028,16)
    rod(kraft,[1.057,1.136,-.387],[1.854,1.136,-.387],.134,26)
    box(lead,1.456,1.007,-.177,.989,.058,.046)
    return
  }
  for(const s of pair){
    const x=1.458+s*.407
    t.band(tan,at(x,1.136,-.387),-.018,.017,.062,.024,0,11)
    box(gold,1.458+s*.462,1.004,-.173,.04,.078,.078)
  }
  // Tail hanging off the roll, held on the table by a serrated straightedge.
  b.beam(kraft,[1.454,1.126,-.262],[1.454,.931,-.094],.012,.779)
  box(skin,1.453,.929,-.014,.778,.027,.183)
  box(nickel,1.458,1.026,-.151,.892,.013,.029)
  const c=at(.586,.917,-.197)
  t.band(walnut,c,-.007,.027,.118,0,0,13,up)
  t.band(reed,c,.024,.169,.087,0,.008,13,up)
  t.band(linen,c,.159,.198,.073,0,.007,12,up)
  t.band(ash,c,.178,.231,.033,.016,0,10,up)
  rod(reed,[.574,1.008,-.125],[.632,.932,.035],.006,6)
  box(tan,.605,.931,.098,.237,.032,.139)
  box(skin,.572,.951,.126,.197,.017,.122)
}

// The sales bench, packing station and wash end each have their own
// frame and height. The canopy and counter sign are built by arcadeMarket.
export function planting(b:Stall){
  rootBox(b)
  nurseryBench(b)
  packing(b)
  potting(b)
}

