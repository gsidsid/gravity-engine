import { type Car, sides, steel, seal, iron } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Frame, rib } from '../motor/monocoque'
import { press } from '../motor/pressingDie'
import { flank, pin } from '../heavy/form'
import { cast, silver, flint } from './marqueShell'
import { dish, edge, scrub, coal } from './shop'

const core=metal.carbon(0x11181c)
const ease=(k:number)=>k*k*(3-2*k)

// Keep the latch and hinge parallel through the lower pressing. Sweep
// each into its own post over the last 263 mm. At the window the centre
// of the 11 mm folded joint lands at -642 and +1158 mm respectively.
function pressing(b:Car,f:Frame,s:number){
  const {mid,fine}=b
  const build=(k:number)=>{
    const heel=-.667+1.682*k
    const toe=k*k*k
    const pull=.0145+.107*toe
    const head=heel+.016+pull
    const [,,,,,w,h]=rib(f,head)
    const p=(x:number,y:number):V=>{
      const rise=ease(Math.min(1,Math.max(0,(y-.558)/.263)))
      return [s*x,y,heel+.016*Math.min(1,(y-.255)/.52)+rise*pull]
    }
    // Folded sill return, lower dart, door centre, horizontal shoulder
    // and rolled glass pocket. The daylight line alone follows the glass.
    return [
      p(.855,.255),p(.906,.265),p(.919,.277),
      p(.927,.296),p(.926,.312),p(.911,.328),
      p(.908,.352),p(.926,.397),p(.927,.41),
      p(.913,.427),p(.919,.529),p(.923,.611),
      p(.925+.012*toe,.717),p(.941,.741),p(.943,.756),
      p(.937+.0058*toe,.767+.012*toe),p(.902+.036*toe,.795+.009*toe),
      p(w+.009,h+.0005),p(w-.017,h-.012),
    ]
  }
  const stations=fine?[0,.064,.178,.307,.473,.658,.827,.945,1]:
    mid?[0,.113,.312,.608,.844,1]:[0,.364,.762,1]
  const skin=stations.map(build)
  let shut=skin[0]
  if(!mid){
    // Keep the constant lower tangent and crest together at distance.
    // Taking the variable draw below the tangent would bend the highlight.
    const rails=skin.map(r=>[r[0],r[2],r[5],r[7],r[8],r[9],r[11],r[13],r[14],r[17]])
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
      [x-s*d*(i>16?.018:i<7?.081:i>11?.042:.061),y,z+h*(.011+run*(i>13?.103:i>10?.079:.047))])
    draw(lane([v,shoulder(.5,.15),shoulder(.841,.613),shoulder(1,1)]))
  }
  return shut
}

// The cooling cheek runs from the actual door return into the first
// rib of the rear wheel arch. The outlet is an opening in the cheek,
// with a side-fed filter and a single continuous splitter.
function quarter(b:Car,s:number,shut:V[]){
  const {mid,fine,t}=b
  // Width at the covered arch tie and the exposed cheek. Lines are
  // carried across the intake, keeping the louvres parallel to the sill.
  const tie=[
    [.812,.834],[.824,.907],[.827,.932],[.832,.934],[.836,.932],
    [.84,.921],[.842,.921],[.846,.947],[.855,.947],
    [.86,.941],[.875,.947],[.889,.949],[.906,.947],
    [.913,.945],[.916,.946],[.918,.94],[.899,.905],
    [.811,.817],[.789,.796],
  ]
  const intervals=mid?[0,.052,.103,.259,.432,.572,.786,.903,.956,1]:
    [0,.103,.457,.903,1]
  // Lead the crease into the rising wheel shoulder. Stop the rise at
  // the head of the fixed opening so the pressure blades stay level.
  const rise=[.811,.84,.854,.864,.883,.9,.887]
  const shell=intervals.map(u=>{
    if(u===1)return shut
    return shut.map(([x,y,z],i):V=>{
      const [root,crest]=tie[i]
      const level=i<12?y:y+(rise[i-12]-y)*(i>16?1-u:ease(1-u))
      // A shoulder rolled towards the fore edge. Keep the door tip
      // clean as it meets the unbroken edge of the complete aperture.
      const aft=Math.max(0,1-u/.291),fore=Math.max(0,(u-.614)/.386)
      const w=crest+(root-crest)*aft*aft+(x*s-crest)*fore*fore
      return [w*s,level,-1.112+(z+1.112)*u]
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
      press(b,b.ink,rows.map(r=>[r[11],r[13],r[14],r[17]]),-s)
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
  // The crease under the door carries through as the sill of a ram
  // tunnel. Keep the long lips level, but rake the inlet forward.
  // The heel rises against a swept cheek where it enters the arch.
  // Die the throat into the recessed portion of the inner panel.
  const ring=(amount:number,land:number)=>{
    const row=perimeter.map(([x,y,z]):V=>{
      const u=Math.max(0,Math.min(1,(z+1.068)/.362))
      const v=(y-.397)/.214,lead=Math.max(0,(u-.593)/.407)
      const returnLine=Math.max(0,1-u/.282)
      const cut=Math.max(0,Math.abs(2*u-1)+Math.abs(2*v-1)-1.728)
      const heel=.421+.003*lead,head=.576-.005*lead
      const h=heel+(head-heel)*v+.025*cut*(1-2*v)
      const length=-1.043+.319*u+.022*cut*(1-2*u)-.054*(1-v)*u-.012*v*(1-u)
      const bed=.871+.012*lead+.011*returnLine+.006*v
      const weight=Math.min(1,amount*1.32)
      const foot=x*s+(.954-.021*lead-.007*returnLine-x*s)*weight
      return [s*(foot*(1-land)+bed*land),y+(h-y)*amount,z+(length-z)*amount]
    })
    row.push(row[0])
    return row
  }
  const well=ring(1,1),rim=perimeter.concat([perimeter[0]])
  if(mid){
    const seam=ring(.498,0),lip=ring(.605,.079),rib=ring(.913,.446)
    press(b,seal,[well,rib],s)
    press(b,cast,[rib,lip],s)
    press(b,flint,[lip,seam],s)
    press(b,b.ink,[seam,ring(.278,.01),rim],s)
  }else press(b,coal,[well,rim],s)
  const centre:V=[s*.869,.489,-.898]
  for(let i=1;i<well.length;i++)t.face([centre,well[i-1],well[i]],core,[s,0,0])

  // A single hollow dividing blade. The outside crest is rigid over
  // the open collector, then draws back into the duct at the leading
  // edge. A folded land on the lower surface supports the filter pack.
  const foil=fine?[
    [-1.059,.898],[-1.047,.921],[-1.032,.943],[-1.006,.947],
    [-.952,.941],[-.893,.929],[-.816,.908],[-.762,.898],[-.735,.894],
  ]:mid?[[-1.059,.899],[-1.017,.947],[-.924,.94],[-.811,.906],[-.739,.893]]:
    [[-1.054,.91],[-1.009,.949],[-.735,.897]]
  const vanes=foil.map(([z,x])=>{
    const w=Math.max(0,Math.min(1,(x-.9)/.036))
    const p=(a:number,dy:number):V=>[s*(.863+(x-.863)*a),.487+dy*(.691+.309*w),z]
    return [p(0,.007),p(.613,-.013),p(.89,-.01),p(.977,-.005),
      p(1,-.002),p(.998,.002),p(.91,.008),p(0,.029)]
  })
  if(fine){
    press(b,coal,vanes,-s,0,2)
    press(b,cast,vanes,-s,2,4)
    press(b,steel,vanes,-s,4,5)
    press(b,flint,vanes,-s,5,7)
    for(const j of [0,vanes.length-1])t.face(vanes[j],cast,[0,0,j?1:-1])
    // A recessed replaceable rib pack. The leading rib is the
    // support of the splitter, its feet disappear into the plenum.
    for(const z of [-1.016,-.984,-.952,-.92,-.888,-.856,-.824,-.792]){
      const post=(y:number)=>{
        const lean=(y-.486)*.155
        const p=(x:number,u:number):V=>[s*x,y,z+u+lean]
        return [p(.863,-.008),p(.887,-.003),p(.889,.001),p(.865,.006)]
      }
      press(b,coal,[post(.404),post(.594)],s)
    }
    // Short upper cascade. The dark back end sits inside the casting,
    // while only the turned edge catches the light from the street.
    const guide=[[-1.066,.884],[-1.036,.91],[-1.012,.917],[-.914,.914],
      [-.796,.899],[-.76,.897],[-.732,.882]]
      .map(([z,x])=>[[s*.867,.554,z],[s*x,.546,z],
        [s*(x+.002),.549,z],[s*.867,.568,z]] as V[])
    press(b,coal,guide,-s,0,1)
    press(b,flint,guide,-s,1,2)
    press(b,cast,guide,-s,2,3)
    for(const j of [0,guide.length-1])t.face(guide[j],cast,[0,0,j?1:-1])
  }else{
    const blade=vanes.map(v=>mid?[v[0],v[2],v[4],v[6],v[7]]:[v[0],v[4],v[7]])
    press(b,flint,blade,-s)
    for(const j of [0,blade.length-1])t.face(blade[j],cast,[0,0,j?1:-1])
  }
}

function rocker(b:Car,s:number){
  const {mid,fine}=b
  // A single boxed jacking rail. The replaceable scuff strip is level
  // over the full load span. End returns fold in plan under the arch.
  const rail=[
    [-1.086,.864],[-1.064,.902],[-1.023,.942],[-.974,.952],
    [-.726,.952],[.538,.952],[.972,.952],[1.012,.938],
    [1.047,.908],[1.059,.856],
  ].filter((_,i)=>mid||![1,4,5,8].includes(i)).map(([z,x])=>{
    const p=(u:number,y:number):V=>[s*(x-u),y,z]
    // The bright folded edge only occupies the lower eight mm.
    // A shadow channel above it collects jack pads under the seam.
    return [p(.121,.183),p(.034,.174),p(.006,.184),p(0,.192),p(0,.2),
      p(.004,.205),p(.025,.216),p(.033,.237),p(.011,.263),p(.094,.276)]
  })
  press(b,coal,rail,-s,0,3)
  press(b,mid?flint:iron,rail,-s,3,4)
  press(b,cast,rail,-s,4,6)
  press(b,seal,rail,-s,6,7)
  press(b,b.ink,rail,-s,7,8)
  press(b,coal,rail,-s,8)
  for(const j of [0,rail.length-1])b.t.face(rail[j],cast,[0,0,j?1:-1])
  if(!mid)return
  const f=flank(s)
  // A flush pivoting paddle with a bright lower face and thumb release.
  dish(b,[s*.936,.68,-.479],f,iron,.236,.044,.055,.007,seal,.009)
  edge(b,[s*.94,.681,-.476],f,cast,.192,.023,.014,.005)
  if(fine){
    b.t.beam(silver,[s*.94,.674,-.559],[s*.94,.674,-.394],.004,.003)
    pin(b,[s*.941,.683,-.404],f,.005)
    edge(b,[s*.931,.228,-.735],f,coal,.128,.023,.032,.006)
    scrub(b,[s*.931,.229,-.735],f,.097,.009,171+s)
    for(const z of [-.784,-.686])pin(b,[s*.932,.228,z],f,.0035,steel)
  }
}

export function vesperDoors(b:Car,f:Frame,s:number){
  const shut=pressing(b,f,s)
  rocker(b,s)
  quarter(b,s,shut)
}
