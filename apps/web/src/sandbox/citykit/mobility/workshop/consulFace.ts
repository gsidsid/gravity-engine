import type { V } from '../../../vessel/geometry'
import { type Car,iron,seal } from '../../../urban/fleet/schedule'
import { metal } from '../../../port/metalwork'
import { press } from '../motor/pressingDie'
import { flank,insert } from '../heavy/form'
import { cast,flint } from './marqueShell'
import { garnet } from './shop'

// Plan of the outer die from the side of the radiator, round the rim
// of the lamp and into the wing. The outer edge is a painted pier. The
// glass and aluminium lamp cassette withdraw forward between the piers.
// Each station stores transverse reach, length, and radial drawing axis.
const rim=[
  [.338,2.861,0,1],[.417,2.876,.018,1],[.779,2.882,0,1],
  [.936,2.88,.037,.999],[.963,2.876,.244,.97],[.996,2.862,.594,.804],
  [1.018,2.834,.883,.469],[1.029,2.794,.995,.102],[1.032,2.732,1,0],
  [1.031,2.654,1,0],[1.025,2.596,1,0],[1.007,2.467,1,0],
]
const amber=metal.glass(0x985727)

export function consulFace(b:Car,s:number,q:number){
  const {fine,mid,t}=b
  const ids=fine?rim.map((_,i)=>i):mid?[0,1,3,4,5,6,7,9,10,11]:[0,2,4,6,8,11]
  const upper=s>0?.748:.802,lower=s>0?.545:.595
  const station=(i:number)=>(y:number,depth:number):V=>{
    const [x,z,nx,nz]=rim[i]
    // Beyond the bend radius the hidden flange draws away diagonally,
    // keeping neighbouring stations in order on the inner surface.
    const root=Math.min(0,depth+.046)
    return [q*(x+nx*(depth-root)+.5*root),y,s*(z+nz*(depth-root)+.5*root)]
  }
  const cap=ids.map(i=>{
    const p=station(i),v=upper
    if(!mid)return [p(v-.002,-.086),p(v,.001),p(v+.048,0),
      p(.893,-.005),p(.921,-.005),p(.963,-.037),p(.985,-.168)]
    return [p(v-.002,-.082),p(v,-.008),p(v+.005,.003),p(v+.011,.004),
      p(v+.026,.001),p(.855,-.003),p(.889,-.005),p(.893,-.002),
      p(.921,-.002),p(.925,-.008),p(.954,-.012),p(.972,-.033),
      p(.982,-.077),p(.987,-.197)]
  })
  const valance=ids.map(i=>{
    const p=station(i),v=lower
    if(!mid)return [p(v+.001,-.077),p(v-.002,.003),p(v-.038,0),
      p(.443,-.104),p(.368,-.16)]
    return [p(v+.002,-.079),p(v,-.009),p(v-.006,.003),p(v-.02,.004),
      p(v-.029,.002),p(v-.044,-.009),p(v-.06,-.037),
      p(.451,-.105),p(.383,-.158),p(.332,-.189)]
  })
  const hand=s*q
  if(mid){
    press(b,seal,cap,hand,0,1)
    press(b,b.accent,cap,hand,1,3)
    press(b,b.ink,cap,hand,3,6)
    press(b,iron,cap,hand,6,7)
    press(b,b.accent,cap,hand,7,8)
    press(b,b.ink,cap,hand,8,13)
    press(b,seal,valance,-hand,0,1)
    press(b,flint,valance,-hand,1,2)
    press(b,b.ink,valance,-hand,2,5)
    press(b,b.ink,valance,-hand,5,7)
    press(b,cast,valance,-hand,7,9)
  }else{
    press(b,b.ink,cap,hand,0,3)
    press(b,b.accent,cap,hand,3,4)
    press(b,b.ink,cap,hand,4,6)
    press(b,b.ink,valance,-hand)
  }
  for(const a of [0,ids.length-1]){
    const hint:V=a?[0,0,-s]:[-q,0,0]
    for(const rows of [cap,valance]){
      const r=rows[a]
      for(let i=2;i<r.length;i++)t.face([r[0],r[i-1],r[i]],b.ink,hint)
    }
  }
  // A side die bridges the lamp jambs and the taper below the rub
  // moulding. Only the small repeater interrupts the return.
  const cheeks=ids.filter(i=>i>=4).map(i=>{
    const p=station(i),k=i===4?-.011:0
    if(!mid)return [p(.294,-.124),p(.392,-.021),p(lower,.001),p(upper,.001),p(upper+.014,-.093)]
    return [p(.28,-.128),p(.309,-.069),p(.35,-.031),p(.447,-.011),
      p(lower-.036,-.003),p(lower,.001),p(lower+.024,.003+k),
      p(upper-.02,.003+k),p(upper,.001),p(upper+.009,-.075)]
  })
  press(b,b.ink,cheeks,hand)
  const edge=cheeks[0],tip:V=[q*.917,upper-.097,s*2.781]
  for(let i=1;i<edge.length;i++)t.face([tip,edge[i-1],edge[i]],iron,[-q,0,0])
  if(!mid)return
  const f=flank(q)
  // A removable lower shoe carries the end of the air dam under the
  // upright. Its profile disappears into the wing behind the marker.
  const shoe=ids.filter(i=>i>=4).map(i=>{
    const p=station(i)
    return [p(.252,-.192),p(.26,-.123),p(.279,-.085),
      p(.304,-.064),p(.328,-.054),p(.346,-.082)]
  })
  press(b,cast,shoe,hand,0,3)
  press(b,iron,shoe,hand,3,5)
  const h=s>0?.653:.702
  insert(b,cast,[q*1.039,h,s*2.708],f,.171,.052,.011,.114,.005)
  insert(b,s>0?amber:garnet,[q*1.044,h,s*2.708],f,.143,.026,.006,.032,.003)
  if(fine)t.beam(b.accent,[q*1.04,h+.018,s*2.64],[q*1.04,h+.018,s*2.777],.004,.009)
}
