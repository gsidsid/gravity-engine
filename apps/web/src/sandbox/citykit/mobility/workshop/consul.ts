import type { Car } from '../../../urban/fleet/schedule'
import { sides,steel,seal,iron } from '../../../urban/fleet/schedule'
import { type V, type Coating } from '../../../vessel/geometry'
import { monocoque,rib,type Frame } from '../motor/monocoque'
import { glasshouse,type Post } from '../motor/glasshouse'
import { mix,mirror,sheet } from '../motor/die'
import { press,roll } from '../motor/pressingDie'
import { flank,insert } from '../heavy/form'
import { silver,paint,orbit,flint } from './marqueShell'
import { edge,coal,scrub } from './shop'
import { consulRails,consulInk,consulLine } from './consulPlan'
import { consulEnds } from './consulEnds'
import { consulRoof } from './consulRoof'
import { consulWheels } from './consulHub'

// The shoulders stay high and parallel across the rear compartment.
// A long private door ends ahead of the rear wheel, with the glazing
// continuing into a separate quarter light over the toe of the well.
const ink=paint(consulInk,.203),inlay=paint(consulLine,.292)
const frame:Frame={
  rear:-2.069,front:1.331,arch:.449,welt:.031,
  ribs:[
    [-2.624,.248,.934,.947,.868,.845,.962,0],
    [-2.491,.221,.962,1.006,.916,.889,.993,.01],
    [-2.278,.202,.979,1.028,.949,.898,1.018,0],
    [-2.069,.192,.995,1.041,.967,.902,1.035,0],
    [-1.88,.187,.998,1.052,.974,.911,1.029,0],
    [-1.487,.181,1,1.049,.951,.914,1.003,0],
    [-1.336,.179,1.002,1.041,.942,.909,.998,.009],
    [-1.018,.178,1.003,1.036,.931,.904,.988,.021],
    [-.394,.176,1.005,1.034,.916,.903,.982,.027],
    [.144,.176,1.005,1.034,.909,.902,.975,.028],
    [.773,.178,1.004,1.036,.906,.895,.966,.022],
    [1.211,.182,1.002,1.04,.909,.887,.961,.008],
    [1.331,.187,.998,1.043,.912,.883,.962,0],
    [1.612,.191,.997,1.045,.916,.88,.964,0],
    [1.88,.197,.992,1.049,.918,.877,.966,0],
    [2.234,.202,.982,1.034,.886,.863,.94,0],
    [2.464,.213,.963,1.007,.844,.848,.909,.008],
    [2.616,.247,.941,.961,.797,.787,.863,0],
  ],
}
const posts:Post[]=consulRails.map(([foot,,,z,y,x])=>[foot,z,x,y])

// A longitudinal split is traced around a pair of heavy door leaves.
// The joints use the actual position on the stamped relief at each
// course, including the negative draw immediately below the waist.
function door(b:Car,s:number,z:number){
  const [,,x,w,h,,,dip]=rib(frame,z)
  const curve=(u:number,d:number,q:number):V=>{
    const k=u<.177?u*.52/.177:u<.535?.52+(u-.177)*.48/.358:(1-u)/.465
    return [s*(x+(w-x)*u-k*dip+d),b.r+u*(h-b.r),z+q]
  }
  const knots=[0,.177,.535,1]
  const row=(u:number)=>[curve(u,-.008,-.007),curve(u,.004,-.004),
    curve(u,.003,.004),curve(u,-.006,.009)]
  const normal:V=[s,0,0]
  let r=row(knots[0])
  for(let i=1;i<knots.length;i++){
    const v=row(knots[i])
    for(let q=0;q<3;q++)sheet(b,q===1?iron:seal,r[q],r[q+1],v[q+1],v[q],normal)
    r=v
  }
}

// The handles face one another on the B post. Their recessed pulls
// clear the hinged panel returns on both sides of the lock carrier.
function pulls(b:Car,s:number){
  const plane=flank(s)
  for(const d of [-1,1]){
    const z=.144+d*.217
    const at=(u:number,v:number,q:number):V=>[s*(1.034+q),.794+v,z+d*u]
    insert(b,seal,at(0,0,0),plane,.28,.074,.016,.083,.006)
    insert(b,flint,at(.004,.006,.003),plane,.253,.059,.012,.016,.004)
    edge(b,at(-.017,.011,.009),plane,silver,.189,.034,.011,.007)
    if(b.fine){
      edge(b,at(.097,.011,.008),plane,orbit,.018,.021,.009,.004)
      b.t.beam(steel,at(-.119,-.025,.001),at(.063,-.025,.002),.005,.006)
    }
  }
}

// The lower landing carries an inset two-finish line, a separate
// sacrificial toe piece, and a casting turned in at each jacking pad.
function threshold(b:Car,s:number){
  const rows=[
    [-1.354,.998,.191,.381],[-1.264,1.012,.173,.411],[-1.171,1.036,.169,.412],
    [-.93,1.052,.168,.375],[-.364,1.054,.166,.367],[.144,1.054,.166,.365],
    [1.069,1.046,.171,.364],[1.246,1.032,.18,.388],[1.346,1.001,.192,.385],
  ].map(([z,x,y,h])=>{
    const at=(d:number,k:number):V=>[s*(x+d),y+k*(h-y),z]
    const row=[at(-.114,.04),at(-.016,0),at(.007,.151),at(.009,.33),
      at(.005,.419),at(-.014,.511),at(-.016,.61),at(.003,.674),at(.005,.811),
      at(-.018,1),at(-.106,.885)]
    return [...row,row[0]]
  })
  const band=(m:Coating,a:number,d:number)=>press(b,m,rows,-s,a,d)
  band(coal,0,3)
  band(inlay,3,5)
  band(iron,5,7)
  band(ink,7,11)
  for(const j of [0,rows.length-1]){
    // Project the cap fan from behind the toe return. A centre at
    // half-width would fold the two triangles across the undercut.
    const center=mix(rows[j][0],rows[j][8],.29)
    center[1]=rows[j][0][1]*.48+rows[j][9][1]*.52
    for(let k=0;k<11;k++)b.t.face([center,rows[j][k],rows[j][k+1]],coal,[0,0,j?1:-1])
  }
  if(!b.fine)return
  for(const d of [-1,1]){
    const p:V=[s*1.056,.223,d*1.085]
    insert(b,coal,p,flank(s),.198,.046,.006,.036,.003)
    scrub(b,p,flank(s),.154,.023,91+7*d+s)
  }
}

// The broad blind section between backlight and fixed quarter window
// has a folded metal return. A licensed carrier's two-part orbital seal
// is let into the C pillar without a placard covering the glazing.
function quarter(b:Car,s:number){
  const {t,mid,fine}=b
  const point=(j:number,v:number):V=>{
    const [z,y,x,w,h,a]=consulRails[j]
    return mix([s*x,y,z],[s*a,h,w],v)
  }
  const at=(u:number,v:number,d:number):V=>{
    const p=mix(point(0,v),point(1,v),u)
    return [p[0]+s*d,p[1],p[2]]
  }
  const rows=[-.022,.098,.757,.943,.995].map(u=>{
    const row=[at(u,-.011,-.052),at(u,-.006,.01),at(u,.082,.016),
      at(u,.815,.019),at(u,.953,.013),at(u,1.014,-.009),at(u,.957,-.05)]
    return [...row,row[0]]
  })
  press(b,ink,rows,-s,0,4)
  press(b,inlay,rows,-s,4,5)
  press(b,iron,rows,-s,5,7)
  for(const i of [0,rows.length-1]){
    const origin=at(i?.995:-.022,.519,-.019)
    for(let k=0;k<7;k++)t.face([origin,rows[i][k],rows[i][k+1]],iron,[0,0,i?1:-1])
  }
  if(!mid)return
  const plane=flank(s)
  const p=at(.641,.419,.032)
  t.band(inlay,p,-.047,.005,.059,.049,.001,fine?20:12,plane)
  t.pipe(orbit,[p[0]-s*.042,p[1],p[2]],p,.052,fine?20:12)
  if(fine){
    const m=(dx:number,dz:number):V=>[p[0]+s*.001,p[1]+dx,p[2]+s*dz]
    t.beam(silver,m(-.029,-.021),m(.029,.021),.008,.006)
    t.beam(silver,m(-.011,.022),m(.007,.037),.006,.007)
  }
}

// Sweep one thin piece of satin alloy into the roof return. The lower
// reveal sits on the measured ledge, without crossing any window.
function reveal(b:Car,s:number){
  const {t,mid}=b
  for(const [z,,,a,h,x] of consulRails){
    if(mid&&z!==frame.rear&&z!==frame.front){
      const lower=rib(frame,z)
      t.beam(silver,[s*(lower[5]+.004),lower[6]-.014,z],[s*(x+.004),h+.002,a],.013,.018)
    }
  }
  const low=frame.ribs.filter(([z])=>z>=frame.rear&&z<=frame.front)
  const lip=low.map(([z,,,x,,w,h])=>{
    const p=(d:number):V=>[s*(w+d),h+.005-.021*d/(x-w),z]
    return [p(-.023),p(.013),[s*(w+.023),h-.009,z] as V,[s*(w-.02),h-.041,z] as V]
  })
  for(let i=1;i<lip.length;i++){
    const a=lip[i-1],c=lip[i]
    for(let j=0;j<3;j++)sheet(b,j===1?inlay:j?iron:silver,a[j],c[j],c[j+1],a[j+1],[s,.37,0])
  }
  const root:V=[s*.903,.996,1.153]
  t.beam(coal,[s*.914,.941,1.193],root,.055,.077,mid?.012:0)
  mirror(b,s,root,.128)
}

function deck(b:Car){
  // Full-width rear luggage lid. The ridge catches the horizon at
  // eye height and steps down into the replaceable tail cassette.
  roll(b,ink,[[-2.056,.759,.033,.014,0,1.033],[-2.184,.833,.052,.018,0,1.021],
    [-2.397,.877,.058,.024,0,.989],[-2.636,.855,.079,.024,0,.941],
    [-2.766,.826,.063,.021,0,.92],[-2.828,.723,.051,.022,0,.915]],true)
  roll(b,ink,[[1.312,.742,.039,.026,0,.965],[1.437,.814,.054,.019,0,.976],
    [1.876,.833,.064,.026,0,.962],[2.241,.809,.067,.024,0,.924],
    [2.497,.811,.063,.019,0,.897],[2.697,.793,.052,.021,0,.858],
    [2.776,.746,.042,.021,0,.85],[2.812,.68,.033,.017,0,.845],
    [2.83,.46,.021,.014,0,.837]])
  if(!b.mid)return
  for(const s of sides){
    // The leading crease is made on the same die as the service hatch.
    roll(b,ink,[[1.383,.053,.028,.01,s*.665,.998],[1.66,.078,.046,.017,s*.653,.992],
      [2.121,.072,.046,.012,s*.588,.965],[2.42,.064,.033,.012,s*.526,.943],
      [2.719,.033,.021,.011,s*.437,.888]],true)
    b.t.beam(steel,[s*.427,.905,2.697],[s*.507,.961,2.448],.009,.011)
    if(b.fine){
      for(let i=0;i<6;i++){
        const z=1.427+.027*i
        b.t.beam(iron,[s*.097,1.028,z],[s*.393,1.026,z+.006],.014,.011)
      }
    }
  }
}

export function consul(car:Car,panelsOnly=false){
  if(car.model!==3)throw Error('Consul requires 3.76 m running gear')
  const b={...car,ink,accent:inlay,sill:.176,livery:silver}
  if(!panelsOnly)monocoque(b,frame)
  glasshouse(b,frame,posts,1,undefined,consulRoof)
  deck(b)
  consulEnds(b)
  for(const s of sides){
    threshold(b,s)
    quarter(b,s)
    reveal(b,s)
    if(!b.mid)continue
    for(const z of [-1.316,.144,1.271])door(b,s,z)
    pulls(b,s)
  }
  if(!panelsOnly)consulWheels(b)
}
