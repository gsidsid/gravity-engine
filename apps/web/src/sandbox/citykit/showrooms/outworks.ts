import { metal } from '../../port/metalwork'
import { both, iron, type Drawing } from './stock.ts'
import { seat, type Seat } from './outworksSeat.ts'
import { apron, bezel, returnAir } from './outworksApron.ts'
import { rain } from './outworksRain.ts'
import { winter } from './outworksWinter.ts'
import { dry } from './outworksDry.ts'

// The blind side is the back of the two lifts. No secondary facade is
// needed over the public view on the other side. The blind interval
// |x| 67.7–95.5 comes from the original 27.8 m lift core in frame.ts.
function bearing(q:Seat) {
  const {h,end,mid,fine,wall,rib,lip,pad,block,pier,lock}=q
  const y=h.floor, cap=h.soffit
  // Plumb post on the existing perimeter slab. Tie back to the two
  // exposed stub shafts at foot and head, clear of their cooling ribs.
  pier(rib,100.23,52.96,y-.36,h.roof+.44,5.03,2.28,.36)
  block(wall,100.17,y+.56,54.23,7.94,2.38,5.31,.27)
  block(rib,100.58,cap+.49,54.14,8.35,4.57,4.63,.22)
  for(const a of [y+2.88,cap-1.41]){
    block(iron,106.04,a,51.41,11.9,3.13,4.78,.29)
    block(lip,108.12,a-.07,53.91,6.42,2.16,.79,.15)
    if(mid) {
      for(const b of both)block(pad,108.11+2.13*b,a,54.39,.73,1.68,.33,.064)
      if(fine)for(const b of both)lock(108.11+b*2.13,a+.25,54.55,.223)
    }
  }
  if(end>0)return
  // Rear pressure box is completely outside the glass. Front and
  // bottom opening extents are shared with the two end columns.
  pier(pad,82.07,52.87,y-.24,cap+.51,25.89,1.76,.17)
  for(const s of both)pier(rib,82.07+s*12.28,54.21,y+.09,cap+.03,1.68,2.36,.14)
  block(rib,82.07,y+1.14,54.66,26.03,2.54,4.51,.096)
  block(lip,82.07,y+2.33,55.21,26.64,.28,4.26,.065)
}

// All exposed tie plates are surveyed against the unchanged baseline
// hall. Keep relay poles in their original locations. Obstruction lamps
// sit on the new highest outer bearings at all drawing distances.
export function outworks(d:Drawing){
  for(const end of both){
    apron(d,end)
    bezel(d,end)
    for(const hand of both){
      const q=seat(d,hand,end)
      returnAir(q)
      bearing(q)
      const [x,y,z]=d.ice?winter(q):d.sand?dry(q):rain(q)
      q.pier(iron,x,z,y-.24,y+1.12,.52,.55,.044)
      q.block(metal.optic(0xff6451),x,y+1.25,z,.43,.36,.442,.046)
    }
  }
}
