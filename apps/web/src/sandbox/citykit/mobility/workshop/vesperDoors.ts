import { type Car, sides, steel, seal, iron } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { type Frame, rib } from '../motor/monocoque'
import { press } from '../motor/pressingDie'
import { flank, pin } from '../heavy/form'
import { cast, silver, flint } from './marqueShell'
import { dish, edge, scrub, coal } from './shop'

// The latch stile stands parallel to the hinge stile. Keep both legible
// below the mirror. The upper and lower reveal are ruled from the same
// datums right through the cooling cheek, independent of the arch.
function pressing(b:Car,f:Frame,s:number){
  const {mid,fine}=b
  const build=(k:number)=>{
    const heel=-.667+1.682*k,head=heel+.016
    const [,,,,,w,h]=rib(f,head)
    const p=(x:number,y:number):V=>[s*x,y,heel+.016*Math.min(1,(y-.255)/.52)]
    // Folded sill return, lower dart, door centre, horizontal shoulder
    // and rolled glass pocket. The daylight line alone follows the glass.
    return [
      p(.855,.255),p(.906,.265),p(.919,.277),
      p(.927,.296),p(.926,.312),p(.911,.328),
      p(.908,.352),p(.926,.397),p(.927,.41),
      p(.913,.427),p(.919,.529),p(.923,.611),
      p(.925,.717),p(.941,.741),p(.943,.756),
      p(.937,.767),p(.902,.795),p(w+.006,h-.003),p(w-.017,h-.012),
    ]
  }
  const stations=fine?[0,.064,.178,.307,.473,.658,.827,.945,1]:
    mid?[0,.113,.312,.608,.844,1]:[0,.364,.762,1]
  const skin=stations.map(build)
  let shut=skin[0]
  if(!mid){
    const rails=skin.map(r=>[r[0],r[2],r[5],r[7],r[8],r[9],r[10],r[12],r[14],r[15],r[17]])
    press(b,iron,rails,-s,0,1)
    press(b,b.ink,rails,-s,1)
    return shut
  }
  const draw=(rows:V[][])=>{
    press(b,coal,rows,-s,0,2)
    press(b,b.ink,rows,-s,2,5)
    press(b,b.ink,rows,-s,5,8)
    press(b,b.ink,rows,-s,8,11)
    press(b,b.ink,rows,-s,11,12)
    press(b,b.ink,rows,-s,12,14)
    press(b,b.ink,rows,-s,14,16)
    press(b,b.ink,rows,-s,16,17)
    press(b,seal,rows,-s,17,18)
  }
  draw(skin)
  for(const h of sides){
    const r=h<0?skin[0]:skin.at(-1)!
    const arris=(d:number,k:number)=>r.map(([x,y,z]):V=>[x-s*k,y,z+h*d])
    const lane=(rows:V[][])=>h<0?rows.reverse():rows
    const p=arris(.0018,.0017),q=arris(.0092,.0017),v=arris(.011,0)
    draw(lane([r,arris(.0013,.0004),p]))
    press(b,seal,lane([p,arris(.0027,.0034),arris(.0083,.0036),q]),-s)
    draw(lane([q,arris(.0099,.0004),v]))
    if(h<0){shut=v;continue}
    const shoulder=(run:number,d:number)=>r.map(([x,y,z],i):V=>
      [x-s*d*(i>16?.018:i<7?.081:i>11?.014:.061),y,z+h*(.011+run*(i>13?.103:i>10?.079:.047))])
    draw(lane([v,shoulder(.5,.15),shoulder(.841,.613),shoulder(1,1)]))
  }
  return shut
}

// The cooling cheek runs from the actual door return into the first
// rib of the rear wheel arch. The outlet is an opening in the cheek,
// with a dark collector, a lip and three replaceable deflectors.
function quarter(b:Car,s:number,shut:V[]){
  const {mid,fine,t}=b
  // Width at the covered arch tie and the exposed cheek. Lines are
  // carried across the intake, keeping the louvres parallel to the sill.
  const tie=[
    [.812,.834],[.824,.907],[.827,.932],[.832,.934],[.836,.932],
    [.84,.915],[.842,.916],[.846,.937],[.855,.937],
    [.86,.932],[.875,.935],[.889,.936],[.906,.937],
    [.913,.945],[.916,.946],[.918,.94],[.899,.905],
    [.811,.817],[.789,.796],
  ]
  const intervals=mid?[0,.087,.183,.29,.432,.572,.72,.832,.926,1]:
    [0,.183,.457,.832,1]
  const shell=intervals.map(u=>{
    if(u===1)return shut
    return shut.map(([x,y,z],i):V=>{
      const [root,crest]=tie[i]
      const base=i===17?.899:i===18?.886:y
      // A shoulder rolled towards the fore edge. Keep the door tip
      // clean as it meets the unbroken edge of the complete aperture.
      const aft=Math.max(0,1-u/.291),fore=Math.max(0,(u-.614)/.386)
      const w=crest+(root-crest)*aft*aft+(x*s-crest)*fore*fore
      return [w*s,base+(y-base)*u,-1.112+(z+1.112)*u]
    })
  })
  const left=mid?2:1,right=mid?7:3
  const underside=7,top=11
  const span=(rows:V[][],cut:boolean)=>{
    if(mid){
      press(b,coal,rows,-s,0,2)
      press(b,b.ink,rows,-s,2,5)
      press(b,b.ink,rows,-s,5,underside)
      press(b,b.ink,rows,-s,top,12)
      press(b,b.ink,rows,-s,12,14)
      press(b,b.ink,rows,-s,14,17)
      press(b,seal,rows,-s,17,18)
    }else{
      press(b,b.ink,rows.map(r=>[r[0],r[2],r[5],r[7]]),-s)
      press(b,b.ink,rows.map(r=>[r[11],r[14],r[15],r[17]]),-s)
    }
    if(!cut)press(b,b.ink,rows,-s,underside,top)
  }
  span(shell.slice(0,left+1),false)
  span(shell.slice(left,right+1),true)
  span(shell.slice(right),false)

  const perimeter=shell[left].slice(underside,top+1)
  for(let i=left+1;i<=right;i++)perimeter.push(shell[i][top])
  for(let j=top-1;j>=underside;j--)perimeter.push(shell[right][j])
  for(let i=right-1;i>left;i--)perimeter.push(shell[i][underside])
  const ring=(scale:number,offset:number)=>{
    const row=perimeter.map(([x,y,z]):V=>{
      const u=(z+.897)/.138,v=(y-.504)/.122
      // Only the corner land is clipped. Preserve the long
      // straight edge of the slat cut and its lower drain.
      const chamfer=Math.max(0,Math.abs(u)+Math.abs(v)-1.54)
      const inset=scale-chamfer*(1-scale)*.676
      return [s*(x*s+offset),.504+(y-.504)*inset,-.897+(z+.897)*inset]
    })
    row.push(row[0])
    return row
  }
  const well=ring(.752,-.026),rim=perimeter.concat([perimeter[0]])
  if(mid){
    press(b,coal,[well,ring(.797,-.012),ring(.846,.001)],s)
    press(b,flint,[ring(.846,.001),ring(.877,.004)],s)
    press(b,b.ink,[ring(.877,.004),ring(.949,.004),rim],s)
  }else press(b,coal,[well,rim],s)
  const centre:V=[s*.894,.505,-.895]
  for(let i=1;i<well.length;i++)t.face([centre,well[i-1],well[i]],coal,[s,0,0])
  if(!mid)return

  // Every blade turns down into the collector at both ends. The inner
  // edge extends into the backing and the exposed land catches light.
  const stations=fine?[-1.003,-.981,-.923,-.838,-.802]:[-.998,-.914,-.807]
  for(let j=0;j<3;j++){
    const rows=stations.map((z,i)=>{
      const tip=!i||i===stations.length-1
      const h=.456+j*.046
      const x=.933-(tip?.018:0)-.001*j
      const p=(u:number,v:number):V=>[s*(x+u),h+v,z]
      return [p(-.038,.004),p(-.008,-.008),p(0,-.006),
        p(.002,0),p(-.005,.006),p(-.038,.015)]
    })
    press(b,cast,rows,-s,0,2)
    press(b,j===2?steel:flint,rows,-s,2,4)
    press(b,coal,rows,-s,4,5)
    for(const i of [0,rows.length-1])t.face(rows[i],cast,[0,0,i?1:-1])
  }
}

function rocker(b:Car,s:number){
  const {mid,fine}=b
  // A single boxed jacking rail. The replaceable scuff strip is level
  // over the full load span. End returns fold in plan under the arch.
  const rail=[
    [-1.086,.864],[-1.064,.911],[-1.023,.95],[-.974,.952],
    [-.726,.952],[.538,.952],[.972,.952],[1.012,.948],
    [1.047,.914],[1.059,.856],
  ].filter((_,i)=>mid||![1,4,5,8].includes(i)).map(([z,x])=>{
    const p=(u:number,y:number):V=>[s*(x-u),y,z]
    return [p(.121,.183),p(.023,.174),p(.005,.182),p(0,.192),p(0,.203),
      p(.006,.211),p(.009,.216),p(.01,.262),p(.032,.281),p(.094,.283)]
  })
  press(b,coal,rail,-s,0,3)
  press(b,mid?flint:iron,rail,-s,3,5)
  press(b,b.ink,rail,-s,5,8)
  press(b,seal,rail,-s,8)
  for(const j of [0,rail.length-1])b.t.face(rail[j],cast,[0,0,j?1:-1])
  if(!mid)return
  const f=flank(s)
  // Form a sunk handle with separate finger clearance and thumb release.
  dish(b,[s*.938,.68,-.479],f,iron,.242,.046,.061,.008,seal,.009)
  edge(b,[s*.942,.681,-.476],f,silver,.192,.021,.014,.005)
  if(fine){
    pin(b,[s*.944,.681,-.404],f,.005)
    edge(b,[s*.951,.236,-.735],f,cast,.158,.032,.044,.007)
    scrub(b,[s*.951,.237,-.735],f,.127,.014,171+s)
  }
}

export function vesperDoors(b:Car,f:Frame,s:number){
  const shut=pressing(b,f,s)
  rocker(b,s)
  quarter(b,s,shut)
}
