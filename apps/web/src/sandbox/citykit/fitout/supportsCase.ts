import type { Site } from '../../urban/fronts/site'
import type { Unit, Stall } from '../../urban/fronts/plans'
import type { Coating } from '../../vessel/geometry'
import { merchant } from '../merchants/shops'
import { finishes } from '../merchants/paint'
import { signature,impression,type Treatment } from '../merchants/lettering'
import { bench, brass, gun, hands, iron, nickel, porcelain, seal, steel } from './supportsKit.ts'
import { shelter } from './supportsCaseRoof.ts'

// The tenant leases a visible run of type, not the entire canopy.
// Surround short names with their actual mounting rail and let long
// ones grow into the end bays. The same bearing is used at both scales.
const fittings={
  garden:'stall',cafe:'stall',kitchen:'stall',reader:'binder',tailor:'binder',
  counter:'dispenser',clinic:'dispenser',repair:'hoist',parts:'hoist',ticket:'theatre',
} as const satisfies Record<Stall,string>

export function casePlan(b:Site,w:number,hand:number,[name,trade]:Unit,inside:boolean){
  const kind=fittings[trade],limit=w+.349
  const ticket=kind==='theatre',shop=kind==='stall',fixed=kind==='dispenser'
  const height=inside?(ticket?.881:.799):ticket?1.167:shop?.959:fixed?1.132:1.051
  const type=height-(inside?.213:ticket?.319:.247)
  const maker=merchant(b.ice?'ice':b.dry?'badlands':'alpine',name,trade)
  // Small counters already identified by the goods in the opening
  // take a single hanging seal. The main tenant keeps the long mark.
  const cut:Treatment=trade==='clinic'?'signature':
    inside&&(/SEEDS|LOCKERS|ORDERS|BINDING|COATS|LINEN|KEYS|EDIT|FITTING/.test(name))?'seal':
    name==='CRESS'||name==='PHARMACY'||shop&&hand<0?'signature':'name'
  const measured=impression(maker,limit-.738,type,cut)
  const size=Math.min(limit,Math.max(measured.width+(shop?1.17:1.386),w*(ticket?.809:fixed?.676:shop?.419:.529)))
  const free=(limit-size)*.5,shift=fixed?.772:shop?-.728:kind==='hoist'?.553:kind==='binder'?-.309:0
  const x=hand*shift*free
  const y=inside?(ticket?4.143:4.061):ticket?4.393:fixed?4.346:shop?4.129:4.241
  const reach=inside?.421:b.plan.porch-.668
  const z=reach+(ticket?.211:fixed?.149:kind==='binder'?.046:shop?.078:.112)
  return {x,y,z,w,hand,kind,name,trade,inside,height,size,type,reach,maker,cut}
}
export type Case=ReturnType<typeof casePlan>
export type Fabrication=ReturnType<typeof bench>&Case&{b:Site;trim:Coating;sign:Coating}

export function nameCase(b:Site,u:number,w:number,hand:number,tenant:Unit,
                         inside:boolean,trim:Coating,sign:Coating){
  const plan=casePlan(b,w,hand,tenant,inside)
  const {name,x,y,z,kind,size,height,type,maker,cut}=plan
  const paint=finishes(maker)
  const tools=bench(b.t,b.ice?'ice':b.dry?'badlands':'alpine',name+' case',u,0,b.fine)
  const {box}=tools
  const job={...tools,...plan,b,trim:kind==='theatre'?paint.bead:trim,sign}
  shelter(job)
  // Both street models carry real rolled edges. The nearest face
  // stands 27 mm proud, keyed 14 mm into the backing plate.
  // Carriers fit the original canopy rails. Keep a folded light box
  // only on medical/electrical counters. A printed market valance is
  // tensioned under the saddles. Binder's cloth wraps the exposed rod.
  const deep=kind==='dispenser'||kind==='hoist'
  if(deep){
    box(kind==='dispenser'?porcelain:trim,x,y,z-.217,size,height,.307)
    box(paint.field,x,y,z-.058,size-.171,height-.136,.116)
  }else{
    const delta=kind==='theatre'?.01:kind==='binder'?.059:.031
    box(paint.wall,x,y,z-.221,size-.058,height-.148,.292)
    box(paint.field,x,y,z-.052,size-.257,height-delta,.104)
    if(kind==='binder')box(paint.bead,x,y+height*.5-.029,z-.123,size+.061,.059,.172)
  }
  signature(b.g,maker,[u+x,y,z+(b.fine?.027:.014)],size-.792,type-.041,b.fine?.031:.018,
    b.fine?2:0,cut)
  if(kind==='theatre')theatre(job)
  else if(kind==='hoist')hoist(job)
  else if(kind==='stall')stall(job)
  else if(kind==='dispenser')dispenser(job)
  else binding(job)
  return plan
}

// Stepped pelmet and a lower perforated light chase at the ticket hall.
// The centre is deliberately dark, leaving the transom free of glare.
function theatre(a:Fabrication){
  const {b,box,x,y,z,size,height,trim,sign,fine,inside}=a
  const hi=y+height*.5,lo=y-height*.5
  box(b.p.flank,x,hi-.047,z-.074,size+.273,.159,.251)
  box(trim,x,lo+.029,z-.102,size+.402,.148,.267)
  if(!fine)return
  box(nickel,x,hi+.047,z-.068,size-.286,.057,.261)
  for(const s of hands){
    const q=x+s*(size*.5-.207)
    box(brass,q,y,z-.016,.179,height+.224,.071)
    const u=x+s*size*.328
    box(iron,u,lo-.041,z-.103,size*.264,.117,.147)
    if(!inside)for(let k=0;k<5;k++)
      box(sign,u+(k-2)*size*.041,lo-.052,z-.027,.108,.054,.044)
  }
}

// The two return cheeks and lower guard are replaceable at a freight
// shop. The bolts face outwards, the cable tray runs behind the sign.
function hoist(a:Fabrication){
  const {box,x,y,z,size,height,stud,trim,fine,hand}=a
  for(const s of hands){
    const q=x+s*(size*.5-.136)
    box(iron,q,y,z-.191,.341,height+.228,.416)
    if(!fine)continue
    box(steel,q,y,z+.017,.187,height-.048,.057)
    for(const d of hands)stud(nickel,q,y+d*height*.333,z+.045,.047)
  }
  if(!fine)return
  const low=y-height*.5
  box(gun,x,low-.021,z-.206,size-.348,.086,.278)
  box(trim,x+hand*size*.214,low-.056,z-.097,size*.32,.092,.101)
  box(steel,x,y+height*.5-.061,z-.034,size-.484,.048,.107)
}

// A drained market stall. The board sits below two projecting steel
// saddles. The broad end is a folded timber return beside the register.
function stall(a:Fabrication){
  const {b,box,x,y,z,size,height,stud,fine,hand}=a
  const top=y+height*.5
  box(b.woodwork,x,top-.047,z-.143,size+.191,.163,.307)
  if(!fine)return
  box(brass,x,y-height*.5+.031,z-.044,size+.047,.083,.108)
  for(const s of hands){
    const q=x+s*(size*.5-.159)
    box(b.woodwork,q,y,z-.045,s===hand?.248:.171,height+.036,.086)
    box(nickel,q,top-.029,z-.143,.111,.243,.348)
    stud(brass,q,y-height*.307,z-.006,.041)
  }
}

// An enamel light box with an isolated socket on the dispensing side.
// The vertical inspection window is backed by three separate shutters.
function dispenser(a:Fabrication){
  const {box,x,y,z,size,height,trim,hand,fine,sign}=a
  const q=x-hand*(size*.5-.179)
  box(trim,q,y,z-.178,.351,height+.172,.398)
  if(!fine)return
  box(iron,q,y,z+.014,.218,height-.061,.049)
  for(let k=-1;k<=1;k++)box(k===1?sign:nickel,q,y+height*.225*k,z+.039,.127,.113,.028)
  box(steel,x,y-height*.5+.058,z-.104,size+.092,.079,.226)
  box(seal,x+hand*(size*.5-.153),y,z-.026,.131,height-.078,.08)
}

// Framed tools and bookshops hang their plate on two exposed brass
// clasps. The feet of the jambs project beneath the lower paper rail.
function binding(a:Fabrication){
  const {box,x,y,z,size,height,fine,stud}=a
  const bottom=y-height*.5
  box(iron,x,bottom+.043,z-.118,size+.191,.145,.266)
  if(!fine)return
  box(brass,x,bottom+.046,z+.014,size-.118,.04,.029)
  for(const s of hands){
    const q=x+s*(size*.5-.133)
    box(brass,q,y+.014,z-.091,.138,height+.279,.199)
    box(steel,q,y+height*.5-.037,z-.136,.242,.193,.323)
    stud(iron,q,y+height*.5-.044,z+.025,.047)
  }
}
