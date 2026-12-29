import { type Car, seal, iron, sides } from '../../../urban/fleet/schedule'
import type { V } from '../../../vessel/geometry'
import { rib, type Frame } from '../motor/monocoque'
import { press } from '../motor/pressingDie'
import { flank } from '../heavy/form'
import { metal } from '../../../port/metalwork'
import { cast } from './marqueShell'
import { coal, edge, scrub, nickel } from './shop'

// Pressing stations in vehicle coordinates. The hinge centres, both
// hand pockets and the detachable stone shield share the same datums.
// The rolled metal changes section across the car, never in height.
const posts=[-.94,-.184,.944]
const pulls=[-.704,.044]
const wear=metal.satin(0x656966)
const cap=metal.satin(0x98938a)
const shut=.008
const railHeight=.864
const handHeight=.683

// Replaceable rock guard, flat from wheelhouse to wheelhouse. The
// ends roll into the wheel returns in plan. The lower fold drains at
// both jacking points and the metal flange stays behind the rubber.
function plinth(b:Car,s:number){
  const stations=[
    [-1.083,.89],[-1.06,.915],[-1.022,.935],[-.966,.939],
    [-.893,.94],[.897,.94],[.977,.938],[1.023,.928],[1.046,.907],[1.061,.886],
  ].filter((_,i)=>b.mid||![1,3,6,8].includes(i))
  const rows=stations.map(([z,x])=>{
    const p=(d:number,y:number):V=>[s*(x-d),y,z]
    if(!b.mid)return [p(.122,.252),p(.019,.242),p(0,.286),p(.026,.348),p(.087,.352)]
    if(!b.fine)return [p(.127,.252),p(.021,.242),p(0,.264),p(.009,.286),p(.004,.319),p(.013,.334),p(.078,.352)]
    return [p(.127,.252),p(.026,.242),p(.011,.245),p(.002,.254),p(0,.266),
      p(.003,.279),p(.012,.281),p(.012,.29),p(.004,.292),p(.003,.319),
      p(.005,.326),p(.011,.332),p(.02,.334),p(.026,.349),p(.078,.352)]
  })
  if(!b.mid)press(b,iron,rows,-s)
  else if(!b.fine){
    press(b,iron,rows,-s,0,2)
    press(b,cast,rows,-s,2,4)
    press(b,wear,rows,-s,4,5)
    press(b,coal,rows,-s,5)
  }else{
    press(b,iron,rows,-s,0,3)
    press(b,cast,rows,-s,3,5)
    press(b,seal,rows,-s,5,8)
    press(b,iron,rows,-s,8,10)
    press(b,wear,rows,-s,10,12)
    press(b,coal,rows,-s,12)
  }
  for(const j of [0,rows.length-1]){
    const r=rows[j],a:V=[s*(stations[j][1]-.069),.281,r[0][2]]
    for(let i=1;i<r.length;i++)b.t.face([a,r[i-1],r[i]],iron,[0,0,j?1:-1])
  }
  if(!b.fine)return
  for(const q of sides){
    const at:V=[s*.941,.263,q*.769]
    edge(b,at,flank(s),wear,.108,.026,.019,.004)
    scrub(b,at,flank(s),.087,.009,27*q+17*s)
  }
}

// The broad face carries a narrow shoulder break. A swaged hand
// pocket is pressed into the same sheet as the door, with a separate
// captive lever. The door hem folds under the lower shut.
function skin(s:number,z:number,inset=0,draw=0){
  const side=.942-.008*z*z
  const p=(x:number,y:number,k=0):V=>[s*(side-x-inset*k-draw),y,z]
  return [
    p(.075,.347),p(.023,.343),p(.013,.349),p(.009,.356),
    p(.008,.382),p(.007,.393),p(.009,.397),p(.014,.404),
    p(.014,.424),p(.009,.505),p(.006,.614),
    p(.005,.635),p(.005,.646,.58),p(.005,.65,1),
    p(.004,.701,1),p(.004,.707,.63),p(.004,.716),
    p(.003,.749),p(0,.77),p(-.001,.782),p(0,.791),
    p(.004,.798),p(.011,.808),p(.02,.818),p(.039,.854),p(.048,.871),
  ]
}

function leaf(b:Car,s:number){
  const {mid,fine}=b
  const road=(r:V[])=>[
    r[0],r[2],r[5],r[7],r[9],r[11],r[13],r[14],r[16],r[18],r[20],r[22],r[23],r[25],
  ]
  const far=(r:V[])=>[r[0],r[2],r[8],r[18],r[20],r[25]]
  const draw=(rows:V[][])=>{
    if(!mid){
      const a=rows.map(far)
      press(b,coal,a,-s,0,1)
      press(b,b.ink,a,-s,1,2)
      press(b,b.ink,a,-s,2,4)
      press(b,b.ink,a,-s,4)
      return
    }
    if(!fine){
      const a=rows.map(road)
      press(b,seal,a,-s,0,1)
      press(b,b.ink,a,-s,1,2)
      press(b,b.ink,a,-s,2,3)
      press(b,b.ink,a,-s,3,9)
      press(b,b.ink,a,-s,9,11)
      press(b,b.ink,a,-s,11)
      return
    }
    press(b,seal,rows,-s,0,2)
    press(b,b.ink,rows,-s,2,5)
    press(b,b.ink,rows,-s,5,8)
    press(b,b.ink,rows,-s,8,17)
    press(b,b.ink,rows,-s,17,21)
    press(b,b.ink,rows,-s,21)
  }
  for(const [i,z] of pulls.entries()){
    const a=posts[i]+shut*.5,c=posts[i+1]-shut*.5
    const handles=fine?[
      [-.145,0],[-.118,.008],[-.108,.014],[-.081,.016],
      [.078,.016],[.104,.014],[.118,.007],[.145,0],
    ]:mid?[[-.14,0],[-.103,.014],[.102,.014],[.142,0]]:[]
    const rows=[skin(s,a),...handles.map(([u,k])=>skin(s,z+u,k)),skin(s,(z+c)*.5),skin(s,c)]
    draw(rows)
    if(mid)pull(b,s,z)
  }
  for(const [i,z] of posts.entries()){
    const notch=(q:number,d:number)=>skin(s,z+q,0,d)
    const g=[notch(-.004,0),notch(-.0023,.003),notch(.0023,.003),notch(.004,0)]
    if(mid){
      if(fine){
        draw(g.slice(0,2))
        press(b,seal,g.slice(1,3),-s)
        draw(g.slice(2))
      }else press(b,seal,[g[0],notch(0,.003),g[3]].map(road),-s)
    }else press(b,seal,[g[0],g[3]].map(far),-s)
    if(i===1)continue
    const d=i?1:-1
    const turn=(u:number,k:number)=>skin(s,z+d*u).map(([x,y,v]):V=>
      [x-s*k*(y<.42?.057:y<.8?.03:.017),y,v])
    const wrap=[turn(.004,0),turn(.061,.022),turn(.099,.268),turn(.119,1)]
    if(!fine)wrap.splice(1,1)
    draw(i?wrap:wrap.reverse())
  }
}

// Shut flush across the pocket with the hinge hidden under a thin
// leading cap. No separate plinth under the handle or dangling handle
// ends. The same 683 mm centre line extends to the tail guide.
function pull(b:Car,s:number,z:number){
  const stations=[
    [-.112,.51],[-.107,.87],[-.098,1],[-.071,1],[.062,1],[.097,1],[.108,.869],[.112,.53],
  ].filter((_,i)=>b.fine||i===0||i===2||i===5||i===7)
  const rows=stations.map(([u,k])=>{
    const q=z+u
    const p=(x:number,h:number):V=>[s*(x-.008*q*q),handHeight+h*k,q]
    return [p(.909,-.026),p(.931,-.026),p(.935,-.023),p(.936,-.012),p(.944,-.01),
      p(.947,-.006),p(.947,.006),p(.944,.011),p(.94,.013),p(.909,.013)]
  })
  press(b,coal,rows,-s,0,4)
  press(b,nickel,rows,-s,4,7)
  press(b,b.ink,rows,-s,7)
  for(const i of [0,rows.length-1]){
    const row=rows[i],out:V=[0,0,i?1:-1]
    const d:V=[row[0][0],handHeight-.003,row[0][2]]
    for(let j=1;j<row.length;j++)b.t.face([d,row[j-1],row[j]],cast,out)
  }
  if(!b.fine)return
  const x=.947-.008*z*z
  b.t.box(coal,[s*(x-.001),handHeight,z+.064],[.006,.014,.004])
  if(z>0){
    b.t.box(iron,[s*(x-.002),handHeight,z-.081],[.008,.009,.021],.002)
  }
}

// A horizontal glazing scraper and its satin undercut span both leaves.
// The upper rubber follows the actual glass edge. Only the black infill
// widens under the rear quarter. The blade stays level to the mirror.
function belt(b:Car,s:number,f:Frame){
  const spans=!b.mid?[[-2.042,-1.712,-.184,1.358,1.532]]:[
    [-2.042,-1.972,-1.819,-1.712,-1.51,-1.09,-.944],
    [-.936,-.63,-.188],[-.18,.108,.94],[.948,1.07,1.358,1.49,1.532],
  ]
  for(const span of spans){
    const rows=span.map(z=>{
      const [,,,ledge,,rail,h]=rib(f,z)
      const aft=Math.min(1,Math.max(0,(-z-1.71)/.332))
      const forward=Math.max(0,(z-1.36)/.172)
      const root=railHeight+.102*aft-.029*forward
      const x=Math.max(ledge+.006,.919-.024*aft-.026*forward)
      const p=(w:number,y:number):V=>[s*w,y,z]
      if(!b.mid)return [p(x-.05,root-.026),p(x,root-.012),p(rail+.007,h+.003),p(rail-.009,h-.009)]
      if(!b.fine)return [p(x-.051,root-.028),p(x,root-.014),p(x-.003,root-.005),
        p(x-.013,root+.007),p(rail+.013,h+.004),p(rail-.011,h-.021)]
      return [p(x-.051,root-.028),p(x-.01,root-.025),p(x-.002,root-.02),p(x,root-.014),
        p(x,root-.008),p(x-.003,root-.005),p(x-.009,root-.004),p(x-.012,root+.001),
        p(x-.013,root+.007),p(x-.024,root+.014),p(rail+.024,h-.011),
        p(rail+.013,h+.004),p(rail-.007,h+.004),p(rail-.011,h-.021)]
    })
    if(!b.mid)press(b,iron,rows,-s)
    else if(!b.fine){
      press(b,b.ink,rows,-s,0,1)
      press(b,cap,rows,-s,1,2)
      press(b,seal,rows,-s,2)
    }else{
      press(b,b.ink,rows,-s,0,3)
      press(b,cap,rows,-s,3,6)
      press(b,seal,rows,-s,6,9)
      press(b,coal,rows,-s,9,11)
      press(b,seal,rows,-s,11)
    }
    // Terminate the visible lip at the folded return. Leave the
    // buried edge at the back of the scraper open so the inward
    // section cannot fold back across the outside face.
    for(const i of [0,rows.length-1]){
      const face=rows[i].slice(0,-1)
      const center:V=[s*(Math.abs(face[0][0])-.117),face[0][1],face[0][2]]
      for(let j=1;j<face.length;j++)b.t.face([center,face[j-1],face[j]],iron,[0,0,i?1:-1])
    }
  }
}

export function namiDoors(b:Car,s:number,f:Frame){
  plinth(b,s)
  leaf(b,s)
  belt(b,s,f)
}
