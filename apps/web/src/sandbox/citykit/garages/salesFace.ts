import { metal, press } from '../../port/metalwork'
import { type Coating, X, Y, Z } from '../../vessel/geometry'
import { salesPanes } from './salesGlass'
import type { Gallery } from './salesKit'
import { iron, nickel, seal, sides, steel } from './yard'

// The clear painted ground includes the space beside each relief, not
// just its lettering. Depths run inwards from the surveyed street limit.
export function shopPlate(family:number){
  if(family===99)return {x:17.473,y:4.072,w:10.503,h:1.526,z:.125,cap:.036,rd:0}
  if(family===100)return {x:11.541,y:4.067,w:6.692,h:1.651,z:.111,cap:.031,rd:.52}
  return {x:12.421,y:4.061,w:8.259,h:1.314,z:.122,cap:.034,rd:0}
}

const patina=metal.satin(0x66503c),limestone=metal.grit(0x917e6c)
const plum=metal.cord(0x341e22),umber=metal.carbon(0x3e3531)
const zinc=metal.turned(0x938d81),heat=metal.amber(0xd89026)

// ROTHE. A bronze cornice is carried continuously above the windows.
// The wine-coloured enamel sign fits between two banks of deep, narrow
// fins. Their leading edges catch different amounts of afternoon light.
function salon(b:Gallery){
  const {v,u,box,slab,field,trim,mid,fine,mark}=b
  const p=shopPlate(b.family),{x,y}=p
  const l=7.731,r=u-.512,c=(l+r)*.5,w=r-l
  slab(plum,l,r,v-.581,v-.321,3.013,5.011)
  box(patina,c,4.983,v-.248,w+.124,.139,.351,.023)
  box(trim,c,5.036,v-.147,w+.158,.049,.168)
  box(patina,c,3.116,v-.263,w+.099,.166,.379,.026)
  box(iron,x,y,v-.332,11.212,1.824,.315,.055)
  box(field,x,y,v-p.z-.095,10.973,1.756,.19,.041)
  mark(x,y+.013,v-p.cap,9.819,1.102,.119)
  for(const [a,k] of [[l+.018,x-5.621],[x+5.624,r-.017]]){
    const span=k-a,m=(a+k)*.5
    box(b.fieldLight,m,4.044,v-.275,span-.022,1.781,.282,.022)
    // The brass stop and inset plinth are present on the street model.
    for(const q of [a+.13,k-.13])box(trim,q,4.049,v-.165,.107,1.752,.191,.014)
    if(!mid)continue
    const n=fine?Math.floor(span/.137):Math.floor(span/.264)
    for(let j=0;j<n;j++){
      const t=(j+.5)/n,d=.064+.044*Math.abs(1-2*t)
      box(j%4===1?trim:patina,a+.219+(span-.438)*t,4.031,v-.157,d*.62,1.608,d+.098,.014)
    }
  }
  // A pair of dressed stone returns frame the entrance independently
  // of the slip joint at the edge of the parking booth.
  for(const q of [7.887,11.341]){
    box(limestone,q,1.509,v-.293,.262,2.946,.319,.031)
    box(patina,q,.219,v-.255,.316,.411,.344,.032)
    if(!mid)continue
    box(trim,q,1.568,v-.163,.077,2.782,.137,.017)
    box(seal,q,2.365,v-.101,.116,.665,.078,.021)
    box(b.task,q,2.368,v-.071,.069,.572,.043,.016)
  }
  if(!mid)return
  box(trim,x,3.181,v-.147,10.971,.073,.12)
  box(b.task,c,3.037,v-.095,w-.267,.032,.109)
  // Warm shadows between the two rails of each sill.
  for(const q of salesPanes(b.family)){
    box(patina,q.x,.077,v-.172,q.width-.022,.121,.194,.019)
    box(trim,q.x,.148,v-.111,q.width-.058,.043,.078)
    if(fine)for(const sign of sides){
      const a=q.x+sign*(q.width*.5-.149)
      box(patina,a,.283,v-.219,.212,.273,.204,.016)
      box(nickel,a,.268,v-.107,.049,.199,.035)
    }
  }
}

/** Glazed porcelain with a short, rolled return at the aperture. Even the
 * reduced mould has a radius, including while the high drawing streams. */
function porcelain(b:Gallery,m:Coating,x:number,y:number,z:number,
  w:number,h:number,d:number,r:number){
  press(b.t,m,[x,y,b.v-z],[[-d,w,h,r],[-.027,w,h,r],[0,w-.034,h-.034,r-.017]],
    b.fine?5:b.mid?3:2,true)
}

// SEN. A white porcelain header turns down the two end jambs. Each pane
// has a removable, deeply bedded head cassette with a ventilated shadow.
function studio(b:Gallery){
  const {u,v,box,field,ink,trim,mid,fine,mark}=b
  const p=shopPlate(b.family),{x,y}=p
  const l=7.714,r=u-.466,w=r-l
  box(field,(l+r)*.5,3.971,v-.435,w,1.919,.412)
  porcelain(b,ink,(l+r)*.5,4.633,.188,w+.031,.884,.385,.263)
  porcelain(b,trim,x,y,.158,7.344,2.038,.437,.769)
  porcelain(b,field,x,y,p.z,7.105,1.908,.178,.713)
  mark(x,y+.008,v-p.cap,6.029,1.103,.106)
  const panes=salesPanes(b.family)
  for(const q of panes){
    // End cheeks close against the ceramic shroud rather than passing
    // through it. The dark undercut follows the width of each window.
    const a=Math.max(15.309,q.x-q.width*.5),h=q.x+q.width*.5
    const c=(a+h)*.5,span=h-a
    porcelain(b,b.fieldLight,c,3.656,.163,span-.045,1.018,.207,.224)
    porcelain(b,ink,c,3.863,.129,span-.171,.516,.133,.211)
    if(!mid)continue
    porcelain(b,seal,c,3.393,.113,span-.343,.195,.116,.08)
    box(b.task,c,3.383,v-.112,span-.613,.068,.05,.018)
    if(fine)for(const side of sides){
      const edge=c+side*(span*.5-.402)
      for(let j=0;j<4;j++)box(trim,edge-side*.133*j,3.864,v-.13,.069,.25,.047,.018)
    }
  }
  for(const q of [7.919,11.321,r-.298]){
    porcelain(b,ink,q,1.582,.125,.256,2.838,.41,.105)
    if(!mid)continue
    porcelain(b,trim,q,.563,.096,.289,1.046,.193,.114)
    porcelain(b,field,q,2.443,.093,.124,.781,.081,.051)
    box(b.task,q,2.586,v-.088,.047,.299,.023)
  }
  if(!mid)return
  for(const q of panes){
    box(ink,q.x,.086,v-.205,q.width-.018,.137,.221,.049)
    box(trim,q.x,.156,v-.13,q.width-.063,.048,.117,.018)
  }
  box(ink,9.322,2.998,v-.216,2.604,.143,.216,.026)
}

function shackle(b:Gallery,x:number,y:number){
  const {t,v,box,trim,fine}=b
  box(trim,x,y,v-.227,.391,1.878,.237,.041)
  box(umber,x,y+.021,v-.174,.273,1.417,.171,.032)
  if(!b.mid)return
  for(const k of sides){
    const a=y+.614*k
    box(steel,x,a,v-.154,.466,.288,.16,.051)
    t.turn(iron,[x,a,v-.074],[[-.024,0],[-.024,.122],[.029,.122],[.043,.085],[.043,0]],
      fine?14:8,[Z,X,Y])
    if(fine)t.pipe(zinc,[x,a,v-.041],[x,a,v-.018],.059,6)
  }
}

// HARROW. The sign hangs between two cast upright saddles. The bays to
// its right expose the two chords, stiffeners and intake baffles above
// the display glass. The rub strips use the same hard iron as the frame.
function works(b:Gallery){
  const {u,v,box,field,trim,mid,fine,t}=b,p=shopPlate(b.family)
  const l=7.719,r=u-.477,c=(l+r)*.5,w=r-l
  box(iron,c,4.029,v-.438,w,1.899,.283)
  for(const g of [3.164,4.939]){
    box(umber,c,g,v-.254,w+.114,.239,.344,.024)
    box(steel,c,g+.061,v-.129,w+.123,.079,.168,.017)
  }
  box(trim,p.x,p.y,v-.261,9.368,1.642,.239,.026)
  box(field,p.x,p.y,v-p.z-.064,9.013,1.544,.128,.023)
  b.mark(p.x,p.y,v-p.cap,8.016,.989,.112)
  const ends=[17.268,...b.mullions.slice(1,-1),r-.327]
  for(const a of [7.826,...ends])shackle(b,a,4.049)
  for(let i=1;i<ends.length;i++){
    const a=ends[i-1],span=ends[i]-a,k=a+span*.5
    box(seal,k,4.027,v-.278,span-.384,1.362,.192)
    box(trim,k,4.538,v-.196,span-.49,.261,.126)
    box(heat,k,3.509,v-.203,span-.566,.103,.151)
    if(!mid)continue
    const n=Math.ceil(span/2.672)
    for(let j=0;j<3;j++)
      box(j===0?zinc:b.fieldLight,k,3.761+j*.214,v-.171,span-.639,.092,.212,.017)
    for(let j=1;j<n;j++){
      const q=a+span*j/n
      box(iron,q,4.054,v-.159,.133,1.487,.237,.019)
      if(fine)for(const sign of sides)t.pipe(zinc,[q,4.064+.582*sign,v-.052],[q,4.064+.582*sign,v-.024],.043,6)
    }
    box(b.task,k,3.036,v-.292,span-.851,.061,.16)
  }
  for(const q of [7.919,11.357,...b.mullions.slice(1)]){
    box(umber,q,1.549,v-.237,.271,3.012,.302,.03)
    box(trim,q,.577,v-.162,.346,1.091,.183,.028)
    if(!mid)continue
    box(heat,q,.948,v-.107,.288,.108,.103,.017)
    box(iron,q,2.161,v-.124,.119,1.619,.127,.021)
    if(fine)for(const y of [.276,.692,1.599,2.633])
      t.pipe(nickel,[q,y,v-.104],[q,y,v-.036],.045,6)
  }
}

export function shopFront(b:Gallery){
  if(b.salon)salon(b)
  else if(b.atelier)studio(b)
  else works(b)
}
