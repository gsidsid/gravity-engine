import type { Car } from '../../../urban/fleet/schedule'
import { sides,iron } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { type Frame } from '../motor/monocoque'
import { glasshouse,type Post } from '../motor/glasshouse'
import { mix } from '../motor/die'
import { press,roll } from '../motor/pressingDie'
import { flank } from '../heavy/form'
import { silver,paint,orbit } from './marqueShell'
import { consulPress } from './consulPress'
import { consulTrim } from './consulTrim'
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
    [-2.624,.217,.972,1.017,.931,.859,.987,0],
    [-2.491,.199,.984,1.026,.931,.871,.992,.01],
    [-2.278,.191,.993,1.032,.931,.882,.994,0],
    [-2.069,.186,.999,1.041,.931,.893,.995,0],
    [-1.88,.183,1.002,1.044,.931,.901,.995,0],
    [-1.487,.181,1.003,1.041,.931,.907,.995,0],
    [-1.336,.179,1.004,1.039,.931,.907,.995,.009],
    [-1.018,.178,1.005,1.036,.931,.907,.995,.021],
    [-.394,.176,1.006,1.035,.931,.906,.995,.027],
    [.144,.176,1.006,1.035,.931,.905,.995,.028],
    [.773,.178,1.005,1.036,.931,.9,.995,.022],
    [1.211,.182,1.003,1.039,.931,.895,.995,.008],
    [1.331,.184,1.001,1.04,.931,.891,.995,0],
    [1.612,.186,1,1.041,.931,.887,.995,0],
    [1.88,.188,.997,1.043,.931,.882,.994,0],
    [2.234,.191,.993,1.034,.931,.877,.991,0],
    [2.464,.197,.984,1.025,.931,.871,.989,.008],
    [2.616,.213,.971,1.017,.931,.859,.986,0],
  ],
}
const posts:Post[]=consulRails.map(([foot,,,z,y,x])=>[foot,z,x,y])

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

function deck(b:Car){
  const {mid,fine,t}=b
  // The boot catch is set in a high, square return. The polished
  // outer shut is a separate component following the shape of the lid.
  roll(b,ink,[[-2.052,.783,.039,.014,0,.981],[-2.233,.883,.061,.017,0,.972],
    [-2.52,.908,.063,.024,0,.962],[-2.716,.92,.065,.015,0,.946],
    [-2.787,.896,.062,.013,0,.941],[-2.843,.807,.046,.017,0,.942]],true)
  // A single hood pressing. The crowns of the two blade creases,
  // laid out parallel to the straight sills, close into one narrow
  // reveal on each side of the vertical snout.
  const dies=[
    [1.306,.857, .995,.688,.001],[1.387,.884,1.022,.677,.009],
    [1.522,.895,1.036,.664,.015],[1.922,.902,1.034,.623,.02],
    [2.385,.921,1.024,.571,.021],[2.619,.926,1.018,.538,.017],
    [2.738,.919,1.009,.518,.015],[2.804,.887,.994,.491,.012],
    [2.846,.854,.969,.477,.008],[2.861,.82,.945,.462,.003],
  ]
  for(const q of sides){
    const rows=dies.filter((_,i)=>mid||i===0||i===2||i===5||i===7||i===9)
      .map(([z,w,h,x,v])=>{
        const p=(u:number,y:number,d=0):V=>[q*u,h+y,z+d]
        return [p(0,0),p(.193,-.002),p(x-.123,-.006),p(x-.061,-.006),
          p(x-.009,v-.007),p(x+.01,v-.006),p(x+.025,v-.01),
          p(x+.049,-.01),p(w-.058,-.016),p(w-.047,-.02),
          p(w-.044,-.026),p(w-.037,-.026),p(w-.032,-.019),
          p(w-.017,-.02),p(w,-.035,-.003),p(w-.014,-.091,-.064)]
      })
    const panels=mid?rows:rows.map(a=>[a[0],a[3],a[5],a[7],a[13],a[15]])
    if(mid){
      press(b,ink,panels,q,0,5)
      press(b,ink,panels,q,5,9)
      press(b,iron,panels,q,9,10)
      press(b,orbit,panels,q,10,12)
      press(b,ink,panels,q,12,15)
    }else press(b,ink,panels,q)
    const nose=panels.at(-1)!
    const base=(p:V,y:number,z:number):V=>[p[0],y,z]
    const toe=nose.slice(0,-1).map(p=>[p,base(p,.879,2.854),base(p,.822,2.833),base(p,.79,2.753)])
    press(b,ink,toe,-q)
    if(fine)for(let i=0;i<6;i++){
      const z=1.404+.021*i
      const h=1.024+.002*i
      t.beam(iron,[q*.078,h,z],[q*.436,h-.005,z],.009,.011)
    }
  }
}
export function consul(car:Car,panelsOnly=false){
  if(car.model!==3)throw Error('Consul requires 3.76 m running gear')
  const b={...car,ink,accent:inlay,sill:.176,livery:silver}
  consulPress(b,frame,panelsOnly)
  glasshouse(b,frame,posts,1,undefined,consulRoof,false,.0175,-.0015)
  deck(b)
  consulEnds(b)
  for(const s of sides){
    quarter(b,s)
    consulTrim(b,s)
  }
  if(!panelsOnly)consulWheels(b)
}
