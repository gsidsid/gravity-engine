import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Merchant } from './shops'
import type { DiningRoom } from './diningPlan'
import { lintel, saddles, type Lintel, iron, brass, nickel, band, ash, amber, opal, pair } from './diningLintel'
import { drum, proofCase, screen } from './diningTeahouse'

const smoke=metal.glass(0x352e2b),verdigris=metal.satin(0x38736a),copper=metal.turned(0xb56d49)
const furnace=metal.enamel(0x922e1a),brick=metal.grit(0x693928),mesh=metal.grate(0x3f4546)

// A steam table's extraction cassette. End cover lifts off with two
// captive screws. The non-return blades are concealed behind raised mesh.
function kettle(b:Lintel){
  const {h,w,p,at,t,face,detail,rod,seal,word,span,rivet,wall,field,letter}=b
  const cap=Math.min(w-1.347,3.151),run=span(cap,.437)+.354
  const u=-p.side*(h-run*.5-.134),tag=u+p.side*(run*.5+.446)
  face(wall,0,3.97,-.354,w-.217,.887,.56,.057)
  face(mesh,0,3.886,-.051,w-.341,.53,.098)
  face(iron,u,3.958,.008,run,.761,.102,.025)
  face(field,u,3.958,.075,run-.079,.68,.049,.015)
  face(copper,tag,3.956,.014,.781,.775,.093,.07)
  seal(tag,3.957,.103,.484,.058,ash)
  word(u,3.957,.135,cap,.437,.043,letter)
  face(iron,0,3.548,-.136,w-.113,.103,.441)
  face(opal,u,3.491,-.064,run-.371,.023,.141)
  if(!detail)return
  for(const s of pair){
    for(const y of [4.196,3.722])rivet(tag+s*.318,y,.061,.024)
    const x=u+s*(.5*run-.132)
    face(brass,x,4.239,.102,.199,.029,.013)
  }
  const free=w-run-1.27
  if(free>.301){
    const x=p.side*(h-free*.5-.258)
    for(let j=0;j<6;j++)face(iron,x,3.655+j*.099,.004,free,.039,.148)
    const n=Math.max(1,Math.floor(free/1.229))
    for(let j=0;j<=n;j++){
      const a=x+(j/n-.5)*(free-.087)
      face(band,a,3.897,.081,.044,.608,.041)
      rivet(a,4.136,.103,.017)
    }
  }
  // Recirculation line above the washable grille, short union on one end.
  const a=h-.305
  rod(copper,[-a,4.336,.045],[a,4.336,.045],.054,12)
  for(const s of pair){
    face(iron,s*a,4.299,-.045,.117,.163,.283)
    t.pipe(brass,at(s*(a-.147),4.336,.045),at(s*(a-.067),4.336,.045),.082,8)
  }
}

// Griddle. The lettering sits in a recess between independently
// serviceable filter packs. Two thin warmer rails follow the window.
function grill(b:Lintel){
  const {t,at,h,w,face,word,span,seal,detail,field,bead,rivet}=b
  const cap=Math.min(4.549,w-1.619),run=span(cap,.557)+1.199
  const h2=run*.5,x=.389,y=3.914
  face(iron,0,4,-.286,w-.079,.824,.489,.029)
  face(furnace,0,4.338,-.034,w-.142,.112,.167)
  face(brick,0,3.584,-.029,w-.084,.113,.189)
  face(field,0,y,.003,run,.742,.119)
  const emblem=-h2+.448
  face(iron,emblem,y,.059,.68,.702,.088,.047)
  seal(emblem,y,.14,.448,.048)
  word(x,y,.139,cap,.557,.09)
  const free=h-h2-.205
  if(free>.268)for(const s of pair){
    const u=s*(h-.168-free*.5)
    face(mesh,u,3.972,-.04,free,.647,.089)
    const count=detail?Math.max(4,Math.floor(free/.107)):3
    for(let i=0;i<count;i++){
      const a=u+((i+.5)/count-.5)*free
      face(band,a,3.98,.019,.403*free/count,.59,.097)
    }
    face(nickel,u,3.677,.045,free,.041,.078)
    if(detail)for(const j of pair)rivet(u+j*free*.337,3.678,.084,.016)
  }
  for(const s of pair){
    const u=s*(h-.176)
    face(bead,u,3.875,-.056,.091,1.072,.343,.014)
    face(iron,0,3.449+s*.046,-.041,w-.247,.071,.197)
    if(detail){
      const a=at(0,3.446+s*.046,.067)
      t.pipe(amber,[a[0]-h+.162,a[1],a[2]],[a[0]+h-.162,a[1],a[2]],.021,10)
      for(const k of pair)face(brass,k*(h-.21),3.448+s*.046,.058,.08,.074,.071)
    }
  }
}

// Bistro. Blackened ties support a shallow glass lightbox above a narrow
// bronze reveal. There is intentionally no opaque board across the windows.
function salon(b:Lintel){
  const {p,w,h,face,rod,rivet,seal,word,span,field,bead,detail}=b
  const cap=Math.min(4.756,w-1.538),run=span(cap,.604)+.407
  const x=p.side*(h-.5*run-.203),sealX=x-p.side*(.5*run+.529)
  face(smoke,x,3.949,-.062,run,.773,.086,.023)
  face(bead,x,4.34,-.091,run+.083,.093,.251)
  face(verdigris,sealX,3.998,-.149,.889,.921,.197,.028)
  face(field,sealX,3.978,-.039,.75,.751,.134,.01)
  seal(sealX,3.977,.123,.497,.102)
  word(x,3.958,.108,cap,.604,.137)
  face(brass,0,3.537,-.029,w-.121,.073,.172)
  const spare=w-run-1.385
  if(spare>.544){
    const u=-p.side*(h-.154-spare*.5)
    face(iron,u,4.326,-.121,spare,.062,.233)
    const n=detail?Math.max(2,Math.round(spare/.79)):2
    for(let j=0;j<n;j++){
      const a=u+spare*((j+.5)/n-.5)
      const low=3.739+.167*(j%2)
      rod(brass,[a,low+.089,-.084],[a,4.339,-.084],.019)
      face(iron,a,low+.104,-.085,.107,.073,.105)
      face(opal,a,low,-.081,.081,.169,.083,.016)
    }
  }
  for(const s of pair){
    const a=s*(h-.154)
    face(bead,a,3.963,-.084,.073,.878,.163)
    if(detail){
      const u=x+s*(run*.5-.044)
      face(brass,u,3.948,-.018,.043,.786,.122)
      for(const h of [3.606,4.25])rivet(u,h,.045,.014)
    }
  }
}

// Keep a single name and seal at the entrance, even in a sixty-metre
// unit. Seating and transoms continue along the rest of the street wall.
const houses={tea:screen,bread:proofCase,coffee:drum,steam:kettle,grill,bistro:salon}
export function diningSign(g:Works,p:DiningRoom,m:Merchant,lod:number){
  const b=lintel(g,p,m,lod)
  saddles(b)
  houses[p.sash](b)
}
