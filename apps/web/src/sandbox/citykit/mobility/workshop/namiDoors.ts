import { type Car, seal, iron, sides, steel } from '../../../urban/fleet/schedule'
import type { V } from '../../../vessel/geometry'
import { rib, type Frame } from '../motor/monocoque'
import { press } from '../motor/pressingDie'
import { flank, pin } from '../heavy/form'
import { chalk, cast, flint } from './marqueShell'
import { coal, dish, edge, scrub } from './shop'

// The lower rail is part of the longitudinal crash box. A replaceable
// outer skin overlaps the flanges but stops clear of the lower drain.
function plinth(b:Car,s:number){
  const {mid,fine}=b
  const rows=[
    [-1.054,.897,.249,.457],[-1.013,.917,.231,.451],[-.933,.93,.219,.439],
    [-.798,.94,.216,.423],[-.322,.943,.214,.405],[.124,.944,.214,.402],
    [.702,.94,.217,.405],[.921,.933,.221,.413],[.999,.913,.239,.431],
    [1.036,.891,.256,.452],
  ].filter((_,i)=>mid||![1,3,5,7].includes(i)).map(([z,x,y,h])=>{
    const p=(u:number,v:number):V=>[s*(x-u),y+v*(h-y),z]
    if(!mid)return [p(.126,.018),p(.011,0),p(0,.318),p(.009,.84),p(.061,1)]
    return [p(.127,.022),p(.021,0),p(.006,.062),p(0,.151),
      p(0,.241),p(.007,.29),p(.018,.347),p(.019,.409),p(.012,.451),
      p(.01,.662),p(.015,.798),p(.023,.877),p(.076,1)]
  })
  if(!mid){
    press(b,iron,rows,-s)
    return
  }
  press(b,iron,rows,-s,0,4)
  press(b,flint,rows,-s,4,6)
  press(b,seal,rows,-s,6,8)
  press(b,cast,rows,-s,8,11)
  press(b,coal,rows,-s,11)
  for(const j of [0,rows.length-1])b.t.face(rows[j],iron,[0,0,j?1:-1])
  if(!fine)return
  // A scuffed wear block above each hoist notch.
  for(const q of sides){
    const at:V=[s*.946,.25,.721*q]
    edge(b,at,flank(s),cast,.173,.031,.044,.005)
    scrub(b,at,flank(s),.142,.016,q*11+31*s)
  }
}

function leaf(b:Car,s:number,f:Frame,aft:boolean){
  const {mid,fine}=b
  const row=(u:number)=>{
    const k=aft?1-u:u
    const z=-.184+(aft?-.756:1.127)*k
    const foot=-.184+(aft?-.808:1.171)*k
    const [,,,ledge,y,rail,h]=rib(f,z)
    const p=(x:number,y:number,t:number):V=>[s*x,y,foot+(z-foot)*t]
    const bend=k*k*k,side=.94-bend*.018
    // The top edge belongs to the glass slot. A horizontal shoulder
    // crease runs below it, then relaxes back into the rubbing strip.
    const y0=.368+bend*(aft?.036:.012)
    const y1=.664+(y-.8)*.591
    return [p(side-.059,y0-.026,0),p(side-.018,y0-.008,0),
      p(side-.009,y0+.008,.041),p(side-.008,y0+.032,.082),
      p(side-.015,y0+.048,.132),p(side-.019,y0+.078,.194),
      p(side-.014,.567+.026*bend,.443),p(side-.009,y1-.011,.615),
      p(side-.001,y1+.024,.693),p(.942-.006*bend,y1+.058,.822),
      p(ledge+.012,y-.032,.973),p(ledge+.009,y,1),
      p(ledge-.008,y+.026,1),p(rail+.008,h+.003,1),p(rail-.008,h-.009,1)]
  }
  const draw=(skin:V[][])=>{
    press(b,coal,skin,-s,0,2)
    press(b,b.ink,skin,-s,2,5)
    press(b,b.ink,skin,-s,5,8)
    press(b,b.ink,skin,-s,8,11)
    press(b,b.ink,skin,-s,11,13)
    press(b,seal,skin,-s,13)
  }
  const skin=(fine?[0,.055,.142,.297,.512,.72,.887,.952,1]:
    mid?[0,.198,.541,.863,1]:[0,.612,1]).map(row)
  if(!mid){
    const m=skin.map(r=>[r[0],r[2],r[5],r[8],r[11],r[13]])
    press(b,b.ink,m,-s)
    return
  }
  function reveal(row:V[],d:number,centre:boolean){
    const path=(z:number,t:number)=>row.map(([x,y,v]):V=>[x-s*t,y,v+z*d])
    const flow=(rows:V[][])=>d<0?rows.reverse():rows
    const p=path(.002,.0017),q=path(.0072,.0017),w=path(.0092,0)
    draw(flow(fine?[row,path(.0013,.00034),p]:[row,p]))
    press(b,seal,flow(fine?[p,path(.003,.0034),path(.0062,.0034),q]:[p,q]),-s)
    draw(flow(fine?[q,path(.0079,.00034),w]:[q,w]))
    if(centre)return
    const lap=(u:number,t:number)=>row.map(([x,y,v],i):V=>
      [x-s*t*(i<9?.054:.027),y,v+d*(.0092+u*.053)])
    draw(flow(fine?[w,lap(.403,.061),lap(.782,.409),lap(1,1)]:[w,lap(.67,.31),lap(1,1)]))
  }
  const c=aft?skin.length-1:0
  skin[c]=skin[c].map(([x,y,v])=>[x,y,v+(aft?-.0046:.0046)])
  draw(skin)
  if(aft)reveal(skin[c],1,true)
  reveal(aft?skin[0]:skin[skin.length-1],aft?-1:1,false)
  // Pivot pins and a real recess under each handle. The pull is
  // ceramic with a separate folded steel clasp on the lock end.
  const handle=(z:number,y:number)=>{
    const p=(x:number,h:number,d:number):V=>[s*x,y+h,z+d]
    const f=flank(s)
    dish(b,p(.945,0,0),f,b.ink,.214,.067,.056,.011,seal,.014)
    edge(b,p(.953,.009,.002),f,chalk,.176,.022,.016,.005)
    for(const u of sides){
      edge(b,p(.95,.002,.078*u),f,iron,.019,.032,.034,.005)
      if(fine)pin(b,p(.954,.01,.078*u),f,.004,steel)
    }
  }
  if(aft)handle(-.706,.732)
  else handle(.028,.699)
}

export function namiDoors(b:Car,s:number,f:Frame){
  plinth(b,s)
  leaf(b,s,f,true)
  leaf(b,s,f,false)
}
