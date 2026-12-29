import { type Car, seal, iron, sides } from '../../../urban/fleet/schedule'
import type { V } from '../../../vessel/geometry'
import { rib, type Frame } from '../motor/monocoque'
import { press } from '../motor/pressingDie'
import { flank } from '../heavy/form'
import { metal } from '../../../port/metalwork'
import { cast, flint } from './marqueShell'
import { coal, edge, scrub, nickel } from './shop'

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
    const bend=k*k*k,side=.944-bend*.011
    // The top edge belongs to the glass slot. A horizontal shoulder
    // crease runs below it, then relaxes back into the rubbing strip.
    const y0=.354+bend*(aft?.087:.049)
    const y1=.652+(y-.8)*.721+.009*bend
    return [p(side-.059,y0-.026,0),p(side-.018,y0-.008,0),
      p(side-.009,y0+.008,.041),p(side-.008,y0+.032,.082),
      p(side-.015,y0+.048,.132),p(side-.02,y0+.075,.194),
      p(side-.017,.56+.048*bend,.443),p(side-.013,y1-.023,.615),
      p(side-.002,y1+.009,.693),p(.943-.007*bend,y1+.048,.822),
      p(ledge+.012,y-.032,.973),p(ledge+.009,y,1),
      p(ledge-.008,y+.026,1),p(rail+.008,h+.003,1),p(rail-.008,h-.009,1)]
  }
  const draw=(skin:V[][])=>{
    press(b,coal,skin,-s,0,2)
    press(b,cast,skin,-s,2,4)
    press(b,flint,skin,-s,4,5)
    press(b,b.ink,skin,-s,5,8)
    press(b,b.ink,skin,-s,8,11)
    press(b,b.ink,skin,-s,11,13)
    press(b,seal,skin,-s,13)
  }
  const skin=(fine?[0,.055,.142,.297,.512,.72,.887,.952,1]:
    mid?[0,.198,.541,.863,1]:[0,.612,1]).map(row)
  if(!mid){
    const m=skin.map(r=>[r[0],r[2],r[5],r[8],r[11],r[13]])
    press(b,iron,m,-s,0,2)
    press(b,b.ink,m,-s,2)
    return
  }
  function reveal(row:V[],d:number,centre:boolean){
    const path=(z:number,t:number)=>row.map(([x,y,v]):V=>[x-s*t,y,v+z*d])
    const flow=(rows:V[][])=>d<0?rows.reverse():rows
    const p=path(.002,.0017),q=path(.0072,.0017),w=path(.0092,0)
    draw(flow([row,p]))
    press(b,seal,flow(fine?[p,path(.0046,.0037),q]:[p,q]),-s)
    draw(flow([q,w]))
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
  pull(b,s,aft?-.713:.025,aft?.724:.692)
}

// The moving face lifts around a short satin cam. Roll the top of the
// grip over the dark recess and cut its rear pivot back into the door.
function pull(b:Car,s:number,z:number,y:number){
  const stations=[[-.124,.232,-.007],[-.113,.79,-.003],[-.085,.999,0],
    [-.072,1,.002],[.028,.975,.004],[.084,.841,.003],[.11,.456,0],[.118,.163,-.003]]
  const rows=stations.filter((_,i)=>b.fine||i===0||i===2||i===5||i===7).map(([u,k,r])=>{
    const p=(x:number,h:number):V=>[s*(x+.004*(k-1)),y+h*k+r,z+u]
    return [p(.914,-.024),p(.946,-.036),p(.95,-.029),p(.949,-.019),
      p(.951,-.004),p(.962,-.001),p(.963,.009),p(.961,.017),
      p(.949,.026),p(.914,.016)]
  })
  press(b,b.ink,rows,-s,0,2)
  press(b,seal,rows,-s,2,5)
  press(b,nickel,rows,-s,5,8)
  press(b,b.ink,rows,-s,8)
  // Return the ends to the attachment flange below the eye line.
  for(const i of [0,rows.length-1]){
    const a=rows[i],n:V=[0,0,i?1:-1]
    const mid:V=[a[0][0],(a[0][1]+a[9][1])*.5,a[0][2]]
    for(let j=1;j<a.length;j++)b.t.face([mid,a[j-1],a[j]],j<5?coal:iron,n)
  }
  if(b.fine){
    b.t.box(iron,[s*.958,y+.007,z-.085],[.012,.019,.007])
    b.t.box(coal,[s*.959,y+.009,z-.103],[.012,.014,.014],.003)
  }
}

const champagne=metal.satin(0x908574), pewter=metal.satin(0x8c9395)

// Assemble the sash rail in four serviceable lengths. The top edge
// bears against the wiper bead. Its polished return curls around the
// laminated quarter and visually unites both ends of the pressed belt.
function belt(b:Car,s:number,f:Frame){
  const heel=b.theme==='badlands'?champagne:pewter
  // Door pressings swell over the wheel tubs. The glass, by contrast,
  // is one continuous ruled surface up to each post. Let the elastomer
  // foot take up the difference, leaving a straight visible belt.
  const datum=(z:number)=>{
    const [a,c]=z< -1.51?[-2.061,-1.51]:z< -.184?[-1.51,-.184]:z<.944?[-.184,.944]:[.944,1.611]
    const h=rib(f,a)[6]
    return h+(z-a)*(rib(f,c)[6]-h)/(c-a)
  }
  if(!b.mid){
    const row=[-2.059,-1.51,-.937,-.184,.944,1.492].map(z=>{
      const x=rib(f,z)[5],h=datum(z)
      return [[s*(x+.061),h-.04,z],[s*(x+.039),h+.003,z],[s*(x-.008),h+.007,z]] as V[]
    })
    press(b,iron,row,-s)
    return
  }
  for(const span of [
    [-2.057,-1.93,-1.712,-1.51,-1.09,-.946],
    [-.939,-.63,-.188],[-.18,.108,.943],[.951,1.07,1.411,1.536],
  ]){
    const rows=span.map(z=>{
      const [,,,,,rail,land]=rib(f,z),h=datum(z)
      const x=rail+.364*Math.max(0,land-h)
      const k=z< -1.8?1+1.18*(z+1.8):z>1.411?1-(z-1.411)*3.7:1
      const p=(u:number,v:number):V=>[s*(x+u*k),h+v*k,z]
      return [p(.009,-.059),p(.059,-.038),p(.057,-.026),p(.052,-.019),
        p(.04,-.009),p(.025,-.002),p(-.008,.006),p(-.012,-.032)]
    })
    press(b,coal,rows,-s,0,3)
    press(b,heel,rows,-s,3,5)
    press(b,seal,rows,-s,5)
    for(const i of [0,rows.length-1]){
      b.t.face(rows[i],iron,[0,0,i?1:-1])
    }
  }
}

// The lower C-post terminates in a formed boot over the rear-belt
// anchorage. Its exposed cheek follows the pillar rake. Leave all of
// the aperture clear and turn the tread of the boot into the sash.
function socket(b:Car,s:number){
  if(!b.fine)return
  const ribs=[[.003,.063,.043],[.029,.058,.054],[.079,.047,.049],
    [.124,.041,.044],[.206,.035,.041],[.242,.032,.037],[.258,.03,.023]]
  const rows=ribs.map(([u,w,k])=>{
    const p=(d:number,q:number):V=>[s*(.843-.17*u+d),.963+.548*u,-1.51+.519*u+w*q]
    return [p(-.013,-.841),p(k*.53,-1),p(k*.916,-.807),p(k,-.564),
      p(k*.978,.29),p(k*.889,.43),p(k*.881,.663),p(k*.71,.94),p(-.009,.981)]
  })
  press(b,iron,rows,s,0,3)
  press(b,coal,rows,s,3,5)
  press(b,flint,rows,s,5,6)
  press(b,iron,rows,s,6)
  for(const i of [0,rows.length-1])b.t.face(rows[i],cast,[0,i?1:-1,0])
}

export function namiDoors(b:Car,s:number,f:Frame){
  plinth(b,s)
  belt(b,s,f)
  socket(b,s)
  leaf(b,s,f,true)
  leaf(b,s,f,false)
}
