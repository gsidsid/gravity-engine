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

// The traction tray has two jack shoes at ±.662 m. Wrap their exposed
// outside corners with the lower blade. A rolled stainless witness runs
// between the shoes, below the dark recess of the painted door counter.
function plinth(b:Car,s:number){
  const stations=[
    [-1.088,.895,.059],[-1.046,.911,.032],[-.956,.932,.012],[-.83,.943,0],
    [.814,.943,0],[.93,.931,.012],[1.018,.908,.031],[1.068,.89,.059],
  ].filter((_,i)=>b.fine||i===0||i===3||i===4||i===7||b.mid&&(i===2||i===5))
  const rows=stations.map(([z,x,h])=>{
    const p=(d:number,y:number):V=>[s*(x-d),y+h*(.349-y)/.159,z]
    if(!b.mid)return [p(.128,.21),p(.022,.19),p(0,.239),p(.027,.271),p(.006,.319),p(.02,.344),p(.081,.349)]
    if(!b.fine)return [p(.129,.207),p(.028,.19),p(.009,.211),p(0,.239),p(.028,.267),
      p(.026,.292),p(.007,.322),p(.017,.341),p(.073,.349)]
    return [p(.13,.213),p(.049,.19),p(.03,.19),p(.014,.197),p(.006,.206),p(0,.229),
      p(0,.238),p(.003,.242),p(.024,.25),p(.029,.262),p(.029,.283),
      p(.009,.313),p(.007,.323),p(.011,.333),p(.02,.339),p(.038,.346),p(.079,.349)]
  })
  if(!b.mid){
    press(b,iron,rows,-s,0,2)
    press(b,coal,rows,-s,2,3)
    press(b,b.ink,rows,-s,3,5)
    press(b,seal,rows,-s,5)
  }else if(!b.fine){
    press(b,iron,rows,-s,0,2)
    press(b,wear,rows,-s,2,3)
    press(b,coal,rows,-s,3,5)
    press(b,b.ink,rows,-s,5,7)
    press(b,seal,rows,-s,7)
  }else{
    press(b,iron,rows,-s,0,4)
    press(b,cast,rows,-s,4,5)
    press(b,wear,rows,-s,5,7)
    press(b,coal,rows,-s,7,10)
    press(b,b.ink,rows,-s,10,14)
    press(b,seal,rows,-s,14)
  }
  for(const j of [0,rows.length-1]){
    const r=rows[j],a:V=[s*(stations[j][1]-.071),.304,r[0][2]]
    for(let i=1;i<r.length;i++)b.t.face([a,r[i-1],r[i]],iron,[0,0,j?1:-1])
  }
  if(!b.fine)return
  for(const q of sides){
    const at:V=[s*.946,.214,q*.662]
    edge(b,at,flank(s),iron,.163,.033,.025,.005)
    scrub(b,at,flank(s),.131,.014,27*q+17*s)
  }
}

// A wide shallow draw carries the tyre-side stone shield up into the
// handle level. Blend the full depth of the pressing over the last
// 220 mm of each door. At the spring line the reference section is the
// actual quarter panel, eliminating the square end step of an applique.
function skin(s:number,z:number,inset=0,draw=0){
  const forward=z>0
  const travel=forward?1.07-z:1.09+z
  const a=Math.max(0,Math.min(1,travel/.22))
  const t=a*a*(3-2*a),toe=forward?.889:.894
  const p=(x:number,y:number,k=0):V=>{
    const base=y<.812
      ? toe+(.919-toe)*Math.max(0,y-.343)/.469
      : y<.825?.919-(y-.812)*.0042/.013
      : y<.835?.9148-(y-.825)*1.38
      : .901+(.838-.901)*(y-.835)/(forward?.076:.115)
    const metal=x-.008*z*z-inset*k
    return [s*(base+t*(metal-base)-draw),y,z]
  }
  return [
    p(.852,.334),p(.909,.342),p(.926,.348),p(.934,.358),
    p(.942,.389),p(.941,.398),p(.934,.407),p(.905,.427),
    p(.903,.441),p(.915,.509),p(.93,.603),
    p(.935,.636),p(.936,.645,.48),p(.937,.653,1),
    p(.938,.701,1),p(.939,.711,.5),p(.94,.719),
    p(.943,.742),p(.95,.763),p(.953,.775),p(.952,.783),
    p(.945,.794),p(.92,.812),p(.909,.825),p(.903,.835),p(.892,.854),
  ]
}

function leaf(b:Car,s:number){
  const {mid,fine}=b
  const road=(v:V[])=>[v[0],v[2],v[4],v[7],v[10],v[11],v[13],v[14],v[16],v[19],v[22],v[25]]
  const far=(v:V[])=>[v[0],v[4],v[7],v[16],v[19],v[25]]
  const draw=(rows:V[][])=>{
    if(!mid){
      const a=rows.map(far)
      press(b,b.ink,a,-s,0,1)
      press(b,b.ink,a,-s,1,2)
      press(b,b.ink,a,-s,2,4)
      press(b,b.ink,a,-s,4)
    }else if(!fine){
      const a=rows.map(road)
      press(b,seal,a,-s,0,1)
      press(b,b.ink,a,-s,1,2)
      press(b,b.ink,a,-s,2,3)
      press(b,b.ink,a,-s,3,9)
      press(b,b.ink,a,-s,9)
    }else{
      press(b,seal,rows,-s,0,2)
      press(b,b.ink,rows,-s,2,5)
      press(b,b.ink,rows,-s,5,8)
      press(b,b.ink,rows,-s,8,17)
      press(b,b.ink,rows,-s,17,21)
      press(b,b.ink,rows,-s,21)
    }
  }
  for(const [i,z] of pulls.entries()){
    const a=posts[i]+shut*.5,c=posts[i+1]-shut*.5
    const handles=fine?[
      [-.144,0],[-.116,.011],[-.087,.02],
      [.082,.02],[.114,.009],[.142,0],
    ]:mid?[[-.14,0],[-.098,.016],[.098,.016],[.14,0]]:[]
    const rows=[skin(s,a),...handles.map(([u,k])=>skin(s,z+u,k))]
    if(fine||!mid)rows.push(skin(s,(z+c)*.5))
    if(fine&&i===1)rows.push(skin(s,.828))
    rows.push(skin(s,c))
    draw(rows)
    if(mid)pull(b,s,z)
  }
  for(const [i,z] of posts.entries()){
    const notch=(q:number,d:number)=>skin(s,z+q,0,d)
    const g=[notch(-.004,0),notch(-.0023,.0034),notch(.0023,.0034),notch(.004,0)]
    if(fine){
      draw(g.slice(0,2))
      press(b,seal,g.slice(1,3),-s)
      draw(g.slice(2))
    }else if(mid)press(b,seal,[g[0],notch(0,.003),g[3]].map(road),-s)
    else press(b,seal,[g[0],g[3]].map(far),-s)
    if(i===1)continue
    const end=i?1.07:-1.09,a=i?z+.004:z-.004
    const wrap=(fine?[0,.38,.737,1]:[0,.56,1]).map(t=>skin(s,a+(end-a)*t))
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
    return [p(.906,-.026),p(.923,-.026),p(.928,-.023),p(.929,-.013),p(.946,-.01),
      p(.951,-.005),p(.952,.005),p(.948,.011),p(.932,.014),p(.907,.014)]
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
  const x=.951-.008*z*z
  b.t.box(coal,[s*(x-.001),handHeight,z+.064],[.006,.014,.004])
  if(z>0){
    b.t.box(iron,[s*(x-.002),handHeight,z-.081],[.008,.009,.021],.002)
  }
}

// A horizontal glazing scraper and its satin undercut span both leaves.
// The upper rubber follows the actual glass edge. Only the black infill
// widens under the rear quarter. The blade stays level to the mirror.
function belt(b:Car,s:number,f:Frame){
  const spans=!b.mid?[
    [-2.042,-1.93,-1.712,-1.51,-1.09,-.94,-.63,-.184,.108,.944,1.07,1.358,1.49,1.532],
  ]:[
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
      if(!b.fine)return [p(x-.051,root-.028),p(x,root-.014),p(x-.003,root-.005),
        p(x-.013,root+.007),p(rail+.018,h+.004),p(rail-.011,h-.021)]
      return [p(x-.051,root-.028),p(x-.01,root-.025),p(x-.002,root-.02),p(x,root-.014),
        p(x,root-.008),p(x-.003,root-.005),p(x-.009,root-.004),p(x-.012,root+.001),
        p(x-.013,root+.007),p(x-.024,root+.014),p(rail+.024,h-.011),
        p(rail+.013,h+.004),p(rail-.007,h+.004),p(rail-.011,h-.021)]
    })
    if(!b.fine){
      press(b,b.ink,rows,-s,0,1)
      press(b,b.mid?cap:wear,rows,-s,1,2)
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
